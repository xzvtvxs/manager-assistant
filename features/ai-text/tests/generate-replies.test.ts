import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MAX_REPLIES } from "@/features/ai-text/schemas";
import { addReplies, refreshReplies, regenerateReply } from "@/features/ai-text/server/generate-replies";
import { PROMPT_VERSION } from "@/features/analysis/prompts/analyze-dialog";
import { modelOutput, situation } from "@/features/analysis/tests/analysis-fixture";
import { importData } from "@/features/data-import/server/import-data";
import { getPlayerDetails } from "@/features/dialogs/server/queries";
import { addMessage } from "@/features/messages/server/actions";
import { markReplyUsed } from "@/features/work/server/actions";
import { createDb } from "@/shared/server/db";
import type { SituationType } from "@/shared/server/generated/prisma/enums";
import { createTestDatabase } from "@/shared/tests/test-db";

let database: ReturnType<typeof createTestDatabase>;
let db: ReturnType<typeof createDb>;

beforeEach(async () => {
  database = createTestDatabase();
  db = createDb(database.url);
  await importData(db, { dialogs: readFileSync("public/dialogs.json"), players: readFileSync("public/players.csv") });
});

afterEach(async () => {
  await db.$disconnect();
  database.remove();
});

// P1007 — без сигналов и ограничений, диалог D007.
async function analyze(type: SituationType = "unanswered_request", replies = 1) {
  const { inputFingerprint } = await db.dialog.findUniqueOrThrow({ where: { id: "D007" } });
  return db.analysisRun.create({
    data: {
      dialogId: "D007",
      status: "completed",
      inputFingerprint,
      model: "test",
      promptVersion: "1",
      summary: "Суть",
      replyStatus: "needs_reply",
      situations: { create: { type, status: "open", summary: type } },
      replyOptions: {
        create: Array.from({ length: replies }, (_, position) => ({ position, approach: `Подход ${position}`, text: "Hello" })),
      },
    },
    include: { replyOptions: true },
  });
}

const generateMore = (count: number) =>
  vi.fn(async () => ({
    reply_options: Array.from({ length: count }, (_, index) => ({ approach: `Новый ${index}`, text: ` Text ${index} ` })),
  }));
const shownReplies = async () => (await getPlayerDetails(db, "P1007")).dialogs[0].analysis!.replies;

test("новые варианты добавляются к прежним, даже если их не было", async () => {
  await analyze("other", 0);
  const { ids } = await addReplies({ db, generate: generateMore(2) }, "D007");
  await addReplies({ db, generate: generateMore(1) }, "D007");
  const replies = await shownReplies();
  expect(replies.map(({ text }) => text)).toEqual(["Text 0", "Text 1", "Text 0"]);
  expect(replies.slice(0, 2).map(({ id }) => id)).toEqual(ids);
});

test("вариантов не больше предела", async () => {
  await analyze("other", MAX_REPLIES - 1);
  await addReplies({ db, generate: generateMore(3) }, "D007");
  expect(await shownReplies()).toHaveLength(MAX_REPLIES);
  const generate = generateMore(1);
  await expect(addReplies({ db, generate }, "D007")).rejects.toMatchObject({ code: "replies_limit" });
  expect(generate).not.toHaveBeenCalled();
});

test("перегенерация возвращает новый текст и не меняет сохранённый вариант", async () => {
  const { replyOptions: [reply] } = await analyze();
  const generate = vi.fn(async () => ({ text: " Another " }));
  expect(await regenerateReply({ db, generate }, reply.id, { text: "Hello" })).toEqual({ text: "Another" });
  expect((await shownReplies())[0].text).toBe("Hello");
});

test("при ограничении, отписке и устаревшем анализе AI не вызывается", async () => {
  const generate = generateMore(1);
  await expect(addReplies({ db, generate }, "D007")).rejects.toMatchObject({ code: "analysis_outdated" });
  for (const type of ["opt_out", "gambling_risk"] as const) {
    const { replyOptions: [reply] } = await analyze(type);
    await expect(addReplies({ db, generate }, "D007")).rejects.toMatchObject({ code: "replies_forbidden" });
    await expect(regenerateReply({ db, generate }, reply.id, { text: "Hello" })).rejects.toMatchObject({ code: "replies_forbidden" });
  }
  const { replyOptions: [reply] } = await analyze();
  await addMessage(db, { dialogId: "D007", author: "player", text: "Please close my account" });
  await expect(addReplies({ db, generate }, "D007")).rejects.toMatchObject({ code: "analysis_outdated" });
  await expect(regenerateReply({ db, generate }, reply.id, { text: "Hello" })).rejects.toMatchObject({ code: "analysis_outdated" });
  expect(generate).not.toHaveBeenCalled();
});

test("сообщение, пришедшее во время генерации, отменяет сохранение", async () => {
  await analyze();
  const generate = vi.fn(async () => {
    await addMessage(db, { dialogId: "D007", author: "player", text: "Stop" });
    return { reply_options: [{ approach: "Новый", text: "Text" }] };
  });
  await expect(addReplies({ db, generate }, "D007")).rejects.toMatchObject({ code: "analysis_outdated" });
  expect(await db.replyOption.count()).toBe(1);
});

test("обновление заменяет неотправленные варианты, отправленный остаётся", async () => {
  const { id, replyOptions } = await analyze("other", 3);
  await markReplyUsed(db, replyOptions[1].id, "Sent");
  const generate = generateMore(2);
  expect(await refreshReplies({ db, generate, model: "test" }, "D007")).toEqual({ result: "replaced" });
  expect((await shownReplies()).map(({ text, usedText }) => usedText ?? text)).toEqual(["Sent", "Text 0", "Text 1"]);
  // Список с пропуском в позициях не мешает добавлять варианты дальше.
  await addReplies({ db, generate: generateMore(1) }, "D007");
  expect(await shownReplies()).toHaveLength(4);
  expect(await db.analysisRun.count()).toBe(1);
  expect((await db.analysisRun.findFirstOrThrow()).id).toBe(id);
});

test("после нового сообщения обновление сначала повторяет разбор", async () => {
  await analyze("other", 2);
  await addMessage(db, { dialogId: "D007", author: "player", text: "New question" });
  const output = modelOutput({
    situations: [situation("other", "open", ["D007:0"])],
    reply_options: [{ approach: "По разбору", text: "From analysis" }],
  });
  const generate = vi.fn(async () => output);
  expect(await refreshReplies({ db, generate, model: "test" }, "D007")).toEqual({ result: "analyzed" });
  expect((await shownReplies()).map(({ text }) => text)).toEqual(["From analysis"]);
  expect(generate).toHaveBeenCalledTimes(1);
});

test("если в новом сообщении просьба остановиться, обновление даёт только готовые шаблоны", async () => {
  await analyze("other", 2);
  await addMessage(db, { dialogId: "D007", author: "player", text: "Please close my account" });
  const generate = vi.fn(async () => modelOutput({ situations: [situation("stop_or_limit_request", "open", ["D007:0"])] }));
  await refreshReplies({ db, generate, model: "test" }, "D007");
  expect((await shownReplies()).every(({ isSafeTemplate }) => isSafeTemplate)).toBe(true);
  // Разбор свежий, правила те же: повторять нечего.
  expect(await refreshReplies({ db, generate, model: "test" }, "D007")).toEqual({ result: "unchanged" });
  expect(generate).toHaveBeenCalledTimes(1);
  // Разбор по прежним правилам повторяется.
  await db.analysisRun.updateMany({ data: { promptVersion: `${PROMPT_VERSION}-old` } });
  expect(await refreshReplies({ db, generate, model: "test" }, "D007")).toEqual({ result: "analyzed" });
});

test("если разбор не удался, прежние варианты не теряются", async () => {
  await analyze("other", 2);
  await addMessage(db, { dialogId: "D007", author: "player", text: "New question" });
  const generate = vi.fn(async () => ({}));
  await expect(refreshReplies({ db, generate, model: "test" }, "D007")).rejects.toMatchObject({ code: "analysis_failed" });
  expect(await shownReplies()).toHaveLength(2);
});
