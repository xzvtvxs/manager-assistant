import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./ui.module.css";

interface Props {
  title: ReactNode;
  hint?: string;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}

/** Блок, который раскрывается по нажатию на заголовок. */
export function Accordion({ title, hint, defaultOpen, className, children }: Props) {
  return (
    <details className={cn(styles.accordion, className)} open={defaultOpen}>
      <summary data-hint={hint}>{title}</summary>
      <div className={styles.accordionContent}>{children}</div>
    </details>
  );
}
