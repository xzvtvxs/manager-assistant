import type { SignalView } from "@/features/dialogs/types";
import { LevelBadge } from "@/features/signals/components/level-badge";
import { SIGNALS } from "@/features/signals/criteria";
import { LEVEL_HINTS, SIGNAL_HINTS } from "@/features/signals/hints";
import { Card } from "@/shared/ui/card";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { checkSignal } from "../api";
import { useWorkMutation } from "../hooks/use-work-mutation";
import { StatusToggle } from "./status-toggle";
import styles from "./work.module.css";

export function SignalList({ playerId, signals }: { playerId: string; signals: SignalView[] }) {
  const { mutate, error, isPending } = useWorkMutation(playerId, checkSignal);
  if (signals.length === 0) return null;

  return (
    <section className={styles.section} aria-labelledby="signals-title">
      <h2 id="signals-title">
        <Hint text="На что обратить внимание в профиле: например, завис вывод, упали депозиты или скоро день рождения.">
          Сигналы профиля
        </Hint>
      </h2>
      <p className={styles.hint}>Сигнал — повод проверить, а не вывод об игроке.</p>
      <ul className={styles.list}>
        {signals.map(({ rule, level, facts, fingerprint, status }) => (
          <Card as="li" key={rule} isMuted={status !== "todo"}>
            <span className={styles.row}>
              <strong>
                <Hint text={SIGNAL_HINTS[rule]}>{SIGNALS[rule].title}</Hint>
              </strong>
              <Hint text={LEVEL_HINTS[level]}>
                <LevelBadge level={level} />
              </Hint>
            </span>
            <p>{facts}</p>
            <p>{SIGNALS[rule].check}.</p>
            <StatusToggle
              label={`Проверка сигнала: ${SIGNALS[rule].title}`}
              status={status}
              disabled={isPending}
              onChange={(next) => mutate({ playerId, rule, fingerprint, status: next })}
            />
          </Card>
        ))}
      </ul>
      <ErrorMessage error={error} />
    </section>
  );
}
