import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test } from "vitest";
import { importData } from "@/features/data-import/server/import-data";
import { CHART_DAYS, median, messagesByDay, responseMinutes } from "@/features/stats/calculate";
import { getChatStats } from "@/features/stats/server/queries";
import { formatDuration } from "@/shared/lib/format-duration";
import { createDb } from "@/shared/server/db";
import type { ReplyStatus, SituationStatus, SituationType } from "@/shared/server/generated/prisma/enums";
import { createTestDatabase } from "@/shared/tests/test-db";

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

const importSamples = () =>
  importData(db, { dialogs: readFileSync("public/dialogs.json"), players: readFileSync("public/players.csv") });

const analyze = (dialogId: string, replyStatus: ReplyStatus, situations: [SituationType, SituationStatus][]) =>
  db.analysisRun.create({
    data: {
      dialogId,
      status: "completed",
      replyStatus,
      inputFingerprint: "test",
      model: "test",
      promptVersion: "1",
      situations: { create: situations.map(([type, status]) => ({ type, status, summary: type })) },
    },
  });

test("пустая база даёт нули, а не ошибку", async () => {
  expect(await getChatStats(db)).toMatchObject({
    asOf: null, managers: [], chats: 0, medianResponseMinutes: null, days: [], channels: [], situations: [],
  });
});

test("статистика образца и фильтр по менеджеру", async () => {
  await importSamples();
  const all = await getChatStats(db);
  expect(all).toMatchObject({
    asOf: "2026-11-18",
    chats: 40,
    messages: { player: 86, manager: 80 },
    states: { needs_reply: 0, not_analyzed: 40 },
    channels: [{ channel: "telegram", chats: 25 }, { channel: "whatsapp", chats: 10 }, { channel: "email", chats: 5 }],
  });
  expect(all.days.reduce((sum, { player, manager }) => sum + player + manager, 0)).toBe(166);

  const parts = await Promise.all(all.managers.map((name) => getChatStats(db, name)));
  expect(parts.map(({ managers }) => managers)).toEqual(all.managers.map(() => all.managers));
  expect(parts.reduce((sum, { chats }) => sum + chats, 0)).toBe(40);
  expect(await getChatStats(db, "Никто")).toMatchObject({ chats: 0, days: [] });
});

test("учитывается только последний успешный анализ чата", async () => {
  await importSamples();
  await analyze("D001", "needs_reply", [["gambling_risk", "open"]]);
  await analyze("D001", "no_action", [["gambling_risk", "resolved"], ["payment_problem", "open"]]);
  await analyze("D002", "needs_reply", [["gambling_risk", "open"], ["stop_or_limit_request", "open"]]);
  const stats = await getChatStats(db);
  expect(stats.states).toEqual({ needs_reply: 1, needs_follow_up: 0, no_action: 1, not_analyzed: 38 });
  expect(stats.criticalChats).toBe(1);
  expect(stats.situations).toEqual([
    { type: "gambling_risk", open: 1, total: 2 },
    { type: "payment_problem", open: 1, total: 1 },
    { type: "stop_or_limit_request", open: 1, total: 1 },
  ]);
});

test("время ответа считается от первого неотвеченного сообщения игрока", () => {
  const at = (author: "player" | "manager", minute: number) => ({ author, sentAt: new Date(minute * 60_000) });
  expect(
    responseMinutes([at("manager", 0), at("player", 10), at("player", 20), at("manager", 40), at("manager", 50), at("player", 60)]),
  ).toEqual([30]);
  expect(median([])).toBeNull();
  expect(median([30, 10, 20])).toBe(20);
  expect(median([40, 10, 20, 30])).toBe(25);
  expect([45, 60, 125, 1440, 1621].map(formatDuration)).toEqual(["45 мин", "1 ч", "2 ч 5 мин", "1 д", "1 д 3 ч"]);
});

test("дни без сообщений заполняются нулями, старые дни не показываются", () => {
  const message = (day: string) => ({ author: "player" as const, sentAtRaw: `${day}T10:00:00` });
  expect(messagesByDay([message("2026-03-01"), message("2026-02-27")])).toEqual([
    { date: "2026-02-27", player: 1, manager: 0 },
    { date: "2026-02-28", player: 0, manager: 0 },
    { date: "2026-03-01", player: 1, manager: 0 },
  ]);
  const long = messagesByDay([message("2025-01-01"), message("2026-03-01")]);
  expect(long).toHaveLength(CHART_DAYS);
  expect(long[0].date).toBe("2026-02-16");
});
