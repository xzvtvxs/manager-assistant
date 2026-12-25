import { queryOptions } from "@tanstack/react-query";
import { api } from "@/shared/api/client";
import type { RefineRequest, RefreshResult, RegenerateRequest } from "./schemas";

/** Есть ли что переводить на русский. Заметки в [скобках] всегда на русском, поэтому не считаются. */
export const needsTranslation = (text: string) => {
  const content = text.replace(/\[[^\]]*\]/g, "");
  return /\p{L}/u.test(content) && !/[а-яё]/i.test(content);
};

/** Переводы в том же порядке, что и тексты. Сервер хранит готовые, поэтому повтор ничего не стоит. */
export const translationQuery = (texts: string[]) =>
  queryOptions({
    queryKey: ["translation", texts],
    queryFn: async ({ signal }) =>
      (await api.post<{ translations: string[] }>("/translations", { texts }, { signal })).data.translations,
    staleTime: Infinity,
    retry: false,
  });

/** Новые варианты к последнему анализу диалога. Возвращает их ID. */
export const addReplies = async (dialogId: string) =>
  (await api.post<{ ids: number[] }>(`/analysis/${encodeURIComponent(dialogId)}/replies`)).data.ids;

/** Заменяет неотправленные варианты новыми. Устаревший разбор сервер сначала обновит сам. */
export const refreshReplies = async (dialogId: string) =>
  (await api.put<RefreshResult>(`/analysis/${encodeURIComponent(dialogId)}/replies`)).data.result;

export const regenerateReply = async ({ id, ...input }: { id: number } & RegenerateRequest) =>
  (await api.post<{ text: string }>(`/replies/${id}/regenerate`, input)).data.text;

export const refineReply = async ({ id, ...input }: { id: number } & RefineRequest) =>
  (await api.post<{ text: string }>(`/replies/${id}/refine`, input)).data.text;
