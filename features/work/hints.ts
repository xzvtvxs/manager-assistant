import type { StepKind } from "@/shared/server/generated/prisma/enums";

export const STEP_KIND_HINTS: Record<StepKind, string> = {
  reply: "Нужно написать игроку. Готовые варианты — на вкладке «Ответ».",
  check: "Нужно что-то проверить самому, писать игроку для этого не обязательно.",
  handoff: "Вопрос решает другой отдел: проверьте текст и создайте передачу.",
  follow_up: "Нужно вернуться к игроку позже и убедиться, что вопрос закрыт.",
};
