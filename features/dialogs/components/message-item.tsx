import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/format-date";
import type { DialogMessage } from "../types";
import styles from "./conversation.module.css";

export const messageElementId = (messageId: string) => `message-${messageId}`;

interface Props {
  message: DialogMessage;
  number: number;
  manager: string;
  isHighlighted: boolean;
}

export function MessageItem({ message: { id, author, sentAt, text }, number, manager, isHighlighted }: Props) {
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
    </li>
  );
}
