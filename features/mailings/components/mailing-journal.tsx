import { PlayerName } from "@/features/aliases/components/player-name";
import { Accordion } from "@/shared/ui/accordion";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { ConfirmButton } from "@/shared/ui/confirm-button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { copyText, showToast } from "@/shared/ui/toast";
import { deleteDraft, sendMailing } from "../api";
import { toCsv } from "../csv";
import { useMailingMutation } from "../hooks";
import { CHANNEL_TITLES, CHANNELS, forbiddenText } from "../labels";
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
        <Hint text="Все ваши рассылки: и черновики, и отправленные. Новые сверху.">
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
            isFormDirty ? "Сейчас в форме другая рассылка с несохранёнными правками. Сохраните её или нажмите «Начать заново»." : undefined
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
  const { mutate, error, isPending } = useMailingMutation(sendMailing);
  const sent = recipients.filter(({ sentAt }) => sentAt !== null);
  const allowed = recipients.filter(({ forbiddenReasons }) => forbiddenReasons.length === 0);
  const waiting = allowed.filter(({ sentAt }) => sentAt === null);

  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(allowed)], { type: "text/csv;charset=utf-8" }));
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
      {waiting.length > 0 && (
        <div className={styles.actions}>
          <Button
            data-hint="Добавить в чаты приложения сообщения, которых там нет: их ещё не отправляли или потом удалили."
            isLoading={isPending}
            onClick={() => mutate(id, { onSuccess: () => showToast(`Рассылка № ${id} отправлена в чаты`) })}
          >
            Отправить в чаты · {waiting.length}
          </Button>
        </div>
      )}
      <Accordion title="Получатели и тексты">
        <div className={styles.channels}>
          <div className={styles.actions}>
            <Button
              data-hint="Скачать таблицу, чтобы отправить рассылку через другой сервис. В ней ID игрока, канал и готовый текст, но нет телефонов и адресов почты."
              disabled={allowed.length === 0}
              onClick={download}
            >
              Скачать CSV · {allowed.length}
            </Button>
          </div>
          {CHANNELS.map((channel) => {
            const list = recipients.filter((recipient) => recipient.channel === channel);
            if (list.length === 0) return null;
            return (
              <section key={channel} className={styles.field}>
                <h4>
                  {CHANNEL_TITLES[channel]} · {list.length}
                </h4>
                <ul className={styles.messages}>
                  {list.map((recipient) => (
                    <Message key={recipient.playerId} recipient={recipient} />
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

function Message({ recipient: { playerId, text, sentAt, forbiddenReasons } }: { recipient: MailingRecipientView }) {
  const isBlocked = forbiddenReasons.length > 0 && sentAt === null;

  return (
    <li>
      <div className={styles.actions}>
        <strong><PlayerName playerId={playerId} /></strong>
        {isBlocked ? (
          <Hint text={`Этому игроку больше нельзя отправлять рассылки. Причина: ${forbiddenText(forbiddenReasons)}.`}>
            <Badge tone="critical">Рассылка запрещена</Badge>
          </Hint>
        ) : (
          <>
            <Button onClick={() => void copyText(text ?? "")}>Скопировать</Button>
            <span className={styles.muted}>{sentAt ? `Отправлено ${formatTime(sentAt)}` : "Ещё не отправлено"}</span>
          </>
        )}
      </div>
      {!isBlocked && <p className={styles.text}>{text}</p>}
    </li>
  );
}
