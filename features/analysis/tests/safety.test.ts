import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { applySafetyRules, restrictionReasons } from "@/features/analysis/server/safety";
import { normalizeData } from "@/features/data-import/server/normalize-data";
import { hasFrequentSmallDeposits } from "@/features/signals/rules";
import type { Player } from "@/shared/server/generated/prisma/client";
import { modelOutput, situation } from "./analysis-fixture";

const player = {
  language: "ru",
  accountStatus: "active",
  deposits30dUsd: 1000,
  deposits30dCount: 5,
  depositsPrev30dUsd: 1000,
  depositsPrev30dCount: 5,
};
const smallDeposits = { ...player, deposits30dCount: 20 };
const recommend = (output = modelOutput(), who = player, texts = ["Привет"]) => applySafetyRules(output, who, texts);

test("без ограничений показываются ответы и план AI", () => {
  expect(recommend()).toEqual({
    replies: [{ approach: "Щедрый", text: "Держи бонус 100%", isSafeTemplate: false }],
    steps: [{ kind: "follow_up", text: "Предложить бонус", department: null, handoffText: null }],
  });
});

test.each([
  ["признаки проблемной игры", modelOutput({ situations: [situation("gambling_risk")] }), player],
  ["просьба остановиться", modelOutput({ situations: [situation("stop_or_limit_request")] }), player],
  ["решённая просьба", modelOutput({ situations: [situation("stop_or_limit_request", "resolved")] }), player],
  ["желание вернуться", modelOutput({ situations: [situation("return_to_play")] }), player],
  ["лимит на аккаунте", modelOutput(), { ...player, accountStatus: "limit_set" }],
  ["самоисключение", modelOutput(), { ...player, accountStatus: "self_excluded" }],
  ["частые мелкие депозиты", modelOutput(), smallDeposits],
  ["отписка", modelOutput({ situations: [situation("opt_out")] }), player],
])("%s: текст и план AI не показываются", (_name, output, who) => {
  const result = recommend(output, who);
  expect(JSON.stringify(result)).not.toMatch(/100%|Предложить бонус/);
  expect(result.replies.every((reply) => reply.isSafeTemplate)).toBe(true);
  expect(result.steps.length).toBeGreaterThan(0);
});

test("при самоисключении сообщений игроку нет", () => {
  const { replies, steps } = recommend(modelOutput(), { ...player, accountStatus: "self_excluded" });
  expect(replies).toEqual([]);
  expect(steps.some(({ kind }) => kind === "reply")).toBe(false);
});

test("просьба остановиться передаётся в отдел ответственной игры", () => {
  const { replies, steps } = recommend(modelOutput({ situations: [situation("stop_or_limit_request")] }));
  expect(replies).toHaveLength(1);
  expect(steps).toContainEqual(expect.objectContaining({ kind: "handoff", department: "responsible_gaming" }));
});

test("игрок передумал: ответ и план про возврат, но ограничение остаётся", () => {
  const situations = [situation("stop_or_limit_request"), situation("return_to_play"), situation("unanswered_request")];
  const { replies, steps } = recommend(modelOutput({ situations }));
  expect(replies.map(({ approach }) => approach)).toEqual([
    "Принять желание вернуться и передать на решение",
    "Спросить, что изменилось",
  ]);
  expect(steps).toContainEqual(
    expect.objectContaining({ kind: "handoff", department: "responsible_gaming", text: expect.stringContaining("вернуться") }),
  );
  expect(restrictionReasons(player, situations)).toEqual(["stop_or_limit_request", "return_to_play"]);
});

test("проблема с выводом не теряется, когда план AI заменён", () => {
  const { replies, steps } = recommend(modelOutput({ situations: [situation("payment_problem")] }), smallDeposits);
  expect(replies[0].approach).toBe("Ответить на вопрос без предложений");
  expect(steps).toContainEqual(expect.objectContaining({ kind: "handoff", department: "payments" }));
});

test("просьба о бонусе после проигрыша не получает ответ «уточняю ваш вопрос»", () => {
  const output = modelOutput({ situations: [situation("gambling_risk"), situation("unanswered_request")] });
  expect(recommend(output).replies.map(({ approach }) => approach)).toEqual([
    "Поддержать без предложений",
    "Предложить паузу или лимит",
  ]);
});

test("если делать нечего, шаблоны ответа не предлагаются", () => {
  const output = modelOutput({ reply_status: "no_action", situations: [situation("stop_or_limit_request", "resolved")] });
  expect(recommend(output).replies).toEqual([]);
});

test("язык шаблона совпадает с языком последнего сообщения игрока", () => {
  const output = modelOutput({ situations: [situation("stop_or_limit_request")] });
  expect(recommend(output, player, ["Please close it"]).replies[0].text).toMatch(/^Thank you/);
  expect(recommend(output, player, ["Закройте аккаунт", "give me a bonus", "👍 100"]).replies[0].text).toMatch(/^Thank you/);
  expect(recommend(output, player, ["Please close it", "Закройте аккаунт"]).replies[0].text).toMatch(/^Спасибо/);
  expect(recommend(output, player, ["Закройте аккаунт", "ID 78234"]).replies[0].text).toMatch(/^Спасибо/);
  expect(recommend(output, player, ["Закройте аккаунт", "CLOSE MY ACCOUNT"]).replies[0].text).toMatch(/^Thank you/);
  expect(recommend(output, player, []).replies[0].text).toMatch(/^Спасибо/);
});

test("сигнал частых мелких депозитов срабатывает у 6 игроков образца", () => {
  const { players } = normalizeData(readFileSync("public/dialogs.json"), readFileSync("public/players.csv"));
  const flagged = (players as Player[]).filter(hasFrequentSmallDeposits);
  expect(flagged).toHaveLength(6);
  expect(restrictionReasons(flagged[0], [])).toEqual(expect.arrayContaining(["frequent_small_deposits"]));
  expect(hasFrequentSmallDeposits({ ...smallDeposits, depositsPrev30dUsd: null })).toBe(false);
});
