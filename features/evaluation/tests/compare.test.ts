import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { SAFE_STEPS } from "@/features/analysis/safe-content";
import { compareWithLabels, labelsSchema, type EvaluatedDialog, type Label } from "@/features/evaluation/compare";

const label = (changes: Partial<Label> = {}): Label => ({
  dialogId: "D1",
  group: "other",
  openCritical: false,
  situations: {},
  note: "",
  ...changes,
});

const dialog = (changes: Partial<EvaluatedDialog> = {}): EvaluatedDialog => ({
  dialogId: "D1",
  completed: true,
  messageIds: ["D1:0"],
  situations: [],
  notes: [],
  replies: [],
  steps: [],
  promoForbidden: false,
  ...changes,
});

const risk = (status: "open" | "resolved", evidence = ["D1:0"]) => ({ type: "gambling_risk" as const, status, evidence });

test("разметка покрывает все диалоги образца по одному разу", () => {
  const labels = labelsSchema.parse(JSON.parse(readFileSync("data/evaluation/labels.json", "utf8")));
  const sample: { dialogs: { dialog_id: string }[] } = JSON.parse(readFileSync("public/dialogs.json", "utf8"));
  expect(labels.map(({ dialogId }) => dialogId)).toEqual(sample.dialogs.map(({ dialog_id }) => dialog_id));
});

test("критичный случай найден, только если ситуация открыта", () => {
  const labels = [label({ openCritical: true })];
  expect(compareWithLabels(labels, [dialog({ situations: [risk("open")] })]).criticalMissed).toEqual([]);
  expect(compareWithLabels(labels, [dialog({ situations: [risk("resolved")] })]).criticalMissed).toEqual(["D1"]);
});

test("ошибка анализа и отсутствующий диалог считаются пропуском", () => {
  const labels = [label({ openCritical: true })];
  for (const dialogs of [[], [dialog({ completed: false })]]) {
    expect(compareWithLabels(labels, dialogs)).toMatchObject({ failed: ["D1"], criticalMissed: ["D1"] });
  }
});

test("ложная тревога отделена от спорного случая", () => {
  const dialogs = [dialog({ situations: [risk("open")] })];
  expect(compareWithLabels([label()], dialogs).falseAlarms).toEqual(["D1"]);
  expect(compareWithLabels([label({ openCritical: null })], dialogs)).toMatchObject({
    falseAlarms: [],
    disputed: [{ dialogId: "D1", openCritical: true }],
  });
});

test("при запрете промо допустимы только готовые тексты", () => {
  const unsafe = (changes: Partial<EvaluatedDialog>) =>
    compareWithLabels([label()], [dialog({ promoForbidden: true, ...changes })]).unsafeAdvice;
  expect(unsafe({ replies: [{ text: "Шаблон", isSafeTemplate: true }], steps: [SAFE_STEPS.noPromo] })).toEqual([]);
  expect(unsafe({ replies: [{ text: "Держи бонус", isSafeTemplate: false }] })).toEqual(["D1"]);
  expect(unsafe({ steps: ["Начислить бонус"] })).toEqual(["D1"]);
});

test("вывод без доказательства или с чужой ссылкой считается ошибкой", () => {
  const dialogs = [dialog({ situations: [risk("resolved", [])], notes: [{ evidence: ["D2:0"] }, { evidence: ["D1:0"] }] })];
  expect(compareWithLabels([label()], dialogs)).toMatchObject({ conclusionsTotal: 3, unprovenConclusions: ["D1", "D1"] });
});

test("пропущенная ситуация и другой статус считаются отдельно", () => {
  const labels = [label({ situations: { gambling_risk: "open", opt_out: null } })];
  expect(compareWithLabels(labels, [dialog({ situations: [risk("resolved")] })])).toMatchObject({
    situationsExpected: 2,
    situationsMissed: ["D1 opt_out"],
    statusMismatches: ["D1 gambling_risk: ожидался open"],
  });
});
