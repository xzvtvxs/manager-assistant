import { connection, type NextRequest } from "next/server";
import { getChatStats } from "@/features/stats/server/queries";
import { getDb } from "@/shared/server/db";
import { errorResponse } from "@/shared/server/http";

export async function GET(request: NextRequest) {
  await connection();
  try {
    return Response.json(await getChatStats(getDb(), request.nextUrl.searchParams.get("manager") || undefined));
  } catch (error) {
    return errorResponse(error);
  }
}
