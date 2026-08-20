/**
 * Minimal, dependency-free CSV serialization (RFC 4180-style escaping): a
 * field is wrapped in double quotes if it contains a comma, a double quote,
 * or a newline, with any internal double quote doubled. This dataset is
 * simple flat/tabular data, so hand-rolling this is preferable to adding a
 * CSV library dependency (see `.claude/rules/general.md` — no new
 * dependencies without a clear reason).
 */
function escapeCsvField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

type CsvCell = string | number | null | undefined;

function cellToString(cell: CsvCell): string {
  if (cell === null || cell === undefined) {
    return "";
  }
  return String(cell);
}

/**
 * Builds a full CSV document (header row + data rows) from plain
 * string/number cells, joined with "\n". Every cell is escaped individually.
 */
export function toCsv(header: string[], rows: CsvCell[][]): string {
  const lines = [header, ...rows].map((row) =>
    row.map((cell) => escapeCsvField(cellToString(cell))).join(","),
  );
  return lines.join("\n");
}
