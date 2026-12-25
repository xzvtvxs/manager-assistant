import type { MessageAuthor } from "@/shared/server/generated/prisma/enums";
import type { DayStats } from "./types";

/** Сколько последних дней переписки видно на графике. */
export const CHART_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

interface TimedMessage {
  author: MessageAuthor;
  sentAt: Date;
}

/**
 * Время ответа менеджера в минутах: от первого сообщения игрока без ответа до следующего сообщения менеджера.
 * Сообщения одного чата идут по времени. Чат без ответа в расчёт не попадает.
 */
export function responseMinutes(messages: TimedMessage[]): number[] {
  const result: number[] = [];
  let waitingSince: Date | null = null;
  for (const { author, sentAt } of messages) {
    if (author === "player") {
      waitingSince ??= sentAt;
    } else if (waitingSince) {
      result.push((sentAt.getTime() - waitingSince.getTime()) / MINUTE_MS);
      waitingSince = null;
    }
  }
  return result;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** День берётся из строки файла, как и во всём интерфейсе, без пересчёта часового пояса. */
export function messagesByDay(messages: { author: MessageAuthor; sentAtRaw: string }[]): DayStats[] {
  if (messages.length === 0) return [];
  const counts = new Map<string, DayStats>();
  for (const { author, sentAtRaw } of messages) {
    const date = sentAtRaw.slice(0, 10);
    const day = counts.get(date) ?? { date, player: 0, manager: 0 };
    day[author] += 1;
    counts.set(date, day);
  }
  const dates = [...counts.keys()].sort();
  const last = Date.parse(dates[dates.length - 1]);
  const first = Math.max(Date.parse(dates[0]), last - (CHART_DAYS - 1) * DAY_MS);
  const days: DayStats[] = [];
  for (let time = first; time <= last; time += DAY_MS) {
    const date = new Date(time).toISOString().slice(0, 10);
    days.push(counts.get(date) ?? { date, player: 0, manager: 0 });
  }
  return days;
}
