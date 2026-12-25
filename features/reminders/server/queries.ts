import "server-only";
import { managersOf } from "@/features/queue/server/queries";
import type { PrismaClient, Reminder } from "@/shared/server/generated/prisma/client";
import type { RemindersResponse, ReminderView } from "../types";

export const toReminderView = ({ id, playerId, stepId, text, dueDate, doneAt }: Reminder): ReminderView => ({
  id,
  playerId,
  stepId,
  text,
  dueDate,
  isDone: doneAt !== null,
});

export async function getReminders(db: PrismaClient, manager?: string): Promise<RemindersResponse> {
  const [lastImport, reminders] = await Promise.all([
    db.importRun.findFirst({ orderBy: { id: "desc" } }),
    db.reminder.findMany({
      where: { doneAt: null },
      orderBy: [{ dueDate: "asc" }, { id: "asc" }],
      include: { player: { select: { manager: true, dialogs: { select: { manager: true } } } } },
    }),
  ]);
  return {
    asOf: lastImport?.asOf ?? null,
    reminders: reminders.filter(({ player }) => !manager || managersOf(player).includes(manager)).map(toReminderView),
  };
}
