import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test } from "vitest";
import { importData } from "@/features/data-import/server/import-data";
import { getPlayerDetails } from "@/features/dialogs/server/queries";
import { reviewSchema } from "@/features/review/schemas";
import { saveReview } from "@/features/review/server/actions";
import { getTeamOverview } from "@/features/review/server/queries";
import { createDb } from "@/shared/server/db";
import type { AnalysisStatus } from "@/shared/server/generated/prisma/enums";
import { createTestDatabase } from "@/shared/tests/test-db";

let database: ReturnType<typeof createTestDatabase>;
let db: ReturnType<typeof createDb>;

beforeEach(async () => {
  database = createTestDatabase();
  db = createDb(database.url);
  await importData(db, {
    dialogs: readFileSync("public/dialogs.json"),
    players: readFileSync("public/players.csv"),
  });
});

afterEach(async () => {
  await db.$disconnect();
  database.remove();
});

// P1007 — менеджер Tom, диалог D007.
async function analyze(summary: string, status: AnalysisStatus = "completed") {
  const { inputFingerprint } = await db.dialog.findUniqueOrThrow({ where: { id: "D007" } });
  const run = await db.analysisRun.create({
    data: {
      dialogId: "D007",
      status,
      inputFingerprint,
      model: "test",
      promptVersion: "1",
      situations: { create: { type: "gambling_risk", status: "open", summary: "Риск" } },
      steps: { create: { position: 0, kind: "check", text: "Проверить" } },
      qualityNotes: {
        create: { kind: "issue", category: "tone", summary, explanation: "Почему", evidence: { create: { messageId: "D007:0" } } },
      },
    },
    include: { qualityNotes: true },
  });
  return run.qualityNotes[0];
}

const playerNotes = async () => (await getPlayerDetails(db, "P1007")).dialogs[0].analysis?.notes;
const tom = async () => (await getTeamOverview(db)).managers.find(({ name }) => name === "Tom");

test("решение тимлида хранится отдельно от вывода AI", async () => {
  const note = await analyze("Резкий тон");
  expect(await playerNotes()).toMatchObject([{ summary: "Резкий тон", messageIds: ["D007:0"], review: null }]);

  await saveReview(db, note.id, { decision: "rejected", comment: "Тон нормальный" });
  await saveReview(db, note.id, { decision: "accepted", comment: "" });
  expect(await db.qualityNote.findUnique({ where: { id: note.id } })).toEqual(note);
  expect(await playerNotes()).toMatchObject([{ review: { decision: "accepted", comment: null } }]);

  await saveReview(db, note.id, { decision: null, comment: "" });
  expect(await playerNotes()).toMatchObject([{ review: null }]);
});

test("новый анализ ждёт нового решения, прежнее остаётся в истории", async () => {
  const old = await analyze("Старое");
  await saveReview(db, old.id, { decision: "accepted", comment: "Да" });
  await analyze("Новое");
  await analyze("Неудачное", "error");
  expect((await getTeamOverview(db)).notes).toMatchObject([
    { playerId: "P1007", manager: "Tom", summary: "Новое", decision: null },
  ]);
  expect(await db.review.count()).toBe(1);
});

test("сводка показывает всех менеджеров, критичные случаи и передачи", async () => {
  const note = await analyze("Замечание");
  await db.handoff.create({ data: { playerId: "P1007", dialogId: "D007", department: "payments", text: "Проверить" } });
  await db.handoff.create({ data: { playerId: "P1007", department: "support", text: "Закрыта", status: "resolved" } });

  const { managers, handoffs } = await getTeamOverview(db);
  expect(managers).toHaveLength(5);
  expect(managers.reduce((sum, { dialogs }) => sum + dialogs, 0)).toBe(40);
  expect(handoffs).toMatchObject([{ playerId: "P1007", manager: "Tom", department: "payments" }]);
  expect(await tom()).toMatchObject({ dialogs: 8, critical: 1, openHandoffs: 1, notes: 1, pendingNotes: 1 });

  await saveReview(db, note.id, { decision: "accepted", comment: "" });
  expect(await tom()).toMatchObject({ notes: 1, pendingNotes: 0 });
});

test("замечание видно и после ухода игрока из очереди", async () => {
  await analyze("Замечание");
  await db.actionStep.updateMany({ data: { status: "done" } });
  expect(await tom()).toMatchObject({ critical: 0, pendingNotes: 1 });
});

test("неизвестное замечание и неверное решение отклоняются", async () => {
  await expect(saveReview(db, 999, { decision: "accepted", comment: "" })).rejects.toMatchObject({ status: 404 });
  expect(reviewSchema.safeParse({ decision: "maybe", comment: "" }).success).toBe(false);
  expect(reviewSchema.safeParse({ decision: "accepted", comment: "x".repeat(2_001) }).success).toBe(false);
});
