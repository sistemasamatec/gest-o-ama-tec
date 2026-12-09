import type {
  AccountingPeriodLock,
  Client,
  CompanyInfo,
  Invoice,
  SupplierInvoice,
  SupplierInvoiceStatus,
} from "../types";
import { getDefaultVatRate } from "./taxRegime";
import {
  extractDateYmd,
  isCreditNoteDocument,
  isFiscalCancelledOrDraft,
  isProformaDocument,
} from "./accountingFase1";

export type AgingBucketKey =
  | "a_vencer"
  | "d1_30"
  | "d31_60"
  | "d61_90"
  | "d90_plus";

export interface AgingBuckets {
  a_vencer: number;
  d1_30: number;
  d31_60: number;
  d61_90: number;
  d90_plus: number;
  total: number;
  overdueTotal: number;
}

export interface AgingEntityRow extends AgingBuckets {
  entityId: string;
  entityName: string;
  entityNif: string;
  documentCount: number;
  overdueCount: number;
  maxDaysOverdue: number;
}

export interface AgingDocumentItem {
  id: string;
  documentNumber: string;
  entityId: string;
  entityName: string;
  entityNif: string;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  remainingBalance: number;
  daysOverdue: number;
  bucket: AgingBucketKey;
  status: string;
}

export interface AgingReportResult {
  kind: "receivables" | "payables";
  referenceDate: string;
  buckets: AgingBuckets;
  entities: AgingEntityRow[];
  documents: AgingDocumentItem[];
  totalDocuments: number;
  overdueDocuments: number;
}

export interface SupplierInvoiceCalculationInput {
  baseAmount: number;
  vatRate?: number;
  isVatDeductible?: boolean;
  hasRetention?: boolean;
  retentionRate?: number;
  paidAmount?: number;
  companyInfo?: CompanyInfo | null;
}

export interface SupplierInvoiceCalculationResult {
  baseAmount: number;
  vatRate: number;
  vatDeductibleAmount: number;
  isVatDeductible: boolean;
  totalAmount: number;
  hasRetention: boolean;
  retentionRate: number;
  retentionAmount: number;
  netPayableToSupplier: number;
  paidAmount: number;
  remainingBalance: number;
  status: SupplierInvoiceStatus;
}

const round2 = (n: number): number =>
  Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

/**
 * Calcula valores líquidos, IVA dedutível, retenção na fonte (6.5%),
 * valor líquido a pagar ao fornecedor e estado da fatura.
 */
export function calculateSupplierInvoiceTotals(
  input: SupplierInvoiceCalculationInput,
): SupplierInvoiceCalculationResult {
  const baseAmount = Math.max(0, round2(Number(input.baseAmount) || 0));
  const defaultVatRate = getDefaultVatRate(input.companyInfo);
  const vatRate = Math.max(
    0,
    Number(
      input.vatRate !== undefined && input.vatRate !== null
        ? input.vatRate
        : defaultVatRate,
    ) || 0,
  );
  const isVatDeductible = input.isVatDeductible ?? vatRate > 0;
  const vatDeductibleAmount = round2((baseAmount * vatRate) / 100);
  const totalAmount = round2(baseAmount + vatDeductibleAmount);

  const hasRetention = input.hasRetention === true;
  const retentionRate = hasRetention
    ? Math.max(0, Number(input.retentionRate ?? 6.5) || 0)
    : 0;
  const retentionAmount = hasRetention
    ? round2((baseAmount * retentionRate) / 100)
    : 0;

  const netPayableToSupplier = Math.max(
    0,
    round2(totalAmount - retentionAmount),
  );
  const rawPaid = Math.max(0, round2(Number(input.paidAmount) || 0));
  const paidAmount = Math.min(rawPaid, netPayableToSupplier);
  const remainingBalance = Math.max(
    0,
    round2(netPayableToSupplier - paidAmount),
  );

  let status: SupplierInvoiceStatus = "pendente";
  if (netPayableToSupplier === 0 || remainingBalance <= 0.01) {
    status = "pago";
  } else if (paidAmount > 0) {
    status = "pago_parcial";
  }

  return {
    baseAmount,
    vatRate,
    vatDeductibleAmount,
    isVatDeductible,
    totalAmount,
    hasRetention,
    retentionRate,
    retentionAmount,
    netPayableToSupplier,
    paidAmount,
    remainingBalance: remainingBalance <= 0.01 ? 0 : remainingBalance,
    status,
  };
}

/**
 * Calcula quantos dias um documento está vencido em relação a `referenceDate` (YYYY-MM-DD).
 * Valores <= 0 significam "A Vencer".
 */
export function computeDaysOverdue(
  dueDateRaw: unknown,
  referenceDateRaw?: unknown,
): number {
  const dueYmd = extractDateYmd(dueDateRaw);
  const refYmd =
    extractDateYmd(referenceDateRaw) || new Date().toISOString().split("T")[0];
  if (!dueYmd || dueYmd.length < 10 || !refYmd || refYmd.length < 10) return 0;

  const dueUtc = Date.parse(`${dueYmd}T00:00:00Z`);
  const refUtc = Date.parse(`${refYmd}T00:00:00Z`);
  if (!Number.isFinite(dueUtc) || !Number.isFinite(refUtc)) return 0;

  return Math.floor((refUtc - dueUtc) / 86_400_000);
}

export function classifyAgingBucket(daysOverdue: number): AgingBucketKey {
  if (daysOverdue <= 0) return "a_vencer";
  if (daysOverdue <= 30) return "d1_30";
  if (daysOverdue <= 60) return "d31_60";
  if (daysOverdue <= 90) return "d61_90";
  return "d90_plus";
}

function emptyBuckets(): AgingBuckets {
  return {
    a_vencer: 0,
    d1_30: 0,
    d31_60: 0,
    d61_90: 0,
    d90_plus: 0,
    total: 0,
    overdueTotal: 0,
  };
}

function finalizeAgingReport(
  kind: "receivables" | "payables",
  referenceDate: string,
  documents: AgingDocumentItem[],
): AgingReportResult {
  const buckets = emptyBuckets();
  const entityMap = new Map<string, AgingEntityRow>();

  for (const item of documents) {
    buckets[item.bucket] = round2(buckets[item.bucket] + item.remainingBalance);
    buckets.total = round2(buckets.total + item.remainingBalance);
    if (item.daysOverdue > 0) {
      buckets.overdueTotal = round2(
        buckets.overdueTotal + item.remainingBalance,
      );
    }

    const key =
      item.entityId ||
      `name:${item.entityName.trim().toLowerCase() || "sem_entidade"}`;
    let row = entityMap.get(key);
    if (!row) {
      row = {
        entityId: key,
        entityName: item.entityName || "Entidade",
        entityNif: item.entityNif || "",
        documentCount: 0,
        overdueCount: 0,
        maxDaysOverdue: 0,
        ...emptyBuckets(),
      };
      entityMap.set(key, row);
    }

    row.documentCount += 1;
    if (item.daysOverdue > 0) {
      row.overdueCount += 1;
      row.overdueTotal = round2(row.overdueTotal + item.remainingBalance);
    }
    if (item.daysOverdue > row.maxDaysOverdue) {
      row.maxDaysOverdue = item.daysOverdue;
    }
    row[item.bucket] = round2(row[item.bucket] + item.remainingBalance);
    row.total = round2(row.total + item.remainingBalance);
  }

  const entities = Array.from(entityMap.values()).sort(
    (a, b) => b.overdueTotal - a.overdueTotal || b.total - a.total,
  );
  const sortedDocs = [...documents].sort(
    (a, b) => b.daysOverdue - a.daysOverdue || b.remainingBalance - a.remainingBalance,
  );

  return {
    kind,
    referenceDate,
    buckets,
    entities,
    documents: sortedDocs,
    totalDocuments: sortedDocs.length,
    overdueDocuments: sortedDocs.filter((d) => d.daysOverdue > 0).length,
  };
}

/**
 * Mapa de Antiguidade — Contas a Receber (Clientes - Conta 31)
 */
export function computeReceivablesAging(
  invoices: Invoice[],
  clients: Client[] = [],
  referenceDateRaw?: string,
): AgingReportResult {
  const referenceDate =
    extractDateYmd(referenceDateRaw) || new Date().toISOString().split("T")[0];

  const creditNoteOffsets = new Map<string, number>();
  for (const inv of invoices || []) {
    if (!inv || isFiscalCancelledOrDraft(inv.status)) continue;
    if (!isCreditNoteDocument(inv)) continue;
    const refId =
      (inv as any).refInvoiceId ||
      (inv as any).relatedInvoiceId ||
      "";
    if (!refId) continue;
    const amt = Math.abs(Number(inv.totalAmount ?? inv.netTotal ?? 0) || 0);
    creditNoteOffsets.set(refId, (creditNoteOffsets.get(refId) || 0) + amt);
  }

  const clientById = new Map<string, Client>();
  for (const c of clients || []) {
    if (c?.id) clientById.set(c.id, c);
  }

  const documents: AgingDocumentItem[] = [];

  for (const inv of invoices || []) {
    if (!inv) continue;
    if (isFiscalCancelledOrDraft(inv.status)) continue;
    if (isProformaDocument(inv) || isCreditNoteDocument(inv)) continue;

    const statusLower = String(inv.status || "").trim().toLowerCase();
    if (
      statusLower === "pago" ||
      statusLower === "paid" ||
      statusLower === "convertida"
    ) {
      continue;
    }

    const grossTotal = Number(inv.totalAmount ?? inv.netTotal ?? 0) || 0;
    const retAmt = Number(inv.retentionAmount) || 0;
    const netExpected = Math.max(0, round2(grossTotal - retAmt));
    const paidAmt = Math.max(0, Number((inv as any).paidAmount) || 0);
    const ncOffset =
      (inv.id ? creditNoteOffsets.get(inv.id) || 0 : 0) +
      (inv.invoiceNumber ? creditNoteOffsets.get(inv.invoiceNumber) || 0 : 0);

    const explicitRemaining = (inv as any).remainingBalance;
    const computedRemaining =
      explicitRemaining !== undefined && explicitRemaining !== null
        ? Math.max(0, round2(Number(explicitRemaining) - ncOffset))
        : Math.max(0, round2(netExpected - paidAmt - ncOffset));

    if (computedRemaining <= 0.01) continue;

    const issueDate = extractDateYmd(inv.date) || referenceDate;
    const dueDate = extractDateYmd(inv.dueDate) || issueDate;
    const daysOverdue = computeDaysOverdue(dueDate, referenceDate);
    const bucket = classifyAgingBucket(daysOverdue);
    const client = inv.clientId ? clientById.get(inv.clientId) : undefined;

    documents.push({
      id: inv.id,
      documentNumber: inv.invoiceNumber || inv.invoiceNo || inv.id.slice(-6).toUpperCase(),
      entityId: inv.clientId || "",
      entityName: inv.clientName || client?.name || "Cliente",
      entityNif: inv.clientNif || client?.nif || "",
      issueDate,
      dueDate,
      totalAmount: netExpected,
      paidAmount: round2(paidAmt + ncOffset),
      remainingBalance: computedRemaining,
      daysOverdue,
      bucket,
      status: inv.status || "pendente",
    });
  }

  return finalizeAgingReport("receivables", referenceDate, documents);
}

/**
 * Mapa de Antiguidade — Contas a Pagar (Fornecedores - Conta 32)
 */
export function computePayablesAging(
  supplierInvoices: SupplierInvoice[],
  referenceDateRaw?: string,
): AgingReportResult {
  const referenceDate =
    extractDateYmd(referenceDateRaw) || new Date().toISOString().split("T")[0];

  const documents: AgingDocumentItem[] = [];

  for (const si of supplierInvoices || []) {
    if (!si) continue;
    if (si.status === "anulado" || si.status === "pago") continue;

    const netPayable = Math.max(
      0,
      round2(Number(si.netPayableToSupplier ?? si.totalAmount ?? 0) || 0),
    );
    const paid = Math.max(0, round2(Number(si.paidAmount) || 0));
    const remaining =
      si.remainingBalance !== undefined && si.remainingBalance !== null
        ? Math.max(0, round2(Number(si.remainingBalance)))
        : Math.max(0, round2(netPayable - paid));

    if (remaining <= 0.01) continue;

    const issueDate = extractDateYmd(si.issueDate) || referenceDate;
    const dueDate = extractDateYmd(si.dueDate) || issueDate;
    const daysOverdue = computeDaysOverdue(dueDate, referenceDate);
    const bucket = classifyAgingBucket(daysOverdue);

    documents.push({
      id: si.id,
      documentNumber: si.invoiceNumber || si.id.slice(-6).toUpperCase(),
      entityId: si.supplierId || "",
      entityName: si.supplierName || "Fornecedor",
      entityNif: si.supplierNif || "",
      issueDate,
      dueDate,
      totalAmount: netPayable,
      paidAmount: paid,
      remainingBalance: remaining,
      daysOverdue,
      bucket,
      status: si.status,
    });
  }

  return finalizeAgingReport("payables", referenceDate, documents);
}

/**
 * Normaliza qualquer data (`YYYY-MM-DD`, ISO ou `YYYY-MM`) para período `YYYY-MM`.
 */
export function getPeriodFromDate(dateOrPeriod: unknown): string | null {
  if (typeof dateOrPeriod === "string") {
    const trimmed = dateOrPeriod.trim();
    if (/^\d{4}-\d{2}$/.test(trimmed)) return trimmed;
  }
  const ymd = extractDateYmd(dateOrPeriod);
  if (!ymd || ymd.length < 7) return null;
  const period = ymd.substring(0, 7);
  return /^\d{4}-\d{2}$/.test(period) ? period : null;
}

export function findClosedPeriodLock(
  dateOrPeriod: unknown,
  accountingPeriods: AccountingPeriodLock[] = [],
): AccountingPeriodLock | null {
  const period = getPeriodFromDate(dateOrPeriod);
  if (!period) return null;
  return (
    (accountingPeriods || []).find(
      (p) => p && p.period === period && p.status === "closed",
    ) || null
  );
}

export function isAccountingPeriodClosed(
  dateOrPeriod: unknown,
  accountingPeriods: AccountingPeriodLock[] = [],
): boolean {
  return findClosedPeriodLock(dateOrPeriod, accountingPeriods) !== null;
}

export function assertAccountingPeriodOpen(
  dateOrPeriod: unknown,
  accountingPeriods: AccountingPeriodLock[] = [],
  actionLabel = "efetuar este lançamento",
): void {
  const lock = findClosedPeriodLock(dateOrPeriod, accountingPeriods);
  if (lock) {
    throw new Error(
      `Período contabilístico ${lock.period} encontra-se fechado e bloqueado. Não é possível ${actionLabel} sem reabertura prévia pela Gerência.`,
    );
  }
}
