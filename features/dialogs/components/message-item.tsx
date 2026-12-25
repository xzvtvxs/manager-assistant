import { deleteMessage } from "@/features/messages/api";
import { useWorkMutation } from "@/features/work/hooks/use-work-mutation";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/format-date";
import { Badge } from "@/shared/ui/badge";
import { ConfirmButton } from "@/shared/ui/confirm-button";
import { ErrorMessage } from "@/shared/ui/error-message";
import type { DialogMessage } from "../types";
import styles from "./conversation.module.css";

export const messageElementId = (messageId: string) => `message-${messageId}`;

interface Props {
  playerId: string;
  message: DialogMessage;
  number: number;
  manager: string;
  isHighlighted: boolean;
  /** Перевод на русский, если он нужен, готов и не скрыт. */
  translation?: string;
}

export function MessageItem({ playerId, message, number, manager, isHighlighted, translation }: Props) {
  const { id, author, sentAt, text, isManual, isMailing } = message;
  return (
    <li
      id={messageElementId(id)}
      className={cn(styles.message, author === "manager" && styles.fromManager, isHighlighted && styles.highlighted)}
      aria-current={isHighlighted || undefined}
      tabIndex={-1}
    >
      <span className={styles.meta}>
        №{number} · {author === "player" ? "Игрок" : manager} · {formatDateTime(sentAt)}
      </span>
      <p className={styles.text}>{text}</p>
      {translation && <p className={cn(styles.text, styles.translation)}>{translation}</p>}
      {isManual && <ManualNote playerId={playerId} messageId={id} isMailing={isMailing} />}
    </li>
  );
}

function ManualNote({ playerId, messageId, isMailing }: { playerId: string; messageId: string; isMailing: boolean }) {
  const { mutate, error, isPending } = useWorkMutation(playerId, deleteMessage, "Сообщение удалено");
  return (
    <>
      <span className={styles.manual}>
        <Badge hint="Это сообщение добавили в приложении, в загруженных файлах его нет. Если оно появится в новом файле, дубля не будет.">
          {isMailing ? "Рассылка" : "Добавлено вручную"}
        </Badge>
        <ConfirmButton
          size="small"
          question="Удалить сообщение?"
          details="Сообщение исчезнет из переписки в приложении. Если это ответ из вариантов или рассылка, они снова будут считаться неотправленными."
          confirmText="Удалить"
          disabled={isPending}
          onConfirm={() => mutate(messageId)}
        >
          Удалить
        </ConfirmButton>
      </span>
      <ErrorMessage error={error} />
    </>
  );
}
