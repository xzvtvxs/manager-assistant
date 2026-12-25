import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test } from "vitest";
import { importData } from "@/features/data-import/server/import-data";
import { toCsv } from "@/features/mailings/csv";
import { renderText } from "@/features/mailings/render";
import { mailingSchema, type MailingInput } from "@/features/mailings/schemas";
import { deleteDraft, saveMailing, sendPending } from "@/features/mailings/server/actions";
import { getChatStats } from "@/features/stats/server/queries";
import { getPlayerDetails } from "@/features/dialogs/server/queries";
import { getHistory } from "@/features/history/server/queries";
import { deleteMessage } from "@/features/messages/server/actions";
import { getQueue } from "@/features/queue/server/queries";
import { getAudience, getMailings } from "@/features/mailings/server/queries";
import type { SituationType } from "@/shared/server/generated/prisma/enums";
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

const addSituation = (dialogId: string, type: SituationType) =>
  db.analysisRun.create({
    data: {
      dialogId,
      status: "completed",
      inputFingerprint: "",
      model: "test",
      promptVersion: "1",
      situations: { create: { type, status: "resolved", summary: "Причина" } },
    },
  });

test("самоисключённому и игроку с лимитом рассылка запрещена", async () => {
  await db.player.update({ where: { id: "P1002" }, data: { accountStatus: "limit_set" } });
  const { players } = await getAudience(db);
  expect(players).toHaveLength(50);
  expect(players.filter(({ channel }) => channel === null)).toHaveLength(10);

  const excluded = players.find(({ forbiddenReasons }) => forbiddenReasons.includes("self_excluded"))!;
  expect(players.find(({ playerId }) => playerId === "P1002")).toMatchObject({ forbiddenReasons: ["limit_set"] });

  for (const playerId of [excluded.playerId, "P1002"]) {
    for (const isConfirmed of [true, false]) {
      const recipients = [{ playerId, channel: "email" as const }];
      await expect(saveMailing(db, null, input({ recipients, isConfirmed }))).rejects.toMatchObject({
        code: "mailing_forbidden",
      });
    }
  }
  expect(await mailings()).toEqual([]);
});

test.each(["opt_out", "stop_or_limit_request", "return_to_play", "gambling_risk"] as const)(
  "ситуация %s в диалоге запрещает рассылку, даже если появилась после подготовки",
  async (type) => {
    const { id: dialogId } = await db.dialog.findFirstOrThrow({ where: { playerId: "P1001" } });
    const { id } = await saveMailing(db, null, input());
    for (const message of await mailingMessages()) await deleteMessage(db, message.id);
    await addSituation(dialogId, type);

    const player = (await getAudience(db)).players.find(({ playerId }) => playerId === "P1001");
    expect(player?.forbiddenReasons).toEqual([type]);
    await expect(saveMailing(db, null, input())).rejects.toMatchObject({ code: "mailing_forbidden" });

    await sendPending(db, id);
    expect((await mailings())[0].recipients).toMatchObject([
      { playerId: "P1001", forbiddenReasons: [type], sentAt: null },
      { playerId: "P1002", forbiddenReasons: [], sentAt: expect.any(String) },
    ]);
  },
);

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
  await expect(sendPending(db, id)).rejects.toMatchObject({ code: "mailing_draft" });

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

const mailingMessages = () => db.message.findMany({ where: { id: { startsWith: "mailing-" } }, orderBy: { id: "asc" } });

test("рассылка сразу попадает в чат своего канала, а без чата создаёт новый", async () => {
  const { players } = await getAudience(db);
  const withChat = players.find(({ channel, forbiddenReasons }) => channel === "telegram" && forbiddenReasons.length === 0)!;
  const withoutChat = players.find(({ channel, forbiddenReasons }) => channel === null && forbiddenReasons.length === 0)!;
  const recipients = [
    { playerId: withChat.playerId, channel: "telegram" as const },
    { playerId: withoutChat.playerId, channel: "email" as const },
  ];
  const texts = { textRu: "Привет", textEn: "Привет" };
  const { id } = await saveMailing(db, null, input({ ...texts, recipients, isConfirmed: false }));
  expect(await mailingMessages()).toEqual([]);

  const dialogCount = await db.dialog.count();
  await saveMailing(db, id, input({ ...texts, recipients }));
  expect((await mailings())[0].recipients.every(({ sentAt }) => sentAt !== null)).toBe(true);
  expect(await db.dialog.count()).toBe(dialogCount + 1);

  const existing = (await getPlayerDetails(db, withChat.playerId)).dialogs.find(({ channel }) => channel === "telegram")!;
  expect(existing.messages.at(-1)).toMatchObject({ author: "manager", text: "Привет", isMailing: true });
  const created = (await getPlayerDetails(db, withoutChat.playerId)).dialogs;
  expect(created).toMatchObject([{ channel: "email", messages: [{ text: "Привет", isMailing: true }] }]);
  const { events } = await getHistory(db, withChat.playerId);
  expect(events.filter(({ text }) => text === "Привет").map(({ kind }) => kind)).toEqual(["mailing"]);

  // Повторная отправка ничего не дублирует.
  await sendPending(db, id);
  expect(await mailingMessages()).toHaveLength(2);
});

test("рассылка не считается ответом игроку", async () => {
  const waiting = async () =>
    (await getQueue(db)).items.filter(({ waitingMinutes }) => waitingMinutes !== null).map(({ playerId }) => playerId).sort();
  const before = await waiting();
  const { medianResponseMinutes } = await getChatStats(db);
  expect(before.length).toBeGreaterThan(0);

  const { players } = await getAudience(db);
  const recipients = players.flatMap(({ playerId, channel, forbiddenReasons }) =>
    channel && forbiddenReasons.length === 0 ? [{ playerId, channel }] : [],
  );
  await saveMailing(db, null, input({ textRu: "Привет", textEn: "Hi", recipients }));
  expect(await mailingMessages()).toHaveLength(recipients.length);
  expect(await waiting()).toEqual(before);
  expect((await getChatStats(db)).medianResponseMinutes).toBe(medianResponseMinutes);
});

test("удалённое из чата сообщение можно отправить снова, но не самоисключённому", async () => {
  const { id } = await saveMailing(db, null, input());
  for (const message of await mailingMessages()) await deleteMessage(db, message.id);
  expect((await mailings())[0].recipients).toMatchObject([{ sentAt: null }, { sentAt: null }]);

  await exclude("P1001");
  await sendPending(db, id);
  const { recipients } = (await mailings())[0];
  expect(recipients[0]).toMatchObject({ forbiddenReasons: ["self_excluded"], sentAt: null });
  expect(recipients[1].sentAt).not.toBeNull();
  expect(await mailingMessages()).toHaveLength(1);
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
