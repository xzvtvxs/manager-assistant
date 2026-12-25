import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test } from "vitest";
import { importData } from "@/features/data-import/server/import-data";
import { compareUrgency } from "@/features/queue/priority";
import { queueFiltersSchema } from "@/features/queue/schemas";
import { channelOptions, channelTitles, matchesChannels } from "@/features/queue/channels";
import { getQueue } from "@/features/queue/server/queries";
import { profileSignals } from "@/features/signals/rules";
import { createDb } from "@/shared/server/db";
import type { SituationStatus, SituationType, StepStatus } from "@/shared/server/generated/prisma/enums";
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

async function analyze(
  dialogId: string,
  situations: [SituationType, SituationStatus?][],
  steps: StepStatus[] = ["todo"],
) {
  const { inputFingerprint } = await db.dialog.findUniqueOrThrow({ where: { id: dialogId } });
  return db.analysisRun.create({
    data: {
      dialogId,
      status: "completed",
      inputFingerprint,
      model: "test",
      promptVersion: "1",
      situations: { create: situations.map(([type, status = "open"]) => ({ type, status, summary: type })) },
      steps: { create: steps.map((status, position) => ({ status, position, kind: "check", text: "Проверить" })) },
    },
    include: { steps: true },
  });
}

const find = async (playerId: string) => (await getQueue(db)).items.find((item) => item.playerId === playerId);

// P1002 — MAPLE, 3 неудачных депозита; P1007 и P1012 — без сигналов.

test("игроки без переписки с сигналами есть в очереди, без сигналов — нет", async () => {
  const { items } = await getQueue(db);
  expect(items.filter(({ dialogs }) => dialogs.length === 0).map(({ playerId }) => playerId).sort()).toEqual([
    "P1041", "P1042", "P1043", "P1044", "P1047", "P1048", "P1049", "P1050",
  ]);
});

test("игрок без переписки уходит после проверки сигнала и возвращается с новыми данными", async () => {
  const player = await db.player.findUniqueOrThrow({ where: { id: "P1044" } });
  const [{ rule, fingerprint }] = profileSignals(player, "2026-11-18");
  await db.signalCheck.create({ data: { playerId: "P1044", rule, fingerprint, status: "todo" } });
  expect(await find("P1044")).toMatchObject({ level: "high", amountUsd: 3400, amountKind: "pending_withdrawal" });

  await db.signalCheck.updateMany({ data: { status: "done" } });
  expect(await find("P1044")).toBeUndefined();
  await db.player.update({ where: { id: "P1044" }, data: { pendingWithdrawalUsd: 5000 } });
  expect(await find("P1044")).toMatchObject({ level: "high" });
});

test("уровень — самый высокий из открытых ситуаций и сигналов", async () => {
  await analyze("D002", [["engagement"], ["gambling_risk", "resolved"]]);
  expect(await find("P1002")).toMatchObject({ level: "medium", restrictions: ["gambling_risk"] });
  await analyze("D002", [["engagement"], ["gambling_risk"]]);
  const item = await find("P1002");
  expect(item?.level).toBe("critical");
  expect(item?.reasons.map(({ level }) => level)).toEqual(["critical", "medium", "low"]);
});

test("неанализированный диалог без сигналов виден, но без оценки", async () => {
  expect(await find("P1007")).toMatchObject({ level: null, reasons: [], dialogs: [{ id: "D007", analysisState: "not_analyzed" }] });
  const { items } = await getQueue(db);
  const firstUnrated = items.findIndex(({ level }) => level === null);
  expect(items.slice(firstUnrated).every(({ level }) => level === null)).toBe(true);
});

test("игрок уходит, когда шаги закрыты и нет открытых передач", async () => {
  const run = await analyze("D002", [["payment_problem"]], ["done", "todo"]);
  expect(await find("P1002")).toMatchObject({ openSteps: 1 });
  await db.actionStep.updateMany({ data: { status: "skipped" } });
  expect(await find("P1002")).toBeUndefined();

  const handoff = await db.handoff.create({
    data: { playerId: "P1002", dialogId: "D002", stepId: run.steps[0].id, department: "payments", text: "Проверить", status: "in_progress" },
  });
  expect(await find("P1002")).toMatchObject({ level: "high", openHandoffs: 1 });
  await db.handoff.update({ where: { id: handoff.id }, data: { status: "resolved" } });
  expect(await find("P1002")).toBeUndefined();

  await analyze("D002", [["payment_problem"]]);
  expect(await find("P1002")).toMatchObject({ level: "high" });
});

test("пустой план не прячет сигнал и открытую проблему", async () => {
  await analyze("D002", [["payment_problem", "resolved"]], []);
  expect(await find("P1002")).toMatchObject({ level: "medium" });
  await analyze("D007", [["engagement"]], []);
  expect(await find("P1007")).toBeUndefined();
  await analyze("D007", [["payment_problem"]], []);
  expect(await find("P1007")).toMatchObject({ level: "high" });
});

test("устаревший анализ и неудачный повтор не скрывают критичный случай", async () => {
  await analyze("D007", [["stop_or_limit_request"]], ["done"]);
  expect(await find("P1007")).toBeUndefined();
  await db.dialog.update({ where: { id: "D007" }, data: { inputFingerprint: "new" } });
  expect(await find("P1007")).toMatchObject({ level: "critical", dialogs: [{ analysisState: "stale" }] });
  await db.analysisRun.create({
    data: { dialogId: "D007", status: "error", inputFingerprint: "new", model: "test", promptVersion: "1" },
  });
  expect(await find("P1007")).toMatchObject({ level: "critical", dialogs: [{ analysisState: "error" }] });
});

test("фильтры по менеджеру и уровню", async () => {
  await analyze("D007", [["gambling_risk"]]);
  const { managers, items } = await getQueue(db, { manager: "Tom", level: "critical" });
  expect(items.map(({ playerId }) => playerId)).toEqual(["P1007"]);
  expect([...managers].sort()).toEqual(["Emily", "Tom", "Алина", "Максим", "Ольга"].sort());
  expect((await getQueue(db, { manager: "Алина" })).items.every((item) => item.managers.includes("Алина"))).toBe(true);

  expect(queueFiltersSchema.parse({ manager: "", level: "" })).toEqual({ manager: undefined, level: undefined });
  expect(queueFiltersSchema.safeParse({ level: "urgent" }).success).toBe(false);
});

test("фильтр по мессенджерам", () => {
  const item = (...channels: string[]) => ({ dialogs: channels.map((channel) => ({ channel })) });
  const items = [item("telegram"), item(" WhatsApp ", "telegram", "telegram"), item("viber"), item()];
  const shown = (...selected: string[]) => items.map((value) => matchesChannels(value, selected));
  expect(shown()).toEqual([true, true, true, true]);
  expect(shown("whatsapp")).toEqual([false, true, false, false]);
  expect(shown("telegram", "none")).toEqual([true, true, false, true]);
  expect(items.map(channelTitles)).toEqual([["Telegram"], ["WhatsApp", "Telegram"], ["viber"], []]);
  expect(channelOptions(items, ["email"]).map(({ label }) => label)).toEqual([
    "Telegram · 2",
    "WhatsApp · 1",
    "Почта · 0",
    "viber · 1",
    "Без переписки · 1",
  ]);
});

test("внутри уровня сначала большая сумма, затем более давнее сообщение", () => {
  const row = (playerId: string, amountUsd: number | null, lastMessageTime: number | null) =>
    ({ playerId, level: "high", amountUsd, lastMessageTime }) as const;
  const rows = [
    row("unknown", null, 1),
    row("no-dialog", 100, null),
    row("recent", 100, 20),
    row("old", 100, 10),
    row("big", 500, 30),
    { ...row("critical", 1, 40), level: "critical" as const },
  ];
  expect(rows.sort(compareUrgency).map(({ playerId }) => playerId)).toEqual([
    "critical", "big", "old", "recent", "no-dialog", "unknown",
  ]);
});
