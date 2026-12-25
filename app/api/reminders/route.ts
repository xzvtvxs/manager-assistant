import { connection, type NextRequest } from "next/server";
import { newReminderSchema } from "@/features/reminders/schemas";
import { createReminder } from "@/features/reminders/server/actions";
import { getReminders } from "@/features/reminders/server/queries";
import { getDb } from "@/shared/server/db";
import { errorResponse, readBody } from "@/shared/server/http";

export async function GET(request: NextRequest) {
  await connection();
  try {
    return Response.json(await getReminders(getDb(), request.nextUrl.searchParams.get("manager") || undefined));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    return Response.json(await createReminder(getDb(), await readBody(request, newReminderSchema)), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
