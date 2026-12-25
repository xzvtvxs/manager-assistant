import { RESTRICTION_TITLES, SITUATION_TITLES } from "@/features/analysis/criteria";
import type { AnalysisState } from "@/features/analysis/types";
import { LevelBadge } from "@/features/signals/components/level-badge";
import { SIGNALS } from "@/features/signals/criteria";
import { formatDateTime } from "@/shared/lib/format-date";
import { formatUsd } from "@/shared/lib/format-usd";
import { Badge } from "@/shared/ui/badge";
import type { QueueItem, QueueReason } from "../types";
import styles from "./queue-list.module.css";

const ANALYSIS_NOTES: Record<Exclude<AnalysisState, "completed">, string> = {
  not_analyzed: "Нет анализа",
  running: "Анализируется",
  error: "Ошибка анализа",
  stale: "Анализ устарел",
};

const reasonTitle = (reason: QueueReason) =>
  reason.kind === "situation" ? SITUATION_TITLES[reason.type] : SIGNALS[reason.rule].title;

interface Props {
  items: QueueItem[];
  selectedId: string | null;
  onSelect: (playerId: string) => void;
}

export function QueueList({ items, selectedId, onSelect }: Props) {
  return (
    <ol className={styles.list}>
      {items.map((item) => (
        <li key={item.playerId}>
          <button
            type="button"
            className={styles.item}
            aria-current={item.playerId === selectedId || undefined}
            onClick={() => onSelect(item.playerId)}
          >
            <QueueCard item={item} />
          </button>
        </li>
      ))}
    </ol>
  );
}

function QueueCard({ item }: { item: QueueItem }) {
  const { playerId, level, reasons, restrictions, amountUsd, amountKind, lastMessageAt, dialogs } = item;
  const [reason] = reasons;
  const notes = dialogs.flatMap(({ id, analysisState }) =>
    analysisState === "completed" ? [] : [{ id, text: ANALYSIS_NOTES[analysisState] }],
  );
  const work = [
    item.openSteps > 0 && `Шагов: ${item.openSteps}`,
    item.openHandoffs > 0 && `Передач: ${item.openHandoffs}`,
    reasons.length > 1 && `Ещё причин: ${reasons.length - 1}`,
  ].filter(Boolean);

  return (
    <>
      <span className={styles.row}>
        <strong>{playerId}</strong>
        <LevelBadge level={level} />
      </span>
      {reason && (
        <>
          <span className={styles.reason}>{reasonTitle(reason)}</span>
          <span className={styles.text}>{reason.text}</span>
        </>
      )}
      {amountUsd !== null && (
        <span className={styles.meta}>
          {amountKind === "pending_withdrawal"
            ? `Ждёт вывода: ${formatUsd(amountUsd)}`
            : `Депозиты: до ${formatUsd(amountUsd)} за 30 дней`}
        </span>
      )}
      <span className={styles.meta}>
        {lastMessageAt ? `Последнее сообщение: ${formatDateTime(lastMessageAt)}` : "Переписки нет"}
      </span>
      {work.length > 0 && <span className={styles.meta}>{work.join(" · ")}</span>}
      {(restrictions.length > 0 || notes.length > 0) && (
        <span className={styles.badges}>
          {restrictions.length > 0 && (
            <span title={restrictions.map((name) => RESTRICTION_TITLES[name]).join(", ")}>
              <Badge tone="critical">Без бонусов</Badge>
            </span>
          )}
          {notes.map(({ id, text }) => (
            <Badge key={id}>{text}</Badge>
          ))}
        </span>
      )}
    </>
  );
}
