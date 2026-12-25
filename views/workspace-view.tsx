"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { queueQuery } from "@/features/queue/api";
import { QueueList } from "@/features/queue/components/queue-list";
import type { QueueResponse } from "@/features/queue/types";
import { LEVEL_TITLES, PRIORITY_LEVELS, type PriorityLevel } from "@/features/signals/criteria";
import { formatDate } from "@/shared/lib/format-date";
import { useUiStore, useUiStoreReady } from "@/shared/store/ui-store";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Select } from "@/shared/ui/select";
import { PlayerWorkspace } from "./player-workspace";
import styles from "./workspace.module.css";

/** Выбранный игрок хранится в адресе, поэтому переживает перезагрузку и работает кнопка «Назад». */
function openPlayer(playerId: string | null) {
  const url = playerId ? `/?player=${encodeURIComponent(playerId)}` : "/";
  if (url !== window.location.pathname + window.location.search) window.history.pushState(null, "", url);
}

export function WorkspaceView() {
  const playerId = useSearchParams().get("player");
  const isReady = useUiStoreReady();
  const savedManager = useUiStore((state) => state.manager);
  const setManager = useUiStore((state) => state.setManager);
  const { data, error, isPending, isPlaceholderData, refetch } = useQuery({
    ...queueQuery(savedManager ? { manager: savedManager } : {}),
    enabled: isReady,
    // Список менеджеров не должен пропадать, пока загружается очередь другого.
    placeholderData: (previous) => previous && { ...previous, items: [] },
  });
  // После загрузки других данных сохранённого менеджера может не быть.
  const manager = savedManager && data?.managers.includes(savedManager) ? savedManager : null;

  return (
    <div className={styles.workspace}>
      <header className={styles.header}>
        <h1>VIP Assistant</h1>
        {data && data.managers.length > 0 && (
          <Select
            label="Менеджер"
            value={manager ?? ""}
            onChange={(event) => {
              setManager(event.target.value || null);
              openPlayer(null);
            }}
          >
            <option value="">Не выбран</option>
            {data.managers.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
        )}
        {data?.asOf && <span className={styles.muted}>Данные на {formatDate(data.asOf)}</span>}
        <Link href="/data" className={styles.link}>
          Данные и анализ
        </Link>
      </header>

      <div className={styles.columns}>
        <nav className={styles.panel} aria-label="Очередь">
          {(isPending || (isPlaceholderData && !error)) && (
            <p className={styles.placeholder} role="status">
              Загружаем очередь…
            </p>
          )}
          {error && (
            <div className={styles.placeholder}>
              <ErrorMessage error={error} onRetry={() => void refetch()} />
            </div>
          )}
          {data && !isPlaceholderData && <Queue key={manager} data={data} manager={manager} selectedId={playerId} />}
        </nav>
        {playerId ? (
          <PlayerWorkspace key={playerId} playerId={playerId} />
        ) : (
          <div className={styles.placeholder}>
            <EmptyState title="Игрок не выбран">
              <p>Выберите игрока в очереди. Самые срочные — сверху.</p>
            </EmptyState>
          </div>
        )}
      </div>
    </div>
  );
}

interface QueueProps {
  data: QueueResponse;
  manager: string | null;
  selectedId: string | null;
}

function Queue({ data, manager, selectedId }: QueueProps) {
  const [level, setLevel] = useState<PriorityLevel | null>(null);

  if (data.asOf === null) {
    return (
      <EmptyState title="Данные не загружены">
        <Link href="/data" className={styles.link}>
          Загрузить файлы
        </Link>
      </EmptyState>
    );
  }
  if (!manager) return <EmptyState title="Выберите менеджера, чтобы увидеть очередь" />;

  const items = level ? data.items.filter((item) => item.level === level) : data.items;
  return (
    <>
      <div className={styles.panelHeader}>
        <h2>Очередь · {data.items.length}</h2>
        <Select
          label="Срочность"
          value={level ?? ""}
          onChange={(event) => setLevel((event.target.value || null) as PriorityLevel | null)}
        >
          <option value="">Любая</option>
          {PRIORITY_LEVELS.map((value) => (
            <option key={value} value={value}>
              {LEVEL_TITLES[value]} ({data.items.filter((item) => item.level === value).length})
            </option>
          ))}
        </Select>
      </div>
      {items.length > 0 ? (
        <QueueList items={items} selectedId={selectedId} onSelect={openPlayer} />
      ) : level ? (
        <EmptyState title="Нет игроков с такой срочностью">
          <Button onClick={() => setLevel(null)}>Показать всех</Button>
        </EmptyState>
      ) : (
        <EmptyState title="Очередь пуста">
          <p>Все шаги закрыты, открытых передач нет.</p>
        </EmptyState>
      )}
    </>
  );
}
