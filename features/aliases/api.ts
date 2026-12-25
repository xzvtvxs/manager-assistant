import { queryOptions, useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api/client";
import type { Aliases } from "./types";

export const aliasesQuery = queryOptions({
  queryKey: ["aliases"],
  queryFn: async ({ signal }) => (await api.get<Aliases>("/aliases", { signal })).data,
});

export const updateAlias = ({ playerId, alias }: { playerId: string; alias: string | null }) =>
  api.put(`/players/${encodeURIComponent(playerId)}/alias`, { alias });

const NO_ALIASES: Aliases = {};

/** Пока псевдонимы не загружены, игроки показываются по ID. */
export const useAliases = (): Aliases => useQuery(aliasesQuery).data ?? NO_ALIASES;

/** «Псевдоним (ID)» или просто ID. */
export const playerName = (aliases: Aliases, playerId: string) =>
  Object.hasOwn(aliases, playerId) ? `${aliases[playerId]} (${playerId})` : playerId;
