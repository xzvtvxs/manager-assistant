import { replyUseSchema } from "@/features/work/schemas";
import { markReplyUsed } from "@/features/work/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody, readId } from "@/shared/server/http";

export async function POST(request: Request, { params }: RouteContext<"/api/replies/[replyId]/use">) {
  try {
    const id = readId((await params).replyId);
    const { text } = await readBody(request, replyUseSchema);
    await markReplyUsed(getDb(), id, text);
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
