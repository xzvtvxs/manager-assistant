import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./ui.module.css";

interface Props extends ComponentProps<"div"> {
  tone?: "neutral" | "medium" | "critical";
}

/** Заметный блок с предупреждением или пояснением. */
export function Notice({ tone = "medium", className, ...props }: Props) {
  return <div className={cn(styles.notice, tone !== "neutral" && styles[tone], className)} {...props} />;
}
