import { refineRequestSchema } from "@/features/ai-text/schemas";
import { refineReply } from "@/features/ai-text/server/refine-reply";
import { analysisDeps } from "@/features/analysis/server/deps";
import { errorResponse, readBody, readId } from "@/shared/server/http";

export async function POST(request: Request, { params }: RouteContext<"/api/replies/[replyId]/refine">) {
  try {
    const id = readId((await params).replyId);
    return Response.json(await refineReply(analysisDeps(), id, await readBody(request, refineRequestSchema)));
  } catch (error) {
    return errorResponse(error);
  }
}
