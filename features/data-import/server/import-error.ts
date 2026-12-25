import "server-only";
import { AppError } from "@/shared/server/errors";

const MAX_DETAILS = 20;

/** Файлы не прошли проверку. В базу при этом ничего не записано. */
export class ImportError extends AppError {
  constructor(issues: string[]) {
    const hidden = issues.length - MAX_DETAILS;
    const details = hidden > 0 ? [...issues.slice(0, MAX_DETAILS), `…и ещё ошибок: ${hidden}`] : issues;
    super("import_invalid", "Файлы не загружены: в них есть ошибки. Данные не изменены.", 422, details);
    this.name = "ImportError";
  }
}

/** Результат разбора одного файла: ошибки обоих файлов показываются вместе. */
export type ParseResult<T> = { data: T; issues?: undefined } | { data?: undefined; issues: string[] };

/** Возвращает null, если файл не в UTF-8. BOM удаляется. */
export function decodeUtf8(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}
