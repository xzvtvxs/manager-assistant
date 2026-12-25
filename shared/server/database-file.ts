import "server-only";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const MIGRATIONS_DIR = join(process.cwd(), "prisma/migrations");

/** Создаёт файл базы со всеми таблицами. */
export function createDatabaseFile(file: string, extraSql = ""): void {
  const sqlite = new DatabaseSync(file);
  try {
    const migrations = readdirSync(MIGRATIONS_DIR, { withFileTypes: true }).filter((entry) => entry.isDirectory());
    for (const name of migrations.map((entry) => entry.name).sort()) {
      sqlite.exec(readFileSync(join(MIGRATIONS_DIR, name, "migration.sql"), "utf8"));
    }
    sqlite.exec(extraSql);
  } finally {
    sqlite.close();
  }
}
