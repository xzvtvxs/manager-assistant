import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./ui.module.css";

export type BadgeTone = "neutral" | "critical" | "high" | "medium" | "success";

interface BadgeProps {
  tone?: BadgeTone;
  /** Пояснение при наведении. Чтобы открыть его с клавиатуры, оберните метку в Hint. */
  hint?: string;
  children: ReactNode;
}

export function Badge({ tone = "neutral", hint, children }: BadgeProps) {
  return <span className={cn(styles.badge, tone !== "neutral" && styles[tone])} data-hint={hint}>{children}</span>;
}
