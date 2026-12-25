import { Button } from "./button";
import styles from "./ui.module.css";

/** Без ошибки ничего не показывает. */
export function ErrorMessage({ error, onRetry }: { error: Error | null; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <div role="alert" className={styles.error}>
      <span>{error.message}</span>
      {onRetry && <Button onClick={onRetry}>Повторить</Button>}
    </div>
  );
}
