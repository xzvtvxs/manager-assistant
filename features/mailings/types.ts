import type { RestrictionReason } from "@/features/analysis/server/safety";
import type { MailingChannel } from "@/shared/server/generated/prisma/enums";

/** Любая причина запрещает рассылку игроку. */
export type ForbiddenReason = RestrictionReason | "opt_out";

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
  /** Почему игрока нельзя добавить в рассылку. Пустой список — можно. */
  forbiddenReasons: ForbiddenReason[];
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
  /** Не пусто, если ограничение появилось уже после подготовки рассылки. */
  forbiddenReasons: ForbiddenReason[];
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
