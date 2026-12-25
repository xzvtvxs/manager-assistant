import { mailingSchema } from "@/features/mailings/schemas";
import { deleteDraft, saveMailing } from "@/features/mailings/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody, readId } from "@/shared/server/http";

type Context = RouteContext<"/api/mailings/[mailingId]">;

/** Сохранить черновик или отправить рассылку. */
export async function PUT(request: Request, { params }: Context) {
  try {
    const id = readId((await params).mailingId);
    return Response.json(await saveMailing(getDb(), id, await readBody(request, mailingSchema)));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    await deleteDraft(getDb(), readId((await params).mailingId));
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
