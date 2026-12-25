export type HistoryKind = "analysis" | "reply" | "message" | "step" | "handoff" | "reminder" | "signal" | "mailing";

export interface HistoryEvent {
  /** Уникален в пределах истории игрока. */
  id: string;
  kind: HistoryKind;
  /** Когда это произошло на самом деле, ISO UTC. */
  at: string;
  title: string;
  text: string | null;
}

export interface HistoryResponse {
  /** Новые сверху. */
  events: HistoryEvent[];
}
