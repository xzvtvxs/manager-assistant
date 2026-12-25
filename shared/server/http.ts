import "server-only";
import type { z } from "zod";
import type { ApiErrorBody } from "@/shared/api/types";
import { AppError } from "./errors";

/** Превращает исключение в ответ API. Подробности неожиданных ошибок остаются в логе сервера. */
export function errorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    const body: ApiErrorBody = {
      error: { code: error.code, message: error.message, details: error.details },
    };
    return Response.json(body, { status: error.status });
  }

  console.error(error);
  const body: ApiErrorBody = {
    error: { code: "internal", message: "Внутренняя ошибка сервера. Подробности в логе приложения." },
  };
  return Response.json(body, { status: 500 });
}

const invalidRequest = () => new AppError("invalid_request", "Некорректный запрос. Обновите страницу и повторите.");

/** Тело запроса, проверенное по схеме. */
export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  const parsed = schema.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) throw invalidRequest();
  return parsed.data;
}

/** Числовой ID из пути. */
export function readId(value: string): number {
  if (!/^[1-9]\d{0,14}$/.test(value)) throw invalidRequest();
  return Number(value);
}
