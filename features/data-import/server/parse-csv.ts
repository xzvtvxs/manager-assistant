import "server-only";

export interface CsvRow {
  /** Номер строки файла, с которой начинается запись. */
  line: number;
  cells: string[];
}

export class CsvSyntaxError extends Error {
  constructor(
    readonly line: number,
    message: string,
  ) {
    super(message);
  }
}

/** CSV с запятой, переносами LF или CRLF и стандартными кавычками. */
export function parseCsv(text: string): CsvRow[] {
  const rows: CsvRow[] = [];
  // Ячейка: в кавычках (внутри `""` — экранированная кавычка) либо без них.
  const cellPattern = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/y;
  let line = 1;
  let row: CsvRow = { line, cells: [] };

  while (true) {
    const match = cellPattern.exec(text);
    if (!match) throw new CsvSyntaxError(line, "ошибка в кавычках или переносе строки");
    const [raw, quoted, plain, separator] = match;
    row.cells.push(quoted === undefined ? plain : quoted.replaceAll('""', '"'));
    line += raw.split("\n").length - 1;
    if (separator === ",") continue;

    rows.push(row);
    if (separator === "") break;
    row = { line, cells: [] };
  }

  // Пустые строки в конце файла — не записи.
  while (rows.length && rows[rows.length - 1].cells.every((cell) => cell === "") && rows[rows.length - 1].cells.length === 1) {
    rows.pop();
  }
  return rows;
}
