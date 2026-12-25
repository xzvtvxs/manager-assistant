export interface ImportSummary {
  /** Дата «сегодня» для сигналов и сроков, YYYY-MM-DD. */
  asOf: string;
  players: number;
  dialogs: number;
  messages: number;
  newDialogs: number;
  /** Диалоги, у которых изменилась переписка или профиль: их прежний анализ устарел. */
  changedDialogs: number;
}
