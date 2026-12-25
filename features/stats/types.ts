import type { ReplyStatus, SituationType } from "@/shared/server/generated/prisma/enums";

/** Кто сейчас должен действовать в чате. not_analyzed — успешного анализа ещё не было. */
export type ChatState = ReplyStatus | "not_analyzed";

export interface DayStats {
  /** YYYY-MM-DD. */
  date: string;
  player: number;
  manager: number;
}

export interface SituationStats {
  type: SituationType;
  open: number;
  total: number;
}

export interface ChatStats {
  /** Дата «сегодня», YYYY-MM-DD. null — данные ещё не загружены. */
  asOf: string | null;
  /** Все менеджеры, у которых есть чаты, независимо от фильтра. */
  managers: string[];
  chats: number;
  players: number;
  messages: { player: number; manager: number };
  /** Чаты с открытой критичной ситуацией. */
  criticalChats: number;
  /** null — менеджер ещё ни разу не ответил. */
  medianResponseMinutes: number | null;
  states: Record<ChatState, number>;
  /** Дни подряд до последнего сообщения, не больше CHART_DAYS. Дни без сообщений — с нулями. */
  days: DayStats[];
  /** По убыванию числа чатов. */
  channels: { channel: string; chats: number }[];
  /** По убыванию числа открытых, затем всех. Только встретившиеся темы. */
  situations: SituationStats[];
}
