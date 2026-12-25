"use client";

import { useQuery } from "@tanstack/react-query";
import { healthQuery } from "@/shared/api/health";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Loader } from "@/shared/ui/loader";
import styles from "./page.module.css";

export function SystemStatus() {
  const { data, error, isPending, refetch } = useQuery(healthQuery);

  if (isPending) return <Loader>Проверяем приложение…</Loader>;
  if (error) return <ErrorMessage error={error} onRetry={() => void refetch()} />;

  const { players, dialogs, messages } = data.counts;
  return (
    <dl className={styles.status}>
      <dt>
        <Hint text="Сколько игроков, переписок и сообщений сейчас загружено.">База данных</Hint>
      </dt>
      <dd>
        {players + dialogs === 0
          ? "Подключена, данные ещё не загружены"
          : `Игроков: ${players}, диалогов: ${dialogs}, сообщений: ${messages}`}
      </dd>
      <dt>
        <Hint text="Чтобы AI читал переписки, приложению нужен ключ OpenAI. Без ключа доступны только уже готовые разборы.">AI-анализ</Hint>
      </dt>
      <dd>{data.llmConfigured ? "Ключ задан" : "Не задан OPENAI_API_KEY в .env.local"}</dd>
    </dl>
  );
}
