import { RESTRICTION_TITLES } from "@/features/analysis/criteria";
import type { MailingChannel } from "@/shared/server/generated/prisma/enums";
import type { ForbiddenReason } from "./types";

export const CHANNEL_TITLES: Record<MailingChannel, string> = {
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  email: "Почта",
};

export const FORBIDDEN_TITLES: Record<ForbiddenReason, string> = {
  ...RESTRICTION_TITLES,
  opt_out: "просил не присылать рассылки",
};

export const forbiddenText = (reasons: ForbiddenReason[]) => reasons.map((reason) => FORBIDDEN_TITLES[reason]).join("; ");

export const CHANNELS = Object.keys(CHANNEL_TITLES) as MailingChannel[];
