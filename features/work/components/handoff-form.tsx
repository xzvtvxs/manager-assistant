import { useId, useState } from "react";
import { DEPARTMENT_TITLES } from "@/features/analysis/criteria";
import type { Department } from "@/shared/server/generated/prisma/enums";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Select } from "@/shared/ui/select";
import { createHandoff } from "../api";
import { useWorkMutation } from "../hooks/use-work-mutation";
import styles from "./work.module.css";

interface Props {
  playerId: string;
  /** Шаг плана, по которому создаётся передача. Без него передача относится к игроку. */
  stepId?: number;
  department: Department;
  text: string;
  onCreated?: () => void;
}

export function HandoffForm({ playerId, stepId, department: initialDepartment, text: initialText, onCreated }: Props) {
  const [department, setDepartment] = useState(initialDepartment);
  const [text, setText] = useState(initialText);
  const { mutate, error, isPending } = useWorkMutation(playerId, createHandoff);
  const textId = useId();

  return (
    <form
      className={styles.editor}
      onSubmit={(event) => {
        event.preventDefault();
        mutate(stepId === undefined ? { playerId, department, text } : { stepId, department, text }, {
          onSuccess: onCreated,
        });
      }}
    >
      <Select
        label="Отдел"
        value={department}
        disabled={isPending}
        onChange={(event) => setDepartment(event.target.value as Department)}
      >
        {Object.entries(DEPARTMENT_TITLES).map(([value, title]) => (
          <option key={value} value={value}>
            {title}
          </option>
        ))}
      </Select>
      <label htmlFor={textId} className={styles.hint}>
        Суть, что известно и чего не хватает
      </label>
      <textarea
        id={textId}
        className={styles.textarea}
        rows={4}
        maxLength={5000}
        value={text}
        disabled={isPending}
        onChange={(event) => setText(event.target.value)}
      />
      <div className={styles.actions}>
        <Button type="submit" primary disabled={isPending || !text.trim()}>
          {isPending ? "Создаём…" : "Создать передачу"}
        </Button>
      </div>
      <ErrorMessage error={error} />
    </form>
  );
}
