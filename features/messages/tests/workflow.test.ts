import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { refineReply } from "@/features/ai-text/server/refine-reply";
import { translateTexts } from "@/features/ai-text/server/translate";
import { getContacts } from "@/features/contacts/server/queries";
import { weekStatus } from "@/features/contacts/calculate";
import { importData } from "@/features/data-import/server/import-data";
import { getPlayerDetails } from "@/features/dialogs/server/queries";
import { waitingSince } from "@/features/dialogs/waiting";
import { getHistory } from "@/features/history/server/queries";
import { addMessage, deleteMessage } from "@/features/messages/server/actions";
import { createNote, deleteNote, updateNote } from "@/features/notes/server/actions";
import { searchPlayers } from "@/features/queue/search";
import { getQueue } from "@/features/queue/server/queries";
import { createReminder, updateReminder } from "@/features/reminders/server/actions";
import { getReminders } from "@/features/reminders/server/queries";
import { getChatStats } from "@/features/stats/server/queries";
import { createHandoff, markReplyUsed, updateHandoff } from "@/features/work/server/actions";
import { getHandoffs } from "@/features/work/server/queries";
import { createDb } from "@/shared/server/db";
import type { SituationType } from "@/shared/server/generated/prisma/enums";
import { createTestDatabase } from "@/shared/tests/test-db";

let database: ReturnType<typeof createTestDatabase>;
let db: ReturnType<typeof createDb>;

const players = readFileSync("public/players.csv");
const source = JSON.parse(readFileSync("public/dialogs.json", "utf8")) as {
  dialogs: { dialog_id: string; messages: { from: string; sent_at: string; text: string }[] }[];
};
const importFile = (file: unknown = source) =>
  importData(db, { dialogs: new TextEncoder().encode(JSON.stringify(file)), players });

beforeEach(async () => {
  database = createTestDatabase();
  db = createDb(database.url);
  await importFile();
});

afterEach(async () => {
  await db.$disconnect();
  database.remove();
});

// P1007 — без сигналов и ограничений, диалог D007.
async function analyze(type: SituationType = "unanswered_request") {
  const { inputFingerprint } = await db.dialog.findUniqueOrThrow({ where: { id: "D007" } });
  return db.analysisRun.create({
    data: {
      dialogId: "D007",
      status: "completed",
      finishedAt: new Date(),
      inputFingerprint,
      model: "test",
      promptVersion: "1",
      summary: "Суть",
      replyStatus: "needs_reply",
      situations: { create: { type, status: "open", summary: type, evidence: { create: { messageId: "D007:0" } } } },
      replyOptions: { create: { position: 0, approach: "Ответить", text: "Hello" } },
      steps: {
        create: [
          { position: 0, kind: "reply", text: "Ответить" },
          { position: 1, kind: "follow_up", text: "Вернуться" },
        ],
      },
    },
    include: { steps: { orderBy: { position: "asc" } }, replyOptions: true },
  });
}

const player = (id = "P1007") => getPlayerDetails(db, id);
const queued = async (id = "P1007") => (await getQueue(db)).items.find(({ playerId }) => playerId === id);
const week = async (id = "P1007") =>
  weekStatus((await getContacts(db)).players.find(({ playerId }) => playerId === id)!);

test("отправленный ответ виден в переписке, закрывает шаг, засчитывает контакт и не портит анализ", async () => {
  const old = structuredClone(source);
  for (const message of old.dialogs.find(({ dialog_id }) => dialog_id === "D007")!.messages) {
    message.sent_at = "2026-10-01T10:00:00";
  }
  await importFile(old);
  const { replyOptions } = await analyze();
  expect(await week()).toBe("needed");

  await markReplyUsed(db, replyOptions[0].id, "Мой ответ");
  const { dialogs } = await player();
  expect(dialogs[0].messages.at(-1)).toMatchObject({ author: "manager", text: "Мой ответ", isManual: true });
  expect(dialogs[0].messages.at(-1)!.sentAt.slice(0, 10)).toBe("2026-11-18");
  expect(dialogs[0]).toMatchObject({ analysisState: "completed", analysis: { replyStatus: "needs_follow_up" } });
  expect(dialogs[0].analysis!.steps.map(({ status }) => status)).toEqual(["done", "todo"]);
  expect(await week()).toBe("attempt");
  expect(await queued()).toMatchObject({ waitingMinutes: null, lastMessageAuthor: "manager" });
  expect((await getChatStats(db)).states).toMatchObject({ needs_reply: 0, needs_follow_up: 1 });

  // Повторная отметка меняет текст, а не добавляет второе сообщение.
  await markReplyUsed(db, replyOptions[0].id, "Уточнённый ответ");
  const after = (await player()).dialogs[0].messages;
  expect(after).toHaveLength(dialogs[0].messages.length);
  expect(after.at(-1)!.text).toBe("Уточнённый ответ");

  // Удаление сообщения снимает отметку.
  await deleteMessage(db, after.at(-1)!.id);
  expect((await player()).dialogs[0].analysis!.replies[0].usedText).toBeNull();
});

test("новое сообщение игрока делает анализ устаревшим, а сообщение из файла удалить нельзя", async () => {
  await analyze();
  const { id } = await addMessage(db, { dialogId: "D007", author: "player", text: "Вы тут?" });
  expect((await player()).dialogs[0].analysisState).toBe("stale");
  expect((await queued())?.waitingMinutes).not.toBeNull();
  await deleteMessage(db, id);
  expect((await player()).dialogs[0].analysisState).toBe("completed");
  await expect(deleteMessage(db, "D007:0")).rejects.toMatchObject({ code: "message_imported" });
});

test("первое сообщение создаёт диалог игроку без переписки", async () => {
  const input = { playerId: "P1044", channel: "telegram", manager: "Алина", text: "Привет" } as const;
  const { dialogId } = await addMessage(db, { ...input, author: "manager" });
  await addMessage(db, { dialogId, author: "player", text: "Привет!" });
  const { dialogs } = await player("P1044");
  expect(dialogs).toHaveLength(1);
  expect(dialogs[0].messages.map(({ author }) => author)).toEqual(["manager", "player"]);
  expect(await week("P1044")).toBe("done");
});

test("новый импорт сохраняет добавленные сообщения и убирает копии", async () => {
  const { replyOptions } = await analyze();
  await markReplyUsed(db, replyOptions[0].id, "Мой ответ");
  await addMessage(db, { dialogId: "D007", author: "player", text: "Спасибо, жду" });
  const count = await db.message.count({ where: { dialogId: "D007" } });

  await importFile();
  expect(await db.message.count({ where: { dialogId: "D007" } })).toBe(count);

  const updated = structuredClone(source);
  updated.dialogs
    .find(({ dialog_id }) => dialog_id === "D007")!
    .messages.push({ from: "manager", sent_at: "2026-11-18T12:00:00", text: "Мой ответ" });
  await importFile(updated);
  const messages = await db.message.findMany({ where: { dialogId: "D007" } });
  expect(messages).toHaveLength(count);
  expect(messages.filter(({ text }) => text === "Мой ответ")).toMatchObject([{ addedAt: null }]);
  const reply = await db.replyOption.findUniqueOrThrow({ where: { id: replyOptions[0].id } });
  expect(messages.find(({ id }) => id === reply.usedMessageId)?.text).toBe("Мой ответ");
});

test("ожидание считается с первого сообщения без ответа", () => {
  const at = (hour: number, author: "player" | "manager") => ({
    author,
    sentAt: new Date(Date.UTC(2026, 10, 18, hour)),
    addedAt: null,
  });
  const messages = [at(8, "player"), at(9, "manager"), at(10, "player"), at(11, "player")];
  expect(waitingSince(messages, "needs_reply")?.getUTCHours()).toBe(10);
  expect(waitingSince(messages, null)?.getUTCHours()).toBe(10);
  // Игрок поблагодарил, менеджеру осталась проверка: ответа никто не ждёт.
  expect(waitingSince(messages, "needs_follow_up")).toBeNull();
  expect(waitingSince(messages, "no_action")).toBeNull();
  expect(waitingSince(messages.slice(0, 2), "needs_reply")).toBeNull();
  expect(waitingSince([], null)).toBeNull();
});

test("напоминание по шагу убирает игрока из очереди до назначенного дня", async () => {
  const { steps, replyOptions } = await analyze();
  await markReplyUsed(db, replyOptions[0].id, "Ответ");
  const input = { stepId: steps[1].id, text: "Проверить", dueDate: "2026-11-19" };
  const { id } = await createReminder(db, input);
  await expect(createReminder(db, input)).rejects.toMatchObject({ status: 409 });
  expect((await player()).dialogs[0].analysis!.steps[1]).toMatchObject({ status: "done", hasReminder: true });
  expect(await queued()).toBeUndefined();

  await updateReminder(db, id, { dueDate: "2026-11-18" });
  expect(await queued()).toMatchObject({ reminderDue: "2026-11-18" });
  expect((await getReminders(db)).reminders).toMatchObject([{ id, playerId: "P1007" }]);
  expect((await getReminders(db, "Нет такого")).reminders).toEqual([]);

  await updateReminder(db, id, { isDone: true });
  expect(await queued()).toBeUndefined();
  expect((await player()).reminders).toEqual([]);
});

test("заметки можно добавить, изменить и удалить", async () => {
  const { id } = await createNote(db, { playerId: "P1007", author: "Алина", text: "Не звонить до обеда" });
  await updateNote(db, id, "Звонить вечером");
  expect((await player()).playerNotes).toMatchObject([{ id, author: "Алина", text: "Звонить вечером" }]);
  await deleteNote(db, id);
  expect((await player()).playerNotes).toEqual([]);
  await expect(deleteNote(db, id)).rejects.toMatchObject({ status: 404 });
  await expect(createNote(db, { playerId: "нет", author: null, text: "x" })).rejects.toMatchObject({ status: 404 });
});

test("поиск находит и тех, кого нет в очереди", async () => {
  const queue = await getQueue(db);
  expect(queue.players).toHaveLength(50);
  expect(searchPlayers(queue, "  ")).toBeNull();
  const found = searchPlayers(queue, "p10")!;
  expect(found.inQueue).toHaveLength(queue.items.length);
  const ids = [...found.inQueue, ...found.others].map(({ playerId }) => playerId);
  expect(new Set(ids).size).toBe(ids.length);
  expect(searchPlayers({ ...queue, items: [] }, "p1007")!.others).toMatchObject([{ playerId: "P1007" }]);
});

test("общий список передач: срок, ответ отдела, решённые внизу", async () => {
  const create = (text: string) => createHandoff(db, { playerId: "P1007", department: "payments", text });
  const [resolved, plain, urgent] = [await create("Первая"), await create("Вторая"), await create("Третья")];
  await updateHandoff(db, resolved.id, { status: "resolved", response: "Готово" });
  await updateHandoff(db, urgent.id, { dueDate: "2026-11-19" });
  const { handoffs } = await getHandoffs(db);
  expect(handoffs.map(({ id }) => id)).toEqual([urgent.id, plain.id, resolved.id]);
  expect(handoffs[2]).toMatchObject({ response: "Готово", playerId: "P1007" });
  expect((await getHandoffs(db, "Нет такого")).handoffs).toEqual([]);
});

test("история помнит ответы и шаги прежних анализов", async () => {
  const { replyOptions } = await analyze();
  await markReplyUsed(db, replyOptions[0].id, "Старый ответ");
  await analyze();
  const { events } = await getHistory(db, "P1007");
  expect(events.filter(({ kind }) => kind === "analysis")).toHaveLength(2);
  expect(events).toContainEqual(expect.objectContaining({ kind: "reply", text: "Старый ответ" }));
  expect(events).toContainEqual(expect.objectContaining({ kind: "step", title: "Шаг выполнен" }));
  expect(events.some(({ kind }) => kind === "message")).toBe(false);
  expect(new Set(events.map(({ id }) => id)).size).toBe(events.length);
  await expect(getHistory(db, "нет")).rejects.toMatchObject({ status: 404 });
});

test("один текст переводится один раз, неполный перевод отклоняется", async () => {
  const generate = vi.fn(async ({ input }: { input: string }) => ({
    translations: (JSON.parse(input).texts as string[]).map((text) => `ru:${text}`),
  }));
  const deps = { db, generate: () => generate };
  expect(await translateTexts(deps, ["a", "b", "a"])).toEqual(["ru:a", "ru:b", "ru:a"]);
  expect(await translateTexts(deps, ["b", "c"])).toEqual(["ru:b", "ru:c"]);
  expect(generate.mock.calls.map(([{ input }]) => JSON.parse(input).texts)).toEqual([["a", "b"], ["c"]]);
  const broken = { db, generate: () => async () => ({ translations: [] }) };
  await expect(translateTexts(broken, ["d"])).rejects.toMatchObject({ code: "translation_invalid" });
});

test("AI правит обычный ответ, но не безопасный текст при ограничении", async () => {
  const { replyOptions } = await analyze();
  const generate = vi.fn(async () => ({ text: " Короче " }));
  const request = { text: "Длинный текст", instruction: "Короче" };
  expect(await refineReply({ db, generate }, replyOptions[0].id, request)).toEqual({ text: "Короче" });

  for (const type of ["opt_out", "gambling_risk"] as const) {
    const { replyOptions: [reply] } = await analyze(type);
    await expect(refineReply({ db, generate }, reply.id, request)).rejects.toMatchObject({ code: "refine_forbidden" });
  }
  expect(generate).toHaveBeenCalledTimes(1);
});
