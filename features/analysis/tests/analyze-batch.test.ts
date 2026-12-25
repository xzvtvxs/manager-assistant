import { APIConnectionTimeoutError } from "openai";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ANALYSIS_CONCURRENCY } from "@/features/analysis/criteria";
import { analyzeDialogs, getProgress, startBatch } from "@/features/analysis/server/analyze-batch";
import { analyzeDialog } from "@/features/analysis/server/analyze-dialog";
import { getAnalysisStatuses } from "@/features/analysis/server/queries";
import { createDb } from "@/shared/server/db";
import type { GenerateJson } from "@/shared/server/llm";
import { createTestDatabase } from "@/shared/tests/test-db";
import { modelOutput, situation } from "./analysis-fixture";

let database: ReturnType<typeof createTestDatabase>;
let db: ReturnType<typeof createDb>;

beforeEach(async () => {
  database = createTestDatabase();
  db = createDb(database.url);
  await db.player.create({ data: { id: "P1", language: "ru", accountStatus: "active" } });
});

afterEach(async () => {
  vi.restoreAllMocks();
  await db.$disconnect();
  database.remove();
});

async function addDialogs(count: number) {
  const ids = Array.from({ length: count }, (_, index) => `D${index + 1}`);
  for (const id of ids) {
    await db.dialog.create({
      data: {
        id,
        playerId: "P1",
        manager: "Алина",
        channel: "telegram",
        inputFingerprint: "v1",
        messages: {
          create: { id: `${id}:0`, position: 0, author: "player", sentAtRaw: "2026-11-17T10:00:00", sentAt: new Date("2026-11-17T10:00:00Z"), text: "Привет" },
        },
      },
    });
  }
  return ids;
}

const dialogIdOf = (input: string): string => JSON.parse(input).dialog_id;
const answer: GenerateJson = async ({ input }) =>
  modelOutput({ situations: [situation("other", "open", [`${dialogIdOf(input)}:0`])] });
const deps = (generate: GenerateJson = answer) => ({ db, generate, model: "test-model" });

test("ошибка одного диалога не останавливает остальные, повтор её исправляет", async () => {
  const ids = await addDialogs(4);
  await analyzeDialogs(
    deps(async (request) => {
      if (dialogIdOf(request.input) === "D2") throw new APIConnectionTimeoutError();
      return answer(request);
    }),
    ids,
  );
  expect((await getAnalysisStatuses(db)).map(({ state }) => state)).toEqual(["completed", "error", "completed", "completed"]);
  expect((await getAnalysisStatuses(db))[1].errorMessage).toContain("не ответил вовремя");

  await analyzeDialog(deps(), "D2");
  expect((await getAnalysisStatuses(db))[1]).toMatchObject({ state: "completed", errorMessage: null });
});

test("одновременно идёт не больше заданного числа запросов", async () => {
  const ids = await addDialogs(ANALYSIS_CONCURRENCY + 3);
  let active = 0;
  let peak = 0;
  await analyzeDialogs(
    deps(async (request) => {
      peak = Math.max(peak, ++active);
      await new Promise((resolve) => setTimeout(resolve, 20));
      active--;
      return answer(request);
    }),
    ids,
  );
  expect(peak).toBe(ANALYSIS_CONCURRENCY);
  expect(await db.analysisRun.count({ where: { status: "completed" } })).toBe(ids.length);
});

test("неверный ответ AI даёт ошибку и не сохраняет выводы", async () => {
  await addDialogs(1);
  const foreign = modelOutput({ situations: [situation("gambling_risk", "open", ["D9:0"])] });
  for (const output of [{ summary: "Не по схеме" }, foreign]) {
    expect(await analyzeDialog(deps(async () => output), "D1")).toMatchObject({ state: "error" });
  }
  expect(await db.situation.count()).toBe(0);
});

test("сохраняются модель, версия промпта, отпечаток и доказательства", async () => {
  await addDialogs(1);
  await analyzeDialog(deps(), "D1");
  const run = await db.analysisRun.findFirstOrThrow({ include: { situations: { include: { evidence: true } } } });
  expect(run).toMatchObject({ model: "test-model", inputFingerprint: "v1", status: "completed" });
  expect(run.promptVersion).not.toBe("");
  expect(run.situations[0].evidence[0].messageId).toBe("D1:0");
});

test("пакет берёт только новые, устаревшие и неудачные диалоги", async () => {
  await addDialogs(2);
  await analyzeDialogs(deps(), ["D1", "D2"]);
  await db.dialog.update({ where: { id: "D2" }, data: { inputFingerprint: "v2" } });
  expect((await getAnalysisStatuses(db)).map(({ state }) => state)).toEqual(["completed", "stale"]);

  const analyzed: string[] = [];
  const slow = deps(async (request) => {
    analyzed.push(dialogIdOf(request.input));
    return answer(request);
  });
  expect(await startBatch(slow)).toEqual({ started: 1 });
  await expect(startBatch(slow)).rejects.toMatchObject({ code: "analysis_running" });
  await vi.waitFor(async () => expect((await getProgress(db)).batchRunning).toBe(false));
  expect(analyzed).toEqual(["D2"]);
  expect((await getAnalysisStatuses(db)).map(({ state }) => state)).toEqual(["completed", "completed"]);
});

test("анализ, прерванный выключением, становится ошибкой, а текущий — нет", async () => {
  await addDialogs(2);
  const run = { model: "m", promptVersion: "1", inputFingerprint: "v1" };
  await db.analysisRun.create({ data: { ...run, dialogId: "D1", startedAt: new Date("2026-01-01") } });
  await db.analysisRun.create({ data: { ...run, dialogId: "D2", startedAt: new Date() } });
  expect((await getAnalysisStatuses(db)).map(({ state }) => state)).toEqual(["error", "running"]);
});
