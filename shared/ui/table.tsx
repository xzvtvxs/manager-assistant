import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./ui.module.css";

/** Таблица с числами: первый столбец — название, остальные выровнены вправо. На узком экране прокручивается. */
export function Table({ hasBorders, className, ...props }: ComponentProps<"table"> & { hasBorders?: boolean }) {
  return (
    <div className={styles.tableWrap}>
      <table className={cn(styles.table, hasBorders && styles.bordered, className)} {...props} />
    </div>
  );
}
