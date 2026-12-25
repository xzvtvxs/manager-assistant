import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Card } from "@/shared/ui/card";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Loader } from "@/shared/ui/loader";
import { audienceQuery, mailingsQuery } from "../api";
import type { MailingView } from "../types";
import { MailingForm, type FormValue } from "./mailing-form";
import { MailingJournal } from "./mailing-journal";
import styles from "./mailing.module.css";

const EMPTY_FORM: FormValue = { id: null, textRu: "", textEn: "", recipients: {} };

/** Массовая рассылка в чаты и журнал. manager: null — все менеджеры. */
export function MailingPanel({ manager }: { manager: string | null }) {
  const audience = useQuery(audienceQuery);
  const mailings = useQuery(mailingsQuery);
  // Прежнее значение хранится, чтобы заметить несохранённые правки.
  const [initial, setInitial] = useState(EMPTY_FORM);
  const [form, setForm] = useState(EMPTY_FORM);

  const reset = (value: FormValue) => {
    setInitial(value);
    setForm(value);
  };

  const openDraft = ({ id, textRu, textEn, recipients }: MailingView) =>
    reset({
      id,
      textRu,
      textEn,
      recipients: Object.fromEntries(recipients.map(({ playerId, channel }) => [playerId, channel])),
    });

  // Ограничение могло появиться после выбора игрока или сохранения черновика.
  const forbiddenIds = new Set(
    audience.data?.players.filter(({ forbiddenReasons }) => forbiddenReasons.length > 0).map(({ playerId }) => playerId),
  );
  const allowedForm = {
    ...form,
    recipients: Object.fromEntries(Object.entries(form.recipients).filter(([playerId]) => !forbiddenIds.has(playerId))),
  };

  return (
    <Card as="section" size="large" className={styles.panel} aria-labelledby="mailing-title" data-tour="mailing">
      <div>
        <h2 id="mailing-title">
          <Hint text="Одно сообщение сразу многим игрокам. Выберите получателей, напишите текст и отправьте: он появится в чатах этого приложения.">
            Массовая рассылка
          </Hint>
        </h2>
        <p className={styles.muted}>Сообщения сразу попадают в чаты приложения. Мессенджеры и почта не подключены: для них есть CSV в журнале.</p>
      </div>

      {audience.isPending && <Loader>Загружаем игроков…</Loader>}
      <ErrorMessage error={audience.error} onRetry={() => void audience.refetch()} />
      {audience.data && (
        <MailingForm
          players={audience.data.players}
          manager={manager}
          value={allowedForm}
          isDirty={form !== initial}
          onChange={setForm}
          onSaved={(id, isConfirmed) => reset(isConfirmed ? EMPTY_FORM : { ...form, id })}
          onReset={() => reset(EMPTY_FORM)}
        />
      )}

      <ErrorMessage error={mailings.error} onRetry={() => void mailings.refetch()} />
      {mailings.data && (
        <MailingJournal
          mailings={mailings.data.mailings.filter((item) => !manager || !item.manager || item.manager === manager)}
          openDraftId={form.id}
          isFormDirty={form !== initial}
          onOpenDraft={openDraft}
          onDraftDeleted={(id) => {
            if (id === form.id) reset(EMPTY_FORM);
          }}
        />
      )}
    </Card>
  );
}
