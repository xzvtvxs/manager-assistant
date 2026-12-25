import { newHandoffSchema } from "@/features/work/schemas";
import { createHandoff } from "@/features/work/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody } from "@/shared/server/http";

export async function POST(request: Request) {
  try {
    return Response.json(await createHandoff(getDb(), await readBody(request, newHandoffSchema)), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
