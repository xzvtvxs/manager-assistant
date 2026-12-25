import { after, connection } from "next/server";
import { getProgress, startBatch } from "@/features/analysis/server/analyze-batch";
import { analysisDeps } from "@/features/analysis/server/deps";
import { getDb } from "@/shared/server/db";
import { errorResponse } from "@/shared/server/http";

/** Предел в секундах. Если пакет не успел, кнопку нужно нажать ещё раз. */
export const maxDuration = 300;

export async function GET() {
  await connection();
  try {
    return Response.json(await getProgress(getDb()));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST() {
  try {
    return Response.json(await startBatch(analysisDeps(), after), { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
