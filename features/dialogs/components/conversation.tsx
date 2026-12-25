import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { needsTranslation, translationQuery } from "@/features/ai-text/api";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import type { DialogView } from "../types";
import styles from "./conversation.module.css";
import { MessageItem } from "./message-item";

interface Props {
  playerId: string;
  dialog: DialogView;
  highlightedId: string | null;
}

export function Conversation({ playerId, dialog, highlightedId }: Props) {
  const [isTranslated, setIsTranslated] = useState(false);
  const texts = [...new Set(dialog.messages.map(({ text }) => text.trim()).filter(needsTranslation))];
  const isEnabled = isTranslated && texts.length > 0;
  const { data, error, isFetching, refetch } = useQuery({ ...translationQuery(texts), enabled: isEnabled });
  const translations = new Map(isEnabled && data ? texts.map((text, index) => [text, data[index]]) : []);

  return (
    <>
      {texts.length > 0 && (
        <div className={styles.toolbar}>
          <Button
            data-hint="Показать под сообщениями перевод на русский. Исходный текст остаётся на месте."
            isLoading={isEnabled && isFetching && !data}
            aria-pressed={isTranslated}
            onClick={() => setIsTranslated(!isTranslated)}
          >
            {isTranslated ? "Скрыть перевод" : "Перевести на русский"}
          </Button>
          {isEnabled && !isFetching && <ErrorMessage error={error} onRetry={() => void refetch()} />}
        </div>
      )}
      <ol className={styles.messages} aria-label="Переписка">
        {dialog.messages.map((message, index) => (
          <MessageItem
            key={message.id}
            playerId={playerId}
            message={message}
            number={index + 1}
            manager={dialog.manager}
            isHighlighted={message.id === highlightedId}
            translation={translations.get(message.text.trim())}
          />
        ))}
      </ol>
    </>
  );
}
