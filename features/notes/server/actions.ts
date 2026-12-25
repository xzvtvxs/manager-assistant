import "server-only";
import { AppError } from "@/shared/server/errors";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import type { NewNote } from "../schemas";

const notFound = () => new AppError("not_found", "Заметка не найдена.", 404);

export async function createNote(db: PrismaClient, input: NewNote): Promise<{ id: number }> {
  const player = await db.player.findUnique({ where: { id: input.playerId }, select: { id: true } });
  if (!player) throw new AppError("not_found", "Игрок не найден.", 404);
  return db.playerNote.create({ data: input, select: { id: true } });
}

export async function updateNote(db: PrismaClient, id: number, text: string): Promise<void> {
  const { count } = await db.playerNote.updateMany({ where: { id }, data: { text } });
  if (count === 0) throw notFound();
}

export async function deleteNote(db: PrismaClient, id: number): Promise<void> {
  const { count } = await db.playerNote.deleteMany({ where: { id } });
  if (count === 0) throw notFound();
}
