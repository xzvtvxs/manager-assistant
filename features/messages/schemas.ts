import { z } from "zod";
import { MailingChannel, MessageAuthor } from "@/shared/server/generated/prisma/enums";

const text = z.string().trim().min(1).max(5_000);
const author = z.enum(MessageAuthor);

/** Сообщение в существующий диалог или первое сообщение игрока, с которым переписки ещё нет. */
export const newMessageSchema = z.union([
  z.strictObject({ dialogId: z.string().min(1), author, text }),
  z.strictObject({
    playerId: z.string().min(1),
    channel: z.enum(MailingChannel),
    manager: z.string().trim().min(1),
    author,
    text,
  }),
]);

export type NewMessage = z.infer<typeof newMessageSchema>;
