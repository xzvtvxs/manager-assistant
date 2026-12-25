import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import styles from "@/features/work/components/work.module.css";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Input } from "@/shared/ui/input";
import { Loader } from "@/shared/ui/loader";
import { refineReply } from "../api";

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
  onRefined: (text: string) => void;
}

/** Правка черновика через AI. Результат попадает в поле ответа, прежний текст можно вернуть. */
export function RefineReply({ replyId, text, disabled, onRefined }: Props) {
  const [request, setRequest] = useState("");
  const [change, setChange] = useState<{ before: string; after: string } | null>(null);
  const { mutate, error, isPending } = useMutation({ mutationFn: refineReply });
  const isBlocked = disabled || isPending || !text.trim();

  const refine = (instruction: string) =>
    mutate(
      { id: replyId, text, instruction },
      {
        onSuccess: (after) => {
          setChange({ before: text, after });
          setRequest("");
          onRefined(after);
        },
      },
    );

  return (
    <div className={styles.editor}>
      <span className={styles.hint}>
        <Hint text="AI перепишет текст выше по вашей просьбе. Проверьте результат перед отправкой.">Поправить с AI</Hint>
        {isPending && <Loader> · переписываем…</Loader>}
      </span>
      <div className={styles.actions}>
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
