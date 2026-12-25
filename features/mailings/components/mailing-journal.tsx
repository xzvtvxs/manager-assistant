import { PlayerName } from "@/features/aliases/components/player-name";
import { Accordion } from "@/shared/ui/accordion";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Checkbox } from "@/shared/ui/checkbox";
import { ConfirmButton } from "@/shared/ui/confirm-button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { copyText } from "@/shared/ui/toast";
import { deleteDraft, markSent } from "../api";
import { toCsv } from "../csv";
import { useMailingMutation } from "../hooks";
import { CHANNEL_TITLES, CHANNELS } from "../labels";
import type { MailingRecipientView, MailingView } from "../types";
import { channelSummary } from "./mailing-form";
import styles from "./mailing.module.css";

/** Время действий менеджера настоящее, а не из файла, поэтому показывается в часовом поясе браузера. */
const formatTime = (value: string) =>
  new Date(value).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" });

interface Props {
  mailings: MailingView[];
  /** Черновик, открытый в форме. */
  openDraftId: number | null;
  isFormDirty: boolean;
  onOpenDraft: (mailing: MailingView) => void;
  onDraftDeleted: (id: number) => void;
}

export function MailingJournal({ mailings, openDraftId, isFormDirty, onOpenDraft, onDraftDeleted }: Props) {
  return (
    <div className={styles.journal}>
      <h3>
        <Hint text="Черновики и подготовленные рассылки, новые сверху. Отметки об отправке ставите вы.">
          Журнал рассылок
        </Hint>
      </h3>
      {mailings.length === 0 && <p className={styles.muted}>Рассылок пока нет.</p>}
      {mailings.map((mailing) =>
        mailing.confirmedAt ? (
          <ConfirmedMailing key={mailing.id} mailing={mailing} confirmedAt={mailing.confirmedAt} />
        ) : (
          <Draft
            key={mailing.id}
            mailing={mailing}
            isOpen={mailing.id === openDraftId}
            isFormDirty={isFormDirty}
            onOpen={() => onOpenDraft(mailing)}
            onDeleted={() => onDraftDeleted(mailing.id)}
          />
        ),
      )}
    </div>
  );
}

interface DraftProps {
  mailing: MailingView;
  isOpen: boolean;
  isFormDirty: boolean;
  onOpen: () => void;
  onDeleted: () => void;
}

function Draft({ mailing, isOpen, isFormDirty, onOpen, onDeleted }: DraftProps) {
  const { mutate, error, isPending } = useMailingMutation(deleteDraft);
  return (
    <Card as="article">
      <div className={styles.actions}>
        <strong>№ {mailing.id}</strong>
        <Badge>Черновик</Badge>
        <span className={styles.muted}>
          {mailing.manager ?? "Все менеджеры"} · изменён {formatTime(mailing.updatedAt)} · получателей:{" "}
          {mailing.recipients.length}
        </span>
      </div>
      <p className={styles.excerpt}>{mailing.textRu || mailing.textEn || "Без текста"}</p>
      <div className={styles.actions}>
        <Button
          data-hint={
            isFormDirty ? "В форме есть несохранённые правки. Сначала сохраните их или начните заново." : undefined
          }
          disabled={isOpen || isFormDirty || isPending}
          onClick={onOpen}
        >
          {isOpen ? "Открыт в форме" : "Продолжить"}
        </Button>
        <ConfirmButton
          question={`Удалить черновик № ${mailing.id}?`}
          details="Текст и список получателей пропадут. Вернуть их нельзя."
          confirmText="Удалить"
          isLoading={isPending}
          onConfirm={() => mutate(mailing.id, { onSuccess: onDeleted })}
        >
          Удалить черновик
        </ConfirmButton>
      </div>
      <ErrorMessage error={error} />
    </Card>
  );
}

function ConfirmedMailing({ mailing, confirmedAt }: { mailing: MailingView; confirmedAt: string }) {
  const { id, manager, recipients } = mailing;
  const { mutate, error, isPending } = useMailingMutation(markSent);
  const sent = recipients.filter(({ sentAt }) => sentAt !== null);
  const waiting = recipients.filter(({ sentAt, isForbidden }) => sentAt === null && !isForbidden);

  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(waiting)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `mailing-${id}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card as="article">
      <div className={styles.actions}>
        <strong>№ {id}</strong>
        <Badge tone={waiting.length === 0 ? "success" : "medium"}>
          Отправлено {sent.length} из {recipients.length}
        </Badge>
        <span className={styles.muted}>
          {manager ?? "Все менеджеры"} · {formatTime(confirmedAt)} · {channelSummary(recipients.map(({ channel }) => channel))}
        </span>
      </div>
      <p className={styles.excerpt}>{mailing.textRu || mailing.textEn}</p>
      <Accordion title="Получатели и тексты">
        <div className={styles.channels}>
          <div className={styles.actions}>
            <Button
              data-hint="Файл с неотправленными сообщениями: игрок, канал и готовый текст. Телефонов и адресов в нём нет."
              disabled={waiting.length === 0}
              onClick={download}
            >
              Скачать CSV · {waiting.length}
            </Button>
          </div>
          {CHANNELS.map((channel) => {
            const list = recipients.filter((recipient) => recipient.channel === channel);
            if (list.length === 0) return null;
            const unsent = waiting.filter((recipient) => recipient.channel === channel);
            return (
              <section key={channel} className={styles.field}>
                <div className={styles.actions}>
                  <h4>
                    {CHANNEL_TITLES[channel]} · {list.length}
                  </h4>
                  {unsent.length > 0 && (
                    <Button
                      data-hint="Нажмите, когда отправите все сообщения этого канала."
                      disabled={isPending}
                      onClick={() => mutate({ id, playerIds: unsent.map(({ playerId }) => playerId), isSent: true })}
                    >
                      Отметить все отправленными
                    </Button>
                  )}
                </div>
                <ul className={styles.messages}>
                  {list.map((recipient) => (
                    <Message
                      key={recipient.playerId}
                      recipient={recipient}
                      disabled={isPending}
                      onSentChange={(isSent) => mutate({ id, playerIds: [recipient.playerId], isSent })}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </Accordion>
      <ErrorMessage error={error} />
    </Card>
  );
}

interface MessageProps {
  recipient: MailingRecipientView;
  disabled: boolean;
  onSentChange: (isSent: boolean) => void;
}

function Message({ recipient: { playerId, text, sentAt, isForbidden }, disabled, onSentChange }: MessageProps) {
  const isBlocked = isForbidden && sentAt === null;

  return (
    <li>
      <div className={styles.actions}>
        <strong><PlayerName playerId={playerId} /></strong>
        {isBlocked ? (
          <Hint text="Игрок самоисключился после подготовки рассылки. Писать ему нельзя.">
            <Badge tone="critical">Не писать: самоисключение</Badge>
          </Hint>
        ) : (
          <>
            <Button onClick={() => void copyText(text ?? "")}>Скопировать</Button>
            <Checkbox checked={sentAt !== null} disabled={disabled} onChange={onSentChange}>
              {sentAt ? `Отправлено ${formatTime(sentAt)}` : "Отправлено"}
            </Checkbox>
          </>
        )}
      </div>
      {!isBlocked && <p className={styles.text}>{text}</p>}
    </li>
  );
}
