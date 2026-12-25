import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DialogView } from "@/features/dialogs/types";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { analyzeOne } from "../api";
import type { AnalysisState } from "../types";
import styles from "./analysis-panel.module.css";
import { AnalysisSummary } from "./analysis-summary";

const STATE_NOTES: Record<Exclude<AnalysisState, "completed">, string> = {
  not_analyzed: "Диалог ещё не проанализирован.",
  running: "Анализируем диалог. Обычно это занимает до пары минут.",
  error: "Последний анализ не удался.",
  stale: "Переписка или профиль изменились после анализа.",
};

/** Разбор диалога. Прошлый успешный анализ виден и тогда, когда он устарел или повтор не удался. */
export function AnalysisPanel({ dialog, onOpenMessage }: { dialog: DialogView; onOpenMessage: (id: string) => void }) {
  const queryClient = useQueryClient();
  const { mutate, error, isPending } = useMutation({
    mutationFn: () => analyzeOne(dialog.id),
    onSettled: () => queryClient.invalidateQueries(),
  });
  const { analysis, analysisState, analysisError } = dialog;
  const state = isPending ? "running" : analysisState;

  return (
    <section className={styles.section} aria-labelledby="analysis-title">
      <h2 id="analysis-title">Разбор</h2>
      {state !== "completed" && (
        <div className={styles.notice} role="status">
          <p>
            {STATE_NOTES[state]} {state === "error" && analysisError}
            {analysis && state !== "running" && " Ниже — прошлый анализ."}
          </p>
          {state !== "running" && (
            <Button onClick={() => mutate()}>{state === "not_analyzed" ? "Проанализировать" : "Повторить анализ"}</Button>
          )}
        </div>
      )}
      <ErrorMessage error={error} />
      {analysis && (
        <AnalysisSummary
          analysis={analysis}
          messageOrder={dialog.messages.map(({ id }) => id)}
          onOpenMessage={onOpenMessage}
        />
      )}
    </section>
  );
}
