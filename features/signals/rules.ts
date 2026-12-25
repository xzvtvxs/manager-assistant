import type { Player } from "@/shared/server/generated/prisma/client";
import { SIGNAL_THRESHOLDS, SIGNALS, type PriorityLevel, type SignalRule } from "./criteria";

type DepositStats = Pick<
  Player,
  "deposits30dUsd" | "deposits30dCount" | "depositsPrev30dUsd" | "depositsPrev30dCount"
>;

export type SignalPlayer = DepositStats &
  Pick<Player, "status" | "pendingWithdrawalUsd" | "failedDeposits7d" | "birthday">;

export interface Signal {
  rule: SignalRule;
  level: PriorityLevel;
  /** Факты из профиля, на которых сработало правило. */
  facts: string;
  /** Данные, по которым сработало правило. Если они изменились, прежняя отметка о проверке не действует. */
  fingerprint: string;
}

/** От 10 депозитов, их число выросло от 2 раз, а средняя сумма снизилась. Включает запрет на бонусы. */
export function hasFrequentSmallDeposits(player: DepositStats): boolean {
  const { deposits30dUsd: sum, deposits30dCount: count, depositsPrev30dUsd: prevSum, depositsPrev30dCount: prevCount } = player;
  if (sum === null || count === null || prevSum === null || !prevCount) return false;
  const { minCount, countGrowth } = SIGNAL_THRESHOLDS.frequentDeposits;
  return count >= minCount && count >= prevCount * countGrowth && sum / count < prevSum / prevCount;
}

const usd = (value: number) => `$${value.toLocaleString("ru-RU", { maximumFractionDigits: 2 })}`;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Ближайший день рождения в пределах порога, YYYY-MM-DD. 29 февраля в обычный год отмечается 28-го. */
function upcomingBirthday(birthday: string, asOf: string): string | null {
  for (let days = 0; days <= SIGNAL_THRESHOLDS.birthday.daysAhead; days++) {
    const date = new Date(Date.parse(asOf) + days * DAY_MS).toISOString().slice(0, 10);
    const nextDay = new Date(Date.parse(date) + DAY_MS).toISOString().slice(5, 10);
    const leapBirthday = birthday.endsWith("-02-29") && date.endsWith("-02-28") && nextDay === "03-01";
    if (date.slice(5) === birthday.slice(5) || leapBirthday) return date;
  }
  return null;
}

/** Сигналы профиля. Неизвестное значение не считается нулём: правило по нему не срабатывает. */
export function profileSignals(player: SignalPlayer, asOf: string): Signal[] {
  const {
    deposits30dUsd: sum,
    deposits30dCount: count,
    depositsPrev30dUsd: prevSum,
    depositsPrev30dCount: prevCount,
    pendingWithdrawalUsd: pending,
    failedDeposits7d: failed,
  } = player;
  const signals: Signal[] = [];
  const add = (rule: SignalRule, facts: string, data: unknown[]) =>
    signals.push({ rule, level: SIGNALS[rule].level, facts, fingerprint: JSON.stringify(data) });

  if (hasFrequentSmallDeposits(player)) {
    add(
      "frequent_small_deposits",
      `Депозитов за 30 дней: ${count}, ранее ${prevCount}. Средняя сумма снизилась с ${usd(prevSum! / prevCount!)} до ${usd(sum! / count!)}`,
      [sum, count, prevSum, prevCount],
    );
  }
  if (pending !== null && pending > 0) {
    add("pending_withdrawal", `Ожидает вывода: ${usd(pending)}`, [pending]);
  }
  if (failed !== null && failed >= SIGNAL_THRESHOLDS.failedDeposits.minCount) {
    add("failed_deposits", `Неудачных депозитов за 7 дней: ${failed}`, [failed]);
  }
  if (sum !== null && prevSum !== null) {
    const change = `Депозиты за 30 дней: ${usd(sum)}, ранее ${usd(prevSum)}`;
    const { minPreviousUsd, minDropShare } = SIGNAL_THRESHOLDS.depositDrop;
    if (prevSum >= minPreviousUsd && sum <= prevSum * (1 - minDropShare)) {
      add("deposit_drop", change, [sum, prevSum]);
    }
    const isPreVip = player.status?.trim() === "pre-VIP";
    if (isPreVip && prevSum > 0 && sum >= prevSum * SIGNAL_THRESHOLDS.preVipGrowth.sumGrowth) {
      add("pre_vip_growth", change, [sum, prevSum]);
    }
  }
  const birthday = player.birthday && upcomingBirthday(player.birthday, asOf);
  if (birthday) {
    const [, month, day] = birthday.split("-");
    add("birthday", `День рождения ${day}.${month}`, [birthday]);
  }
  return signals;
}
