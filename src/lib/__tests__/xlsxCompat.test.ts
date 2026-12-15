import { describe, expect, it } from "vitest";
import { read, toXlsxBuffer, utils } from "../xlsxCompat";

describe("xlsxCompat", () => {
  it("round-trips JSON rows through worksheet JSON", () => {
    const rows = [
      { Cliente: "Ama Tec", Valor: 12500 },
      { Cliente: "Draimar", Valor: 65000 },
    ];
    const worksheet = utils.json_to_sheet(rows);
    expect(utils.sheet_to_json(worksheet)).toEqual(rows);
  });

  it("exports CSV with quoted commas, quotes and newlines", () => {
    const worksheet = utils.json_to_sheet([
      { Descrição: "Serviço, manutenção", Valor: 1200 },
      { Descrição: 'Peça "original"', Valor: 4500 },
    ]);
    expect(utils.sheet_to_csv(worksheet)).toBe(
      'Descrição,Valor\r\n"Serviço, manutenção",1200\r\n"Peça ""original""",4500',
    );
  });

  it("writes and reads a real XLSX workbook through ExcelJS", async () => {
    const workbook = utils.book_new();
    utils.book_append_sheet(workbook, utils.json_to_sheet([
      { Cliente: "Ama Tec", Valor: 12000 },
      { Cliente: "Draimar", Valor: 34000 },
    ]), "Movimentos");
    const buffer = await toXlsxBuffer(workbook);
    const imported = await read(buffer, { type: "array" });
    expect(imported.SheetNames).toEqual(["Movimentos"]);
    expect(utils.sheet_to_json(imported.Sheets.Movimentos)).toEqual([
      { Cliente: "Ama Tec", Valor: 12000 },
      { Cliente: "Draimar", Valor: 34000 },
    ]);
  });

  it("keeps workbook sheet names unique and within Excel limits", () => {
    const workbook = utils.book_new();
    const first = utils.json_to_sheet([{ A: 1 }]);
    const second = utils.json_to_sheet([{ B: 2 }]);
    utils.book_append_sheet(workbook, first, "Relatório: Financeiro");
    utils.book_append_sheet(workbook, second, "Relatório: Financeiro");
    expect(workbook.SheetNames).toEqual(["Relatório_ Financeiro", "Relatório_ Financeiro_1"]);
    expect(workbook.SheetNames.every((name) => name.length <= 31)).toBe(true);
  });
});
