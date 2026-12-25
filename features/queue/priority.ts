import { PRIORITY_LEVELS, type PriorityLevel } from "@/features/signals/criteria";
import type { SituationType } from "@/shared/server/generated/prisma/enums";

export const SITUATION_LEVELS: Record<SituationType, PriorityLevel> = {
  stop_or_limit_request: "critical",
  return_to_play: "critical",
  gambling_risk: "critical",
  payment_problem: "high",
  churn_threat: "high",
  account_rules: "high",
  broken_promise: "medium",
  unanswered_request: "medium",
  opt_out: "medium",
  engagement: "low",
  other: "low",
};

/** Чем меньше число, тем срочнее. Игроки без оценки идут последними. */
export const levelRank = (level: PriorityLevel | null) =>
  level === null ? PRIORITY_LEVELS.length : PRIORITY_LEVELS.indexOf(level);

interface Amounts {
  pendingWithdrawalUsd: number | null;
  deposits30dUsd: number | null;
  depositsPrev30dUsd: number | null;
}

/** Сумма под риском. */
export function amountAtRisk({ pendingWithdrawalUsd, deposits30dUsd, depositsPrev30dUsd }: Amounts) {
  if (pendingWithdrawalUsd) return { amountUsd: pendingWithdrawalUsd, amountKind: "pending_withdrawal" as const };
  if (deposits30dUsd === null && depositsPrev30dUsd === null) return { amountUsd: null, amountKind: null };
  return { amountUsd: Math.max(deposits30dUsd ?? 0, depositsPrev30dUsd ?? 0), amountKind: "deposits" as const };
}

interface Sortable {
  playerId: string;
  level: PriorityLevel | null;
  amountUsd: number | null;
  /** Время последнего сообщения, мс. null — переписки нет. */
  lastMessageTime: number | null;
}

/** Уровень, затем большая сумма, затем более давнее сообщение. Неизвестное — в конце своей группы. */
export function compareUrgency(a: Sortable, b: Sortable): number {
  return (
    levelRank(a.level) - levelRank(b.level) ||
    (b.amountUsd ?? -1) - (a.amountUsd ?? -1) ||
    (a.lastMessageTime ?? Number.MAX_VALUE) - (b.lastMessageTime ?? Number.MAX_VALUE) ||
    (a.playerId < b.playerId ? -1 : 1)
  );
}
