import type { RestrictionReason } from "@/features/analysis/server/safety";
import type { AnalysisState } from "@/features/analysis/types";
import type { WeekStatus } from "@/features/contacts/types";
import type { PriorityLevel, SignalRule } from "@/features/signals/criteria";
import type { MessageAuthor, SituationType } from "@/shared/server/generated/prisma/enums";

/** Почему игрок получил свой уровень: открытая ситуация из диалога или сигнал профиля. */
export type QueueReason =
  | { kind: "situation"; level: PriorityLevel; type: SituationType; text: string; dialogId: string }
  | { kind: "signal"; level: PriorityLevel; rule: SignalRule; text: string; check: string };

export interface QueueItem {
  playerId: string;
  /** Менеджеры из профиля и диалогов игрока. */
  managers: string[];
  /** null — оценить срочность пока нельзя: диалог не проанализирован, а сигналов нет. */
  level: PriorityLevel | null;
  /** От самой срочной причины. Пусто, если остались только шаги плана, передачи или нет анализа. */
  reasons: QueueReason[];
  /** Почему действует запрет на бонусы и депозиты. Пустой список — запрета нет. */
  restrictions: RestrictionReason[];
  /** Ожидающий вывод, иначе больший из двух 30-дневных объёмов депозитов. null — неизвестно. */
  amountUsd: number | null;
  amountKind: "pending_withdrawal" | "deposits" | null;
  /** Строка времени из файла. null — переписки нет. */
  lastMessageAt: string | null;
  lastMessageAuthor: MessageAuthor | null;
  /** Сколько минут игрок ждёт ответа. null — отвечать сейчас не на что. */
  waitingMinutes: number | null;
  /** Ближайший срок напоминания, YYYY-MM-DD, если он уже наступил. */
  reminderDue: string | null;
  /** Был ли контакт на этой неделе. */
  weekStatus: WeekStatus;
  dialogs: { id: string; channel: string; analysisState: AnalysisState }[];
  openSteps: number;
  openHandoffs: number;
}

export interface QueueResponse {
  /** Дата «сегодня», YYYY-MM-DD. null — данные ещё не загружены. */
  asOf: string | null;
  /** Все менеджеры, даже если их очередь пуста. */
  managers: string[];
  items: QueueItem[];
  /** Все игроки базы: поиск находит и тех, кого нет в очереди. */
  players: { playerId: string; managers: string[]; dialogs: { channel: string }[] }[];
}
