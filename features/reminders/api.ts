import { queryOptions } from "@tanstack/react-query";
import { api } from "@/shared/api/client";
import type { NewReminder, ReminderUpdate } from "./schemas";
import type { RemindersResponse } from "./types";

export const remindersQuery = (manager: string) =>
  queryOptions({
    queryKey: ["reminders", manager],
    queryFn: async ({ signal }) =>
      (await api.get<RemindersResponse>("/reminders", { params: { manager }, signal })).data,
    staleTime: 0,
  });

export const createReminder = (input: NewReminder) => api.post("/reminders", input);

export const updateReminder = ({ id, ...update }: { id: number } & ReminderUpdate) =>
  api.patch(`/reminders/${id}`, update);
