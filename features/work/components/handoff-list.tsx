import { useState } from "react";
import type { HandoffView } from "@/features/dialogs/types";
import { Button } from "@/shared/ui/button";
import { Hint } from "@/shared/ui/hint";
import { HandoffForm } from "./handoff-form";
import { HandoffItem } from "./handoff-item";
import styles from "./work.module.css";

interface Props {
  playerId: string;
  handoffs: HandoffView[];
  asOf: string | null;
}

export function HandoffList({ playerId, handoffs, asOf }: Props) {
  const [isAdding, setIsAdding] = useState(false);

  return (
    <section className={styles.section} aria-labelledby="handoffs-title">
      <h2 id="handoffs-title">
        <Hint text="Вопросы игрока, с которыми помогают другие отделы. Пока вопрос не решён, игрок остаётся в очереди.">
          Передачи в отделы
        </Hint>
      </h2>
      <p className={styles.hint}>Статус меняете вы: отделы не получают передачу автоматически.</p>
      <ul className={styles.list}>
        {handoffs.map((handoff) => (
          <HandoffItem key={handoff.id} playerId={playerId} handoff={handoff} asOf={asOf} />
        ))}
      </ul>
      <div className={styles.actions}>
        <Button
          data-hint={
            isAdding
              ? "Закрыть форму. То, что вы написали, не сохранится."
              : "Если с вопросом нужна помощь другого отдела, запишите его здесь."
          }
          aria-expanded={isAdding}
          onClick={() => setIsAdding(!isAdding)}
        >
          {isAdding ? "Отменить" : "Новая передача"}
        </Button>
      </div>
      {isAdding && (
        <HandoffForm playerId={playerId} department="payments" text="" onCreated={() => setIsAdding(false)} />
      )}
    </section>
  );
}
