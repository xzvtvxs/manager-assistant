import { useRef, useState } from "react";
import { playerName, useAliases } from "@/features/aliases/api";
import type { MailingChannel } from "@/shared/server/generated/prisma/enums";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Modal } from "@/shared/ui/modal";
import { Notice } from "@/shared/ui/notice";
import { Select } from "@/shared/ui/select";
import { Textarea } from "@/shared/ui/textarea";
import { showToast } from "@/shared/ui/toast";
import { saveMailing } from "../api";
import { useMailingMutation } from "../hooks";
import { CHANNEL_TITLES, CHANNELS } from "../labels";
import { isRussian, PLACEHOLDERS, renderText } from "../render";
import { MAX_TEXT_LENGTH } from "../schemas";
import type { AudiencePlayer } from "../types";
import styles from "./mailing.module.css";
import { RecipientPicker } from "./recipient-picker";

export interface FormValue {
  /** null — рассылка ещё не сохранена. */
  id: number | null;
  textRu: string;
  textEn: string;
  /** Выбранные игроки и канал каждого. */
  recipients: Record<string, MailingChannel>;
}

interface Props {
  players: AudiencePlayer[];
  manager: string | null;
  value: FormValue;
  isDirty: boolean;
  onChange: (value: FormValue) => void;
  onSaved: (id: number, isConfirmed: boolean) => void;
  onReset: () => void;
}

export function MailingForm({ players, manager, value, isDirty, onChange, onSaved, onReset }: Props) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [previewId, setPreviewId] = useState("");
  const { mutate, error, isPending, reset: resetMutation } = useMailingMutation(saveMailing);

  const aliases = useAliases();

  const selected = players.filter(({ playerId }) => Object.hasOwn(value.recipients, playerId));
  const rendered = selected.map((player) => ({ player, ...renderText(value, player) }));
  const preview = rendered.find(({ player }) => player.playerId === previewId) ?? rendered[0];
  const problems = new Map<string, string[]>();
  for (const { player, problems: list } of rendered) {
    for (const problem of list) problems.set(problem, [...(problems.get(problem) ?? []), playerName(aliases, player.playerId)]);
  }
  const russianCount = selected.filter(isRussian).length;

  const change = (patch: Partial<FormValue>) => {
    setIsConfirming(false);
    resetMutation();
    onChange({ ...value, ...patch });
  };

  const save = (isConfirmed: boolean) =>
    mutate(
      {
        id: value.id,
        input: {
          manager,
          textRu: value.textRu,
          textEn: value.textEn,
          recipients: Object.entries(value.recipients).map(([playerId, channel]) => ({ playerId, channel })),
          isConfirmed,
        },
      },
      {
        onSuccess: ({ id }) => {
          setIsConfirming(false);
          onSaved(id, isConfirmed);
          showToast(isConfirmed ? `Рассылка № ${id} отправлена в чаты` : "Черновик сохранён");
        },
      },
    );

  return (
    <div className={styles.form}>
      <h3>{value.id === null ? "Новая рассылка" : `Черновик № ${value.id}`}</h3>
      <RecipientPicker
        players={players}
        manager={manager}
        recipients={value.recipients}
        disabled={isPending}
        onChange={(recipients) => change({ recipients })}
      />

      <div className={styles.texts}>
        <TextField
          label="Текст на русском"
          count={russianCount}
          value={value.textRu}
          disabled={isPending}
          onChange={(textRu) => change({ textRu })}
        />
        <TextField
          label="Текст на английском"
          count={selected.length - russianCount}
          value={value.textEn}
          disabled={isPending}
          onChange={(textEn) => change({ textEn })}
        />
      </div>

      {preview && (
        <Notice tone="neutral">
          <Select
            label="Предпросмотр для игрока"
            hint="Так текст получит выбранный игрок, с подстановками из его профиля."
            options={selected.map(({ playerId }) => ({ value: playerId, label: playerName(aliases, playerId) }))}
            value={preview.player.playerId}
            onChange={setPreviewId}
          />
          <p className={styles.text}>{preview.text || "Текста пока нет."}</p>
        </Notice>
      )}
      {problems.size > 0 && (
        <Notice>
          <ul>
            {[...problems].map(([problem, ids]) => (
              <li key={problem}>
                {problem}: {ids.length > 5 ? `${ids.slice(0, 5).join(", ")} и ещё ${ids.length - 5}` : ids.join(", ")}
              </li>
            ))}
          </ul>
        </Notice>
      )}

      <div className={styles.actions}>
        <Button
          variant="primary"
          data-hint="Каждый игрок получит свой текст в чате выбранного канала. Если такого чата ещё нет, он появится."
          disabled={isPending || selected.length === 0 || problems.size > 0}
          onClick={() => setIsConfirming(true)}
        >
          Отправить в чаты
        </Button>
        <Button
          data-hint="Сохранить текст и получателей, чтобы вернуться к ним позже."
          disabled={isPending || !isDirty}
          onClick={() => save(false)}
        >
          Сохранить черновик
        </Button>
        {(isDirty || value.id !== null) && (
          <Button
            data-hint="Очистить форму. Сохранённый черновик останется в журнале."
            disabled={isPending}
            onClick={() => {
              resetMutation();
              onReset();
            }}
          >
            Начать заново
          </Button>
        )}
      </div>
      {isConfirming && (
        <Modal
          title="Отправить рассылку в чаты?"
          isBusy={isPending}
          onClose={() => setIsConfirming(false)}
          actions={
            <>
              <Button disabled={isPending} onClick={() => setIsConfirming(false)}>
                Отмена
              </Button>
              <Button variant="primary" isLoading={isPending} onClick={() => save(true)}>
                Отправить
              </Button>
            </>
          }
        >
          <p>
            Получателей: {selected.length} ({channelSummary(Object.values(value.recipients))}). Сообщения сразу
            появятся в чатах, изменить текст и список будет нельзя.
          </p>
          <ErrorMessage error={error} />
        </Modal>
      )}
      {!isConfirming && <ErrorMessage error={error} />}
    </div>
  );
}

export function channelSummary(channels: MailingChannel[]): string {
  return CHANNELS.map((channel) => ({ channel, count: channels.filter((item) => item === channel).length }))
    .filter(({ count }) => count > 0)
    .map(({ channel, count }) => `${CHANNEL_TITLES[channel]} — ${count}`)
    .join(", ");
}

interface TextFieldProps {
  label: string;
  count: number;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}

function TextField({ label, count, value, disabled, onChange }: TextFieldProps) {
  const field = useRef<HTMLTextAreaElement>(null);

  const insert = (token: string) => {
    const start = field.current?.selectionStart ?? value.length;
    const end = field.current?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + token + value.slice(end);
    if (next.length <= MAX_TEXT_LENGTH) onChange(next);
    field.current?.focus();
  };

  return (
    <div className={styles.field}>
      <Textarea
        ref={field}
        label={
          <>
            {label} · получателей: {count}
          </>
        }
        rows={5}
        maxLength={MAX_TEXT_LENGTH}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      <div className={styles.actions}>
        <span className={styles.muted}>
          <Hint text="Вместо подстановки каждый игрок увидит данные из своего профиля.">Вставить:</Hint>
        </span>
        {Object.entries(PLACEHOLDERS).map(([token, { title }]) => (
          <Button key={token} variant="soft" size="small" disabled={disabled} onClick={() => insert(token)}>
            {title}
          </Button>
        ))}
      </div>
    </div>
  );
}
