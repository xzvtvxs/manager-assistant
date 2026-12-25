import "server-only";
import { analysisState, closeInterruptedRuns } from "@/features/analysis/server/queries";
import { isAdviceUnsafe, restrictionReasons } from "@/features/analysis/server/safety";
import { contactWeek, splitContacts } from "@/features/contacts/calculate";
import { isMailingMessage, withoutMailings } from "@/features/mailings/message-id";
import { SITUATION_LEVELS } from "@/features/queue/priority";
import { toReminderView } from "@/features/reminders/server/queries";
import { profileSignals } from "@/features/signals/rules";
import { toHandoffView } from "@/features/work/server/queries";
import { AppError } from "@/shared/server/errors";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import type { PlayerDetails } from "../types";
import { currentReplyStatus } from "../waiting";

const latestCompletedRun = (db: PrismaClient, dialogId: string) =>
  db.analysisRun.findFirst({
    where: { dialogId, status: "completed" },
    orderBy: { id: "desc" },
    include: {
      situations: { orderBy: { id: "asc" }, include: { evidence: true } },
      replyOptions: { orderBy: { position: "asc" } },
      steps: { orderBy: { position: "asc" }, include: { reminder: { select: { id: true } } } },
      qualityNotes: { orderBy: { id: "asc" }, include: { evidence: true, review: true } },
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
        reminders: { where: { doneAt: null }, orderBy: [{ dueDate: "asc" }, { id: "asc" }] },
        notes: { orderBy: { id: "desc" } },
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

  const { signalChecks, handoffs, reminders, notes, dialogs, ...profile } = found;
  const analyzed = await Promise.all(
    dialogs.map(async (dialog) => ({ dialog, run: await latestCompletedRun(db, dialog.id) })),
  );
  const allSituations = analyzed.flatMap(({ run }) => run?.situations ?? []);
  const restrictions = restrictionReasons(profile, allSituations);

  const allMessages = dialogs.flatMap(({ messages }) => messages);

  return {
    profile,
    restrictions,
    signals: (lastImport ? profileSignals(profile, lastImport.asOf) : []).map((signal) => ({
      ...signal,
      status:
        signalChecks.find(({ rule, fingerprint }) => rule === signal.rule && fingerprint === signal.fingerprint)
          ?.status ?? "todo",
    })),
    handoffs: handoffs.map(toHandoffView),
    reminders: reminders.map(toReminderView),
    playerNotes: notes.map(({ id, author, text, createdAt }) => ({ id, author, text, createdAt: createdAt.toISOString() })),
    asOf: lastImport?.asOf ?? null,
    contactWeek: lastImport && contactWeek(allMessages, profile.accountStatus, lastImport.asOf),
    contacts: splitContacts(allMessages),
    dialogs: analyzed.map(({ dialog, run }) => {
      const [lastRun] = dialog.analysisRuns;
      const adviceHidden =
        run !== null &&
        isAdviceUnsafe(profile, restrictions, run.situations, run.inputFingerprint !== dialog.inputFingerprint);
      return {
        id: dialog.id,
        channel: dialog.channel,
        manager: dialog.manager,
        messages: dialog.messages.map(({ id, author, sentAtRaw, text, addedAt }) => ({
          id,
          author,
          sentAt: sentAtRaw,
          text,
          isManual: addedAt !== null,
          isMailing: isMailingMessage({ id }),
        })),
        analysisState: analysisState(dialog.inputFingerprint, lastRun),
        analysisError: lastRun?.errorMessage ?? null,
        analysis: run && {
          summary: run.summary,
          replyStatus: currentReplyStatus(run, withoutMailings(dialog.messages).at(-1)),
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
            : run.steps.map(({ id, kind, text, department, handoffText, status, reminder }) => ({
                id,
                kind,
                text,
                department,
                handoffText,
                status,
                hasReminder: reminder !== null,
              })),
          notes: run.qualityNotes.map(({ id, kind, category, summary, explanation, evidence, review }) => ({
            id,
            kind,
            category,
            summary,
            explanation,
            messageIds: evidence.map(({ messageId }) => messageId),
            review: review && { decision: review.decision, comment: review.comment },
          })),
        },
      };
    }),
  };
}
