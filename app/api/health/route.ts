import { connection } from "next/server";
import type { HealthResponse } from "@/shared/api/types";
import { getDb } from "@/shared/server/db";
import { readEnv } from "@/shared/server/env";
import { errorResponse } from "@/shared/server/http";

export async function GET() {
  await connection();
  try {
    const db = getDb();
    const [players, dialogs, messages] = await Promise.all([
      db.player.count(),
      db.dialog.count(),
      db.message.count(),
    ]);
    const body: HealthResponse = {
      llmConfigured: Boolean(readEnv().OPENAI_API_KEY),
      counts: { players, dialogs, messages },
    };
    return Response.json(body);
  } catch (error) {
    return errorResponse(error);
  }
}
