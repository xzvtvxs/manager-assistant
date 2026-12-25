import "server-only";
import { appendMessage } from "@/features/messages/server/actions";
import { AppError } from "@/shared/server/errors";
import type { Prisma, PrismaClient } from "@/shared/server/generated/prisma/client";
import type { MailingChannel } from "@/shared/server/generated/prisma/enums";
import { mailingMessageId } from "../message-id";
import { renderText } from "../render";
import type { MailingInput } from "../schemas";
import { toChannel } from "./queries";
import { mailingRestrictions } from "./restrictions";

/** Сообщений может быть много, а отправляются они все вместе или ни одно. */
const SEND_TIMEOUT = { timeout: 60_000 };

const notFound = () => new AppError("not_found", "Рассылка не найдена.", 404);

const restricted = (playerIds: string[]) =>
  new AppError("mailing_forbidden", `Рассылка запрещена игрокам с ограничениями или отпиской: ${playerIds.join(", ")}.`, 409);

/** Проверяет получателей и готовит их тексты. Запрет при ограничении и отписке не зависит от интерфейса. */
async function prepareRecipients(tx: Prisma.TransactionClient, { recipients, isConfirmed, ...texts }: MailingInput) {
  const players = await tx.player.findMany({ where: { id: { in: recipients.map(({ playerId }) => playerId) } } });
  const playerById = new Map(players.map((player) => [player.id, player]));

  const restrictions = await mailingRestrictions(tx, players);
  const forbidden = players.filter(({ id }) => restrictions.get(id)?.length);
  if (forbidden.length > 0) throw restricted(forbidden.map(({ id }) => id));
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

/** Чат игрока в этом канале. Если их несколько — последний по времени, если нет — новый. */
async function findOrCreateDialog(
  tx: Prisma.TransactionClient,
  playerId: string,
  channel: MailingChannel,
  mailingManager: string | null,
): Promise<string> {
  const player = await tx.player.findUniqueOrThrow({
    where: { id: playerId },
    select: {
      manager: true,
      dialogs: {
        select: {
          id: true,
          manager: true,
          channel: true,
          messages: { orderBy: { sentAt: "desc" }, take: 1, select: { sentAt: true } },
        },
      },
    },
  });
  const lastTime = ({ messages }: (typeof player.dialogs)[number]) => messages[0]?.sentAt.getTime() ?? 0;
  const dialogs = player.dialogs.sort((a, b) => lastTime(b) - lastTime(a));
  const existing = dialogs.find((dialog) => toChannel(dialog.channel) === channel);
  if (existing) return existing.id;

  const manager = player.manager?.trim() || dialogs[0]?.manager || mailingManager;
  if (!manager) {
    throw new AppError("no_manager", `У игрока ${playerId} нет менеджера, начать с ним чат нельзя.`, 409);
  }
  const id = `manual-${playerId}-${channel}`;
  await tx.dialog.create({ data: { id, playerId, channel, manager, inputFingerprint: "" } });
  return id;
}

/** Добавляет в чаты сообщения, которых там ещё нет. Игроков с ограничением или отпиской пропускает. */
async function sendToChats(tx: Prisma.TransactionClient, mailingId: number): Promise<void> {
  const { manager, recipients } = await tx.mailing.findUniqueOrThrow({
    where: { id: mailingId },
    include: {
      recipients: { where: { sentAt: null }, include: { player: true } },
    },
  });
  const restrictions = await mailingRestrictions(tx, recipients.map(({ player }) => player));
  for (const { playerId, channel, text } of recipients) {
    if (!text || restrictions.get(playerId)?.length) continue;
    const dialogId = await findOrCreateDialog(tx, playerId, channel, manager);
    await appendMessage(tx, { id: mailingMessageId(mailingId, playerId), dialogId, author: "manager", text });
    await tx.mailingRecipient.update({
      where: { mailingId_playerId: { mailingId, playerId } },
      data: { sentAt: new Date() },
    });
  }
}

/** Сохраняет черновик или сразу отправляет рассылку в чаты. id: null — новая. Отправленная больше не меняется. */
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
    if (id !== null) await tx.mailingRecipient.deleteMany({ where: { mailingId: id } });
    const saved =
      id === null
        ? await tx.mailing.create({ data, select: { id: true } })
        : await tx.mailing.update({ where: { id }, data, select: { id: true } });
    if (input.isConfirmed) await sendToChats(tx, saved.id);
    return saved;
  }, SEND_TIMEOUT);
}

export async function deleteDraft(db: PrismaClient, id: number): Promise<void> {
  await db.$transaction(async (tx) => {
    await requireDraft(tx, id);
    await tx.mailing.delete({ where: { id } });
  });
}

/** Досылает то, что в чаты не попало: рассылки, подготовленные раньше, и удалённые из переписки сообщения. */
export async function sendPending(db: PrismaClient, mailingId: number): Promise<void> {
  await db.$transaction(async (tx) => {
    const mailing = await tx.mailing.findUnique({ where: { id: mailingId }, select: { confirmedAt: true } });
    if (!mailing) throw notFound();
    if (!mailing.confirmedAt) throw new AppError("mailing_draft", "Сначала подтвердите рассылку.", 409);
    await sendToChats(tx, mailingId);
  }, SEND_TIMEOUT);
}
