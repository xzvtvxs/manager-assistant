import { useState } from "react";
import { DEPARTMENT_TITLES } from "@/features/analysis/criteria";
import { departmentHint } from "@/features/analysis/hints";
import type { Department } from "@/shared/server/generated/prisma/enums";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Select, toOptions } from "@/shared/ui/select";
import { Textarea } from "@/shared/ui/textarea";
import { createHandoff } from "../api";
import { useWorkMutation } from "../hooks/use-work-mutation";
import styles from "./work.module.css";

const DEPARTMENT_OPTIONS = toOptions(DEPARTMENT_TITLES);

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
  const { mutate, error, isPending } = useWorkMutation(playerId, createHandoff, "Передача создана");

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
        hint={`Кому передать вопрос. ${departmentHint(department)}`}
        options={DEPARTMENT_OPTIONS}
        value={department}
        disabled={isPending}
        onChange={setDepartment}
      />
      <Textarea
        label="Суть, что известно и чего не хватает"
        labelHint="Опишите вопрос так, чтобы отдел понял его без переписки: что случилось, что уже известно и что нужно уточнить."
        rows={4}
        maxLength={5000}
        value={text}
        disabled={isPending}
        onChange={(event) => setText(event.target.value)}
      />
      <div className={styles.actions}>
        <Button
          type="submit"
          variant="primary"
          data-hint={`Сохранит передачу в приложении${stepId === undefined ? "" : " и закроет этот шаг плана"}. Отделу она не отправляется: сообщите ему сами.`}
          isLoading={isPending}
          disabled={!text.trim()}
        >
          Создать передачу
        </Button>
      </div>
      <ErrorMessage error={error} />
    </form>
  );
}
