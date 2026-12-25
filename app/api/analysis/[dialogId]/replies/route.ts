import { addReplies, refreshReplies } from "@/features/ai-text/server/generate-replies";
import { analysisDeps } from "@/features/analysis/server/deps";
import { errorResponse } from "@/shared/server/http";

type Context = RouteContext<"/api/analysis/[dialogId]/replies">;

export async function POST(_request: Request, { params }: Context) {
  try {
    const { dialogId } = await params;
    return Response.json(await addReplies(analysisDeps(), dialogId), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(_request: Request, { params }: Context) {
  try {
    const { dialogId } = await params;
    return Response.json(await refreshReplies(analysisDeps(), dialogId));
  } catch (error) {
    return errorResponse(error);
  }
}
