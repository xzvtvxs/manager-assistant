import "server-only";
import { AppError } from "@/shared/server/errors";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import type { Aliases } from "../types";

export async function getAliases(db: PrismaClient): Promise<Aliases> {
  const rows = await db.playerAlias.findMany();
  return Object.fromEntries(rows.map(({ playerId, alias }) => [playerId, alias]));
}

/** null убирает псевдоним: игрок снова показывается по ID. */
export async function setAlias(db: PrismaClient, playerId: string, alias: string | null): Promise<void> {
  const player = await db.player.findUnique({ where: { id: playerId }, select: { id: true } });
  if (!player) throw new AppError("not_found", "Игрок не найден.", 404);
  if (alias === null) await db.playerAlias.deleteMany({ where: { playerId } });
  else await db.playerAlias.upsert({ where: { playerId }, create: { playerId, alias }, update: { alias } });
}
