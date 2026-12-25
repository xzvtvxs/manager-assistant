import "server-only";
import { DEPARTMENT_TITLES } from "@/features/analysis/criteria";
import { withoutMailings } from "@/features/mailings/message-id";
import { SIGNALS, type SignalRule } from "@/features/signals/criteria";
import { HANDOFF_STATUS_TITLES } from "@/features/work/labels";
import { formatDate } from "@/shared/lib/format-date";
import { AppError } from "@/shared/server/errors";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import type { HistoryEvent, HistoryResponse } from "../types";

/** Что уже делали по игроку, включая ответы и шаги прежних анализов. */
export async function getHistory(db: PrismaClient, playerId: string): Promise<HistoryResponse> {
  const player = await db.player.findUnique({
    where: { id: playerId },
    include: {
      handoffs: true,
      reminders: true,
      signalChecks: { where: { status: { not: "todo" } } },
      mailings: { where: { sentAt: { not: null } } },
      dialogs: {
        include: {
          messages: { where: { addedAt: { not: null }, usedReply: null } },
          analysisRuns: {
            where: { status: "completed" },
            include: {
              replyOptions: { where: { usedAt: { not: null } } },
              // Шаги с передачей и напоминанием видны по самой передаче и напоминанию.
              steps: { where: { status: { not: "todo" }, handoff: null, reminder: null } },
            },
          },
        },
      },
    },
  });
  if (!player) throw new AppError("not_found", "Игрок не найден.", 404);

  const events: HistoryEvent[] = [];
  const add = (kind: HistoryEvent["kind"], id: string | number, at: Date | null, title: string, text: string | null) => {
    if (at) events.push({ id: `${kind}-${id}`, kind, at: at.toISOString(), title, text });
  };

  // Сообщения рассылок видны по самим рассылкам.
  for (const { messages, analysisRuns } of player.dialogs) {
    for (const { id, author, addedAt, text } of withoutMailings(messages)) {
      add("message", id, addedAt, author === "player" ? "Добавлено сообщение игрока" : "Добавлено сообщение менеджера", text);
    }
    for (const run of analysisRuns) {
      add("analysis", run.id, run.finishedAt, "AI-анализ", run.summary);
      for (const { id, usedAt, usedText } of run.replyOptions) add("reply", id, usedAt, "Ответ отправлен", usedText);
      for (const { id, updatedAt, status, text } of run.steps) {
        add("step", id, updatedAt, status === "done" ? "Шаг выполнен" : "Шаг пропущен", text);
      }
    }
  }
  for (const { id, department, status, text, response, createdAt, updatedAt } of player.handoffs) {
    add("handoff", id, createdAt, `Передача: ${DEPARTMENT_TITLES[department]}`, text);
    if (status !== "open" || response) {
      add("handoff", `${id}-status`, updatedAt, `${DEPARTMENT_TITLES[department]}: ${HANDOFF_STATUS_TITLES[status].toLowerCase()}`, response);
    }
  }
  for (const { id, text, dueDate, createdAt, doneAt } of player.reminders) {
    add("reminder", id, createdAt, `Напоминание на ${formatDate(dueDate)}`, text);
    add("reminder", `${id}-done`, doneAt, "Напоминание выполнено", text);
  }
  for (const { id, rule, status, updatedAt } of player.signalChecks) {
    const title = SIGNALS[rule as SignalRule]?.title ?? rule;
    add("signal", id, updatedAt, status === "done" ? "Сигнал проверен" : "Сигнал пропущен", title);
  }
  for (const { mailingId, sentAt, text } of player.mailings) add("mailing", mailingId, sentAt, "Рассылка отправлена", text);

  return { events: events.sort((a, b) => (a.at === b.at ? 0 : a.at < b.at ? 1 : -1)) };
}
