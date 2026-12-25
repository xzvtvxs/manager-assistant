"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { analyzeOne, startAnalysis } from "../api";
import { useAnalysisStatus } from "../hooks/use-analysis-status";
import styles from "./analyze-button.module.css";
import { BatchProgress } from "./batch-progress";

export function AnalyzeButton() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["analysis"] });
  const { data, error } = useAnalysisStatus();
  const start = useMutation({ mutationFn: () => startAnalysis(refresh), onSettled: refresh });
  const retry = useMutation({ mutationFn: analyzeOne, onSettled: refresh });

  if (error) return <ErrorMessage error={error} />;
  if (!data || data.dialogs.length === 0) return null;

  const pending = data.dialogs.filter(({ state }) => state !== "completed" && state !== "running").length;
  const failure = start.error ?? retry.error;

  return (
    <section className={styles.section} aria-labelledby="analysis-title">
      <h2 id="analysis-title">
        <Hint text="AI читает переписки и готовит разбор, варианты ответа и план. Игрокам ничего не отправляется.">AI-анализ</Hint>
      </h2>
      <BatchProgress
        progress={data}
        retryingId={retry.isPending ? retry.variables : null}
        onRetry={(dialogId) => retry.mutate(dialogId)}
      />
      <Button
        variant="primary"
        className={styles.button}
        data-hint="Разобрать новые и изменившиеся диалоги, а также те, где была ошибка. Готовые повторно не разбираются."
        isLoading={data.batchRunning || start.isPending}
        disabled={pending === 0}
        onClick={() => start.mutate()}
      >
        {data.batchRunning || start.isPending ? "Анализируем…" : pending ? `Проанализировать диалоги: ${pending}` : "Всё проанализировано"}
      </Button>
      <ErrorMessage error={failure} />
    </section>
  );
}
