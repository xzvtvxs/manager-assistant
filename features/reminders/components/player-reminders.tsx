import styles from "@/features/work/components/work.module.css";
import { Hint } from "@/shared/ui/hint";
import type { ReminderView } from "../types";
import { ReminderForm } from "./reminder-form";
import { ReminderItem } from "./reminder-item";

export function PlayerReminders({ playerId, reminders, asOf }: { playerId: string; reminders: ReminderView[]; asOf: string }) {
  return (
    <section className={styles.section} aria-labelledby="reminders-title">
      <h2 id="reminders-title">
        <Hint text="Когда вернуться к этому игроку. В назначенный день он сам появится в очереди и в списке «Сегодня».">
          Напоминания
        </Hint>
      </h2>
      <ul className={styles.list}>
        {reminders.map((reminder) => (
          <ReminderItem key={reminder.id} reminder={reminder} asOf={asOf} />
        ))}
      </ul>
      <ReminderForm playerId={playerId} text="" asOf={asOf} />
    </section>
  );
}
