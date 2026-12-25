import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test } from "vitest";
import { importData } from "@/features/data-import/server/import-data";
import { toCsv } from "@/features/mailings/csv";
import { renderText } from "@/features/mailings/render";
import { mailingSchema, type MailingInput } from "@/features/mailings/schemas";
import { deleteDraft, saveMailing, setSent } from "@/features/mailings/server/actions";
import { getAudience, getMailings } from "@/features/mailings/server/queries";
import { createDb } from "@/shared/server/db";
import { createTestDatabase } from "@/shared/tests/test-db";

let database: ReturnType<typeof createTestDatabase>;
let db: ReturnType<typeof createDb>;

beforeEach(async () => {
  database = createTestDatabase();
  db = createDb(database.url);
  await importData(db, {
    dialogs: readFileSync("public/dialogs.json"),
    players: readFileSync("public/players.csv"),
  });
});

afterEach(async () => {
  await db.$disconnect();
  database.remove();
});

// P1001 — русский язык, P1002 — английский.
const input = (patch: Partial<MailingInput> = {}): MailingInput => ({
  manager: null,
  textRu: "Привет! {игра} ждёт.",
  textEn: "Hi from {бренд}!",
  recipients: [
    { playerId: "P1001", channel: "telegram" },
    { playerId: "P1002", channel: "email" },
  ],
  isConfirmed: true,
  ...patch,
});
const mailings = async () => (await getMailings(db)).mailings;
const exclude = (id: string) => db.player.update({ where: { id }, data: { accountStatus: "self_excluded" } });

test("запрещено писать только самоисключённым", async () => {
  await db.player.update({ where: { id: "P1002" }, data: { accountStatus: "limit_set" } });
  const { players } = await getAudience(db);
  expect(players).toHaveLength(50);
  expect(players.filter(({ channel }) => channel === null)).toHaveLength(10);

  const forbidden = players.filter(({ isForbidden }) => isForbidden);
  expect(forbidden).toHaveLength(1);
  expect(players.find(({ playerId }) => playerId === "P1002")).toMatchObject({
    isForbidden: false,
    restrictions: ["limit_set"],
  });

  await saveMailing(db, null, input());
  for (const isConfirmed of [true, false]) {
    const recipients = [{ playerId: forbidden[0].playerId, channel: "email" as const }];
    await expect(saveMailing(db, null, input({ recipients, isConfirmed }))).rejects.toMatchObject({
      code: "self_excluded",
    });
  }
  expect(await mailings()).toHaveLength(1);
});

test("отказ от рассылки — предупреждение, а не запрет", async () => {
  const { playerId } = await db.dialog.findUniqueOrThrow({ where: { id: "D007" } });
  await db.analysisRun.create({
    data: {
      dialogId: "D007",
      status: "completed",
      inputFingerprint: "",
      model: "test",
      promptVersion: "1",
      situations: { create: { type: "opt_out", status: "open", summary: "Не писать" } },
    },
  });
  const player = (await getAudience(db)).players.find((item) => item.playerId === playerId);
  expect(player).toMatchObject({ hasOptedOut: true, isForbidden: false });
});

test("текст выбирается по языку, подстановки берутся из профиля", async () => {
  await saveMailing(db, null, input());
  const [{ recipients }] = await mailings();
  expect(recipients.map(({ text }) => text)).toEqual(["Привет! Gates of Zeus ждёт.", "Hi from MAPLE!"]);

  const player = { language: "ru", brand: null, manager: "Алина", favoriteGame: "$& {бренд}" };
  expect(renderText({ textRu: "{игра}", textEn: "" }, player)).toEqual({ text: "$& {бренд}", problems: [] });
  expect(renderText({ textRu: "{бренд} {имя}", textEn: "" }, player).problems).toEqual([
    "в профиле не указано: бренд",
    "неизвестная подстановка {имя}",
  ]);
  expect(renderText({ textRu: "Привет", textEn: " " }, { ...player, language: null }).problems).toEqual([
    "нет текста на английском",
  ]);
});

test("незаконченную рассылку можно сохранить, но не подтвердить", async () => {
  await expect(saveMailing(db, null, input({ textEn: "" }))).rejects.toMatchObject({ code: "text_incomplete" });
  await expect(saveMailing(db, null, input({ recipients: [] }))).rejects.toMatchObject({ code: "no_recipients" });
  expect(await mailings()).toEqual([]);

  const { id } = await saveMailing(db, null, input({ textEn: "", isConfirmed: false }));
  expect((await mailings())[0]).toMatchObject({ confirmedAt: null, recipients: [{ text: null }, { text: null }] });
  await expect(setSent(db, id, { playerIds: ["P1001"], isSent: true })).rejects.toMatchObject({ code: "mailing_draft" });

  // Неудачное подтверждение не теряет получателей черновика.
  await expect(saveMailing(db, id, input({ textEn: "" }))).rejects.toMatchObject({ code: "text_incomplete" });
  expect((await mailings())[0].recipients).toHaveLength(2);

  await saveMailing(db, id, input({ recipients: [{ playerId: "P1002", channel: "whatsapp" }] }));
  expect(await mailings()).toMatchObject([{ id, recipients: [{ playerId: "P1002", channel: "whatsapp" }] }]);
});

test("подтверждённая рассылка не меняется и не удаляется", async () => {
  const { id } = await saveMailing(db, null, input());
  await expect(saveMailing(db, id, input())).rejects.toMatchObject({ code: "mailing_confirmed" });
  await expect(deleteDraft(db, id)).rejects.toMatchObject({ code: "mailing_confirmed" });

  const draft = await saveMailing(db, null, input({ isConfirmed: false }));
  await deleteDraft(db, draft.id);
  await expect(deleteDraft(db, draft.id)).rejects.toMatchObject({ code: "not_found" });
  expect(await mailings()).toMatchObject([{ id }]);
});

test("отметка об отправке ставится, снимается и не меняет прежнее время", async () => {
  const { id } = await saveMailing(db, null, input());
  await setSent(db, id, { playerIds: ["P1001"], isSent: true });
  const first = (await mailings())[0].recipients[0].sentAt;
  expect(first).not.toBeNull();

  await setSent(db, id, { playerIds: ["P1001", "P1002"], isSent: true });
  const { recipients } = (await mailings())[0];
  expect(recipients[0].sentAt).toBe(first);
  expect(recipients[1].sentAt).not.toBeNull();

  await setSent(db, id, { playerIds: ["P1001"], isSent: false });
  expect((await mailings())[0].recipients[0].sentAt).toBeNull();
  await expect(setSent(db, id, { playerIds: ["P1003"], isSent: true })).rejects.toMatchObject({ code: "not_found" });
});

test("самоисключение после подготовки запрещает отправку", async () => {
  const { id } = await saveMailing(db, null, input());
  await exclude("P1001");
  await expect(setSent(db, id, { playerIds: ["P1001", "P1002"], isSent: true })).rejects.toMatchObject({
    code: "self_excluded",
  });
  const { recipients } = (await mailings())[0];
  expect(recipients).toMatchObject([
    { isForbidden: true, sentAt: null },
    { isForbidden: false, sentAt: null },
  ]);
});

test("повтор игрока и неизвестный канал отклоняются", () => {
  const recipient = { playerId: "P1001", channel: "telegram" };
  const isValid = (recipients: unknown[]) => mailingSchema.safeParse({ ...input(), recipients }).success;
  expect(isValid([recipient])).toBe(true);
  expect(isValid([recipient, { ...recipient, channel: "email" }])).toBe(false);
  expect(isValid([{ ...recipient, channel: "sms" }])).toBe(false);
});

test("CSV сохраняет кавычки и переносы строк", () => {
  expect(toCsv([{ playerId: "P1", channel: "email", text: 'Привет, "друг"\nПока' }])).toBe(
    '\uFEFF"player_id","channel","text"\r\n"P1","email","Привет, ""друг""\nПока"\r\n',
  );
});
