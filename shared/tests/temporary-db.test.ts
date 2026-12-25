import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { createDb } from "@/shared/server/db";
import { temporaryDatabaseUrl } from "@/shared/server/temporary-db";

test("временная база создаётся с таблицами и не затирается при повторном обращении", async () => {
  const dir = mkdtempSync(join(tmpdir(), "vip-assistant-"));
  try {
    const first = createDb(temporaryDatabaseUrl(dir));
    await first.player.create({ data: { id: "P1" } });
    await first.$disconnect();

    const second = createDb(temporaryDatabaseUrl(dir));
    expect(await second.player.count()).toBe(1);
    await second.$disconnect();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
