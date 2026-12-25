import { noteUpdateSchema } from "@/features/notes/schemas";
import { deleteNote, updateNote } from "@/features/notes/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody, readId } from "@/shared/server/http";

type Context = RouteContext<"/api/notes/[noteId]">;

export async function PATCH(request: Request, { params }: Context) {
  try {
    const id = readId((await params).noteId);
    await updateNote(getDb(), id, (await readBody(request, noteUpdateSchema)).text);
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    await deleteNote(getDb(), readId((await params).noteId));
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
