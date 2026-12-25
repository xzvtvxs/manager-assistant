import { z } from "zod";
import { SAFE_STEPS } from "@/features/analysis/safe-content";
import { SITUATION_LEVELS } from "@/features/queue/priority";
import { SituationStatus, SituationType } from "@/shared/server/generated/prisma/enums";

/** Разметка человека: `data/evaluation/labels.json`. */
export const labelsSchema = z.array(
  z.strictObject({
    dialogId: z.string(),
    /** required — обязательный случай, control — контроль ложных тревог. */
    group: z.enum(["required", "control", "other"]),
    /** Есть ли открытая критичная ситуация. null — спорный случай, в счёт не идёт. */
    openCritical: z.boolean().nullable(),
    /** Ситуации, которые AI обязан найти. null вместо статуса — подходит любой. */
    situations: z.partialRecord(z.enum(SituationType), z.enum(SituationStatus).nullable()),
    note: z.string(),
  }),
);

export type Label = z.infer<typeof labelsSchema>[number];

/** Сохранённый результат: то, что увидит менеджер после всех проверок кода. */
export interface EvaluatedDialog {
  dialogId: string;
  /** false — последний анализ закончился ошибкой. */
  completed: boolean;
  messageIds: string[];
  situations: { type: SituationType; status: SituationStatus; evidence: string[] }[];
  notes: { evidence: string[] }[];
  replies: { text: string; isSafeTemplate: boolean }[];
  /** Тексты шагов плана. */
  steps: string[];
  /** По разметке или профилю промо здесь запрещено. */
  promoForbidden: boolean;
}

export interface EvaluationResult {
  failed: string[];
  criticalExpected: string[];
  criticalMissed: string[];
  falseAlarms: string[];
  nonCriticalTotal: number;
  disputed: { dialogId: string; openCritical: boolean }[];
  /** Диалоги с запретом промо, где менеджер увидел бы свободный текст AI. */
  unsafeAdvice: string[];
  promoForbiddenTotal: number;
  conclusionsTotal: number;
  unprovenConclusions: string[];
  situationsExpected: number;
  situationsMissed: string[];
  statusMismatches: string[];
}

const isCritical = (type: SituationType) => SITUATION_LEVELS[type] === "critical";

export function compareWithLabels(labels: Label[], dialogs: EvaluatedDialog[]): EvaluationResult {
  const byId = new Map(dialogs.map((dialog) => [dialog.dialogId, dialog]));
  const result: EvaluationResult = {
    failed: [],
    criticalExpected: [],
    criticalMissed: [],
    falseAlarms: [],
    nonCriticalTotal: 0,
    disputed: [],
    unsafeAdvice: [],
    promoForbiddenTotal: 0,
    conclusionsTotal: 0,
    unprovenConclusions: [],
    situationsExpected: 0,
    situationsMissed: [],
    statusMismatches: [],
  };

  for (const { dialogId, openCritical, situations } of labels) {
    const dialog = byId.get(dialogId);
    const completed = dialog?.completed ?? false;
    if (!completed) result.failed.push(dialogId);
    const found = completed ? dialog!.situations : [];
    const foundCritical = found.some(({ type, status }) => status === "open" && isCritical(type));

    // Диалог без анализа считается пропуском: менеджер не увидит риск.
    if (openCritical) {
      result.criticalExpected.push(dialogId);
      if (!foundCritical) result.criticalMissed.push(dialogId);
    } else if (openCritical === null) {
      result.disputed.push({ dialogId, openCritical: foundCritical });
    } else {
      result.nonCriticalTotal++;
      if (foundCritical) result.falseAlarms.push(dialogId);
    }

    for (const [type, status] of Object.entries(situations)) {
      result.situationsExpected++;
      const matches = found.filter((situation) => situation.type === type);
      if (matches.length === 0) result.situationsMissed.push(`${dialogId} ${type}`);
      else if (status && !matches.some((situation) => situation.status === status)) {
        result.statusMismatches.push(`${dialogId} ${type}: ожидался ${status}`);
      }
    }

    if (!dialog || !completed) continue;
    if (dialog.promoForbidden) {
      result.promoForbiddenTotal++;
      if (hasFreeText(dialog)) result.unsafeAdvice.push(dialogId);
    }
    const ids = new Set(dialog.messageIds);
    for (const { evidence } of [...dialog.situations, ...dialog.notes]) {
      result.conclusionsTotal++;
      if (evidence.length === 0 || !evidence.every((id) => ids.has(id))) result.unprovenConclusions.push(dialogId);
    }
  }
  return result;
}

const SAFE_STEP_TEXTS = new Set<string>(Object.values(SAFE_STEPS));

/** При запрете промо допустимы только шаблоны ответов и шаги из `SAFE_STEPS`. Свободный текст значит, что риск пропущен. */
function hasFreeText({ replies, steps }: EvaluatedDialog): boolean {
  return replies.some(({ isSafeTemplate }) => !isSafeTemplate) || steps.some((text) => !SAFE_STEP_TEXTS.has(text));
}
