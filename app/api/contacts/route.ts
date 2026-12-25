import { connection, type NextRequest } from "next/server";
import { getContacts } from "@/features/contacts/server/queries";
import { getDb } from "@/shared/server/db";
import { errorResponse } from "@/shared/server/http";

export async function GET(request: NextRequest) {
  await connection();
  try {
    return Response.json(await getContacts(getDb(), request.nextUrl.searchParams.get("manager") || undefined));
  } catch (error) {
    return errorResponse(error);
  }
}
