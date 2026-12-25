import type { MailingChannel } from "@/shared/server/generated/prisma/enums";

export const CHANNEL_TITLES: Record<MailingChannel, string> = {
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  email: "Почта",
};

export const CHANNELS = Object.keys(CHANNEL_TITLES) as MailingChannel[];
