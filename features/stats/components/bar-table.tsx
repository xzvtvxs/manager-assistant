import { cn } from "@/shared/lib/cn";
import { Hint } from "@/shared/ui/hint";
import { Table } from "@/shared/ui/table";
import styles from "./stats.module.css";

export interface BarRow {
  key: string;
  title: string;
  /** Пояснение к названию строки. */
  hint?: string;
  /** Основная часть полосы. */
  value: number;
  /** Вся полоса вместе с приглушённым остатком. По умолчанию равна value. */
  total?: number;
}

interface Props {
  /** Заголовки: название строки, value и, если нужен, total. */
  columns: [string, string, string?];
  rows: BarRow[];
}

/** Полосы внутри таблицы: все значения видны числами и доступны программе чтения с экрана. */
export function BarTable({ columns: [titleColumn, valueColumn, totalColumn], rows }: Props) {
  const max = Math.max(1, ...rows.map(({ value, total = value }) => total));
  const width = (value: number) => ({ width: `${(value / max) * 100}%` });

  return (
    <Table>
      <thead>
        <tr>
          <th scope="col">{titleColumn}</th>
          <td className={styles.barCell} />
          <th scope="col">{valueColumn}</th>
          {totalColumn && <th scope="col">{totalColumn}</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, title, hint, value, total = value }) => (
          <tr key={key}>
            <th scope="row">{hint ? <Hint text={hint}>{title}</Hint> : title}</th>
            <td className={styles.barCell} aria-hidden>
              <div className={styles.track}>
                {value > 0 && <span className={styles.bar} style={width(value)} />}
                {total > value && <span className={cn(styles.bar, styles.barMuted)} style={width(total - value)} />}
              </div>
            </td>
            <td>{value}</td>
            {totalColumn && <td>{total}</td>}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
