import { z } from "zod";
import { MailingChannel } from "@/shared/server/generated/prisma/enums";

export const MAX_TEXT_LENGTH = 5_000;

const text = z.string().trim().max(MAX_TEXT_LENGTH);

export const mailingSchema = z.strictObject({
  manager: z.string().min(1).nullable(),
  textRu: text,
  textEn: text,
  recipients: z
    .array(z.strictObject({ playerId: z.string().min(1), channel: z.enum(MailingChannel) }))
    .max(10_000)
    .refine((list) => new Set(list.map(({ playerId }) => playerId)).size === list.length),
  /** true — сразу отправить в чаты, false — сохранить черновик. */
  isConfirmed: z.boolean(),
});

export type MailingInput = z.infer<typeof mailingSchema>;
