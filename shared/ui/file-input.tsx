import { useId, useState } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./fields.module.css";

interface Props {
  name: string;
  label: string;
  hint?: string;
  accept: string;
  required?: boolean;
  disabled?: boolean;
}

/** Выбор файла. Прозрачное поле лежит поверх рамки, поэтому нажатие и перетаскивание обрабатывает браузер. */
export function FileInput({ label, hint, ...props }: Props) {
  const id = useId();
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const stopDragging = () => setIsDragging(false);
  return (
    <div className={styles.labelled} data-hint={hint}>
      <label htmlFor={id}>{label}</label>
      <div className={cn(styles.file, isDragging && styles.dragging)}>
        <span className={fileName ? undefined : styles.muted}>
          {fileName ?? "Перетащите файл сюда или нажмите, чтобы выбрать"}
        </span>
        <input
          {...props}
          id={id}
          type="file"
          onChange={(event) => setFileName(event.target.files?.[0]?.name ?? null)}
          onDragEnter={() => setIsDragging(true)}
          onDragLeave={stopDragging}
          onDrop={stopDragging}
        />
      </div>
    </div>
  );
}
