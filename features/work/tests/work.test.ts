import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test } from "vitest";
import { importData } from "@/features/data-import/server/import-data";
import { getPlayerDetails } from "@/features/dialogs/server/queries";
import { getQueue } from "@/features/queue/server/queries";
import { newHandoffSchema, replyUseSchema } from "@/features/work/schemas";
import {
  createHandoff,
  markReplyUsed,
  updateHandoff,
  setSignalStatus,
  setStepStatus,
} from "@/features/work/server/actions";
import { createDb } from "@/shared/server/db";
import type { SituationType } from "@/shared/server/generated/prisma/enums";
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

// P1007 — без сигналов и ограничений, диалог D007.
async function analyze(type: SituationType = "payment_problem") {
  const { inputFingerprint } = await db.dialog.findUniqueOrThrow({ where: { id: "D007" } });
  return db.analysisRun.create({
    data: {
      dialogId: "D007",
      status: "completed",
      inputFingerprint,
      model: "test",
      promptVersion: "1",
      summary: "Суть",
      situations: { create: { type, status: "open", summary: type, evidence: { create: { messageId: "D007:0" } } } },
      replyOptions: { create: { position: 0, approach: "Ответить", text: "Исходный текст" } },
      steps: {
        create: [
          { position: 0, kind: "handoff", text: "Передать", department: "payments", handoffText: "Проверить" },
          { position: 1, kind: "reply", text: "Ответить" },
        ],
      },
    },
    include: { steps: { orderBy: { position: "asc" } }, replyOptions: true },
  });
}

const details = async () => (await getPlayerDetails(db, "P1007")).dialogs[0];
const inQueue = async (playerId: string) => (await getQueue(db)).items.some((item) => item.playerId === playerId);

test("путь менеджера: ответ, передача, шаги — и игрок уходит из очереди", async () => {
  const { steps, replyOptions } = await analyze();
  await markReplyUsed(db, replyOptions[0].id, "Мой текст");
  const { id } = await createHandoff(db, { stepId: steps[0].id, department: "support", text: "Уточнить статус" });
  await setStepStatus(db, steps[1].id, "skipped");

  const { analysis } = await details();
  expect(analysis?.situations[0].messageIds).toEqual(["D007:0"]);
  expect(analysis?.replies[0]).toMatchObject({ text: "Исходный текст", usedText: "Мой текст" });
  expect(analysis?.steps.map(({ status }) => status)).toEqual(["done", "skipped"]);
  expect((await getPlayerDetails(db, "P1007")).handoffs).toMatchObject([
    { id, stepId: steps[0].id, department: "support", text: "Уточнить статус", status: "open" },
  ]);

  expect(await inQueue("P1007")).toBe(true);
  await updateHandoff(db, id, { status: "resolved" });
  expect(await inQueue("P1007")).toBe(false);
});

test("по одному шагу создаётся одна передача, по обычному шагу — ни одной", async () => {
  const { steps } = await analyze();
  const input = { department: "payments", text: "Проверить" } as const;
  await createHandoff(db, { stepId: steps[0].id, ...input });
  await expect(createHandoff(db, { stepId: steps[0].id, ...input })).rejects.toMatchObject({ status: 409 });
  await expect(createHandoff(db, { stepId: steps[1].id, ...input })).rejects.toMatchObject({ status: 404 });
  expect(await db.handoff.count()).toBe(1);
});

test("передачу можно создать по игроку без переписки", async () => {
  await createHandoff(db, { playerId: "P1044", department: "payments", text: "Уточнить вывод" });
  const player = await getPlayerDetails(db, "P1044");
  expect(player.dialogs).toEqual([]);
  expect(player.handoffs).toMatchObject([{ stepId: null, department: "payments", status: "open" }]);
});

test("отметка о сигнале относится к данным, которые видел менеджер", async () => {
  const [{ rule, fingerprint, status }] = (await getPlayerDetails(db, "P1044")).signals;
  expect(status).toBe("todo");
  const input = { playerId: "P1044", rule, fingerprint, status: "done" } as const;
  await setSignalStatus(db, input);
  expect((await getPlayerDetails(db, "P1044")).signals[0].status).toBe("done");
  expect(await inQueue("P1044")).toBe(false);

  await db.player.update({ where: { id: "P1044" }, data: { pendingWithdrawalUsd: 5000 } });
  await expect(setSignalStatus(db, input)).rejects.toMatchObject({ code: "signal_changed" });
  expect((await getPlayerDetails(db, "P1044")).signals[0].status).toBe("todo");
});

test("ограничение, появившееся после анализа, скрывает прежние ответы и план", async () => {
  await analyze();
  expect((await details()).analysis).toMatchObject({ adviceHidden: false, replies: [{}], steps: [{}, {}] });

  await db.player.update({ where: { id: "P1007" }, data: { accountStatus: "limit_set" } });
  await db.dialog.update({ where: { id: "D007" }, data: { inputFingerprint: "new" } });
  expect(await details()).toMatchObject({
    analysisState: "stale",
    analysis: { adviceHidden: true, replies: [], steps: [], situations: [{}] },
  });
});

test("безопасный план остаётся в устаревшем анализе, но не при самоисключении", async () => {
  await analyze("gambling_risk");
  await db.dialog.update({ where: { id: "D007" }, data: { inputFingerprint: "new" } });
  expect((await details()).analysis?.adviceHidden).toBe(false);
  await db.player.update({ where: { id: "P1007" }, data: { accountStatus: "self_excluded" } });
  expect((await details()).analysis?.adviceHidden).toBe(true);
});

test("неудачный повтор сообщает причину и не прячет прошлый анализ", async () => {
  await analyze();
  await db.analysisRun.create({
    data: { dialogId: "D007", status: "error", errorMessage: "Сбой", inputFingerprint: "x", model: "test", promptVersion: "1" },
  });
  expect(await details()).toMatchObject({ analysisState: "error", analysisError: "Сбой", analysis: { summary: "Суть" } });
});

test("неизвестные ID и неверные данные отклоняются", async () => {
  await expect(getPlayerDetails(db, "нет")).rejects.toMatchObject({ status: 404 });
  await expect(setStepStatus(db, 999, "done")).rejects.toMatchObject({ status: 404 });
  await expect(markReplyUsed(db, 999, "Текст")).rejects.toMatchObject({ status: 404 });
  await expect(updateHandoff(db, 999, { status: "resolved" })).rejects.toMatchObject({ status: 404 });
  await expect(createHandoff(db, { playerId: "нет", department: "payments", text: "x" })).rejects.toMatchObject({ status: 404 });

  expect(replyUseSchema.safeParse({ text: "  " }).success).toBe(false);
  expect(newHandoffSchema.safeParse({ playerId: "P1007", department: "unknown", text: "x" }).success).toBe(false);
  expect(newHandoffSchema.safeParse({ stepId: 1, playerId: "P1007", department: "payments", text: "x" }).success).toBe(false);
});
