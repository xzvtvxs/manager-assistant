import { queryOptions } from "@tanstack/react-query";
import type { PriorityLevel } from "@/features/signals/criteria";
import { api } from "@/shared/api/client";
import type { QueueResponse } from "./types";

const POLL_MS = 2_000;

export const queueQuery = (filters: { manager?: string; level?: PriorityLevel } = {}) =>
  queryOptions({
    queryKey: ["queue", filters],
    queryFn: async ({ signal }) => (await api.get<QueueResponse>("/queue", { params: filters, signal })).data,
    staleTime: 0,
    refetchInterval: ({ state: { data } }) =>
      data?.items.some(({ dialogs }) => dialogs.some(({ analysisState }) => analysisState === "running"))
        ? POLL_MS
        : false,
  });
