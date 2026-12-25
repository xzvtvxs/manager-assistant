import { useState } from "react";
import styles from "@/features/work/components/work.module.css";
import { addDays } from "@/shared/lib/format-date";
import { Button } from "@/shared/ui/button";
import { DateInput } from "@/shared/ui/date-input";

interface Props {
  asOf: string;
  disabled: boolean;
  onPick: (dueDate: string) => void;
}

/** «Завтра» и «через 3 дня» срабатывают сразу, своя дата — после подтверждения. */
export function DatePicker({ asOf, disabled, onPick }: Props) {
  const [date, setDate] = useState("");
  return (
    <div className={styles.actions}>
      <Button disabled={disabled} onClick={() => onPick(addDays(asOf, 1))}>
        Завтра
      </Button>
      <Button disabled={disabled} onClick={() => onPick(addDays(asOf, 3))}>
        Через 3 дня
      </Button>
      <DateInput label="Своя дата" hideLabel min={asOf} value={date} disabled={disabled} onChange={setDate} />
      {date >= asOf && (
        <Button disabled={disabled} onClick={() => onPick(date)}>
          Выбрать дату
        </Button>
      )}
    </div>
  );
}
