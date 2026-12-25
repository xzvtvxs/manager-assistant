import type { Department, NoteCategory, NoteKind, ReplyStatus, SituationType } from "@/shared/server/generated/prisma/enums";
import type { RestrictionReason } from "./server/safety";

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
  return_to_play: "после просьбы остановиться или поставить лимит игрок передумал и хочет снова играть",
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

/** Короткие названия для интерфейса. Описания выше уходят в промпт. */
export const DEPARTMENT_TITLES: Record<Department, string> = {
  payments: "Платёжный отдел",
  verification: "Верификация",
  support: "Поддержка",
  responsible_gaming: "Ответственная игра",
  risk_compliance: "Риски и комплаенс",
  team_lead: "Тимлид",
};

export const SITUATION_TITLES: Record<SituationType, string> = {
  stop_or_limit_request: "Просьба остановиться или поставить лимит",
  return_to_play: "Передумал и хочет снова играть",
  gambling_risk: "Признаки проблемной игры",
  payment_problem: "Проблема с деньгами",
  churn_threat: "Угроза ухода",
  account_rules: "Правила аккаунта",
  broken_promise: "Невыполненное обещание",
  unanswered_request: "Запрос без ответа",
  opt_out: "Отказ от рассылки",
  engagement: "Удержание и общение",
  other: "Другое",
};

export const REPLY_STATUS_TITLES: Record<ReplyStatus, string> = {
  needs_reply: "Нужен ответ",
  needs_follow_up: "Нужно вернуться к игроку",
  no_action: "Действий не требуется",
};

export const NOTE_KIND_TITLES: Record<NoteKind, string> = {
  issue: "Замечание",
  strength: "Удачный пример",
};

export const NOTE_CATEGORY_TITLES: Record<NoteCategory, string> = {
  clarity: "Ясность",
  tone: "Тон",
  speed: "Скорость",
  follow_through: "Доведение до конца",
  responsible_play: "Ответственная игра",
  personalization: "Личный подход",
  other: "Другое",
};

export const RESTRICTION_TITLES: Record<RestrictionReason, string> = {
  self_excluded: "игрок самоисключён",
  limit_set: "на аккаунте стоит лимит",
  stop_or_limit_request: "игрок просил остановиться или поставить лимит",
  return_to_play: "игрок передумал после просьбы остановиться",
  gambling_risk: "признаки проблемной игры",
  frequent_small_deposits: "частые мелкие депозиты",
};
