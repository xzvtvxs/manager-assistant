import type { Department, SituationType } from "@/shared/server/generated/prisma/enums";

/** Сколько диалогов анализируется одновременно. */
export const ANALYSIS_CONCURRENCY = 8;

/** Список отделов — допущение MVP. Новый отдел также добавляется в enum Department схемы Prisma. */
export const DEPARTMENTS: Record<Department, string> = {
  payments: "депозиты и выводы",
  verification: "документы",
  support: "технические проблемы и жалобы на поддержку",
  responsible_gaming: "самоисключение, лимиты, признаки проблемной игры",
  risk_compliance: "общие аккаунты и карты, смена региона",
  team_lead: "нестандартные условия и конфликты",
};

export const SITUATIONS: Record<SituationType, string> = {
  stop_or_limit_request: "игрок просит остановиться, закрыть аккаунт или поставить лимит",
  gambling_risk:
    "попытка отыграться, сожаление о потерях, повторные просьбы бонуса после проигрыша, давление на игрока с лимитом",
  payment_problem: "проблема с депозитом, выводом или верификацией",
  churn_threat: "игрок уходит, недоволен или сравнивает с конкурентом",
  account_rules: "нужна проверка правил: общий аккаунт или карта, смена региона",
  broken_promise: "обещанное менеджером не подтверждено, игрок напоминает",
  unanswered_request: "вопрос остался без ответа или ответ неконкретен",
  opt_out: "игрок просит не присылать рассылки",
  engagement: "удержание, знакомство, поздравление",
  other: "другая конкретная ситуация",
};
