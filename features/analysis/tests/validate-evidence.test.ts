import { expect, test } from "vitest";
import { analysisSchema } from "@/features/analysis/schemas";
import { restoreMessageIds, validateEvidence } from "@/features/analysis/server/validate-evidence";
import { modelOutput, situation } from "./analysis-fixture";

const ids = new Set(["D1:0", "D1:1"]);
const note = (evidence_message_ids: string[]) => ({
  kind: "issue" as const,
  category: "clarity" as const,
  summary: "Кратко",
  explanation: "Подробно",
  evidence_message_ids,
});

test("замечание без доказательств или с чужой ссылкой отбрасывается целиком", () => {
  const output = modelOutput({ quality_notes: [note(["D1:1"]), note([]), note(["D1:0", "D2:0"])] });
  expect(validateEvidence(output, ids).quality_notes).toEqual([note(["D1:1"])]);
});

test("ситуация с чужой ссылкой или без доказательств делает анализ неудачным", () => {
  for (const evidence of [["D1:9"], []]) {
    const output = modelOutput({ situations: [situation("gambling_risk", "open", evidence)] });
    expect(() => validateEvidence(output, ids)).toThrow("AI сослался");
  }
});

test("номера сообщений заменяются на настоящие ID, неизвестный номер не проходит проверку", () => {
  const all = ["D1:0", "manual-abc"];
  const output = modelOutput({ situations: [situation("other", "open", ["m2"])], quality_notes: [note(["m1"])] });
  const restored = restoreMessageIds(output, all);
  expect(restored.situations[0].evidence_message_ids).toEqual(["manual-abc"]);
  expect(restored.quality_notes[0].evidence_message_ids).toEqual(["D1:0"]);
  const unknown = modelOutput({ situations: [situation("other", "open", ["m3"])] });
  expect(() => validateEvidence(restoreMessageIds(unknown, all), new Set(all))).toThrow("AI сослался");
});

test("схема отклоняет лишние поля, неизвестные типы и передачу без отдела", () => {
  const handoff = { kind: "handoff", text: "Передать", department: null, handoff_text: "Суть" };
  expect(analysisSchema.safeParse(modelOutput()).success).toBe(true);
  expect(analysisSchema.safeParse({ ...modelOutput(), extra: 1 }).success).toBe(false);
  expect(analysisSchema.safeParse({ ...modelOutput(), reply_status: "later" }).success).toBe(false);
  expect(analysisSchema.safeParse({ ...modelOutput(), action_plan: [handoff] }).success).toBe(false);
});
