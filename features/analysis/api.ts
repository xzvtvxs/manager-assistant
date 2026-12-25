import { api } from "@/shared/api/client";
import type { AnalysisProgress, DialogAnalysisStatus } from "./types";

export const fetchProgress = async (signal: AbortSignal) =>
  (await api.get<AnalysisProgress>("/analysis", { signal })).data;

export const startAnalysis = async () => (await api.post<{ started: number }>("/analysis")).data;

export const analyzeOne = async (dialogId: string) =>
  (await api.post<DialogAnalysisStatus>(`/analysis/${encodeURIComponent(dialogId)}`)).data;
