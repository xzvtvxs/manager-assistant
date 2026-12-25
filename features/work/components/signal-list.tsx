import type { SignalView } from "@/features/dialogs/types";
import { LevelBadge } from "@/features/signals/components/level-badge";
import { SIGNALS } from "@/features/signals/criteria";
import { cn } from "@/shared/lib/cn";
import { ErrorMessage } from "@/shared/ui/error-message";
import { checkSignal } from "../api";
import { useWorkMutation } from "../hooks/use-work-mutation";
import { StatusToggle } from "./status-toggle";
import styles from "./work.module.css";

export function SignalList({ playerId, signals }: { playerId: string; signals: SignalView[] }) {
  const { mutate, error, isPending } = useWorkMutation(playerId, checkSignal);
  if (signals.length === 0) return null;

  return (
    <section className={styles.section} aria-labelledby="signals-title">
      <h2 id="signals-title">Сигналы профиля</h2>
      <p className={styles.hint}>Сигнал — повод проверить, а не вывод об игроке.</p>
      <ul className={styles.list}>
        {signals.map(({ rule, level, facts, fingerprint, status }) => (
          <li key={rule} className={cn(styles.item, status !== "todo" && styles.closed)}>
            <span className={styles.row}>
              <strong>{SIGNALS[rule].title}</strong>
              <LevelBadge level={level} />
            </span>
            <p>{facts}</p>
            <p>{SIGNALS[rule].check}.</p>
            <StatusToggle
              label={`Проверка сигнала: ${SIGNALS[rule].title}`}
              status={status}
              disabled={isPending}
              onChange={(next) => mutate({ playerId, rule, fingerprint, status: next })}
            />
          </li>
        ))}
      </ul>
      <ErrorMessage error={error} />
    </section>
  );
}
