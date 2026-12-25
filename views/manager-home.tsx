import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PlayerName } from "@/features/aliases/components/player-name";
import { contactsQuery } from "@/features/contacts/api";
import { ContactList } from "@/features/contacts/components/contact-list";
import type { QueueItem, QueueResponse } from "@/features/queue/types";
import { remindersQuery } from "@/features/reminders/api";
import { ReminderItem } from "@/features/reminders/components/reminder-item";
import type { ReminderView } from "@/features/reminders/types";
import { handoffsQuery } from "@/features/work/api";
import { HandoffItem } from "@/features/work/components/handoff-item";
import work from "@/features/work/components/work.module.css";
import type { HandoffsResponse } from "@/features/work/types";
import { formatDuration } from "@/shared/lib/format-duration";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Checkbox } from "@/shared/ui/checkbox";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Loader } from "@/shared/ui/loader";
import { Tabs } from "@/shared/ui/tabs";
import styles from "./workspace.module.css";

export type HomeTab = "today" | "contacts" | "handoffs";

interface Props {
  manager: string;
  /** Очередь этого менеджера. undefined — ещё загружается. */
  queue: QueueResponse | undefined;
  tab: HomeTab;
  onTabChange: (tab: HomeTab) => void;
  onOpenPlayer: (playerId: string) => void;
}

/** Дела менеджера по всем игрокам: видны, пока игрок не выбран. */
export function ManagerHome({ manager, queue, tab, onTabChange, onOpenPlayer }: Props) {
  const reminders = useQuery(remindersQuery(manager));
  const contacts = useQuery(contactsQuery(manager));
  const handoffs = useQuery(handoffsQuery(manager));
  const asOf = reminders.data?.asOf ?? null;
  const waiting = (queue?.items ?? [])
    .filter(({ waitingMinutes }) => waitingMinutes !== null)
    .sort((a, b) => b.waitingMinutes! - a.waitingMinutes!);

  return (
    <div className={styles.home} data-tour="home">
      <Tabs
        label="Дела менеджера"
        activeId={tab}
        onChange={onTabChange}
        tabs={[
          {
            id: "today",
            title: "Сегодня",
            hint: "Чем заняться сегодня: напоминания и игроки, которые ждут ответа. Число — о скольких делах пора вспомнить.",
            openCount: reminders.data?.reminders.filter(({ dueDate }) => asOf !== null && dueDate <= asOf).length,
            content: (
              <>
                {reminders.isPending && <Loader>Загружаем напоминания…</Loader>}
                <ErrorMessage error={reminders.error} onRetry={() => void reminders.refetch()} />
                {reminders.data && asOf && (
                  <Reminders reminders={reminders.data.reminders} asOf={asOf} onOpen={onOpenPlayer} />
                )}
                <Waiting items={waiting} onOpen={onOpenPlayer} />
              </>
            ),
          },
          {
            id: "contacts",
            title: "Контакты за неделю",
            hint: "С кем вы уже общались на этой неделе, а кому ещё нужно написать.",
            content: (
              <>
                {contacts.isPending && <Loader>Загружаем контакты…</Loader>}
                <ErrorMessage error={contacts.error} onRetry={() => void contacts.refetch()} />
                {contacts.data && <ContactList players={contacts.data.players} onOpen={onOpenPlayer} />}
              </>
            ),
          },
          {
            id: "handoffs",
            title: "Передачи",
            hint: "Вопросы, с которыми вам помогают другие отделы. Число — сколько ещё не решено.",
            openCount: handoffs.data?.handoffs.filter(({ status }) => status !== "resolved").length,
            content: (
              <>
                {handoffs.isPending && <Loader>Загружаем передачи…</Loader>}
                <ErrorMessage error={handoffs.error} onRetry={() => void handoffs.refetch()} />
                {handoffs.data && <Handoffs {...handoffs.data} onOpen={onOpenPlayer} />}
              </>
            ),
          },
        ]}
      />
    </div>
  );
}

type OpenPlayer = (playerId: string) => void;

function Reminders({ reminders, asOf, onOpen }: { reminders: ReminderView[]; asOf: string; onOpen: OpenPlayer }) {
  const groups = [
    { title: "Просрочено", items: reminders.filter(({ dueDate }) => dueDate < asOf) },
    { title: "На сегодня", items: reminders.filter(({ dueDate }) => dueDate === asOf) },
    { title: "Дальше", items: reminders.filter(({ dueDate }) => dueDate > asOf) },
  ].filter(({ items }) => items.length > 0);

  if (groups.length === 0) {
    return (
      <section className={work.section}>
        <h2>Напоминания</h2>
        <p className={work.hint}>
          Напоминаний нет. Поставить их можно в карточке игрока: в плане у шага «Вернуться позже» или на вкладке «Заметки».
        </p>
      </section>
    );
  }
  return groups.map(({ title, items }) => (
    <section key={title} className={work.section}>
      <h2>
        {title} · {items.length}
      </h2>
      <ul className={work.list}>
        {items.map((reminder) => (
          <ReminderItem key={reminder.id} reminder={reminder} asOf={asOf} onOpen={onOpen} />
        ))}
      </ul>
    </section>
  ));
}

function Waiting({ items, onOpen }: { items: QueueItem[]; onOpen: OpenPlayer }) {
  return (
    <section className={work.section}>
      <h2>
        <Hint text="Эти игроки написали, но ещё не получили ответа. Сверху те, кто ждёт дольше всех.">
          Ждут ответа · {items.length}
        </Hint>
      </h2>
      {items.length === 0 && <p className={work.hint}>Все получили ответ.</p>}
      <ul className={work.list}>
        {items.map(({ playerId, waitingMinutes, reasons }) => (
          <Card as="li" key={playerId}>
            <span className={work.badges}>
              <Button variant="link" className={work.playerLink} onClick={() => onOpen(playerId)}>
                <PlayerName playerId={playerId} />
              </Button>
              <Badge tone="high">{formatDuration(waitingMinutes!)}</Badge>
            </span>
            {reasons[0] && <p>{reasons[0].text}</p>}
          </Card>
        ))}
      </ul>
    </section>
  );
}

type HandoffsProps = HandoffsResponse & { onOpen: OpenPlayer };

function Handoffs({ asOf, handoffs, onOpen }: HandoffsProps) {
  const [showResolved, setShowResolved] = useState(false);
  const open = handoffs.filter(({ status }) => status !== "resolved");
  const resolvedCount = handoffs.length - open.length;
  return (
    <section className={work.section}>
      <h2>Открытые передачи · {open.length}</h2>
      {open.length === 0 && <p className={work.hint}>Открытых передач нет.</p>}
      <HandoffRows asOf={asOf} handoffs={open} onOpen={onOpen} />
      {resolvedCount > 0 && (
        <Checkbox checked={showResolved} onChange={setShowResolved}>
          Показать решённые ({resolvedCount})
        </Checkbox>
      )}
      {showResolved && (
        <HandoffRows asOf={asOf} handoffs={handoffs.filter(({ status }) => status === "resolved")} onOpen={onOpen} />
      )}
    </section>
  );
}

function HandoffRows({ asOf, handoffs, onOpen }: HandoffsProps) {
  return (
    <ul className={work.list}>
      {handoffs.map((handoff) => (
        <HandoffItem key={handoff.id} playerId={handoff.playerId} handoff={handoff} asOf={asOf} onOpen={onOpen} />
      ))}
    </ul>
  );
}
