import { z } from "zod";
import {
  Department,
  NoteCategory,
  NoteKind,
  ReplyStatus,
  SituationStatus,
  SituationType,
  StepKind,
} from "@/shared/server/generated/prisma/enums";

const text = z.string().refine((value) => value.trim() !== "", "пустой текст");

/** Контракт ответа модели из docs/evaluation-criteria.md. */
export const analysisSchema = z.strictObject({
  summary: text,
  reply_status: z.enum(ReplyStatus),
  situations: z.array(
    z.strictObject({
      type: z.enum(SituationType),
      status: z.enum(SituationStatus),
      summary: text,
      evidence_message_ids: z.array(z.string()),
    }),
  ),
  reply_options: z.array(z.strictObject({ approach: text, text })).max(3),
  action_plan: z.array(
    z
      .strictObject({
        kind: z.enum(StepKind),
        text,
        department: z.enum(Department).nullable(),
        handoff_text: z.string().nullable(),
      })
      .refine((step) => step.kind !== "handoff" || (step.department && step.handoff_text?.trim()), {
        message: "для передачи нужны отдел и текст",
      }),
  ),
  quality_notes: z.array(
    z.strictObject({
      kind: z.enum(NoteKind),
      category: z.enum(NoteCategory),
      summary: text,
      explanation: text,
      evidence_message_ids: z.array(z.string()),
    }),
  ),
});

export type AnalysisOutput = z.infer<typeof analysisSchema>;

/** Пакетный анализ. Без списка анализируются все новые, устаревшие и неудачные диалоги. */
export const batchSchema = z.object({ dialogIds: z.array(z.string()).optional() });
