import { useState } from "react";
import styles from "@/features/work/components/work.module.css";
import { useWorkMutation } from "@/features/work/hooks/use-work-mutation";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Textarea } from "@/shared/ui/textarea";
import { createReminder } from "../api";
import { DatePicker } from "./date-picker";

interface Props {
  playerId: string;
  /** Шаг плана, который закроет напоминание. */
  stepId?: number;
  text: string;
  asOf: string;
}

export function ReminderForm({ playerId, stepId, text: initialText, asOf }: Props) {
  const [text, setText] = useState(initialText);
  const { mutate, error, isPending } = useWorkMutation(playerId, createReminder, "Напоминание создано");

  return (
    <div className={styles.editor}>
      <Textarea
        label="О чём напомнить"
        labelHint="В этот день игрок появится в списке «Сегодня» и в очереди. Сегодняшним днём считается дата загруженных данных, а не дата на вашем компьютере."
        rows={2}
        maxLength={1000}
        placeholder="Например: обещал кешбэк, проверить начисление"
        value={text}
        disabled={isPending}
        onChange={(event) => setText(event.target.value)}
      />
      <DatePicker
        asOf={asOf}
        disabled={isPending || !text.trim()}
        onPick={(dueDate) =>
          mutate(stepId === undefined ? { playerId, text, dueDate } : { stepId, text, dueDate }, {
            onSuccess: () => setText(""),
          })
        }
      />
      <ErrorMessage error={error} />
    </div>
  );
}
