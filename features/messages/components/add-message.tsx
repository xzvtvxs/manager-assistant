import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { analyzeOne } from "@/features/analysis/api";
import styles from "@/features/work/components/work.module.css";
import { useWorkMutation } from "@/features/work/hooks/use-work-mutation";
import type { MailingChannel, MessageAuthor } from "@/shared/server/generated/prisma/enums";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Select, toOptions } from "@/shared/ui/select";
import { Textarea } from "@/shared/ui/textarea";
import { addMessage } from "../api";
import type { NewMessage } from "../schemas";

const AUTHOR_OPTIONS = toOptions<MessageAuthor>({ player: "Игрок", manager: "Менеджер" });
const CHANNEL_OPTIONS = toOptions<MailingChannel>({ telegram: "Telegram", whatsapp: "WhatsApp", email: "Email" });

/** Через столько запись о запущенном анализе уже видна, и дальше экран обновляется сам. */
const ANALYSIS_START_MS = 700;

interface Props {
  playerId: string;
  /** undefined — переписки ещё нет: первое сообщение создаст диалог. */
  dialogId: string | undefined;
  manager: string | null;
}

/** Свежее сообщение из мессенджера, чтобы не загружать файлы заново. */
export function AddMessage({ playerId, dialogId, manager }: Props) {
  const queryClient = useQueryClient();
  const [author, setAuthor] = useState<MessageAuthor>("player");
  const [channel, setChannel] = useState<MailingChannel>("telegram");
  const [text, setText] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["player", playerId] });
  const analysis = useMutation({
    mutationFn: analyzeOne,
    onMutate: () => {
      window.setTimeout(refresh, ANALYSIS_START_MS);
    },
    onSettled: () => queryClient.invalidateQueries(),
  });
  const add = useWorkMutation(playerId, async (input: NewMessage) => {
    const { dialogId: savedIn } = await addMessage(input);
    // Разбор идёт до пары минут, поэтому его не ждём.
    if (input.author === "player") analysis.mutate(savedIn);
  });
  const canAdd = dialogId !== undefined || manager !== null;

  return (
    <form
      className={styles.editor}
      onSubmit={(event) => {
        event.preventDefault();
        const target = dialogId !== undefined ? { dialogId } : manager !== null && { playerId, channel, manager };
        if (target) add.mutate({ ...target, author, text }, { onSuccess: () => setText("") });
      }}
    >
      <div className={styles.actions}>
        <Select
          label="Кто написал"
          hint="Сообщение игрока AI сразу разберёт заново. Ваше сообщение просто появится в переписке."
          options={AUTHOR_OPTIONS}
          value={author}
          disabled={add.isPending}
          onChange={setAuthor}
        />
        {dialogId === undefined && (
          <Select
            label="Канал"
            hint="Где идёт переписка."
            options={CHANNEL_OPTIONS}
            value={channel}
            disabled={add.isPending}
            onChange={setChannel}
          />
        )}
      </div>
      <Textarea
        aria-label="Новое сообщение"
        placeholder="Вставьте сообщение из мессенджера"
        rows={2}
        maxLength={5000}
        value={text}
        disabled={add.isPending}
        onChange={(event) => setText(event.target.value)}
      />
      <div className={styles.actions}>
        <Button
          type="submit"
          variant="primary"
          isLoading={add.isPending || analysis.isPending}
          disabled={!canAdd || !text.trim()}
        >
          {analysis.isPending ? "AI разбирает…" : author === "player" ? "Добавить и разобрать" : "Добавить"}
        </Button>
      </div>
      {!canAdd && <p className={styles.hint}>Выберите менеджера в шапке, чтобы начать переписку.</p>}
      <ErrorMessage error={add.error ?? analysis.error} />
    </form>
  );
}
