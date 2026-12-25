import { connection } from "next/server";
import { getTeamOverview } from "@/features/review/server/queries";
import { getDb } from "@/shared/server/db";
import { errorResponse } from "@/shared/server/http";

export async function GET() {
  await connection();
  try {
    return Response.json(await getTeamOverview(getDb()));
  } catch (error) {
    return errorResponse(error);
  }
}
