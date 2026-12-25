import type {
  CompanyInfo,
  Invoice,
  JournalEntry,
  Payroll,
  PGCAccount,
  SupplierInvoice,
  Transaction,
} from "../types";
import { filterValidTransactions } from "./financialAccounts";
import { getTaxRegime, VAT_RATE_BY_REGIME } from "./taxRegime";
import { safeStringDate } from "./utils";

export interface PayrollTaxSummary {
  payrollCount: number;
  grossTotal: number;
  netTotal: number;
  irtTotal: number;
  inssEmployeeTotal: number;
  inssEmployerTotal: number;
  inssTotal: number;
}

export interface VatSummary {
  isento: boolean;
  mensagem: string;
  ivaLiquidado: number;
  ivaDedutivel: number;
  ivaAEntregar: number;
  vendas: number;
  compras: number;
  invoicesIva: number;
  directSalesIva: number;
  totalIsentoSales: number;
  totalTaxableSales: number;
  receitaBruta: number;
  totalDespesas: number;
  previousPeriod: string | null;
  previousSaldo: number | null;
  deltaPct: number | null;
}

export interface WithholdingSummary {
  retencoesATerceiros: number; // Passivo 35.4 — retido a prestadores a entregar ao Estado
  retencoesSofridas: number; // Ativo 35.3 — retido por clientes (adiantamento)
  expenseRetentionCount: number;
  incomeRetentionCount: number;
}

export interface StampDutySummary {
  baseIncidencia: number;
  taxa: number; // 0.01 (1%)
  impostoAPagar: number;
  documentCount: number;
}

export interface TrialBalanceAccountRow {
  code: string;
  name: string;
  type: "devedor" | "credor";
  anteriorDebit: number;
  anteriorCredit: number;
  periodDebit: number;
  periodCredit: number;
  saldoAnteriorDevedor: number;
  saldoAnteriorCredor: number;
  saldoAcumuladoDevedor: number;
  saldoAcumuladoCredor: number;
}

export interface TrialBalanceResult {
  rows: TrialBalanceAccountRow[];
  totals: {
    saldoAnteriorDevedor: number;
    saldoAnteriorCredor: number;
    periodDebit: number;
    periodCredit: number;
    saldoAcumuladoDevedor: number;
    saldoAcumuladoCredor: number;
  };
}

export function extractDateYmd(raw: unknown): string {
  const str = safeStringDate(raw);
  if (!str) return "";
  return str.split("T")[0].slice(0, 10);
}

export function matchesFiscalPeriod(rawDate: unknown, periodo: string): boolean {
  if (!periodo || periodo === "todos") return true;
  const cleanDate = extractDateYmd(rawDate);
  if (!cleanDate) return false;

  if (periodo.length === 4) {
    return cleanDate.startsWith(periodo);
  }

  if (periodo.includes("-Q")) {
    const [year, qPart] = periodo.split("-Q");
    if (!cleanDate.startsWith(year)) return false;
    const month = parseInt(cleanDate.substring(5, 7), 10);
    if (qPart === "1") return month >= 1 && month <= 3;
    if (qPart === "2") return month >= 4 && month <= 6;
    if (qPart === "3") return month >= 7 && month <= 9;
    if (qPart === "4") return month >= 10 && month <= 12;
    return false;
  }

  return cleanDate.substring(0, 7) === periodo;
}

export function getPreviousFiscalPeriod(periodo: string): string | null {
  if (!periodo || periodo === "todos") return null;

  if (/^\d{4}$/.test(periodo)) {
    return String(Number(periodo) - 1);
  }

  const qMatch = periodo.match(/^(\d{4})-Q([1-4])$/);
  if (qMatch) {
    const year = Number(qMatch[1]);
    const q = Number(qMatch[2]);
    return q > 1 ? `${year}-Q${q - 1}` : `${year - 1}-Q4`;
  }

  const mMatch = periodo.match(/^(\d{4})-(\d{2})$/);
  if (mMatch) {
    const year = Number(mMatch[1]);
    const month = Number(mMatch[2]);
    if (month > 1) {
      return `${year}-${String(month - 1).padStart(2, "0")}`;
    }
    return `${year - 1}-12`;
  }

  return null;
}

export function isFiscalCancelledOrDraft(status?: string): boolean {
  const s = String(status || "").trim().toLowerCase();
  return s === "anulado" || s === "cancelado" || s === "rascunho";
}

export function isProformaDocument(inv: Partial<Invoice> | any): boolean {
  const fields = [inv?.invoiceType, inv?.type, inv?.documentType]
    .map((v) => String(v || "").trim().toLowerCase());
  return fields.some((v) => v === "pp" || v === "proforma" || v === "pro forma");
}

export function isCreditNoteDocument(inv: Partial<Invoice> | any): boolean {
  const fields = [inv?.invoiceType, inv?.type, inv?.documentType]
    .map((v) => String(v || "").trim().toLowerCase());
  return fields.some(
    (v) => v === "nc" || v.includes("crédito") || v.includes("credito") || v.includes("cancelamento"),
  );
}

export function transactionMatchesInvoice(t: Transaction, inv: Invoice): boolean {
  if (t.invoiceId && inv.id && t.invoiceId === inv.id) return true;
  const invNo = inv.invoiceNumber || inv.invoiceNo || "";
  if (invNo && (t.documentNumber === invNo || t.description?.includes(invNo))) {
    return true;
  }
  // Associação automática exige referência inequívoca; cliente + montante não prova
  // que o recebimento pertence à fatura e pode liquidar documentos errados.
  if (
    (t.sourceType === "invoice" || t.sourceType === "receivable") &&
    t.sourceId &&
    t.sourceId === inv.id
  ) return true;
  return false;
}

export function isSupplierInvoiceSettlementTx(
  t: Transaction,
  supplierInvoices: SupplierInvoice[] = [],
): boolean {
  if (t.sourceType === "supplier_invoice" || Boolean(t.supplierInvoiceId)) {
    return true;
  }
  if (t.sourceType === "payable" && t.sourceId) {
    return supplierInvoices.some((si) => si && si.id === t.sourceId);
  }
  return false;
}

export function computePayrollTaxSummary(
  payrolls: Payroll[],
  periodo: string,
): PayrollTaxSummary {
  let payrollCount = 0;
  let grossTotal = 0;
  let netTotal = 0;
  let irtTotal = 0;
  let inssEmployeeTotal = 0;
  let inssEmployerTotal = 0;

  for (const p of payrolls || []) {
    if (!p) continue;
    const refDate = p.month ? `${p.month}-01` : p.createdAt;
    if (!matchesFiscalPeriod(refDate, periodo)) continue;

    payrollCount += 1;
    grossTotal += Number(p.grossSalary) || 0;
    netTotal += Number(p.netSalary) || 0;
    irtTotal += Number(p.irt) || 0;
    inssEmployeeTotal += Number(p.inssEmployee) || 0;
    inssEmployerTotal += Number(p.inssEmployer) || 0;
  }

  return {
    payrollCount,
    grossTotal,
    netTotal,
    irtTotal,
    inssEmployeeTotal,
    inssEmployerTotal,
    inssTotal: inssEmployeeTotal + inssEmployerTotal,
  };
}

function computeVatForSinglePeriod(
  invoices: Invoice[],
  transactions: Transaction[],
  companyInfo: CompanyInfo | null | undefined,
  periodo: string,
  supplierInvoices: SupplierInvoice[] = [],
): Omit<VatSummary, "previousPeriod" | "previousSaldo" | "deltaPct"> {
  const regime = getTaxRegime(companyInfo);
  if (regime === "exclusao") {
    return {
      isento: true,
      mensagem: "Isento de IVA — Regime de Exclusão / Não Sujeito",
      ivaLiquidado: 0,
      ivaDedutivel: 0,
      ivaAEntregar: 0,
      vendas: 0,
      compras: 0,
      invoicesIva: 0,
      directSalesIva: 0,
      totalIsentoSales: 0,
      totalTaxableSales: 0,
      receitaBruta: 0,
      totalDespesas: 0,
    };
  }

  const ratePct = VAT_RATE_BY_REGIME[regime]; // 7 or 14
  const taxa = ratePct / 100;

  const validPeriodInvoices = (invoices || []).filter((inv) => {
    if (!inv || isFiscalCancelledOrDraft(inv.status) || isProformaDocument(inv)) return false;
    return matchesFiscalPeriod(inv.date, periodo);
  });

  const validActiveInvoices = (invoices || []).filter(
    (inv) => inv && !isFiscalCancelledOrDraft(inv.status) && !isProformaDocument(inv),
  );

  const validPeriodTxs = filterValidTransactions(transactions);

  const periodIncomeTransactions = validPeriodTxs.filter((t) => {
    const tType = String(t.type || "").toLowerCase();
    if (tType !== "income" && tType !== "receita") return false;
    return matchesFiscalPeriod(t.date, periodo);
  });

  const directSalesSubtotal = periodIncomeTransactions.reduce((sum, t) => {
    const matchesInv = validActiveInvoices.some((inv) => transactionMatchesInvoice(t, inv));
    return matchesInv ? sum : sum + (Number(t.amount) || 0);
  }, 0);

  let totalTaxableSales = 0;
  let totalIsentoSales = 0;
  let invoicesIva = 0;
  let invoicesSubtotal = 0;
  let receitaBruta = 0;

  for (const inv of validPeriodInvoices) {
    const sign = isCreditNoteDocument(inv) ? -1 : 1;
    const gross = Number(inv.totalAmount ?? inv.netTotal ?? 0) || 0;
    const taxAmt = Number(inv.taxAmount) || 0;
    const netSub =
      inv.subtotal !== undefined && inv.subtotal !== null
        ? Number(inv.subtotal) || 0
        : Math.max(0, gross - taxAmt);

    invoicesSubtotal += sign * netSub;

    const statusLower = String(inv.status || "").toLowerCase();
    if (statusLower === "pago" || statusLower === "pendente" || isCreditNoteDocument(inv)) {
      receitaBruta += sign * gross;
    }

    if (inv.items && inv.items.length > 0) {
      for (const item of inv.items) {
        const lineNet = (Number(item.total) || 0) - (Number(item.discount) || 0);
        const rawRate = item.taxRate !== undefined ? Number(item.taxRate) : ratePct;
        const normalizedRate = rawRate > 0 && rawRate < 1 ? rawRate * 100 : rawRate;
        if (normalizedRate > 0) {
          totalTaxableSales += sign * lineNet;
          invoicesIva += sign * lineNet * (normalizedRate / 100);
        } else {
          totalIsentoSales += sign * lineNet;
        }
      }
    } else {
      if (taxAmt > 0) {
        totalTaxableSales += sign * netSub;
        invoicesIva += sign * taxAmt;
      } else {
        totalIsentoSales += sign * netSub;
      }
    }
  }

  // Direct sales not tied to an invoice: directSalesSubtotal is gross cash collected
  const directSalesNet = taxa > 0 ? directSalesSubtotal / (1 + taxa) : directSalesSubtotal;
  const directSalesIva = taxa > 0 ? directSalesSubtotal - directSalesNet : 0;

  if (taxa > 0) {
    totalTaxableSales += directSalesNet;
  } else {
    totalIsentoSales += directSalesNet;
  }

  const ivaLiquidado = invoicesIva + directSalesIva;
  const vendas = invoicesSubtotal + directSalesNet;

  // Expenses: only deduct VAT when explicitly marked isIvaDeductible === true
  // Exclude settlement transactions of SupplierInvoices to prevent double counting
  const periodExpenses = validPeriodTxs.filter((t) => {
    const tType = String(t.type || "").toLowerCase();
    if (tType !== "expense" && tType !== "despesa") return false;
    if (isSupplierInvoiceSettlementTx(t, supplierInvoices)) return false;
    return matchesFiscalPeriod(t.date, periodo);
  });

  const periodSupplierInvoices = (supplierInvoices || []).filter(
    (si) => si && si.status !== "anulado" && matchesFiscalPeriod(si.issueDate, periodo),
  );

  const txCompras = periodExpenses.reduce((sum, t) => sum + Math.abs(Number(t.amount) || 0), 0);
  const siCompras = periodSupplierInvoices.reduce((sum, si) => sum + (Number(si.baseAmount) || 0), 0);
  const totalCompras = txCompras + siCompras;

  const txIvaDedutivel = periodExpenses
    .filter((t) => t.isIvaDeductible === true)
    .reduce((sum, t) => {
      const explicitIva = Number((t as any).ivaAmount);
      if (Number.isFinite(explicitIva) && explicitIva > 0) {
        return sum + explicitIva;
      }
      const amt = Math.abs(Number(t.amount) || 0);
      const extractedIva = taxa > 0 ? amt - amt / (1 + taxa) : 0;
      return sum + extractedIva;
    }, 0);

  const siIvaDedutivel = periodSupplierInvoices
    .filter((si) => si.isVatDeductible !== false && (Number(si.vatDeductibleAmount) || 0) > 0)
    .reduce((sum, si) => sum + (Number(si.vatDeductibleAmount) || 0), 0);

  const ivaDedutivel = txIvaDedutivel + siIvaDedutivel;

  return {
    isento: false,
    mensagem: "",
    ivaLiquidado,
    ivaDedutivel,
    ivaAEntregar: ivaLiquidado - ivaDedutivel,
    vendas,
    compras: totalCompras,
    invoicesIva,
    directSalesIva,
    totalIsentoSales,
    totalTaxableSales,
    receitaBruta,
    totalDespesas: totalCompras,
  };
}

export function computeVatSummary(
  invoices: Invoice[],
  transactions: Transaction[],
  companyInfo: CompanyInfo | null | undefined,
  periodo: string,
  supplierInvoices: SupplierInvoice[] = [],
): VatSummary {
  const current = computeVatForSinglePeriod(invoices, transactions, companyInfo, periodo, supplierInvoices);
  const previousPeriod = getPreviousFiscalPeriod(periodo);

  if (current.isento || !previousPeriod) {
    return {
      ...current,
      previousPeriod,
      previousSaldo: null,
      deltaPct: null,
    };
  }

  const prev = computeVatForSinglePeriod(invoices, transactions, companyInfo, previousPeriod, supplierInvoices);
  const prevSaldo = prev.ivaAEntregar;
  const hasPrevActivity = prev.ivaLiquidado !== 0 || prev.ivaDedutivel !== 0;

  const deltaPct =
    hasPrevActivity && prevSaldo !== 0
      ? ((current.ivaAEntregar - prevSaldo) / Math.abs(prevSaldo)) * 100
      : null;

  return {
    ...current,
    previousPeriod,
    previousSaldo: hasPrevActivity ? prevSaldo : null,
    deltaPct,
  };
}

export function computeWithholdingSummary(
  invoices: Invoice[],
  transactions: Transaction[],
  periodo: string,
  supplierInvoices: SupplierInvoice[] = [],
): WithholdingSummary {
  let retencoesSofridas = 0;
  let retencoesATerceiros = 0;
  let incomeRetentionCount = 0;
  let expenseRetentionCount = 0;

  const validInvoices = (invoices || []).filter((inv) => {
    if (!inv || isFiscalCancelledOrDraft(inv.status) || isProformaDocument(inv)) return false;
    return matchesFiscalPeriod(inv.date, periodo);
  });

  for (const inv of validInvoices) {
    const ret = Number(inv.retentionAmount) || 0;
    if (ret > 0) {
      const sign = isCreditNoteDocument(inv) ? -1 : 1;
      retencoesSofridas += sign * ret;
      incomeRetentionCount += 1;
    }
  }

  for (const si of supplierInvoices || []) {
    if (!si || si.status === "anulado") continue;
    if (!matchesFiscalPeriod(si.issueDate, periodo)) continue;
    const ret = Number(si.retentionAmount) || 0;
    if (si.hasRetention && ret > 0) {
      retencoesATerceiros += ret;
      expenseRetentionCount += 1;
    }
  }

  for (const t of filterValidTransactions(transactions)) {
    if (!matchesFiscalPeriod(t.date, periodo)) continue;
    if (isSupplierInvoiceSettlementTx(t, supplierInvoices)) continue;
    const tType = String(t.type || "").toLowerCase();
    const ret = Number(t.retentionAmount) || 0;
    if (!t.isRetentionApplied && ret <= 0) continue;

    if (tType === "expense" || tType === "despesa") {
      const effectiveRet = ret > 0 ? ret : Math.round(Math.abs(Number(t.amount) || 0) * 0.065 * 100) / 100;
      retencoesATerceiros += effectiveRet;
      expenseRetentionCount += 1;
    } else if (tType === "income" || tType === "receita") {
      const matchesInv = validInvoices.some((inv) => transactionMatchesInvoice(t, inv));
      if (!matchesInv && ret > 0) {
        retencoesSofridas += ret;
        incomeRetentionCount += 1;
      }
    }
  }

  return {
    retencoesATerceiros,
    retencoesSofridas,
    expenseRetentionCount,
    incomeRetentionCount,
  };
}

export function computeStampDutySummary(
  invoices: Invoice[],
  transactions: Transaction[],
  periodo: string,
): StampDutySummary {
  const taxa = 0.01;
  let baseIncidencia = 0;
  let documentCount = 0;

  const validActiveInvoices = (invoices || []).filter(
    (inv) => inv && !isFiscalCancelledOrDraft(inv.status) && !isProformaDocument(inv),
  );

  for (const inv of validActiveInvoices) {
    if (String(inv.status || "").toLowerCase() !== "pago") continue;
    if (!matchesFiscalPeriod(inv.date, periodo)) continue;
    const gross = Number(inv.totalAmount ?? inv.netTotal ?? 0) || 0;
    const sign = isCreditNoteDocument(inv) ? -1 : 1;
    baseIncidencia += sign * gross;
    documentCount += 1;
  }

  for (const t of filterValidTransactions(transactions)) {
    const tType = String(t.type || "").toLowerCase();
    if (tType !== "income" && tType !== "receita") continue;
    if (!matchesFiscalPeriod(t.date, periodo)) continue;
    if (validActiveInvoices.some((inv) => transactionMatchesInvoice(t, inv))) continue;
    baseIncidencia += Number(t.amount) || 0;
    documentCount += 1;
  }

  const safeBase = Math.max(0, baseIncidencia);
  return {
    baseIncidencia: safeBase,
    taxa,
    impostoAPagar: safeBase * taxa,
    documentCount,
  };
}

export function detectPeriodRentExpenses(
  transactions: Transaction[],
  periodo: string,
): number {
  let total = 0;
  for (const t of filterValidTransactions(transactions)) {
    const tType = String(t.type || "").toLowerCase();
    if (tType !== "expense" && tType !== "despesa") continue;
    if (!matchesFiscalPeriod(t.date, periodo)) continue;
    const cat = String(t.category || "").toLowerCase();
    const expType = String(t.expenseType || "").toLowerCase();
    const desc = String(t.description || "").toLowerCase();
    if (
      expType === "aluguel" ||
      cat.includes("renda") ||
      cat.includes("aluguel") ||
      desc.includes("renda") ||
      desc.includes("aluguer")
    ) {
      total += Math.abs(Number(t.amount) || 0);
    }
  }
  return total;
}

export function computeTrialBalance(
  invoices: Invoice[],
  transactions: Transaction[],
  payrolls: Payroll[],
  companyInfo: CompanyInfo | null | undefined,
  balancetePeriod: string,
  supplierInvoices: SupplierInvoice[] = [],
  journalEntries: JournalEntry[] = [],
  customAccounts: PGCAccount[] = [],
): TrialBalanceResult {
  const inferType = (code: string): "devedor" | "credor" => {
    const cls = code.charAt(0);
    if (code.startsWith("18")) return "credor";
    if (code === "31" || code.startsWith("31.") || code === "35.2" || code === "35.3") return "devedor";
    if (cls === "1" || cls === "2" || cls === "4" || cls === "6") return "devedor";
    return "credor";
  };

  const accounts: Record<
    string,
    {
      code: string;
      name: string;
      anteriorDebit: number;
      anteriorCredit: number;
      periodDebit: number;
      periodCredit: number;
      type: "devedor" | "credor";
    }
  > = {
    "11": { code: "11", name: "Imobilizações Corpóreas", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "devedor" },
    "21": { code: "21", name: "Mercadorias", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "devedor" },
    "31": { code: "31", name: "Clientes (Contas a Receber)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "devedor" },
    "32": { code: "32", name: "Fornecedores (Contas a Pagar)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "credor" },
    "35": { code: "35", name: "Estado e Outros Entes Públicos", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "credor" },
    "35.1": { code: "35.1", name: "Estado (IVA a Pagar)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "credor" },
    "35.2": { code: "35.2", name: "Estado (IVA a Recuperar)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "devedor" },
    "35.3": { code: "35.3", name: "Estado (Retenções Sofridas)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "devedor" },
    "35.4": { code: "35.4", name: "Estado (Retenções de Terceiros a Entregar)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "credor" },
    "35.5": { code: "35.5", name: "Estado (Imposto Industrial a Pagar)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "credor" },
    "35.6": { code: "35.6", name: "Estado (INSS a Pagar)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "credor" },
    "43": { code: "43", name: "Depósitos em Bancos", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "devedor" },
    "51": { code: "51", name: "Capital Social", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "credor" },
    "59": { code: "59", name: "Resultados Transitados", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "credor" },
    "62": { code: "62", name: "Fornecimentos e Serv. Terceiros", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "devedor" },
    "64": { code: "64", name: "Gastos com o Pessoal", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "devedor" },
    "72": { code: "72", name: "Prestações de Serviços (Receitas)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "credor" },
    "81": { code: "81", name: "Resultado Líquido do Exercício", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: "credor" },
  };

  const ensureAccount = (code: string, fallbackName?: string, balanceType?: "devedor" | "credor") => {
    const clean = String(code || "").trim();
    if (!clean) return null;
    if (!accounts[clean]) {
      accounts[clean] = {
        code: clean,
        name: fallbackName || `Conta ${clean}`,
        anteriorDebit: 0,
        anteriorCredit: 0,
        periodDebit: 0,
        periodCredit: 0,
        type: balanceType || inferType(clean),
      };
    } else if (fallbackName) {
      accounts[clean].name = fallbackName;
    }
    return accounts[clean];
  };

  for (const acc of customAccounts || []) {
    if (!acc || !acc.code) continue;
    ensureAccount(acc.code, acc.name, acc.balanceType);
  }

  const getPeriodCategory = (rawDate?: unknown): "anterior" | "period" | "future" => {
    if (!balancetePeriod || balancetePeriod === "todos") return "period";
    const ymd = extractDateYmd(rawDate);
    if (!ymd || ymd.length < 7) return "period";
    const yyyymm = ymd.substring(0, 7);
    if (yyyymm < balancetePeriod) return "anterior";
    if (yyyymm === balancetePeriod) return "period";
    return "future";
  };

  const getPayrollCategory = (p: Payroll): "anterior" | "period" | "future" => {
    if (!balancetePeriod || balancetePeriod === "todos") return "period";
    const pCreatedStr = extractDateYmd(p.createdAt);
    const yyyymm = p.month || (pCreatedStr ? pCreatedStr.substring(0, 7) : "");
    if (!yyyymm) return "period";
    if (yyyymm < balancetePeriod) return "anterior";
    if (yyyymm === balancetePeriod) return "period";
    return "future";
  };

  const regime = getTaxRegime(companyInfo);
  const taxa = VAT_RATE_BY_REGIME[regime] / 100;

  const validInvoices = (invoices || []).filter(
    (inv) => inv && !isFiscalCancelledOrDraft(inv.status) && !isProformaDocument(inv),
  );

  const validTransactions = filterValidTransactions(transactions);

  // 1. Invoices: 31 / 35.3 vs 72 / 35.1 (reversing entries for NC)
  for (const inv of validInvoices) {
    const cat = getPeriodCategory(inv.date);
    if (cat === "future") continue;

    const amount = Number(inv.totalAmount ?? inv.netTotal ?? 0) || 0;
    const taxAmt = Number(inv.taxAmount) || 0;
    const retAmt = Number(inv.retentionAmount) || 0;
    const netAmt = amount - taxAmt;
    const receivableAmt = amount - retAmt;
    const isNC = isCreditNoteDocument(inv);

    if (cat === "anterior") {
      if (isNC) {
        accounts["72"].anteriorDebit += netAmt;
        accounts["35.1"].anteriorDebit += taxAmt;
        accounts["31"].anteriorCredit += receivableAmt;
        accounts["35.3"].anteriorCredit += retAmt;
      } else {
        accounts["31"].anteriorDebit += receivableAmt;
        accounts["35.3"].anteriorDebit += retAmt;
        accounts["72"].anteriorCredit += netAmt;
        accounts["35.1"].anteriorCredit += taxAmt;
      }
    } else {
      if (isNC) {
        accounts["72"].periodDebit += netAmt;
        accounts["35.1"].periodDebit += taxAmt;
        accounts["31"].periodCredit += receivableAmt;
        accounts["35.3"].periodCredit += retAmt;
      } else {
        accounts["31"].periodDebit += receivableAmt;
        accounts["35.3"].periodDebit += retAmt;
        accounts["72"].periodCredit += netAmt;
        accounts["35.1"].periodCredit += taxAmt;
      }
    }
  }

  // 2. Paid invoices without matching income transaction: settle 31 -> 43
  for (const inv of validInvoices) {
    if (String(inv.status || "").toLowerCase() !== "pago") continue;
    const cat = getPeriodCategory(inv.date);
    if (cat === "future") continue;

    const amount = Number(inv.totalAmount ?? inv.netTotal ?? 0) || 0;
    const retAmt = Number(inv.retentionAmount) || 0;
    const paidAmount = amount - retAmt;

    const hasMatchingTx = validTransactions.some((t) => {
      const tType = String(t.type || "").toLowerCase();
      return (tType === "income" || tType === "receita") && transactionMatchesInvoice(t, inv);
    });

    if (!hasMatchingTx) {
      if (cat === "anterior") {
        accounts["43"].anteriorDebit += paidAmount;
        accounts["31"].anteriorCredit += paidAmount;
      } else {
        accounts["43"].periodDebit += paidAmount;
        accounts["31"].periodCredit += paidAmount;
      }
    }
  }

  // 3. Valid transactions (excluding internal transfers & test/cancelled data)
  for (const t of validTransactions) {
    const cat = getPeriodCategory(t.date);
    if (cat === "future") continue;
    const amount = Number(t.amount) || 0;
    const tType = String(t.type || "").toLowerCase();

    if (tType === "income" || tType === "receita") {
      // Liquidação (total OU parcial) contra qualquer fatura válida deve creditar 31 (Clientes),
      // nunca reconhecer receita (72) uma segunda vez.
      const matchesInvoice = validInvoices.some((inv) => transactionMatchesInvoice(t, inv));

      // A retenção sofrida (35.3) de faturas já é contabilizada no passo 1; não duplicar.
      const retAmount = !matchesInvoice && t.isRetentionApplied ? Number(t.retentionAmount) || 0 : 0;
      const netForBank = amount - retAmount;

      if (cat === "anterior") {
        accounts["43"].anteriorDebit += netForBank;
        if (retAmount > 0) accounts["35.3"].anteriorDebit += retAmount;
        if (matchesInvoice) {
          accounts["31"].anteriorCredit += amount;
        } else {
          const ivaAmt = taxa > 0 ? amount - amount / (1 + taxa) : 0;
          accounts["72"].anteriorCredit += amount - ivaAmt;
          accounts["35.1"].anteriorCredit += ivaAmt;
        }
      } else {
        accounts["43"].periodDebit += netForBank;
        if (retAmount > 0) accounts["35.3"].periodDebit += retAmount;
        if (matchesInvoice) {
          accounts["31"].periodCredit += amount;
        } else {
          const ivaAmt = taxa > 0 ? amount - amount / (1 + taxa) : 0;
          accounts["72"].periodCredit += amount - ivaAmt;
          accounts["35.1"].periodCredit += ivaAmt;
        }
      }
    } else if (tType === "expense" || tType === "despesa") {
      const absAmount = Math.abs(amount);
      if (isSupplierInvoiceSettlementTx(t, supplierInvoices)) {
        // Liquidação de Fatura de Fornecedor: debita 32 (Fornecedores) e credita 43 (Bancos)
        if (cat === "anterior") {
          accounts["32"].anteriorDebit += absAmount;
          accounts["43"].anteriorCredit += absAmount;
        } else {
          accounts["32"].periodDebit += absAmount;
          accounts["43"].periodCredit += absAmount;
        }
        continue;
      }

      const isPending = t.status === "pending";
      const catLower = String(t.category || "").toLowerCase();
      let targetAcct = "62";
      let isPersonnelOrAsset = false;

      if (catLower.includes("salario") || catLower.includes("salário") || catLower.includes("pessoal") || t.expenseType === "salario") {
        targetAcct = "64";
        isPersonnelOrAsset = true;
      } else if (catLower.includes("imobilizado") || catLower.includes("equipamento") || catLower.includes("ferramenta")) {
        targetAcct = "11";
        isPersonnelOrAsset = true;
      }

      // Only book recoverable VAT when explicitly marked deductible
      const explicitIva = Number((t as any).ivaAmount);
      const ivaAmt =
        !isPersonnelOrAsset && taxa > 0 && t.isIvaDeductible === true
          ? Number.isFinite(explicitIva) && explicitIva > 0
            ? explicitIva
            : absAmount - absAmount / (1 + taxa)
          : 0;
      const netAmt = absAmount - ivaAmt;

      const retWithheld =
        t.isRetentionApplied || (Number(t.retentionAmount) || 0) > 0
          ? Number(t.retentionAmount) || Math.round(absAmount * 0.065 * 100) / 100
          : 0;
      const settledOutflow = Math.max(0, absAmount - retWithheld);

      if (cat === "anterior") {
        accounts[targetAcct].anteriorDebit += netAmt;
        if (ivaAmt > 0) accounts["35.2"].anteriorDebit += ivaAmt;
        if (retWithheld > 0) accounts["35.4"].anteriorCredit += retWithheld;
        if (isPending) {
          accounts["32"].anteriorCredit += settledOutflow;
        } else {
          accounts["43"].anteriorCredit += settledOutflow;
        }
      } else {
        accounts[targetAcct].periodDebit += netAmt;
        if (ivaAmt > 0) accounts["35.2"].periodDebit += ivaAmt;
        if (retWithheld > 0) accounts["35.4"].periodCredit += retWithheld;
        if (isPending) {
          accounts["32"].periodCredit += settledOutflow;
        } else {
          accounts["43"].periodCredit += settledOutflow;
        }
      }
    }
  }

  // 3b. Supplier Invoices (Faturas de Fornecedores - Conta 32, 35.2, 35.4 vs 62/21/11)
  for (const si of supplierInvoices || []) {
    if (!si || si.status === "anulado") continue;
    const cat = getPeriodCategory(si.issueDate);
    if (cat === "future") continue;

    const targetAcct =
      si.expenseNature === "imobilizado"
        ? "11"
        : si.expenseNature === "mercadoria"
          ? "21"
          : "62";
    const baseAmt = Math.max(0, Number(si.baseAmount) || 0);
    const vatAmt = Math.max(0, Number(si.vatDeductibleAmount) || 0);
    const deductibleVat = si.isVatDeductible !== false && taxa > 0 ? vatAmt : 0;
    const expenseDebit = baseAmt + (vatAmt - deductibleVat);
    const retAmt = si.hasRetention ? Math.max(0, Number(si.retentionAmount) || 0) : 0;
    const payableAmt = Math.max(0, baseAmt + vatAmt - retAmt);

    if (cat === "anterior") {
      accounts[targetAcct].anteriorDebit += expenseDebit;
      if (deductibleVat > 0) accounts["35.2"].anteriorDebit += deductibleVat;
      if (retAmt > 0) accounts["35.4"].anteriorCredit += retAmt;
      accounts["32"].anteriorCredit += payableAmt;
    } else {
      accounts[targetAcct].periodDebit += expenseDebit;
      if (deductibleVat > 0) accounts["35.2"].periodDebit += deductibleVat;
      if (retAmt > 0) accounts["35.4"].periodCredit += retAmt;
      accounts["32"].periodCredit += payableAmt;
    }
  }

  // 4. Payroll withholdings (IRT -> 35.4, INSS 3%+8% -> 35.6)
  for (const p of payrolls || []) {
    if (!p) continue;
    const cat = getPayrollCategory(p);
    if (cat === "future") continue;

    const pCreatedStr = extractDateYmd(p.createdAt);
    const payrollMonthStr = p.month || (pCreatedStr ? pCreatedStr.substring(0, 7) : "");
    const hasSalaryTxInMonth = validTransactions.some((t) => {
      const tDateStr = extractDateYmd(t.date);
      const cLower = String(t.category || "").toLowerCase();
      return (
        (cLower.includes("salario") || cLower.includes("salário") || cLower.includes("pessoal") || t.expenseType === "salario") &&
        tDateStr &&
        tDateStr.substring(0, 7) === payrollMonthStr
      );
    });

    const inssEmp = Number(p.inssEmployee) || 0;
    const inssPat = Number(p.inssEmployer) || 0;
    const irtAmt = Number(p.irt) || 0;
    const net = Number(p.netSalary) || 0;
    const gross = Number(p.grossSalary) || 0;

    if (hasSalaryTxInMonth) {
      if (cat === "anterior") {
        accounts["64"].anteriorDebit += inssEmp + irtAmt + inssPat;
        accounts["35.4"].anteriorCredit += irtAmt;
        accounts["35.6"].anteriorCredit += inssEmp + inssPat;
      } else {
        accounts["64"].periodDebit += inssEmp + irtAmt + inssPat;
        accounts["35.4"].periodCredit += irtAmt;
        accounts["35.6"].periodCredit += inssEmp + inssPat;
      }
    } else {
      if (cat === "anterior") {
        accounts["64"].anteriorDebit += gross + inssPat;
        accounts["43"].anteriorCredit += net;
        accounts["35.4"].anteriorCredit += irtAmt;
        accounts["35.6"].anteriorCredit += inssEmp + inssPat;
      } else {
        accounts["64"].periodDebit += gross + inssPat;
        accounts["43"].periodCredit += net;
        accounts["35.4"].periodCredit += irtAmt;
        accounts["35.6"].periodCredit += inssEmp + inssPat;
      }
    }
  }

  // 4a. Manual / Adjustment / Year-End Closing Journal Entries (Diário Contabilístico)
  const annulledJournalIds = new Set(
    (journalEntries || [])
      .filter((je) => je && je.status === "anulado" && je.id)
      .map((je) => je.id),
  );
  for (const je of journalEntries || []) {
    if (!je || je.status === "anulado" || je.isAutomatic) continue;
    if (je.sourceType === "reversal" && je.reversalOfId && annulledJournalIds.has(je.reversalOfId)) {
      continue;
    }
    const cat = getPeriodCategory(je.date);
    if (cat === "future") continue;
    for (const line of je.lines || []) {
      const target = ensureAccount(line.accountCode, line.accountName);
      if (!target) continue;
      const d = Number(line.debit) || 0;
      const c = Number(line.credit) || 0;
      if (cat === "anterior") {
        target.anteriorDebit += d;
        target.anteriorCredit += c;
      } else {
        target.periodDebit += d;
        target.periodCredit += c;
      }
    }
  }

  // 4b. Imposto Industrial provisional estimate (only on unclosed Class 7 - Class 6 net)
  let revenueAmt = 0;
  let expensesAmt = 0;
  for (const k of Object.keys(accounts)) {
    if (k.startsWith("7")) {
      revenueAmt +=
        accounts[k].anteriorCredit +
        accounts[k].periodCredit -
        accounts[k].anteriorDebit -
        accounts[k].periodDebit;
    } else if (k.startsWith("6")) {
      expensesAmt +=
        accounts[k].anteriorDebit +
        accounts[k].periodDebit -
        accounts[k].anteriorCredit -
        accounts[k].periodCredit;
    }
  }
  const periodProfit = Math.max(0, revenueAmt - expensesAmt);

  let estimatedImpInd = 0;
  if (regime === "geral") {
    estimatedImpInd = periodProfit * 0.25;
  } else if (regime === "simplificado") {
    estimatedImpInd = periodProfit * 0.15;
  }

  if (estimatedImpInd > 0) {
    accounts["81"].periodDebit += estimatedImpInd;
    accounts["35.5"].periodCredit += estimatedImpInd;
  }

  // 4c. Aggregate dotted subaccounts (e.g. 35.*, 43.1, 62.1) into their 2-digit parent account
  for (const k of Object.keys(accounts)) {
    if (!k.includes(".")) continue;
    const parentCode = k.split(".")[0];
    const parent = ensureAccount(parentCode);
    if (!parent) continue;
    parent.anteriorDebit += accounts[k].anteriorDebit;
    parent.anteriorCredit += accounts[k].anteriorCredit;
    parent.periodDebit += accounts[k].periodDebit;
    parent.periodCredit += accounts[k].periodCredit;
  }

  const compareCode = (a: string, b: string) => {
    const pa = a.split(".").map((n) => parseInt(n, 10));
    const pb = b.split(".").map((n) => parseInt(n, 10));
    const maxLen = Math.max(pa.length, pb.length);
    for (let i = 0; i < maxLen; i++) {
      const va = Number.isFinite(pa[i]) ? pa[i] : -1;
      const vb = Number.isFinite(pb[i]) ? pb[i] : -1;
      if (va !== vb) return va - vb;
    }
    return a.localeCompare(b);
  };

  const rows: TrialBalanceAccountRow[] = Object.values(accounts)
    .sort((a, b) => compareCode(a.code, b.code))
    .map((acc) => {
    let saldoAnteriorDevedor = 0;
    let saldoAnteriorCredor = 0;
    let saldoAcumuladoDevedor = 0;
    let saldoAcumuladoCredor = 0;

    if (acc.type === "devedor") {
      const netAnterior = acc.anteriorDebit - acc.anteriorCredit;
      if (netAnterior >= 0) saldoAnteriorDevedor = netAnterior;
      else saldoAnteriorCredor = Math.abs(netAnterior);
    } else {
      const netAnterior = acc.anteriorCredit - acc.anteriorDebit;
      if (netAnterior >= 0) saldoAnteriorCredor = netAnterior;
      else saldoAnteriorDevedor = Math.abs(netAnterior);
    }

    const totalDebit = acc.anteriorDebit + acc.periodDebit;
    const totalCredit = acc.anteriorCredit + acc.periodCredit;

    if (acc.type === "devedor") {
      const netAcum = totalDebit - totalCredit;
      if (netAcum >= 0) saldoAcumuladoDevedor = netAcum;
      else saldoAcumuladoCredor = Math.abs(netAcum);
    } else {
      const netAcum = totalCredit - totalDebit;
      if (netAcum >= 0) saldoAcumuladoCredor = netAcum;
      else saldoAcumuladoDevedor = Math.abs(netAcum);
    }

    return {
      code: acc.code,
      name: acc.name,
      type: acc.type,
      anteriorDebit: acc.anteriorDebit,
      anteriorCredit: acc.anteriorCredit,
      periodDebit: acc.periodDebit,
      periodCredit: acc.periodCredit,
      saldoAnteriorDevedor,
      saldoAnteriorCredor,
      saldoAcumuladoDevedor,
      saldoAcumuladoCredor,
    };
  });

  const parentRows = rows.filter((r) => r.code.length === 2);

  return {
    rows,
    totals: {
      saldoAnteriorDevedor: parentRows.reduce((s, r) => s + r.saldoAnteriorDevedor, 0),
      saldoAnteriorCredor: parentRows.reduce((s, r) => s + r.saldoAnteriorCredor, 0),
      periodDebit: parentRows.reduce((s, r) => s + r.periodDebit, 0),
      periodCredit: parentRows.reduce((s, r) => s + r.periodCredit, 0),
      saldoAcumuladoDevedor: parentRows.reduce((s, r) => s + r.saldoAcumuladoDevedor, 0),
      saldoAcumuladoCredor: parentRows.reduce((s, r) => s + r.saldoAcumuladoCredor, 0),
    },
  };
}
