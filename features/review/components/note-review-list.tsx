import { FindingCard } from "@/features/analysis/components/finding-card";
import type { NoteView } from "@/features/dialogs/types";
import { Hint } from "@/shared/ui/hint";
import { FindingReviewControls } from "./finding-review-controls";
import styles from "./review.module.css";

interface Props {
  playerId: string;
  notes: NoteView[];
  messageOrder: string[];
  onOpenMessage: (messageId: string) => void;
}

export function NoteReviewList({ playerId, notes, messageOrder, onOpenMessage }: Props) {
  const reviewed = notes.filter(({ review }) => review).length;
  return (
    <section className={styles.section} aria-labelledby="notes-title">
      <h2 id="notes-title">
        <Hint text="Что менеджер сделал хорошо, а что мог лучше, по мнению AI. Отметьте, согласны ли вы: тогда пункт станет проверенным.">
          Качество ответов{notes.length > 0 && ` · проверено ${reviewed} из ${notes.length}`}
        </Hint>
      </h2>
      {notes.length === 0 ? (
        <p className={styles.hint}>AI не нашёл, что отметить в этом диалоге.</p>
      ) : (
        <p className={styles.hint}>Это предположения AI. Решение принимаете вы.</p>
      )}
      <ul className={styles.list}>
        {notes.map((note) => (
          <FindingCard key={note.id} note={note} messageOrder={messageOrder} onOpenMessage={onOpenMessage}>
            <FindingReviewControls playerId={playerId} note={note} />
          </FindingCard>
        ))}
      </ul>
    </section>
  );
}
