/** Ошибка, текст которой можно показать пользователю. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
    /** Список отдельных причин, например ошибок в файле. */
    readonly details?: string[],
  ) {
    super(message);
    this.name = "AppError";
  }
}
