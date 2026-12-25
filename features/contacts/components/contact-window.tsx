import { useState } from "react";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatDateTime } from "@/shared/lib/format-date";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Hint } from "@/shared/ui/hint";
import { Modal } from "@/shared/ui/modal";
import { ContactBadge } from "./contact-badge";
import type { Contact, ContactWeek } from "../types";
import styles from "./contacts.module.css";

/** Сколько контактов недели видно сразу, чтобы блок не отодвигал переписку. */
const VISIBLE_COUNT = 3;

interface Props {
  week: ContactWeek;
  /** Контакты за всю историю по порядку. */
  allContacts: Contact[];
}

/** Окно в информации об игроке: последние контакты этой недели, по кнопке — вся история. */
export function ContactWindow({ week, allContacts }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  const { weekStart, weekEnd, contacts, previousCount, lastContactAt, isForbidden } = week;
  return (
    <Card as="section" className={styles.window} aria-labelledby="contacts-title">
      <div className={styles.row}>
        <h3 id="contacts-title">
          <Hint text="Когда вы общались с игроком на этой неделе, с понедельника по воскресенье, и каким по счёту за всё время был этот контакт.">Контакты за неделю</Hint>
        </h3>
        <span className={styles.muted}>
          {formatDate(weekStart)} – {formatDate(weekEnd)}
        </span>
      </div>
      {contacts.length > 0 ? (
        <ul className={styles.list}>
          <ContactRows contacts={contacts.slice(-VISIBLE_COUNT)} />
        </ul>
      ) : isForbidden ? (
        <p>Не писать: игрок самоисключён.</p>
      ) : (
        <p>Контакта ещё не было. Следующий будет {previousCount + 1}-м.</p>
      )}
      <p className={styles.muted}>
        {previousCount > 0 ? `До этой недели: ${previousCount}.` : "До этой недели контактов в загруженной истории нет."}
        {contacts.length === 0 && lastContactAt && ` Последний: ${formatDateTime(lastContactAt)}.`}
      </p>
      {allContacts.length > 0 && (
        <div>
          <Button variant="link" aria-haspopup="dialog" onClick={() => setIsOpen(true)}>
            Все контакты: {allContacts.length}
          </Button>
        </div>
      )}
      {isOpen && (
        <Modal
          title={`Все контакты · ${allContacts.length}`}
          onClose={close}
          actions={<Button onClick={close}>Закрыть</Button>}
        >
          {/* tabIndex — чтобы список можно было прокрутить с клавиатуры. */}
          <ul className={cn(styles.list, styles.history)} tabIndex={0} aria-label="Все контакты, новые сверху">
            <ContactRows contacts={allContacts} />
          </ul>
        </Modal>
      )}
    </Card>
  );
}

/** Новые сверху. */
function ContactRows({ contacts }: { contacts: Contact[] }) {
  return [...contacts].reverse().map((contact) => (
    <li key={contact.number} className={styles.row}>
      <ContactBadge contact={contact} />
      <span>{formatDateTime(contact.startedAt)}</span>
      {!contact.hasPlayerMessage && <span className={styles.muted}>игрок не ответил</span>}
    </li>
  ));
}
