import "server-only";
import type { HandoffView } from "@/features/dialogs/types";
import type { Handoff, PrismaClient } from "@/shared/server/generated/prisma/client";
import type { HandoffsResponse } from "../types";

export const toHandoffView = ({
  id,
  stepId,
  department,
  text,
  status,
  dueDate,
  response,
  createdAt,
}: Handoff): HandoffView => ({
  id,
  stepId,
  department,
  text,
  status,
  dueDate,
  response,
  ageMinutes: Math.floor((Date.now() - createdAt.getTime()) / 60_000),
});

/** Все передачи менеджера. Незакрытые сверху, среди них сначала те, у кого раньше срок, затем старые. */
export async function getHandoffs(db: PrismaClient, manager?: string): Promise<HandoffsResponse> {
  const [lastImport, handoffs] = await Promise.all([
    db.importRun.findFirst({ orderBy: { id: "desc" } }),
    db.handoff.findMany({
      orderBy: { id: "asc" },
      include: { dialog: { select: { manager: true } }, player: { select: { manager: true } } },
    }),
  ]);
  const isResolved = (status: string) => Number(status === "resolved");
  const dueKey = (dueDate: string | null) => dueDate ?? "9999";
  return {
    asOf: lastImport?.asOf ?? null,
    handoffs: handoffs
      .map((handoff) => ({
        ...toHandoffView(handoff),
        playerId: handoff.playerId,
        manager: handoff.dialog?.manager ?? handoff.player.manager,
      }))
      .filter((handoff) => !manager || handoff.manager === manager)
      .sort(
        (a, b) =>
          isResolved(a.status) - isResolved(b.status) || dueKey(a.dueDate).localeCompare(dueKey(b.dueDate)) || a.id - b.id,
      ),
  };
}
