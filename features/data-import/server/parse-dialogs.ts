import "server-only";
import { describeIssue, dialogsFileSchema, type DialogsFile } from "../schemas";
import { decodeUtf8, type ParseResult } from "./import-error";

const FILE = "dialogs.json";

function formatPath(path: PropertyKey[]): string {
  return path.reduce<string>(
    (result, key) => (typeof key === "number" ? `${result}[${key}]` : result ? `${result}.${String(key)}` : String(key)),
    "",
  );
}

/** ID диалога помогает найти место в файле быстрее, чем номер в массиве. */
function dialogLabel(root: unknown, path: PropertyKey[]): string {
  if (path[0] !== "dialogs" || typeof path[1] !== "number") return "";
  const dialog = (root as { dialogs: unknown[] }).dialogs[path[1]] as { dialog_id?: unknown } | null | undefined;
  const id = dialog?.dialog_id;
  return typeof id === "string" && id.trim() ? ` (${id.trim()})` : "";
}

export function parseDialogs(bytes: Uint8Array): ParseResult<DialogsFile> {
  const text = decodeUtf8(bytes);
  if (text === null) return { issues: [`${FILE}: файл должен быть в кодировке UTF-8`] };

  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    return { issues: [`${FILE}: файл пустой или содержит некорректный JSON`] };
  }

  const parsed = dialogsFileSchema.safeParse(root, { error: describeIssue });
  if (!parsed.success) {
    return {
      issues: parsed.error.issues.map(({ path, message }) =>
        path.length ? `${FILE}, ${formatPath(path)}${dialogLabel(root, path)}: ${message}` : `${FILE}: ${message}`,
      ),
    };
  }

  const issues: string[] = [];
  const seen = new Set<string>();
  for (const { dialog_id } of parsed.data.dialogs) {
    if (seen.has(dialog_id)) issues.push(`${FILE}: dialog_id ${dialog_id} повторяется`);
    seen.add(dialog_id);
  }
  return issues.length ? { issues } : { data: parsed.data };
}
