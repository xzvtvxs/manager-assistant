import { after, connection } from "next/server";
import { batchSchema } from "@/features/analysis/schemas";
import { getProgress, startBatch } from "@/features/analysis/server/analyze-batch";
import { analysisDeps } from "@/features/analysis/server/deps";
import { browserSession } from "@/shared/server/browser-session";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody } from "@/shared/server/http";

export async function GET() {
  await connection();
  try {
    return Response.json(await getProgress(getDb()));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const { dialogIds } = await readBody(request, batchSchema);
    const session = browserSession.getStore();
    const schedule = session ? (task: () => Promise<void>) => void session.background.push(task()) : after;
    return Response.json(await startBatch(analysisDeps(), schedule, dialogIds), { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
