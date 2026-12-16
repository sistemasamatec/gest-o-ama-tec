import { describe, expect, it } from "vitest";
import type { Transaction } from "../../types";
import { calculateAccountBalanceAtDate, matchBankStatementLines, normalizeBankDate, parseBankStatementText } from "../bankReconciliation";

const tx = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: "tx-1",
  type: "income",
  amount: 12500,
  date: "2026-12-10",
  description: "Recebimento cliente",
  category: "Serviços",
  status: "completed",
  ...overrides,
});

describe("bankReconciliation matching", () => {
  it("interpreta CSV com colunas separadas de débito, crédito e saldo sem confundir o saldo com o movimento", () => {
    const lines = parseBankStatementText([
      "Data;Descrição;Débito;Crédito;Saldo",
      `10/12/2026;"Cliente, pagamento";;12.500,00;25.000,00`,
      "11/12/2026;Fornecedor;2.000,00;;23.000,00",
    ].join("\n"));
    expect(lines).toEqual([
      { id: 1, date: "2026-12-10", description: "Cliente, pagamento", amount: 12500, needsReview: false },
      { id: 2, date: "2026-12-11", description: "Fornecedor", amount: -2000, needsReview: false },
    ]);
  });

  it("reconhece cabeçalhos de entradas e saídas sem confundir saldo", () => {
    const lines = parseBankStatementText([
      "Data;Histórico;Saídas;Entradas;Saldo",
      "12/12/2026;Fornecedor;1.500,00;;8.500,00",
      "13/12/2026;Cliente;;3.000,00;11.500,00",
    ].join("\n"));
    expect(lines.map((line) => line.amount)).toEqual([-1500, 3000]);
    expect(lines.every((line) => line.needsReview === false)).toBe(true);
  });

  it("bloqueia matching automático quando o extrato não tem cabeçalhos reconhecidos", () => {
    const lines = parseBankStatementText("10/12/2026  Recebimento cliente  12.500,00");
    expect(lines).toHaveLength(1);
    expect(lines[0].needsReview).toBe(true);
    const result = matchBankStatementLines(lines, [tx()]);
    expect(result[0].status).toBe("suspeito");
    expect(result[0].matchedTransactionId).toBeUndefined();
  });

  it("normaliza datas ISO e datas portuguesas DD/MM/YYYY", () => {
    expect(normalizeBankDate("2026-12-10")).toBe("2026-12-10");
    expect(normalizeBankDate("10/12/2026")).toBe("2026-12-10");
    expect(normalizeBankDate("invalid")).toBeNull();
    expect(normalizeBankDate("31/02/2026")).toBeNull();
  });

  it("matches exact amount, direction and nearby date", () => {
    const result = matchBankStatementLines([
      { id: 1, date: "10/12/2026", description: "Transferência", amount: 12500 },
    ], [tx()]);
    expect(result[0]).toMatchObject({
      status: "conciliado",
      matchedTransactionId: "tx-1",
    });
  });

  it("does not reuse one ERP transaction for duplicate bank lines", () => {
    const result = matchBankStatementLines([
      { id: 1, date: "10/12/2026", description: "Crédito 1", amount: 12500 },
      { id: 2, date: "10/12/2026", description: "Crédito 2", amount: 12500 },
    ], [tx()]);
    expect(result.map((line) => line.status)).toEqual(["conciliado", "suspeito"]);
  });

  it("leaves ambiguous matches for manual review", () => {
    const result = matchBankStatementLines([
      { id: 1, date: "10/12/2026", description: "Crédito", amount: 12500 },
    ], [tx(), tx({ id: "tx-2", description: "Outro recebimento" })]);
    expect(result[0].status).toBe("suspeito");
    expect(result[0].matchedTransactionId).toBeUndefined();
  });

  it("does not match wrong direction or distant dates", () => {
    const result = matchBankStatementLines([
      { id: 1, date: "10/12/2026", description: "Débito", amount: -12500 },
      { id: 2, date: "20/12/2026", description: "Crédito", amount: 12500 },
    ], [tx()]);
    expect(result.every((line) => line.status !== "conciliado")).toBe(true);
  });

  it("allows internal transfer legs to reconcile as bank movements without treating them as revenue", () => {
    const result = matchBankStatementLines([
      { id: 1, date: "10/12/2026", description: "Transferência recebida", amount: 12500 },
    ], [tx({ type: "transfer_in", isInternalTransfer: true, transferId: "transfer-1" })]);
    expect(result[0]).toMatchObject({ status: "conciliado", matchedTransactionId: "tx-1" });
  });

  it("does not match pending or cancelled ERP transactions", () => {
    const result = matchBankStatementLines([
      { id: 1, date: "10/12/2026", description: "Crédito", amount: 12500 },
    ], [tx({ status: "pending" })]);
    expect(result[0].status).toBe("suspeito");
  });
});

describe("historical bank account balance", () => {
  it("calculates the statement-date balance instead of using today's balance", () => {
    const account = { id: "bank-1", openingBalance: 10000, currentBalance: 14500 };
    const transactions = [
      tx({ id: "old-in", accountId: "bank-1", type: "income", amount: 5000, date: "2026-12-01" }),
      tx({ id: "old-out", accountId: "bank-1", type: "expense", amount: 2000, date: "2026-12-05" }),
      tx({ id: "future-in", accountId: "bank-1", type: "income", amount: 3000, date: "2026-12-20" }),
      tx({ id: "future-out", accountId: "bank-1", type: "expense", amount: 1500, date: "2026-12-22" }),
    ];
    expect(calculateAccountBalanceAtDate(account, transactions, "2026-12-10")).toEqual({
      balance: 13000, calculatedCurrentBalance: 14500, ledgerIsComplete: true,
    });
  });
  it("blocks historical comparison when loaded movements do not reproduce current balance", () => {
    const account = { id: "bank-1", openingBalance: 10000, currentBalance: 20000 };
    expect(calculateAccountBalanceAtDate(account, [tx({ accountId: "bank-1", amount: 5000 })], "2026-12-10")).toEqual({
      balance: null, calculatedCurrentBalance: 15000, ledgerIsComplete: false,
    });
  });
});
