import { connection } from "next/server";
import { getProgress, startBatch } from "@/features/analysis/server/analyze-batch";
import { analysisDeps } from "@/features/analysis/server/deps";
import { getDb } from "@/shared/server/db";
import { errorResponse } from "@/shared/server/http";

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
    return Response.json(await startBatch(analysisDeps()), { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
