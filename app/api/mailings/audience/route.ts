import { connection } from "next/server";
import { getAudience } from "@/features/mailings/server/queries";
import { getDb } from "@/shared/server/db";
import { errorResponse } from "@/shared/server/http";

export async function GET() {
  await connection();
  try {
    return Response.json(await getAudience(getDb()));
  } catch (error) {
    return errorResponse(error);
  }
}
