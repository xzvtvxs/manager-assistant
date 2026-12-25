import "server-only";
import { createHash } from "node:crypto";
import type { Dialog, Message, Player } from "@/shared/server/generated/prisma/client";

type FingerprintInput = Pick<Dialog, "manager" | "channel"> & {
  player: Player;
  messages: Pick<Message, "position" | "author" | "sentAtRaw" | "text" | "addedAt">[];
};

/**
 * Отпечаток переписки и профиля. Если он изменился, прежний анализ диалога устарел.
 * Ответ, который менеджер отметил в приложении, не считается: он выполняет план, а не отменяет его.
 */
export function inputFingerprint({ manager, channel, player, messages }: FingerprintInput): string {
  const content = [
    manager,
    channel,
    Object.entries(player).sort(([a], [b]) => (a < b ? -1 : 1)),
    messages
      .filter(({ author, addedAt }) => author === "player" || addedAt === null)
      .toSorted((a, b) => a.position - b.position)
      .map(({ author, sentAtRaw, text }) => [author, sentAtRaw, text]),
  ];
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}
