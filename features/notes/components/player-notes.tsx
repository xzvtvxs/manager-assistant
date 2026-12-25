import { useState } from "react";
import type { PlayerNoteView } from "@/features/dialogs/types";
import styles from "@/features/work/components/work.module.css";
import { useWorkMutation } from "@/features/work/hooks/use-work-mutation";
import { formatTimestamp } from "@/shared/lib/format-date";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { ConfirmButton } from "@/shared/ui/confirm-button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Textarea } from "@/shared/ui/textarea";
import { createNote, deleteNote, updateNote } from "../api";

interface Props {
  playerId: string;
  notes: PlayerNoteView[];
  /** Кто пишет новую заметку. */
  author: string | null;
}

export function PlayerNotes({ playerId, notes, author }: Props) {
  const [text, setText] = useState("");
  const { mutate, error, isPending } = useWorkMutation(playerId, createNote, "Заметка добавлена");
  return (
    <section className={styles.section} aria-labelledby="player-notes-title">
      <h2 id="player-notes-title">
        <Hint text="Запишите то, что важно помнить об игроке: договорённости, итоги звонка, привычки. Заметки видят все менеджеры, но не AI.">
          Заметки
        </Hint>
      </h2>
      <form
        className={styles.editor}
        onSubmit={(event) => {
          event.preventDefault();
          mutate({ playerId, author, text }, { onSuccess: () => setText("") });
        }}
      >
        <Textarea
          aria-label="Новая заметка"
          placeholder="Например: не звонить до обеда"
          rows={2}
          maxLength={5000}
          value={text}
          disabled={isPending}
          onChange={(event) => setText(event.target.value)}
        />
        <div className={styles.actions}>
          <Button type="submit" variant="primary" disabled={isPending || !text.trim()}>
            Добавить заметку
          </Button>
        </div>
        <ErrorMessage error={error} />
      </form>
      <ul className={styles.list}>
        {notes.map((note) => (
          <NoteItem key={note.id} playerId={playerId} note={note} />
        ))}
      </ul>
    </section>
  );
}

function NoteItem({ playerId, note: { id, author, text, createdAt } }: { playerId: string; note: PlayerNoteView }) {
  const [draft, setDraft] = useState<string | null>(null);
  const save = useWorkMutation(playerId, updateNote, "Заметка сохранена");
  const remove = useWorkMutation(playerId, deleteNote, "Заметка удалена");
  const isPending = save.isPending || remove.isPending;

  return (
    <Card as="li">
      <span className={styles.hint}>
        {author && `${author} · `}
        {formatTimestamp(createdAt)}
      </span>
      {draft === null ? (
        <>
          <p className={styles.text}>{text}</p>
          <div className={styles.actions}>
            <Button disabled={isPending} onClick={() => setDraft(text)}>
              Изменить
            </Button>
            <ConfirmButton
              question="Удалить заметку?"
              details="Заметка исчезнет у всех менеджеров. Вернуть её не получится."
              confirmText="Удалить"
              disabled={isPending}
              onConfirm={() => remove.mutate(id)}
            >
              Удалить
            </ConfirmButton>
          </div>
        </>
      ) : (
        <form
          className={styles.editor}
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate({ id, text: draft }, { onSuccess: () => setDraft(null) });
          }}
        >
          <Textarea
            aria-label="Текст заметки"
            rows={2}
            maxLength={5000}
            value={draft}
            disabled={isPending}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className={styles.actions}>
            <Button type="submit" variant="primary" disabled={isPending || !draft.trim()}>
              Сохранить
            </Button>
            <Button disabled={isPending} onClick={() => setDraft(null)}>
              Отменить
            </Button>
          </div>
        </form>
      )}
      <ErrorMessage error={save.error ?? remove.error} />
    </Card>
  );
}
