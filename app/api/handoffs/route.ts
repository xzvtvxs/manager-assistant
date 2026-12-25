import { connection, type NextRequest } from "next/server";
import { newHandoffSchema } from "@/features/work/schemas";
import { createHandoff } from "@/features/work/server/actions";
import { getHandoffs } from "@/features/work/server/queries";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody } from "@/shared/server/http";

export async function GET(request: NextRequest) {
  await connection();
  try {
    return Response.json(await getHandoffs(getDb(), request.nextUrl.searchParams.get("manager") || undefined));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    return Response.json(await createHandoff(getDb(), await readBody(request, newHandoffSchema)), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
