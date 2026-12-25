import "server-only";
import { randomUUID } from "node:crypto";
import { inputFingerprint } from "@/features/analysis/server/input-fingerprint";
import { mailingIdOf } from "@/features/mailings/message-id";
import { appNow, momentAfter } from "@/shared/server/app-clock";
import { AppError } from "@/shared/server/errors";
import type { Prisma, PrismaClient } from "@/shared/server/generated/prisma/client";
import type { MessageAuthor } from "@/shared/server/generated/prisma/enums";
import type { NewMessage } from "../schemas";

type Tx = Prisma.TransactionClient;

/** Позиции из файла идут с нуля. Добавленные вручную начинаются отсюда, чтобы не мешать новому импорту. */
const MANUAL_POSITION = 1_000_000;

const notFound = (message: string) => new AppError("not_found", message, 404);

/** Пересчитывает отпечаток: новое сообщение игрока делает прежний анализ устаревшим. */
async function refreshFingerprint(tx: Tx, dialogId: string): Promise<void> {
  const dialog = await tx.dialog.findUniqueOrThrow({
    where: { id: dialogId },
    include: { player: true, messages: true },
  });
  await tx.dialog.update({ where: { id: dialogId }, data: { inputFingerprint: inputFingerprint(dialog) } });
}

/** Добавляет в конец переписки сообщение, которого нет в файлах. */
export async function appendMessage(
  tx: Tx,
  { id = `manual-${randomUUID()}`, dialogId, author, text }: { id?: string; dialogId: string; author: MessageAuthor; text: string },
): Promise<{ id: string }> {
  const [lastImport, bounds] = await Promise.all([
    tx.importRun.findFirst({ orderBy: { id: "desc" } }),
    tx.message.aggregate({ where: { dialogId }, _max: { sentAt: true, position: true } }),
  ]);
  if (!lastImport) throw notFound("Данные ещё не загружены.");
  const { raw, date } = momentAfter(appNow(lastImport.asOf), bounds._max.sentAt ?? undefined);
  const message = await tx.message.create({
    data: {
      id,
      dialogId,
      position: Math.max(MANUAL_POSITION, (bounds._max.position ?? 0) + 1),
      author,
      sentAtRaw: raw,
      sentAt: date,
      text,
      addedAt: new Date(),
    },
    select: { id: true },
  });
  await refreshFingerprint(tx, dialogId);
  return message;
}

export async function addMessage(db: PrismaClient, input: NewMessage): Promise<{ id: string; dialogId: string }> {
  const { author, text } = input;
  return db.$transaction(async (tx) => {
    let dialogId: string;
    if ("dialogId" in input) {
      dialogId = input.dialogId;
      if (!(await tx.dialog.findUnique({ where: { id: dialogId }, select: { id: true } }))) {
        throw notFound("Диалог не найден.");
      }
    } else {
      const { playerId, channel, manager } = input;
      if (!(await tx.player.findUnique({ where: { id: playerId }, select: { id: true } }))) {
        throw notFound("Игрок не найден.");
      }
      dialogId = `manual-${playerId}-${channel}`;
      await tx.dialog.upsert({
        where: { id: dialogId },
        create: { id: dialogId, playerId, channel, manager, inputFingerprint: "" },
        update: {},
      });
    }
    return { ...(await appendMessage(tx, { dialogId, author, text })), dialogId };
  });
}

/** Удалить можно только то, что добавлено в приложении. Отметка об отправленном ответе тогда снимается. */
export async function deleteMessage(db: PrismaClient, id: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const message = await tx.message.findUnique({ where: { id }, select: { dialogId: true, addedAt: true, dialog: { select: { playerId: true } } } });
    if (!message) throw notFound("Сообщение не найдено.");
    if (!message.addedAt) throw new AppError("message_imported", "Сообщение из файла удалить нельзя.", 409);
    await tx.replyOption.updateMany({ where: { usedMessageId: id }, data: { usedText: null, usedAt: null } });
    const mailingId = mailingIdOf(id);
    if (mailingId !== null) {
      await tx.mailingRecipient.updateMany({
        where: { mailingId, playerId: message.dialog.playerId },
        data: { sentAt: null },
      });
    }
    await tx.message.delete({ where: { id } });
    await refreshFingerprint(tx, message.dialogId);
  });
}

/**
 * Когда в новом файле появляется сообщение, уже добавленное вручную, копия убирается,
 * а ссылки на неё переходят на сообщение из файла.
 */
export async function replaceManualCopies(tx: Tx, importedIds: string[]): Promise<void> {
  const manual = await tx.message.findMany({
    where: { addedAt: { not: null } },
    orderBy: { sentAt: "asc" },
    include: { dialog: { select: { playerId: true } } },
  });
  if (manual.length === 0) return;

  const ids = new Set(importedIds);
  const imported = (
    await tx.message.findMany({
      where: { addedAt: null, dialog: { playerId: { in: manual.map(({ dialog }) => dialog.playerId) } } },
      orderBy: { sentAt: "asc" },
      include: { dialog: { select: { playerId: true } } },
    })
  ).filter(({ id }) => ids.has(id));

  for (const copy of manual) {
    const index = imported.findIndex(
      ({ author, text, dialog }) =>
        author === copy.author && text.trim() === copy.text.trim() && dialog.playerId === copy.dialog.playerId,
    );
    if (index === -1) continue;
    const [{ id }] = imported.splice(index, 1);
    const moved = { where: { messageId: copy.id }, data: { messageId: id } };
    await tx.situationEvidence.updateMany(moved);
    await tx.noteEvidence.updateMany(moved);
    await tx.replyOption.updateMany({ where: { usedMessageId: copy.id }, data: { usedMessageId: id } });
    await tx.message.delete({ where: { id: copy.id } });
  }
}
