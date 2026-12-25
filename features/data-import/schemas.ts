import { z } from "zod";

const requiredText = z.string().refine((value) => value.trim() !== "", "значение не должно быть пустым");
// Пробелы вокруг ID не являются частью ключа.
const id = requiredText.transform((value) => value.trim());

const messageSchema = z.strictObject({
  from: z.enum(["player", "manager"]),
  sent_at: z.iso.datetime({ local: true, offset: true }),
  text: requiredText,
});

const dialogSchema = z.strictObject({
  dialog_id: id,
  player_id: id,
  manager: requiredText,
  channel: requiredText,
  messages: z.array(messageSchema),
});

export const dialogsFileSchema = z.strictObject({
  generated_for: z.string().optional(),
  as_of: z.iso.date().optional(),
  dialogs: z.array(dialogSchema),
});

export type DialogsFile = z.infer<typeof dialogsFileSchema>;

const isEmpty = (value: string) => value.trim() === "";

const optionalText = z.string().transform((value) => (isEmpty(value) ? null : value));

const optionalDate = z.string().transform((value, ctx) => {
  if (isEmpty(value)) return null;
  const date = value.trim();
  if (z.iso.date().safeParse(date).success) return date;
  ctx.addIssue({ code: "custom", message: "ожидается существующая дата в формате ГГГГ-ММ-ДД" });
  return z.NEVER;
});

const optionalAmount = z.string().transform((value, ctx) => {
  if (isEmpty(value)) return null;
  const amount = /^\d+(\.\d+)?$/.test(value.trim()) ? Number(value) : NaN;
  if (Number.isFinite(amount)) return amount;
  ctx.addIssue({ code: "custom", message: "ожидается число не меньше нуля" });
  return z.NEVER;
});

const MAX_COUNT = 2_147_483_647;

const optionalCount = z.string().transform((value, ctx) => {
  if (isEmpty(value)) return null;
  const count = /^\d+$/.test(value.trim()) ? Number(value) : NaN;
  if (count <= MAX_COUNT) return count;
  ctx.addIssue({ code: "custom", message: "ожидается целое число не меньше нуля" });
  return z.NEVER;
});

/** Ключи — ровно те колонки, которые должны быть в players.csv. */
export const playerRowSchema = z.strictObject({
  player_id: id,
  brand: optionalText,
  geo: optionalText,
  language: optionalText,
  status: optionalText,
  manager: optionalText,
  vip_since: optionalDate,
  account_status: optionalText,
  deposits_30d_usd: optionalAmount,
  deposits_30d_count: optionalCount,
  deposits_prev_30d_usd: optionalAmount,
  deposits_prev_30d_count: optionalCount,
  last_deposit_at: optionalDate,
  failed_deposits_7d: optionalCount,
  withdrawals_30d_usd: optionalAmount,
  last_withdrawal_at: optionalDate,
  pending_withdrawal_usd: optionalAmount,
  bonuses_30d_usd: optionalAmount,
  bonuses_30d_count: optionalCount,
  last_login_at: optionalDate,
  birthday: optionalDate,
  favorite_game: optionalText,
});

export type PlayerRow = z.infer<typeof playerRowSchema>;

const TYPE_NAMES: Record<string, string> = { string: "строка", array: "массив", object: "объект" };

/** Русские тексты для стандартных ошибок zod. */
export const describeIssue: z.core.$ZodErrorMap = (issue) => {
  if (issue.input === undefined && issue.code !== "unrecognized_keys") return "обязательное поле отсутствует";
  switch (issue.code) {
    case "invalid_type":
      return `неверный тип, ожидается ${TYPE_NAMES[issue.expected] ?? issue.expected}`;
    case "unrecognized_keys":
      return `неизвестные поля: ${issue.keys.join(", ")}`;
    case "invalid_value":
      return `допустимые значения: ${issue.values.join(", ")}`;
    case "invalid_format":
      return issue.format === "date"
        ? "ожидается существующая дата в формате ГГГГ-ММ-ДД"
        : "ожидаются дата и время ISO 8601, например 2026-11-17T21:40:00";
    default:
      return "недопустимое значение";
  }
};
