import { deleteMessage } from "@/features/messages/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse } from "@/shared/server/http";

export async function DELETE(_request: Request, { params }: RouteContext<"/api/messages/[messageId]">) {
  try {
    await deleteMessage(getDb(), (await params).messageId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
