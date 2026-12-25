import type { AnalysisOutput } from "../schemas";

type Situation = AnalysisOutput["situations"][number];

export function situation(type: Situation["type"], status: Situation["status"] = "open", ids = ["D1:0"]): Situation {
  return { type, status, summary: `Ситуация ${type}`, evidence_message_ids: ids };
}

/** Ответ модели, в котором текст и план содержат бонус: при ограничении они не должны дойти до менеджера. */
export function modelOutput(overrides: Partial<AnalysisOutput> = {}): AnalysisOutput {
  return {
    summary: "Суть диалога",
    reply_status: "needs_reply",
    situations: [situation("other")],
    reply_options: [{ approach: "Щедрый", text: "Держи бонус 100%" }],
    action_plan: [{ kind: "follow_up", text: "Предложить бонус", department: null, handoff_text: null }],
    quality_notes: [],
    ...overrides,
  };
}
