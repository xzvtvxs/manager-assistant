import "server-only";
import { analysisState, closeInterruptedRuns } from "@/features/analysis/server/queries";
import { isAdviceUnsafe, restrictionReasons } from "@/features/analysis/server/safety";
import { SITUATION_LEVELS } from "@/features/queue/priority";
import { profileSignals } from "@/features/signals/rules";
import { AppError } from "@/shared/server/errors";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import type { PlayerDetails } from "../types";

const latestCompletedRun = (db: PrismaClient, dialogId: string) =>
  db.analysisRun.findFirst({
    where: { dialogId, status: "completed" },
    orderBy: { id: "desc" },
    include: {
      situations: { orderBy: { id: "asc" }, include: { evidence: true } },
      replyOptions: { orderBy: { position: "asc" } },
      steps: { orderBy: { position: "asc" } },
    },
  });

/** Всё для рабочего места: профиль, сигналы, передачи, переписка и анализ. */
export async function getPlayerDetails(db: PrismaClient, playerId: string): Promise<PlayerDetails> {
  await closeInterruptedRuns(db);
  const [found, lastImport] = await Promise.all([
    db.player.findUnique({
      where: { id: playerId },
      include: {
        signalChecks: true,
        handoffs: { orderBy: { id: "desc" } },
        dialogs: {
          where: { messages: { some: {} } },
          orderBy: { id: "asc" },
          include: {
            messages: { orderBy: [{ sentAt: "asc" }, { position: "asc" }] },
            analysisRuns: { orderBy: { id: "desc" }, take: 1 },
          },
        },
      },
    }),
    db.importRun.findFirst({ orderBy: { id: "desc" } }),
  ]);
  if (!found) throw new AppError("not_found", "Игрок не найден.", 404);

  const { signalChecks, handoffs, dialogs, ...profile } = found;
  const analyzed = await Promise.all(
    dialogs.map(async (dialog) => ({ dialog, run: await latestCompletedRun(db, dialog.id) })),
  );
  const allSituations = analyzed.flatMap(({ run }) => run?.situations ?? []);
  const restrictions = restrictionReasons(profile, allSituations);

  return {
    profile,
    restrictions,
    signals: (lastImport ? profileSignals(profile, lastImport.asOf) : []).map((signal) => ({
      ...signal,
      status:
        signalChecks.find(({ rule, fingerprint }) => rule === signal.rule && fingerprint === signal.fingerprint)
          ?.status ?? "todo",
    })),
    handoffs: handoffs.map(({ id, stepId, department, text, status }) => ({ id, stepId, department, text, status })),
    dialogs: analyzed.map(({ dialog, run }) => {
      const [lastRun] = dialog.analysisRuns;
      const adviceHidden =
        run !== null &&
        isAdviceUnsafe(profile, restrictions, run.situations, run.inputFingerprint !== dialog.inputFingerprint);
      return {
        id: dialog.id,
        channel: dialog.channel,
        manager: dialog.manager,
        messages: dialog.messages.map(({ id, author, sentAtRaw, text }) => ({ id, author, sentAt: sentAtRaw, text })),
        analysisState: analysisState(dialog.inputFingerprint, lastRun),
        analysisError: lastRun?.errorMessage ?? null,
        analysis: run && {
          summary: run.summary,
          replyStatus: run.replyStatus,
          situations: run.situations.map(({ id, type, status, summary, evidence }) => ({
            id,
            type,
            status,
            level: SITUATION_LEVELS[type],
            summary,
            messageIds: evidence.map(({ messageId }) => messageId),
          })),
          adviceHidden,
          replies: adviceHidden
            ? []
            : run.replyOptions.map(({ id, approach, text, isSafeTemplate, usedText }) => ({
                id,
                approach,
                text,
                isSafeTemplate,
                usedText,
              })),
          steps: adviceHidden
            ? []
            : run.steps.map(({ id, kind, text, department, handoffText, status }) => ({
                id,
                kind,
                text,
                department,
                handoffText,
                status,
              })),
        },
      };
    }),
  };
}
