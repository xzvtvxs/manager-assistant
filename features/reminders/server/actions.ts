import "server-only";
import { AppError } from "@/shared/server/errors";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import type { NewReminder, ReminderUpdate } from "../schemas";

const notFound = (message: string) => new AppError("not_found", message, 404);

/** Напоминание по шагу закрывает шаг: игрок вернётся в очередь в назначенный день. */
export async function createReminder(db: PrismaClient, input: NewReminder): Promise<{ id: number }> {
  const { text, dueDate } = input;
  return db.$transaction(async (tx) => {
    if ("playerId" in input) {
      const player = await tx.player.findUnique({ where: { id: input.playerId }, select: { id: true } });
      if (!player) throw notFound("Игрок не найден.");
      return tx.reminder.create({ data: { playerId: player.id, text, dueDate }, select: { id: true } });
    }

    const step = await tx.actionStep.findUnique({
      where: { id: input.stepId },
      include: { reminder: true, analysisRun: { select: { dialog: { select: { playerId: true } } } } },
    });
    if (!step || step.kind !== "follow_up") throw notFound("Шаг «вернуться позже» не найден.");
    if (step.reminder) throw new AppError("reminder_exists", "Напоминание по этому шагу уже создано.", 409);
    await tx.actionStep.update({ where: { id: step.id }, data: { status: "done" } });
    return tx.reminder.create({
      data: { playerId: step.analysisRun.dialog.playerId, stepId: step.id, text, dueDate },
      select: { id: true },
    });
  });
}

export async function updateReminder(db: PrismaClient, id: number, { isDone, dueDate }: ReminderUpdate): Promise<void> {
  const { count } = await db.reminder.updateMany({
    where: { id },
    data: { dueDate, ...(isDone !== undefined && { doneAt: isDone ? new Date() : null }) },
  });
  if (count === 0) throw notFound("Напоминание не найдено.");
}
