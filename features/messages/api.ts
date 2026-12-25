import { api } from "@/shared/api/client";
import type { NewMessage } from "./schemas";

export const addMessage = async (input: NewMessage) =>
  (await api.post<{ id: string; dialogId: string }>("/messages", input)).data;

export const deleteMessage = (id: string) => api.delete(`/messages/${encodeURIComponent(id)}`);
