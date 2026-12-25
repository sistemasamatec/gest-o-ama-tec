import { describe, expect, it } from "vitest";
import { escapeHtml, escapeXml, safeHttpUrl } from "../../../server/lib/htmlUtils";
import { verifyMagicBytes } from "../../../server/lib/files/fileRoutes";
import { generateSAFT } from "../saftExport";
import { computeExecutiveSummaryKPIs, buildExpenseCategoryBreakdown, computePaymentChannelSummaries } from "../financeAnalytics";
import { computeTrialBalance } from "../accountingFase1";
import { gatherEmployeeMonthInputs, computeMonthlyFiscalSummary } from "../payrollEngine";
import { calculateVacationBalance } from "../hrManagement";
import { TARGET_TEST_COLLECTIONS } from "../testDataPurge";
import { syncService } from "../SyncService";
import type { CompanyInfo, Employee, Invoice, LeaveRequest, Payroll, Transaction } from "../../types";

describe("Regressão Auditoria Integral 2026 — Segurança", () => {
  it("escapa HTML e XML e bloqueia esquemas javascript: em URLs", () => {
    expect(escapeHtml(`<script>alert("x")</script>`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
    expect(escapeXml(`A & B <C> "D" 'E'`)).toBe("A &amp; B &lt;C&gt; &quot;D&quot; &apos;E&apos;");
    expect(safeHttpUrl("javascript:alert(1)")).toBe("");
    expect(safeHttpUrl("https://exemplo.ao/parceiro")).toBe("https://exemplo.ao/parceiro");
  });

  it("valida magic bytes contra MIME declarado", () => {
    expect(verifyMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg")).toBe(true);
    expect(verifyMagicBytes(Buffer.from("<html>xss</html>"), "image/jpeg")).toBe(false);
    expect(verifyMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png")).toBe(true);
    expect(verifyMagicBytes(Buffer.from("%PDF-1.7"), "application/pdf")).toBe(true);
    expect(verifyMagicBytes(Buffer.from("PK\x03\x04"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe(true);
  });

  it("protege faturas fiscais e logs de auditoria da purga automática", () => {
    expect(TARGET_TEST_COLLECTIONS).not.toContain("invoices");
    expect(TARGET_TEST_COLLECTIONS).not.toContain("audit_logs");
  });

  it("recusa falsa encriptação Base64 em SyncService.encryptLocalData", async () => {
    await expect(syncService.encryptLocalData({ secret: "123" })).rejects.toThrow();
  });
});

describe("Regressão Auditoria Integral 2026 — Contabilidade e SAF-T", () => {
  it("calcula transfersTotal positivo mesmo quando transfer_out é gravado negativo", () => {
    const txs = [
      { id: "t1", type: "transfer_out", amount: -80000, date: "2026-06-10", status: "completed", isInternalTransfer: true },
      { id: "t2", type: "transfer_in", amount: 80000, date: "2026-06-10", status: "completed", isInternalTransfer: true },
      { id: "t3", type: "despesa", amount: -25000, category: "Energia", date: "2026-06-11", status: "completed", paymentMethod: "Transferência" },
    ] as unknown as Transaction[];

    const kpis = computeExecutiveSummaryKPIs(txs, [], undefined, new Date("2026-06-15"));
    expect(kpis.transfersCount).toBe(1);
    expect(kpis.transfersTotal).toBe(80000);

    const breakdown = buildExpenseCategoryBreakdown(txs);
    expect(breakdown).toHaveLength(1);
    expect(breakdown[0].value).toBe(25000);

    const channels = computePaymentChannelSummaries(txs);
    const bank = channels.find((c) => c.id === "transferencia");
    expect(bank?.expense).toBe(25000);
  });

  it("não duplica receita em pagamentos parciais de fatura pendente no Balancete", () => {
    const company = { taxRegime: "exclusao" } as CompanyInfo;
    const invoices = [
      {
        id: "inv-parcial",
        invoiceNumber: "FT 2026/0010",
        type: "FT",
        date: "2026-06-05",
        totalAmount: 100000,
        taxAmount: 0,
        retentionAmount: 0,
        status: "pago_parcial",
      },
    ] as unknown as Invoice[];
    const txs = [
      {
        id: "tx-parcial",
        type: "income",
        amount: 40000,
        invoiceId: "inv-parcial",
        date: "2026-06-10",
        status: "completed",
      },
    ] as unknown as Transaction[];

    const tb = computeTrialBalance(invoices, txs, [], company, "2026-06");
    const row72 = tb.rows.find((r) => r.code === "72");
    const row31 = tb.rows.find((r) => r.code === "31");
    expect(row72?.periodCredit).toBe(100000);
    expect(row31?.periodCredit).toBe(40000);
    expect(tb.totals.periodDebit).toBeCloseTo(tb.totals.periodCredit, 2);
  });

  it("filtra período, exclui CI/rascunhos e usa UTF-8 no SAF-T AO", () => {
    const xml = generateSAFT(
      [
        { id: "1", invoiceType: "FT", date: "2026-06-10", status: "pago", netTotal: 10000, totalAmount: 10000, items: [{ id: "p1", name: "Serv", quantity: 1, price: 12000, discount: 2000, taxRate: 0 }] },
        { id: "2", invoiceType: "Cancelamento Interno", date: "2026-06-11", status: "anulado", netTotal: 5000, totalAmount: 5000, items: [] },
        { id: "3", invoiceType: "FT", date: "2026-06-12", status: "rascunho", netTotal: 3000, totalAmount: 3000, items: [] },
        { id: "4", invoiceType: "FT", date: "2026-05-01", status: "pago", netTotal: 9999, totalAmount: 9999, items: [] },
      ],
      [],
      { companyName: "AmaTec", nif: "5001399837", address: "Luanda", city: "Luanda" },
      "2026-06-01",
      "2026-06-30",
    );

    expect(xml).toContain('encoding="UTF-8"');
    expect(xml).toContain("<NumberOfEntries>1</NumberOfEntries>");
    expect(xml).toContain("<CreditAmount>10000.00</CreditAmount>");
    expect(xml).toContain("<SettlementAmount>2000.00</SettlementAmount>");
    expect(xml).not.toContain("9999.00");
  });
});

describe("Regressão Auditoria Integral 2026 — RH e Férias", () => {
  it("não atribui bónus automáticos de assiduidade quando não existem registos de ponto", () => {
    const emp = { id: "e1", name: "Ana Silva", baseSalary: 150000 } as Employee;
    const gathered = gatherEmployeeMonthInputs({ employee: emp, monthStr: "2026-06", attendance: [] });
    expect(gathered.isPunctual).toBe(false);
    expect(gathered.isParticipative).toBe(false);
  });

  it("exclui rascunhos e anulados do resumo fiscal mensal de salários", () => {
    const payrolls = [
      { id: "p1", month: "2026-06", status: "aprovado", grossSalary: 200000, netSalary: 170000, irt: 20000, inssEmployee: 6000, inssEmployer: 16000, commissionAmount: 0 },
      { id: "p2", month: "2026-06", status: "rascunho", grossSalary: 500000, netSalary: 400000, irt: 50000, inssEmployee: 15000, inssEmployer: 40000, commissionAmount: 0 },
      { id: "p3", month: "2026-06", status: "anulado", grossSalary: 300000, netSalary: 250000, irt: 30000, inssEmployee: 9000, inssEmployer: 24000, commissionAmount: 0 },
    ] as Payroll[];

    const summary = computeMonthlyFiscalSummary(payrolls, "2026-06");
    expect(summary.count).toBe(1);
    expect(summary.totalGross).toBe(200000);
  });

  it("não duplica dias úteis de férias que atravessam a passagem de ano", () => {
    const emp = { id: "e1", name: "João Paulo", annualVacationDays: 22 } as Employee;
    const leaves = [
      { id: "l1", employeeId: "e1", type: "vacation", status: "approved", startDate: "2026-12-28", endDate: "2027-01-05" },
    ] as LeaveRequest[];

    const bal2026 = calculateVacationBalance(emp, leaves, 2026);
    const bal2027 = calculateVacationBalance(emp, leaves, 2027);
    // 2026: 28, 29, 30, 31 (Seg–Qui = 4 dias úteis)
    // 2027: 1 (Sex), 4 (Seg), 5 (Ter) = 3 dias úteis
    expect(bal2026.usedDays).toBe(4);
    expect(bal2027.usedDays).toBe(3);
  });
});
