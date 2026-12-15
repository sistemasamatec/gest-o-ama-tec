import type { Transaction } from "../types";

export interface BankStatementLineInput {
  id: number | string;
  date: string;
  description: string;
  amount: number;
}

export interface BankStatementLineResult extends BankStatementLineInput {
  status: "conciliado" | "suspeito" | "divergente";
  suggestion: string;
  reason: string;
  matchedTransactionId?: string;
  matchedTransactionDescription?: string;
}

export function normalizeBankDate(value: unknown): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  let match = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (match) return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
  match = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (match) return `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  return null;
}

function dayDistance(a: string, b: string): number {
  const toUtc = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.abs(toUtc(a) - toUtc(b)) / 86_400_000;
}

/**
 * Matching conservador: mesma direção, valor até 0,01 Kz e data até 3 dias.
 * Uma transação só pode ser usada uma vez. Correspondências múltiplas ficam
 * pendentes de revisão humana, nunca são escolhidas arbitrariamente.
 */
export function matchBankStatementLines(
  lines: BankStatementLineInput[],
  transactions: Transaction[],
  dateToleranceDays = 3,
): BankStatementLineResult[] {
  const usedTransactionIds = new Set<string>();

  return lines.map((line) => {
    const bankDate = normalizeBankDate(line.date);
    const amount = Number(line.amount);
    if (!bankDate || !Number.isFinite(amount) || amount === 0) {
      return {
        ...line,
        status: "divergente",
        suggestion: "Rever dados importados",
        reason: "Data ou montante inválido",
      };
    }

    const isCredit = amount > 0;
    const candidates = (transactions || []).filter((transaction) => {
      if (!transaction || !transaction.id || usedTransactionIds.has(transaction.id)) return false;
      if (transaction.status === "pending" || transaction.status === "rejected" ||
          transaction.status === "cancelled" || (transaction as any).isReversal === true) return false;
      if (transaction.isInternalTransfer || transaction.transferId ||
          transaction.type === "transfer_in" || transaction.type === "transfer_out") return false;

      const type = String(transaction.type || "").toLowerCase();
      const transactionIsCredit = type === "income" || type === "receita";
      const transactionIsDebit = type === "expense" || type === "despesa";
      if ((isCredit && !transactionIsCredit) || (!isCredit && !transactionIsDebit)) return false;

      const transactionAmount = Math.abs(Number(transaction.amount));
      if (!Number.isFinite(transactionAmount) || Math.abs(transactionAmount - Math.abs(amount)) > 0.01) return false;
      const transactionDate = normalizeBankDate(transaction.date);
      return Boolean(transactionDate && dayDistance(bankDate, transactionDate) <= dateToleranceDays);
    });

    if (candidates.length === 1) {
      const matched = candidates[0];
      usedTransactionIds.add(matched.id);
      return {
        ...line,
        status: "conciliado" as const,
        suggestion: `Correspondência: ${matched.description || matched.id}`,
        reason: "",
        matchedTransactionId: matched.id,
        matchedTransactionDescription: matched.description,
      };
    }

    if (candidates.length > 1) {
      return {
        ...line,
        status: "suspeito" as const,
        suggestion: "Mais de um movimento pode corresponder",
        reason: "Correspondência ambígua — escolha manual necessária",
      };
    }

    return {
      ...line,
      status: isCredit ? "suspeito" as const : "divergente" as const,
      suggestion: isCredit ? "Recebimento não localizado no ERP" : "Pagamento não localizado no ERP",
      reason: "Sem correspondência por direção, valor e data",
    };
  });
}
