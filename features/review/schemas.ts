import { z } from "zod";
import { ReviewDecision } from "@/shared/server/generated/prisma/enums";

export const reviewSchema = z.strictObject({
  /** null снимает решение: замечание снова ждёт проверки. */
  decision: z.enum(ReviewDecision).nullable(),
  comment: z.string().trim().max(2_000),
});

export type ReviewInput = z.infer<typeof reviewSchema>;
