import { expect, test } from "vitest";
import { ImportError } from "@/features/data-import/server/import-error";
import { normalizeData } from "@/features/data-import/server/normalize-data";
import { parseCsv } from "@/features/data-import/server/parse-csv";
import { playerRowSchema } from "@/features/data-import/schemas";

const columns = Object.keys(playerRowSchema.shape);
const bytes = (text: string) => new TextEncoder().encode(text);

function csv(...rows: Record<string, string>[]) {
  return bytes([columns.join(","), ...rows.map((row) => columns.map((name) => row[name] ?? "").join(","))].join("\n"));
}

const message = { from: "player", sent_at: "2026-11-17T21:40:00", text: "Привет" };
const dialog = { dialog_id: "D1", player_id: "P1", manager: "Алина", channel: "email", messages: [message] };
const json = (...dialogs: unknown[]) => bytes(JSON.stringify({ dialogs }));

function issuesOf(dialogs: Uint8Array, players: Uint8Array): string[] {
  try {
    normalizeData(dialogs, players);
  } catch (error) {
    if (error instanceof ImportError) return error.details ?? [];
    throw error;
  }
  return [];
}

test("CSV: кавычки, CRLF, перенос внутри ячейки и номера строк", () => {
  expect(parseCsv('a,b\r\n"x, ""y""","1\n2"\r\nc,\r\n\r\n')).toEqual([
    { line: 1, cells: ["a", "b"] },
    { line: 2, cells: ['x, "y"', "1\n2"] },
    { line: 4, cells: ["c", ""] },
  ]);
  expect(() => parseCsv('a\n"не закрыта')).toThrow();
  expect(() => parseCsv('a\n"x"y')).toThrow();
});

test("пустое поле профиля — неизвестно, а не ноль; пробелы вокруг ID не важны", () => {
  const { players, dialogs } = normalizeData(
    json({ ...dialog, player_id: " P1 ", messages: [{ ...message, text: "  Привет " }] }),
    csv({ player_id: "P1 ", pending_withdrawal_usd: "0" }),
  );
  expect(players[0]).toMatchObject({ id: "P1", pendingWithdrawalUsd: 0, deposits30dUsd: null, birthday: null });
  expect(dialogs[0]).toMatchObject({ playerId: "P1" });
  expect(dialogs[0].messages[0].text).toBe("  Привет ");
});

test("дата «сегодня» берётся из самого позднего сообщения, если нет as_of", () => {
  const messages = [message, { ...message, sent_at: "2026-11-19T01:00:00+05:00" }, { ...message, sent_at: "2026-11-18T10:00" }];
  // 01:00 +05:00 — это 20:00 UTC 18 ноября, позже остальных.
  expect(normalizeData(json({ ...dialog, messages }), csv({ player_id: "P1" })).asOf).toBe("2026-11-19");
  expect(issuesOf(json(), csv({ player_id: "P1" }))).toEqual([expect.stringContaining("as_of")]);
});

test("ошибки обоих файлов показываются вместе и с местом", () => {
  const badDialog = { ...dialog, extra: 1, messages: [{ from: "bot", sent_at: "2026-02-30T10:00:00", text: " " }] };
  expect(
    issuesOf(
      json(badDialog, { ...dialog, dialog_id: "D2", channel: undefined }),
      csv(
        { player_id: "P1", birthday: "1990-02-30", deposits_30d_count: "1.5" },
        { player_id: "" },
      ),
    ),
  ).toEqual([
    "dialogs.json, dialogs[0].messages[0].from (D1): допустимые значения: player, manager",
    "dialogs.json, dialogs[0].messages[0].sent_at (D1): ожидаются дата и время ISO 8601, например 2026-11-17T21:40:00",
    "dialogs.json, dialogs[0].messages[0].text (D1): значение не должно быть пустым",
    "dialogs.json, dialogs[0] (D1): неизвестные поля: extra",
    "dialogs.json, dialogs[1].channel (D2): обязательное поле отсутствует",
    "players.csv, строка 2, deposits_30d_count: ожидается целое число не меньше нуля",
    "players.csv, строка 2, birthday: ожидается существующая дата в формате ГГГГ-ММ-ДД",
    "players.csv, строка 3, player_id: значение не должно быть пустым",
  ]);
});

test("дубли, неизвестный игрок и неверная структура отклоняются", () => {
  const players = csv({ player_id: "P1" });
  expect(issuesOf(json(dialog, dialog), players)).toEqual(["dialogs.json: dialog_id D1 повторяется"]);
  expect(issuesOf(json(dialog), csv({ player_id: "P1" }, { player_id: " P1" }))).toEqual([
    "players.csv, строка 3: player_id P1 повторяется",
  ]);
  expect(issuesOf(json({ ...dialog, player_id: "P9" }), players)).toEqual([
    "dialogs.json, диалог D1: игрока P9 нет в players.csv",
  ]);
  expect(issuesOf(json(dialog), bytes(`${columns.join(",")}\nP1,LUNA`))).toEqual([
    "players.csv, строка 2: столбцов 2, ожидается 22",
  ]);
  expect(issuesOf(json(dialog), bytes("player_id,vip"))).toHaveLength(2);
  expect(issuesOf(bytes(""), bytes(""))).toHaveLength(2);
  expect(issuesOf(json(dialog), new Uint8Array([0xcf, 0xf0]))).toEqual([
    "players.csv: файл должен быть в кодировке UTF-8",
  ]);
});
