import { useState } from "react";
import { PlayerName } from "@/features/aliases/components/player-name";
import { DEPARTMENT_TITLES } from "@/features/analysis/criteria";
import { departmentHint } from "@/features/analysis/hints";
import type { HandoffView } from "@/features/dialogs/types";
import { formatDate } from "@/shared/lib/format-date";
import { formatDuration } from "@/shared/lib/format-duration";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { DateInput } from "@/shared/ui/date-input";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Select, toOptions } from "@/shared/ui/select";
import { Textarea } from "@/shared/ui/textarea";
import { updateHandoff } from "../api";
import { useWorkMutation } from "../hooks/use-work-mutation";
import { HANDOFF_STATUS_TITLES } from "../labels";
import styles from "./work.module.css";

const STATUS_OPTIONS = toOptions(HANDOFF_STATUS_TITLES);

interface Props {
  playerId: string;
  handoff: HandoffView;
  asOf: string | null;
  /** Задано в общем списке: там нужно видеть игрока и уметь его открыть. */
  onOpen?: (playerId: string) => void;
}

export function HandoffItem({ playerId, handoff, asOf, onOpen }: Props) {
  const { id, department, text, status, dueDate, response, ageMinutes } = handoff;
  const { mutate, error, isPending } = useWorkMutation(playerId, updateHandoff);
  const [draft, setDraft] = useState<string | null>(null);
  /** null — срок не меняли. Пустая строка убирает его. */
  const [dueDraft, setDueDraft] = useState<string | null>(null);
  const isOpen = status !== "resolved";
  const isOverdue = isOpen && dueDate !== null && asOf !== null && dueDate < asOf;

  return (
    <Card as="li" isMuted={!isOpen}>
      <div className={styles.row}>
        <span className={styles.badges}>
          {onOpen && (
            <Button variant="link" className={styles.playerLink} onClick={() => onOpen(playerId)}>
              <PlayerName playerId={playerId} />
            </Button>
          )}
          <strong>
            <Hint text={departmentHint(department)}>{DEPARTMENT_TITLES[department]}</Hint>
          </strong>
        </span>
        {isOverdue ? (
          <Badge tone="critical" hint={`Отдел должен был ответить до ${formatDate(dueDate)}. Напишите ему и узнайте, что с вопросом.`}>
            Просрочена
          </Badge>
        ) : (
          isOpen && <Badge hint="Сколько времени назад вы передали вопрос.">{formatDuration(ageMinutes)}</Badge>
        )}
      </div>
      <p className={styles.text}>{text}</p>
      <div className={styles.actions}>
        <Select
          label="Статус"
          hint="«Открыта» — отдел ещё не начал, «В работе» — занимается, «Решена» — вопрос закрыт. Сам статус не меняется: обновите его, когда отдел вам ответит."
          options={STATUS_OPTIONS}
          value={status}
          disabled={isPending}
          onChange={(next) => mutate({ id, status: next })}
        />
        <DateInput
          label="Срок"
          hint="До какого дня ждёте ответа. Если отдел не успеет, вопрос будет отмечен как просроченный."
          value={dueDraft ?? dueDate ?? ""}
          disabled={isPending}
          onChange={setDueDraft}
        />
        {dueDraft !== null && dueDraft !== (dueDate ?? "") && (
          <Button
            disabled={isPending}
            onClick={() => mutate({ id, dueDate: dueDraft || null }, { onSuccess: () => setDueDraft(null) })}
          >
            {dueDraft ? "Сохранить срок" : "Убрать срок"}
          </Button>
        )}
      </div>
      {draft === null ? (
        <>
          {response && (
            <div>
              <span className={styles.hint}>Ответ отдела</span>
              <p className={styles.text}>{response}</p>
            </div>
          )}
          <div className={styles.actions}>
            <Button
              data-hint="Запишите, что ответил отдел. Это увидят все, кто откроет игрока."
              onClick={() => setDraft(response ?? "")}
            >
              {response ? "Изменить ответ" : "Записать ответ отдела"}
            </Button>
          </div>
        </>
      ) : (
        <form
          className={styles.editor}
          onSubmit={(event) => {
            event.preventDefault();
            mutate({ id, response: draft.trim() || null }, { onSuccess: () => setDraft(null) });
          }}
        >
          <Textarea
            aria-label="Ответ отдела"
            rows={3}
            maxLength={5000}
            value={draft}
            disabled={isPending}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className={styles.actions}>
            <Button type="submit" variant="primary" disabled={isPending}>
              Сохранить
            </Button>
            <Button disabled={isPending} onClick={() => setDraft(null)}>
              Отменить
            </Button>
          </div>
        </form>
      )}
      <ErrorMessage error={error} />
    </Card>
  );
}
