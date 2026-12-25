import { DEPARTMENT_TITLES } from "@/features/analysis/criteria";
import { departmentHint } from "@/features/analysis/hints";
import type { HandoffView, StepView } from "@/features/dialogs/types";
import { ReminderForm } from "@/features/reminders/components/reminder-form";
import { Badge } from "@/shared/ui/badge";
import { Card } from "@/shared/ui/card";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Notice } from "@/shared/ui/notice";
import { updateStep } from "../api";
import { useWorkMutation } from "../hooks/use-work-mutation";
import { STEP_KIND_HINTS } from "../hints";
import { HANDOFF_STATUS_TITLES, STEP_KIND_TITLES } from "../labels";
import { HandoffForm } from "./handoff-form";
import { StatusToggle } from "./status-toggle";
import styles from "./work.module.css";

interface Props {
  playerId: string;
  steps: StepView[];
  handoffs: HandoffView[];
  asOf: string | null;
}

export function ActionPlan({ playerId, steps, handoffs, asOf }: Props) {
  const { mutate, error, isPending } = useWorkMutation(playerId, updateStep);
  const closed = steps.filter(({ status }) => status !== "todo").length;

  return (
    <section className={styles.section} aria-labelledby="plan-title">
      <h2 id="plan-title">
        <Hint text="Что AI советует сделать для этого игрока. Цифры показывают, сколько шагов уже закрыто.">
          План действий{steps.length > 0 && ` · ${closed} из ${steps.length}`}
        </Hint>
      </h2>
      {steps.length === 0 && <p className={styles.hint}>Действий по этому диалогу не требуется.</p>}
      <ol className={styles.list}>
        {steps.map((step) => {
          const created = handoffs.find(({ stepId }) => stepId === step.id);
          return (
            <Card as="li" key={step.id} isMuted={step.status !== "todo"}>
              <p className={styles.badges}>
                <Hint text={STEP_KIND_HINTS[step.kind]}>
                  <Badge>{STEP_KIND_TITLES[step.kind]}</Badge>
                </Hint>
              </p>
              <p>{step.text}</p>
              {created && (
                <p className={styles.hint}>
                  <Hint text={`Вы уже передали этот вопрос отделу. Следить за ним можно на вкладке «Передачи». Об отделе: ${departmentHint(created.department)}`}>
                    Передано: {DEPARTMENT_TITLES[created.department]}, {HANDOFF_STATUS_TITLES[created.status].toLowerCase()}
                  </Hint>
                </p>
              )}
              {step.kind === "handoff" && !created && step.status === "todo" && (
                <StepHandoff playerId={playerId} step={step} handoffs={handoffs} />
              )}
              {step.kind === "follow_up" && step.status === "todo" && !step.hasReminder && asOf && (
                <ReminderForm playerId={playerId} stepId={step.id} text={step.text} asOf={asOf} />
              )}
              <StatusToggle
                label={`Статус шага: ${step.text}`}
                status={step.status}
                disabled={isPending}
                onChange={(status) => mutate({ id: step.id, status })}
              />
            </Card>
          );
        })}
      </ol>
      <ErrorMessage error={error} />
    </section>
  );
}

function StepHandoff({ playerId, step, handoffs }: { playerId: string; step: StepView; handoffs: HandoffView[] }) {
  const department = step.department ?? "team_lead";
  // После повторного анализа прежняя передача остаётся, а шаг появляется снова.
  const hasActive = handoffs.some((handoff) => handoff.department === department && handoff.status !== "resolved");
  return (
    <>
      {hasActive && (
        <Notice>В этот отдел уже есть незакрытая передача. Возможно, новая не нужна.</Notice>
      )}
      <HandoffForm playerId={playerId} stepId={step.id} department={department} text={step.handoffText ?? ""} />
    </>
  );
}
