import { z } from "zod";

export const ALIAS_MAX_LENGTH = 60;

/** Пустая строка и null убирают псевдоним. */
export const aliasUpdateSchema = z.strictObject({
  alias: z
    .string()
    .trim()
    .max(ALIAS_MAX_LENGTH)
    .nullable()
    .transform((value) => value || null),
});
