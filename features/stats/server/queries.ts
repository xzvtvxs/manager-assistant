import "server-only";
import { latestCompletedRunIds } from "@/features/analysis/server/queries";
import { currentReplyStatus } from "@/features/dialogs/waiting";
import { withoutMailings } from "@/features/mailings/message-id";
import { SITUATION_LEVELS } from "@/features/queue/priority";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import type { SituationType } from "@/shared/server/generated/prisma/enums";
import { median, messagesByDay, responseMinutes } from "../calculate";
import type { ChatState, ChatStats, SituationStats } from "../types";

/**
 * Общая статистика по чатам, в которых есть сообщения. Менеджер — тот, кто ведёт чат.
 * Как и в очереди, учитывается последний успешный анализ, даже если он устарел.
 */
export async function getChatStats(db: PrismaClient, manager?: string): Promise<ChatStats> {
  const [lastImport, allDialogs, runIds] = await Promise.all([
    db.importRun.findFirst({ orderBy: { id: "desc" } }),
    db.dialog.findMany({
      where: { messages: { some: {} } },
      select: {
        id: true,
        playerId: true,
        manager: true,
        channel: true,
        messages: {
          orderBy: [{ sentAt: "asc" }, { position: "asc" }],
          select: { id: true, author: true, sentAt: true, sentAtRaw: true, addedAt: true },
        },
      },
    }),
    latestCompletedRunIds(db),
  ]);
  const runs = await db.analysisRun.findMany({
    where: { id: { in: runIds } },
    select: { dialogId: true, replyStatus: true, startedAt: true, situations: { select: { type: true, status: true } } },
  });
  const runByDialog = new Map(runs.map((run) => [run.dialogId, run]));

  const dialogs = manager ? allDialogs.filter((dialog) => dialog.manager === manager) : allDialogs;
  const messages = dialogs.flatMap((dialog) => dialog.messages);
  const playerMessages = messages.filter(({ author }) => author === "player").length;

  const states: Record<ChatState, number> = { needs_reply: 0, needs_follow_up: 0, no_action: 0, not_analyzed: 0 };
  const channels = new Map<string, number>();
  const situations = new Map<SituationType, SituationStats>();
  let criticalChats = 0;
  for (const { id, channel, messages } of dialogs) {
    const run = runByDialog.get(id);
    states[currentReplyStatus(run, withoutMailings(messages).at(-1)) ?? "not_analyzed"] += 1;
    channels.set(channel, (channels.get(channel) ?? 0) + 1);
    const found = run?.situations ?? [];
    if (found.some(({ type, status }) => status === "open" && SITUATION_LEVELS[type] === "critical")) criticalChats += 1;
    for (const { type, status } of found) {
      const row = situations.get(type) ?? { type, open: 0, total: 0 };
      row.total += 1;
      if (status === "open") row.open += 1;
      situations.set(type, row);
    }
  }

  return {
    asOf: lastImport?.asOf ?? null,
    managers: [...new Set(allDialogs.map((dialog) => dialog.manager))].sort((a, b) => a.localeCompare(b, "ru")),
    chats: dialogs.length,
    players: new Set(dialogs.map(({ playerId }) => playerId)).size,
    messages: { player: playerMessages, manager: messages.length - playerMessages },
    criticalChats,
    medianResponseMinutes: median(dialogs.flatMap((dialog) => responseMinutes(withoutMailings(dialog.messages)))),
    states,
    days: messagesByDay(messages),
    channels: [...channels]
      .map(([channel, chats]) => ({ channel, chats }))
      .sort((a, b) => b.chats - a.chats || a.channel.localeCompare(b.channel)),
    situations: [...situations.values()].sort((a, b) => b.open - a.open || b.total - a.total),
  };
}
