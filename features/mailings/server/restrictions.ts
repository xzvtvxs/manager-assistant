import "server-only";
import { latestCompletedRunIds } from "@/features/analysis/server/queries";
import { restrictionReasons } from "@/features/analysis/server/safety";
import type { Player, Prisma, PrismaClient } from "@/shared/server/generated/prisma/client";
import type { ForbiddenReason } from "../types";

/** Почему игроку нельзя отправить рассылку. Учитываются профиль и ситуации из всех его диалогов. Пустой список — можно. */
export async function mailingRestrictions(
  db: PrismaClient | Prisma.TransactionClient,
  players: Player[],
): Promise<Map<string, ForbiddenReason[]>> {
  const situations = await db.situation.findMany({
    where: { analysisRunId: { in: await latestCompletedRunIds(db) } },
    select: { type: true, analysisRun: { select: { dialog: { select: { playerId: true } } } } },
  });
  const byPlayer = Map.groupBy(situations, ({ analysisRun }) => analysisRun.dialog.playerId);
  return new Map(
    players.map((player) => {
      const own = byPlayer.get(player.id) ?? [];
      const hasOptedOut = own.some(({ type }) => type === "opt_out");
      return [player.id, [...restrictionReasons(player, own), ...(hasOptedOut ? ["opt_out" as const] : [])]];
    }),
  );
}
