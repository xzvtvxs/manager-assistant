import "server-only";
import { isSelfExcluded } from "@/features/contacts/calculate";
import { AppError } from "@/shared/server/errors";
import type { Prisma, PrismaClient } from "@/shared/server/generated/prisma/client";
import { renderText } from "../render";
import type { MailingInput, SentUpdate } from "../schemas";

const notFound = () => new AppError("not_found", "Рассылка не найдена.", 404);

const selfExcluded = (playerIds: string[]) =>
  new AppError("self_excluded", `Нельзя писать самоисключённым игрокам: ${playerIds.join(", ")}.`, 409);

/** Проверяет получателей и готовит их тексты. Запрет самоисключённых не зависит от интерфейса. */
async function prepareRecipients(tx: Prisma.TransactionClient, { recipients, isConfirmed, ...texts }: MailingInput) {
  const players = await tx.player.findMany({ where: { id: { in: recipients.map(({ playerId }) => playerId) } } });
  const playerById = new Map(players.map((player) => [player.id, player]));

  const forbidden = players.filter(({ accountStatus }) => isSelfExcluded(accountStatus));
  if (forbidden.length > 0) throw selfExcluded(forbidden.map(({ id }) => id));
  if (isConfirmed && recipients.length === 0) {
    throw new AppError("no_recipients", "Выберите хотя бы одного получателя.");
  }

  return recipients.map(({ playerId, channel }) => {
    const player = playerById.get(playerId);
    if (!player) throw new AppError("not_found", `Игрок ${playerId} не найден.`, 404);
    if (!isConfirmed) return { playerId, channel };
    const { text, problems } = renderText(texts, player);
    if (problems.length > 0) {
      throw new AppError("text_incomplete", `Текст для игрока ${playerId} не готов: ${problems.join(", ")}.`);
    }
    return { playerId, channel, text };
  });
}

async function requireDraft(tx: Prisma.TransactionClient, id: number) {
  const mailing = await tx.mailing.findUnique({ where: { id }, select: { confirmedAt: true } });
  if (!mailing) throw notFound();
  if (mailing.confirmedAt) {
    throw new AppError("mailing_confirmed", "Рассылка уже подтверждена, изменить её нельзя.", 409);
  }
}

/** Создаёт рассылку (id: null) или сохраняет черновик. Подтверждённая рассылка больше не меняется. */
export async function saveMailing(db: PrismaClient, id: number | null, input: MailingInput): Promise<{ id: number }> {
  return db.$transaction(async (tx) => {
    if (id !== null) await requireDraft(tx, id);
    const recipients = await prepareRecipients(tx, input);
    const data = {
      manager: input.manager,
      textRu: input.textRu,
      textEn: input.textEn,
      confirmedAt: input.isConfirmed ? new Date() : null,
      recipients: { create: recipients },
    };
    if (id === null) return tx.mailing.create({ data, select: { id: true } });
    await tx.mailingRecipient.deleteMany({ where: { mailingId: id } });
    return tx.mailing.update({ where: { id }, data, select: { id: true } });
  });
}

export async function deleteDraft(db: PrismaClient, id: number): Promise<void> {
  await db.$transaction(async (tx) => {
    await requireDraft(tx, id);
    await tx.mailing.delete({ where: { id } });
  });
}

/** Менеджер отправил сообщение сам и отмечает это. Прежнее время отправки не перезаписывается. */
export async function setSent(db: PrismaClient, mailingId: number, { playerIds, isSent }: SentUpdate): Promise<void> {
  await db.$transaction(async (tx) => {
    const mailing = await tx.mailing.findUnique({ where: { id: mailingId }, select: { confirmedAt: true } });
    if (!mailing) throw notFound();
    if (!mailing.confirmedAt) throw new AppError("mailing_draft", "Сначала подтвердите рассылку.", 409);

    const recipients = await tx.mailingRecipient.findMany({
      where: { mailingId, playerId: { in: playerIds } },
      include: { player: { select: { accountStatus: true } } },
    });
    if (recipients.length !== new Set(playerIds).size) {
      throw new AppError("not_found", "Получатель не найден в этой рассылке.", 404);
    }
    const forbidden = recipients.filter(({ player, sentAt }) => !sentAt && isSelfExcluded(player.accountStatus));
    if (isSent && forbidden.length > 0) throw selfExcluded(forbidden.map(({ playerId }) => playerId));

    await tx.mailingRecipient.updateMany({
      where: { mailingId, playerId: { in: playerIds }, ...(isSent && { sentAt: null }) },
      data: { sentAt: isSent ? new Date() : null },
    });
  });
}
