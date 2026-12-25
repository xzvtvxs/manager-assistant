import "server-only";
import { AppError } from "@/shared/server/errors";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import type { ReviewInput } from "../schemas";

/** Решение хранится отдельно: само замечание AI не меняется. */
export async function saveReview(db: PrismaClient, noteId: number, { decision, comment }: ReviewInput): Promise<void> {
  const note = await db.qualityNote.findUnique({ where: { id: noteId }, select: { id: true } });
  if (!note) throw new AppError("not_found", "Замечание не найдено.", 404);
  if (decision === null) {
    await db.review.deleteMany({ where: { noteId } });
    return;
  }
  const data = { decision, comment: comment || null };
  await db.review.upsert({ where: { noteId }, create: { noteId, ...data }, update: data });
}
