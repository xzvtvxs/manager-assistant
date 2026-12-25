import { translationRequestSchema } from "@/features/ai-text/schemas";
import { translateTexts } from "@/features/ai-text/server/translate";
import { analysisDeps } from "@/features/analysis/server/deps";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody } from "@/shared/server/http";

export async function POST(request: Request) {
  try {
    const { texts } = await readBody(request, translationRequestSchema);
    const deps = { db: getDb(), generate: () => analysisDeps().generate };
    return Response.json({ translations: await translateTexts(deps, texts) });
  } catch (error) {
    return errorResponse(error);
  }
}
