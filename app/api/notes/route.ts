import { newNoteSchema } from "@/features/notes/schemas";
import { createNote } from "@/features/notes/server/actions";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody } from "@/shared/server/http";

export async function POST(request: Request) {
  try {
    return Response.json(await createNote(getDb(), await readBody(request, newNoteSchema)), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
