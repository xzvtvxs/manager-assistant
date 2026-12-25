import "server-only";

export interface AppMoment {
  /** Строка времени в том же виде, что и в файле. */
  raw: string;
  /** Значение для сортировки: время без пояса читается как UTC, как и при импорте. */
  date: Date;
}

const toMoment = (date: Date): AppMoment => ({ raw: date.toISOString().slice(0, 19), date });

/**
 * «Сейчас» для приложения: дата «сегодня» из загруженных данных и время на часах.
 * Системная дата не подходит: по ней образец данных весь оказался бы в прошлом.
 */
export function appNow(asOf: string, clock = new Date()): AppMoment {
  const time = [clock.getHours(), clock.getMinutes(), clock.getSeconds()]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return toMoment(new Date(`${asOf.slice(0, 10)}T${time}Z`));
}

/** Новое сообщение не может оказаться раньше уже существующих. */
export const momentAfter = (now: AppMoment, last: Date | undefined): AppMoment =>
  last && last >= now.date ? toMoment(new Date(last.getTime() + 1000)) : now;
