import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./ui.module.css";

interface Props extends Omit<ComponentProps<"details">, "title" | "open"> {
  title: ReactNode;
  hint?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** Блок, который раскрывается по нажатию на заголовок. */
export function Accordion({ title, hint, defaultOpen, className, children, ...rest }: Props) {
  return (
    <details className={cn(styles.accordion, className)} open={defaultOpen} {...rest}>
      <summary data-hint={hint}>{title}</summary>
      <div className={styles.accordionContent}>{children}</div>
    </details>
  );
}
