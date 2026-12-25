import { sendPending } from "@/features/mailings/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse, readId } from "@/shared/server/http";

/** Отправить в чаты сообщения подтверждённой рассылки, которых там ещё нет. */
export async function POST(_request: Request, { params }: RouteContext<"/api/mailings/[mailingId]/send">) {
  try {
    await sendPending(getDb(), readId((await params).mailingId));
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
