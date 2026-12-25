/** `2026-11-13` → `13.11.2026`. */
export const formatDate = (value: string) => value.slice(0, 10).split("-").reverse().join(".");

/** ISO UTC → местное время. Для событий в самом приложении, а не для времени из файла. */
export const formatTimestamp = (iso: string) =>
  new Date(iso).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Дата YYYY-MM-DD, сдвинутая на число дней. */
export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date.slice(0, 10)) + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** Время показывается как в файле, без пересчёта часового пояса. */
export const formatDateTime = (value: string) => `${formatDate(value)}, ${value.slice(11, 16)}`;
