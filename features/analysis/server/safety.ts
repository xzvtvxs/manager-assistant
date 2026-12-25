import "server-only";
import { hasFrequentSmallDeposits } from "@/features/signals/rules";
import type { Player } from "@/shared/server/generated/prisma/client";
import type { Department, SituationStatus, SituationType, StepKind } from "@/shared/server/generated/prisma/enums";
import { SAFE_REPLIES, SAFE_STEPS } from "../safe-content";
import type { AnalysisOutput } from "../schemas";

export type RestrictionReason =
  | "self_excluded"
  | "limit_set"
  | "stop_or_limit_request"
  | "return_to_play"
  | "gambling_risk"
  | "frequent_small_deposits";

type SafetyPlayer = Pick<
  Player,
  | "language"
  | "accountStatus"
  | "deposits30dUsd"
  | "deposits30dCount"
  | "depositsPrev30dUsd"
  | "depositsPrev30dCount"
>;

/** Почему включён режим ограничения. Пустой список — режим выключен. Решённые ситуации тоже учитываются. */
export function restrictionReasons(
  player: SafetyPlayer,
  situations: { type: SituationType }[],
): RestrictionReason[] {
  const accountStatus = player.accountStatus?.trim();
  const has = (type: SituationType) => situations.some((situation) => situation.type === type);
  return [
    ...(accountStatus === "self_excluded" || accountStatus === "limit_set" ? [accountStatus] : []),
    ...(has("stop_or_limit_request") ? ["stop_or_limit_request" as const] : []),
    // Желание вернуться не снимает ограничение: решает отдел ответственной игры.
    ...(has("return_to_play") ? ["return_to_play" as const] : []),
    ...(has("gambling_risk") ? ["gambling_risk" as const] : []),
    ...(hasFrequentSmallDeposits(player) ? ["frequent_small_deposits" as const] : []),
  ] as RestrictionReason[];
}

const UNKNOWN_PLAYER: SafetyPlayer = {
  language: null,
  accountStatus: null,
  deposits30dUsd: null,
  deposits30dCount: null,
  depositsPrev30dUsd: null,
  depositsPrev30dCount: null,
};

/**
 * Сохранённые ответы и план могли появиться до ограничения: профиль изменился или риск найден в другом диалоге.
 * Тогда в них может быть бонус, поэтому показывать их нельзя.
 */
export function isAdviceUnsafe(
  player: SafetyPlayer,
  restrictions: RestrictionReason[],
  runSituations: { type: SituationType }[],
  isOutdated: boolean,
): boolean {
  if (restrictions.length === 0) return false;
  if (isOutdated && restrictions.includes("self_excluded")) return true;
  // Прежний профиль устаревшего анализа не сохранён, поэтому полагаться можно только на его ситуации.
  return restrictionReasons(isOutdated ? UNKNOWN_PLAYER : player, runSituations).length === 0;
}

export interface SafeReply {
  approach: string;
  text: string;
  isSafeTemplate: boolean;
}

export interface SafeStep {
  kind: StepKind;
  text: string;
  department: Department | null;
  handoffText: string | null;
}

export interface Recommendations {
  replies: SafeReply[];
  steps: SafeStep[];
}

/** Вопросы, которые нельзя потерять, когда план AI заменён готовым. */
const ISSUE_DEPARTMENTS: Partial<Record<SituationType, Department>> = {
  payment_problem: "payments",
  account_rules: "risk_compliance",
  broken_promise: "team_lead",
};

const step = (kind: StepKind, text: string): SafeStep => ({ kind, text, department: null, handoffText: null });

const handoff = (text: string, department: Department, handoffText: string): SafeStep => ({
  kind: "handoff",
  text,
  department,
  handoffText,
});

const sentence = (text: string) => `${text.trim().replace(/\.$/, "")}.`;

function template(key: keyof typeof SAFE_REPLIES, language: "ru" | "en"): SafeReply {
  return { approach: SAFE_REPLIES[key].approach, text: SAFE_REPLIES[key][language], isSafeTemplate: true };
}

/** Есть ли в тексте слова, по которым виден язык. «ID 78234», «USDT» и эмодзи не считаются. */
const hasWords = (text: string) => /[А-ЯЁ]|\p{Ll}|\p{Lu}{2,}\s+\p{Lu}{2,}/u.test(text);

/** Язык последнего сообщения игрока, в котором есть слова. Если таких нет — язык профиля. Шаблоны есть на двух языках. */
function replyLanguage(player: SafetyPlayer, playerTexts: string[]): "ru" | "en" {
  const last = playerTexts.findLast(hasWords);
  return (last === undefined ? player.language === "ru" : /[а-яё]/i.test(last)) ? "ru" : "en";
}

/**
 * Решает, что увидит менеджер. При ограничении и отписке текст и план AI не используются совсем:
 * запрет держится на коде, а не на послушности модели.
 */
export function applySafetyRules(
  output: AnalysisOutput,
  player: SafetyPlayer,
  playerTexts: string[],
): Recommendations {
  const reasons = restrictionReasons(player, output.situations);
  const optedOut = output.situations.some(({ type }) => type === "opt_out");

  if (reasons.length === 0 && !optedOut) {
    return {
      replies: output.reply_options.map((option) => ({ ...option, isSafeTemplate: false })),
      steps: output.action_plan.map(({ kind, text, department, handoff_text }) =>
        kind === "handoff" ? { kind, text, department, handoffText: handoff_text } : step(kind, text),
      ),
    };
  }

  const isOpen = (type: SituationType, status: SituationStatus = "open") =>
    output.situations.some((situation) => situation.type === type && situation.status === status);
  const openSituations = output.situations.filter(({ status }) => status === "open");
  const needsAction = output.reply_status !== "no_action" || openSituations.length > 0;
  const issueSteps = openSituations.flatMap(({ type, summary }) => {
    const department = ISSUE_DEPARTMENTS[type];
    return department ? [handoff(SAFE_STEPS.handoffIssue, department, `${sentence(summary)} Уточнить: статус и срок решения.`)] : [];
  });
  // Игрок передумал: подтверждать блокировку в ответ на это сообщение уже нельзя.
  const wantsReturn = isOpen("return_to_play");
  const stopRequested = isOpen("stop_or_limit_request") && !wantsReturn;
  // Без ответа здесь обычно остаётся просьба остановиться или дать бонус. «Уточняю ваш вопрос» на неё не годится.
  const hasIssue =
    issueSteps.length > 0 || (!stopRequested && !wantsReturn && !isOpen("gambling_risk") && isOpen("unanswered_request"));

  if (reasons.includes("self_excluded")) {
    return { replies: [], steps: [step("check", SAFE_STEPS.selfExcluded), ...issueSteps] };
  }

  const language = replyLanguage(player, playerTexts);

  if (reasons.length === 0) {
    if (!needsAction) return { replies: [], steps: [step("check", SAFE_STEPS.optOut)] };
    return {
      replies: [template("optOut", language)],
      steps: [step("check", SAFE_STEPS.optOut), step("reply", SAFE_STEPS.reply), ...issueSteps],
    };
  }

  const promoSteps = [step("check", SAFE_STEPS.noPromo)];
  if (!needsAction) {
    const limited = reasons.includes("limit_set") || reasons.includes("stop_or_limit_request");
    return { replies: [], steps: [...promoSteps, ...(limited ? [step("check", SAFE_STEPS.limitActive)] : [])] };
  }

  const replies = [
    ...(wantsReturn ? [template("returnToPlay", language), template("returnCheckIn", language)] : []),
    ...(stopRequested ? [template("stop", language)] : []),
    ...(hasIssue ? [template("issue", language)] : []),
    ...(stopRequested || wantsReturn ? [] : [template("care", language), template("pause", language)]),
  ];
  return {
    replies,
    steps: [
      ...promoSteps,
      ...(wantsReturn ? [step("check", SAFE_STEPS.returnToPlay)] : []),
      handoff(
        wantsReturn ? SAFE_STEPS.handoffReturn : SAFE_STEPS.handoffResponsible,
        "responsible_gaming",
        `${sentence(output.summary)} Уточнить: ${
          wantsReturn ? "была ли оформлена блокировка, можно ли игроку продолжать" : "какие меры нужны"
        } и кто сообщит об этом игроку.`,
      ),
      step("reply", SAFE_STEPS.reply),
      ...issueSteps,
      step("follow_up", SAFE_STEPS.followUp),
    ],
  };
}
