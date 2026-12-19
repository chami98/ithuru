import { parseAmount } from "./money";

export const MAX_IMPORT_ROWS = 2000;
export const DATE_FORMATS = ["ymd", "dmy", "mdy"] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

export type Mapping = {
  date: number;
  dateFormat: DateFormat;
  /** Either one signed column, or separate money-out and money-in columns. */
  amount: number | null;
  debit: number | null;
  credit: number | null;
  /** For single-column files where spending is written as a positive number. */
  positiveIsExpense: boolean;
  payee: number | null;
  note: number | null;
  category: number | null;
};

export type ImportRow = { line: number; date: string; amountMinor: bigint; payee: string; note: string; categoryName: string };
export type ImportError = { line: number; message: string };

/** RFC 4180 with the delimiter taken from the first line: comma, semicolon or tab. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const firstLine = source.slice(0, source.search(/\r?\n|$/));
  const delimiter = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length] as const).sort((a, b) => b[1] - a[1])[0]![0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === delimiter) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && source[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export function parseDate(text: string, format: DateFormat): string | null {
  const parts = text.trim().split(/[T ]\d{1,2}:/)[0]!.split(/[-/.\s]+/).filter(Boolean);
  if (parts.length !== 3) return null;
  const order = parts[0]!.length === 4 ? "ymd" : format;
  const at = (unit: "y" | "m" | "d") => parts[order.indexOf(unit)]!;
  const monthText = at("m").toLowerCase();
  const month = /^\d+$/.test(monthText) ? Number(monthText) : MONTHS.indexOf(monthText.slice(0, 3)) + 1;
  const day = Number(at("d"));
  const rawYear = at("y");
  const year = rawYear.length === 2 ? 2000 + Number(rawYear) : Number(rawYear);
  if (!/^\d{1,2}$/.test(at("d")) || !/^(\d{2}|\d{4})$/.test(rawYear) || !month) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

/** Handles "1,250.00", "(450)", "-450", "450 DR", "LKR 450", "Rs.450". */
export function parseStatementAmount(text: string, currency: string): bigint | null {
  let value = text.trim();
  if (value === "") return null;
  let sign = 1n;
  if (/^\(.*\)$/.test(value)) [sign, value] = [-1n, value.slice(1, -1)];
  if (/\bdr\.?$/i.test(value)) [sign, value] = [-1n, value.replace(/\s*\bdr\.?$/i, "")];
  value = value.replace(/\s*\bcr\.?$/i, "").replace(/^([A-Z]{3}|rs\.?)\s*/i, "").replace(/\s/g, "");
  if (value.startsWith("-")) [sign, value] = [-1n, value.slice(1)];
  value = value.replace(/^\+/, "").replace(/^([A-Z]{3}|rs\.?)/i, "");
  // Spreadsheets often pad with zeros beyond the currency's places.
  value = value.replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
  const minor = parseAmount(value, currency);
  return minor === null || minor < 0n ? null : sign * minor;
}

export function mapRows(data: string[][], mapping: Mapping, currency: string, firstLine = 2) {
  const rows: ImportRow[] = [];
  const errors: ImportError[] = [];
  data.forEach((cells, i) => {
    const line = i + firstLine;
    const get = (column: number | null) => (column === null ? "" : (cells[column] ?? "").trim());
    const date = parseDate(get(mapping.date), mapping.dateFormat);
    if (!date) return errors.push({ line, message: `“${get(mapping.date)}” is not a date` });

    let amount: bigint | null;
    if (mapping.amount !== null) {
      amount = parseStatementAmount(get(mapping.amount), currency);
      if (amount !== null && mapping.positiveIsExpense) amount = -amount;
    } else {
      const debit = parseStatementAmount(get(mapping.debit), currency);
      const credit = parseStatementAmount(get(mapping.credit), currency);
      const abs = (v: bigint | null) => (v === null ? 0n : v < 0n ? -v : v);
      amount = debit === null && credit === null ? null : abs(credit) - abs(debit);
    }
    if (amount === null || amount === 0n) return errors.push({ line, message: "No usable amount" });
    rows.push({ line, date, amountMinor: amount, payee: get(mapping.payee).slice(0, 120), note: get(mapping.note).slice(0, 500), categoryName: get(mapping.category) });
  });
  return { rows, errors };
}

/** A starting point for the mapping, from the column headings. */
export function guessMapping(headers: string[], sample: string[][]): Mapping {
  const find = (...words: RegExp[]) => {
    for (const word of words) {
      const i = headers.findIndex((h) => word.test(h.toLowerCase()));
      if (i >= 0) return i;
    }
    return null;
  };
  const date = find(/date/) ?? 0;
  const debit = find(/debit/, /withdraw/, /money out/, /paid out/);
  const credit = find(/credit(?!.*card)/, /deposit/, /money in/, /paid in/);
  const split = debit !== null && credit !== null;
  const firsts = sample.map((r) => Number((r[date] ?? "").split(/[-/.\s]/)[0]));
  const seconds = sample.map((r) => Number((r[date] ?? "").split(/[-/.\s]/)[1]));
  const dateFormat: DateFormat = firsts.some((v) => v > 31) ? "ymd" : seconds.some((v) => v > 12) ? "mdy" : "dmy";
  return {
    date,
    dateFormat,
    amount: split ? null : (find(/amount/, /value/) ?? 1),
    debit: split ? debit : null,
    credit: split ? credit : null,
    positiveIsExpense: false,
    payee: find(/payee/, /merchant/, /description/, /narration/, /particular/, /detail/),
    note: find(/note/, /memo/, /remark/, /reference/),
    category: find(/category/),
  };
}
