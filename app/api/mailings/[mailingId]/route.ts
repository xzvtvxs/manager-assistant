import { mailingSchema, sentUpdateSchema } from "@/features/mailings/schemas";
import { deleteDraft, saveMailing, setSent } from "@/features/mailings/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody, readId } from "@/shared/server/http";

type Context = RouteContext<"/api/mailings/[mailingId]">;

/** Сохранить или подтвердить черновик. */
export async function PUT(request: Request, { params }: Context) {
  try {
    const id = readId((await params).mailingId);
    return Response.json(await saveMailing(getDb(), id, await readBody(request, mailingSchema)));
  } catch (error) {
    return errorResponse(error);
  }
}

/** Отметки об отправке. */
export async function PATCH(request: Request, { params }: Context) {
  try {
    const id = readId((await params).mailingId);
    await setSent(getDb(), id, await readBody(request, sentUpdateSchema));
    return new Response(null, { status: 204 });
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
