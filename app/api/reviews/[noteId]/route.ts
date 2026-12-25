import { reviewSchema } from "@/features/review/schemas";
import { saveReview } from "@/features/review/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody, readId } from "@/shared/server/http";

export async function PUT(request: Request, { params }: RouteContext<"/api/reviews/[noteId]">) {
  try {
    const id = readId((await params).noteId);
    await saveReview(getDb(), id, await readBody(request, reviewSchema));
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
