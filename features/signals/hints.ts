import { SIGNAL_THRESHOLDS, type PriorityLevel, type SignalRule } from "./criteria";

const { frequentDeposits, failedDeposits, depositDrop, birthday, preVipGrowth } = SIGNAL_THRESHOLDS;
const LEVEL_SOURCE = "Уровень зависит от типа ситуации или сигнала.";

export const LEVEL_HINTS: Record<PriorityLevel, string> = {
  critical: `Самая высокая срочность: такие случаи стоят в очереди первыми. ${LEVEL_SOURCE}`,
  high: `Высокая срочность: займитесь сразу после критичных случаев. ${LEVEL_SOURCE}`,
  medium: `Средняя срочность: разберите после критичных и высоких. ${LEVEL_SOURCE}`,
  low: `Низкая срочность: может подождать, пока есть дела важнее. ${LEVEL_SOURCE}`,
};

/** Когда срабатывает правило. */
export const SIGNAL_HINTS: Record<SignalRule, string> = {
  frequent_small_deposits: `За 30 дней не меньше ${frequentDeposits.minCount} депозитов, их число выросло минимум в ${frequentDeposits.countGrowth} раза, а средняя сумма снизилась. Включает запрет на бонусы.`,
  pending_withdrawal: "В профиле есть деньги, которые игрок запросил на вывод, но ещё не получил.",
  failed_deposits: `За 7 дней не прошло ${failedDeposits.minCount} или больше депозитов.`,
  deposit_drop: `Сумма депозитов за 30 дней упала на ${depositDrop.minDropShare * 100}% или сильнее. Учитываются игроки, у которых раньше было от $${depositDrop.minPreviousUsd}.`,
  pre_vip_growth: `Игрок со статусом pre-VIP увеличил сумму депозитов за 30 дней минимум в ${preVipGrowth.sumGrowth} раза.`,
  birthday: `День рождения сегодня или в ближайшие ${birthday.daysAhead} дня.`,
};
