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
import { Badge } from "@/shared/ui/badge";
import { ListRow } from "@/shared/ui/list-row";
import { channelTitles } from "../channels";
import type { QueueItem, QueueReason } from "../types";
import styles from "./queue-list.module.css";

type Note = { text: string; hint: string };

const ANALYSIS_NOTES: Record<Exclude<AnalysisState, "completed">, Note> = {
  not_analyzed: { text: "Нет анализа", hint: "AI ещё не читал эту переписку. Откройте игрока и нажмите «Проанализировать»." },
  running: { text: "Анализируется", hint: "AI сейчас читает переписку. Результат появится сам, обновлять страницу не нужно." },
  error: { text: "Ошибка анализа", hint: "AI не смог разобрать переписку. Откройте игрока и попробуйте ещё раз." },
  stale: { text: "Анализ устарел", hint: "Переписка или профиль изменились, и AI этого ещё не учёл. Откройте игрока и повторите анализ." },
};

const CONTACT_NOTES: Partial<Record<WeekStatus, Note>> = {
  needed: { text: "Нет контакта на неделе", hint: "На этой неделе, с понедельника, вы с игроком ещё не общались." },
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
  const { playerId, level, reasons, restrictions, lastMessageAt, weekStatus, dialogs } = item;
  const { waitingMinutes, reminderDue } = item;
  const [reason] = reasons;
  const contactNote = CONTACT_NOTES[weekStatus];
  const notes = dialogs.flatMap(({ id, analysisState }) =>
    analysisState === "completed" ? [] : [{ id, ...ANALYSIS_NOTES[analysisState] }],
  );

  return (
    <>
      <span className={styles.row}>
        <span className={styles.player}>
          <strong><PlayerName playerId={playerId} /></strong>
          {channelTitles(item).map((title) => (
            <Badge key={title} hint="Здесь вы переписываетесь с игроком.">
              {title}
            </Badge>
          ))}
        </span>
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
      <span className={styles.meta}>
        {lastMessageAt
          ? `Последнее сообщение: ${item.lastMessageAuthor === "player" ? "игрок" : "менеджер"}, ${formatDateTime(lastMessageAt)}`
          : "Переписки нет"}
      </span>
      {item.openHandoffs > 0 && (
        <span className={styles.meta} data-hint="Сколько вопросов этого игрока сейчас решают другие отделы.">
          Передач: {item.openHandoffs}
        </span>
      )}
      {(waitingMinutes !== null || reminderDue || contactNote || restrictions.length > 0 || notes.length > 0) && (
        <span className={styles.badges}>
          {waitingMinutes !== null && (
            <Badge tone="high" hint="Столько игрок ждёт ответа. Считаем с его первого сообщения, на которое не ответили.">
              Ждёт ответа {formatDuration(waitingMinutes)}
            </Badge>
          )}
          {reminderDue && (
            <Badge tone="high" hint="Вы просили напомнить об этом игроке. Причина записана у него на вкладке «Заметки».">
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
              hint={`Не предлагайте этому игроку бонусы, депозиты и игру. Причина: ${restrictions.map((name) => RESTRICTION_TITLES[name]).join(", ")}.`}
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
