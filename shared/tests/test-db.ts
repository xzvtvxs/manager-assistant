import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const migrationsDir = join(process.cwd(), "prisma/migrations");

/** Временная база со всеми миграциями. `extraSql` позволяет, например, добавить триггер. */
export function createTestDatabase(extraSql = "") {
  const dir = mkdtempSync(join(tmpdir(), "vip-assistant-"));
  const file = join(dir, "test.db");
  const sqlite = new DatabaseSync(file);
  for (const entry of readdirSync(migrationsDir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      sqlite.exec(readFileSync(join(migrationsDir, entry.name, "migration.sql"), "utf8"));
    }
  }
  sqlite.exec(extraSql);
  sqlite.close();
  return { url: `file:${file}`, remove: () => rmSync(dir, { recursive: true, force: true }) };
}
