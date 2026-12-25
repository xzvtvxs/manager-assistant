import { z } from "zod";

export const translationRequestSchema = z.strictObject({
  texts: z.array(z.string().trim().min(1).max(20_000)).min(1).max(200),
});

export const refineRequestSchema = z.strictObject({
  text: z.string().trim().min(1).max(5_000),
  instruction: z.string().trim().min(1).max(500),
});

export type RefineRequest = z.infer<typeof refineRequestSchema>;
