import { connection } from "next/server";
import { mailingSchema } from "@/features/mailings/schemas";
import { saveMailing } from "@/features/mailings/server/actions";
import { getMailings } from "@/features/mailings/server/queries";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody } from "@/shared/server/http";

export async function GET() {
  await connection();
  try {
    return Response.json(await getMailings(getDb()));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    return Response.json(await saveMailing(getDb(), null, await readBody(request, mailingSchema)), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
