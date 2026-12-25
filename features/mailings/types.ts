import type { RestrictionReason } from "@/features/analysis/server/safety";
import type { MailingChannel } from "@/shared/server/generated/prisma/enums";

export interface AudiencePlayer {
  playerId: string;
  managers: string[];
  brand: string | null;
  language: string | null;
  status: string | null;
  /** Менеджер из профиля. Подставляется в текст. */
  manager: string | null;
  favoriteGame: string | null;
  /** Канал последней переписки. null — переписки нет или канал не поддерживается. */
  channel: MailingChannel | null;
  /** На этой неделе с игроком ещё не было ни контакта, ни попытки. */
  needsContact: boolean;
  /** Самоисключён: писать нельзя. Единственная причина, по которой игрок не попадает в рассылку. */
  isForbidden: boolean;
  /** Только предупреждения, рассылку они не запрещают. */
  restrictions: RestrictionReason[];
  hasOptedOut: boolean;
}

export interface AudienceResponse {
  players: AudiencePlayer[];
}

export interface MailingRecipientView {
  playerId: string;
  channel: MailingChannel;
  /** null в черновике. */
  text: string | null;
  sentAt: string | null;
  /** Игрок самоисключился уже после подготовки рассылки. */
  isForbidden: boolean;
}

export interface MailingView {
  id: number;
  manager: string | null;
  textRu: string;
  textEn: string;
  /** null — черновик. */
  confirmedAt: string | null;
  updatedAt: string;
  recipients: MailingRecipientView[];
}

export interface MailingsResponse {
  mailings: MailingView[];
}
