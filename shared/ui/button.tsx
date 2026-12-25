import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./ui.module.css";

export interface ButtonProps extends ComponentProps<"button"> {
  /** link — кнопка внутри текста, soft — мелкая метка-действие. */
  variant?: "default" | "primary" | "danger" | "soft" | "link";
  size?: "medium" | "small";
  /** Действие выполняется: нажать ещё раз нельзя. */
  isLoading?: boolean;
}

export function Button(props: ButtonProps) {
  const { variant = "default", size = "medium", isLoading = false, disabled, className, children, ...rest } = props;
  return (
    <button
      type="button"
      className={cn(
        variant === "link" ? styles.linkButton : styles.button,
        variant !== "default" && variant !== "link" && styles[variant],
        size === "small" && styles.small,
        className,
      )}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...rest}
    >
      {isLoading && <span className={styles.spinner} aria-hidden />}
      {children}
    </button>
  );
}
