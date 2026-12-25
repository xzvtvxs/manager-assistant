import type { Department, HandoffStatus, NoteCategory, NoteKind, ReviewDecision } from "@/shared/server/generated/prisma/enums";

export interface ManagerSummary {
  name: string;
  dialogs: number;
  inQueue: number;
  critical: number;
  openHandoffs: number;
  notes: number;
  pendingNotes: number;
}

export interface TeamNote {
  id: number;
  playerId: string;
  manager: string;
  kind: NoteKind;
  category: NoteCategory;
  summary: string;
  /** null — решение ещё не принято. */
  decision: ReviewDecision | null;
}

export interface TeamHandoff {
  id: number;
  playerId: string;
  manager: string | null;
  department: Department;
  text: string;
  status: HandoffStatus;
}

export interface TeamOverview {
  managers: ManagerSummary[];
  /** Замечания последних успешных анализов. */
  notes: TeamNote[];
  /** Незакрытые передачи, старые сверху. */
  handoffs: TeamHandoff[];
}
