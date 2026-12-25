import { formatDate, formatDateTime } from "@/shared/lib/format-date";
import { Card } from "@/shared/ui/card";
import { Hint } from "@/shared/ui/hint";
import { ContactBadge } from "./contact-badge";
import type { ContactWeek } from "../types";
import styles from "./contacts.module.css";

/** Окно в информации об игроке: какой по счёту контакт был на этой неделе. */
export function ContactWindow({ week }: { week: ContactWeek }) {
  const { weekStart, weekEnd, contacts, previousCount, lastContactAt, isForbidden } = week;
  return (
    <Card as="section" className={styles.window} aria-labelledby="contacts-title">
      <div className={styles.row}>
        <h3 id="contacts-title">
          <Hint text="Какой по счёту контакт с игроком был на этой неделе, с понедельника по воскресенье.">Контакты за неделю</Hint>
        </h3>
        <span className={styles.muted}>
          {formatDate(weekStart)} – {formatDate(weekEnd)}
        </span>
      </div>
      {contacts.length > 0 ? (
        <ol className={styles.list}>
          {contacts.map((contact) => (
            <li key={contact.number} className={styles.row}>
              <ContactBadge contact={contact} />
              <span>{formatDateTime(contact.startedAt)}</span>
              {!contact.hasPlayerMessage && <span className={styles.muted}>игрок не ответил</span>}
            </li>
          ))}
        </ol>
      ) : isForbidden ? (
        <p>Не писать: игрок самоисключён.</p>
      ) : (
        <p>Контакта ещё не было. Следующий будет {previousCount + 1}-м.</p>
      )}
      <p className={styles.muted}>
        {previousCount > 0 ? `До этой недели: ${previousCount}.` : "До этой недели контактов в загруженной истории нет."}
        {contacts.length === 0 && lastContactAt && ` Последний: ${formatDateTime(lastContactAt)}.`}
      </p>
    </Card>
  );
}
