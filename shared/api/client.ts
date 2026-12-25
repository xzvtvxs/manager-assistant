import axios from "axios";
import { browserAdapter } from "./browser-adapter";
import { BROWSER_STORAGE } from "./browser-storage-flag";
import type { ApiErrorBody } from "./types";

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status?: number,
    readonly details: string[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function hasErrorBody(data: unknown): data is ApiErrorBody {
  const error = (data as Partial<ApiErrorBody> | null | undefined)?.error;
  return typeof error?.code === "string" && typeof error.message === "string";
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return new ApiError("network", "Нет связи с сервером. Проверьте, что приложение запущено.");
    }
    const { data, status } = error.response;
    if (hasErrorBody(data)) {
      return new ApiError(data.error.code, data.error.message, status, data.error.details);
    }
    return new ApiError("unexpected", `Сервер вернул ошибку ${status}.`, status);
  }
  return new ApiError("unexpected", "Непредвиденная ошибка.");
}

export const api = axios.create({ baseURL: "/api", ...(BROWSER_STORAGE && { adapter: browserAdapter }) });

api.interceptors.response.use(undefined, (error: unknown) => {
  // Отменённый запрос TanStack Query обрабатывает сам.
  if (axios.isCancel(error)) return Promise.reject(error);
  return Promise.reject(toApiError(error));
});
