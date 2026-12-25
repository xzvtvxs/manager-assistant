import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test } from "vitest";
import { importData } from "@/features/data-import/server/import-data";
import { createDb } from "@/shared/server/db";
import { createTestDatabase } from "@/shared/tests/test-db";

const samples = {
  dialogs: readFileSync("public/dialogs.json"),
  players: readFileSync("public/players.csv"),
};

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

const counts = async () => [await db.player.count(), await db.dialog.count(), await db.message.count()];

const fingerprints = async () =>
  new Map((await db.dialog.findMany()).map((dialog) => [dialog.id, dialog.inputFingerprint]));

function changeDialogs(change: (file: { dialogs: { dialog_id: string; messages: { text: string }[] }[] }) => void) {
  const file = JSON.parse(samples.dialogs.toString("utf8"));
  change(file);
  return Buffer.from(JSON.stringify(file));
}

function changePlayers(from: string, to: string) {
  const text = samples.players.toString("utf8");
  expect(text).toContain(from);
  return Buffer.from(text.replace(from, to));
}

/** Анализ D001 с доказательством и решением тимлида. */
function analyzeD001(inputFingerprint: string) {
  return db.analysisRun.create({
    data: {
      dialogId: "D001",
      status: "completed",
      inputFingerprint,
      model: "test",
      promptVersion: "1",
      qualityNotes: {
        create: {
          kind: "issue",
          category: "clarity",
          summary: "Нет ответа",
          explanation: "Вопрос пропущен",
          evidence: { create: { messageId: "D001:0" } },
          review: { create: { decision: "accepted" } },
        },
      },
    },
  });
}

test("образцы дают 50 игроков, 40 диалогов и 166 сообщений", async () => {
  expect(await importData(db, samples)).toEqual({
    asOf: "2026-11-18",
    players: 50,
    dialogs: 40,
    messages: 166,
    newDialogs: 40,
    changedDialogs: 0,
  });
  expect(await counts()).toEqual([50, 40, 166]);
  expect(await db.player.findUniqueOrThrow({ where: { id: "P1001" } })).toMatchObject({
    manager: "Алина",
    deposits30dUsd: 6200,
    failedDeposits7d: 7,
    pendingWithdrawalUsd: 0,
    favoriteGame: "Gates of Zeus",
  });
  expect(await db.message.findUniqueOrThrow({ where: { id: "D001:0" } })).toMatchObject({
    author: "player",
    sentAtRaw: "2026-11-17T21:40:00",
    sentAt: new Date("2026-11-17T21:40:00Z"),
  });
});

test("повторный импорт не создаёт дублей и не делает анализ устаревшим", async () => {
  await importData(db, samples);
  const before = await fingerprints();
  expect(await importData(db, samples)).toMatchObject({ newDialogs: 0, changedDialogs: 0 });
  expect(await counts()).toEqual([50, 40, 166]);
  expect(await fingerprints()).toEqual(before);
});

test("изменённое сообщение делает устаревшим только свой диалог, решения сохраняются", async () => {
  await importData(db, samples);
  const before = await fingerprints();
  await analyzeD001(before.get("D001")!);

  const dialogs = changeDialogs((file) => {
    file.dialogs[0].messages[0].text = "Новый текст";
    file.dialogs[0].messages.pop();
  });
  expect(await importData(db, { ...samples, dialogs })).toMatchObject({ newDialogs: 0, changedDialogs: 1 });

  const after = await fingerprints();
  expect([...after].filter(([id, value]) => before.get(id) !== value).map(([id]) => id)).toEqual(["D001"]);
  expect(await counts()).toEqual([50, 40, 165]);
  expect(await db.review.count()).toBe(1);
  expect(await db.noteEvidence.count()).toBe(1);
});

test("изменённый профиль делает анализ устаревшим, даже если диалога нет в новом файле", async () => {
  await importData(db, samples);
  const before = await fingerprints();
  const result = await importData(db, {
    dialogs: changeDialogs((file) => {
      file.dialogs = file.dialogs.filter((dialog) => dialog.dialog_id !== "D001");
    }),
    players: changePlayers("active,6200,", "limit_set,6200,"),
  });
  expect(result).toMatchObject({ dialogs: 39, changedDialogs: 1 });
  expect((await fingerprints()).get("D001")).not.toBe(before.get("D001"));
  expect(await counts()).toEqual([50, 40, 166]);
});

test("ошибка в файле не меняет данные", async () => {
  await importData(db, samples);
  const players = changePlayers("active,6200,", "active,-1,");
  const dialogs = changeDialogs((file) => {
    file.dialogs[1].messages[0].text = "Новый текст";
  });
  await expect(importData(db, { dialogs, players })).rejects.toMatchObject({
    code: "import_invalid",
    details: ["players.csv, строка 2, deposits_30d_usd: ожидается число не меньше нуля"],
  });
  expect(await db.message.count({ where: { text: "Новый текст" } })).toBe(0);
  expect(await db.importRun.count()).toBe(1);
});

test("сбой посреди записи откатывает всё", async () => {
  const broken = createTestDatabase(
    `CREATE TRIGGER fail BEFORE INSERT ON "Message" WHEN NEW.id = 'D020:0' BEGIN SELECT RAISE(ABORT, 'сбой'); END;`,
  );
  const brokenDb = createDb(broken.url);
  try {
    await expect(importData(brokenDb, samples)).rejects.toThrow();
    expect(await brokenDb.player.count()).toBe(0);
    expect(await brokenDb.dialog.count()).toBe(0);
  } finally {
    await brokenDb.$disconnect();
    broken.remove();
  }
});
