import { signalCheckSchema } from "@/features/work/schemas";
import { setSignalStatus } from "@/features/work/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody } from "@/shared/server/http";

export async function PUT(request: Request) {
  try {
    await setSignalStatus(getDb(), await readBody(request, signalCheckSchema));
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
