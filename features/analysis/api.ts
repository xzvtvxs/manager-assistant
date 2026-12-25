import { BROWSER_STORAGE } from "@/shared/api/browser-storage-flag";
import { api } from "@/shared/api/client";
import { ANALYSIS_CONCURRENCY } from "./criteria";
import type { AnalysisProgress, DialogAnalysisStatus } from "./types";

export const fetchProgress = async (signal?: AbortSignal) =>
  (await api.get<AnalysisProgress>("/analysis", { signal })).data;

/**
 * Запускает анализ всех незавершённых диалогов.
 * Когда данные хранит браузер, сервер не может работать в фоне: диалоги идут частями, и готовое сохраняется после каждой.
 */
export async function startAnalysis(onPartReady: () => unknown): Promise<void> {
  if (!BROWSER_STORAGE) {
    await api.post("/analysis", {});
    return;
  }
  const ids = (await fetchProgress()).dialogs.filter(({ state }) => state !== "completed").map(({ dialogId }) => dialogId);
  for (let start = 0; start < ids.length; start += ANALYSIS_CONCURRENCY) {
    await api.post("/analysis", { dialogIds: ids.slice(start, start + ANALYSIS_CONCURRENCY) });
    await onPartReady();
  }
}

export const analyzeOne = async (dialogId: string) =>
  (await api.post<DialogAnalysisStatus>(`/analysis/${encodeURIComponent(dialogId)}`)).data;
