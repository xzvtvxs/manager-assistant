import type { StepStatus } from "@/shared/server/generated/prisma/enums";
import { Button } from "@/shared/ui/button";
import styles from "./work.module.css";

interface Props {
  /** Что отмечается, для программ чтения с экрана. */
  label: string;
  status: StepStatus;
  disabled: boolean;
  onChange: (status: StepStatus) => void;
}

/** Повторное нажатие снимает отметку. */
export function StatusToggle({ label, status, disabled, onChange }: Props) {
  const toggle = (value: StepStatus) => onChange(status === value ? "todo" : value);
  return (
    <div className={styles.actions} role="group" aria-label={label}>
      <Button aria-pressed={status === "done"} disabled={disabled} onClick={() => toggle("done")}>
        Выполнено
      </Button>
      <Button aria-pressed={status === "skipped"} disabled={disabled} onClick={() => toggle("skipped")}>
        Пропустить
      </Button>
    </div>
  );
}
