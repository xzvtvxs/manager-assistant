import type { RestrictionReason } from "@/features/analysis/server/safety";
import type { AnalysisState } from "@/features/analysis/types";
import type { Contact, ContactWeek } from "@/features/contacts/types";
import type { ReminderView } from "@/features/reminders/types";
import type { PriorityLevel, SignalRule } from "@/features/signals/criteria";
import type { Player } from "@/shared/server/generated/prisma/client";
import type {
  Department,
  HandoffStatus,
  MessageAuthor,
  NoteCategory,
  NoteKind,
  ReplyStatus,
  ReviewDecision,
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
  /** Добавлено в приложении, а не из файла. Такое сообщение можно удалить. */
  isManual: boolean;
  /** Отправлено массовой рассылкой с дашборда. */
  isMailing: boolean;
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
  /** По шагу уже ставили напоминание, второе создать нельзя. */
  hasReminder: boolean;
}

export interface NoteView {
  id: number;
  kind: NoteKind;
  category: NoteCategory;
  summary: string;
  explanation: string;
  messageIds: string[];
  /** Решение тимлида. null — ещё не принято. */
  review: { decision: ReviewDecision; comment: string | null } | null;
}

export interface AnalysisView {
  summary: string | null;
  replyStatus: ReplyStatus | null;
  situations: SituationView[];
  /** Ответы и план скрыты: анализ не учитывает ограничение, которое действует сейчас. */
  adviceHidden: boolean;
  replies: ReplyView[];
  steps: StepView[];
  notes: NoteView[];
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
  /** До какого дня ждём ответ, YYYY-MM-DD. */
  dueDate: string | null;
  /** Ответ отдела. */
  response: string | null;
  /** Сколько минут прошло с создания. */
  ageMinutes: number;
}

export interface PlayerNoteView {
  id: number;
  author: string | null;
  text: string;
  /** ISO UTC. */
  createdAt: string;
}

export interface PlayerDetails {
  profile: Player;
  restrictions: RestrictionReason[];
  signals: SignalView[];
  /** Все передачи игрока, новые сверху. */
  handoffs: HandoffView[];
  dialogs: DialogView[];
  /** null — данные ещё не загружены. */
  contactWeek: ContactWeek | null;
  /** Контакты за всю загруженную историю по порядку. */
  contacts: Contact[];
  /** Дата «сегодня», YYYY-MM-DD. null — данные ещё не загружены. */
  asOf: string | null;
  /** Невыполненные напоминания, ближайшие сверху. */
  reminders: ReminderView[];
  /** Новые сверху. */
  playerNotes: PlayerNoteView[];
}
