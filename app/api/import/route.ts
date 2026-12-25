import { importData } from "@/features/data-import/server/import-data";
import { getDb } from "@/shared/server/db";
import { AppError } from "@/shared/server/errors";
import { errorResponse } from "@/shared/server/http";

async function readFiles(request: Request) {
  const form = await request.formData().catch(() => null);
  const dialogs = form?.get("dialogs");
  const players = form?.get("players");
  if (!(dialogs instanceof File) || !(players instanceof File)) {
    throw new AppError("import_files_missing", "Выберите оба файла: dialogs.json и players.csv.");
  }
  return {
    dialogs: new Uint8Array(await dialogs.arrayBuffer()),
    players: new Uint8Array(await players.arrayBuffer()),
  };
}

export async function POST(request: Request) {
  try {
    return Response.json(await importData(getDb(), await readFiles(request)));
  } catch (error) {
    return errorResponse(error);
  }
}
