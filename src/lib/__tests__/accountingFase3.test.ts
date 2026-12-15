import { describe, expect, it } from "vitest";
import type {
  CompanyInfo,
  Invoice,
  JournalEntry,
  PGCAccount,
  SupplierInvoice,
  Transaction,
} from "../../types";
import { computeTrialBalance } from "../accountingFase1";
import {
  buildAutomaticJournalEntries,
  buildUnifiedJournal,
  computeBalanceSheet,
  computeGeneralLedgerAccount,
  computeYearEndClosingSummary,
  mergePgcChartOfAccounts,
  validateJournalEntryLines,
} from "../accountingFase3";

const amatecCompany: CompanyInfo = {
  name: "Ama Tec",
  nif: "5000000001",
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

describe("Fase 3 — Plano Geral de Contas (PGC Angolano)", () => {
  it("mantém contas oficiais das Classes 1 a 8 e integra subcontas personalizadas ordenadas", () => {
    const custom: PGCAccount[] = [
      {
        id: "c_43_1",
        code: "43.1",
        name: "Banco BAI — Conta Operacional",
        classNumber: 4,
        nature: "activo",
        balanceType: "devedor",
        parentCode: "43",
        active: true,
      },
      {
        id: "c_62_1",
        code: "62.1",
        name: "Energia e Água",
        classNumber: 6,
        nature: "gasto",
        balanceType: "devedor",
        parentCode: "62",
        active: true,
      },
    ];

    const chart = mergePgcChartOfAccounts(custom);
    const codes = chart.map((a) => a.code);

    expect(codes).toContain("11");
    expect(codes).toContain("18");
    expect(codes).toContain("35.7");
    expect(codes).toContain("43.1");
    expect(codes).toContain("62.1");
    expect(codes).toContain("88");
    expect(codes.indexOf("43")).toBeLessThan(codes.indexOf("43.1"));
    expect(codes.indexOf("43.1")).toBeLessThan(codes.indexOf("45"));
  });
});

describe("Fase 3 — Validação em Partida Dobrada (Livro Diário)", () => {
  const chart = mergePgcChartOfAccounts([
    {
      id: "inactive_62_9",
      code: "62.9",
      name: "Subconta Inativa",
      classNumber: 6,
      nature: "gasto",
      balanceType: "devedor",
      active: false,
    },
  ]);

  it("aceita lançamento equilibrado com múltiplas linhas", () => {
    const res = validateJournalEntryLines(
      [
        { accountCode: "11", accountName: "Imobilizações Corpóreas", debit: 150_000, credit: 0 },
        { accountCode: "43", accountName: "Depósitos em Bancos", debit: 0, credit: 100_000 },
        { accountCode: "32", accountName: "Fornecedores", debit: 0, credit: 50_000 },
      ],
      chart,
    );
    expect(res.valid).toBe(true);
    expect(res.totalDebit).toBe(150_000);
    expect(res.totalCredit).toBe(150_000);
  });

  it("rejeita lançamento desequilibrado, linha única, débito+crédito na mesma linha ou conta inativa", () => {
    const unbalanced = validateJournalEntryLines(
      [
        { accountCode: "43", accountName: "Bancos", debit: 50_000, credit: 0 },
        { accountCode: "51", accountName: "Capital Social", debit: 0, credit: 49_000 },
      ],
      chart,
    );
    expect(unbalanced.valid).toBe(false);

    const singleLine = validateJournalEntryLines(
      [{ accountCode: "43", accountName: "Bancos", debit: 10_000, credit: 0 }],
      chart,
    );
    expect(singleLine.valid).toBe(false);

    const bothSides = validateJournalEntryLines(
      [
        { accountCode: "43", accountName: "Bancos", debit: 10_000, credit: 5_000 },
        { accountCode: "51", accountName: "Capital Social", debit: 0, credit: 5_000 },
      ],
      chart,
    );
    expect(bothSides.valid).toBe(false);

    const inactive = validateJournalEntryLines(
      [
        { accountCode: "62.9", accountName: "Subconta Inativa", debit: 5_000, credit: 0 },
        { accountCode: "43", accountName: "Bancos", debit: 0, credit: 5_000 },
      ],
      chart,
    );
    expect(inactive.valid).toBe(false);
  });
});

describe("Fase 3 — Diário Unificado, Razão Geral e Balanço Patrimonial", () => {
  const invoices: Invoice[] = [
    {
      id: "inv1",
      invoiceNumber: "FT 2026/1",
      invoiceNo: "FT 2026/1",
      clientId: "cli1",
      clientName: "Cliente Alfa",
      date: "2026-01-15",
      dueDate: "2026-02-15",
      systemEntryDate: "2026-01-15T10:00:00",
      items: [],
      subtotal: 100_000,
      discountAmount: 0,
      retentionAmount: 0,
      stampTaxAmount: 0,
      netTotal: 100_000,
      taxAmount: 0,
      totalAmount: 100_000,
      status: "pago",
      invoiceType: "Fatura final",
      createdAt: "2026-01-15T10:00:00Z",
      updatedAt: "2026-01-15T10:00:00Z",
    },
    {
      id: "inv2",
      invoiceNumber: "FT 2026/2",
      invoiceNo: "FT 2026/2",
      clientId: "cli2",
      clientName: "Cliente Beta",
      date: "2026-02-10",
      dueDate: "2026-03-10",
      systemEntryDate: "2026-02-10T10:00:00",
      items: [],
      subtotal: 80_000,
      discountAmount: 0,
      retentionAmount: 0,
      stampTaxAmount: 0,
      netTotal: 80_000,
      taxAmount: 0,
      totalAmount: 80_000,
      status: "pendente",
      invoiceType: "Fatura final",
      createdAt: "2026-02-10T10:00:00Z",
      updatedAt: "2026-02-10T10:00:00Z",
    },
  ];

  const supplierInvoices: SupplierInvoice[] = [
    {
      id: "si1",
      supplierName: "Fornecedor Energia",
      invoiceNumber: "FF-01",
      issueDate: "2026-02-12",
      dueDate: "2026-03-12",
      category: "Serviços",
      expenseNature: "servico",
      baseAmount: 30_000,
      vatRate: 0,
      vatDeductibleAmount: 0,
      isVatDeductible: false,
      hasRetention: false,
      retentionRate: 0,
      retentionAmount: 0,
      totalAmount: 30_000,
      netPayableToSupplier: 30_000,
      paidAmount: 0,
      remainingBalance: 30_000,
      status: "pendente",
    },
  ];

  const transactions: Transaction[] = [
    {
      id: "tx1",
      type: "income",
      amount: 100_000,
      date: "2026-01-16",
      category: "Vendas",
      description: "Recebimento FT 2026/1",
      paymentMethod: "Transferência",
      invoiceId: "inv1",
      status: "completed",
    },
  ];

  const manualEntries: JournalEntry[] = [
    {
      id: "je_open",
      entryNumber: "LC-202601-0001",
      date: "2026-01-02",
      period: "2026-01",
      description: "Integralização de Capital Social",
      sourceType: "manual",
      status: "posted",
      lines: [
        { accountCode: "43", accountName: "Depósitos em Bancos", debit: 500_000, credit: 0 },
        { accountCode: "51", accountName: "Capital Social", debit: 0, credit: 500_000 },
      ],
      totalDebit: 500_000,
      totalCredit: 500_000,
      isAutomatic: false,
    },
    {
      id: "je_subacct",
      entryNumber: "LC-202602-0001",
      date: "2026-02-18",
      period: "2026-02",
      description: "Amortização do exercício + Despesa subconta 62.1",
      sourceType: "manual",
      status: "posted",
      lines: [
        { accountCode: "65", accountName: "Amortizações do Exercício", debit: 10_000, credit: 0 },
        { accountCode: "18", accountName: "Amortizações Acumuladas", debit: 0, credit: 10_000 },
        { accountCode: "62.1", accountName: "Energia e Água", debit: 5_000, credit: 0 },
        { accountCode: "43", accountName: "Depósitos em Bancos", debit: 0, credit: 5_000 },
      ],
      totalDebit: 15_000,
      totalCredit: 15_000,
      isAutomatic: false,
    },
  ];

  it("gera Razão Geral com saldo inicial de período anterior e saldo progressivo exato", () => {
    const chart = mergePgcChartOfAccounts([]);
    const autoEntries = buildAutomaticJournalEntries({
      invoices,
      supplierInvoices,
      transactions,
      payrolls: [],
      companyInfo: amatecCompany,
      chartOfAccounts: chart,
    });
    const unified = buildUnifiedJournal({
      manualEntries,
      automaticEntries: autoEntries,
      period: "todos",
    });

    const ledger43Feb = computeGeneralLedgerAccount({
      accountCode: "43",
      chartOfAccounts: chart,
      unifiedEntries: unified,
      period: "2026-02",
    });

    // Janeiro: +500.000 capital +100.000 recebimento = 600.000
    expect(ledger43Feb.openingBalance).toBe(600_000);
    // Fevereiro: -5.000 pagamento subconta 62.1
    expect(ledger43Feb.periodDebit).toBe(0);
    expect(ledger43Feb.periodCredit).toBe(5_000);
    expect(ledger43Feb.closingBalance).toBe(595_000);
  });

  it("integra lançamentos manuais e subcontas no Balancete e fecha Balanço Patrimonial (Activo === CP + Passivo)", () => {
    const tb = computeTrialBalance(
      invoices,
      transactions,
      [],
      amatecCompany,
      "todos",
      supplierInvoices,
      manualEntries,
    );

    expect(tb.totals.periodDebit).toBeCloseTo(tb.totals.periodCredit, 2);
    expect(tb.totals.saldoAcumuladoDevedor).toBeCloseTo(tb.totals.saldoAcumuladoCredor, 2);

    const bs = computeBalanceSheet({ trialBalanceRows: tb.rows });
    expect(bs.isBalanced).toBe(true);
    expect(bs.difference).toBe(0);
    // Activo: 595.000 Bancos + 80.000 Clientes - 10.000 Amort. Acumulada = 665.000
    expect(bs.totalActivo).toBe(665_000);
    // Passivo: 30.000 Fornecedores; CP: 500.000 Capital + (180.000 Rev - 45.000 Exp) = 635.000
    expect(bs.totalPassivo).toBe(30_000);
    expect(bs.totalCapitalProprio).toBe(635_000);
    expect(bs.totalCapitalProprioEPassivo).toBe(665_000);
  });

  it("apura encerramento anual em Regime Geral (25% Imposto Industrial) e zera Classes 6/7 sem duplicação", () => {
    const preview = computeYearEndClosingSummary({
      year: "2026",
      invoices,
      supplierInvoices,
      transactions,
      payrolls: [],
      journalEntries: manualEntries,
      companyInfo: geralCompany,
    });

    // Revenue = 180.000, Expenses = 30.000 (SI) + 10.000 (Amort) + 5.000 (62.1) = 45.000
    expect(preview.totalRevenue).toBe(180_000);
    expect(preview.totalExpenses).toBe(45_000);
    expect(preview.grossResult).toBe(135_000);
    expect(preview.industrialTaxRate).toBe(25);
    expect(preview.industrialTaxAmount).toBe(33_750);
    expect(preview.netResult).toBe(101_250);

    const closingValidation = validateJournalEntryLines(preview.closingLines);
    expect(closingValidation.valid).toBe(true);

    // Simular lançamento de encerramento gravado em journal_entries
    const closingEntry: JournalEntry = {
      id: "je_close_2026",
      entryNumber: "ENC-2026-0001",
      date: "2026-12-31",
      period: "2026-12",
      description: "Encerramento 2026",
      sourceType: "year_end_closing",
      status: "posted",
      lines: closingValidation.normalizedLines,
      totalDebit: closingValidation.totalDebit,
      totalCredit: closingValidation.totalCredit,
      isAutomatic: false,
    };

    const postClosingTb = computeTrialBalance(
      invoices,
      transactions,
      [],
      geralCompany,
      "todos",
      supplierInvoices,
      [...manualEntries, closingEntry],
    );

    const row72 = postClosingTb.rows.find((r) => r.code === "72");
    const row62 = postClosingTb.rows.find((r) => r.code === "62");
    const row355 = postClosingTb.rows.find((r) => r.code === "35.5");
    const row88 = postClosingTb.rows.find((r) => r.code === "88");

    expect(row72?.saldoAcumuladoCredor).toBe(0);
    expect(row62?.saldoAcumuladoDevedor).toBe(0);
    expect(row355?.saldoAcumuladoCredor).toBe(33_750);
    expect(row88?.saldoAcumuladoCredor).toBe(101_250);

    const postClosingBs = computeBalanceSheet({ trialBalanceRows: postClosingTb.rows });
    expect(postClosingBs.isBalanced).toBe(true);
    expect(postClosingBs.difference).toBe(0);
  });

describe("Fase 3 — Integridade das ligações contabilísticas", () => {
  it("reconhece pagamentos parciais ligados à fatura como liquidação de clientes, não como nova receita", () => {
    const partialInvoice: Invoice = { ...invoices[1], status: "pago_parcial" as any, totalAmount: 80_000, netTotal: 80_000, retentionAmount: 0 };
    const partialPayment: Transaction = {
      id: "tx-partial-inv2", type: "income", amount: 30_000, date: "2026-02-18",
      category: "Recebimento", description: "Pagamento parcial FT 2026/2",
      invoiceId: "inv2", status: "completed",
    };
    const entries = buildAutomaticJournalEntries({
      invoices: [partialInvoice], supplierInvoices: [], transactions: [partialPayment],
      payrolls: [], companyInfo: amatecCompany,
    });
    const paymentEntry = entries.find((entry) => entry.id === "auto_tx_tx-partial-inv2");
    expect(paymentEntry?.lines.find((line) => line.accountCode === "31")?.credit).toBe(30_000);
    expect(paymentEntry?.lines.some((line) => line.accountCode === "72")).toBe(false);
  });

  it("exclui transferências internas da geração de proveitos e gastos", () => {
    const internalTransfer: Transaction = {
      id: "tx-internal-transfer", type: "income", amount: 50_000, date: "2026-03-01",
      category: "Transferência interna", description: "Transferência entre contas próprias",
      status: "completed", isInternalTransfer: true, transferId: "transfer-001",
    };
    const entries = buildAutomaticJournalEntries({
      invoices: [], supplierInvoices: [], transactions: [internalTransfer], payrolls: [],
      companyInfo: amatecCompany,
    });
    expect(entries).toHaveLength(0);
  });

  it("não associa pagamentos a faturas apenas por coincidência de cliente e valor", () => {
    const invoice = invoices[1];
    const unrelated: Transaction = {
      id: "tx-same-amount", type: "income", amount: invoice.totalAmount, date: "2026-02-11",
      category: "Recebimento", description: "Recebimento sem referência de fatura",
      clientId: invoice.clientId, status: "completed",
    };
    const entries = buildAutomaticJournalEntries({
      invoices: [{ ...invoice, status: "pago" }], supplierInvoices: [], transactions: [unrelated],
      payrolls: [], companyInfo: amatecCompany,
    });
    const paymentEntry = entries.find((entry) => entry.id === "auto_tx_tx-same-amount");
    expect(paymentEntry?.lines.some((line) => line.accountCode === "72")).toBe(true);
  });
});

describe("Fase 3 — Taxa de Imposto Industrial separada do regime de IVA", () => {
  it("não presume taxa de Imposto Industrial a partir do regime de IVA", () => {
    const preview = computeYearEndClosingSummary({
      year: "2026", invoices: [], supplierInvoices: [], transactions: [], payrolls: [],
      companyInfo: { ...amatecCompany, taxRegime: "simplificado", industrialTaxRate: undefined },
    });
    expect(preview.industrialTaxRate).toBeNull();
    expect(preview.industrialTaxAmount).toBe(0);
    expect(preview.taxCalculationRequiresReview).toBe(true);
  });

  it("usa apenas a taxa explicitamente configurada", () => {
    const preview = computeYearEndClosingSummary({
      year: "2026", invoices, supplierInvoices, transactions, payrolls: [],
      journalEntries: manualEntries,
      companyInfo: { ...amatecCompany, taxRegime: "exclusao", industrialTaxRate: 25 },
    });
    expect(preview.industrialTaxRate).toBe(25);
    expect(preview.taxCalculationRequiresReview).toBe(false);
  });
});
});

describe("Fase 3 — Adiantamentos e inventário", () => {
  it("classifica adiantamentos explícitos de clientes como passivo, não como receita", () => {
    const advance: Transaction = {
      id: "tx-customer-advance", type: "income", amount: 25000, date: "2026-05-10",
      category: "Adiantamento de Cliente", sourceType: "customer_advance",
      description: "Sinal para reparação", status: "completed",
    };
    const entries = buildAutomaticJournalEntries({
      invoices: [], supplierInvoices: [], transactions: [advance], payrolls: [],
      companyInfo: amatecCompany,
    });
    const entry = entries.find((item) => item.id === "auto_tx_tx-customer-advance");
    expect(entry?.lines.find((line) => line.accountCode === "37")?.credit).toBe(25000);
    expect(entry?.lines.some((line) => line.accountCode === "72")).toBe(false);
  });

  it("classifica faturas de peças e consumíveis na conta de inventário 22", () => {
    const consumableInvoice: SupplierInvoice = {
      id: "si-consumables",
      supplierName: "Fornecedor Peças",
      invoiceNumber: "FF-22",
      issueDate: "2026-05-12",
      dueDate: "2026-06-12",
      category: "Peças e consumíveis",
      expenseNature: "consumivel",
      baseAmount: 30000,
      vatRate: 0,
      vatDeductibleAmount: 0,
      isVatDeductible: false,
      hasRetention: false,
      retentionRate: 0,
      retentionAmount: 0,
      totalAmount: 30000,
      netPayableToSupplier: 30000,
      paidAmount: 0,
      remainingBalance: 30000,
      status: "pendente",
    };
    const entries = buildAutomaticJournalEntries({
      invoices: [], supplierInvoices: [consumableInvoice], transactions: [], payrolls: [],
      companyInfo: amatecCompany,
    });
    const entry = entries.find((item) => item.id === "auto_si_si-consumables");
    expect(entry?.lines.find((line) => line.accountCode === "22")?.debit).toBeGreaterThan(0);
    expect(entry?.lines.some((line) => line.accountCode === "62")).toBe(false);
  });
});
