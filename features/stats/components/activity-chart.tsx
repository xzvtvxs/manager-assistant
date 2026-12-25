import type { CSSProperties } from "react";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format-date";
import { Accordion } from "@/shared/ui/accordion";
import { Table } from "@/shared/ui/table";
import type { DayStats } from "../types";
import styles from "./stats.module.css";

const TICKS = 4;

/** Круглый шаг сетки: 1, 2 или 5, умноженные на степень десяти. */
function gridStep(max: number): number {
  const raw = Math.max(1, max / TICKS);
  const power = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 5].find((factor) => factor * power >= raw) ?? 10) * power;
}

export function ActivityChart({ days }: { days: DayStats[] }) {
  const max = Math.max(1, ...days.flatMap(({ player, manager }) => [player, manager]));
  const step = gridStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, index) => index * step);
  const height = (value: number) => ({ height: `${(value / top) * 100}%` });

  return (
    <>
      <ul className={styles.legend}>
        <li>
          <span className={styles.swatch} /> Игроки
        </li>
        <li>
          <span className={cn(styles.swatch, styles.manager)} /> Менеджеры
        </li>
      </ul>
      <div className={styles.chart}>
        <div className={styles.grid} aria-hidden>
          {ticks.map((tick) => (
            <span key={tick} className={styles.tick} style={{ bottom: `${(tick / top) * 100}%` }}>
              {tick}
            </span>
          ))}
        </div>
        <ul className={styles.days} style={{ "--days": days.length } as CSSProperties}>
          {days.map(({ date, player, manager }) => {
            const text = `${formatDate(date)}: игроки — ${player}, менеджеры — ${manager}`;
            return (
              <li key={date}>
                <div className={styles.day} role="img" aria-label={text} data-hint={text} tabIndex={0}>
                  <span className={styles.column} style={height(player)} />
                  <span className={cn(styles.column, styles.manager)} style={height(manager)} />
                </div>
                <span className={styles.dayLabel} aria-hidden>
                  {formatDate(date).slice(0, 5)}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <Accordion className={styles.muted} title="Показать таблицей">
        <Table>
          <thead>
            <tr>
              <th scope="col">День</th>
              <th scope="col">Игроки</th>
              <th scope="col">Менеджеры</th>
            </tr>
          </thead>
          <tbody>
            {days.map(({ date, player, manager }) => (
              <tr key={date}>
                <th scope="row">{formatDate(date)}</th>
                <td>{player}</td>
                <td>{manager}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Accordion>
    </>
  );
}
