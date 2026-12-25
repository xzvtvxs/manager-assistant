import { SIGNAL_THRESHOLDS, type PriorityLevel, type SignalRule } from "./criteria";

const { frequentDeposits, failedDeposits, depositDrop, birthday, preVipGrowth } = SIGNAL_THRESHOLDS;

export const LEVEL_HINTS: Record<PriorityLevel, string> = {
  critical: `Самое срочное. Займитесь этим в первую очередь.`,
  high: `Срочно. Займитесь сразу после критичных.`,
  medium: `Не очень срочно. Займитесь, когда закончите с критичными и высокими.`,
  low: `Не срочно. Может подождать, пока есть дела важнее.`,
};

/** Когда срабатывает правило. */
export const SIGNAL_HINTS: Record<SignalRule, string> = {
  frequent_small_deposits: `Игрок стал пополнять счёт намного чаще, но меньшими суммами: от ${frequentDeposits.minCount} раз за 30 дней, минимум в ${frequentDeposits.countGrowth} раза чаще, чем раньше. Возможно, он теряет контроль над игрой, поэтому не предлагайте ему бонусы.`,
  pending_withdrawal: "Игрок запросил вывод денег, но ещё не получил их.",
  failed_deposits: `За последние 7 дней игрок ${failedDeposits.minCount} раза или больше не смог пополнить счёт.`,
  deposit_drop: `За последние 30 дней игрок внёс намного меньше, чем за предыдущие 30: минимум на ${depositDrop.minDropShare * 100}%. Проверяем только тех, кто раньше вносил от $${depositDrop.minPreviousUsd}.`,
  pre_vip_growth: `Игрок близок к статусу VIP и за последние 30 дней внёс минимум в ${preVipGrowth.sumGrowth} раза больше, чем за предыдущие 30.`,
  birthday: `У игрока день рождения сегодня или в ближайшие ${birthday.daysAhead} дня.`,
};
