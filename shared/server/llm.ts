import "server-only";
import OpenAI, {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  AuthenticationError,
  NotFoundError,
  PermissionDeniedError,
  RateLimitError,
} from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { z } from "zod";
import { readEnv, requireOpenAiApiKey } from "./env";
import { AppError } from "./errors";

const TIMEOUT_MS = 120_000;

export interface StructuredRequest {
  instructions: string;
  input: string;
  schema: z.ZodType;
  schemaName: string;
  /** Для простых задач, например перевода, хватает "low". */
  effort?: "low" | "medium";
}

/** Возвращает разобранный JSON. Проверка по схеме остаётся за вызывающим кодом. */
export type GenerateJson = (request: StructuredRequest) => Promise<unknown>;

export function toLlmError(error: unknown): AppError {
  const fail = (message: string) => new AppError("llm_failed", message, 502);
  if (error instanceof AppError) return error;
  if (error instanceof APIConnectionTimeoutError) return fail("AI не ответил вовремя. Повторите попытку.");
  if (error instanceof APIConnectionError) return fail("Нет связи с OpenAI. Проверьте интернет и повторите попытку.");
  if (error instanceof AuthenticationError) return fail("OpenAI не принял ключ. Проверьте OPENAI_API_KEY в .env.local.");
  if (error instanceof PermissionDeniedError || error instanceof NotFoundError) {
    return fail("Модель недоступна для этого ключа. Проверьте OPENAI_MODEL в .env.local.");
  }
  if (error instanceof RateLimitError) {
    return error.code === "insufficient_quota"
      ? fail("На счёте OpenAI закончились средства. Пополните баланс и повторите попытку.")
      : fail("Превышен лимит запросов OpenAI. Подождите минуту и повторите попытку.");
  }
  if (error instanceof APIError) return fail(`OpenAI вернул ошибку ${error.status ?? ""}. Повторите попытку.`);
  return fail("Не удалось получить ответ AI. Повторите попытку.");
}

export const generateJson: GenerateJson = async ({ instructions, input, schema, schemaName, effort = "medium" }) => {
  const env = readEnv();
  const client = new OpenAI({ apiKey: requireOpenAiApiKey(env), timeout: TIMEOUT_MS, maxRetries: 2 });
  const response = await client.responses.create({
    model: env.OPENAI_MODEL,
    instructions,
    input,
    reasoning: { effort },
    text: { format: zodTextFormat(schema, schemaName) },
    store: false,
  });
  if (response.status !== "completed" || !response.output_text) {
    throw new AppError("llm_failed", "AI не дал полного ответа. Повторите попытку.", 502);
  }
  return JSON.parse(response.output_text);
};
