import { describe, expect, it } from "vitest";
import {
  aggregateProfitabilityByCategory,
  aggregateProfitabilityByClient,
  aggregateProfitabilityByMonth,
  aggregateProfitabilityByOS,
  aggregateProfitabilityByTechnician,
  calculateOSPartsAcquisitionCosts,
  calculateOSProfitability,
  getProfitabilityAlerts,
  summarizeProfitability,
} from "../osProfitability";
import type { Client, Employee, Invoice, ServiceOrder, StockItem, Transaction } from "../../types";

const stockSample: StockItem[] = [
  {
    id: "part_new",
    name: "Placa Inverter",
    brand: "LG",
    type: "Componente",
    quantity: 4,
    minQuantity: 1,
    purchasePrice: 12000,
    sellingPrice: 25000,
    itemType: "part",
    conditionClass: "novo",
  },
  {
    id: "part_used",
    name: "Compressor Usado",
    brand: "Samsung",
    type: "Peça",
    quantity: 2,
    minQuantity: 1,
    purchasePrice: 15000,
    sellingPrice: 30000,
    itemType: "part",
    conditionClass: "usado",
  },
  {
    id: "part_rec",
    name: "Fonte Recuperada",
    brand: "Universal",
    type: "Sucata",
    quantity: 3,
    minQuantity: 1,
    purchasePrice: 4000,
    sellingPrice: 14000,
    itemType: "scrap",
  },
];

const makeOrder = (overrides: Partial<ServiceOrder> = {}): ServiceOrder => ({
  id: "os_1",
  osNumber: "OS-2026/001",
  clientId: "cli_1",
  clientName: "Empresa Alfa",
  equipmentType: "Ar Condicionado",
  brand: "LG",
  model: "Dual Inverter",
  serialNumber: "SN001",
  equipmentCondition: "Usado",
  reportedDefect: "Não refrigera",
  partsUsed: [],
  technician: "Emanuel",
  cost: 0,
  priceCharged: 100000,
  status: "entrega",
  createdAt: "2026-04-10T10:00:00.000Z",
  updatedAt: "2026-04-12T10:00:00.000Z",
  ...overrides,
});

describe("Pilar 1 — Centro de Rentabilidade por OS", () => {
  it("calcula o custo real de aquisição das peças (não o preço de venda) por classe de condição", () => {
    const order = makeOrder({
      partsUsed: [
        { partId: "part_new", name: "Placa Inverter", quantity: 2, price: 25000 },
        { partId: "part_used", name: "Compressor Usado", quantity: 1, price: 30000 },
        { partId: "part_rec", name: "Fonte Recuperada", quantity: 1, price: 14000 },
      ],
    });

    const parts = calculateOSPartsAcquisitionCosts(order, stockSample);
    expect(parts.partsCostNew).toBe(24000); // 2 * 12000
    expect(parts.partsCostUsed).toBe(15000); // 1 * 15000
    expect(parts.partsCostRecovered).toBe(4000); // 1 * 4000
    expect(parts.totalAcquisitionCost).toBe(43000);
    expect(parts.totalSellingPrice).toBe(94000);
  });

  it("prioriza o snapshot acquisitionCost mesmo se o preço no stock mudar posteriormente", () => {
    const order = makeOrder({
      partsUsed: [
        {
          partId: "part_new",
          name: "Placa Inverter",
          quantity: 1,
          price: 25000,
          acquisitionCost: 9500,
          conditionClass: "novo",
        },
      ],
    });

    const parts = calculateOSPartsAcquisitionCosts(order, stockSample);
    expect(parts.partsCostNew).toBe(9500);
  });

  it("calcula receita líquida (regime 0% IVA), margem de contribuição, rateio indirecto e resultado operacional", () => {
    const order = makeOrder({
      priceCharged: 120000,
      originalBudget: 110000,
      estimatedInternalCost: 50000,
      partsUsed: [{ partId: "part_new", name: "Placa Inverter", quantity: 1, price: 25000 }],
      costBreakdown: {
        laborCost: 15000,
        transportCost: 3000,
        travelCost: 2000,
        consumablesCost: 1500,
        externalServicesCost: 5000,
        otherDirectCost: 500,
      },
      indirectBreakdown: {
        energy: 2000,
        rent: 3000,
        equipmentDepreciation: 1000,
        administrative: 1000,
      },
    });

    const m = calculateOSProfitability(order, { stock: stockSample });
    // Variable direct: parts(12000) + transport(3000) + travel(2000) + consumables(1500) + external(5000) + other(500) = 24000
    expect(m.directCosts.variableDirectCost).toBe(24000);
    // Total direct: labor(15000) + 24000 = 39000
    expect(m.directCosts.totalDirectCost).toBe(39000);
    // Indirect: 2000 + 3000 + 1000 + 1000 = 7000
    expect(m.indirectCosts.totalIndirectCost).toBe(7000);
    expect(m.totalCost).toBe(46000);
    // 0% IVA regime => netRevenue = 120000
    expect(m.netRevenue).toBe(120000);
    expect(m.contributionMargin).toBe(96000); // 120000 - 24000
    expect(m.operatingResult).toBe(74000); // 120000 - 46000
    expect(m.marginPercent).toBeCloseTo(61.666, 2);
    expect(m.budgetComparison.revenueVariance).toBe(10000); // 120000 - 110000
    expect(m.budgetComparison.costVariance).toBe(-4000); // 46000 - 50000
    expect(m.isLoss).toBe(false);
  });

  it("separa valor faturado (excluindo proformas e anuladas) de valor efectivamente recebido sem duplicação", () => {
    const order = makeOrder({ id: "os_fin", priceCharged: 100000 });
    const invoices: Invoice[] = [
      {
        id: "inv_pf",
        clientId: "cli_1",
        clientName: "Empresa Alfa",
        serviceOrderId: "os_fin",
        date: "2026-04-10",
        dueDate: "2026-04-15",
        status: "pendente",
        subtotal: 100000,
        taxAmount: 0,
        discountAmount: 0,
        retentionAmount: 0,
        stampTaxAmount: 0,
        totalAmount: 100000,
        netTotal: 100000,
        items: [],
        createdAt: "2026-04-10",
        updatedAt: "2026-04-10",
        invoiceType: "Pro forma",
        invoiceNo: "PF 2026/1",
        systemEntryDate: "2026-04-10",
      },
      {
        id: "inv_annulled",
        clientId: "cli_1",
        clientName: "Empresa Alfa",
        serviceOrderId: "os_fin",
        date: "2026-04-10",
        dueDate: "2026-04-15",
        status: "anulado",
        subtotal: 100000,
        taxAmount: 0,
        discountAmount: 0,
        retentionAmount: 0,
        stampTaxAmount: 0,
        totalAmount: 100000,
        netTotal: 100000,
        items: [],
        createdAt: "2026-04-10",
        updatedAt: "2026-04-10",
        invoiceType: "Fatura final",
        invoiceNo: "FT 2026/1",
        systemEntryDate: "2026-04-10",
      },
      {
        id: "inv_real",
        clientId: "cli_1",
        clientName: "Empresa Alfa",
        serviceOrderId: "os_fin",
        date: "2026-04-11",
        dueDate: "2026-04-20",
        status: "parcialmente_paga",
        paidAmount: 60000,
        subtotal: 100000,
        taxAmount: 0,
        discountAmount: 0,
        retentionAmount: 0,
        stampTaxAmount: 0,
        totalAmount: 100000,
        netTotal: 100000,
        items: [],
        createdAt: "2026-04-11",
        updatedAt: "2026-04-11",
        invoiceType: "Fatura final",
        invoiceNo: "FT 2026/2",
        systemEntryDate: "2026-04-11",
      },
    ];
    const transactions: Transaction[] = [
      {
        id: "tx_1",
        type: "income",
        description: "Pagamento parcial FT 2026/2",
        amount: 60000,
        date: "2026-04-11",
        category: "Serviços",
        invoiceId: "inv_real",
        serviceOrderId: "os_fin",
        status: "completed",
      },
      {
        id: "tx_internal",
        type: "income",
        description: "Transferência interna",
        amount: 60000,
        date: "2026-04-11",
        category: "Transferência",
        serviceOrderId: "os_fin",
        isInternalTransfer: true,
      },
    ];

    const m = calculateOSProfitability(order, { invoices, transactions });
    expect(m.invoicedAmount).toBe(100000);
    expect(m.receivedAmount).toBe(60000); // Not 120000 (no double count with invoice + internal excluded)
    expect(m.pendingReceivableAmount).toBe(40000);
  });

  it("rateia rentabilidade por técnico sem duplicar totais em equipas partilhadas e detecta OS em prejuízo", () => {
    const orders: ServiceOrder[] = [
      makeOrder({
        id: "os_shared",
        priceCharged: 100000,
        costBreakdown: { laborCost: 20000 },
        team: [
          { id: "emp_1", name: "Emanuel", role: "principal", percentage: 70 },
          { id: "emp_2", name: "Pedro", role: "assistente", percentage: 30 },
        ],
        createdAt: "2026-04-05T09:00:00.000Z",
      }),
      makeOrder({
        id: "os_loss",
        clientId: "cli_2",
        clientName: "Cliente Beta",
        equipmentType: "TV",
        priceCharged: 20000,
        costBreakdown: { laborCost: 15000, externalServicesCost: 12000 },
        team: [{ id: "emp_2", name: "Pedro", role: "principal", percentage: 100 }],
        createdAt: "2026-05-05T09:00:00.000Z",
      }),
      makeOrder({
        id: "os_fake",
        isTestData: true,
        priceCharged: 999999,
      }),
    ];

    const employees: Employee[] = [
      { id: "emp_1", name: "Emanuel", role: "tecnico", function: "Técnico", status: "active", createdAt: "2025-01-01" },
      { id: "emp_2", name: "Pedro", role: "tecnico", function: "Técnico", status: "active", createdAt: "2025-01-01" },
    ];
    const clients: Client[] = [
      {
        id: "cli_1",
        name: "Empresa Alfa",
        phone: "923000001",
        whatsapp: "923000001",
        nif: "500000001",
        clientType: "empresa",
        province: "Luanda",
        neighborhood: "Maianga",
        address: "Rua 1",
        email: "",
        createdAt: "2025-01-01",
      },
      {
        id: "cli_2",
        name: "Cliente Beta",
        phone: "923000002",
        whatsapp: "923000002",
        nif: "999999999",
        clientType: "singular",
        province: "Luanda",
        neighborhood: "Talatona",
        address: "Rua 2",
        email: "",
        createdAt: "2025-01-01",
      },
    ];

    const list = aggregateProfitabilityByOS(orders, { clients });
    expect(list).toHaveLength(2); // Excludes isTestData

    const summary = summarizeProfitability(list);
    expect(summary.totalNetRevenue).toBe(120000);
    expect(summary.totalCost).toBe(47000);
    expect(summary.totalOperatingResult).toBe(73000);
    expect(summary.lossOrdersCount).toBe(1);

    const byTech = aggregateProfitabilityByTechnician(list, employees);
    const totalTechResult = byTech.reduce((s, t) => s + t.operatingResult, 0);
    // Sum of prorated technician operating results equals exact company total!
    expect(totalTechResult).toBeCloseTo(summary.totalOperatingResult, 4);

    const alerts = getProfitabilityAlerts(list);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].orderId).toBe("os_loss");
    expect(alerts[0].isLoss).toBe(true);

    expect(aggregateProfitabilityByCategory(list)).toHaveLength(2);
    expect(aggregateProfitabilityByClient(list)).toHaveLength(2);
    expect(aggregateProfitabilityByMonth(list).map((m) => m.key)).toEqual(["2026-04", "2026-05"]);
  });
});
