import type { Aliases } from "@/features/aliases/types";
import type { QueueItem, QueueResponse } from "./types";

/** Сколько игроков вне очереди показать: дальше проще уточнить запрос. */
const MAX_OTHERS = 20;

/** Поиск по части ID или псевдонима среди всех игроков. null — запрос пуст. */
export function searchPlayers(
  { items, players }: Pick<QueueResponse, "items" | "players">,
  search: string,
  aliases: Aliases = {},
): { inQueue: QueueItem[]; others: QueueResponse["players"] } | null {
  const query = search.trim().toLowerCase();
  if (!query) return null;
  const matches = ({ playerId }: { playerId: string }) =>
    [playerId, aliases[playerId]].some((name) => name?.toLowerCase().includes(query));
  const inQueue = items.filter(matches);
  const queued = new Set(inQueue.map(({ playerId }) => playerId));
  return {
    inQueue,
    others: players.filter((player) => matches(player) && !queued.has(player.playerId)).slice(0, MAX_OTHERS),
  };
}
