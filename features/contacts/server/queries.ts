import "server-only";
import { managersOf } from "@/features/queue/server/queries";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import { contactWeek } from "../calculate";
import type { ContactsResponse } from "../types";

/** Контакты за неделю со всеми игроками базы, а не только с теми, кто есть в очереди. */
export async function getContacts(db: PrismaClient, manager?: string): Promise<ContactsResponse> {
  const lastImport = await db.importRun.findFirst({ orderBy: { id: "desc" } });
  if (!lastImport) return { asOf: null, players: [] };

  const players = await db.player.findMany({
    orderBy: { id: "asc" },
    select: {
      id: true,
      manager: true,
      accountStatus: true,
      dialogs: {
        where: { messages: { some: {} } },
        select: { manager: true, messages: { select: { author: true, sentAt: true, sentAtRaw: true } } },
      },
    },
  });
  return {
    asOf: lastImport.asOf,
    players: players
      .map((player) => ({
        playerId: player.id,
        managers: managersOf(player),
        ...contactWeek(player.dialogs.flatMap(({ messages }) => messages), player.accountStatus, lastImport.asOf),
      }))
      .filter(({ managers }) => !manager || managers.includes(manager)),
  };
}
