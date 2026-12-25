import { existsSync, readFileSync } from "node:fs";
import { importData } from "@/features/data-import/server/import-data";
import { getDb } from "@/shared/server/db";
import { AppError } from "@/shared/server/errors";

// Без аргументов загружаются образцы: npm run db:import -- [dialogs.json] [players.csv]
const [dialogsPath = "public/dialogs.json", playersPath = "public/players.csv"] = process.argv.slice(2);

function describeError(error: unknown): string {
  if (error instanceof AppError) return [error.message, ...(error.details ?? []).map((item) => `- ${item}`)].join("\n");
  const code = (error as { code?: unknown } | null)?.code;
  if (code === "ENOENT") return `Файл не найден: ${(error as NodeJS.ErrnoException).path}`;
  if (code === "P2021") return "В базе нет таблиц. Сначала выполните npm run db:migrate.";
  return String(error);
}

async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const files = { dialogs: readFileSync(dialogsPath), players: readFileSync(playersPath) };
  const db = getDb();
  try {
    const summary = await importData(db, files);
    console.log(
      `Загружено: игроков ${summary.players}, диалогов ${summary.dialogs}, сообщений ${summary.messages}. ` +
        `Дата «сегодня»: ${summary.asOf}.\n` +
        `Новых диалогов: ${summary.newDialogs}, изменившихся: ${summary.changedDialogs}.`,
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(describeError(error));
  process.exitCode = 1;
});
