import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test } from "vitest";
import { contactWeek, splitContacts, weekOf, weekStatus } from "@/features/contacts/calculate";
import { getContacts } from "@/features/contacts/server/queries";
import { importData } from "@/features/data-import/server/import-data";
import { getPlayerDetails } from "@/features/dialogs/server/queries";
import { getQueue } from "@/features/queue/server/queries";
import { createDb } from "@/shared/server/db";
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

const at = (sentAtRaw: string, author: "player" | "manager" = "player") => ({
  author,
  sentAtRaw,
  sentAt: new Date(`${sentAtRaw}Z`),
});
const numbers = (dates: string[], asOf = "2026-11-18") =>
  contactWeek(dates.map((date) => at(date)), null, asOf).contacts.map(({ number }) => number);

test("неделя идёт с понедельника по воскресенье", () => {
  const week = { weekStart: "2026-11-16", weekEnd: "2026-11-22" };
  expect(["2026-11-16", "2026-11-18", "2026-11-22"].map(weekOf)).toEqual([week, week, week]);
  expect(weekOf("2027-01-01")).toEqual({ weekStart: "2026-12-28", weekEnd: "2027-01-03" });
});

test("номер контакта учитывает историю до этой недели", () => {
  expect(numbers([])).toEqual([]);
  expect(numbers(["2026-11-17T10:00:00"])).toEqual([1]);
  expect(numbers(["2026-11-17T10:00:00", "2026-10-01T10:00:00"])).toEqual([2]);
  expect(numbers(["2026-10-01T10:00:00", "2026-11-16T10:00:00", "2026-11-18T10:00:00"])).toEqual([2, 3]);
  expect(numbers(["2026-11-17T10:00:00", "2026-11-23T10:00:00"])).toEqual([1]);
});

test("новый контакт начинается после паузы в 12 часов", () => {
  expect(splitContacts([at("2026-11-17T23:00:00", "manager"), at("2026-11-18T10:59:00")])).toEqual([
    { number: 1, startedAt: "2026-11-17T23:00:00", endedAt: "2026-11-18T10:59:00", hasPlayerMessage: true },
  ]);
  expect(splitContacts([at("2026-11-17T23:00:00"), at("2026-11-18T11:00:00", "manager")])).toMatchObject([
    { number: 1, hasPlayerMessage: true },
    { number: 2, hasPlayerMessage: false },
  ]);
  // Начат в воскресенье, продолжен в понедельник.
  expect(numbers(["2026-11-15T23:00:00", "2026-11-16T01:00:00"])).toEqual([1]);
});

test("без ответа игрока на неделе это попытка, а не контакт", () => {
  const status = (messages: Parameters<typeof contactWeek>[0], account: string | null = null) =>
    weekStatus(contactWeek(messages, account, "2026-11-18"));
  const attempt = at("2026-11-16T10:00:00", "manager");
  expect(status([attempt])).toBe("attempt");
  expect(status([at("2026-11-10T10:00:00"), attempt])).toBe("attempt");
  expect(status([attempt, at("2026-11-18T10:00:00")])).toBe("done");
  expect(status([])).toBe("needed");
  expect(status([], "self_excluded")).toBe("forbidden");
});

test("в списке все игроки базы, карточка показывает то же самое", async () => {
  expect(await getContacts(db)).toEqual({ asOf: null, players: [] });
  await importData(db, { dialogs: readFileSync("public/dialogs.json"), players: readFileSync("public/players.csv") });
  const { players } = await getContacts(db);
  expect(players).toHaveLength(50);

  const week = (id: string) => players.find(({ playerId }) => playerId === id)!;
  expect(week("P1001").contacts.map(({ number }) => number)).toEqual([1]);
  expect(week("P1006")).toMatchObject({ contacts: [], previousCount: 2 });
  expect(week("P1013")).toMatchObject({ contacts: [{ number: 3, hasPlayerMessage: false }], previousCount: 2 });
  expect(week("P1041")).toMatchObject({ contacts: [], previousCount: 0, lastContactAt: null });
  expect(players.filter(({ isForbidden }) => isForbidden)).toHaveLength(1);
  const details = await getPlayerDetails(db, "P1013");
  expect(week("P1013")).toMatchObject(details.contactWeek!);
  expect(details.contacts.map(({ number }) => number)).toEqual([1, 2, 3]);

  // Метка в очереди совпадает со списком.
  const { items } = await getQueue(db);
  for (const item of items) expect(item.weekStatus, item.playerId).toBe(weekStatus(week(item.playerId)));

  const own = (await getContacts(db, "Алина")).players;
  expect(own.length).toBeLessThan(50);
  expect(own.every(({ managers }) => managers.includes("Алина"))).toBe(true);
});
