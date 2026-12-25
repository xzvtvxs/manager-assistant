import "server-only";
import { latestCompletedRunIds } from "@/features/analysis/server/queries";
import { restrictionReasons } from "@/features/analysis/server/safety";
import { contactWeek, isSelfExcluded, weekStatus } from "@/features/contacts/calculate";
import { managersOf } from "@/features/queue/server/queries";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import { MailingChannel } from "@/shared/server/generated/prisma/enums";
import type { AudienceResponse, MailingsResponse } from "../types";

/** Канал диалога в файле — произвольная строка. null — такой канал рассылка не поддерживает. */
export function toChannel(channel: string | undefined): MailingChannel | null {
  const key = channel?.trim().toLowerCase() ?? "";
  return Object.hasOwn(MailingChannel, key) ? (key as MailingChannel) : null;
}

/** Все игроки базы. Самоисключённые тоже в списке, чтобы было видно, кого рассылка не затронет. */
export async function getAudience(db: PrismaClient): Promise<AudienceResponse> {
  const lastImport = await db.importRun.findFirst({ orderBy: { id: "desc" } });
  if (!lastImport) return { players: [] };

  const runIds = await latestCompletedRunIds(db);
  const players = await db.player.findMany({
    orderBy: { id: "asc" },
    include: {
      dialogs: {
        where: { messages: { some: {} } },
        select: {
          manager: true,
          channel: true,
          messages: { select: { author: true, sentAt: true, sentAtRaw: true } },
          analysisRuns: { where: { id: { in: runIds } }, select: { situations: { select: { type: true } } } },
        },
      },
    },
  });
  return {
    players: players.map((player) => {
      const { dialogs } = player;
      const situations = dialogs.flatMap(({ analysisRuns }) => analysisRuns.flatMap((run) => run.situations));
      const lastTime = ({ messages }: (typeof dialogs)[number]) =>
        messages.reduce((latest, { sentAt }) => Math.max(latest, sentAt.getTime()), -Infinity);
      const lastDialog = [...dialogs].sort((a, b) => lastTime(b) - lastTime(a))[0];
      const week = contactWeek(dialogs.flatMap(({ messages }) => messages), player.accountStatus, lastImport.asOf);
      return {
        playerId: player.id,
        managers: managersOf(player),
        brand: player.brand,
        language: player.language,
        status: player.status,
        manager: player.manager,
        favoriteGame: player.favoriteGame,
        channel: toChannel(lastDialog?.channel),
        needsContact: weekStatus(week) === "needed",
        isForbidden: week.isForbidden,
        restrictions: restrictionReasons(player, situations),
        hasOptedOut: situations.some(({ type }) => type === "opt_out"),
      };
    }),
  };
}

export async function getMailings(db: PrismaClient): Promise<MailingsResponse> {
  const mailings = await db.mailing.findMany({
    orderBy: { id: "desc" },
    include: {
      recipients: { orderBy: { playerId: "asc" }, include: { player: { select: { accountStatus: true } } } },
    },
  });
  return {
    mailings: mailings.map(({ id, manager, textRu, textEn, confirmedAt, updatedAt, recipients }) => ({
      id,
      manager,
      textRu,
      textEn,
      confirmedAt: confirmedAt?.toISOString() ?? null,
      updatedAt: updatedAt.toISOString(),
      recipients: recipients.map(({ playerId, channel, text, sentAt, player }) => ({
        playerId,
        channel,
        text,
        sentAt: sentAt?.toISOString() ?? null,
        isForbidden: isSelfExcluded(player.accountStatus),
      })),
    })),
  };
}
