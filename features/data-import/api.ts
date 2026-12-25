import { api } from "@/shared/api/client";
import type { ImportSummary } from "./types";

export async function importFiles(form: FormData): Promise<ImportSummary> {
  return (await api.post<ImportSummary>("/import", form)).data;
}
