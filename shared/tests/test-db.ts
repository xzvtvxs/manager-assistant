import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDatabaseFile } from "@/shared/server/database-file";

/** Временная база со всеми миграциями. `extraSql` позволяет, например, добавить триггер. */
export function createTestDatabase(extraSql = "") {
  const dir = mkdtempSync(join(tmpdir(), "vip-assistant-"));
  const file = join(dir, "test.db");
  createDatabaseFile(file, extraSql);
  return { url: `file:${file}`, remove: () => rmSync(dir, { recursive: true, force: true }) };
}
