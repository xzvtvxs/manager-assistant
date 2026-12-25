import { queryOptions } from "@tanstack/react-query";
import { api } from "@/shared/api/client";
import type { HistoryResponse } from "./types";

export const historyQuery = (playerId: string) =>
  queryOptions({
    queryKey: ["history", playerId],
    queryFn: async ({ signal }) =>
      (await api.get<HistoryResponse>(`/players/${encodeURIComponent(playerId)}/history`, { signal })).data,
    staleTime: 0,
  });
