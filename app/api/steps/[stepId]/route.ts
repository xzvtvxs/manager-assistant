import { stepUpdateSchema } from "@/features/work/schemas";
import { setStepStatus } from "@/features/work/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody, readId } from "@/shared/server/http";

export async function PATCH(request: Request, { params }: RouteContext<"/api/steps/[stepId]">) {
  try {
    const id = readId((await params).stepId);
    const { status } = await readBody(request, stepUpdateSchema);
    await setStepStatus(getDb(), id, status);
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
