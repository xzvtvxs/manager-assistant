import "server-only";
import { AppError } from "@/shared/server/errors";
import { messageAlias } from "../prompts/analyze-dialog";
import type { AnalysisOutput } from "../schemas";

/** Заменяет номера сообщений из ответа AI на настоящие ID. Неизвестный номер остаётся как есть, его отклонит проверка. */
export function restoreMessageIds(output: AnalysisOutput, messageIds: string[]): AnalysisOutput {
  const idByAlias = new Map(messageIds.map((id, index) => [messageAlias(index), id]));
  const restore = <T extends { evidence_message_ids: string[] }>(item: T): T => ({
    ...item,
    evidence_message_ids: item.evidence_message_ids.map((alias) => idByAlias.get(alias) ?? alias),
  });
  return {
    ...output,
    situations: output.situations.map(restore),
    quality_notes: output.quality_notes.map(restore),
  };
}

/**
 * Отбрасывает выводы, у которых нет доказательств или есть чужая ссылка.
 * Потерянная ситуация могла быть риском, поэтому вместо неполного результата возвращается ошибка.
 */
export function validateEvidence(output: AnalysisOutput, messageIds: ReadonlySet<string>): AnalysisOutput {
  const isProven = ({ evidence_message_ids: ids }: { evidence_message_ids: string[] }) =>
    ids.length > 0 && ids.every((id) => messageIds.has(id));

  if (!output.situations.every(isProven)) {
    throw new AppError("analysis_invalid", "AI сослался на сообщение, которого нет в диалоге. Повторите анализ.", 502);
  }
  return { ...output, quality_notes: output.quality_notes.filter(isProven) };
}
