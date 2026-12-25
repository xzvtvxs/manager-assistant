import { Button } from "./button";
import { Notice } from "./notice";

interface Props {
  error: Error | null;
  /** Подробности по пунктам. */
  details?: string[];
  onRetry?: () => void;
}

/** Без ошибки ничего не показывает. */
export function ErrorMessage({ error, details = [], onRetry }: Props) {
  if (!error) return null;
  return (
    <Notice tone="critical" role="alert">
      <span>{error.message}</span>
      {details.length > 0 && (
        <ul>
          {details.map((detail, index) => (
            <li key={index}>{detail}</li>
          ))}
        </ul>
      )}
      {onRetry && <Button onClick={onRetry}>Повторить</Button>}
    </Notice>
  );
}
