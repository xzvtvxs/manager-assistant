import type { Player } from "@/shared/server/generated/prisma/client";

type DepositStats = Pick<
  Player,
  "deposits30dUsd" | "deposits30dCount" | "depositsPrev30dUsd" | "depositsPrev30dCount"
>;

/** От 10 депозитов, их число выросло от 2 раз, а средняя сумма снизилась. Включает запрет на бонусы. */
export function hasFrequentSmallDeposits(player: DepositStats): boolean {
  const { deposits30dUsd: sum, deposits30dCount: count, depositsPrev30dUsd: prevSum, depositsPrev30dCount: prevCount } = player;
  if (sum === null || count === null || prevSum === null || !prevCount) return false;
  return count >= 10 && count >= prevCount * 2 && sum / count < prevSum / prevCount;
}
