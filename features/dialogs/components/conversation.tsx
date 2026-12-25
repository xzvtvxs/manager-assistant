import type { DialogView } from "../types";
import styles from "./conversation.module.css";
import { MessageItem } from "./message-item";

export function Conversation({ dialog, highlightedId }: { dialog: DialogView; highlightedId: string | null }) {
  return (
    <ol className={styles.messages} aria-label="Переписка">
      {dialog.messages.map((message, index) => (
        <MessageItem
          key={message.id}
          message={message}
          number={index + 1}
          manager={dialog.manager}
          isHighlighted={message.id === highlightedId}
        />
      ))}
    </ol>
  );
}
