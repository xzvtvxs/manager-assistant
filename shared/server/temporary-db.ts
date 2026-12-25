import "server-only";
import { existsSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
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

/**
 * База для Vercel: писать там можно только во временную папку. Данные загружают на странице «Данные и анализ».
 * Они живут, пока работает сервер: после его перезапуска или нового деплоя база снова пустая.
 */
export function temporaryDatabaseUrl(dir = tmpdir()): string {
  const file = join(dir, "vip-assistant.db");
  if (!existsSync(file)) {
    // Готовое имя файл получает только после создания всех таблиц.
    const draft = `${file}.new`;
    rmSync(draft, { force: true });
    createDatabaseFile(draft);
    renameSync(draft, file);
  }
  return `file:${file}`;
}
