import "server-only";
import { profileSignals } from "@/features/signals/rules";
import { AppError } from "@/shared/server/errors";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import type { HandoffStatus, StepStatus } from "@/shared/server/generated/prisma/enums";
import type { NewHandoff, SignalCheckInput } from "../schemas";

const notFound = (message: string) => new AppError("not_found", message, 404);

export async function setStepStatus(db: PrismaClient, stepId: number, status: StepStatus): Promise<void> {
  const { count } = await db.actionStep.updateMany({ where: { id: stepId }, data: { status } });
  if (count === 0) throw notFound("Шаг плана не найден.");
}

/** Сохраняет текст, который менеджер отправил сам. Исходный вариант AI не меняется. */
export async function markReplyUsed(db: PrismaClient, replyId: number, text: string): Promise<void> {
  const { count } = await db.replyOption.updateMany({
    where: { id: replyId },
    data: { usedText: text, usedAt: new Date() },
  });
  if (count === 0) throw notFound("Вариант ответа не найден.");
}

/** Созданная по шагу передача закрывает этот шаг: дальше игрока в очереди держит сама передача. */
export async function createHandoff(db: PrismaClient, input: NewHandoff): Promise<{ id: number }> {
  const { department, text } = input;
  return db.$transaction(async (tx) => {
    if ("playerId" in input) {
      const player = await tx.player.findUnique({ where: { id: input.playerId }, select: { id: true } });
      if (!player) throw notFound("Игрок не найден.");
      return tx.handoff.create({ data: { playerId: player.id, department, text }, select: { id: true } });
    }

    const step = await tx.actionStep.findUnique({
      where: { id: input.stepId },
      include: { handoff: true, analysisRun: { include: { dialog: true } } },
    });
    if (!step || step.kind !== "handoff") throw notFound("Шаг передачи не найден.");
    if (step.handoff) throw new AppError("handoff_exists", "Передача по этому шагу уже создана.", 409);
    const { id: dialogId, playerId } = step.analysisRun.dialog;
    await tx.actionStep.update({ where: { id: step.id }, data: { status: "done" } });
    return tx.handoff.create({
      data: { playerId, dialogId, stepId: step.id, department, text },
      select: { id: true },
    });
  });
}

export async function setHandoffStatus(db: PrismaClient, handoffId: number, status: HandoffStatus): Promise<void> {
  const { count } = await db.handoff.updateMany({ where: { id: handoffId }, data: { status } });
  if (count === 0) throw notFound("Передача не найдена.");
}

/** Отметка относится к данным, которые видел менеджер. Если они уже другие, проверять нужно заново. */
export async function setSignalStatus(
  db: PrismaClient,
  { playerId, rule, fingerprint, status }: SignalCheckInput,
): Promise<void> {
  const [player, lastImport] = await Promise.all([
    db.player.findUnique({ where: { id: playerId } }),
    db.importRun.findFirst({ orderBy: { id: "desc" } }),
  ]);
  if (!player || !lastImport) throw notFound("Игрок не найден.");
  const isCurrent = profileSignals(player, lastImport.asOf).some(
    (signal) => signal.rule === rule && signal.fingerprint === fingerprint,
  );
  if (!isCurrent) {
    throw new AppError("signal_changed", "Данные профиля изменились. Проверьте сигнал заново.", 409);
  }
  await db.signalCheck.upsert({
    where: { playerId_rule_fingerprint: { playerId, rule, fingerprint } },
    create: { playerId, rule, fingerprint, status },
    update: { status },
  });
}
