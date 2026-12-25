"use client";

import { useQuery } from "@tanstack/react-query";
import { healthQuery } from "@/shared/api/health";
import styles from "./page.module.css";

export function SystemStatus() {
  const { data, error, isPending, refetch } = useQuery(healthQuery);

  if (isPending) return <p role="status">Проверяем приложение…</p>;
  if (error) {
    return (
      <div role="alert">
        <p>{error.message}</p>
        <button type="button" className={styles.button} onClick={() => void refetch()}>
          Повторить
        </button>
      </div>
    );
  }

  const { players, dialogs, messages } = data.counts;
  return (
    <dl className={styles.status}>
      <dt>База данных</dt>
      <dd>
        {players + dialogs === 0
          ? "Подключена, данные ещё не загружены"
          : `Игроков: ${players}, диалогов: ${dialogs}, сообщений: ${messages}`}
      </dd>
      <dt>AI-анализ</dt>
      <dd>{data.llmConfigured ? "Ключ задан" : "Не задан OPENAI_API_KEY в .env.local"}</dd>
    </dl>
  );
}
