import type { HandoffStatus, StepKind } from "@/shared/server/generated/prisma/enums";

export const STEP_KIND_TITLES: Record<StepKind, string> = {
  reply: "Ответ",
  check: "Проверка",
  handoff: "Передача",
  follow_up: "Вернуться позже",
};

export const HANDOFF_STATUS_TITLES: Record<HandoffStatus, string> = {
  open: "Открыта",
  in_progress: "В работе",
  resolved: "Решена",
};
