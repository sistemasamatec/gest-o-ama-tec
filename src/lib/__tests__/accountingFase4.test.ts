import { describe, expect, it } from "vitest";
import type {
  AccountingPeriodLock,
  CompanyInfo,
  FinancialAccount,
  InventoryItem,
  Invoice,
  JournalEntry,
  SupplierInvoice,
  Transaction,
} from "../../types";
import { validateJournalEntryLines } from "../accountingFase3";
import {
  buildAmortizationJournalLines,
  buildFiscalMaps,
  computeFixedAssetSchedule,
  computeIncomeStatementPGC,
  runAccountingComplianceAudit,
} from "../accountingFase4";

const amatecCompany: CompanyInfo = {
  name: "Ama Tec",
  nif: "5001399837",
  address: "Luanda",
  phone: "900000000",
  email: "info@amatec.ao",
  iban: "AO06000000000000000000001",
  bankName: "BAI",
  taxRegime: "exclusao",
};

const geralCompany: CompanyInfo = {
  ...amatecCompany,
  taxRegime: "geral",
  industrialTaxRate: 25,
};

const sampleInvoices: Invoice[] = [
  {
    id: "inv_2025",
    invoiceNumber: "FT 2025/1",
    invoiceNo: "FT 2025/1",
    clientId: "cli1",
    clientName: "Cliente 2025",
    date: "2025-11-10",
    dueDate: "2025-12-10",
    systemEntryDate: "2025-11-10T10:00:00",
    items: [],
    subtotal: 200_000,
    discountAmount: 0,
    retentionAmount: 0,
    stampTaxAmount: 0,
    netTotal: 200_000,
    taxAmount: 0,
    totalAmount: 200_000,
    status: "pago",
    invoiceType: "Fatura final",
    hash: "abc123hash",
    hashControl: "smx0",
    createdAt: "2025-11-10T10:00:00Z",
    updatedAt: "2025-11-10T10:00:00Z",
  },
  {
    id: "inv_2026_1",
    invoiceNumber: "FT 2026/1",
    invoiceNo: "FT 2026/1",
    clientId: "cli2",
    clientName: "Cliente 2026",
    date: "2026-03-15",
    dueDate: "2026-04-15",
    systemEntryDate: "2026-03-15T10:00:00",
    items: [],
    subtotal: 500_000,
    discountAmount: 0,
    retentionAmount: 0,
    stampTaxAmount: 0,
    netTotal: 500_000,
    taxAmount: 0,
    totalAmount: 500_000,
    status: "pago",
    invoiceType: "Fatura final",
    hash: "def456hash",
    hashControl: "smx1",
    createdAt: "2026-03-15T10:00:00Z",
    updatedAt: "2026-03-15T10:00:00Z",
  },
];

const sampleSupplierInvoices: SupplierInvoice[] = [
  {
    id: "si_2026_1",
    supplierName: "Consultoria Alfa Lda",
    supplierNif: "", // Falta NIF para testar auditoria!
    invoiceNumber: "FA-2026-01",
    issueDate: "2026-03-12",
    dueDate: "2026-04-12",
    category: "Serviços Especializados",
    expenseNature: "servico",
    baseAmount: 100_000,
    vatRate: 0,
    vatDeductibleAmount: 0,
    isVatDeductible: false,
    hasRetention: true,
    retentionRate: 6.5,
    retentionAmount: 6_500,
    totalAmount: 100_000,
    netPayableToSupplier: 93_500,
    paidAmount: 0,
    remainingBalance: 93_500,
    status: "pendente",
  },
];

const sampleTransactions: Transaction[] = [
  {
    id: "tx_2026_inc",
    type: "income",
    amount: 500_000,
    date: "2026-03-16",
    category: "Vendas",
    description: "Recebimento FT 2026/1",
    paymentMethod: "Transferência",
    invoiceId: "inv_2026_1",
    status: "completed",
  },
];

describe("Fase 4 — Demonstração de Resultados PGC & Comparativo Homólogo", () => {
  it("calcula DR por Natureza PGC para 2026 vs 2025 e exclui lançamentos de encerramento anual", () => {
    const manualEntries: JournalEntry[] = [
      {
        id: "je_amort_2026",
        entryNumber: "LC-202603-0001",
        date: "2026-03-31",
        period: "2026-03",
        description: "Amortização Março 2026",
        documentRef: "AMORT-2026-03",
        sourceType: "manual",
        status: "posted",
        lines: [
          { accountCode: "65", accountName: "Amortizações do Exercício", debit: 20_000, credit: 0 },
          { accountCode: "18", accountName: "Amortizações Acumuladas", debit: 0, credit: 20_000 },
        ],
        totalDebit: 20_000,
        totalCredit: 20_000,
        isAutomatic: false,
      },
      // Lançamento de encerramento de 2025 que zera conta 72 — NÃO deve apagar a DR de 2025!
      {
        id: "je_close_2025",
        entryNumber: "ENC-2025-0001",
        date: "2025-12-31",
        period: "2025-12",
        description: "Encerramento 2025",
        sourceType: "year_end_closing",
        status: "posted",
        lines: [
          { accountCode: "72", accountName: "Prestações de Serviços", debit: 200_000, credit: 0 },
          { accountCode: "88", accountName: "Resultado Líquido", debit: 0, credit: 200_000 },
        ],
        totalDebit: 200_000,
        totalCredit: 200_000,
        isAutomatic: false,
      },
    ];

    const dr2026Geral = computeIncomeStatementPGC({
      invoices: sampleInvoices,
      supplierInvoices: sampleSupplierInvoices,
      transactions: sampleTransactions,
      payrolls: [],
      journalEntries: manualEntries,
      companyInfo: geralCompany,
      period: "2026",
    });

    expect(dr2026Geral.previousPeriod).toBe("2025");
    expect(dr2026Geral.prestacoesServicos).toBe(500_000);
    expect(dr2026Geral.fornecimentosServicos).toBe(100_000);
    expect(dr2026Geral.amortizacoes).toBe(20_000);
    expect(dr2026Geral.resultadoOperacional).toBe(380_000);
    // Imposto Industrial 25% s/ 380.000 = 95.000
    expect(dr2026Geral.impostoIndustrial).toBe(95_000);
    expect(dr2026Geral.resultadoLiquido).toBe(285_000);

    // Verifica comparativo de 2025 preservado mesmo com je_close_2025
    const line72 = dr2026Geral.lines.find((l) => l.code === "72");
    expect(line72?.previousAmount).toBe(200_000);
    expect(line72?.varianceKz).toBe(300_000);
    expect(line72?.variancePct).toBe(150);

    // Regime de Exclusão (AmaTec) tem 0% Imposto Industrial
    const dr2026Exclusao = computeIncomeStatementPGC({
      invoices: sampleInvoices,
      supplierInvoices: sampleSupplierInvoices,
      transactions: sampleTransactions,
      payrolls: [],
      journalEntries: manualEntries,
      companyInfo: amatecCompany,
      period: "2026",
    });
    expect(dr2026Exclusao.impostoIndustrial).toBe(0);
    expect(dr2026Exclusao.resultadoLiquido).toBe(380_000);
  });

  it("ignora contrapartida de estorno de lançamento manual anulado na DR PGC", () => {
    const entries: JournalEntry[] = [
      {
        id: "je_man_exp",
        entryNumber: "LC-202612-0010",
        date: "2026-12-15",
        period: "2026-12",
        description: "Custo manual errado",
        documentRef: "MAN-10",
        sourceType: "manual",
        status: "anulado",
        lines: [
          { accountCode: "62", accountName: "Fornecimentos e Serviços", debit: 150_000, credit: 0 },
          { accountCode: "43", accountName: "Depósitos à Ordem", debit: 0, credit: 150_000 },
        ],
        totalDebit: 150_000,
        totalCredit: 150_000,
        isAutomatic: false,
      },
      {
        id: "je_man_exp_rev",
        entryNumber: "LC-202612-0011",
        date: "2026-12-16",
        period: "2026-12",
        description: "[ESTORNO] Custo manual errado",
        documentRef: "EST-10",
        sourceType: "reversal",
        reversalOfId: "je_man_exp",
        status: "posted",
        lines: [
          { accountCode: "43", accountName: "Depósitos à Ordem", debit: 150_000, credit: 0 },
          { accountCode: "62", accountName: "Fornecimentos e Serviços", debit: 0, credit: 150_000 },
        ],
        totalDebit: 150_000,
        totalCredit: 150_000,
        isAutomatic: false,
      },
    ];

    const dr = computeIncomeStatementPGC({
      invoices: [],
      supplierInvoices: [],
      transactions: [],
      payrolls: [],
      journalEntries: entries,
      companyInfo: amatecCompany,
      period: "2026-12",
    });
    expect(dr.resultadoLiquido).toBe(0);
    expect(dr.resultadoOperacional).toBe(0);
    expect(dr.prestacoesServicos).toBe(0);
    expect(dr.fornecimentosServicos).toBe(0);
  });
});

describe("Fase 4 — Imobilizado & Amortizações PGC (Classe 1)", () => {
  const assets: InventoryItem[] = [
    {
      id: "pat1",
      code: "PAT-001",
      name: "Viatura Técnica Oficina",
      category: "Viaturas",
      inventoryType: "PATRIMONIO",
      acquisitionDate: "2026-01-05",
      quantity: 1,
      unitOfMeasure: "un",
      unitValue: 4_800_000,
      totalValue: 4_800_000,
      location: "Luanda",
      state: "em_uso",
      createdAt: "2026-01-05T10:00:00Z",
    },
    {
      id: "cons1",
      code: "CONS-001",
      name: "Papel A4",
      category: "Escritório",
      inventoryType: "CONSUMIVEL_INTERNO",
      acquisitionDate: "2026-01-05",
      quantity: 10,
      unitOfMeasure: "resma",
      unitValue: 5_000,
      totalValue: 50_000,
      location: "Armazém",
      state: "disponivel",
      createdAt: "2026-01-05T10:00:00Z",
    },
  ];

  it("calcula quota mensal de viatura (25% / 4 anos) e gera lançamento D 65 / C 18 equilibrado", () => {
    const schedule = computeFixedAssetSchedule({
      inventoryItems: assets,
      journalEntries: [],
      period: "2026-03",
    });

    // Ignora consumível interno
    expect(schedule.rows).toHaveLength(1);
    const row = schedule.rows[0];
    expect(row.pgcAccountCode).toBe("11");
    expect(row.annualRatePct).toBe(25);
    expect(row.usefulLifeYears).toBe(4);
    // 4.800.000 / 48 meses = 100.000/mês; em Março (3º mês) acumulado = 300.000
    expect(row.monthlyDepreciation).toBe(100_000);
    expect(row.periodDepreciation).toBe(100_000);
    expect(row.accumulatedDepreciation).toBe(300_000);
    expect(row.netBookValue).toBe(4_500_000);
    expect(schedule.alreadyPostedInJournal).toBe(false);

    const lines = buildAmortizationJournalLines({ schedule });
    const check = validateJournalEntryLines(lines);
    expect(check.valid).toBe(true);
    expect(check.totalDebit).toBe(100_000);
    expect(lines[0].accountCode).toBe("65");
    expect(lines[1].accountCode).toBe("18");
  });
});

describe("Fase 4 — Auditoria Contabilística & Mapas Fiscais AGT", () => {
  it("deteta NIF em falta nas retenções 6.5% e divergência de tesouraria vs razão 43/45", () => {
    const accounts: FinancialAccount[] = [
      {
        id: "acc_bai",
        name: "Conta BAI Principal",
        type: "banco",
        currency: "AOA",
        status: "active",
        openingBalance: 0,
        currentBalance: 650_000, // Difere dos 500.000 do razão 43!
        isInternal: false,
      },
    ];
    const periods: AccountingPeriodLock[] = [];

    const audit = runAccountingComplianceAudit({
      invoices: sampleInvoices,
      supplierInvoices: sampleSupplierInvoices,
      transactions: sampleTransactions,
      payrolls: [],
      financialAccounts: accounts,
      inventoryItems: [],
      journalEntries: [],
      pgcAccounts: [],
      accountingPeriods: periods,
      companyInfo: amatecCompany,
      period: "2026-03",
    });

    expect(audit.treasuryBalance).toBe(650_000);
    expect(audit.ledgerCashBankBalance).toBe(700_000);
    expect(audit.treasuryDifference).toBe(-50_000);

    const nifCheck = audit.checks.find((c) => c.id === "retention_nif");
    expect(nifCheck?.severity).toBe("critico");
    expect(nifCheck?.count).toBe(1);

    const treasuryCheck = audit.checks.find((c) => c.id === "treasury_vs_ledger");
    expect(treasuryCheck?.severity).toBe("aviso");

    const maps = buildFiscalMaps({
      supplierInvoices: sampleSupplierInvoices,
      transactions: sampleTransactions,
      period: "2026-03",
    });
    expect(maps.withholdingMap).toHaveLength(1);
    expect(maps.withholdingMap[0].missingNif).toBe(true);
    expect(maps.totalWithheld).toBe(6_500);
    expect(maps.supplierVatMap).toHaveLength(1);
    expect(maps.totalSupplierBase).toBe(100_000);
  });
});
