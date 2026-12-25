import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import styles from "@/features/work/components/work.module.css";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Loader } from "@/shared/ui/loader";
import { needsTranslation, translationQuery } from "../api";

/** Перевод черновика по кнопке. После правки текста прежний перевод скрывается: он уже не про этот текст. */
export function ReplyTranslation({ text }: { text: string }) {
  const [requested, setRequested] = useState<string | null>(null);
  const content = text.trim();
  const isShown = requested === content;
  const { data, error, isFetching, refetch } = useQuery({ ...translationQuery([content]), enabled: isShown });
  if (!needsTranslation(content)) return null;

  return (
    <>
      <div className={styles.actions}>
        <Button
          data-hint="Показать, что вы отправляете, по-русски. Сам текст ответа не изменится."
          aria-expanded={isShown}
          onClick={() => setRequested(isShown ? null : content)}
        >
          {isShown ? "Скрыть перевод" : "Перевести на русский"}
        </Button>
      </div>
      {isShown && isFetching && !data && <Loader>Переводим…</Loader>}
      {isShown && !isFetching && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      {isShown && data && <p className={`${styles.translation} ${styles.text}`}>{data[0]}</p>}
    </>
  );
}
