import styles from "@/features/work/components/work.module.css";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Loader } from "@/shared/ui/loader";
import type { TranslationState } from "../hooks";

/** Перевод ответа под полем. Виден сразу: менеджер должен понимать, что отправляет. */
export function ReplyTranslation({ translation }: { translation: TranslationState | null }) {
  if (!translation) return null;
  const { text, error, retry } = translation;
  return (
    <div className={styles.translation}>
      <p className={styles.hint}>
        <Hint text="Так ваш ответ звучит по-русски. Игроку нужно отправить текст из поля выше. Если вы его измените, перевод обновится сам.">
          Перевод для вас
        </Hint>
      </p>
      {text !== null && <p className={styles.text}>{text}</p>}
      {text === null && !error && <Loader>Переводим…</Loader>}
      {text === null && <ErrorMessage error={error} onRetry={retry} />}
    </div>
  );
}
