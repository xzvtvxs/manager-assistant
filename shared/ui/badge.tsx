import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./ui.module.css";

export type BadgeTone = "neutral" | "critical" | "high" | "medium" | "success";

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={cn(styles.badge, tone !== "neutral" && styles[tone])}>{children}</span>;
}
