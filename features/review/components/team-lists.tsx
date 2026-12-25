import { useState } from "react";
import { PlayerName } from "@/features/aliases/components/player-name";
import { DEPARTMENT_TITLES, NOTE_CATEGORY_TITLES, NOTE_KIND_TITLES } from "@/features/analysis/criteria";
import { departmentHint, NOTE_CATEGORY_HINTS, NOTE_KIND_HINTS } from "@/features/analysis/hints";
import { HANDOFF_STATUS_TITLES } from "@/features/work/labels";
import type { NoteKind, ReviewDecision } from "@/shared/server/generated/prisma/enums";
import { Badge } from "@/shared/ui/badge";
import { Hint } from "@/shared/ui/hint";
import { ListRow } from "@/shared/ui/list-row";
import { Select, toOptions, type SelectOption } from "@/shared/ui/select";
import type { TeamHandoff, TeamNote } from "../types";
import styles from "./review.module.css";

type OpenPlayer = (playerId: string) => void;
type DecisionFilter = ReviewDecision | "pending";

const DECISION_TITLES: Record<DecisionFilter, string> = {
  pending: "Ждёт проверки",
  accepted: "Согласен",
  rejected: "Не согласен",
};

const DECISION_OPTIONS: SelectOption<DecisionFilter | "">[] = [{ value: "", label: "Любое" }, ...toOptions(DECISION_TITLES)];
const KIND_OPTIONS: SelectOption<NoteKind | "">[] = [{ value: "", label: "Любой" }, ...toOptions(NOTE_KIND_TITLES)];

export function TeamHandoffs({ handoffs, onOpen }: { handoffs: TeamHandoff[]; onOpen: OpenPlayer }) {
  return (
    <section className={styles.section} aria-labelledby="team-handoffs-title">
      <h2 id="team-handoffs-title">
        <Hint text="Вопросы, которые сейчас решают другие отделы. Нажмите на строку, чтобы открыть игрока.">
          Открытые передачи · {handoffs.length}
        </Hint>
      </h2>
      {handoffs.length === 0 && <p className={styles.hint}>Открытых передач нет.</p>}
      <ul className={styles.list}>
        {handoffs.map(({ id, playerId, manager, department, text, status }) => (
          <li key={id}>
            <ListRow onClick={() => onOpen(playerId)}>
              <span className={styles.badges}>
                <strong><PlayerName playerId={playerId} /></strong>
                <Badge hint={departmentHint(department)}>{DEPARTMENT_TITLES[department]}</Badge>
                <Badge hint="На каком этапе вопрос. Это отмечает менеджер в карточке игрока.">{HANDOFF_STATUS_TITLES[status]}</Badge>
                {manager && <span className={styles.hint}>{manager}</span>}
              </span>
              <span className={styles.clamp}>{text}</span>
            </ListRow>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TeamNotes({ notes, onOpen }: { notes: TeamNote[]; onOpen: OpenPlayer }) {
  const [decision, setDecision] = useState<DecisionFilter | "">("pending");
  const [kind, setKind] = useState<NoteKind | "">("");
  const shown = notes.filter(
    (note) => (!decision || (note.decision ?? "pending") === decision) && (!kind || note.kind === kind),
  );

  return (
    <section className={styles.section} aria-labelledby="team-notes-title" data-tour="quality">
      <h2 id="team-notes-title">
        <Hint text="Что менеджеры сделали хорошо, а что могли лучше, по мнению AI. Нажмите на строку, чтобы открыть игрока и решить, согласны ли вы.">
          Качество ответов · {shown.length}
        </Hint>
      </h2>
      <div className={styles.actions}>
        <Select
          label="Решение"
          hint="Выберите, что показать: например, только то, что тимлид ещё не проверил."
          options={DECISION_OPTIONS}
          value={decision}
          onChange={setDecision}
        />
        <Select
          label="Вид"
          hint="Выберите, что показать: замечания или удачные примеры."
          options={KIND_OPTIONS}
          value={kind}
          onChange={setKind}
        />
      </div>
      {shown.length === 0 && (
        <p className={styles.hint}>
          {notes.length === 0 ? "Замечаний нет: диалоги ещё не проанализированы или отмечать нечего." : "По этим фильтрам ничего нет."}
        </p>
      )}
      <ul className={styles.list}>
        {shown.map(({ id, playerId, manager, kind, category, summary, decision }) => (
          <li key={id}>
            <ListRow onClick={() => onOpen(playerId)}>
              <span className={styles.badges}>
                <strong><PlayerName playerId={playerId} /></strong>
                <Badge tone={kind === "issue" ? "high" : "success"} hint={NOTE_KIND_HINTS[kind]}>
                  {NOTE_KIND_TITLES[kind]}
                </Badge>
                <Badge hint={NOTE_CATEGORY_HINTS[category]}>{NOTE_CATEGORY_TITLES[category]}</Badge>
                {decision && <Badge hint="Согласен ли тимлид с тем, что отметил AI.">{DECISION_TITLES[decision]}</Badge>}
                <span className={styles.hint}>{manager}</span>
              </span>
              <span>{summary}</span>
            </ListRow>
          </li>
        ))}
      </ul>
    </section>
  );
}
