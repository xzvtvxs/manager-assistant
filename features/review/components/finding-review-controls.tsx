import { useState } from "react";
import type { NoteView } from "@/features/dialogs/types";
import { useWorkMutation } from "@/features/work/hooks/use-work-mutation";
import type { ReviewDecision } from "@/shared/server/generated/prisma/enums";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { SegmentedControl } from "@/shared/ui/segmented-control";
import { Textarea } from "@/shared/ui/textarea";
import { saveReview } from "../api";
import styles from "./review.module.css";

const DECISIONS = [
  { value: "accepted", label: "Согласен", hint: "Подтвердить вывод AI. Повторное нажатие снимает решение." },
  { value: "rejected", label: "Не согласен", hint: "Отклонить вывод AI, если он ошибся. Повторное нажатие снимает решение." },
] as const;

/** Повторное нажатие на решение снимает его. */
export function FindingReviewControls({ playerId, note }: { playerId: string; note: NoteView }) {
  const savedComment = note.review?.comment ?? "";
  const decision = note.review?.decision ?? null;
  const [comment, setComment] = useState(savedComment);
  const { mutate, error, isPending } = useWorkMutation(playerId, saveReview);

  const save = (next: ReviewDecision | null) => mutate({ noteId: note.id, decision: next, comment });
  const toggle = (value: ReviewDecision) => save(decision === value ? null : value);

  return (
    <div className={styles.controls}>
      <Textarea
        aria-label={`Комментарий: ${note.summary}`}
        data-hint="Необязательное пояснение к решению. Сохраняется вместе с ним."
        placeholder="Комментарий, если нужен"
        rows={2}
        maxLength={2000}
        value={comment}
        disabled={isPending}
        onChange={(event) => setComment(event.target.value)}
      />
      <div className={styles.actions}>
        <SegmentedControl
          label={`Решение: ${note.summary}`}
          options={DECISIONS}
          selected={decision ? [decision] : []}
          disabled={isPending}
          onToggle={toggle}
        />
        {decision && comment.trim() !== savedComment && (
          <Button
            variant="primary"
            data-hint="Сохранить новый комментарий. Решение останется прежним."
            disabled={isPending}
            onClick={() => save(decision)}
          >
            Сохранить комментарий
          </Button>
        )}
      </div>
      {!decision && comment.trim() && <p className={styles.hint}>Комментарий сохранится вместе с решением.</p>}
      <ErrorMessage error={error} />
    </div>
  );
}
