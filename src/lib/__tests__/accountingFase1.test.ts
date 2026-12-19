import { describe, expect, it } from "vitest";
import {
  computePayrollTaxSummary,
  computeStampDutySummary,
  computeTrialBalance,
  computeVatSummary,
  computeWithholdingSummary,
  detectPeriodRentExpenses,
  getPreviousFiscalPeriod,
  matchesFiscalPeriod,
} from "../accountingFase1";
import { generateSAFT } from "../saftExport";
import type { CompanyInfo, Invoice, JournalEntry, Payroll, Transaction } from "../../types";

const makeCompany = (taxRegime: CompanyInfo["taxRegime"]): CompanyInfo => ({
  name: "AmaTec",
  nif: "5001399837",
  address: "Luanda",
  phone: "923000000",
  email: "geral@amatec.ao",
  iban: "AO06000000000000000000001",
  bankName: "BAI",
  taxRegime,
});

const makeInvoice = (overrides: Partial<Invoice>): Invoice =>
  ({
    id: "inv-1",
    clientId: "cli-1",
    clientName: "Cliente Teste",
    date: "2026-05-10",
    invoiceType: "Fatura final",
    type: "FT",
    invoiceNo: "FT AMAT/2026/001",
    items: [],
    subtotal: 100000,
    taxRate: 0,
    taxAmount: 0,
    retentionAmount: 0,
    totalAmount: 100000,
    netTotal: 100000,
    status: "pago",
    createdAt: "2026-05-10T10:00:00Z",
    ...overrides,
  }) as Invoice;

const makeTx = (overrides: Partial<Transaction>): Transaction =>
  ({
    id: "tx-1",
    type: "expense",
    description: "Despesa teste",
    amount: 50000,
    date: "2026-05-10",
    category: "Serviços",
    status: "completed",
    ...overrides,
  }) as Transaction;

const makePayroll = (overrides: Partial<Payroll>): Payroll =>
  ({
    id: "pay-1",
    employeeId: "emp-1",
    employeeName: "Técnico 1",
    baseSalary: 150000,
    foodSubsidy: 0,
    transportSubsidy: 0,
    otherSubsidies: 0,
    revenueGenerated: 0,
    absences: 0,
    isPunctual: true,
    isParticipative: true,
    reportQuality: 5,
    bonusPercentage: 0,
    grossSalary: 150000,
    inssEmployee: 4500,
    taxableSalary: 145500,
    irt: 12000,
    netSalary: 133500,
    inssEmployer: 12000,
    month: "2026-05",
    createdAt: "2026-05-28T10:00:00Z",
    ...overrides,
  }) as Payroll;

describe("accountingFase1 — Apuramentos Fiscais & Balancete", () => {
  it("resolve períodos fiscais mensais, trimestrais e anuais e período anterior", () => {
    expect(matchesFiscalPeriod("2026-05-14", "2026-05")).toBe(true);
    expect(matchesFiscalPeriod("2026-05-14", "2026-Q2")).toBe(true);
    expect(matchesFiscalPeriod("2026-05-14", "2026-Q1")).toBe(false);
    expect(matchesFiscalPeriod("2026-05-14", "2026")).toBe(true);

    expect(getPreviousFiscalPeriod("2026-01")).toBe("2025-12");
    expect(getPreviousFiscalPeriod("2026-Q1")).toBe("2025-Q4");
    expect(getPreviousFiscalPeriod("2026")).toBe("2025");
    expect(getPreviousFiscalPeriod("todos")).toBeNull();
  });

  it("calcula IRT e INSS (3% + 8%) reais das folhas do período", () => {
    const payrolls = [
      makePayroll({ id: "p1", month: "2026-05", irt: 12000, inssEmployee: 4500, inssEmployer: 12000 }),
      makePayroll({ id: "p2", month: "2026-05", irt: 8000, inssEmployee: 3000, inssEmployer: 8000 }),
      makePayroll({ id: "p3", month: "2026-04", irt: 99999, inssEmployee: 9999, inssEmployer: 9999 }),
    ];

    const summary = computePayrollTaxSummary(payrolls, "2026-05");
    expect(summary.payrollCount).toBe(2);
    expect(summary.irtTotal).toBe(20000);
    expect(summary.inssEmployeeTotal).toBe(7500);
    expect(summary.inssEmployerTotal).toBe(20000);
    expect(summary.inssTotal).toBe(27500);
  });

  it("mantém Regime de Exclusão (0%) isento de IVA", () => {
    const company = makeCompany("exclusao");
    const vat = computeVatSummary(
      [makeInvoice({ totalAmount: 100000, taxAmount: 0 })],
      [makeTx({ amount: 50000, isIvaDeductible: true })],
      company,
      "2026-05",
    );
    expect(vat.isento).toBe(true);
    expect(vat.ivaLiquidado).toBe(0);
    expect(vat.ivaDedutivel).toBe(0);
  });

  it("apura IVA em Regime Geral extraindo IVA real dedutível, excluindo anuladas/proformas e comparando mês anterior", () => {
    const company = makeCompany("geral");
    const invoices = [
      // Abril (anterior): 100.000 + 14.000 IVA
      makeInvoice({
        id: "inv-abr",
        date: "2026-04-10",
        subtotal: 100000,
        taxRate: 14,
        taxAmount: 14000,
        totalAmount: 114000,
      }),
      // Maio: 200.000 + 28.000 IVA
      makeInvoice({
        id: "inv-mai",
        date: "2026-05-12",
        subtotal: 200000,
        taxRate: 14,
        taxAmount: 28000,
        totalAmount: 228000,
      }),
      // Nota de Crédito em Maio: -50.000 - 7.000 IVA
      makeInvoice({
        id: "inv-nc",
        invoiceType: "Nota de Crédito",
        type: "NC",
        date: "2026-05-15",
        subtotal: 50000,
        taxRate: 14,
        taxAmount: 7000,
        totalAmount: 57000,
      }),
      // Anulada & Proforma devem ser ignoradas
      makeInvoice({
        id: "inv-anulada",
        status: "anulado",
        date: "2026-05-16",
        subtotal: 500000,
        taxRate: 14,
        taxAmount: 70000,
        totalAmount: 570000,
      }),
      makeInvoice({
        id: "inv-pp",
        invoiceType: "Proforma",
        type: "PP",
        date: "2026-05-17",
        subtotal: 300000,
        taxRate: 14,
        taxAmount: 42000,
        totalAmount: 342000,
      }),
    ];

    const txs = [
      // Despesa com IVA dedutível (114.000 total -> 14.000 IVA incluído)
      makeTx({ id: "t1", date: "2026-05-11", amount: 114000, isIvaDeductible: true }),
      // Despesa NÃO dedutível
      makeTx({ id: "t2", date: "2026-05-12", amount: 100000, isIvaDeductible: false }),
      // Transferência interna deve ser ignorada
      makeTx({ id: "t3", date: "2026-05-13", type: "transfer_out", isInternalTransfer: true, amount: 500000, isIvaDeductible: true }),
    ];

    const vat = computeVatSummary(invoices, txs, company, "2026-05");
    expect(vat.isento).toBe(false);
    expect(vat.ivaLiquidado).toBeCloseTo(21000, 2); // 28000 - 7000
    expect(vat.ivaDedutivel).toBeCloseTo(14000, 2); // 114000 - 114000/1.14
    expect(vat.ivaAEntregar).toBeCloseTo(7000, 2);
    expect(vat.previousPeriod).toBe("2026-04");
    expect(vat.previousSaldo).toBeCloseTo(14000, 2);
    expect(vat.deltaPct).toBeCloseTo(-50, 2); // (7000 - 14000)/14000 = -50%
  });

  it("separa Retenções Sofridas (35.3) de Retenções a Terceiros (35.4) e apura Imposto de Selo (1%) por período", () => {
    const invoices = [
      makeInvoice({ id: "i1", date: "2026-05-05", totalAmount: 100000, retentionAmount: 6500, status: "pago" }),
      makeInvoice({ id: "i2", date: "2026-04-05", totalAmount: 200000, retentionAmount: 13000, status: "pago" }),
      makeInvoice({ id: "i3", date: "2026-05-08", invoiceType: "Proforma", type: "PP", totalAmount: 500000, status: "pendente" }),
    ];
    const txs = [
      makeTx({ id: "tx-exp", type: "expense", date: "2026-05-12", amount: 100000, isRetentionApplied: true, retentionAmount: 6500 }),
      makeTx({ id: "tx-rent", type: "expense", date: "2026-05-01", category: "Aluguel / Renda", expenseType: "aluguel", amount: 250000 }),
      // Recebimento avulso em Maio sem fatura
      makeTx({ id: "tx-inc", type: "income", date: "2026-05-20", amount: 50000 }),
    ];

    const ret = computeWithholdingSummary(invoices, txs, "2026-05");
    expect(ret.retencoesSofridas).toBe(6500);
    expect(ret.retencoesATerceiros).toBe(6500);

    const selo = computeStampDutySummary(invoices, txs, "2026-05");
    expect(selo.baseIncidencia).toBe(150000); // 100000 fatura paga + 50000 recebimento avulso
    expect(selo.impostoAPagar).toBeCloseTo(1500, 2);
    expect(selo.documentCount).toBe(2);

    expect(detectPeriodRentExpenses(txs, "2026-05")).toBe(250000);
  });

  it("mantém equilíbrio de Partida Dobrada (Débito == Crédito) no Balancete e ignora anuladas/proformas", () => {
    const company = makeCompany("exclusao");
    const invoices = [
      makeInvoice({ id: "i1", date: "2026-05-10", totalAmount: 100000, netTotal: 100000, retentionAmount: 6500, status: "pago" }),
      makeInvoice({ id: "i-anulada", date: "2026-05-11", totalAmount: 999999, netTotal: 999999, status: "anulado" }),
      makeInvoice({ id: "i-pp", invoiceType: "Proforma", type: "PP", date: "2026-05-12", totalAmount: 888888, status: "pendente" }),
    ];
    const txs = [
      makeTx({ id: "e1", type: "expense", date: "2026-05-15", amount: 40000, category: "Fornecimentos", isIvaDeductible: false }),
      makeTx({ id: "sim", type: "expense", date: "2026-05-16", amount: 777777, isSimulated: true }),
    ];
    const payrolls = [makePayroll({ id: "p1", month: "2026-05" })];

    const tb = computeTrialBalance(invoices, txs, payrolls, company, "2026-05");
    expect(tb.totals.periodDebit).toBeCloseTo(tb.totals.periodCredit, 2);
    expect(tb.totals.saldoAcumuladoDevedor).toBeCloseTo(tb.totals.saldoAcumuladoCredor, 2);

    const row72 = tb.rows.find((r) => r.code === "72");
    expect(row72?.periodCredit).toBe(100000); // Não incluiu anulada nem proforma
  });

  it("anula a contrapartida (sourceType reversal) de lançamento manual anulado no Balancete", () => {
    const company = makeCompany("exclusao");
    const journalEntries: JournalEntry[] = [
      {
        id: "je_orig",
        entryNumber: "LC-202612-0001",
        date: "2026-12-15",
        period: "2026-12",
        description: "Receita manual lançada por engano",
        documentRef: "MAN-1",
        sourceType: "manual",
        status: "anulado",
        lines: [
          { accountCode: "43", accountName: "Depósitos à Ordem", debit: 150000, credit: 0 },
          { accountCode: "72", accountName: "Prestações de Serviços", debit: 0, credit: 150000 },
        ],
        totalDebit: 150000,
        totalCredit: 150000,
        isAutomatic: false,
      },
      {
        id: "je_rev",
        entryNumber: "LC-202612-0002",
        date: "2026-12-16",
        period: "2026-12",
        description: "[ESTORNO] Receita manual lançada por engano",
        documentRef: "EST-MAN-1",
        sourceType: "reversal",
        reversalOfId: "je_orig",
        status: "posted",
        lines: [
          { accountCode: "72", accountName: "Prestações de Serviços", debit: 150000, credit: 0 },
          { accountCode: "43", accountName: "Depósitos à Ordem", debit: 0, credit: 150000 },
        ],
        totalDebit: 150000,
        totalCredit: 150000,
        isAutomatic: false,
      },
    ];

    const tb = computeTrialBalance([], [], [], company, "2026-12", [], journalEntries);
    expect(tb.totals.periodDebit).toBe(0);
    expect(tb.totals.periodCredit).toBe(0);
    const row72 = tb.rows.find((r) => r.code === "72");
    expect(row72?.periodDebit ?? 0).toBe(0);
    expect(row72?.periodCredit ?? 0).toBe(0);
  });

  it("escapa caracteres XML no SAF-T AO e respeita TaxPointDate e datas do cabeçalho", () => {
    const xml = generateSAFT(
      [
        {
          id: "inv-xml",
          invoiceNo: "FT AMAT/2026/010",
          invoiceType: "FT",
          date: "2026-05-18",
          status: "pago",
          netTotal: 10000,
          taxAmount: 700,
          totalAmount: 10700,
          clientId: "c1",
          clientName: "João & Filhos <Lda>",
          items: [{ id: "p1", name: "Peças & Serviços", quantity: 1, price: 10000, taxRate: 7 }],
        },
      ],
      [{ id: "c1", name: "João & Filhos <Lda>", nif: "5000000001", address: "Rua A & B", city: "Luanda" }],
      { companyName: "AmaTec & Tech", nif: "5001399837", address: "Luanda", city: "Luanda" },
      "2026-05-01",
      "2026-05-31",
    );

    expect(xml).toContain("<CompanyName>AmaTec &amp; Tech</CompanyName>");
    expect(xml).toContain("<CompanyName>João &amp; Filhos &lt;Lda&gt;</CompanyName>");
    expect(xml).toContain("<ProductDescription>Peças &amp; Serviços</ProductDescription>");
    expect(xml).toContain("<TaxPointDate>2026-05-18</TaxPointDate>");
    expect(xml).toContain("<StartDate>2026-05-01</StartDate>");
    expect(xml).toContain("<EndDate>2026-05-31</EndDate>");
    expect(xml).toContain("<TaxCode>RED</TaxCode>");
    expect(xml).toContain("<TaxPercentage>7.00</TaxPercentage>");
  });
});
