import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { analyzeOne } from "@/features/analysis/api";
import { useWorkMutation } from "@/features/work/hooks/use-work-mutation";
import type { MailingChannel, MessageAuthor } from "@/shared/server/generated/prisma/enums";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Loader } from "@/shared/ui/loader";
import { SegmentedControl } from "@/shared/ui/segmented-control";
import { Select, toOptions } from "@/shared/ui/select";
import { Textarea } from "@/shared/ui/textarea";
import { addMessage } from "../api";
import type { NewMessage } from "../schemas";
import styles from "./add-message.module.css";

const CHANNEL_OPTIONS = toOptions<MailingChannel>({ telegram: "Telegram", whatsapp: "WhatsApp", email: "Email" });

/** Через столько запись о запущенном анализе уже видна, и дальше экран обновляется сам. */
const ANALYSIS_START_MS = 700;

interface Props {
  playerId: string;
  /** undefined — переписки ещё нет: первое сообщение создаст диалог. */
  dialogId: string | undefined;
  /** От чьего имени пишет менеджер. */
  manager: string | null;
}

/** Строка ввода под перепиской: сообщение можно добавить от менеджера или от игрока. */
export function AddMessage({ playerId, dialogId, manager }: Props) {
  const queryClient = useQueryClient();
  const [author, setAuthor] = useState<MessageAuthor>("manager");
  const [channel, setChannel] = useState<MailingChannel>("telegram");
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Игрок может написать несколько сообщений подряд. Пока идёт разбор, следующий ждёт здесь.
  const toAnalyze = useRef(new Set<string>());
  const isAnalyzing = useRef(false);
  const analysis = useMutation({
    mutationFn: async () => {
      isAnalyzing.current = true;
      try {
        for (const id of toAnalyze.current) {
          toAnalyze.current.delete(id);
          window.setTimeout(
            () => queryClient.invalidateQueries({ queryKey: ["player", playerId] }),
            ANALYSIS_START_MS,
          );
          await analyzeOne(id);
        }
      } finally {
        isAnalyzing.current = false;
        toAnalyze.current.clear();
      }
    },
    onSettled: () => queryClient.invalidateQueries(),
  });
  const add = useWorkMutation(playerId, async (input: NewMessage) => {
    const { dialogId: savedIn } = await addMessage(input);
    if (input.author !== "player") return;
    // Разбор идёт до пары минут, поэтому его не ждём.
    toAnalyze.current.add(savedIn);
    if (!isAnalyzing.current) analysis.mutate();
  });

  const canAdd = dialogId !== undefined || manager !== null;
  const send = () => {
    if (add.isPending || !text.trim()) return;
    const target = dialogId !== undefined ? { dialogId } : manager !== null && { playerId, channel, manager };
    if (target) add.mutate({ ...target, author, text }, { onSuccess: () => setText("") });
    inputRef.current?.focus();
  };

  return (
    <form
      className={styles.composer}
      aria-label="Новое сообщение"
      data-tour="composer"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <div className={styles.options}>
        <span aria-hidden>От кого:</span>
        <SegmentedControl<MessageAuthor>
          label="От кого"
          options={[
            {
              value: "manager",
              label: manager ?? "Менеджер",
              hint: "Записать то, что написали вы. Сообщение появится только здесь: игроку отправьте его сами в мессенджере.",
            },
            { value: "player", label: "Игрок", hint: "Записать то, что ответил игрок. AI сразу обновит разбор переписки." },
          ]}
          selected={[author]}
          disabled={add.isPending}
          onToggle={(value) => {
            setAuthor(value);
            inputRef.current?.focus();
          }}
        />
        {dialogId === undefined && (
          <Select
            label="Канал"
            hint="В каком мессенджере или почте вы переписываетесь с игроком."
            options={CHANNEL_OPTIONS}
            value={channel}
            disabled={add.isPending}
            onChange={setChannel}
          />
        )}
      </div>
      <div className={styles.row}>
        <Textarea
          ref={inputRef}
          className={styles.input}
          aria-label="Текст сообщения"
          placeholder={author === "player" ? "Сообщение от игрока…" : "Сообщение…"}
          rows={1}
          maxLength={5000}
          value={text}
          // Не disabled: иначе после отправки поле теряет фокус.
          readOnly={add.isPending}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            send();
          }}
        />
        <Button
          type="submit"
          variant="primary"
          className={styles.send}
          aria-label="Отправить"
          data-hint="Enter — отправить, Shift+Enter — новая строка."
          isLoading={add.isPending}
          disabled={!canAdd || !text.trim()}
        >
          {!add.isPending && (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M3 20.5 21.5 12 3 3.5v6.6l12 1.9-12 1.9z" />
            </svg>
          )}
        </Button>
      </div>
      {analysis.isPending && <Loader className={styles.status}>AI разбирает переписку…</Loader>}
      {!canAdd && <p className={styles.status}>Выберите менеджера в шапке, чтобы начать переписку.</p>}
      <ErrorMessage error={add.error ?? analysis.error} />
    </form>
  );
}
