import type { ReactNode } from "react";
import { Card } from "@/shared/ui/card";
import { Hint } from "@/shared/ui/hint";
import styles from "./stats.module.css";

interface Props {
  title: string;
  /** Как посчитан показатель. */
  hint: string;
  value: string | number;
  children?: ReactNode;
}

export function StatTile({ title, hint, value, children }: Props) {
  return (
    <Card size="large" className={styles.tile}>
      <dt className={styles.muted}>
        <Hint text={hint}>{title}</Hint>
      </dt>
      <dd>
        <span className={styles.value}>{value}</span>
        {children && <span className={styles.muted}>{children}</span>}
      </dd>
    </Card>
  );
}
