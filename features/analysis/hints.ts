import type {
  Department,
  NoteCategory,
  NoteKind,
  ReplyStatus,
  SituationType,
} from "@/shared/server/generated/prisma/enums";
import { DEPARTMENTS, SITUATIONS } from "./criteria";
import type { RestrictionReason } from "./server/safety";

export const situationHint = (type: SituationType) => `Что AI нашёл в переписке: ${SITUATIONS[type]}.`;

export const departmentHint = (department: Department) => `Чем занимается отдел: ${DEPARTMENTS[department]}.`;

export const REPLY_STATUS_HINTS: Record<ReplyStatus, string> = {
  needs_reply: "По оценке AI, игрок ждёт ответа.",
  needs_follow_up: "По оценке AI, к игроку нужно вернуться позже, например с обещанным результатом.",
  no_action: "По оценке AI, отвечать игроку сейчас не нужно.",
};

export const RESTRICTION_HINTS: Record<RestrictionReason, string> = {
  self_excluded: "В профиле указано самоисключение: игрок сам закрыл себе доступ к игре. Варианты ответа ему не предлагаются.",
  limit_set: "В профиле указано, что на аккаунте действует лимит.",
  stop_or_limit_request: "AI нашёл в переписке просьбу остановиться, закрыть аккаунт или поставить лимит.",
  return_to_play: "Желание вернуться не отменяет прежнюю просьбу остановиться: сначала решение принимает отдел ответственной игры.",
  gambling_risk: "AI нашёл в переписке признаки проблемной игры, например попытку отыграться или сожаление о потерях.",
  frequent_small_deposits: "Игрок стал вносить деньги заметно чаще, но меньшими суммами. Это может быть признаком проблемной игры.",
};

export const NOTE_KIND_HINTS: Record<NoteKind, string> = {
  issue: "AI считает, что менеджер мог ответить лучше.",
  strength: "AI считает, что менеджер ответил хорошо и это стоит повторять.",
};

export const NOTE_CATEGORY_HINTS: Record<NoteCategory, string> = {
  clarity: "Насколько ответ понятный и конкретный.",
  tone: "Насколько вежливо и уместно общался менеджер.",
  speed: "Как быстро менеджер ответил игроку.",
  follow_through: "Довёл ли менеджер вопрос до результата и выполнил ли обещанное.",
  responsible_play: "Не подталкивал ли менеджер к игре и учёл ли признаки риска и просьбы остановиться.",
  personalization: "Учёл ли менеджер особенности и историю этого игрока.",
  other: "Замечание не подходит к остальным темам.",
};
