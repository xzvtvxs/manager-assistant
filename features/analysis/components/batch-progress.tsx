import { Button } from "@/shared/ui/button";
import { ProgressBar } from "@/shared/ui/progress-bar";
import type { AnalysisProgress, AnalysisState } from "../types";
import styles from "./analyze-button.module.css";

interface Props {
  progress: AnalysisProgress;
  retryingId: string | null;
  onRetry: (dialogId: string) => void;
}

export function BatchProgress({ progress: { batchRunning, dialogs }, retryingId, onRetry }: Props) {
  const count = (state: AnalysisState) => dialogs.filter((dialog) => dialog.state === state).length;
  const failed = dialogs.filter(({ state }) => state === "error");
  const stale = count("stale");

  return (
    <>
      <p role="status">
        Готово: {count("completed")} из {dialogs.length}
        {stale > 0 && `, устарело: ${stale}`}
        {failed.length > 0 && `, с ошибкой: ${failed.length}`}
      </p>
      <ProgressBar label="Готовые анализы" value={count("completed")} max={dialogs.length} />
      {failed.length > 0 && (
        <ul className={styles.errors}>
          {failed.map(({ dialogId, errorMessage }) => (
            <li key={dialogId}>
              <span>
                {dialogId}: {errorMessage}
              </span>
              <Button
                isLoading={retryingId === dialogId}
                disabled={batchRunning || retryingId !== null}
                onClick={() => onRetry(dialogId)}
              >
                Повторить
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
