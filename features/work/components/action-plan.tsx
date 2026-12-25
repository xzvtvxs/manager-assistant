import { DEPARTMENT_TITLES } from "@/features/analysis/criteria";
import type { HandoffView, StepView } from "@/features/dialogs/types";
import { cn } from "@/shared/lib/cn";
import { Badge } from "@/shared/ui/badge";
import { ErrorMessage } from "@/shared/ui/error-message";
import { updateStep } from "../api";
import { useWorkMutation } from "../hooks/use-work-mutation";
import { HANDOFF_STATUS_TITLES, STEP_KIND_TITLES } from "../labels";
import { HandoffForm } from "./handoff-form";
import { StatusToggle } from "./status-toggle";
import styles from "./work.module.css";

interface Props {
  playerId: string;
  steps: StepView[];
  handoffs: HandoffView[];
}

export function ActionPlan({ playerId, steps, handoffs }: Props) {
  const { mutate, error, isPending } = useWorkMutation(playerId, updateStep);
  const closed = steps.filter(({ status }) => status !== "todo").length;

  return (
    <section className={styles.section} aria-labelledby="plan-title">
      <h2 id="plan-title">План действий{steps.length > 0 && ` · ${closed} из ${steps.length}`}</h2>
      {steps.length === 0 && <p className={styles.hint}>Действий по этому диалогу не требуется.</p>}
      <ol className={styles.list}>
        {steps.map((step) => {
          const created = handoffs.find(({ stepId }) => stepId === step.id);
          return (
            <li key={step.id} className={cn(styles.item, step.status !== "todo" && styles.closed)}>
              <p className={styles.badges}>
                <Badge>{STEP_KIND_TITLES[step.kind]}</Badge>
              </p>
              <p>{step.text}</p>
              {created && (
                <p className={styles.hint}>
                  Передано: {DEPARTMENT_TITLES[created.department]}, {HANDOFF_STATUS_TITLES[created.status].toLowerCase()}
                </p>
              )}
              {step.kind === "handoff" && !created && step.status === "todo" && (
                <StepHandoff playerId={playerId} step={step} handoffs={handoffs} />
              )}
              <StatusToggle
                label={`Статус шага: ${step.text}`}
                status={step.status}
                disabled={isPending}
                onChange={(status) => mutate({ id: step.id, status })}
              />
            </li>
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
        <p className={styles.warning}>В этот отдел уже есть незакрытая передача. Возможно, новая не нужна.</p>
      )}
      <HandoffForm playerId={playerId} stepId={step.id} department={department} text={step.handoffText ?? ""} />
    </>
  );
}
