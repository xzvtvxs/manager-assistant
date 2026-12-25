import { z } from "zod";

export const translationRequestSchema = z.strictObject({
  texts: z.array(z.string().trim().min(1).max(20_000)).min(1).max(200),
});

export const refineRequestSchema = z.strictObject({
  text: z.string().trim().min(1).max(5_000),
  instruction: z.string().trim().min(1).max(500),
});

/** Текст, который менеджер видит сейчас: новый должен от него отличаться. */
export const regenerateRequestSchema = refineRequestSchema.pick({ text: true });

/** Больше вариантов у одного анализа не бывает. */
export const MAX_REPLIES = 9;

export type RegenerateRequest = z.infer<typeof regenerateRequestSchema>;
/**
 * Что сделало обновление вариантов: replaced — написаны новые, analyzed — сначала обновлён разбор,
 * unchanged — действует ограничение, и готовые шаблоны уже соответствуют разбору.
 */
export interface RefreshResult {
  result: "replaced" | "analyzed" | "unchanged";
}

export type RefineRequest = z.infer<typeof refineRequestSchema>;
