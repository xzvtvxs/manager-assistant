import "server-only";
import { latestCompletedRunIds } from "@/features/analysis/server/queries";
import { getQueue } from "@/features/queue/server/queries";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import type { TeamOverview } from "../types";

/** Обзор команды. Замечания берутся и у игроков, которые уже ушли из очереди. */
export async function getTeamOverview(db: PrismaClient): Promise<TeamOverview> {
  const { managers, items } = await getQueue(db);
  const [dialogs, runNotes, openHandoffs] = await Promise.all([
    db.dialog.findMany({ where: { messages: { some: {} } }, select: { manager: true } }),
    db.qualityNote.findMany({
      where: { analysisRunId: { in: await latestCompletedRunIds(db) } },
      include: { review: true, analysisRun: { select: { dialog: { select: { playerId: true, manager: true } } } } },
    }),
    db.handoff.findMany({
      where: { status: { not: "resolved" } },
      orderBy: { id: "asc" },
      include: { dialog: { select: { manager: true } }, player: { select: { manager: true } } },
    }),
  ]);

  const notes = runNotes
    .map(({ id, kind, category, summary, review, analysisRun: { dialog } }) => ({
      id,
      ...dialog,
      kind,
      category,
      summary,
      decision: review?.decision ?? null,
    }))
    .sort((a, b) => (a.playerId === b.playerId ? a.id - b.id : a.playerId < b.playerId ? -1 : 1));
  const handoffs = openHandoffs.map(({ id, playerId, dialog, player, department, text, status }) => ({
    id,
    playerId,
    manager: dialog?.manager ?? player.manager,
    department,
    text,
    status,
  }));

  return {
    managers: managers.map((name) => {
      const own = <Row extends { manager: string | null }>(rows: Row[]) => rows.filter(({ manager }) => manager === name);
      const queue = items.filter((item) => item.managers.includes(name));
      return {
        name,
        dialogs: own(dialogs).length,
        inQueue: queue.length,
        critical: queue.filter(({ level }) => level === "critical").length,
        openHandoffs: own(handoffs).length,
        notes: own(notes).length,
        pendingNotes: own(notes).filter(({ decision }) => decision === null).length,
      };
    }),
    notes,
    handoffs,
  };
}
