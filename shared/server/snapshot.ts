import "server-only";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { gunzipSync, gzipSync } from "node:zlib";
import { z } from "zod";
import { browserSession, type BrowserSession } from "./browser-session";
import { createDatabaseFile } from "./database-file";
import { createDb } from "./db";
import { AppError } from "./errors";

const MAX_UNPACKED_BYTES = 64 * 1024 * 1024;
const snapshotSchema = z.record(
  z.string(),
  z.object({ columns: z.array(z.string()), rows: z.array(z.array(z.union([z.string(), z.number(), z.null()]))) }),
);

const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

function tableNames(sqlite: DatabaseSync): string[] {
  const tables = sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite%'").all();
  return tables.map(({ name }) => String(name));
}

const columnNames = (sqlite: DatabaseSync, table: string) =>
  sqlite.prepare(`PRAGMA table_info(${quote(table)})`).all().map(({ name }) => String(name));

/** Все данные базы одной сжатой строкой. */
function pack(file: string): string {
  const sqlite = new DatabaseSync(file, { readOnly: true });
  try {
    const tables = tableNames(sqlite).map((table) => {
      const columns = columnNames(sqlite, table);
      const rows = sqlite.prepare(`SELECT * FROM ${quote(table)}`).all();
      return [table, { columns, rows: rows.map((row) => columns.map((column) => row[column])) }];
    });
    return gzipSync(JSON.stringify(Object.fromEntries(tables))).toString("base64");
  } finally {
    sqlite.close();
  }
}

/** Снимку из браузера не доверяем: принимаются только известные таблицы и колонки. */
function unpack(file: string, snapshot: string): void {
  const sqlite = new DatabaseSync(file, { enableForeignKeyConstraints: false });
  try {
    const json = gunzipSync(Buffer.from(snapshot, "base64"), { maxOutputLength: MAX_UNPACKED_BYTES });
    const data = snapshotSchema.parse(JSON.parse(json.toString("utf8")));
    sqlite.exec("BEGIN");
    for (const table of tableNames(sqlite)) {
      if (!Object.hasOwn(data, table)) continue;
      const { columns, rows } = data[table];
      const known = new Set(columnNames(sqlite, table));
      if (!columns.every((column) => known.has(column))) throw new Error(`Неизвестная колонка в таблице ${table}`);
      const insert = sqlite.prepare(
        `INSERT INTO ${quote(table)} (${columns.map(quote).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`,
      );
      for (const row of rows) insert.run(...(row as SQLInputValue[]));
    }
    sqlite.exec("COMMIT");
  } catch (error) {
    console.error("Снимок данных:", error);
    throw new AppError("snapshot_invalid", "Данные в браузере повреждены. Очистите данные сайта и загрузите файлы снова.", 422);
  } finally {
    sqlite.close();
  }
}

/**
 * Выполняет запрос на базе, собранной из снимка браузера, и возвращает новый снимок.
 * База живёт один запрос: на Vercel сервер ничего не хранит.
 */
export async function withSnapshot<T>(snapshot: string | null, run: () => Promise<T>) {
  const dir = await mkdtemp(join(tmpdir(), "vip-assistant-"));
  const file = join(dir, "session.db");
  try {
    createDatabaseFile(file);
    if (snapshot) unpack(file, snapshot);
    const session: BrowserSession = { db: createDb(`file:${file}`), background: [] };
    let result: T;
    try {
      result = await browserSession.run(session, async () => {
        const value = await run();
        await Promise.all(session.background);
        return value;
      });
    } finally {
      await session.db.$disconnect();
    }
    return { result, snapshot: pack(file) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
