import { afterEach, beforeEach, expect, test } from "vitest";
import { createDb } from "@/shared/server/db";
import { createTestDatabase } from "./test-db";

let database: ReturnType<typeof createTestDatabase>;
let db: ReturnType<typeof createDb>;

beforeEach(() => {
  database = createTestDatabase();
  db = createDb(database.url);
});

afterEach(async () => {
  await db.$disconnect();
  database.remove();
});

async function seedDialog() {
  await db.player.create({ data: { id: "P1", manager: "Алина" } });
  await db.dialog.create({
    data: {
      id: "D1",
      playerId: "P1",
      manager: "Алина",
      channel: "telegram",
      inputFingerprint: "v1",
      messages: {
        create: {
          id: "D1:0",
          position: 0,
          author: "player",
          sentAtRaw: "2026-11-17T21:40:00",
          sentAt: new Date("2026-11-17T21:40:00Z"),
          text: " Где вывод? ",
        },
      },
    },
  });
}

function createRun() {
  return db.analysisRun.create({
    data: {
      dialogId: "D1",
      status: "completed",
      inputFingerprint: "v1",
      model: "test",
      promptVersion: "1",
      situations: {
        create: {
          type: "payment_problem",
          status: "open",
          summary: "Ждёт вывод",
          evidence: { create: { messageId: "D1:0" } },
        },
      },
      replyOptions: { create: { position: 0, approach: "Уточнить", text: "Проверяю" } },
      steps: {
        create: {
          position: 0,
          kind: "handoff",
          text: "Передать",
          department: "payments",
          handoffText: "Проверить вывод",
        },
      },
      qualityNotes: {
        create: {
          kind: "issue",
          category: "clarity",
          summary: "Нет срока",
          explanation: "Срок не назван",
          evidence: { create: { messageId: "D1:0" } },
          review: { create: { decision: "accepted", comment: "Верно" } },
        },
      },
    },
    include: { steps: true },
  });
}

test("все записи сохраняются после переподключения", async () => {
  await seedDialog();
  const run = await createRun();
  await db.handoff.create({
    data: { playerId: "P1", dialogId: "D1", stepId: run.steps[0].id, department: "payments", text: "Проверить" },
  });
  await db.signalCheck.create({ data: { playerId: "P1", rule: "pending", fingerprint: "v1" } });
  await db.importRun.create({
    data: { asOf: "2026-11-18", playerCount: 1, dialogCount: 1, messageCount: 1 },
  });
  await db.$disconnect();

  db = createDb(database.url);
  const dialog = await db.dialog.findUniqueOrThrow({
    where: { id: "D1" },
    include: {
      player: { include: { signalChecks: true } },
      messages: true,
      handoffs: true,
      analysisRuns: {
        include: {
          situations: { include: { evidence: true } },
          replyOptions: true,
          steps: true,
          qualityNotes: { include: { review: true, evidence: true } },
        },
      },
    },
  });

  expect(dialog.messages[0].text).toBe(" Где вывод? ");
  expect(dialog.player.pendingWithdrawalUsd).toBeNull();
  expect(dialog.player.signalChecks[0].status).toBe("todo");
  expect(dialog.handoffs[0].status).toBe("open");
  const [saved] = dialog.analysisRuns;
  expect(saved.situations[0].evidence[0].messageId).toBe("D1:0");
  expect(saved.replyOptions).toHaveLength(1);
  expect(saved.steps[0].department).toBe("payments");
  expect(saved.qualityNotes[0].review?.decision).toBe("accepted");
  expect(await db.importRun.count()).toBe(1);
});

test("база отклоняет дубли и ссылки на несуществующие записи", async () => {
  await seedDialog();
  await expect(db.player.create({ data: { id: "P1" } })).rejects.toMatchObject({ code: "P2002" });
  await expect(
    db.dialog.create({
      data: { id: "D2", playerId: "нет", manager: "Алина", channel: "email", inputFingerprint: "v1" },
    }),
  ).rejects.toMatchObject({ code: "P2003" });

  const run = await createRun();
  await expect(
    db.situation.create({
      data: {
        analysisRunId: run.id,
        type: "other",
        status: "open",
        summary: "Без основания",
        evidence: { create: { messageId: "D1:99" } },
      },
    }),
  ).rejects.toMatchObject({ code: "P2003" });
});

test("передача в отдел остаётся после удаления анализа", async () => {
  await seedDialog();
  const run = await createRun();
  await db.handoff.create({
    data: { playerId: "P1", dialogId: "D1", stepId: run.steps[0].id, department: "payments", text: "Проверить" },
  });
  await db.analysisRun.delete({ where: { id: run.id } });

  expect(await db.handoff.findFirstOrThrow()).toMatchObject({ dialogId: "D1", stepId: null, status: "open" });
});
