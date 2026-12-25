import { newMessageSchema } from "@/features/messages/schemas";
import { addMessage } from "@/features/messages/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody } from "@/shared/server/http";

export async function POST(request: Request) {
  try {
    return Response.json(await addMessage(getDb(), await readBody(request, newMessageSchema)), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
