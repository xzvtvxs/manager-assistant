import { handoffUpdateSchema } from "@/features/work/schemas";
import { setHandoffStatus } from "@/features/work/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody, readId } from "@/shared/server/http";

export async function PATCH(request: Request, { params }: RouteContext<"/api/handoffs/[handoffId]">) {
  try {
    const id = readId((await params).handoffId);
    const { status } = await readBody(request, handoffUpdateSchema);
    await setHandoffStatus(getDb(), id, status);
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
