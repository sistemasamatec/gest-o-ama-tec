type RowObject = Record<string, unknown>;
type WorksheetData = {
  name?: string;
  rows: RowObject[] | unknown[][];
  columns?: string[];
  matrix?: boolean;
};
type WorkbookData = {
  SheetNames: string[];
  Sheets: Record<string, WorksheetData>;
};

function columnsFor(rows: RowObject[], configured?: string[]): string[] {
  if (configured?.length) return configured;
  const columns = new Set<string>();
  rows.forEach((row) => Object.keys(row || {}).forEach((key) => columns.add(key)));
  return [...columns];
}

function matrixFor(sheet: WorksheetData): unknown[][] {
  if (sheet.matrix) return sheet.rows as unknown[][];
  const rows = sheet.rows as RowObject[];
  const columns = columnsFor(rows, sheet.columns);
  return [columns, ...rows.map((row) => columns.map((column) => row?.[column] ?? ""))];
}

function csvCell(value: unknown): string {
  const text = value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function normalizeCell(value: any): unknown {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (value && typeof value === "object") {
    if (typeof value.text === "string") return value.text;
    if ("result" in value) return value.result;
    if (Array.isArray(value.richText)) return value.richText.map((part: any) => part.text || "").join("");
  }
  return value ?? "";
}

export const utils = {
  json_to_sheet<T extends object>(rows: T[]): WorksheetData {
    const safeRows = (Array.isArray(rows) ? rows : []) as unknown as RowObject[];
    return { rows: safeRows, columns: columnsFor(safeRows) };
  },
  book_new(): WorkbookData {
    return { SheetNames: [], Sheets: {} };
  },
  book_append_sheet(workbook: WorkbookData, sheet: WorksheetData, name: string): void {
    const safeName = String(name || "Sheet").replace(/[\\/*?:\[\]]/g, "_").slice(0, 31) || "Sheet";
    let uniqueName = safeName;
    let suffix = 1;
    while (workbook.Sheets[uniqueName]) {
      const ending = `_${suffix++}`;
      uniqueName = safeName.slice(0, 31 - ending.length) + ending;
    }
    sheet.name = uniqueName;
    workbook.SheetNames.push(uniqueName);
    workbook.Sheets[uniqueName] = sheet;
  },
  sheet_to_csv(sheet: WorksheetData): string {
    return matrixFor(sheet).map((row) => row.map(csvCell).join(",")).join("\r\n");
  },
  sheet_to_json(sheet: WorksheetData): RowObject[] {
    const matrix = matrixFor(sheet);
    if (matrix.length < 2) return [];
    const headers = matrix[0].map((value) => String(value ?? "").trim());
    return matrix.slice(1).filter((row) => row.some((value) => value !== null && value !== undefined && value !== ""))
      .map((row) => Object.fromEntries(headers.map((header, index) => [header, normalizeCell(row[index])])));
  },
};

async function loadExcelJS() {
  const mod: any = await import("exceljs");
  return mod?.Workbook ? mod : (mod?.default ?? mod);
}

export async function read(
  data: string | ArrayBuffer | Uint8Array,
  options: { type?: "binary" | "array" } = {},
): Promise<WorkbookData> {
  void options;
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  let input: Uint8Array;
  if (typeof data === "string") {
    input = Uint8Array.from(data, (character) => character.charCodeAt(0) & 0xff);
  } else if (data instanceof Uint8Array) {
    input = data;
  } else {
    input = new Uint8Array(data);
  }
  await workbook.xlsx.load(input as any);
  const result = utils.book_new();
  workbook.worksheets.forEach((worksheet) => {
    const rows: unknown[][] = [];
    worksheet.eachRow({ includeEmpty: false }, (row) => {
      const values = row.values as unknown[];
      rows.push(values.slice(1).map(normalizeCell));
    });
    result.SheetNames.push(worksheet.name);
    result.Sheets[worksheet.name] = { name: worksheet.name, rows, matrix: true };
  });
  return result;
}

export async function toXlsxBuffer(workbookData: WorkbookData): Promise<Uint8Array> {
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  for (const name of workbookData.SheetNames) {
    const source = workbookData.Sheets[name];
    const worksheet = workbook.addWorksheet(name.slice(0, 31));
    if (source.matrix) {
      worksheet.addRows(source.rows as unknown[][]);
      continue;
    }
    const rows = source.rows as RowObject[];
    const columns = columnsFor(rows, source.columns);
    if (columns.length > 0) {
      worksheet.columns = columns.map((key) => ({ header: key, key }));
      worksheet.addRows(rows);
    }
  }
  if (workbook.worksheets.length === 0) workbook.addWorksheet("Sheet1");
  return new Uint8Array(await workbook.xlsx.writeBuffer());
}

export async function writeFile(workbookData: WorkbookData, filename: string): Promise<void> {
  const buffer = await toXlsxBuffer(workbookData);
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
