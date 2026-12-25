import { useState } from "react";
import type { ReplyView } from "@/features/dialogs/types";
import { useUiStore } from "@/shared/store/ui-store";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { markReplyUsed } from "../api";
import { useWorkMutation } from "../hooks/use-work-mutation";
import styles from "./work.module.css";

interface Props {
  playerId: string;
  dialogId: string;
  replies: ReplyView[];
}

export function ReplyOptions({ playerId, dialogId, replies }: Props) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const reply =
    replies.find(({ id }) => id === selectedId) ?? replies.find(({ usedText }) => usedText !== null) ?? replies[0];

  return (
    <section className={styles.section} aria-labelledby="replies-title">
      <h2 id="replies-title">Варианты ответа</h2>
      {reply ? (
        <>
          <div className={styles.options} role="group" aria-label="Подход">
            {replies.map(({ id, approach, usedText }) => (
              <Button key={id} aria-pressed={id === reply.id} onClick={() => setSelectedId(id)}>
                {approach}
                {usedText !== null && " ✓"}
              </Button>
            ))}
          </div>
          <ReplyEditor key={reply.id} playerId={playerId} draftKey={`${dialogId}:${reply.id}`} reply={reply} />
        </>
      ) : (
        <p className={styles.hint}>Для этого диалога сообщение игроку не предлагается.</p>
      )}
    </section>
  );
}

function ReplyEditor({ playerId, draftKey, reply }: { playerId: string; draftKey: string; reply: ReplyView }) {
  const draft = useUiStore((state) => state.replyDrafts[draftKey]);
  const setReplyDraft = useUiStore((state) => state.setReplyDraft);
  const clearReplyDraft = useUiStore((state) => state.clearReplyDraft);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const { mutate, error, isPending } = useWorkMutation(playerId, markReplyUsed);

  const saved = reply.usedText ?? reply.text;
  const text = draft ?? saved;
  const notes = text.match(/\[[^\]]+\]/g);
  const isSaved = reply.usedText !== null && text.trim() === reply.usedText;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  };

  return (
    <div className={styles.editor}>
      <p className={styles.badges}>
        {reply.isSafeTemplate && <Badge>Готовый безопасный шаблон</Badge>}
        {reply.usedText !== null && <Badge tone="success">Использован</Badge>}
      </p>
      <textarea
        className={styles.textarea}
        aria-label="Текст ответа"
        rows={6}
        maxLength={5000}
        value={text}
        disabled={isPending}
        onChange={(event) => {
          setReplyDraft(draftKey, event.target.value);
          setCopyState("idle");
        }}
      />
      {notes && <p className={styles.warning}>Перед отправкой заполните: {[...new Set(notes)].join(", ")}</p>}
      <div className={styles.actions}>
        <Button primary disabled={!text.trim()} onClick={copy}>
          {copyState === "copied" ? "Скопировано" : "Скопировать"}
        </Button>
        <Button
          disabled={isPending || isSaved || !text.trim()}
          onClick={() => mutate({ id: reply.id, text }, { onSuccess: () => clearReplyDraft(draftKey) })}
        >
          Отметить использованным
        </Button>
        {draft !== undefined && draft !== saved && (
          <Button disabled={isPending} onClick={() => clearReplyDraft(draftKey)}>
            Сбросить правки
          </Button>
        )}
      </div>
      <p className={styles.hint} role="status">
        {copyState === "failed"
          ? "Не удалось скопировать. Выделите текст и скопируйте вручную."
          : "Приложение ничего не отправляет: вставьте текст в свой мессенджер."}
      </p>
      <ErrorMessage error={error} />
    </div>
  );
}
