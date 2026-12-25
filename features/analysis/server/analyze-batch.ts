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

const globalStore = globalThis as typeof globalThis & { vipAssistantBatches?: WeakSet<AnalysisDeps["db"]> };
/** Базы, для которых сейчас идёт пакетный анализ. */
const runningBatches = (globalStore.vipAssistantBatches ??= new WeakSet());

/**
 * Запускает анализ новых, устаревших и неудачных диалогов и сразу возвращает управление.
 * `schedule` выполняет работу в фоне. `only` оставляет из них только перечисленные диалоги.
 */
export async function startBatch(
  deps: AnalysisDeps,
  schedule: (task: () => Promise<void>) => void = (task) => void task(),
  only?: string[],
): Promise<{ started: number }> {
  if (runningBatches.has(deps.db)) {
    throw new AppError("analysis_running", "Анализ уже идёт.", 409);
  }
  runningBatches.add(deps.db);
  let ids: string[];
  try {
    const statuses = await getAnalysisStatuses(deps.db);
    ids = statuses
      .filter(({ state, dialogId }) => state !== "completed" && state !== "running" && (only?.includes(dialogId) ?? true))
      .map(({ dialogId }) => dialogId);
  } catch (error) {
    runningBatches.delete(deps.db);
    throw error;
  }
  schedule(() =>
    analyzeDialogs(deps, ids).finally(() => {
      runningBatches.delete(deps.db);
    }),
  );
  return { started: ids.length };
}

export async function getProgress(db: AnalysisDeps["db"]): Promise<AnalysisProgress> {
  // Флаг читается до базы: иначе последний результат мог бы не попасть в ответ «анализ закончен».
  const batchRunning = runningBatches.has(db);
  return { batchRunning, dialogs: await getAnalysisStatuses(db) };
}
