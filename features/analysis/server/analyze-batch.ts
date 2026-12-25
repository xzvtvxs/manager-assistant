import "server-only";
import { AppError } from "@/shared/server/errors";
import { ANALYSIS_CONCURRENCY } from "../criteria";
import type { AnalysisProgress } from "../types";
import { analyzeDialog, type AnalysisDeps } from "./analyze-dialog";
import { getAnalysisStatuses } from "./queries";

/** Анализирует не более `concurrency` диалогов сразу. Сбой одного не мешает остальным. */
export async function analyzeDialogs(
  deps: AnalysisDeps,
  dialogIds: string[],
  concurrency = ANALYSIS_CONCURRENCY,
): Promise<void> {
  const queue = [...dialogIds];
  const worker = async () => {
    for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
      try {
        await analyzeDialog(deps, id);
      } catch (error) {
        console.error(`Анализ ${id}:`, error);
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
}

const globalStore = globalThis as typeof globalThis & { vipAssistantBatchRunning?: boolean };

/**
 * Запускает анализ новых, устаревших и неудачных диалогов и сразу возвращает управление.
 * `schedule` выполняет работу в фоне. На Vercel это `after`: без него сервер остановился бы сразу после ответа.
 */
export async function startBatch(
  deps: AnalysisDeps,
  schedule: (task: () => Promise<void>) => void = (task) => void task(),
): Promise<{ started: number }> {
  if (globalStore.vipAssistantBatchRunning) {
    throw new AppError("analysis_running", "Анализ уже идёт.", 409);
  }
  globalStore.vipAssistantBatchRunning = true;
  let ids: string[];
  try {
    const statuses = await getAnalysisStatuses(deps.db);
    ids = statuses.filter(({ state }) => state !== "completed" && state !== "running").map(({ dialogId }) => dialogId);
  } catch (error) {
    globalStore.vipAssistantBatchRunning = false;
    throw error;
  }
  schedule(() =>
    analyzeDialogs(deps, ids).finally(() => {
      globalStore.vipAssistantBatchRunning = false;
    }),
  );
  return { started: ids.length };
}

export async function getProgress(db: AnalysisDeps["db"]): Promise<AnalysisProgress> {
  // Флаг читается до базы: иначе последний результат мог бы не попасть в ответ «анализ закончен».
  const batchRunning = globalStore.vipAssistantBatchRunning ?? false;
  return { batchRunning, dialogs: await getAnalysisStatuses(db) };
}
