import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import styles from "@/features/work/components/work.module.css";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Input } from "@/shared/ui/input";
import { Loader } from "@/shared/ui/loader";
import { refineReply, regenerateReply } from "../api";

const PRESETS: { title: string; instruction: string }[] = [
  { title: "Короче", instruction: "Сделай текст заметно короче, сохранив главное." },
  { title: "Теплее", instruction: "Сделай тон теплее и дружелюбнее, без лести." },
  { title: "С извинением", instruction: "Добавь короткое искреннее извинение за неудобства, не называя причин." },
  { title: "На языке игрока", instruction: "Переведи текст на язык, на котором пишет игрок." },
];

interface Props {
  replyId: number;
  text: string;
  disabled: boolean;
  /** Почему нельзя написать текст заново. null — можно. */
  regenerateBlocked: string | null;
  onRefined: (text: string) => void;
}

/** Правка черновика через AI. Результат попадает в поле ответа, прежний текст можно вернуть. */
export function RefineReply({ replyId, text, disabled, regenerateBlocked, onRefined }: Props) {
  const [request, setRequest] = useState("");
  const [change, setChange] = useState<{ before: string; after: string } | null>(null);
  // Без просьбы вариант пишется заново. Результат сохраняется, даже если открыли другой вариант.
  const { mutate, error, isPending } = useMutation({
    mutationFn: ({ before, instruction }: { before: string; instruction: string | null }) =>
      instruction === null
        ? regenerateReply({ id: replyId, text: before })
        : refineReply({ id: replyId, text: before, instruction }),
    onSuccess: (after, { before }) => {
      setChange({ before, after });
      setRequest("");
      onRefined(after);
    },
  });
  const isBlocked = disabled || isPending || !text.trim();

  const refine = (instruction: string | null) => mutate({ before: text, instruction });

  return (
    <div className={styles.editor}>
      <span className={styles.hint}>
        <Hint text="Напишите, что изменить, например «короче» или «мягче», и AI перепишет текст выше. Прочитайте результат перед отправкой.">Поправить с AI</Hint>
        {isPending && <Loader> · переписываем…</Loader>}
      </span>
      <div className={styles.actions}>
        <Button
          data-hint={regenerateBlocked ?? "AI напишет то же самое другими словами. Прежний текст можно будет вернуть."}
          disabled={isBlocked || regenerateBlocked !== null}
          onClick={() => refine(null)}
        >
          Перегенерировать
        </Button>
        {PRESETS.map(({ title, instruction }) => (
          <Button key={title} disabled={isBlocked} onClick={() => refine(instruction)}>
            {title}
          </Button>
        ))}
      </div>
      <form
        className={styles.actions}
        onSubmit={(event) => {
          event.preventDefault();
          refine(request);
        }}
      >
        <Input
          className={styles.grow}
          aria-label="Своя просьба"
          placeholder="Своя просьба: например, «обращайся на вы»"
          maxLength={500}
          value={request}
          disabled={disabled || isPending}
          onChange={(event) => setRequest(event.target.value)}
          onClear={() => setRequest("")}
        />
        <Button type="submit" disabled={isBlocked || !request.trim()}>
          Поправить
        </Button>
      </form>
      {change && change.after === text && (
        <div className={styles.actions}>
          <Button
            data-hint="Вернуть текст, который был до последней правки AI."
            onClick={() => {
              onRefined(change.before);
              setChange(null);
            }}
          >
            Вернуть прежний текст
          </Button>
        </div>
      )}
      <ErrorMessage error={error} />
    </div>
  );
}
