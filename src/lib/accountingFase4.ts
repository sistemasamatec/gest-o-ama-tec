import type {
  AccountingPeriodLock,
  CompanyInfo,
  FinancialAccount,
  FiscalYearClosing,
  InventoryItem,
  Invoice,
  JournalEntry,
  JournalEntryLine,
  Payroll,
  PGCAccount,
  SupplierInvoice,
  Transaction,
} from "../types";
import {
  computeTrialBalance,
  detectPeriodRentExpenses,
  extractDateYmd,
  isFiscalCancelledOrDraft,
  isProformaDocument,
  matchesFiscalPeriod,
} from "./accountingFase1";
import { filterValidTransactions } from "./financialAccounts";
import {
  buildAutomaticJournalEntries,
  buildUnifiedJournal,
  computeBalanceSheet,
  mergePgcChartOfAccounts,
  resolveIndustrialTaxRate,
} from "./accountingFase3";
import { getTaxRegime, type TaxRegime } from "./taxRegime";

const round2 = (n: number): number =>
  Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

// ─────────────────────────────────────────────────────────────────────────────
// 1. DEMONSTRAÇÃO DE RESULTADOS POR NATUREZA (PGC ANGOLANO — DECRETO 82/01)
// ─────────────────────────────────────────────────────────────────────────────

export interface IncomeStatementLine {
  code: string;
  label: string;
  group:
    | "proveito_operacional"
    | "custo_operacional"
    | "resultado_financeiro"
    | "resultado_extraordinario"
    | "imposto"
    | "subtotal";
  amount: number;
  previousAmount: number | null;
  varianceKz: number | null;
  variancePct: number | null;
  isDeduction?: boolean;
  isTotal?: boolean;
}

export interface IncomeStatementPGCResult {
  period: string;
  previousPeriod: string | null;
  regime: TaxRegime;
  industrialTaxRate: number | null;
  taxCalculationRequiresReview: boolean;
  // Proveitos Operacionais
  vendas: number; // 71
  prestacoesServicos: number; // 72
  outrosProveitosOperacionais: number; // 73, 74, 75
  totalProveitosOperacionais: number;
  // Custos Operacionais
  cmvmc: number; // 61
  fornecimentosServicos: number; // 62
  impostosIndiretos: number; // 63
  custosPessoal: number; // 64
  amortizacoes: number; // 65
  provisoes: number; // 67
  outrosCustosOperacionais: number; // 68
  totalCustosOperacionais: number;
  // Resultados
  resultadoOperacional: number; // EBIT
  proveitosFinanceiros: number; // 76
  custosFinanceiros: number; // 66
  resultadoFinanceiro: number;
  proveitosExtraordinarios: number; // 77, 78, 79
  custosExtraordinarios: number; // 69
  resultadoExtraordinario: number;
  resultadoAntesImpostos: number; // RAI
  impostoIndustrial: number; // 87 / Provisão II
  resultadoLiquido: number; // 88
  margemOperacionalPct: number;
  margemLiquidaPct: number;
  lines: IncomeStatementLine[];
}

export function resolvePreviousComparisonPeriod(period: string): string | null {
  if (!period || period === "todos") return null;
  if (/^\d{4}$/.test(period)) {
    const yr = parseInt(period, 10);
    return yr > 2000 ? String(yr - 1) : null;
  }
  const qMatch = period.match(/^(\d{4})-Q([1-4])$/);
  if (qMatch) {
    const yr = parseInt(qMatch[1], 10);
    const q = parseInt(qMatch[2], 10);
    return q > 1 ? `${yr}-Q${q - 1}` : `${yr - 1}-Q4`;
  }
  const mMatch = period.match(/^(\d{4})-(\d{2})$/);
  if (mMatch) {
    const yr = parseInt(mMatch[1], 10);
    const mo = parseInt(mMatch[2], 10);
    if (mo > 1) return `${yr}-${String(mo - 1).padStart(2, "0")}`;
    return `${yr - 1}-12`;
  }
  return null;
}

function computeSinglePeriodDRNumbers(params: {
  unifiedNoClosing: JournalEntry[];
  period: string;
  industrialTaxRate: number | null;
}) {
  const { unifiedNoClosing, period, industrialTaxRate } = params;
  const periodEntries = unifiedNoClosing.filter(
    (e) => e && e.status !== "anulado" && matchesFiscalPeriod(e.date, period),
  );

  // Net credit = credit - debit (for revenue 7x)
  // Net debit = debit - credit (for expense 6x, 87)
  const netByPrefix: Record<string, number> = {};

  for (const entry of periodEntries) {
    for (const line of entry.lines || []) {
      const prefix = String(line.accountCode || "").trim().split(".")[0];
      if (!prefix) continue;
      const d = Number(line.debit) || 0;
      const c = Number(line.credit) || 0;
      if (prefix.startsWith("7")) {
        netByPrefix[prefix] = round2((netByPrefix[prefix] || 0) + (c - d));
      } else if (prefix.startsWith("6") || prefix === "87") {
        netByPrefix[prefix] = round2((netByPrefix[prefix] || 0) + (d - c));
      }
    }
  }

  const get = (p: string) => round2(netByPrefix[p] || 0);

  const vendas = get("71");
  const prestacoesServicos = get("72");
  const outrosProveitosOperacionais = round2(get("73") + get("74") + get("75"));
  const totalProveitosOperacionais = round2(
    vendas + prestacoesServicos + outrosProveitosOperacionais,
  );

  const cmvmc = get("61");
  const fornecimentosServicos = get("62");
  const impostosIndiretos = get("63");
  const custosPessoal = get("64");
  const amortizacoes = get("65");
  const provisoes = get("67");
  const outrosCustosOperacionais = get("68");
  const totalCustosOperacionais = round2(
    cmvmc +
      fornecimentosServicos +
      impostosIndiretos +
      custosPessoal +
      amortizacoes +
      provisoes +
      outrosCustosOperacionais,
  );

  const resultadoOperacional = round2(
    totalProveitosOperacionais - totalCustosOperacionais,
  );

  const proveitosFinanceiros = get("76");
  const custosFinanceiros = get("66");
  const resultadoFinanceiro = round2(proveitosFinanceiros - custosFinanceiros);

  const proveitosExtraordinarios = round2(get("77") + get("78") + get("79"));
  const custosExtraordinarios = get("69");
  const resultadoExtraordinario = round2(
    proveitosExtraordinarios - custosExtraordinarios,
  );

  const resultadoAntesImpostos = round2(
    resultadoOperacional + resultadoFinanceiro + resultadoExtraordinario,
  );

  const explicitTax87 = get("87");
  const taxCalculationRequiresReview = industrialTaxRate === null && explicitTax87 <= 0;
  const impostoIndustrial =
    explicitTax87 > 0
      ? explicitTax87
      : !taxCalculationRequiresReview && resultadoAntesImpostos > 0
        ? round2(resultadoAntesImpostos * ((industrialTaxRate || 0) / 100))
        : 0;

  const resultadoLiquido = round2(resultadoAntesImpostos - impostoIndustrial);

  const margemOperacionalPct =
    totalProveitosOperacionais > 0
      ? round2((resultadoOperacional / totalProveitosOperacionais) * 100)
      : 0;
  const margemLiquidaPct =
    totalProveitosOperacionais > 0
      ? round2((resultadoLiquido / totalProveitosOperacionais) * 100)
      : 0;

  return {
    vendas,
    prestacoesServicos,
    outrosProveitosOperacionais,
    totalProveitosOperacionais,
    cmvmc,
    fornecimentosServicos,
    impostosIndiretos,
    custosPessoal,
    amortizacoes,
    provisoes,
    outrosCustosOperacionais,
    totalCustosOperacionais,
    resultadoOperacional,
    proveitosFinanceiros,
    custosFinanceiros,
    resultadoFinanceiro,
    proveitosExtraordinarios,
    custosExtraordinarios,
    resultadoExtraordinario,
    resultadoAntesImpostos,
    industrialTaxRate,
    taxCalculationRequiresReview,
    impostoIndustrial,
    resultadoLiquido,
    margemOperacionalPct,
    margemLiquidaPct,
  };
}

export function computeIncomeStatementPGC(params: {
  invoices: Invoice[];
  supplierInvoices: SupplierInvoice[];
  transactions: Transaction[];
  payrolls: Payroll[];
  journalEntries?: JournalEntry[];
  pgcAccounts?: PGCAccount[];
  companyInfo?: CompanyInfo | null;
  period?: string;
}): IncomeStatementPGCResult {
  const {
    invoices = [],
    supplierInvoices = [],
    transactions = [],
    payrolls = [],
    journalEntries = [],
    pgcAccounts = [],
    companyInfo,
    period = "todos",
  } = params;

  const regime = getTaxRegime(companyInfo);
  const industrialTaxRate = resolveIndustrialTaxRate(companyInfo);
  const chart = mergePgcChartOfAccounts(pgcAccounts);
  const autoEntries = buildAutomaticJournalEntries({
    invoices,
    supplierInvoices,
    transactions,
    payrolls,
    companyInfo,
    chartOfAccounts: chart,
  });

  // Excluir lançamentos de encerramento anual (e seus estornos) para manter histórico de proveitos/custos visível
  const excludedReversalTargetIds = new Set(
    (journalEntries || [])
      .filter((je) => je && (je.sourceType === "year_end_closing" || je.status === "anulado") && je.id)
      .map((je) => je.id),
  );
  const nonClosingManual = (journalEntries || []).filter((je) => {
    if (!je || je.status === "anulado") return false;
    if (je.sourceType === "year_end_closing") return false;
    if (je.sourceType === "reversal" && je.reversalOfId && excludedReversalTargetIds.has(je.reversalOfId)) {
      return false;
    }
    return true;
  });

  const unifiedNoClosing = buildUnifiedJournal({
    manualEntries: nonClosingManual,
    automaticEntries: autoEntries,
    period: "todos",
    includeAnnulled: false,
  });

  const current = computeSinglePeriodDRNumbers({
    unifiedNoClosing,
    period,
    industrialTaxRate,
  });

  const previousPeriod = resolvePreviousComparisonPeriod(period);
  const prev = previousPeriod
    ? computeSinglePeriodDRNumbers({
        unifiedNoClosing,
        period: previousPeriod,
        industrialTaxRate,
      })
    : null;

  const mkLine = (
    code: string,
    label: string,
    group: IncomeStatementLine["group"],
    amount: number,
    prevAmount: number | null,
    opts?: { isDeduction?: boolean; isTotal?: boolean },
  ): IncomeStatementLine => {
    const varianceKz = prevAmount !== null ? round2(amount - prevAmount) : null;
    const variancePct =
      prevAmount !== null && Math.abs(prevAmount) > 0.01
        ? round2(((amount - prevAmount) / Math.abs(prevAmount)) * 100)
        : null;
    return {
      code,
      label,
      group,
      amount,
      previousAmount: prevAmount,
      varianceKz,
      variancePct,
      isDeduction: opts?.isDeduction,
      isTotal: opts?.isTotal,
    };
  };

  const lines: IncomeStatementLine[] = [
    mkLine("71", "Vendas de Mercadorias e Produtos", "proveito_operacional", current.vendas, prev ? prev.vendas : null),
    mkLine("72", "Prestações de Serviços", "proveito_operacional", current.prestacoesServicos, prev ? prev.prestacoesServicos : null),
    mkLine("73-75", "Outros Proveitos e Ganhos Operacionais", "proveito_operacional", current.outrosProveitosOperacionais, prev ? prev.outrosProveitosOperacionais : null),
    mkLine("Σ7", "Total de Proveitos Operacionais", "subtotal", current.totalProveitosOperacionais, prev ? prev.totalProveitosOperacionais : null, { isTotal: true }),

    mkLine("61", "Custo das Mercadorias Vendidas e Matérias Consumidas", "custo_operacional", current.cmvmc, prev ? prev.cmvmc : null, { isDeduction: true }),
    mkLine("62", "Fornecimentos e Serviços de Terceiros", "custo_operacional", current.fornecimentosServicos, prev ? prev.fornecimentosServicos : null, { isDeduction: true }),
    mkLine("63", "Impostos Indiretos e Taxas", "custo_operacional", current.impostosIndiretos, prev ? prev.impostosIndiretos : null, { isDeduction: true }),
    mkLine("64", "Custos com o Pessoal", "custo_operacional", current.custosPessoal, prev ? prev.custosPessoal : null, { isDeduction: true }),
    mkLine("65", "Amortizações do Exercício", "custo_operacional", current.amortizacoes, prev ? prev.amortizacoes : null, { isDeduction: true }),
    mkLine("67", "Provisões do Período", "custo_operacional", current.provisoes, prev ? prev.provisoes : null, { isDeduction: true }),
    mkLine("68", "Outros Custos e Perdas Operacionais", "custo_operacional", current.outrosCustosOperacionais, prev ? prev.outrosCustosOperacionais : null, { isDeduction: true }),
    mkLine("Σ6", "Total de Custos Operacionais", "subtotal", current.totalCustosOperacionais, prev ? prev.totalCustosOperacionais : null, { isDeduction: true, isTotal: true }),

    mkLine("EBIT", "Resultado Operacional (Antes de Financeiros)", "subtotal", current.resultadoOperacional, prev ? prev.resultadoOperacional : null, { isTotal: true }),

    mkLine("76", "Proveitos e Ganhos Financeiros", "resultado_financeiro", current.proveitosFinanceiros, prev ? prev.proveitosFinanceiros : null),
    mkLine("66", "Custos e Perdas Financeiros", "resultado_financeiro", current.custosFinanceiros, prev ? prev.custosFinanceiros : null, { isDeduction: true }),
    mkLine("RF", "Resultados Financeiros Líquidos", "subtotal", current.resultadoFinanceiro, prev ? prev.resultadoFinanceiro : null, { isTotal: true }),

    mkLine("78", "Proveitos Extraordinários", "resultado_extraordinario", current.proveitosExtraordinarios, prev ? prev.proveitosExtraordinarios : null),
    mkLine("69", "Custos Extraordinários", "resultado_extraordinario", current.custosExtraordinarios, prev ? prev.custosExtraordinarios : null, { isDeduction: true }),
    mkLine("RAI", "Resultado Antes de Impostos (RAI)", "subtotal", current.resultadoAntesImpostos, prev ? prev.resultadoAntesImpostos : null, { isTotal: true }),

    mkLine("87", current.taxCalculationRequiresReview ? "Imposto Industrial — taxa por validar" : "Imposto Industrial (" + current.industrialTaxRate + "%)", "imposto", current.impostoIndustrial, prev ? prev.impostoIndustrial : null, { isDeduction: true }),
    mkLine("88", "Resultado Líquido do Período", "subtotal", current.resultadoLiquido, prev ? prev.resultadoLiquido : null, { isTotal: true }),
  ];

  return {
    period,
    previousPeriod,
    regime,
    ...current,
    lines,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. IMOBILIZADO & MAPA DE AMORTIZAÇÕES (DECRETO PRESIDENCIAL 207/15 — ANGOLA)
// ─────────────────────────────────────────────────────────────────────────────

export interface FixedAssetDepreciationRow {
  itemId: string;
  code: string;
  name: string;
  category: string;
  pgcAccountCode: "11" | "12";
  acquisitionDate: string;
  acquisitionCost: number;
  usefulLifeYears: number;
  annualRatePct: number;
  annualDepreciation: number;
  monthlyDepreciation: number;
  periodDepreciation: number;
  accumulatedDepreciation: number;
  netBookValue: number;
  isFullyDepreciated: boolean;
}

export interface FixedAssetScheduleResult {
  period: string;
  isMonthly: boolean;
  rows: FixedAssetDepreciationRow[];
  totalAcquisitionCost: number;
  totalPeriodDepreciation: number;
  totalAccumulatedDepreciation: number;
  totalNetBookValue: number;
  alreadyPostedInJournal: boolean;
  postedEntryNumber?: string;
}

export function inferAssetDepreciationPolicy(item: InventoryItem): {
  pgcAccountCode: "11" | "12";
  usefulLifeYears: number;
  annualRatePct: number;
} {
  const cat = String(item.category || "").toLowerCase();
  const name = String(item.name || "").toLowerCase();
  const combined = `${cat} ${name}`;

  const isIntangible =
    combined.includes("software") ||
    combined.includes("licen") ||
    combined.includes("sistema") ||
    combined.includes("domínio") ||
    combined.includes("dominio");

  const pgcAccountCode: "11" | "12" = isIntangible ? "12" : "11";

  const explicitMonths = Number(item.estimatedLifespanMonths) || 0;
  if (explicitMonths >= 12) {
    const years = round2(explicitMonths / 12);
    const rate = round2(100 / years);
    return { pgcAccountCode, usefulLifeYears: years, annualRatePct: rate };
  }

  if (
    isIntangible ||
    combined.includes("informát") ||
    combined.includes("informat") ||
    combined.includes("computador") ||
    combined.includes("laptop") ||
    combined.includes("portátil") ||
    combined.includes("servidor") ||
    combined.includes("impressora")
  ) {
    return { pgcAccountCode, usefulLifeYears: 3, annualRatePct: 33.33 };
  }

  if (
    combined.includes("viatura") ||
    combined.includes("carro") ||
    combined.includes("veículo") ||
    combined.includes("veiculo") ||
    combined.includes("mota") ||
    combined.includes("furgão") ||
    combined.includes("transporte")
  ) {
    return { pgcAccountCode, usefulLifeYears: 4, annualRatePct: 25 };
  }

  if (
    combined.includes("ferramenta") ||
    combined.includes("oficina") ||
    combined.includes("máquina") ||
    combined.includes("maquina") ||
    combined.includes("diagnóst") ||
    combined.includes("diagnost")
  ) {
    return { pgcAccountCode, usefulLifeYears: 4, annualRatePct: 25 };
  }

  if (
    combined.includes("edifíc") ||
    combined.includes("edific") ||
    combined.includes("imóvel") ||
    combined.includes("imovel") ||
    combined.includes("armazém") ||
    combined.includes("armazem")
  ) {
    return { pgcAccountCode: "11", usefulLifeYears: 25, annualRatePct: 4 };
  }

  if (
    combined.includes("mobili") ||
    combined.includes("secretária") ||
    combined.includes("cadeira") ||
    combined.includes("escritório") ||
    combined.includes("escritorio") ||
    combined.includes("ar condicionado")
  ) {
    return { pgcAccountCode: "11", usefulLifeYears: 10, annualRatePct: 10 };
  }

  return { pgcAccountCode, usefulLifeYears: 5, annualRatePct: 20 };
}

function monthsBetweenInclusive(startYm: string, endYm: string): number {
  const [sy, sm] = startYm.split("-").map((n) => parseInt(n, 10));
  const [ey, em] = endYm.split("-").map((n) => parseInt(n, 10));
  if (!Number.isFinite(sy) || !Number.isFinite(sm) || !Number.isFinite(ey) || !Number.isFinite(em)) {
    return 0;
  }
  const diff = (ey - sy) * 12 + (em - sm) + 1;
  return Math.max(0, diff);
}

export function computeFixedAssetSchedule(params: {
  inventoryItems: InventoryItem[];
  journalEntries?: JournalEntry[];
  period?: string;
}): FixedAssetScheduleResult {
  const {
    inventoryItems = [],
    journalEntries = [],
    period = new Date().toISOString().slice(0, 7),
  } = params;

  const isMonthly = /^\d{4}-\d{2}$/.test(period);
  const targetYear = /^\d{4}/.test(period)
    ? period.slice(0, 4)
    : String(new Date().getFullYear());
  const periodStartYm = isMonthly ? period : `${targetYear}-01`;
  const periodEndYm = isMonthly ? period : `${targetYear}-12`;

  const depreciableItems = (inventoryItems || []).filter((item) => {
    if (!item) return false;
    if (item.inventoryType !== "PATRIMONIO" && item.inventoryType !== "INTERNO") {
      return false;
    }
    const cost =
      Number(item.acquisitionValue) ||
      Number(item.totalValue) ||
      (Number(item.unitValue) || 0) * (Number(item.quantity) || 1);
    return cost > 0;
  });

  const rows: FixedAssetDepreciationRow[] = depreciableItems
    .map((item) => {
      const acquisitionCost = round2(
        Number(item.acquisitionValue) ||
          Number(item.totalValue) ||
          (Number(item.unitValue) || 0) * (Number(item.quantity) || 1),
      );
      const rawDate =
        extractDateYmd(item.useStartDate) ||
        extractDateYmd(item.acquisitionDate) ||
        extractDateYmd(item.createdAt) ||
        `${targetYear}-01-01`;
      const acqYm = rawDate.slice(0, 7);
      const policy = inferAssetDepreciationPolicy(item);
      const totalMonthsLife = Math.max(1, Math.round(policy.usefulLifeYears * 12));
      const annualDepreciation = round2(acquisitionCost * (policy.annualRatePct / 100));
      const monthlyDepreciation = round2(acquisitionCost / totalMonthsLife);

      // Months depreciated from acquisition up to end of periodStart-1 (prior)
      const totalMonthsUntilEnd = monthsBetweenInclusive(acqYm, periodEndYm);
      const effectiveAccumMonths = Math.min(totalMonthsLife, totalMonthsUntilEnd);
      const priorMonths = acqYm < periodStartYm
        ? Math.min(totalMonthsLife, monthsBetweenInclusive(acqYm, periodStartYm) - 1)
        : 0;
      const periodMonths = Math.max(0, effectiveAccumMonths - priorMonths);

      let accumulatedDepreciation = round2(
        effectiveAccumMonths >= totalMonthsLife
          ? acquisitionCost
          : Math.min(acquisitionCost, effectiveAccumMonths * monthlyDepreciation),
      );
      const priorAccum = round2(
        priorMonths >= totalMonthsLife
          ? acquisitionCost
          : Math.min(acquisitionCost, priorMonths * monthlyDepreciation),
      );
      const periodDepreciation = round2(
        Math.max(0, accumulatedDepreciation - priorAccum),
      );
      if (effectiveAccumMonths >= totalMonthsLife) {
        accumulatedDepreciation = acquisitionCost;
      }

      const netBookValue = round2(Math.max(0, acquisitionCost - accumulatedDepreciation));

      return {
        itemId: item.id,
        code: item.code || item.id,
        name: item.name,
        category: item.category || "Património",
        pgcAccountCode: policy.pgcAccountCode,
        acquisitionDate: rawDate,
        acquisitionCost,
        usefulLifeYears: policy.usefulLifeYears,
        annualRatePct: policy.annualRatePct,
        annualDepreciation,
        monthlyDepreciation,
        periodDepreciation: periodMonths > 0 ? periodDepreciation : 0,
        accumulatedDepreciation,
        netBookValue,
        isFullyDepreciated: netBookValue <= 0.01,
      };
    })
    .sort((a, b) => a.code.localeCompare(b.code));

  const docRefKey = `AMORT-${period}`;
  const existingAmortEntry = (journalEntries || []).find(
    (je) =>
      je &&
      je.status !== "anulado" &&
      (je.documentRef === docRefKey ||
        (je.period === period &&
          String(je.description || "").toLowerCase().includes("amortiza"))),
  );

  return {
    period,
    isMonthly,
    rows,
    totalAcquisitionCost: round2(rows.reduce((s, r) => s + r.acquisitionCost, 0)),
    totalPeriodDepreciation: round2(rows.reduce((s, r) => s + r.periodDepreciation, 0)),
    totalAccumulatedDepreciation: round2(
      rows.reduce((s, r) => s + r.accumulatedDepreciation, 0),
    ),
    totalNetBookValue: round2(rows.reduce((s, r) => s + r.netBookValue, 0)),
    alreadyPostedInJournal: Boolean(existingAmortEntry),
    postedEntryNumber: existingAmortEntry?.entryNumber,
  };
}

export function buildAmortizationJournalLines(params: {
  schedule: FixedAssetScheduleResult;
  chartOfAccounts?: PGCAccount[];
}): JournalEntryLine[] {
  const { schedule, chartOfAccounts } = params;
  const amount = round2(schedule.totalPeriodDepreciation);
  if (amount <= 0) return [];
  const chart = chartOfAccounts || mergePgcChartOfAccounts([]);
  const nameOf = (code: string, fallback: string) =>
    chart.find((a) => a.code === code)?.name || fallback;

  return [
    {
      accountCode: "65",
      accountName: nameOf("65", "Amortizações do Exercício"),
      debit: amount,
      credit: 0,
      description: `Reintegração/Amortização do Imobilizado — ${schedule.period}`,
    },
    {
      accountCode: "18",
      accountName: nameOf("18", "Amortizações Acumuladas"),
      debit: 0,
      credit: amount,
      description: `Amortização acumulada (${schedule.rows.length} bens) — ${schedule.period}`,
    },
  ];
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. AUDITORIA CONTABILÍSTICA & MAPAS FISCAIS AGT
// ─────────────────────────────────────────────────────────────────────────────

export type AuditSeverity = "conforme" | "aviso" | "critico";

export interface AccountingAuditCheck {
  id: string;
  title: string;
  category: "Partida Dobrada" | "Tesouraria" | "Fiscalidade AGT" | "Imobilizado" | "Períodos";
  severity: AuditSeverity;
  summary: string;
  actionHint?: string;
  targetTab?: string;
  count?: number;
  differenceAmount?: number;
}

export interface AccountingAuditReport {
  period: string;
  score: number;
  conformeCount: number;
  warningCount: number;
  criticalCount: number;
  checks: AccountingAuditCheck[];
  treasuryBalance: number;
  ledgerCashBankBalance: number;
  treasuryDifference: number;
}

export interface WithholdingTaxMapRow {
  id: string;
  date: string;
  documentNumber: string;
  supplierName: string;
  supplierNif: string;
  taxType: "Retenção 6.5% (Prestadores)" | "IPU 15% (Rendas)" | "Retenção na Fonte";
  baseAmount: number;
  ratePct: number;
  withheldAmount: number;
  missingNif: boolean;
}

export interface SupplierVatMapRow {
  id: string;
  issueDate: string;
  invoiceNumber: string;
  supplierName: string;
  supplierNif: string;
  expenseNature: string;
  baseAmount: number;
  vatRate: number;
  vatDeductibleAmount: number;
  retentionAmount: number;
  totalAmount: number;
  status: string;
}

export function runAccountingComplianceAudit(params: {
  invoices: Invoice[];
  supplierInvoices: SupplierInvoice[];
  transactions: Transaction[];
  payrolls: Payroll[];
  financialAccounts: FinancialAccount[];
  inventoryItems: InventoryItem[];
  journalEntries: JournalEntry[];
  pgcAccounts: PGCAccount[];
  accountingPeriods: AccountingPeriodLock[];
  fiscalYearClosings?: FiscalYearClosing[];
  companyInfo?: CompanyInfo | null;
  period?: string;
}): AccountingAuditReport {
  const {
    invoices = [],
    supplierInvoices = [],
    transactions = [],
    payrolls = [],
    financialAccounts = [],
    inventoryItems = [],
    journalEntries = [],
    pgcAccounts = [],
    accountingPeriods = [],
    companyInfo,
    period = new Date().toISOString().slice(0, 7),
  } = params;

  const tbPeriod = /^\d{4}-\d{2}$/.test(period) ? period : "todos";
  const tb = computeTrialBalance(
    invoices,
    transactions,
    payrolls,
    companyInfo,
    tbPeriod,
    supplierInvoices,
    journalEntries,
    pgcAccounts,
  );
  const bs = computeBalanceSheet({ trialBalanceRows: tb.rows });

  const checks: AccountingAuditCheck[] = [];

  // Check 1: Balancete e Balanço em Partida Dobrada
  const tbDiff = round2(
    Math.abs(tb.totals.saldoAcumuladoDevedor - tb.totals.saldoAcumuladoCredor),
  );
  const isDoubleEntryOk = tbDiff < 0.05 && bs.isBalanced;
  checks.push({
    id: "double_entry",
    title: "Equilíbrio de Partida Dobrada (Balancete & Balanço)",
    category: "Partida Dobrada",
    severity: isDoubleEntryOk ? "conforme" : "critico",
    summary: isDoubleEntryOk
      ? "Débitos iguais aos Créditos no Balancete e Activo igual ao Capital Próprio + Passivo no Balanço."
      : `Detetada divergência contabilística de Kz ${Math.max(tbDiff, bs.difference).toLocaleString("pt-AO")}.`,
    actionHint: isDoubleEntryOk
      ? undefined
      : "Reveja os lançamentos manuais e o fecho do exercício no Livro Diário.",
    targetTab: "balanco",
    differenceAmount: Math.max(tbDiff, bs.difference),
  });

  // Check 2: Conciliação Tesouraria (Contas Operacionais) vs Razão Contas 43 + 45
  const activeAccounts = (financialAccounts || []).filter(
    (a) => a && String(a.status || "").toLowerCase() !== "inactive",
  );
  const treasuryBalance = round2(
    activeAccounts.reduce((s, a) => s + (Number(a.currentBalance) || 0), 0),
  );
  const row43 = tb.rows.find((r) => r.code === "43");
  const row45 = tb.rows.find((r) => r.code === "45");
  const ledger43 = row43
    ? round2(row43.saldoAcumuladoDevedor - row43.saldoAcumuladoCredor)
    : 0;
  const ledger45 = row45
    ? round2(row45.saldoAcumuladoDevedor - row45.saldoAcumuladoCredor)
    : 0;
  const ledgerCashBankBalance = round2(ledger43 + ledger45);
  const treasuryDifference = round2(treasuryBalance - ledgerCashBankBalance);

  if (activeAccounts.length > 0) {
    const isTreasurySynced = Math.abs(treasuryDifference) < 1;
    checks.push({
      id: "treasury_vs_ledger",
      title: "Conciliação Bancos/Caixa vs Contas 43 e 45",
      category: "Tesouraria",
      severity: isTreasurySynced ? "conforme" : "aviso",
      summary: isTreasurySynced
        ? `Saldos das Contas Operacionais (Kz ${treasuryBalance.toLocaleString("pt-AO")}) conciliados com o Razão 43/45.`
        : `Diferença de Kz ${Math.abs(treasuryDifference).toLocaleString("pt-AO")} entre Contas Operacionais (Kz ${treasuryBalance.toLocaleString("pt-AO")}) e Razão 43/45 (Kz ${ledgerCashBankBalance.toLocaleString("pt-AO")}).`,
      actionHint: isTreasurySynced
        ? undefined
        : "Pode dever-se a saldos iniciais de contas sem lançamento de abertura (D 43 / C 51 ou 59) ou filtros de período.",
      targetTab: "diario",
      differenceAmount: Math.abs(treasuryDifference),
    });
  }

  // Check 3: Faturas Emitidas sem Assinatura AGT / Hash e Pró-formas antigas
  const periodValidInvoices = (invoices || []).filter(
    (inv) =>
      inv &&
      !isFiscalCancelledOrDraft(inv.status) &&
      !isProformaDocument(inv) &&
      matchesFiscalPeriod(inv.date, period),
  );
  const missingHashInvoices = periodValidInvoices.filter(
    (inv) => !inv.hash && !inv.hashControl,
  );
  checks.push({
    id: "agt_signatures",
    title: "Assinatura Digital AGT nos Documentos Emitidos",
    category: "Fiscalidade AGT",
    severity: missingHashInvoices.length === 0 ? "conforme" : "aviso",
    summary:
      missingHashInvoices.length === 0
        ? `${periodValidInvoices.length} documento(s) fiscal(is) no período com assinatura AGT válida.`
        : `${missingHashInvoices.length} documento(s) emitidos no período sem hash RSA AGT.`,
    actionHint:
      missingHashInvoices.length > 0
        ? "Verifique o servidor de assinatura AGT e evite submeter SAF-T com faturas sem assinatura."
        : undefined,
    count: missingHashInvoices.length,
  });

  // Check 4: Retenções na Fonte (6.5%) sem NIF do Fornecedor
  const retMissingNif = (supplierInvoices || []).filter(
    (si) =>
      si &&
      si.status !== "anulado" &&
      si.hasRetention &&
      matchesFiscalPeriod(si.issueDate, period) &&
      (!si.supplierNif || si.supplierNif.trim().length < 5),
  );
  checks.push({
    id: "retention_nif",
    title: "NIF nos Fornecedores com Retenção na Fonte (6.5%)",
    category: "Fiscalidade AGT",
    severity: retMissingNif.length === 0 ? "conforme" : "critico",
    summary:
      retMissingNif.length === 0
        ? "Todas as faturas com retenção na fonte têm NIF de fornecedor preenchido."
        : `${retMissingNif.length} fatura(s) de fornecedor com retenção de 6.5% sem NIF registado.`,
    actionHint:
      retMissingNif.length > 0
        ? "O Portal da AGT exige o NIF do prestador para entregar o Mapa de Retenções na Fonte."
        : undefined,
    targetTab: "fornecedores",
    count: retMissingNif.length,
  });

  // Check 5: Rendas detetadas vs IPU
  const rentDetected = detectPeriodRentExpenses(transactions || [], period);
  if (rentDetected > 0) {
    const hasIpuJournal = (journalEntries || []).some(
      (je) =>
        je &&
        je.status !== "anulado" &&
        matchesFiscalPeriod(je.date, period) &&
        (String(je.description || "").toLowerCase().includes("ipu") ||
          String(je.description || "").toLowerCase().includes("predial")),
    );
    checks.push({
      id: "ipu_rent_check",
      title: "Despesas de Rendas vs Retenção de IPU (15%)",
      category: "Fiscalidade AGT",
      severity: hasIpuJournal ? "conforme" : "aviso",
      summary: hasIpuJournal
        ? `Rendas no período (Kz ${rentDetected.toLocaleString("pt-AO")}) acompanhadas de registo de IPU.`
        : `Detetadas rendas de Kz ${rentDetected.toLocaleString("pt-AO")} no período; confirme a retenção/entrega de 15% de IPU.`,
      actionHint: hasIpuJournal
        ? undefined
        : "Consulte o separador 'Outros Impostos' para validar e contabilizar o IPU.",
      targetTab: "outros",
    });
  }

  // Check 6: Amortizações do Imobilizado
  const amortPeriod = /^\d{4}-\d{2}$/.test(period)
    ? period
    : new Date().toISOString().slice(0, 7);
  const amortSchedule = computeFixedAssetSchedule({
    inventoryItems,
    journalEntries,
    period: amortPeriod,
  });
  if (amortSchedule.rows.length > 0 && amortSchedule.totalPeriodDepreciation > 0) {
    checks.push({
      id: "fixed_assets_amort",
      title: `Amortizações do Imobilizado (${amortPeriod})`,
      category: "Imobilizado",
      severity: amortSchedule.alreadyPostedInJournal ? "conforme" : "aviso",
      summary: amortSchedule.alreadyPostedInJournal
        ? `Amortização do período ${amortPeriod} já contabilizada (${amortSchedule.postedEntryNumber || "Diário"}).`
        : `Existem ${amortSchedule.rows.length} bens depreciáveis com Kz ${amortSchedule.totalPeriodDepreciation.toLocaleString("pt-AO")} de amortização por lançar em ${amortPeriod}.`,
      actionHint: amortSchedule.alreadyPostedInJournal
        ? undefined
        : "Aceda a 'Imobilizado & Auditoria' para gerar automaticamente o lançamento D 65 / C 18.",
      targetTab: "imobilizado",
    });
  }

  // Check 7: Períodos anteriores em aberto
  const currentMonth = new Date().toISOString().slice(0, 7);
  const activeMonths = new Set<string>();
  for (const inv of invoices || []) {
    const d = extractDateYmd(inv?.date);
    if (d && d.length >= 7 && d.slice(0, 7) < currentMonth) activeMonths.add(d.slice(0, 7));
  }
  for (const si of supplierInvoices || []) {
    const d = extractDateYmd(si?.issueDate);
    if (d && d.length >= 7 && d.slice(0, 7) < currentMonth) activeMonths.add(d.slice(0, 7));
  }
  const closedSet = new Set(
    (accountingPeriods || [])
      .filter((p) => p?.status === "closed")
      .map((p) => p.period),
  );
  const openPastMonths = Array.from(activeMonths).filter((m) => !closedSet.has(m));
  checks.push({
    id: "open_past_periods",
    title: "Bloqueio de Períodos Contabilísticos Anteriores",
    category: "Períodos",
    severity: openPastMonths.length === 0 ? "conforme" : "aviso",
    summary:
      openPastMonths.length === 0
        ? "Todos os meses anteriores com movimento fiscal estão devidamente fechados."
        : `${openPastMonths.length} mês(es) anterior(es) com documentos continuam em aberto (${openPastMonths.sort().slice(-3).join(", ")}).`,
    actionHint:
      openPastMonths.length > 0
        ? "Feche os meses concluídos em 'Fecho de Períodos' após conferência fiscal."
        : undefined,
    targetTab: "fecho",
    count: openPastMonths.length,
  });

  const conformeCount = checks.filter((c) => c.severity === "conforme").length;
  const warningCount = checks.filter((c) => c.severity === "aviso").length;
  const criticalCount = checks.filter((c) => c.severity === "critico").length;

  const totalWeight = checks.length || 1;
  const earnedPoints = checks.reduce((sum, c) => {
    if (c.severity === "conforme") return sum + 1;
    if (c.severity === "aviso") return sum + 0.5;
    return sum;
  }, 0);
  const score = Math.round((earnedPoints / totalWeight) * 100);

  return {
    period,
    score,
    conformeCount,
    warningCount,
    criticalCount,
    checks,
    treasuryBalance,
    ledgerCashBankBalance,
    treasuryDifference,
  };
}

export function buildFiscalMaps(params: {
  supplierInvoices: SupplierInvoice[];
  transactions: Transaction[];
  period?: string;
}): {
  withholdingMap: WithholdingTaxMapRow[];
  supplierVatMap: SupplierVatMapRow[];
  totalWithheld: number;
  totalSupplierBase: number;
  totalSupplierVatDeductible: number;
} {
  const { supplierInvoices = [], transactions = [], period = "todos" } = params;

  const withholdingMap: WithholdingTaxMapRow[] = [];
  const supplierVatMap: SupplierVatMapRow[] = [];

  for (const si of supplierInvoices || []) {
    if (!si || si.status === "anulado") continue;
    if (!matchesFiscalPeriod(si.issueDate, period)) continue;

    supplierVatMap.push({
      id: si.id,
      issueDate: extractDateYmd(si.issueDate) || si.issueDate,
      invoiceNumber: si.invoiceNumber,
      supplierName: si.supplierName,
      supplierNif: si.supplierNif || "",
      expenseNature: si.expenseNature || "servico",
      baseAmount: round2(Number(si.baseAmount) || 0),
      vatRate: Number(si.vatRate) || 0,
      vatDeductibleAmount: round2(
        si.isVatDeductible !== false ? Number(si.vatDeductibleAmount) || 0 : 0,
      ),
      retentionAmount: round2(si.hasRetention ? Number(si.retentionAmount) || 0 : 0),
      totalAmount: round2(Number(si.totalAmount) || 0),
      status: si.status,
    });

    if (si.hasRetention && (Number(si.retentionAmount) || 0) > 0) {
      const nif = String(si.supplierNif || "").trim();
      withholdingMap.push({
        id: `wh_si_${si.id}`,
        date: extractDateYmd(si.issueDate) || si.issueDate,
        documentNumber: si.invoiceNumber,
        supplierName: si.supplierName,
        supplierNif: nif,
        taxType: "Retenção 6.5% (Prestadores)",
        baseAmount: round2(Number(si.baseAmount) || 0),
        ratePct: Number(si.retentionRate) || 6.5,
        withheldAmount: round2(Number(si.retentionAmount) || 0),
        missingNif: nif.length < 5,
      });
    }
  }

  for (const t of filterValidTransactions(transactions)) {
    const tType = String(t.type || "").toLowerCase();
    if (tType !== "expense" && tType !== "despesa") continue;
    if (!matchesFiscalPeriod(t.date, period)) continue;

    const retAmt = Number(t.retentionAmount) || 0;
    if (!t.isRetentionApplied && retAmt <= 0) continue;

    // Avoid duplicating supplier invoice settlement retentions already tracked above
    if (t.supplierInvoiceId) continue;

    const absAmt = Math.abs(Number(t.amount) || 0);
    const txRetRate = Number((t as any).retentionRate) || 0;
    const ratePct = txRetRate || 6.5;
    const withheld = retAmt > 0 ? round2(retAmt) : round2(absAmt * (ratePct / 100));
    if (withheld <= 0) continue;

    const catLower = String(t.category || "").toLowerCase();
    const isRent = catLower.includes("renda") || catLower.includes("alug");

    withholdingMap.push({
      id: `wh_tx_${t.id}`,
      date: extractDateYmd(t.date) || "",
      documentNumber: t.documentNumber || t.id,
      supplierName: t.description || t.category || "Prestador de Serviços",
      supplierNif: String((t as any).supplierNif || "").trim(),
      taxType: isRent ? "IPU 15% (Rendas)" : "Retenção 6.5% (Prestadores)",
      baseAmount: round2(absAmt),
      ratePct: isRent && !txRetRate ? 15 : ratePct,
      withheldAmount: withheld,
      missingNif: String((t as any).supplierNif || "").trim().length < 5,
    });
  }

  withholdingMap.sort((a, b) => b.date.localeCompare(a.date));
  supplierVatMap.sort((a, b) => b.issueDate.localeCompare(a.issueDate));

  return {
    withholdingMap,
    supplierVatMap,
    totalWithheld: round2(withholdingMap.reduce((s, r) => s + r.withheldAmount, 0)),
    totalSupplierBase: round2(supplierVatMap.reduce((s, r) => s + r.baseAmount, 0)),
    totalSupplierVatDeductible: round2(
      supplierVatMap.reduce((s, r) => s + r.vatDeductibleAmount, 0),
    ),
  };
}
