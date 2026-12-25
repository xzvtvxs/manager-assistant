"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState, type CSSProperties } from "react";
import { useAliases } from "@/features/aliases/api";
import { PlayerName } from "@/features/aliases/components/player-name";
import { queueQuery } from "@/features/queue/api";
import { channelOptions, channelTitles, matchesChannels } from "@/features/queue/channels";
import { QueueList } from "@/features/queue/components/queue-list";
import { searchPlayers } from "@/features/queue/search";
import type { QueueResponse } from "@/features/queue/types";
import { LEVEL_TITLES, PRIORITY_LEVELS, type PriorityLevel } from "@/features/signals/criteria";
import { useUiStore, useUiStoreReady, type Role } from "@/shared/store/ui-store";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Input } from "@/shared/ui/input";
import { Loader } from "@/shared/ui/loader";
import { SegmentedControl } from "@/shared/ui/segmented-control";
import { Select, toOptions, type SelectOption } from "@/shared/ui/select";
import { TextLink } from "@/shared/ui/text-link";
import { AppHeader } from "./app-header";
import { ManagerHome, type HomeTab } from "./manager-home";
import { PanelResizer } from "./panel-resizer";
import { PlayerWorkspace } from "./player-workspace";
import { TeamView } from "./team-view";
import styles from "./workspace.module.css";

const ROLE_OPTIONS = toOptions<Role>({ manager: "Менеджер", lead: "Тимлид" });

/** Выбранный игрок хранится в адресе, поэтому переживает перезагрузку и работает кнопка «Назад». */
function openPlayer(playerId: string | null) {
  const url = playerId ? `/?player=${encodeURIComponent(playerId)}` : "/";
  if (url !== window.location.pathname + window.location.search) window.history.pushState(null, "", url);
}

export function WorkspaceView() {
  const playerId = useSearchParams().get("player");
  const isReady = useUiStoreReady();
  const role = useUiStore((state) => state.role);
  const setRole = useUiStore((state) => state.setRole);
  const savedManager = useUiStore((state) => state.manager);
  const setManager = useUiStore((state) => state.setManager);
  const [homeTab, setHomeTab] = useState<HomeTab>("today");
  const panelWidths = useUiStore((state) => state.panelWidths);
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
      <h1 className="visually-hidden">Рабочее место</h1>
      <AppHeader asOf={data?.asOf}>
        {role === "lead" && playerId && (
          <Button data-hint="Закрыть игрока и посмотреть, как дела у всей команды." onClick={() => openPlayer(null)}>
            К обзору команды
          </Button>
        )}
        {role === "manager" && manager && playerId && (
          <Button
            data-hint="Закрыть игрока и открыть свои дела: напоминания, контакты за неделю и передачи."
            onClick={() => openPlayer(null)}
          >
            Мой день
          </Button>
        )}
        {isReady && (
          <Select
            label="Роль"
            hideLabel
            hint="Менеджер видит своих игроков. Тимлид видит всю команду и проверяет, как менеджеры отвечают."
            options={ROLE_OPTIONS}
            value={role}
            onChange={setRole}
          />
        )}
        {data && data.managers.length > 0 && (
          <Select
            label="Менеджер"
            hideLabel
            hint="Выберите менеджера, чтобы увидеть его игроков."
            options={[
              { value: "", label: role === "lead" ? "Все менеджеры" : "Выберите менеджера" },
              ...data.managers.map((name) => ({ value: name, label: name })),
            ]}
            value={manager ?? ""}
            onChange={(name) => {
              setManager(name || null);
              openPlayer(null);
            }}
          />
        )}
      </AppHeader>

      <div
        className={styles.columns}
        style={
          {
            "--queue-width": `${panelWidths.queue}px`,
            "--assistant-width": `${panelWidths.assistant}px`,
          } as CSSProperties
        }
      >
        <nav className={styles.panel} aria-label="Очередь" data-tour="queue">
          {(isPending || (isPlaceholderData && !error)) && (
            <Loader className={styles.placeholder}>Загружаем очередь…</Loader>
          )}
          {error && (
            <div className={styles.placeholder}>
              <ErrorMessage error={error} onRetry={() => void refetch()} />
            </div>
          )}
          {data && !isPlaceholderData && (
            <Queue key={manager} data={data} manager={manager} role={role} selectedId={playerId} />
          )}
        </nav>
        <PanelResizer panel="queue" />
        {playerId ? (
          <PlayerWorkspace key={playerId} playerId={playerId} role={role} />
        ) : role === "lead" ? (
          <TeamView manager={manager} onSelectManager={setManager} onOpenPlayer={openPlayer} />
        ) : manager ? (
          <ManagerHome
            key={manager}
            manager={manager}
            queue={data}
            tab={homeTab}
            onTabChange={setHomeTab}
            onOpenPlayer={openPlayer}
          />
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
  role: Role;
  selectedId: string | null;
}

function Queue({ data, manager, role, selectedId }: QueueProps) {
  const [level, setLevel] = useState<PriorityLevel | null>(null);
  const [onlyWaiting, setOnlyWaiting] = useState(false);
  const [channels, setChannels] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const aliases = useAliases();

  if (data.asOf === null) {
    return (
      <EmptyState title="Данные не загружены">
        <TextLink href="/data">
          Загрузить файлы
        </TextLink>
      </EmptyState>
    );
  }
  if (!manager && role === "manager") return <EmptyState title="Выберите менеджера, чтобы увидеть очередь" />;

  const waitingCount = data.items.filter(({ waitingMinutes }) => waitingMinutes !== null).length;
  // Поиск идёт по всем игрокам, поэтому остальные фильтры на него не влияют.
  const found = searchPlayers(data, search, aliases);
  const items =
    found?.inQueue ??
    data.items.filter(
      (item) =>
        (!level || item.level === level) &&
        (!onlyWaiting || item.waitingMinutes !== null) &&
        matchesChannels(item, channels),
    );
  const levelOptions: SelectOption<PriorityLevel | "">[] = [
    { value: "", label: "Любая" },
    ...PRIORITY_LEVELS.map((value) => ({
      value,
      label: `${LEVEL_TITLES[value]} (${data.items.filter((item) => item.level === value).length})`,
    })),
  ];
  const isFiltered = level !== null || onlyWaiting || channels.length > 0;
  return (
    <>
      <div className={styles.panelHeader} data-tour="filters">
        <h2>
          <Hint text="Игроки, которым нужно ваше внимание. Самые срочные — сверху. Когда все дела закрыты, игрок исчезает из очереди.">
            Очередь · {data.items.length}
          </Hint>
        </h2>
        <Select
          label="Срочность"
          hint="Показать только игроков с выбранной срочностью. В скобках — сколько их."
          options={levelOptions}
          value={level ?? ""}
          onChange={(value) => setLevel(value || null)}
        />
        <form
          className={styles.search}
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const first = found?.inQueue[0] ?? found?.others[0];
            if (first) openPlayer(first.playerId);
          }}
        >
          <Input
            type="search"
            className={styles.searchInput}
            aria-label="Найти игрока по имени или ID"
            data-hint="Можно найти любого игрока, даже если его нет в очереди. Нажмите Enter, чтобы открыть первого из найденных."
            placeholder="Имя или ID"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch("")}
          />
          <Button
            data-hint="Показать только игроков, которые ждут вашего ответа."
            aria-pressed={onlyWaiting}
            onClick={() => setOnlyWaiting(!onlyWaiting)}
          >
            Ждут ответа · {waitingCount}
          </Button>
        </form>
        <SegmentedControl
          label="Мессенджеры"
          options={channelOptions(data.items, channels).map((option) => ({
            ...option,
            hint: "Показать игроков, с которыми вы общаетесь здесь. Можно выбрать несколько, а чтобы убрать выбор, нажмите ещё раз.",
          }))}
          selected={channels}
          onToggle={(channel) =>
            setChannels((current) =>
              current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel],
            )
          }
        />
      </div>
      {items.length > 0 ? (
        <QueueList items={items} selectedId={selectedId} showManagers={!manager} onSelect={openPlayer} />
      ) : found ? (
        found.others.length === 0 && <EmptyState title="Такого игрока нет" />
      ) : isFiltered ? (
        <EmptyState title="По этим фильтрам игроков нет">
          <Button
            onClick={() => {
              setLevel(null);
              setOnlyWaiting(false);
              setChannels([]);
            }}
          >
            Показать всех
          </Button>
        </EmptyState>
      ) : (
        <EmptyState title="Очередь пуста">
          <p>Все шаги закрыты, открытых передач нет.</p>
        </EmptyState>
      )}
      {found && found.others.length > 0 && (
        <section className={styles.others} aria-label="Не в очереди">
          <h3>Не в очереди</h3>
          {found.others.map(({ playerId, managers, ...player }) => (
            <Button key={playerId} aria-pressed={playerId === selectedId} onClick={() => openPlayer(playerId)}>
              <PlayerName playerId={playerId} />
              {channelTitles(player).map((title) => ` · ${title}`)}
              {managers.length > 0 && ` · ${managers.join(", ")}`}
            </Button>
          ))}
        </section>
      )}
    </>
  );
}
