import type { FinancialAccount, Transaction } from "../types";
import { getReversedOriginalTransactionIds, isValidTransaction } from "./financialAccounts";

export interface BankStatementLineInput {
  id: number | string;
  date: string;
  description: string;
  amount: number;
  needsReview?: boolean;
}

export interface BankStatementLineResult extends BankStatementLineInput {
  status: "conciliado" | "suspeito" | "divergente";
  suggestion: string;
  reason: string;
  matchedTransactionId?: string;
  matchedTransactionDescription?: string;
  candidateTransactionIds?: string[];
}

function validatedYmd(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return [String(year).padStart(4, "0"), String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
}

export function normalizeBankDate(value: unknown): string | null {
  if (value && typeof value === "object") {
    const dateValue = value as { toDate?: () => Date; seconds?: number };
    if (typeof dateValue.toDate === "function") {
      const date = dateValue.toDate();
      if (date instanceof Date && Number.isFinite(date.getTime())) return date.toISOString().slice(0, 10);
    }
    if (typeof dateValue.seconds === "number") {
      const date = new Date(dateValue.seconds * 1000);
      if (Number.isFinite(date.getTime())) return date.toISOString().slice(0, 10);
    }
  }
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  let match = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (match) return validatedYmd(Number(match[1]), Number(match[2]), Number(match[3]));
  match = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (match) return validatedYmd(Number(match[3]), Number(match[2]), Number(match[1]));
  return null;
}

 
export interface HistoricalAccountBalance {
  balance: number | null;
  calculatedCurrentBalance: number;
  ledgerIsComplete: boolean;
}

/** Reconstitui o saldo na data do extrato; só valida quando a abertura + livro
 * de movimentos carregado reproduz o saldo atual da conta.
 */
export function calculateAccountBalanceAtDate(
  account: Pick<FinancialAccount, "id" | "openingBalance" | "currentBalance">,
  transactions: Transaction[],
  endDate: string,
): HistoricalAccountBalance {
  const validEndDate = normalizeBankDate(endDate);
  const openingBalance = Number(account.openingBalance) || 0;
  if (!validEndDate) return { balance: null, calculatedCurrentBalance: openingBalance, ledgerIsComplete: false };
  let allMovementTotal = 0;
  let movementUntilEnd = 0;
  let hasInvalidMovement = false;
  const reversedOriginalIds = getReversedOriginalTransactionIds(transactions);
  for (const transaction of transactions) {
    if (transaction.accountId !== account.id || !isValidTransaction(transaction, reversedOriginalIds)) continue;
    const transactionDate = normalizeBankDate(transaction.date);
    if (!transactionDate) { hasInvalidMovement = true; continue; }
    const type = String(transaction.type || "").toLowerCase();
    const isTransfer = transaction.isInternalTransfer || type === "transfer_in" || type === "transfer_out";
    const direction = isTransfer
      ? (type === "transfer_in" || Number(transaction.amount) > 0 ? 1 : -1)
      : type === "income" || type === "receita" ? 1
        : type === "expense" || type === "despesa" ? -1 : null;
    const amount = Number(transaction.amount);
    if (direction === null || !Number.isFinite(amount)) { hasInvalidMovement = true; continue; }
    const signedAmount = direction * Math.abs(amount);
    allMovementTotal += signedAmount;
    if (transactionDate <= validEndDate) movementUntilEnd += signedAmount;
  }
  const calculatedCurrentBalance = openingBalance + allMovementTotal;
  const ledgerIsComplete = !hasInvalidMovement &&
    Math.abs(calculatedCurrentBalance - Number(account.currentBalance || 0)) <= 0.01;
  return {
    balance: ledgerIsComplete ? Math.round((openingBalance + movementUntilEnd) * 100) / 100 : null,
    calculatedCurrentBalance: Math.round(calculatedCurrentBalance * 100) / 100,
    ledgerIsComplete,
  };
}

function splitDelimitedRow(row: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < row.length; index += 1) {
    const char = row[index];
    if (char === '"') {
      if (quoted && row[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === delimiter && !quoted) {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += char;
    }
  }
  cells.push(cell.trim());
  return cells;
}

function normalizeHeader(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parseBankAmount(value: unknown): number | null {
  let raw = String(value ?? "").trim().replace(/[\sKzAOA]/gi, "").replace(/'/g, "");
  if (!raw || raw === "-" || raw === "—") return null;
  let negative = false;
  if (raw.startsWith("(") && raw.endsWith(")")) {
    negative = true;
    raw = raw.slice(1, -1);
  }
  if (raw.startsWith("-")) {
    negative = true;
    raw = raw.slice(1);
  }
  raw = raw.replace(/[^0-9.,]/g, "");
  if (!raw) return null;
  const comma = raw.lastIndexOf(",");
  const dot = raw.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    const decimalSeparator = comma > dot ? "," : ".";
    raw = decimalSeparator === ","
      ? raw.replace(/\./g, "").replace(",", ".")
      : raw.replace(/,/g, "");
  } else if (comma >= 0) {
    const decimals = raw.length - comma - 1;
    raw = decimals === 3 ? raw.replace(/,/g, "") : raw.replace(",", ".");
  } else if (dot >= 0) {
    const decimals = raw.length - dot - 1;
    if (decimals === 3) raw = raw.replace(/\./g, "");
  }
  const amount = Number(raw);
  if (!Number.isFinite(amount)) return null;
  return negative ? -amount : amount;
}

/**
 * Parses CSV/TSV and text-extracted PDF rows. Header-aware parsing is preferred:
 * separate debit/credit columns are signed correctly and balance columns are
 * never mistaken for movement amounts.
 */
export function parseBankStatementText(text: string): BankStatementLineInput[] {
  const rows = String(text || "").split(/\r?\n/).map((row) => row.trim()).filter(Boolean);
  if (rows.length === 0) return [];
  const delimiterCandidates = [";", "\t", ","];
  const delimiter = delimiterCandidates
    .map((candidate) => ({ candidate, count: rows[0].split(candidate).length - 1 }))
    .sort((a, b) => b.count - a.count)[0].candidate;
  const parsedRows = rows.map((row) => {
    const cells = splitDelimitedRow(row, delimiter);
    return cells.length >= 3 ? cells : row.split(/\s{2,}/).map((cell) => cell.trim());
  });
  const headerIndex = parsedRows.findIndex((cells) => {
    const headers = cells.map(normalizeHeader);
    const hasDate = headers.some((h) => h === "date" || h.startsWith("data") || h.includes("datamovimento"));
    const hasAmount = headers.some((h) => h === "amount" || h.startsWith("valor") || h.startsWith("montante"));
    const hasDebitCredit = headers.some((h) => h.includes("debito") || h.includes("credito") || h.includes("saida") || h.includes("entrada") || h.includes("levantamento") || h.includes("deposito"));
    return hasDate && (hasAmount || hasDebitCredit);
  });

  let dateIndex = 0;
  let descriptionIndex = 1;
  let amountIndex = -1;
  let debitIndex = -1;
  let creditIndex = -1;
  let firstDataRow = 0;
  if (headerIndex >= 0) {
    const headers = parsedRows[headerIndex].map(normalizeHeader);
    dateIndex = headers.findIndex((h) => h === "date" || h.startsWith("data") || h.includes("datamovimento"));
    descriptionIndex = headers.findIndex((h, index) => index !== dateIndex &&
      (h.includes("descricao") || h.includes("historico") || h.includes("descritivo") || h.includes("detalhe") || h === "movimento"));
    debitIndex = headers.findIndex((h) => h.includes("debito") || h.includes("saida") || h.includes("levantamento"));
    creditIndex = headers.findIndex((h) => h.includes("credito") || h.includes("entrada") || h.includes("deposito"));
    amountIndex = headers.findIndex((h) => h === "amount" || h.startsWith("valor") || h.startsWith("montante"));
    firstDataRow = headerIndex + 1;
  }

  const output: BankStatementLineInput[] = [];
  for (let rowIndex = firstDataRow; rowIndex < parsedRows.length; rowIndex += 1) {
    const cells = parsedRows[rowIndex];
    const date = normalizeBankDate(cells[dateIndex]);
    if (!date) continue;

    let amount: number | null = null;
    if (debitIndex >= 0 || creditIndex >= 0) {
      const debit = debitIndex >= 0 ? Math.abs(parseBankAmount(cells[debitIndex]) || 0) : 0;
      const credit = creditIndex >= 0 ? Math.abs(parseBankAmount(cells[creditIndex]) || 0) : 0;
      if (debit > 0 && credit > 0) continue;
      if (debit > 0) amount = -debit;
      else if (credit > 0) amount = credit;
    } else if (amountIndex >= 0) {
      amount = parseBankAmount(cells[amountIndex]);
    } else {
      // Sem cabeçalhos não é seguro distinguir valor do movimento de saldo.
      // Só aceitamos o último campo numérico e deixamos a correspondência em revisão.
      for (let index = cells.length - 1; index >= 1; index -= 1) {
        const parsed = parseBankAmount(cells[index]);
        if (parsed !== null) {
          amount = parsed;
          break;
        }
      }
    }
    if (amount === null || amount === 0) continue;

    const description = descriptionIndex >= 0
      ? cells[descriptionIndex]
      : cells.slice(1).filter((cell, index) => index + 1 !== amountIndex && index + 1 !== debitIndex && index + 1 !== creditIndex).join(" ");
    output.push({
      id: output.length + 1,
      date,
      description: String(description || "Movimento bancário").trim(),
      amount,
      needsReview: headerIndex < 0,
    });
  }
  return output;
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
  const reversedOriginalIdsForMatch = getReversedOriginalTransactionIds(transactions);

  return lines.map((line) => {
    const bankDate = normalizeBankDate(line.date);
    const amount = Number(line.amount);
    if (line.needsReview) {
      return {
        ...line,
        status: "suspeito",
        suggestion: "Rever coluna de montante",
        reason: "O extrato não contém cabeçalhos reconhecidos; a correspondência automática foi bloqueada",
      };
    }
    if (!bankDate || !Number.isFinite(amount) || amount === 0) {
      return {
        ...line,
        status: "divergente",
        suggestion: "Rever dados importados",
        reason: "Data ou montante inválido",
      };
    }

    const isCredit = amount > 0;
    const isEligibleByDirectionAndAmount = (transaction: Transaction) => {
      if (!transaction || !transaction.id || usedTransactionIds.has(transaction.id)) return false;
      if (!isValidTransaction(transaction, reversedOriginalIdsForMatch)) return false;
      const type = String(transaction.type || "").toLowerCase();
      const transactionIsCredit = type === "income" || type === "receita" || type === "transfer_in";
      const transactionIsDebit = type === "expense" || type === "despesa" || type === "transfer_out";
      if ((isCredit && !transactionIsCredit) || (!isCredit && !transactionIsDebit)) return false;
      const transactionAmount = Math.abs(Number(transaction.amount));
      return Number.isFinite(transactionAmount) && Math.abs(transactionAmount - Math.abs(amount)) <= 0.01;
    };
    const possibleCandidates = (transactions || []).filter(isEligibleByDirectionAndAmount);
    const candidates = possibleCandidates.filter((transaction) => {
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
        candidateTransactionIds: candidates.map((candidate) => candidate.id),
      };
    }

    if (possibleCandidates.length > 0) {
      return {
        ...line,
        status: "suspeito" as const,
        suggestion: "Movimento com valor e direção iguais, mas data fora da tolerância",
        reason: "Confirme manualmente se a data bancária corresponde ao movimento",
        candidateTransactionIds: possibleCandidates.map((candidate) => candidate.id),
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
