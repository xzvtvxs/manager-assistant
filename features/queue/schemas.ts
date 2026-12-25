import { z } from "zod";
import { PRIORITY_LEVELS } from "@/features/signals/criteria";

/** Пустой параметр означает «без фильтра». */
const optional = (value: unknown) => value || undefined;

export const queueFiltersSchema = z.object({
  manager: z.preprocess(optional, z.string().optional()),
  level: z.preprocess(optional, z.enum(PRIORITY_LEVELS).optional()),
});
