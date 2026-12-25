import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./ui.module.css";

/** Идёт загрузка: значок и пояснение, что именно загружается. */
export function Loader({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span role="status" className={cn(styles.loader, className)}>
      <span className={styles.spinner} aria-hidden />
      <span>{children}</span>
    </span>
  );
}
