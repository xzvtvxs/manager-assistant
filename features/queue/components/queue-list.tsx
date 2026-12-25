import { PlayerName } from "@/features/aliases/components/player-name";
import { RESTRICTION_TITLES, SITUATION_TITLES } from "@/features/analysis/criteria";
import { situationHint } from "@/features/analysis/hints";
import type { AnalysisState } from "@/features/analysis/types";
import type { WeekStatus } from "@/features/contacts/types";
import { LevelBadge } from "@/features/signals/components/level-badge";
import { SIGNALS } from "@/features/signals/criteria";
import { SIGNAL_HINTS } from "@/features/signals/hints";
import { formatDate, formatDateTime } from "@/shared/lib/format-date";
import { formatDuration } from "@/shared/lib/format-duration";
import { formatUsd } from "@/shared/lib/format-usd";
import { Badge } from "@/shared/ui/badge";
import { ListRow } from "@/shared/ui/list-row";
import type { QueueItem, QueueReason } from "../types";
import styles from "./queue-list.module.css";

type Note = { text: string; hint: string };

const ANALYSIS_NOTES: Record<Exclude<AnalysisState, "completed">, Note> = {
  not_analyzed: { text: "Нет анализа", hint: "AI ещё не разбирал эту переписку. Запустить анализ можно в карточке игрока." },
  running: { text: "Анализируется", hint: "AI разбирает переписку. Результат появится сам." },
  error: { text: "Ошибка анализа", hint: "Последний разбор не удался. Повторить его можно в карточке игрока." },
  stale: { text: "Анализ устарел", hint: "После разбора изменились переписка или профиль. Повторите анализ." },
};

const CONTACT_NOTES: Partial<Record<WeekStatus, Note>> = {
  needed: { text: "Нет контакта на неделе", hint: "С понедельника с игроком не было ни одного сообщения." },
  attempt: { text: "Попытка контакта", hint: "На этой неделе вы писали игроку, но он не ответил." },
};

const reasonHint = (reason: QueueReason) =>
  reason.kind === "situation" ? situationHint(reason.type) : SIGNAL_HINTS[reason.rule];

const reasonTitle = (reason: QueueReason) =>
  reason.kind === "situation" ? SITUATION_TITLES[reason.type] : SIGNALS[reason.rule].title;

interface Props {
  items: QueueItem[];
  selectedId: string | null;
  /** Нужно, когда в списке игроки разных менеджеров. */
  showManagers: boolean;
  onSelect: (playerId: string) => void;
}

export function QueueList({ items, selectedId, showManagers, onSelect }: Props) {
  return (
    <ol className={styles.list}>
      {items.map((item) => (
        <li key={item.playerId}>
          <ListRow isFlat isCurrent={item.playerId === selectedId} onClick={() => onSelect(item.playerId)}>
            <QueueCard item={item} showManagers={showManagers} />
          </ListRow>
        </li>
      ))}
    </ol>
  );
}

function QueueCard({ item, showManagers }: { item: QueueItem; showManagers: boolean }) {
  const { playerId, level, reasons, restrictions, amountUsd, amountKind, lastMessageAt, weekStatus, dialogs } = item;
  const { waitingMinutes, reminderDue } = item;
  const [reason] = reasons;
  const contactNote = CONTACT_NOTES[weekStatus];
  const notes = dialogs.flatMap(({ id, analysisState }) =>
    analysisState === "completed" ? [] : [{ id, ...ANALYSIS_NOTES[analysisState] }],
  );
  const work = [
    item.openSteps > 0 && `Шагов: ${item.openSteps}`,
    item.openHandoffs > 0 && `Передач: ${item.openHandoffs}`,
    reasons.length > 1 && `Ещё причин: ${reasons.length - 1}`,
  ].filter(Boolean);

  return (
    <>
      <span className={styles.row}>
        <strong><PlayerName playerId={playerId} /></strong>
        <LevelBadge level={level} />
      </span>
      {showManagers && item.managers.length > 0 && (
        <span className={styles.meta}>Менеджер: {item.managers.join(", ")}</span>
      )}
      {reason && (
        <>
          <span className={styles.reason} data-hint={reasonHint(reason)}>{reasonTitle(reason)}</span>
          <span className={styles.text}>{reason.text}</span>
        </>
      )}
      {amountUsd !== null && (
        <span
          className={styles.meta}
          data-hint="Сумма под риском. Внутри одного уровня срочности игроки с большей суммой стоят выше."
        >
          {amountKind === "pending_withdrawal"
            ? `Ждёт вывода: ${formatUsd(amountUsd)}`
            : `Депозиты: до ${formatUsd(amountUsd)} за 30 дней`}
        </span>
      )}
      <span className={styles.meta}>
        {lastMessageAt
          ? `Последнее сообщение: ${item.lastMessageAuthor === "player" ? "игрок" : "менеджер"}, ${formatDateTime(lastMessageAt)}`
          : "Переписки нет"}
      </span>
      {work.length > 0 && <span className={styles.meta} data-hint="Сколько по игроку ещё не закрыто: шаги плана, передачи в отделы и другие причины срочности.">{work.join(" · ")}</span>}
      {(waitingMinutes !== null || reminderDue || contactNote || restrictions.length > 0 || notes.length > 0) && (
        <span className={styles.badges}>
          {waitingMinutes !== null && (
            <Badge tone="high" hint="Сколько прошло с первого сообщения игрока, на которое ещё не ответили.">
              Ждёт ответа {formatDuration(waitingMinutes)}
            </Badge>
          )}
          {reminderDue && (
            <Badge tone="high" hint="Пора вернуться к игроку. О чём напомнить — на вкладке «Заметки».">
              Напоминание: {formatDate(reminderDue)}
            </Badge>
          )}
          {contactNote && (
            <Badge tone="medium" hint={contactNote.hint}>
              {contactNote.text}
            </Badge>
          )}
          {restrictions.length > 0 && (
            <Badge
              tone="critical"
              hint={`Нельзя предлагать бонусы, депозиты и возврат в игру. Причина: ${restrictions.map((name) => RESTRICTION_TITLES[name]).join(", ")}.`}
            >
              Без бонусов
            </Badge>
          )}
          {notes.map(({ id, text, hint }) => (
            <Badge key={id} hint={hint}>
              {text}
            </Badge>
          ))}
        </span>
      )}
    </>
  );
}
