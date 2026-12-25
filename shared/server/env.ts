import "server-only";
import { z } from "zod";
import { DEFAULT_DATABASE_URL } from "./database-url";
import { AppError } from "./errors";

// Пустая строка в .env.local означает, что значение не задано.
const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const DEFAULT_OPENAI_MODEL = "gpt-6.2-sol";

const envSchema = z.object({
  DATABASE_URL: optionalString.transform((value) => value ?? DEFAULT_DATABASE_URL),
  OPENAI_API_KEY: optionalString,
  OPENAI_MODEL: optionalString.transform((value) => value ?? DEFAULT_OPENAI_MODEL),
});

export type Env = z.infer<typeof envSchema>;

export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  return envSchema.parse(source);
}

export function requireOpenAiApiKey(env: Env = readEnv()): string {
  if (!env.OPENAI_API_KEY) {
    throw new AppError(
      "llm_not_configured",
      "Не задан ключ OPENAI_API_KEY. Добавьте его в .env.local и перезапустите приложение.",
      503,
    );
  }
  return env.OPENAI_API_KEY;
}
