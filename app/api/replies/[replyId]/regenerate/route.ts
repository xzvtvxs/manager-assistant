import { regenerateRequestSchema } from "@/features/ai-text/schemas";
import { regenerateReply } from "@/features/ai-text/server/generate-replies";
import { analysisDeps } from "@/features/analysis/server/deps";
import { errorResponse, readBody, readId } from "@/shared/server/http";

export async function POST(request: Request, { params }: RouteContext<"/api/replies/[replyId]/regenerate">) {
  try {
    const id = readId((await params).replyId);
    return Response.json(await regenerateReply(analysisDeps(), id, await readBody(request, regenerateRequestSchema)));
  } catch (error) {
    return errorResponse(error);
  }
}
