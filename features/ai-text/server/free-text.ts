import "server-only";
import { latestCompletedRunIds } from "@/features/analysis/server/queries";
import { restrictionReasons } from "@/features/analysis/server/safety";
import type { Player, Prisma, PrismaClient } from "@/shared/server/generated/prisma/client";

/** При ограничении и отписке игроку положены только готовые шаблоны. Учитываются ситуации из всех его диалогов. */
export async function isFreeTextForbidden(db: PrismaClient | Prisma.TransactionClient, player: Player): Promise<boolean> {
  const situations = await db.situation.findMany({
    where: { analysisRunId: { in: await latestCompletedRunIds(db) }, analysisRun: { dialog: { playerId: player.id } } },
    select: { type: true },
  });
  return restrictionReasons(player, situations).length > 0 || situations.some(({ type }) => type === "opt_out");
}
