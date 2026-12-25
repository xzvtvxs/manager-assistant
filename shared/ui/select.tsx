import type { ComponentProps } from "react";
import styles from "./ui.module.css";

export function Select({ label, children, ...props }: ComponentProps<"select"> & { label: string }) {
  return (
    <label className={styles.label}>
      {label}
      <select className={styles.select} {...props}>
        {children}
      </select>
    </label>
  );
}
