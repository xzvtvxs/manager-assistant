import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./fields.module.css";

interface Props extends ComponentProps<"input"> {
  /** Задано — в непустом поле появляется кнопка очистки. */
  onClear?: () => void;
}

/** Однострочное поле. Для даты, файла и галочки есть DateInput, FileInput и Checkbox. */
export function Input({ onClear, className, ...props }: Props) {
  return (
    <span className={cn(styles.inputWrap, className)}>
      <input className={cn(styles.control, onClear && styles.clearable)} {...props} />
      {onClear && props.value && !props.disabled && (
        <button type="button" className={styles.clear} aria-label="Очистить" onClick={onClear}>
          ×
        </button>
      )}
    </span>
  );
}
