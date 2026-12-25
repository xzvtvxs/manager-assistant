import { connection, type NextRequest } from "next/server";
import { queueFiltersSchema } from "@/features/queue/schemas";
import { getQueue } from "@/features/queue/server/queries";
import { getDb } from "@/shared/server/db";
import { AppError } from "@/shared/server/errors";
import { errorResponse } from "@/shared/server/http";

export async function GET(request: NextRequest) {
  await connection();
  try {
    const filters = queueFiltersSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!filters.success) throw new AppError("invalid_filter", "Неизвестный уровень срочности.");
    return Response.json(await getQueue(getDb(), filters.data));
  } catch (error) {
    return errorResponse(error);
  }
}
