export interface ReminderView {
  id: number;
  playerId: string;
  stepId: number | null;
  text: string;
  /** YYYY-MM-DD. */
  dueDate: string;
  isDone: boolean;
}

export interface RemindersResponse {
  /** Дата «сегодня», YYYY-MM-DD. null — данные ещё не загружены. */
  asOf: string | null;
  /** Невыполненные, ближайшие сверху. */
  reminders: ReminderView[];
}
