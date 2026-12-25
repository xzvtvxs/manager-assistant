import { addDays } from "./format-date";

/** Все даты — строки YYYY-MM-DD, месяц — YYYY-MM. */
const WEEKS = 6;

/** Дни месяца целыми неделями с понедельника, вместе с днями соседних месяцев. */
export function monthDays(month: string): string[] {
  const first = `${month}-01`;
  const weekday = (new Date(first).getUTCDay() + 6) % 7;
  return Array.from({ length: WEEKS * 7 }, (_, index) => addDays(first, index - weekday));
}

/** Сдвиг на число месяцев. 31 января + 1 месяц = последний день февраля. */
export function addMonths(date: string, count: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month + count, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + count, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/** Сегодня по часам пользователя. */
export function localToday(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString().slice(0, 10);
}
