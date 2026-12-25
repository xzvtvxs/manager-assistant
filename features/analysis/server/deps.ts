import "server-only";
import { getDb } from "@/shared/server/db";
import { readEnv, requireOpenAiApiKey } from "@/shared/server/env";
import { generateJson } from "@/shared/server/llm";
import type { AnalysisDeps } from "./analyze-dialog";

/** Рабочие зависимости анализа. Без ключа сразу бросает понятную ошибку. */
export function analysisDeps(): AnalysisDeps {
  const env = readEnv();
  requireOpenAiApiKey(env);
  return { db: getDb(), generate: generateJson, model: env.OPENAI_MODEL };
}
