/** Уровни срочности от самого высокого к самому низкому. */
export const PRIORITY_LEVELS = ["critical", "high", "medium", "low"] as const;
export type PriorityLevel = (typeof PRIORITY_LEVELS)[number];

export const LEVEL_TITLES: Record<PriorityLevel, string> = {
  critical: "Критичный",
  high: "Высокий",
  medium: "Средний",
  low: "Низкий",
};

export type SignalRule =
  | "frequent_small_deposits"
  | "pending_withdrawal"
  | "failed_deposits"
  | "deposit_drop"
  | "pre_vip_growth"
  | "birthday";

/** Пороги — допущение MVP, в ТЗ их нет. Описание правил — в PLAN.md, этап 5. */
export const SIGNAL_THRESHOLDS = {
  frequentDeposits: { minCount: 10, countGrowth: 2 },
  failedDeposits: { minCount: 3 },
  depositDrop: { minPreviousUsd: 1_000, minDropShare: 0.5 },
  preVipGrowth: { sumGrowth: 2 },
  birthday: { daysAhead: 3 },
};

/** Сигнал — повод проверить, а не вывод об игроке. Поэтому `check` не советует бонусы и депозиты. */
export const SIGNALS: Record<SignalRule, { level: PriorityLevel; title: string; check: string }> = {
  frequent_small_deposits: {
    level: "high",
    title: "Частые мелкие депозиты",
    check: "Проверить признаки проблемной игры. Бонусы и депозиты не предлагать",
  },
  pending_withdrawal: {
    level: "high",
    title: "Ожидающий вывод",
    check: "Уточнить статус вывода в платёжном отделе",
  },
  failed_deposits: {
    level: "medium",
    title: "Неудачные депозиты",
    check: "Уточнить причину отказов в платёжном отделе",
  },
  deposit_drop: {
    level: "medium",
    title: "Падение депозитов",
    check: "Проверить, нет ли нерешённой проблемы и не просил ли игрок паузу",
  },
  pre_vip_growth: {
    level: "low",
    title: "Рост pre-VIP",
    check: "Проверить активность и признаки риска, затем обсудить статус с тимлидом",
  },
  birthday: {
    level: "low",
    title: "День рождения",
    check: "Проверить, нет ли ограничений на аккаунте и отказа от рассылки. Если нет, поздравить",
  },
};
