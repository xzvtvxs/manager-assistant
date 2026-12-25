import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DialogView } from "@/features/dialogs/types";
import { Button } from "@/shared/ui/button";
import { ConfirmButton } from "@/shared/ui/confirm-button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Loader } from "@/shared/ui/loader";
import { Notice } from "@/shared/ui/notice";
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
    <div className={styles.section}>
      {state !== "completed" && (
        <Notice role="status">
          {state === "running" ? (
            <Loader>{STATE_NOTES[state]}</Loader>
          ) : (
            <p>
              {STATE_NOTES[state]} {state === "error" && analysisError}
              {analysis && " Ниже — прошлый анализ."}
            </p>
          )}
          {state !== "running" && (
            <Button
              data-hint={
                state === "not_analyzed"
                  ? "AI прочитает переписку и профиль, коротко расскажет, что происходит, и предложит ответы и план действий."
                  : "AI заново прочитает переписку и профиль и составит новый план. Отметки о выполненных шагах в нём не сохранятся."
              }
              onClick={() => mutate()}
            >
              {state === "not_analyzed" ? "Проанализировать" : "Повторить анализ"}
            </Button>
          )}
        </Notice>
      )}
      {state === "completed" && (
        <div>
          <ConfirmButton
            data-hint="Пригодится, если разбор кажется неточным: AI прочитает переписку и профиль ещё раз."
            question="Проанализировать чат заново?"
            details="AI составит новый разбор, ответы и план вместо нынешних. Отметки о выполненных шагах и решения тимлида придётся поставить заново. Всё, что уже сделано, останется в истории."
            confirmText="Проанализировать"
            onConfirm={() => mutate()}
          >
            Проанализировать заново
          </ConfirmButton>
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
    </div>
  );
}
