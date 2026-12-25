import { useQuery } from "@tanstack/react-query";
import styles from "@/features/work/components/work.module.css";
import { formatTimestamp } from "@/shared/lib/format-date";
import { Card } from "@/shared/ui/card";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Loader } from "@/shared/ui/loader";
import { historyQuery } from "../api";

export function HistoryList({ playerId }: { playerId: string }) {
  const { data, error, isPending, refetch } = useQuery(historyQuery(playerId));
  return (
    <section className={styles.section} aria-labelledby="history-title">
      <h2 id="history-title">
        <Hint text="Всё, что менеджеры сделали для этого игрока: ответы, выполненные шаги, передачи и напоминания. Время — когда это отметили в приложении.">
          История работы
        </Hint>
      </h2>
      {isPending && <Loader>Загружаем историю…</Loader>}
      <ErrorMessage error={error} onRetry={() => void refetch()} />
      {data?.events.length === 0 && <p className={styles.hint}>По этому игроку ещё ничего не делали.</p>}
      <ol className={styles.list}>
        {data?.events.map(({ id, at, title, text }) => (
          <Card as="li" key={id}>
            <span className={styles.row}>
              <strong>{title}</strong>
              <span className={styles.hint}>{formatTimestamp(at)}</span>
            </span>
            {text && <p className={styles.text}>{text}</p>}
          </Card>
        ))}
      </ol>
    </section>
  );
}
