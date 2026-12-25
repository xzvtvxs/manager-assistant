import { connection } from "next/server";
import { getHistory } from "@/features/history/server/queries";
import { getDb } from "@/shared/server/db";
import { errorResponse } from "@/shared/server/http";

export async function GET(_request: Request, { params }: RouteContext<"/api/players/[playerId]/history">) {
  await connection();
  try {
    return Response.json(await getHistory(getDb(), (await params).playerId));
  } catch (error) {
    return errorResponse(error);
  }
}
