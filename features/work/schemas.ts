import { z } from "zod";
import { SIGNALS, type SignalRule } from "@/features/signals/criteria";
import { Department, HandoffStatus, StepStatus } from "@/shared/server/generated/prisma/enums";

const text = z.string().trim().min(1).max(5_000);

export const stepUpdateSchema = z.strictObject({ status: z.enum(StepStatus) });

export const replyUseSchema = z.strictObject({ text });

/** Передача по шагу плана или напрямую по игроку, например по сигналу профиля. */
export const newHandoffSchema = z.union([
  z.strictObject({ stepId: z.number().int().positive(), department: z.enum(Department), text }),
  z.strictObject({ playerId: z.string().min(1), department: z.enum(Department), text }),
]);

export const handoffUpdateSchema = z
  .strictObject({
    status: z.enum(HandoffStatus),
    /** null убирает срок. */
    dueDate: z.iso.date().nullable(),
    /** Ответ отдела. null убирает его. */
    response: text.nullable(),
  })
  .partial()
  .refine((update) => Object.keys(update).length > 0);

export const signalCheckSchema = z.strictObject({
  playerId: z.string().min(1),
  rule: z.enum(Object.keys(SIGNALS) as [SignalRule, ...SignalRule[]]),
  /** Данные, которые видел менеджер. */
  fingerprint: z.string(),
  status: z.enum(StepStatus),
});

export type HandoffUpdate = z.infer<typeof handoffUpdateSchema>;
export type NewHandoff = z.infer<typeof newHandoffSchema>;
export type SignalCheckInput = z.infer<typeof signalCheckSchema>;
