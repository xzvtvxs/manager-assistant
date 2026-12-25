import { aliasUpdateSchema } from "@/features/aliases/schemas";
import { setAlias } from "@/features/aliases/server/aliases";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody } from "@/shared/server/http";

export async function PUT(request: Request, { params }: RouteContext<"/api/players/[playerId]/alias">) {
  try {
    const { alias } = await readBody(request, aliasUpdateSchema);
    await setAlias(getDb(), (await params).playerId, alias);
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
