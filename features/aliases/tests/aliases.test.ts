import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test } from "vitest";
import { playerName } from "@/features/aliases/api";
import { aliasUpdateSchema } from "@/features/aliases/schemas";
import { getAliases, setAlias } from "@/features/aliases/server/aliases";
import { importData } from "@/features/data-import/server/import-data";
import { searchPlayers } from "@/features/queue/search";
import { getQueue } from "@/features/queue/server/queries";
import { createDb } from "@/shared/server/db";
import { createTestDatabase } from "@/shared/tests/test-db";

let database: ReturnType<typeof createTestDatabase>;
let db: ReturnType<typeof createDb>;

const importFiles = () =>
  importData(db, { dialogs: readFileSync("public/dialogs.json"), players: readFileSync("public/players.csv") });

beforeEach(async () => {
  database = createTestDatabase();
  db = createDb(database.url);
  await importFiles();
});

afterEach(async () => {
  await db.$disconnect();
  database.remove();
});

test("псевдоним сохраняется, переживает импорт, не портит анализ и убирается", async () => {
  await setAlias(db, "P1007", "Саша");
  await setAlias(db, "P1007", "Саша из Риги");
  expect(await importFiles()).toMatchObject({ newDialogs: 0, changedDialogs: 0 });
  expect(await getAliases(db)).toEqual({ P1007: "Саша из Риги" });
  await setAlias(db, "P1007", null);
  expect(await getAliases(db)).toEqual({});
  await expect(setAlias(db, "нет", "x")).rejects.toMatchObject({ status: 404 });
});

test("пустой псевдоним означает «убрать», слишком длинный отклоняется", () => {
  expect(aliasUpdateSchema.parse({ alias: "  Саша " })).toEqual({ alias: "Саша" });
  expect(aliasUpdateSchema.parse({ alias: "   " })).toEqual({ alias: null });
  expect(aliasUpdateSchema.safeParse({ alias: "я".repeat(61) }).success).toBe(false);
});

test("имя показывается с ID в скобках, поиск находит и по имени, и по ID", async () => {
  const aliases = { P1007: "Саша" };
  expect(playerName(aliases, "P1007")).toBe("Саша (P1007)");
  expect(playerName(aliases, "P1008")).toBe("P1008");

  const queue = await getQueue(db);
  const ids = (search: string) => {
    const found = searchPlayers(queue, search, aliases)!;
    return [...found.inQueue, ...found.others].map(({ playerId }) => playerId);
  };
  expect(ids("саш")).toEqual(["P1007"]);
  expect(ids("p1007")).toEqual(["P1007"]);
});
