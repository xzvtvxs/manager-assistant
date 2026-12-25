/** `2026-11-13` → `13.11.2026`. */
export const formatDate = (value: string) => value.slice(0, 10).split("-").reverse().join(".");

/** Время показывается как в файле, без пересчёта часового пояса. */
export const formatDateTime = (value: string) => `${formatDate(value)}, ${value.slice(11, 16)}`;
