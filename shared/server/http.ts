import "server-only";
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
