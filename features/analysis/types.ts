/** Состояние анализа диалога, см. docs/product-overview.md. */
export type AnalysisState = "not_analyzed" | "running" | "completed" | "error" | "stale";

export interface DialogAnalysisStatus {
  dialogId: string;
  state: AnalysisState;
  errorMessage: string | null;
}

export interface AnalysisProgress {
  /** Идёт пакетный анализ. */
  batchRunning: boolean;
  /** Диалоги, в которых есть сообщения. */
  dialogs: DialogAnalysisStatus[];
}
