import { useState } from "react";
import { DEPARTMENT_TITLES } from "@/features/analysis/criteria";
import type { HandoffView } from "@/features/dialogs/types";
import { cn } from "@/shared/lib/cn";
import type { HandoffStatus } from "@/shared/server/generated/prisma/enums";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Select } from "@/shared/ui/select";
import { updateHandoff } from "../api";
import { useWorkMutation } from "../hooks/use-work-mutation";
import { HANDOFF_STATUS_TITLES } from "../labels";
import { HandoffForm } from "./handoff-form";
import styles from "./work.module.css";

export function HandoffList({ playerId, handoffs }: { playerId: string; handoffs: HandoffView[] }) {
  const [isAdding, setIsAdding] = useState(false);
  const { mutate, error, isPending } = useWorkMutation(playerId, updateHandoff);

  return (
    <section className={styles.section} aria-labelledby="handoffs-title">
      <h2 id="handoffs-title">Передачи в отделы</h2>
      <p className={styles.hint}>Статус меняете вы: отделы не получают передачу автоматически.</p>
      <ul className={styles.list}>
        {handoffs.map(({ id, department, text, status }) => (
          <li key={id} className={cn(styles.item, status === "resolved" && styles.closed)}>
            <strong>{DEPARTMENT_TITLES[department]}</strong>
            <p className={styles.text}>{text}</p>
            <Select
              label="Статус"
              value={status}
              disabled={isPending}
              onChange={(event) => mutate({ id, status: event.target.value as HandoffStatus })}
            >
              {Object.entries(HANDOFF_STATUS_TITLES).map(([value, title]) => (
                <option key={value} value={value}>
                  {title}
                </option>
              ))}
            </Select>
          </li>
        ))}
      </ul>
      <ErrorMessage error={error} />
      <div className={styles.actions}>
        <Button aria-expanded={isAdding} onClick={() => setIsAdding(!isAdding)}>
          {isAdding ? "Отменить" : "Новая передача"}
        </Button>
      </div>
      {isAdding && (
        <HandoffForm playerId={playerId} department="payments" text="" onCreated={() => setIsAdding(false)} />
      )}
    </section>
  );
}
