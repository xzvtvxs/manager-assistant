import { z } from "zod";

const text = z.string().trim().min(1).max(1_000);
const dueDate = z.iso.date();

/** Напоминание по шагу плана закрывает этот шаг. Без шага оно относится к игроку. */
export const newReminderSchema = z.union([
  z.strictObject({ stepId: z.number().int().positive(), text, dueDate }),
  z.strictObject({ playerId: z.string().min(1), text, dueDate }),
]);

export const reminderUpdateSchema = z
  .strictObject({ isDone: z.boolean(), dueDate })
  .partial()
  .refine((update) => Object.keys(update).length > 0);

export type NewReminder = z.infer<typeof newReminderSchema>;
export type ReminderUpdate = z.infer<typeof reminderUpdateSchema>;
