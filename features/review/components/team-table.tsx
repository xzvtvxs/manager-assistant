import { Button } from "@/shared/ui/button";
import { Hint } from "@/shared/ui/hint";
import { Table } from "@/shared/ui/table";
import type { ManagerSummary } from "../types";
import styles from "./review.module.css";

interface Props {
  managers: ManagerSummary[];
  selected: string | null;
  /** null снимает фильтр. */
  onSelect: (manager: string | null) => void;
}

export function TeamTable({ managers, selected, onSelect }: Props) {
  return (
    <section className={styles.section} aria-labelledby="team-title">
      <h2 id="team-title">
        <Hint text="Сводка по менеджерам: нагрузка и открытые вопросы.">Команда</Hint>
      </h2>
      <p className={styles.hint}>
        Диалогов на менеджера мало, поэтому это не рейтинг. Нажмите на имя, чтобы видеть только этого менеджера.
      </p>
      <Table hasBorders>
        <thead>
          <tr>
            <th scope="col">Менеджер</th>
            <th scope="col">
              <Hint text="Сколько переписок ведёт менеджер.">Диалогов</Hint>
            </th>
            <th scope="col">
              <Hint text="Игроки менеджера с незакрытыми делами.">В очереди</Hint>
            </th>
            <th scope="col">
              <Hint text="Игроки с самой высокой срочностью.">Критичных</Hint>
            </th>
            <th scope="col">
              <Hint text="Вопросы, которые другие отделы ещё не решили.">Передач открыто</Hint>
            </th>
            <th scope="col">
              <Hint text="Замечания AI, по которым тимлид ещё не принял решение, и сколько их всего.">Ждут проверки</Hint>
            </th>
          </tr>
        </thead>
        <tbody>
          {managers.map(({ name, dialogs, inQueue, critical, openHandoffs, notes, pendingNotes }) => (
            <tr key={name} className={name === selected ? styles.selected : undefined}>
              <th scope="row">
                <Button
                  variant="link"
                  aria-pressed={name === selected}
                  onClick={() => onSelect(name === selected ? null : name)}
                >
                  {name}
                </Button>
              </th>
              <td>{dialogs}</td>
              <td>{inQueue}</td>
              <td className={critical > 0 ? styles.critical : undefined}>{critical}</td>
              <td>{openHandoffs}</td>
              <td>
                {pendingNotes} из {notes}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </section>
  );
}
