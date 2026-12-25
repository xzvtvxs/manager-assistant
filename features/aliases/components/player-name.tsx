import { playerName, useAliases } from "../api";

/** Имя игрока в интерфейсе. Используйте его везде, где раньше показывали бы ID. */
export function PlayerName({ playerId }: { playerId: string }) {
  return <span style={{ overflowWrap: "anywhere" }}>{playerName(useAliases(), playerId)}</span>;
}
