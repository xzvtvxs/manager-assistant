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
  /** false — сохранить черновик. */
  isConfirmed: z.boolean(),
});

export const sentUpdateSchema = z.strictObject({
  playerIds: z.array(z.string().min(1)).min(1).max(10_000),
  isSent: z.boolean(),
});

export type MailingInput = z.infer<typeof mailingSchema>;
export type SentUpdate = z.infer<typeof sentUpdateSchema>;
