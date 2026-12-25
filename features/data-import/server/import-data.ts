import "server-only";
import { inputFingerprint } from "@/features/analysis/server/input-fingerprint";
import { replaceManualCopies } from "@/features/messages/server/actions";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import type { ImportSummary } from "../types";
import { normalizeData } from "./normalize-data";

/**
 * Проверяет файлы и записывает их одной транзакцией.
 * Записи, которых нет в новых файлах, остаются: на них держится история решений.
 */
export async function importData(
  db: PrismaClient,
  files: { dialogs: Uint8Array; players: Uint8Array },
): Promise<ImportSummary> {
  const { asOf, players, dialogs } = normalizeData(files.dialogs, files.players);
  const messageCount = dialogs.reduce((sum, dialog) => sum + dialog.messages.length, 0);

  return db.$transaction(
    async (tx) => {
      for (const player of players) {
        await tx.player.upsert({ where: { id: player.id }, create: player, update: player });
      }

      const knownTexts = new Map(
        (await tx.message.findMany({ select: { id: true, text: true } })).map(({ id, text }) => [id, text]),
      );
      for (const { messages, ...dialog } of dialogs) {
        await tx.dialog.upsert({
          where: { id: dialog.id },
          // Пустой отпечаток означает новый диалог, ниже он заменяется настоящим.
          create: { ...dialog, inputFingerprint: "" },
          update: dialog,
        });
        // Сообщения обновляются на месте: удаление стёрло бы доказательства прежних анализов.
        for (const message of messages) {
          await tx.message.upsert({ where: { id: message.id }, create: message, update: message });
        }
        await tx.message.deleteMany({ where: { dialogId: dialog.id, addedAt: null, position: { gte: messages.length } } });
      }

      const appeared = dialogs.flatMap(({ messages }) => messages.filter(({ id, text }) => knownTexts.get(id) !== text));
      await replaceManualCopies(tx, appeared.map(({ id }) => id));

      // Пересчёт по базе учитывает и диалоги, которых нет в файле, но профиль игрока изменился.
      let newDialogs = 0;
      let changedDialogs = 0;
      const stored = await tx.dialog.findMany({ include: { player: true, messages: true } });
      for (const dialog of stored) {
        const fingerprint = inputFingerprint(dialog);
        if (fingerprint === dialog.inputFingerprint) continue;
        if (dialog.inputFingerprint === "") newDialogs++;
        else changedDialogs++;
        await tx.dialog.update({ where: { id: dialog.id }, data: { inputFingerprint: fingerprint } });
      }

      await tx.importRun.create({
        data: { asOf, playerCount: players.length, dialogCount: dialogs.length, messageCount },
      });

      return {
        asOf,
        players: players.length,
        dialogs: dialogs.length,
        messages: messageCount,
        newDialogs,
        changedDialogs,
      };
    },
    { maxWait: 10_000, timeout: 60_000 },
  );
}
