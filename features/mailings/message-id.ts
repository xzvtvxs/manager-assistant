const PREFIX = "mailing-";

/** По id видно, что сообщение пришло из рассылки, а повторная отправка тому же игроку невозможна. */
export const mailingMessageId = (mailingId: number, playerId: string) => `${PREFIX}${mailingId}-${playerId}`;

export const isMailingMessage = ({ id }: { id: string }) => id.startsWith(PREFIX);

/** Рассылка — не ответ игроку: его вопрос после неё всё ещё ждёт менеджера. */
export const withoutMailings = <T extends { id: string }>(messages: T[]) =>
  messages.filter((message) => !isMailingMessage(message));

/** null — сообщение не из рассылки. */
export function mailingIdOf(messageId: string): number | null {
  return isMailingMessage({ id: messageId }) ? Number.parseInt(messageId.slice(PREFIX.length), 10) : null;
}
