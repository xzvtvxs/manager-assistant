import { useState } from "react";
import { PlayerName } from "@/features/aliases/components/player-name";
import styles from "@/features/work/components/work.module.css";
import { useWorkMutation } from "@/features/work/hooks/use-work-mutation";
import { formatDate } from "@/shared/lib/format-date";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { ErrorMessage } from "@/shared/ui/error-message";
import { updateReminder } from "../api";
import type { ReminderView } from "../types";
import { DatePicker } from "./date-picker";

interface Props {
  reminder: ReminderView;
  asOf: string;
  /** Задано в общем списке: там нужно видеть игрока и уметь его открыть. */
  onOpen?: (playerId: string) => void;
}

export function ReminderItem({ reminder: { id, playerId, text, dueDate }, asOf, onOpen }: Props) {
  const [isMoving, setIsMoving] = useState(false);
  const { mutate, error, isPending } = useWorkMutation(playerId, updateReminder);
  return (
    <Card as="li">
      <div className={styles.badges}>
        {onOpen && (
          <Button variant="link" className={styles.playerLink} onClick={() => onOpen(playerId)}>
            <PlayerName playerId={playerId} />
          </Button>
        )}
        <ReminderBadge dueDate={dueDate} asOf={asOf} />
      </div>
      <p className={styles.text}>{text}</p>
      <div className={styles.actions}>
        <Button disabled={isPending} onClick={() => mutate({ id, isDone: true })}>
          Выполнено
        </Button>
        <Button aria-expanded={isMoving} disabled={isPending} onClick={() => setIsMoving(!isMoving)}>
          Перенести
        </Button>
      </div>
      {isMoving && (
        <DatePicker
          asOf={asOf}
          disabled={isPending}
          onPick={(date) => mutate({ id, dueDate: date }, { onSuccess: () => setIsMoving(false) })}
        />
      )}
      <ErrorMessage error={error} />
    </Card>
  );
}

export function ReminderBadge({ dueDate, asOf }: { dueDate: string; asOf: string }) {
  if (dueDate < asOf) return <Badge tone="critical">Просрочено: {formatDate(dueDate)}</Badge>;
  if (dueDate === asOf) return <Badge tone="high">Сегодня</Badge>;
  return <Badge>{formatDate(dueDate)}</Badge>;
}
