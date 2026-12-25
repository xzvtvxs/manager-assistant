import { queryOptions } from "@tanstack/react-query";
import { api } from "@/shared/api/client";
import type { PlayerDetails } from "./types";

const POLL_MS = 2_000;

export const playerQuery = (playerId: string) =>
  queryOptions({
    queryKey: ["player", playerId],
    queryFn: async ({ signal }) =>
      (await api.get<PlayerDetails>(`/players/${encodeURIComponent(playerId)}`, { signal })).data,
    staleTime: 0,
    refetchInterval: ({ state: { data } }) =>
      data?.dialogs.some(({ analysisState }) => analysisState === "running") ? POLL_MS : false,
  });
