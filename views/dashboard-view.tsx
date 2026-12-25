"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { MailingPanel } from "@/features/mailings/components/mailing-panel";
import { statsQuery } from "@/features/stats/api";
import { ChatStats } from "@/features/stats/components/chat-stats";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Loader } from "@/shared/ui/loader";
import { Select } from "@/shared/ui/select";
import { TextLink } from "@/shared/ui/text-link";
import { AppHeader } from "./app-header";
import styles from "./dashboard.module.css";

/** Общая статистика по чатам и массовая рассылка. Фильтр не меняет менеджера, выбранного на рабочем месте. */
export function DashboardView() {
  const [manager, setManager] = useState<string | null>(null);
  const { data, error, isPending, isPlaceholderData, refetch } = useQuery({
    ...statsQuery(manager),
    // Прежние числа остаются на экране, пока загружаются новые.
    placeholderData: (previous) => previous,
  });

  return (
    <>
      <h1 className="visually-hidden">Дашборд</h1>
      <AppHeader asOf={data?.asOf}>
        {data && data.managers.length > 0 && (
          <Select
            label="Менеджер"
            hideLabel
            hint="Показать цифры и игроков только одного менеджера. На рабочем месте ничего не изменится."
            options={[{ value: "", label: "Все менеджеры" }, ...data.managers.map((name) => ({ value: name, label: name }))]}
            value={manager ?? ""}
            onChange={(name) => setManager(name || null)}
          />
        )}
      </AppHeader>
      <main className={styles.main}>
        {isPending && <Loader>Загружаем статистику…</Loader>}
        <ErrorMessage error={error} onRetry={() => void refetch()} />
        {data &&
          (data.chats > 0 ? (
            <div className={isPlaceholderData ? styles.stale : undefined} aria-busy={isPlaceholderData}>
              <ChatStats stats={data} />
            </div>
          ) : (
            <EmptyState title={data.asOf === null ? "Данные не загружены" : "Чатов нет"}>
              <TextLink href="/data">
                Загрузить файлы
              </TextLink>
            </EmptyState>
          ))}
        {data && data.asOf !== null && <MailingPanel manager={manager} />}
      </main>
    </>
  );
}
