import { connection } from "next/server";
import { getPlayerDetails } from "@/features/dialogs/server/queries";
import { getDb } from "@/shared/server/db";
import { errorResponse } from "@/shared/server/http";

export async function GET(_request: Request, { params }: RouteContext<"/api/players/[playerId]">) {
  await connection();
  try {
    return Response.json(await getPlayerDetails(getDb(), (await params).playerId));
  } catch (error) {
    return errorResponse(error);
  }
}
