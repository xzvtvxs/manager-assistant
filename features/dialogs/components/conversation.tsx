import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { needsTranslation, translationQuery } from "@/features/ai-text/api";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Loader } from "@/shared/ui/loader";
import type { DialogView } from "../types";
import styles from "./conversation.module.css";
import { MessageItem, messageElementId } from "./message-item";

interface Props {
  playerId: string;
  dialog: DialogView;
  highlightedId: string | null;
}

export function Conversation({ playerId, dialog, highlightedId }: Props) {
  const [isTranslated, setIsTranslated] = useState(true);
  const texts = [...new Set(dialog.messages.map(({ text }) => text.trim()).filter(needsTranslation))];
  const isEnabled = isTranslated && texts.length > 0;
  const { data, error, isFetching, refetch } = useQuery({ ...translationQuery(texts), enabled: isEnabled });
  const isTranslating = isEnabled && isFetching && texts.some((text) => !data?.[text]);

  // Новое сообщение в открытой переписке сразу видно, как в мессенджере.
  const { id: dialogId, messages } = dialog;
  const lastId = messages.at(-1)?.id;
  const shown = useRef({ dialogId, count: messages.length });
  useEffect(() => {
    const isAdded = shown.current.dialogId === dialogId && messages.length > shown.current.count;
    shown.current = { dialogId, count: messages.length };
    if (isAdded && lastId) document.getElementById(messageElementId(lastId))?.scrollIntoView({ block: "center" });
  }, [dialogId, messages.length, lastId]);

  return (
    <>
      {texts.length > 0 && (
        <div className={styles.toolbar}>
          <Button
            data-hint="Показать или скрыть перевод под сообщениями. Сами сообщения не меняются."
            aria-pressed={isTranslated}
            onClick={() => setIsTranslated(!isTranslated)}
          >
            {isTranslated ? "Скрыть перевод" : "Показать перевод"}
          </Button>
          {isTranslating && <Loader>Переводим сообщения…</Loader>}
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
            translation={isEnabled ? data?.[message.text.trim()] : undefined}
          />
        ))}
      </ol>
    </>
  );
}
