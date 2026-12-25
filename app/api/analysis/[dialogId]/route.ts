import { analyzeDialog } from "@/features/analysis/server/analyze-dialog";
import { analysisDeps } from "@/features/analysis/server/deps";
import { errorResponse } from "@/shared/server/http";

export async function POST(_request: Request, { params }: RouteContext<"/api/analysis/[dialogId]">) {
  try {
    const { dialogId } = await params;
    return Response.json(await analyzeDialog(analysisDeps(), dialogId));
  } catch (error) {
    return errorResponse(error);
  }
}
