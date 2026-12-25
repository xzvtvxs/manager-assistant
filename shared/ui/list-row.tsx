import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./ui.module.css";

interface Props extends ComponentProps<"button"> {
  /** Строка открыта сейчас. */
  isCurrent?: boolean;
  /** Без рамки, во всю ширину панели. */
  isFlat?: boolean;
}

/** Строка списка, которая целиком открывает запись. */
export function ListRow({ isCurrent, isFlat, className, ...props }: Props) {
  return (
    <button
      type="button"
      className={cn(styles.listRow, isFlat && styles.flatRow, className)}
      aria-current={isCurrent || undefined}
      {...props}
    />
  );
}
