"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { analyzeOne, startAnalysis } from "../api";
import { useAnalysisStatus } from "../hooks/use-analysis-status";
import styles from "./analyze-button.module.css";
import { BatchProgress } from "./batch-progress";

export function AnalyzeButton() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["analysis"] });
  const { data, error } = useAnalysisStatus();
  const start = useMutation({ mutationFn: startAnalysis, onSettled: refresh });
  const retry = useMutation({ mutationFn: analyzeOne, onSettled: refresh });

  if (error) return <p role="alert">{error.message}</p>;
  if (!data || data.dialogs.length === 0) return null;

  const pending = data.dialogs.filter(({ state }) => state !== "completed" && state !== "running").length;
  const failure = start.error ?? retry.error;

  return (
    <section className={styles.section} aria-labelledby="analysis-title">
      <h2 id="analysis-title">AI-анализ</h2>
      <BatchProgress
        progress={data}
        retryingId={retry.isPending ? retry.variables : null}
        onRetry={(dialogId) => retry.mutate(dialogId)}
      />
      <button
        type="button"
        className={styles.button}
        disabled={data.batchRunning || start.isPending || pending === 0}
        onClick={() => start.mutate()}
      >
        {data.batchRunning ? "Анализируем…" : pending ? `Проанализировать диалоги: ${pending}` : "Всё проанализировано"}
      </button>
      {failure && <p role="alert">{failure.message}</p>}
    </section>
  );
}
