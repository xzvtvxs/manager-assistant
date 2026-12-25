import type { RestrictionReason } from "@/features/analysis/server/safety";
import type { AnalysisState } from "@/features/analysis/types";
import type { PriorityLevel, SignalRule } from "@/features/signals/criteria";
import type { Player } from "@/shared/server/generated/prisma/client";
import type {
  Department,
  HandoffStatus,
  MessageAuthor,
  ReplyStatus,
  SituationStatus,
  SituationType,
  StepKind,
  StepStatus,
} from "@/shared/server/generated/prisma/enums";

export interface DialogMessage {
  id: string;
  author: MessageAuthor;
  /** Строка времени из файла. */
  sentAt: string;
  text: string;
}

export interface SituationView {
  id: number;
  type: SituationType;
  status: SituationStatus;
  level: PriorityLevel;
  summary: string;
  messageIds: string[];
}

export interface ReplyView {
  id: number;
  approach: string;
  text: string;
  isSafeTemplate: boolean;
  usedText: string | null;
}

export interface StepView {
  id: number;
  kind: StepKind;
  text: string;
  department: Department | null;
  handoffText: string | null;
  status: StepStatus;
}

export interface AnalysisView {
  summary: string | null;
  replyStatus: ReplyStatus | null;
  situations: SituationView[];
  /** Ответы и план скрыты: анализ не учитывает ограничение, которое действует сейчас. */
  adviceHidden: boolean;
  replies: ReplyView[];
  steps: StepView[];
}

export interface DialogView {
  id: string;
  channel: string;
  manager: string;
  messages: DialogMessage[];
  analysisState: AnalysisState;
  /** Причина сбоя последнего запуска. */
  analysisError: string | null;
  /** Последний успешный анализ, даже если он устарел или повтор не удался. */
  analysis: AnalysisView | null;
}

export interface SignalView {
  rule: SignalRule;
  level: PriorityLevel;
  facts: string;
  fingerprint: string;
  status: StepStatus;
}

export interface HandoffView {
  id: number;
  stepId: number | null;
  department: Department;
  text: string;
  status: HandoffStatus;
}

export interface PlayerDetails {
  profile: Player;
  restrictions: RestrictionReason[];
  signals: SignalView[];
  /** Все передачи игрока, новые сверху. */
  handoffs: HandoffView[];
  dialogs: DialogView[];
}
