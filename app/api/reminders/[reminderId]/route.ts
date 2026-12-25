import { reminderUpdateSchema } from "@/features/reminders/schemas";
import { updateReminder } from "@/features/reminders/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody, readId } from "@/shared/server/http";

export async function PATCH(request: Request, { params }: RouteContext<"/api/reminders/[reminderId]">) {
  try {
    const id = readId((await params).reminderId);
    await updateReminder(getDb(), id, await readBody(request, reminderUpdateSchema));
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
