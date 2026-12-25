import type { HandoffView } from "@/features/dialogs/types";

export interface ManagerHandoff extends HandoffView {
  playerId: string;
  manager: string | null;
}

export interface HandoffsResponse {
  /** Дата «сегодня», YYYY-MM-DD. null — данные ещё не загружены. */
  asOf: string | null;
  handoffs: ManagerHandoff[];
}
