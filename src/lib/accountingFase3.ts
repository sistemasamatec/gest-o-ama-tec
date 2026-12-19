import type {
  CompanyInfo,
  FiscalYearClosing,
  Invoice,
  JournalEntry,
  JournalEntryLine,
  Payroll,
  PGCAccount,
  PGCAccountNature,
  SupplierInvoice,
  Transaction,
} from "../types";
import {
  computeTrialBalance,
  extractDateYmd,
  isCreditNoteDocument,
  isFiscalCancelledOrDraft,
  isProformaDocument,
  isSupplierInvoiceSettlementTx,
  matchesFiscalPeriod,
  transactionMatchesInvoice,
  type TrialBalanceAccountRow,
} from "./accountingFase1";
import { filterValidTransactions } from "./financialAccounts";
import { getTaxRegime, VAT_RATE_BY_REGIME } from "./taxRegime";

/** O regime de IVA não determina o Imposto Industrial. Sem taxa explícita
 * validada pelo contabilista, o apuramento fica pendente e o fecho é bloqueado.
 */
export function resolveIndustrialTaxRate(companyInfo?: CompanyInfo | null): number | null {
  const configured = companyInfo?.industrialTaxRate;
  if (typeof configured !== "number" || !Number.isFinite(configured) || configured < 0 || configured > 100) return null;
  return Math.round(configured * 100) / 100;
}

export interface BalanceSheetLine {
  code: string;
  name: string;
  amount: number;
  isDeduction?: boolean;
}

export interface BalanceSheetReport {
  activoNaoCorrente: BalanceSheetLine[];
  totalActivoNaoCorrente: number;
  activoCorrente: BalanceSheetLine[];
  totalActivoCorrente: number;
  totalActivo: number;
  capitalProprio: BalanceSheetLine[];
  totalCapitalProprio: number;
  passivoNaoCorrente: BalanceSheetLine[];
  totalPassivoNaoCorrente: number;
  passivoCorrente: BalanceSheetLine[];
  totalPassivoCorrente: number;
  totalPassivo: number;
  totalCapitalProprioEPassivo: number;
  difference: number;
  isBalanced: boolean;
}

export interface GeneralLedgerRow {
  entryId: string;
  entryNumber: string;
  date: string;
  period: string;
  description: string;
  documentRef?: string;
  sourceType: JournalEntry["sourceType"];
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface GeneralLedgerResult {
  account: PGCAccount;
  period: string;
  openingBalance: number;
  rows: GeneralLedgerRow[];
  periodDebit: number;
  periodCredit: number;
  closingBalance: number;
}

export interface YearEndClosingPreview {
  year: string;
  totalRevenue: number;
  totalExpenses: number;
  grossResult: number;
  regime: string;
  industrialTaxRate: number | null;
  industrialTaxAmount: number;
  taxCalculationRequiresReview: boolean;
  netResult: number;
  closingLines: JournalEntryLine[];
  alreadyClosed?: FiscalYearClosing | null;
}

export const PGC_CLASSES: Array<{ number: number; title: string }> = [
  { number: 1, title: "Classe 1 — Meios Fixos e Investimentos" },
  { number: 2, title: "Classe 2 — Existências" },
  { number: 3, title: "Classe 3 — Terceiros" },
  { number: 4, title: "Classe 4 — Meios Financeiros Líquidos" },
  { number: 5, title: "Classe 5 — Capital e Reservas" },
  { number: 6, title: "Classe 6 — Custos e Perdas por Natureza" },
  { number: 7, title: "Classe 7 — Proveitos e Ganhos por Natureza" },
  { number: 8, title: "Classe 8 — Resultados" },
];

export const DEFAULT_PGC_ACCOUNTS: PGCAccount[] = [
  // Classe 1 — Meios Fixos e Investimentos
  { id: "pgc_11", code: "11", name: "Imobilizações Corpóreas", classNumber: 1, nature: "activo", balanceType: "devedor", isSystem: true, active: true, description: "Equipamentos, máquinas, viaturas, mobiliário e instalações técnicas." },
  { id: "pgc_12", code: "12", name: "Imobilizações Incorpóreas", classNumber: 1, nature: "activo", balanceType: "devedor", isSystem: true, active: true, description: "Software, licenças e propriedade industrial." },
  { id: "pgc_18", code: "18", name: "Amortizações Acumuladas", classNumber: 1, nature: "activo", balanceType: "credor", isSystem: true, active: true, description: "Conta retificativa de depreciações acumuladas do imobilizado." },

  // Classe 2 — Existências
  { id: "pgc_21", code: "21", name: "Mercadorias", classNumber: 2, nature: "activo", balanceType: "devedor", isSystem: true, active: true, description: "Inventário e peças adquiridas para revenda ou assistência técnica." },
  { id: "pgc_22", code: "22", name: "Matérias-Primas, Subsidiárias e de Consumo", classNumber: 2, nature: "activo", balanceType: "devedor", isSystem: true, active: true, description: "Materiais consumíveis e acessórios de oficina/manutenção." },

  // Classe 3 — Terceiros
  { id: "pgc_31", code: "31", name: "Clientes (Contas a Receber)", classNumber: 3, nature: "activo", balanceType: "devedor", isSystem: true, active: true, description: "Créditos comerciais sobre clientes resultantes de faturas emitidas." },
  { id: "pgc_32", code: "32", name: "Fornecedores (Contas a Pagar)", classNumber: 3, nature: "passivo", balanceType: "credor", isSystem: true, active: true, description: "Obrigações perante fornecedores de bens e serviços." },
  { id: "pgc_35", code: "35", name: "Estado e Outros Entes Públicos", classNumber: 3, nature: "passivo", balanceType: "credor", isSystem: true, active: true, description: "Conta agregadora das posições fiscais e parafiscais perante a AGT/INSS." },
  { id: "pgc_35_1", code: "35.1", name: "Estado (IVA a Pagar)", classNumber: 3, nature: "passivo", balanceType: "credor", parentCode: "35", isSystem: true, active: true, description: "IVA liquidado nas vendas e prestações de serviços." },
  { id: "pgc_35_2", code: "35.2", name: "Estado (IVA a Recuperar)", classNumber: 3, nature: "activo", balanceType: "devedor", parentCode: "35", isSystem: true, active: true, description: "IVA suportado dedutível em faturas de fornecedores." },
  { id: "pgc_35_3", code: "35.3", name: "Estado (Retenções Sofridas)", classNumber: 3, nature: "activo", balanceType: "devedor", parentCode: "35", isSystem: true, active: true, description: "Retenções de Imposto Industrial (6,5%) retidas na fonte por clientes." },
  { id: "pgc_35_4", code: "35.4", name: "Estado (Retenções de Terceiros a Entregar)", classNumber: 3, nature: "passivo", balanceType: "credor", parentCode: "35", isSystem: true, active: true, description: "Retenções na fonte (IRT e 6,5% prestadores) a entregar ao Estado." },
  { id: "pgc_35_5", code: "35.5", name: "Estado (Imposto Industrial a Pagar)", classNumber: 3, nature: "passivo", balanceType: "credor", parentCode: "35", isSystem: true, active: true, description: "Apuramento de Imposto Industrial (Provisório / Liquidação Anual)." },
  { id: "pgc_35_6", code: "35.6", name: "Estado (INSS a Pagar)", classNumber: 3, nature: "passivo", balanceType: "credor", parentCode: "35", isSystem: true, active: true, description: "Contribuições para a Segurança Social (3% trabalhador + 8% entidade)." },
  { id: "pgc_35_7", code: "35.7", name: "Estado (Imposto de Selo a Pagar)", classNumber: 3, nature: "passivo", balanceType: "credor", parentCode: "35", isSystem: true, active: true, description: "Imposto de Selo apurado sobre recebimentos e documentos." },
  { id: "pgc_37", code: "37", name: "Outros Valores a Receber e a Pagar", classNumber: 3, nature: "passivo", balanceType: "credor", isSystem: true, active: true, description: "Acréscimos, diferimentos e outros devedores/credores diversos." },

  // Classe 4 — Meios Financeiros Líquidos
  { id: "pgc_43", code: "43", name: "Depósitos em Bancos", classNumber: 4, nature: "activo", balanceType: "devedor", isSystem: true, active: true, description: "Saldos disponíveis em contas bancárias à ordem." },
  { id: "pgc_45", code: "45", name: "Caixa", classNumber: 4, nature: "activo", balanceType: "devedor", isSystem: true, active: true, description: "Numerário em caixa central e caixas de atendimento." },

  // Classe 5 — Capital e Reservas
  { id: "pgc_51", code: "51", name: "Capital Social", classNumber: 5, nature: "capital_proprio", balanceType: "credor", isSystem: true, active: true, description: "Capital subscrito e realizado pelos sócios." },
  { id: "pgc_55", code: "55", name: "Reservas", classNumber: 5, nature: "capital_proprio", balanceType: "credor", isSystem: true, active: true, description: "Reservas legais, estatutárias e livres." },
  { id: "pgc_59", code: "59", name: "Resultados Transitados", classNumber: 5, nature: "capital_proprio", balanceType: "credor", isSystem: true, active: true, description: "Resultados acumulados de exercícios anteriores." },

  // Classe 6 — Custos e Perdas por Natureza
  { id: "pgc_61", code: "61", name: "Custo das Mercadorias Vendidas", classNumber: 6, nature: "gasto", balanceType: "devedor", isSystem: true, active: true, description: "Custo das existências vendidas ou consumidas em serviço." },
  { id: "pgc_62", code: "62", name: "Fornecimentos e Serv. Terceiros", classNumber: 6, nature: "gasto", balanceType: "devedor", isSystem: true, active: true, description: "Água, energia, telecomunicações, rendas, subcontratos e manutenção." },
  { id: "pgc_63", code: "63", name: "Impostos e Taxas Operacionais", classNumber: 6, nature: "gasto", balanceType: "devedor", isSystem: true, active: true, description: "Imposto de Selo, taxas municipais e outros impostos indiretos." },
  { id: "pgc_64", code: "64", name: "Gastos com o Pessoal", classNumber: 6, nature: "gasto", balanceType: "devedor", isSystem: true, active: true, description: "Remunerações, subsídios e encargos patronais sobre remunerações." },
  { id: "pgc_65", code: "65", name: "Amortizações do Exercício", classNumber: 6, nature: "gasto", balanceType: "devedor", isSystem: true, active: true, description: "Depreciações e amortizações de meios fixos no exercício." },
  { id: "pgc_68", code: "68", name: "Outros Custos e Perdas Operacionais", classNumber: 6, nature: "gasto", balanceType: "devedor", isSystem: true, active: true, description: "Multas, donativos, quebras e custos diversos." },
  { id: "pgc_69", code: "69", name: "Custos e Perdas Financeiras", classNumber: 6, nature: "gasto", balanceType: "devedor", isSystem: true, active: true, description: "Comissões bancárias, juros suportados e diferenças de câmbio." },

  // Classe 7 — Proveitos e Ganhos por Natureza
  { id: "pgc_71", code: "71", name: "Vendas de Mercadorias", classNumber: 7, nature: "rendimento", balanceType: "credor", isSystem: true, active: true, description: "Vendas de equipamentos, peças e acessórios." },
  { id: "pgc_72", code: "72", name: "Prestações de Serviços (Receitas)", classNumber: 7, nature: "rendimento", balanceType: "credor", isSystem: true, active: true, description: "Receitas de manutenção técnica, reparações e contratos." },
  { id: "pgc_78", code: "78", name: "Outros Proveitos Operacionais", classNumber: 7, nature: "rendimento", balanceType: "credor", isSystem: true, active: true, description: "Subsídios, ganhos acessórios e recuperações diversas." },
  { id: "pgc_79", code: "79", name: "Proveitos e Ganhos Financeiros", classNumber: 7, nature: "rendimento", balanceType: "credor", isSystem: true, active: true, description: "Juros obtidos e ganhos cambiais favoráveis." },

  // Classe 8 — Resultados
  { id: "pgc_81", code: "81", name: "Resultados Transitórios / Antes de Impostos", classNumber: 8, nature: "resultado", balanceType: "credor", isSystem: true, active: true, description: "Conta de apuramento de resultados e imposto industrial do exercício." },
  { id: "pgc_88", code: "88", name: "Resultado Líquido do Exercício", classNumber: 8, nature: "resultado", balanceType: "credor", isSystem: true, active: true, description: "Resultado líquido final do exercício após Imposto Industrial." },
];

export function comparePgcCodes(a: string, b: string): number {
  const partsA = String(a || "").split(".").map((p) => parseInt(p, 10));
  const partsB = String(b || "").split(".").map((p) => parseInt(p, 10));
  const maxLen = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < maxLen; i++) {
    const va = Number.isFinite(partsA[i]) ? partsA[i] : -1;
    const vb = Number.isFinite(partsB[i]) ? partsB[i] : -1;
    if (va !== vb) return va - vb;
  }
  return String(a).localeCompare(String(b));
}

export function inferAccountClassAndNature(code: string): {
  classNumber: number;
  nature: PGCAccountNature;
  balanceType: "devedor" | "credor";
  parentCode?: string;
} {
  const clean = String(code || "").trim();
  const classNumber = Math.min(8, Math.max(1, parseInt(clean.charAt(0), 10) || 1));
  const parentCode = clean.includes(".") ? clean.split(".")[0] : undefined;

  if (clean.startsWith("18")) {
    return { classNumber: 1, nature: "activo", balanceType: "credor", parentCode };
  }
  if (clean === "31" || clean.startsWith("31.")) {
    return { classNumber: 3, nature: "activo", balanceType: "devedor", parentCode };
  }
  if (clean === "35.2" || clean === "35.3") {
    return { classNumber: 3, nature: "activo", balanceType: "devedor", parentCode };
  }
  switch (classNumber) {
    case 1:
    case 2:
    case 4:
      return { classNumber, nature: "activo", balanceType: "devedor", parentCode };
    case 3:
      return { classNumber: 3, nature: "passivo", balanceType: "credor", parentCode };
    case 5:
      return { classNumber: 5, nature: "capital_proprio", balanceType: "credor", parentCode };
    case 6:
      return { classNumber: 6, nature: "gasto", balanceType: "devedor", parentCode };
    case 7:
      return { classNumber: 7, nature: "rendimento", balanceType: "credor", parentCode };
    case 8:
    default:
      return { classNumber: 8, nature: "resultado", balanceType: "credor", parentCode };
  }
}

export function mergePgcChartOfAccounts(customAccounts: PGCAccount[] = []): PGCAccount[] {
  const byCode = new Map<string, PGCAccount>();
  for (const def of DEFAULT_PGC_ACCOUNTS) {
    byCode.set(def.code, { ...def });
  }
  for (const acc of customAccounts || []) {
    if (!acc || !acc.code) continue;
    const code = String(acc.code).trim();
    const existing = byCode.get(code);
    const inferred = inferAccountClassAndNature(code);
    byCode.set(code, {
      id: acc.id || existing?.id || `pgc_${code.replace(/\./g, "_")}`,
      companyId: acc.companyId || existing?.companyId,
      code,
      name: String(acc.name || existing?.name || `Conta ${code}`).trim(),
      classNumber: Number(acc.classNumber) || existing?.classNumber || inferred.classNumber,
      nature: acc.nature || existing?.nature || inferred.nature,
      balanceType: acc.balanceType || existing?.balanceType || inferred.balanceType,
      parentCode: acc.parentCode ?? existing?.parentCode ?? inferred.parentCode,
      isSystem: existing ? true : Boolean(acc.isSystem),
      active: acc.active !== undefined ? Boolean(acc.active) : true,
      description: acc.description ?? existing?.description,
      createdBy: acc.createdBy,
      createdAt: acc.createdAt,
      updatedAt: acc.updatedAt,
      isTestData: acc.isTestData,
    });
  }
  return Array.from(byCode.values()).sort((a, b) => comparePgcCodes(a.code, b.code));
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export interface JournalValidationResult {
  valid: boolean;
  error?: string;
  totalDebit: number;
  totalCredit: number;
  normalizedLines: JournalEntryLine[];
}

export function validateJournalEntryLines(
  lines: JournalEntryLine[],
  chartOfAccounts?: PGCAccount[],
): JournalValidationResult {
  if (!Array.isArray(lines) || lines.length < 2) {
    return {
      valid: false,
      error: "O lançamento contabilístico deve conter pelo menos 2 linhas (Débito e Crédito).",
      totalDebit: 0,
      totalCredit: 0,
      normalizedLines: [],
    };
  }

  const accountMap = new Map<string, PGCAccount>();
  if (chartOfAccounts) {
    for (const acc of chartOfAccounts) {
      accountMap.set(acc.code, acc);
    }
  }

  const normalizedLines: JournalEntryLine[] = [];
  let totalDebit = 0;
  let totalCredit = 0;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const code = String(raw?.accountCode || "").trim();
    if (!code) {
      return {
        valid: false,
        error: `Linha ${i + 1}: selecione uma conta PGC válida.`,
        totalDebit: 0,
        totalCredit: 0,
        normalizedLines: [],
      };
    }

    if (chartOfAccounts) {
      const matched = accountMap.get(code);
      if (!matched) {
        return {
          valid: false,
          error: `Conta "${code}" não existe no Plano Geral de Contas.`,
          totalDebit: 0,
          totalCredit: 0,
          normalizedLines: [],
        };
      }
      if (matched.active === false) {
        return {
          valid: false,
          error: `Conta "${code} - ${matched.name}" está desativada e não aceita novos lançamentos.`,
          totalDebit: 0,
          totalCredit: 0,
          normalizedLines: [],
        };
      }
    }

    const debit = round2(Math.max(0, Number(raw.debit) || 0));
    const credit = round2(Math.max(0, Number(raw.credit) || 0));

    if (debit > 0 && credit > 0) {
      return {
        valid: false,
        error: `Linha ${i + 1} (${code}): uma mesma linha não pode ter Débito e Crédito simultâneos.`,
        totalDebit: 0,
        totalCredit: 0,
        normalizedLines: [],
      };
    }

    if (debit === 0 && credit === 0) {
      return {
        valid: false,
        error: `Linha ${i + 1} (${code}): informe um valor de Débito ou Crédito superior a zero.`,
        totalDebit: 0,
        totalCredit: 0,
        normalizedLines: [],
      };
    }

    const resolvedName =
      String(raw.accountName || "").trim() ||
      accountMap.get(code)?.name ||
      `Conta ${code}`;

    normalizedLines.push({
      accountCode: code,
      accountName: resolvedName,
      debit,
      credit,
      ...(raw.description ? { description: String(raw.description).trim() } : {}),
    });

    totalDebit = round2(totalDebit + debit);
    totalCredit = round2(totalCredit + credit);
  }

  if (totalDebit <= 0) {
    return {
      valid: false,
      error: "O valor total do lançamento tem de ser superior a zero.",
      totalDebit,
      totalCredit,
      normalizedLines,
    };
  }

  if (Math.abs(totalDebit - totalCredit) >= 0.01) {
    return {
      valid: false,
      error: `Partida dobrada desequilibrada: Débitos (Kz ${totalDebit.toLocaleString()}) ≠ Créditos (Kz ${totalCredit.toLocaleString()}).`,
      totalDebit,
      totalCredit,
      normalizedLines,
    };
  }

  return {
    valid: true,
    totalDebit,
    totalCredit,
    normalizedLines,
  };
}

export function buildAutomaticJournalEntries(params: {
  invoices: Invoice[];
  supplierInvoices: SupplierInvoice[];
  transactions: Transaction[];
  payrolls: Payroll[];
  companyInfo?: CompanyInfo | null;
  chartOfAccounts?: PGCAccount[];
}): JournalEntry[] {
  const {
    invoices = [],
    supplierInvoices = [],
    transactions = [],
    payrolls = [],
    companyInfo,
    chartOfAccounts,
  } = params;

  const chart = chartOfAccounts || mergePgcChartOfAccounts([]);
  const nameOf = (code: string) =>
    chart.find((a) => a.code === code)?.name || `Conta ${code}`;

  const regime = getTaxRegime(companyInfo);
  const taxa = VAT_RATE_BY_REGIME[regime] / 100;

  const validInvoices = (invoices || []).filter(
    (inv) => inv && !isFiscalCancelledOrDraft(inv.status) && !isProformaDocument(inv),
  );
  const validTransactions = filterValidTransactions(transactions);

  const entries: JournalEntry[] = [];
  let seq = 1;

  const pushEntry = (
    raw: Omit<JournalEntry, "entryNumber" | "totalDebit" | "totalCredit" | "isAutomatic" | "status">,
  ) => {
    const cleanLines = raw.lines.filter((l) => round2(l.debit) > 0 || round2(l.credit) > 0);
    if (cleanLines.length < 2) return;
    const totalDebit = round2(cleanLines.reduce((s, l) => s + l.debit, 0));
    const totalCredit = round2(cleanLines.reduce((s, l) => s + l.credit, 0));
    if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) >= 0.05) return;

    entries.push({
      ...raw,
      entryNumber: `AUTO-${String(seq++).padStart(5, "0")}`,
      status: "posted",
      lines: cleanLines.map((l) => ({
        ...l,
        debit: round2(l.debit),
        credit: round2(l.credit),
      })),
      totalDebit,
      totalCredit,
      isAutomatic: true,
    });
  };

  // 1. Invoices & Credit Notes
  for (const inv of validInvoices) {
    const date = extractDateYmd(inv.date) || new Date().toISOString().slice(0, 10);
    const period = date.slice(0, 7);
    const amount = Number(inv.totalAmount ?? inv.netTotal ?? 0) || 0;
    const taxAmt = Number(inv.taxAmount) || 0;
    const retAmt = Number(inv.retentionAmount) || 0;
    const netAmt = amount - taxAmt;
    const receivableAmt = amount - retAmt;
    const isNC = isCreditNoteDocument(inv);
    const docRef = inv.invoiceNumber || inv.invoiceNo || inv.id;

    if (isNC) {
      pushEntry({
        id: `auto_inv_${inv.id}`,
        date,
        period,
        description: `Nota de Crédito ${docRef} — ${inv.clientName || "Cliente"}`,
        documentRef: docRef,
        sourceType: "invoice",
        sourceId: inv.id,
        lines: [
          { accountCode: "72", accountName: nameOf("72"), debit: netAmt, credit: 0 },
          { accountCode: "35.1", accountName: nameOf("35.1"), debit: taxAmt, credit: 0 },
          { accountCode: "31", accountName: nameOf("31"), debit: 0, credit: receivableAmt },
          { accountCode: "35.3", accountName: nameOf("35.3"), debit: 0, credit: retAmt },
        ],
      });
    } else {
      pushEntry({
        id: `auto_inv_${inv.id}`,
        date,
        period,
        description: `Emissão ${inv.invoiceType || "Fatura"} ${docRef} — ${inv.clientName || "Cliente"}`,
        documentRef: docRef,
        sourceType: "invoice",
        sourceId: inv.id,
        lines: [
          { accountCode: "31", accountName: nameOf("31"), debit: receivableAmt, credit: 0 },
          { accountCode: "35.3", accountName: nameOf("35.3"), debit: retAmt, credit: 0 },
          { accountCode: "72", accountName: nameOf("72"), debit: 0, credit: netAmt },
          { accountCode: "35.1", accountName: nameOf("35.1"), debit: 0, credit: taxAmt },
        ],
      });
    }

    if (String(inv.status || "").toLowerCase() === "pago") {
      const hasMatchingTx = validTransactions.some((t) => {
        const tType = String(t.type || "").toLowerCase();
        return (tType === "income" || tType === "receita") && transactionMatchesInvoice(t, inv);
      });
      if (!hasMatchingTx && receivableAmt > 0) {
        pushEntry({
          id: `auto_inv_paid_${inv.id}`,
          date,
          period,
          description: `Recebimento Fatura ${docRef} — ${inv.clientName || "Cliente"}`,
          documentRef: docRef,
          sourceType: "invoice",
          sourceId: inv.id,
          lines: [
            { accountCode: "43", accountName: nameOf("43"), debit: receivableAmt, credit: 0 },
            { accountCode: "31", accountName: nameOf("31"), debit: 0, credit: receivableAmt },
          ],
        });
      }
    }
  }

  // 2. Transactions
  for (const t of validTransactions) {
    // Transferências internas não são proveitos nem gastos.
    if (t.isInternalTransfer === true || Boolean(t.transferId) ||
        t.type === "transfer_in" || t.type === "transfer_out") continue;
    const date = extractDateYmd(t.date) || new Date().toISOString().slice(0, 10);
    const period = date.slice(0, 7);
    const amount = Number(t.amount) || 0;
    const tType = String(t.type || "").toLowerCase();
    const docRef = t.documentNumber || t.id;

    if (tType === "income" || tType === "receita") {
      // Pagamentos parciais ligados à fatura liquidam Clientes (31), não geram receita nova.
      const matchesInvoice = validInvoices.some((inv) => transactionMatchesInvoice(t, inv));
      const retAmount = t.isRetentionApplied ? Number(t.retentionAmount) || 0 : 0;
      const netForBank = amount - retAmount;

      const normalizedCategory = String(t.category || "").toLowerCase();
      const isCustomerAdvance = !matchesInvoice && (
        t.sourceType === "customer_advance" ||
        normalizedCategory.includes("adiantamento de cliente") ||
        normalizedCategory.includes("adiantamento cliente") ||
        normalizedCategory.includes("sinal de cliente")
      );

      if (matchesInvoice) {
        pushEntry({
          id: `auto_tx_${t.id}`,
          date,
          period,
          description: t.description || `Recebimento Cliente (${docRef})`,
          documentRef: docRef,
          sourceType: "transaction",
          sourceId: t.id,
          lines: [
            { accountCode: "43", accountName: nameOf("43"), debit: netForBank, credit: 0 },
            { accountCode: "35.3", accountName: nameOf("35.3"), debit: retAmount, credit: 0 },
            { accountCode: "31", accountName: nameOf("31"), debit: 0, credit: amount },
          ],
        });
      } else if (isCustomerAdvance) {
        // Adiantamento recebido antes da prestação/faturação permanece no passivo (37).
        // A aplicação posterior à fatura exige vínculo explícito e não é inferida por valor.
        pushEntry({
          id: `auto_tx_${t.id}`,
          date,
          period,
          description: t.description || `Adiantamento de Cliente (${docRef})`,
          documentRef: docRef,
          sourceType: "transaction",
          sourceId: t.id,
          lines: [
            { accountCode: "43", accountName: nameOf("43"), debit: netForBank, credit: 0 },
            { accountCode: "35.3", accountName: nameOf("35.3"), debit: retAmount, credit: 0 },
            { accountCode: "37", accountName: nameOf("37"), debit: 0, credit: amount },
          ],
        });
      } else {
        const ivaAmt = taxa > 0 ? amount - amount / (1 + taxa) : 0;
        pushEntry({
          id: `auto_tx_${t.id}`,
          date,
          period,
          description: t.description || `Receita Direta (${t.category || "Serviços"})`,
          documentRef: docRef,
          sourceType: "transaction",
          sourceId: t.id,
          lines: [
            { accountCode: "43", accountName: nameOf("43"), debit: netForBank, credit: 0 },
            { accountCode: "35.3", accountName: nameOf("35.3"), debit: retAmount, credit: 0 },
            { accountCode: "72", accountName: nameOf("72"), debit: 0, credit: amount - ivaAmt },
            { accountCode: "35.1", accountName: nameOf("35.1"), debit: 0, credit: ivaAmt },
          ],
        });
      }
    } else if (tType === "expense" || tType === "despesa") {
      const absAmount = Math.abs(amount);
      if (isSupplierInvoiceSettlementTx(t, supplierInvoices)) {
        pushEntry({
          id: `auto_tx_${t.id}`,
          date,
          period,
          description: t.description || `Liquidação Fornecedor (${docRef})`,
          documentRef: docRef,
          sourceType: "transaction",
          sourceId: t.id,
          lines: [
            { accountCode: "32", accountName: nameOf("32"), debit: absAmount, credit: 0 },
            { accountCode: "43", accountName: nameOf("43"), debit: 0, credit: absAmount },
          ],
        });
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
      const creditAcct = isPending ? "32" : "43";

      pushEntry({
        id: `auto_tx_${t.id}`,
        date,
        period,
        description: t.description || `Despesa Operacional (${t.category || "Geral"})`,
        documentRef: docRef,
        sourceType: "transaction",
        sourceId: t.id,
        lines: [
          { accountCode: targetAcct, accountName: nameOf(targetAcct), debit: netAmt, credit: 0 },
          { accountCode: "35.2", accountName: nameOf("35.2"), debit: ivaAmt, credit: 0 },
          { accountCode: "35.4", accountName: nameOf("35.4"), debit: 0, credit: retWithheld },
          { accountCode: creditAcct, accountName: nameOf(creditAcct), debit: 0, credit: settledOutflow },
        ],
      });
    }
  }

  // 3. Supplier Invoices
  for (const si of supplierInvoices || []) {
    if (!si || si.status === "anulado") continue;
    const date = extractDateYmd(si.issueDate) || new Date().toISOString().slice(0, 10);
    const period = date.slice(0, 7);
    const targetAcct =
      si.expenseNature === "imobilizado"
        ? "11"
        : si.expenseNature === "mercadoria"
          ? "21"
          : si.expenseNature === "consumivel"
            ? "22"
            : "62";
    const baseAmt = Math.max(0, Number(si.baseAmount) || 0);
    const vatAmt = Math.max(0, Number(si.vatDeductibleAmount) || 0);
    const deductibleVat = si.isVatDeductible !== false && taxa > 0 ? vatAmt : 0;
    const expenseDebit = baseAmt + (vatAmt - deductibleVat);
    const retAmt = si.hasRetention ? Math.max(0, Number(si.retentionAmount) || 0) : 0;
    const payableAmt = Math.max(0, baseAmt + vatAmt - retAmt);

    pushEntry({
      id: `auto_si_${si.id}`,
      date,
      period,
      description: `Fatura Fornecedor ${si.invoiceNumber} — ${si.supplierName}`,
      documentRef: si.invoiceNumber,
      sourceType: "supplier_invoice",
      sourceId: si.id,
      lines: [
        { accountCode: targetAcct, accountName: nameOf(targetAcct), debit: expenseDebit, credit: 0 },
        { accountCode: "35.2", accountName: nameOf("35.2"), debit: deductibleVat, credit: 0 },
        { accountCode: "35.4", accountName: nameOf("35.4"), debit: 0, credit: retAmt },
        { accountCode: "32", accountName: nameOf("32"), debit: 0, credit: payableAmt },
      ],
    });
  }

  // 4. Payrolls
  for (const p of payrolls || []) {
    if (!p) continue;
    const pCreatedStr = extractDateYmd(p.createdAt);
    const payrollMonthStr = p.month || (pCreatedStr ? pCreatedStr.substring(0, 7) : "");
    const date = pCreatedStr && pCreatedStr.startsWith(payrollMonthStr)
      ? pCreatedStr
      : payrollMonthStr
        ? `${payrollMonthStr}-28`
        : new Date().toISOString().slice(0, 10);
    const period = payrollMonthStr || date.slice(0, 7);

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
      pushEntry({
        id: `auto_pr_${p.id}`,
        date,
        period,
        description: `Encargos Salariais (IRT/INSS) — ${p.employeeName || "Colaborador"} (${period})`,
        documentRef: period,
        sourceType: "payroll",
        sourceId: p.id,
        lines: [
          { accountCode: "64", accountName: nameOf("64"), debit: inssEmp + irtAmt + inssPat, credit: 0 },
          { accountCode: "35.4", accountName: nameOf("35.4"), debit: 0, credit: irtAmt },
          { accountCode: "35.6", accountName: nameOf("35.6"), debit: 0, credit: inssEmp + inssPat },
        ],
      });
    } else {
      pushEntry({
        id: `auto_pr_${p.id}`,
        date,
        period,
        description: `Processamento Salarial — ${p.employeeName || "Colaborador"} (${period})`,
        documentRef: period,
        sourceType: "payroll",
        sourceId: p.id,
        lines: [
          { accountCode: "64", accountName: nameOf("64"), debit: gross + inssPat, credit: 0 },
          { accountCode: "43", accountName: nameOf("43"), debit: 0, credit: net },
          { accountCode: "35.4", accountName: nameOf("35.4"), debit: 0, credit: irtAmt },
          { accountCode: "35.6", accountName: nameOf("35.6"), debit: 0, credit: inssEmp + inssPat },
        ],
      });
    }
  }

  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

export function buildUnifiedJournal(params: {
  manualEntries: JournalEntry[];
  automaticEntries: JournalEntry[];
  period?: string;
  includeAnnulled?: boolean;
}): JournalEntry[] {
  const {
    manualEntries = [],
    automaticEntries = [],
    period = "todos",
    includeAnnulled = true,
  } = params;

  const allMerged = [
    ...automaticEntries,
    ...manualEntries.map((e) => ({ ...e, isAutomatic: false })),
  ];
  const annulledIds = new Set(
    allMerged.filter((e) => e && e.status === "anulado" && e.id).map((e) => e.id),
  );
  const merged = allMerged.filter((entry) => {
    if (!includeAnnulled) {
      if (entry.status === "anulado") return false;
      if (entry.sourceType === "reversal" && entry.reversalOfId && annulledIds.has(entry.reversalOfId)) {
        return false;
      }
    }
    return matchesFiscalPeriod(entry.date, period);
  });

  return merged.sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    return String(a.entryNumber || "").localeCompare(String(b.entryNumber || ""));
  });
}

function getPeriodStartYmd(period: string): string | null {
  if (!period || period === "todos") return null;
  if (/^\d{4}$/.test(period)) return `${period}-01-01`;
  const qMatch = period.match(/^(\d{4})-Q([1-4])$/);
  if (qMatch) {
    const startMonth = String((Number(qMatch[2]) - 1) * 3 + 1).padStart(2, "0");
    return `${qMatch[1]}-${startMonth}-01`;
  }
  if (/^\d{4}-\d{2}$/.test(period)) return `${period}-01`;
  return null;
}

export function computeGeneralLedgerAccount(params: {
  accountCode: string;
  chartOfAccounts: PGCAccount[];
  unifiedEntries: JournalEntry[];
  period: string;
}): GeneralLedgerResult {
  const { accountCode, chartOfAccounts, unifiedEntries, period } = params;
  const account =
    chartOfAccounts.find((a) => a.code === accountCode) ||
    ({
      id: `pgc_${accountCode}`,
      code: accountCode,
      name: `Conta ${accountCode}`,
      ...inferAccountClassAndNature(accountCode),
      active: true,
    } as PGCAccount);

  const periodStart = getPeriodStartYmd(period);
  const matchesAccount = (lineCode: string) =>
    accountCode === "35"
      ? lineCode === "35" || lineCode.startsWith("35.")
      : lineCode === accountCode || lineCode.startsWith(`${accountCode}.`);

  let openingBalance = 0;
  const rows: GeneralLedgerRow[] = [];
  let running = 0;
  let periodDebit = 0;
  let periodCredit = 0;

  const annulledLedgerIds = new Set(
    (unifiedEntries || []).filter((e) => e && e.status === "anulado" && e.id).map((e) => e.id),
  );
  const sortedActive = (unifiedEntries || [])
    .filter(
      (e) =>
        e &&
        e.status !== "anulado" &&
        !(e.sourceType === "reversal" && e.reversalOfId && annulledLedgerIds.has(e.reversalOfId)),
    )
    .slice()
    .sort((a, b) => {
      const dc = a.date.localeCompare(b.date);
      return dc !== 0 ? dc : String(a.entryNumber || "").localeCompare(String(b.entryNumber || ""));
    });

  // First pass: accumulate openingBalance from entries strictly before periodStart
  if (periodStart) {
    for (const entry of sortedActive) {
      const ymd = extractDateYmd(entry.date);
      if (!ymd || ymd >= periodStart) continue;
      for (const line of entry.lines || []) {
        if (!matchesAccount(line.accountCode)) continue;
        const delta =
          account.balanceType === "devedor"
            ? (Number(line.debit) || 0) - (Number(line.credit) || 0)
            : (Number(line.credit) || 0) - (Number(line.debit) || 0);
        openingBalance = round2(openingBalance + delta);
      }
    }
  }

  running = openingBalance;

  // Second pass: movements inside selected period
  for (const entry of sortedActive) {
    if (!matchesFiscalPeriod(entry.date, period)) continue;
    let lineDebit = 0;
    let lineCredit = 0;
    for (const line of entry.lines || []) {
      if (!matchesAccount(line.accountCode)) continue;
      lineDebit = round2(lineDebit + (Number(line.debit) || 0));
      lineCredit = round2(lineCredit + (Number(line.credit) || 0));
    }
    if (lineDebit === 0 && lineCredit === 0) continue;

    const delta =
      account.balanceType === "devedor"
        ? lineDebit - lineCredit
        : lineCredit - lineDebit;
    running = round2(running + delta);
    periodDebit = round2(periodDebit + lineDebit);
    periodCredit = round2(periodCredit + lineCredit);

    rows.push({
      entryId: entry.id,
      entryNumber: entry.entryNumber,
      date: extractDateYmd(entry.date),
      period: entry.period || extractDateYmd(entry.date).slice(0, 7),
      description: entry.description,
      documentRef: entry.documentRef,
      sourceType: entry.sourceType,
      debit: lineDebit,
      credit: lineCredit,
      runningBalance: running,
    });
  }

  return {
    account,
    period,
    openingBalance,
    rows,
    periodDebit,
    periodCredit,
    closingBalance: running,
  };
}

export function computeBalanceSheet(params: {
  trialBalanceRows: TrialBalanceAccountRow[];
  chartOfAccounts?: PGCAccount[];
}): BalanceSheetReport {
  const { trialBalanceRows = [], chartOfAccounts = DEFAULT_PGC_ACCOUNTS } = params;
  const chartMap = new Map(chartOfAccounts.map((a) => [a.code, a]));

  // Use leaf accounts only so parent rollup "35" doesn't double-count "35.1".."35.7"
  const parentCodesWithChildren = new Set<string>();
  for (const row of trialBalanceRows) {
    if (row.code.includes(".")) {
      parentCodesWithChildren.add(row.code.split(".")[0]);
    }
  }

  // Note: some operational postings go directly to "62" or "43" even if "62.1" exists.
  // In computeTrialBalance, parent row holds operational + rollup if children exist,
  // OR for "35", "35" holds ONLY rollup.
  // Therefore, to keep exact double-entry equality without double-counting,
  // we iterate over 2-digit parent rows EXCEPT when the parent is "35" (which has distinct Asset/Liability children 35.1..35.7).
  const bsLeafRows: TrialBalanceAccountRow[] = [];
  for (const row of trialBalanceRows) {
    if (row.code === "35") continue;
    if (row.code.startsWith("35.")) {
      bsLeafRows.push(row);
      continue;
    }
    if (!row.code.includes(".")) {
      bsLeafRows.push(row);
    }
  }

  const activoNaoCorrente: BalanceSheetLine[] = [];
  const activoCorrente: BalanceSheetLine[] = [];
  const capitalProprio: BalanceSheetLine[] = [];
  const passivoNaoCorrente: BalanceSheetLine[] = [];
  const passivoCorrente: BalanceSheetLine[] = [];

  let unclosedRevenueNet = 0;
  let unclosedExpenseNet = 0;

  for (const row of bsLeafRows) {
    const netDevedor = round2((row.saldoAcumuladoDevedor || 0) - (row.saldoAcumuladoCredor || 0));
    const netCredor = round2((row.saldoAcumuladoCredor || 0) - (row.saldoAcumuladoDevedor || 0));
    const cls = parseInt(row.code.charAt(0), 10);
    const label = chartMap.get(row.code)?.name || row.name;

    if (Math.abs(netDevedor) < 0.005) continue;

    if (cls === 1) {
      if (netDevedor >= 0) {
        activoNaoCorrente.push({ code: row.code, name: label, amount: netDevedor });
      } else {
        // E.g. 18 Amortizações Acumuladas (conta retificativa)
        activoNaoCorrente.push({
          code: row.code,
          name: label,
          amount: -Math.abs(netCredor),
          isDeduction: true,
        });
      }
    } else if (cls === 2 || cls === 4) {
      if (netDevedor >= 0) {
        activoCorrente.push({ code: row.code, name: label, amount: netDevedor });
      } else {
        // Descoberto bancário etc.
        passivoCorrente.push({ code: row.code, name: label, amount: Math.abs(netCredor) });
      }
    } else if (cls === 3) {
      if (netDevedor > 0) {
        activoCorrente.push({ code: row.code, name: label, amount: netDevedor });
      } else {
        passivoCorrente.push({ code: row.code, name: label, amount: Math.abs(netCredor) });
      }
    } else if (cls === 5 || cls === 8) {
      capitalProprio.push({ code: row.code, name: label, amount: netCredor });
    } else if (cls === 7) {
      unclosedRevenueNet = round2(unclosedRevenueNet + netCredor);
    } else if (cls === 6) {
      unclosedExpenseNet = round2(unclosedExpenseNet + netDevedor);
    }
  }

  const unclosedOperatingResult = round2(unclosedRevenueNet - unclosedExpenseNet);
  if (Math.abs(unclosedOperatingResult) >= 0.01) {
    capitalProprio.push({
      code: "81/88*",
      name: "Resultado Apurado em Curso (Rendimentos - Gastos)",
      amount: unclosedOperatingResult,
    });
  }

  const totalActivoNaoCorrente = round2(activoNaoCorrente.reduce((s, r) => s + r.amount, 0));
  const totalActivoCorrente = round2(activoCorrente.reduce((s, r) => s + r.amount, 0));
  const totalActivo = round2(totalActivoNaoCorrente + totalActivoCorrente);

  const totalCapitalProprio = round2(capitalProprio.reduce((s, r) => s + r.amount, 0));
  const totalPassivoNaoCorrente = round2(passivoNaoCorrente.reduce((s, r) => s + r.amount, 0));
  const totalPassivoCorrente = round2(passivoCorrente.reduce((s, r) => s + r.amount, 0));
  const totalPassivo = round2(totalPassivoNaoCorrente + totalPassivoCorrente);
  const totalCapitalProprioEPassivo = round2(totalCapitalProprio + totalPassivo);
  const difference = round2(totalActivo - totalCapitalProprioEPassivo);

  return {
    activoNaoCorrente,
    totalActivoNaoCorrente,
    activoCorrente,
    totalActivoCorrente,
    totalActivo,
    capitalProprio,
    totalCapitalProprio,
    passivoNaoCorrente,
    totalPassivoNaoCorrente,
    passivoCorrente,
    totalPassivoCorrente,
    totalPassivo,
    totalCapitalProprioEPassivo,
    difference,
    isBalanced: Math.abs(difference) < 0.05,
  };
}

export function computeYearEndClosingSummary(params: {
  year: string;
  invoices: Invoice[];
  supplierInvoices: SupplierInvoice[];
  transactions: Transaction[];
  payrolls: Payroll[];
  journalEntries?: JournalEntry[];
  customAccounts?: PGCAccount[];
  companyInfo?: CompanyInfo | null;
  fiscalYearClosings?: FiscalYearClosing[];
  targetEquityAccountCode?: "88" | "59";
}): YearEndClosingPreview {
  const {
    year,
    invoices = [],
    supplierInvoices = [],
    transactions = [],
    payrolls = [],
    journalEntries = [],
    customAccounts = [],
    companyInfo,
    fiscalYearClosings = [],
    targetEquityAccountCode = "88",
  } = params;

  const alreadyClosed =
    (fiscalYearClosings || []).find((c) => c.year === year && c.status === "closed") || null;

  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const inYear = (raw: unknown) => {
    const ymd = extractDateYmd(raw);
    return Boolean(ymd && ymd >= yearStart && ymd <= yearEnd);
  };

  // Isolate strictly docs/entries within YYYY and ignore any prior year_end_closing entry for preview calculation
  const yearInvoices = (invoices || []).filter((i) => inYear(i?.date));
  const yearSupplierInvoices = (supplierInvoices || []).filter((si) => inYear(si?.issueDate));
  const yearTransactions = filterValidTransactions(transactions).filter((t) => inYear(t?.date));
  const yearPayrolls = (payrolls || []).filter((p) => {
    const m = p?.month || extractDateYmd(p?.createdAt).slice(0, 7);
    return Boolean(m && m.startsWith(`${year}-`));
  });
  const annulledManualIds = new Set(
    (journalEntries || []).filter((e) => e && e.status === "anulado" && e.id).map((e) => e.id),
  );
  const yearManualEntries = (journalEntries || []).filter(
    (e) =>
      e &&
      e.status !== "anulado" &&
      e.sourceType !== "year_end_closing" &&
      !(e.sourceType === "reversal" && e.reversalOfId && annulledManualIds.has(e.reversalOfId)) &&
      inYear(e.date),
  );

  const tb = computeTrialBalance(
    yearInvoices,
    yearTransactions,
    yearPayrolls,
    companyInfo,
    "todos",
    yearSupplierInvoices,
    yearManualEntries,
    customAccounts,
  );

  const chart = mergePgcChartOfAccounts(customAccounts);
  const nameOf = (code: string) =>
    chart.find((a) => a.code === code)?.name || `Conta ${code}`;

  const class7Rows = tb.rows.filter(
    (r) => r.code.startsWith("7") && !r.code.includes("."),
  );
  const class6Rows = tb.rows.filter(
    (r) => r.code.startsWith("6") && !r.code.includes("."),
  );

  let totalRevenue = 0;
  let totalExpenses = 0;
  const closingLines: JournalEntryLine[] = [];

  for (const r of class7Rows) {
    const netCredit = round2((r.saldoAcumuladoCredor || 0) - (r.saldoAcumuladoDevedor || 0));
    if (Math.abs(netCredit) < 0.01) continue;
    totalRevenue = round2(totalRevenue + netCredit);
    if (netCredit > 0) {
      closingLines.push({
        accountCode: r.code,
        accountName: nameOf(r.code),
        debit: netCredit,
        credit: 0,
        description: `Encerramento proveito ${year}`,
      });
    } else {
      closingLines.push({
        accountCode: r.code,
        accountName: nameOf(r.code),
        debit: 0,
        credit: Math.abs(netCredit),
        description: `Estorno saldo proveito ${year}`,
      });
    }
  }

  for (const r of class6Rows) {
    const netDebit = round2((r.saldoAcumuladoDevedor || 0) - (r.saldoAcumuladoCredor || 0));
    if (Math.abs(netDebit) < 0.01) continue;
    totalExpenses = round2(totalExpenses + netDebit);
    if (netDebit > 0) {
      closingLines.push({
        accountCode: r.code,
        accountName: nameOf(r.code),
        debit: 0,
        credit: netDebit,
        description: `Encerramento gasto ${year}`,
      });
    } else {
      closingLines.push({
        accountCode: r.code,
        accountName: nameOf(r.code),
        debit: Math.abs(netDebit),
        credit: 0,
        description: `Estorno saldo gasto ${year}`,
      });
    }
  }

  const grossResult = round2(totalRevenue - totalExpenses);
  const regime = getTaxRegime(companyInfo);
  const industrialTaxRate = resolveIndustrialTaxRate(companyInfo);
  const taxCalculationRequiresReview = industrialTaxRate === null;
  const industrialTaxAmount =
    !taxCalculationRequiresReview && grossResult > 0 && industrialTaxRate! > 0
      ? round2(grossResult * (industrialTaxRate! / 100))
      : 0;
  // Sem taxa validada, o resultado é antes do imposto e não pode ser encerrado.
  const netResult = round2(grossResult - industrialTaxAmount);

  if (industrialTaxAmount > 0) {
    closingLines.push({
      accountCode: "35.5",
      accountName: nameOf("35.5"),
      debit: 0,
      credit: industrialTaxAmount,
      description: `Imposto Industrial apurado exercício ${year} (${industrialTaxRate}%)`,
    });
  }

  if (Math.abs(netResult) >= 0.01) {
    closingLines.push({
      accountCode: targetEquityAccountCode,
      accountName: nameOf(targetEquityAccountCode),
      debit: netResult < 0 ? Math.abs(netResult) : 0,
      credit: netResult > 0 ? netResult : 0,
      description:
        netResult >= 0
          ? `Lucro Líquido apurado exercício ${year}`
          : `Prejuízo Líquido apurado exercício ${year}`,
    });
  }

  return {
    year,
    totalRevenue,
    totalExpenses,
    grossResult,
    regime,
    industrialTaxRate,
    industrialTaxAmount,
    taxCalculationRequiresReview,
    netResult,
    closingLines,
    alreadyClosed,
  };
}
