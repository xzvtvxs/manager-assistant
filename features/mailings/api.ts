import { queryOptions } from "@tanstack/react-query";
import { api } from "@/shared/api/client";
import type { MailingInput, SentUpdate } from "./schemas";
import type { AudienceResponse, MailingsResponse } from "./types";

export const audienceQuery = queryOptions({
  queryKey: ["mailings", "audience"],
  queryFn: async ({ signal }) => (await api.get<AudienceResponse>("/mailings/audience", { signal })).data,
  staleTime: 0,
});

export const mailingsQuery = queryOptions({
  queryKey: ["mailings", "list"],
  queryFn: async ({ signal }) => (await api.get<MailingsResponse>("/mailings", { signal })).data,
  staleTime: 0,
});

/** Без id создаёт новую рассылку, с id сохраняет черновик. */
export const saveMailing = async ({ id, input }: { id: number | null; input: MailingInput }) =>
  (await (id === null ? api.post<{ id: number }>("/mailings", input) : api.put<{ id: number }>(`/mailings/${id}`, input)))
    .data;

export const deleteDraft = (id: number) => api.delete(`/mailings/${id}`);

export const markSent = ({ id, ...update }: SentUpdate & { id: number }) => api.patch(`/mailings/${id}`, update);
