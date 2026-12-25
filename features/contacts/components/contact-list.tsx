import { PlayerName } from "@/features/aliases/components/player-name";
import { formatDate, formatDateTime } from "@/shared/lib/format-date";
import { Badge } from "@/shared/ui/badge";
import { EmptyState } from "@/shared/ui/empty-state";
import { Hint } from "@/shared/ui/hint";
import { ListRow } from "@/shared/ui/list-row";
import { weekStatus } from "../calculate";
import type { PlayerContacts, WeekStatus } from "../types";
import { ContactBadge } from "./contact-badge";
import styles from "./contacts.module.css";

interface Props {
  players: PlayerContacts[];
  onOpen: (playerId: string) => void;
}

/** Задачи недели: с кем из игроков контакт уже был, а с кем ещё нужен. */
export function ContactList({ players, onOpen }: Props) {
  if (players.length === 0) return <EmptyState title="Игроков нет" />;

  const withStatus = (status: WeekStatus) => players.filter((player) => weekStatus(player) === status);
  const done = withStatus("done");
  const attempts = withStatus("attempt");
  // Сначала те, с кем контакта не было совсем, затем самые давние.
  const todo = withStatus("needed").sort((a, b) =>
    (a.lastContactAt ?? "").localeCompare(b.lastContactAt ?? ""),
  );
  const [{ weekStart, weekEnd }] = players;

  return (
    <div className={styles.view}>
      <div>
        <h2>
          <Hint text="Все игроки менеджера, даже если их нет в очереди. Неделя идёт с понедельника по воскресенье.">
            Контакты за неделю
          </Hint>
        </h2>
        <p className={styles.muted}>
          {formatDate(weekStart)} – {formatDate(weekEnd)} · контакт был с {done.length} из {players.length}
          {attempts.length > 0 && `, ещё попыток без ответа: ${attempts.length}`}
        </p>
      </div>
      <Group
        title="Нужен контакт"
        hint="На этой неделе сообщений не было. Сверху те, с кем не общались дольше всего."
        players={todo} onOpen={onOpen} />
      <Group
        title="Попытка контакта: игрок не ответил"
        hint="Вы писали на этой неделе, но ответа от игрока нет."
        players={attempts} onOpen={onOpen} />
      <Group title="Контакт был" hint="Игрок написал на этой неделе хотя бы одно сообщение." players={done} onOpen={onOpen} />
      <Group
        title="Не писать: самоисключение"
        hint="Игрок сам закрыл себе доступ к игре, поэтому контакт с ним не нужен."
        players={withStatus("forbidden")} onOpen={onOpen} />
    </div>
  );
}

function Group({ title, hint, players, onOpen }: Props & { title: string; hint: string }) {
  if (players.length === 0) return null;
  return (
    <section className={styles.group}>
      <h3>
        <Hint text={hint}>
          {title} · {players.length}
        </Hint>
      </h3>
      <ul className={styles.list}>
        {players.map((player) => (
          <li key={player.playerId}>
            <ListRow className={styles.player} onClick={() => onOpen(player.playerId)}>
              <PlayerRow player={player} />
            </ListRow>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PlayerRow({ player }: { player: PlayerContacts }) {
  const { playerId, contacts, previousCount, lastContactAt, isForbidden } = player;
  return (
    <>
      <strong><PlayerName playerId={playerId} /></strong>
      {contacts.map((contact) => (
        <ContactBadge key={contact.number} contact={contact} />
      ))}
      {contacts.length === 0 && !isForbidden && <Badge tone="medium" hint="Каким по счёту будет следующий контакт с учётом всей загруженной истории.">Нужен {previousCount + 1}-й контакт</Badge>}
      <span className={styles.muted}>
        {lastContactAt ? `Последнее сообщение: ${formatDateTime(lastContactAt)}` : "Переписки нет"}
      </span>
    </>
  );
}
