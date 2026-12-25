import { z } from "zod";

const text = z.string().trim().min(1).max(5_000);

export const newNoteSchema = z.strictObject({
  playerId: z.string().min(1),
  author: z.string().trim().min(1).max(200).nullable(),
  text,
});

export const noteUpdateSchema = z.strictObject({ text });

export type NewNote = z.infer<typeof newNoteSchema>;
