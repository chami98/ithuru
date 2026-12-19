import "server-only";
import ExcelJS from "exceljs";
import { MAX_IMPORT_ROWS, parseCsv } from "@/domain/import";

export class UnreadableFileError extends Error {}

function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if ("richText" in value) return value.richText.map((t) => t.text).join("");
    if ("result" in value) return cellText(value.result as ExcelJS.CellValue);
    if ("text" in value) return String(value.text);
    return "";
  }
  return String(value);
}

/** First sheet of an .xlsx, or a CSV file, as rows of text. */
export async function readTable(name: string, bytes: Buffer): Promise<string[][]> {
  let rows: string[][];
  if (bytes.subarray(0, 2).toString() === "PK") {
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(bytes as unknown as ExcelJS.Buffer);
      const sheet = workbook.worksheets[0];
      rows = [];
      sheet?.eachRow((row) => {
        if (rows.length > MAX_IMPORT_ROWS + 1) return;
        const cells = Array.from({ length: sheet.columnCount }, (_, i) => cellText(row.getCell(i + 1).value));
        if (cells.some((c) => c.trim() !== "")) rows.push(cells);
      });
    } catch {
      throw new UnreadableFileError("That Excel file could not be read. Save it as .xlsx or CSV.");
    }
  } else if (/\.(csv|tsv|txt)$/i.test(name) && !bytes.includes(0)) {
    rows = parseCsv(bytes.toString("utf8"));
  } else {
    throw new UnreadableFileError("Choose a .csv or .xlsx file. Old .xls files are not supported.");
  }
  if (rows.length < 2) throw new UnreadableFileError("The file needs a heading row and at least one transaction.");
  if (rows.length > MAX_IMPORT_ROWS + 1) throw new UnreadableFileError(`Split the file: ${MAX_IMPORT_ROWS} rows at most.`);
  return rows;
}
