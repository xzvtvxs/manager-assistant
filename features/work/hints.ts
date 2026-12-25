import type { StepKind } from "@/shared/server/generated/prisma/enums";

export const STEP_KIND_HINTS: Record<StepKind, string> = {
  reply: "Напишите игроку. Готовые ответы — на вкладке «Ответ».",
  check: "Проверьте это сами. Писать игроку не обязательно.",
  handoff: "Здесь нужна помощь другого отдела. Проверьте текст и передайте вопрос.",
  follow_up: "Напишите игроку позже и убедитесь, что всё решилось.",
};
