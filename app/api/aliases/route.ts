import { connection } from "next/server";
import { getAliases } from "@/features/aliases/server/aliases";
import { getDb } from "@/shared/server/db";
import { errorResponse } from "@/shared/server/http";

export async function GET() {
  await connection();
  try {
    return Response.json(await getAliases(getDb()));
  } catch (error) {
    return errorResponse(error);
  }
}
