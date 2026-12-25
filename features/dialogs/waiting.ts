import type { MessageAuthor, ReplyStatus } from "@/shared/server/generated/prisma/enums";

interface TimedMessage {
  author: MessageAuthor;
  sentAt: Date;
  /** null — сообщение из файла. */
  addedAt: Date | null;
}

/** Анализ, сделанный до отправленного ответа, ещё говорит «нужен ответ». Отметка менеджера важнее. */
export function currentReplyStatus(
  run: { replyStatus: ReplyStatus | null; startedAt: Date } | null | undefined,
  lastMessage: TimedMessage | undefined,
): ReplyStatus | null {
  if (!run) return null;
  const hasAnswered =
    lastMessage?.author === "manager" && lastMessage.addedAt !== null && lastMessage.addedAt > run.startedAt;
  return run.replyStatus === "needs_reply" && hasAnswered ? "needs_follow_up" : run.replyStatus;
}

/**
 * С какого сообщения игрок ждёт ответа. null — последним писал менеджер или свежий анализ говорит,
 * что отвечать сейчас не на что: например, игрок просто поблагодарил. Сообщения идут по времени.
 */
export function waitingSince(messages: TimedMessage[], freshReplyStatus: ReplyStatus | null): Date | null {
  if (freshReplyStatus !== null && freshReplyStatus !== "needs_reply") return null;
  const lastAnswer = messages.findLastIndex(({ author }) => author === "manager");
  return messages[lastAnswer + 1]?.sentAt ?? null;
}
