import "server-only";
import { describeIssue, playerRowSchema, type PlayerRow } from "../schemas";
import { decodeUtf8, type ParseResult } from "./import-error";
import { CsvSyntaxError, parseCsv, type CsvRow } from "./parse-csv";

const FILE = "players.csv";
const COLUMNS = Object.keys(playerRowSchema.shape);

function checkHeader(header: string[]): string[] {
  const missing = COLUMNS.filter((column) => !header.includes(column));
  const unknown = header.filter((column) => !COLUMNS.includes(column));
  const repeated = header.filter((column, index) => header.indexOf(column) !== index);
  return [
    ...(missing.length ? [`${FILE}: не хватает колонок: ${missing.join(", ")}`] : []),
    ...(unknown.length ? [`${FILE}: неизвестные колонки: ${unknown.map((name) => name || "(пустая)").join(", ")}`] : []),
    ...(repeated.length ? [`${FILE}: колонки повторяются: ${repeated.join(", ")}`] : []),
  ];
}

export function parsePlayers(bytes: Uint8Array): ParseResult<PlayerRow[]> {
  const text = decodeUtf8(bytes);
  if (text === null) return { issues: [`${FILE}: файл должен быть в кодировке UTF-8`] };

  let rows: CsvRow[];
  try {
    rows = parseCsv(text);
  } catch (error) {
    if (error instanceof CsvSyntaxError) return { issues: [`${FILE}, строка ${error.line}: ${error.message}`] };
    throw error;
  }
  if (rows.length === 0) return { issues: [`${FILE}: файл пустой`] };

  const header = rows[0].cells.map((cell) => cell.trim());
  const headerIssues = checkHeader(header);
  if (headerIssues.length) return { issues: headerIssues };

  const issues: string[] = [];
  const players: PlayerRow[] = [];
  const seen = new Set<string>();
  for (const { line, cells } of rows.slice(1)) {
    if (cells.length !== header.length) {
      issues.push(`${FILE}, строка ${line}: столбцов ${cells.length}, ожидается ${header.length}`);
      continue;
    }
    const record = Object.fromEntries(header.map((column, index) => [column, cells[index]]));
    const parsed = playerRowSchema.safeParse(record, { error: describeIssue });
    if (!parsed.success) {
      issues.push(...parsed.error.issues.map((issue) => `${FILE}, строка ${line}, ${issue.path.join(".")}: ${issue.message}`));
      continue;
    }
    const { player_id } = parsed.data;
    if (seen.has(player_id)) issues.push(`${FILE}, строка ${line}: player_id ${player_id} повторяется`);
    seen.add(player_id);
    players.push(parsed.data);
  }
  return issues.length ? { issues } : { data: players };
}
