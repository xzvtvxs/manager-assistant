import { useId, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./fields.module.css";

interface Props extends ComponentProps<"textarea"> {
  /** Видимая подпись. Без неё передайте aria-label. */
  label?: ReactNode;
  /** Пояснение к подписи. */
  labelHint?: string;
}

/** Многострочное поле: растёт вместе с текстом. */
export function Textarea({ label, labelHint, className, rows = 2, ...props }: Props) {
  const id = useId();
  const field = (
    <textarea
      id={id}
      className={cn(styles.control, styles.textarea, className)}
      // Высоту задаёт содержимое, поэтому rows работает как минимум.
      style={{ "--rows": rows } as CSSProperties}
      rows={rows}
      {...props}
    />
  );
  if (!label) return field;
  return (
    <div className={styles.labelled}>
      <label htmlFor={props.id ?? id} data-hint={labelHint}>
        {label}
      </label>
      {field}
    </div>
  );
}
