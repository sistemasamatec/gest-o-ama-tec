import { describe, expect, it } from "vitest";
import type {
  CommissionRule,
  Employee,
  ServiceOrder,
  ToolAssignment,
} from "../../types";
import {
  calculateTechnicianCommissions,
  computeTechnicianProductivity,
  getNormalizedTeamAllocations,
} from "../technicianProductivity";

function makeOrder(over: Partial<ServiceOrder> = {}): ServiceOrder {
  return {
    id: "os_1",
    osNumber: "OS-001",
    clientId: "cli_1",
    clientName: "Cliente Teste",
    equipmentType: "Portátil",
    brand: "HP",
    model: "ProBook",
    serialNumber: "SN1",
    equipmentCondition: "Bom",
    reportedDefect: "Sem imagem",
    partsUsed: [],
    technician: "Emanuel Morais",
    cost: 0,
    priceCharged: 100000,
    status: "entregue",
    createdAt: "2026-11-01T08:00:00.000Z",
    updatedAt: "2026-11-01T12:00:00.000Z",
    ...over,
  };
}

const EMPLOYEES: Employee[] = [
  {
    id: "emp_1",
    name: "Emanuel Morais",
    role: "tecnico",
    function: "Técnico Sénior",
    status: "active",
    createdAt: "2025-01-01T00:00:00.000Z",
  },
  {
    id: "emp_2",
    name: "Pedro Lopes",
    role: "tecnico",
    function: "Técnico Júnior",
    status: "active",
    createdAt: "2025-01-01T00:00:00.000Z",
  },
];

describe("technicianProductivity & commissions engine", () => {
  it("normalizes over-100% team allocations ([60, 60] -> 50/50) and falls back 70/30 for primary+secondary", () => {
    const overAllocated = makeOrder({
      team: [
        { id: "emp_1", name: "Emanuel Morais", role: "Principal", percentage: 60 },
        { id: "emp_2", name: "Pedro Lopes", role: "Auxiliar", percentage: 60 },
      ],
    });
    const norm = getNormalizedTeamAllocations(overAllocated, EMPLOYEES);
    expect(norm.map((a) => a.participationPercentage)).toEqual([50, 50]);
    expect(norm.reduce((s, a) => s + a.shareRatio, 0)).toBeCloseTo(1, 5);

    const legacyDual = makeOrder({
      team: undefined,
      technician: "Emanuel Morais",
      secondaryTechnician: "Pedro Lopes",
    });
    const normDual = getNormalizedTeamAllocations(legacyDual, EMPLOYEES);
    expect(normDual.map((a) => a.participationPercentage)).toEqual([70, 30]);
  });

  it("prorates revenue and operating profit without double counting across collaborators", () => {
    const sharedOrder = makeOrder({
      id: "os_shared",
      priceCharged: 100000,
      costBreakdown: { laborCost: 20000, transportCost: 10000 }, // total cost = 30k, profit = 70k
      team: [
        { id: "emp_1", name: "Emanuel Morais", role: "Principal", percentage: 60 },
        { id: "emp_2", name: "Pedro Lopes", role: "Auxiliar", percentage: 60 },
      ],
    });

    const stats = computeTechnicianProductivity({
      orders: [sharedOrder],
      employees: EMPLOYEES,
    });

    const totalRevenue = stats.reduce((s, t) => s + t.revenueGenerated, 0);
    const totalProfit = stats.reduce((s, t) => s + t.operatingProfitGenerated, 0);

    expect(totalRevenue).toBeCloseTo(100000, 2);
    expect(totalProfit).toBeCloseTo(70000, 2);
    expect(stats.find((s) => s.technicianId === "emp_1")?.operatingProfitGenerated).toBeCloseTo(
      35000,
      2,
    );
    expect(stats.find((s) => s.technicianId === "emp_2")?.operatingProfitGenerated).toBeCloseTo(
      35000,
      2,
    );
  });

  it("computes FTF, recurrence, diagnosis/repair times, overdue count, and active tools from real records", () => {
    const orders: ServiceOrder[] = [
      makeOrder({
        id: "os_a",
        status: "entregue",
        qcPassed: true,
        checkInAt: "2026-11-10T09:00:00.000Z",
        diagnosisCompletedAt: "2026-11-10T09:45:00.000Z",
        checkOutAt: "2026-11-10T11:30:00.000Z",
        expectedCompletionDate: "2026-11-10T12:00:00.000Z",
        clientRating: 5,
        procedureComplianceScore: 5,
        reportOrganizationScore: 4,
      }),
      makeOrder({
        id: "os_b",
        status: "entregue",
        isWarrantyReturn: true,
        qcPassed: true,
        checkInAt: "2026-11-11T09:00:00.000Z",
        diagnosisCompletedAt: "2026-11-11T09:15:00.000Z",
        checkOutAt: "2026-11-11T10:30:00.000Z",
        expectedCompletionDate: "2026-11-11T10:00:00.000Z",
        clientRating: 3,
      }),
      makeOrder({
        id: "os_c",
        status: "reparacao",
        expectedCompletionDate: "2026-11-05T18:00:00.000Z",
      }),
      makeOrder({
        id: "os_sim",
        isSimulated: true,
        priceCharged: 9999999,
      }),
    ];

    const tools: ToolAssignment[] = [
      {
        id: "ta_1",
        itemId: "inv_1",
        itemCode: "TL-1",
        itemName: "Multímetro Fluke",
        assignedToId: "emp_1",
        assignedToName: "Emanuel Morais",
        assignedToType: "tecnico",
        quantity: 2,
        deliveryDate: "2026-10-01",
        deliveredBy: "u1",
        deliveredByName: "Gestor",
        status: "active",
        createdAt: "2026-10-01T08:00:00.000Z",
      },
    ];

    const stats = computeTechnicianProductivity({
      orders,
      employees: EMPLOYEES,
      toolAssignments: tools,
      now: new Date("2026-11-12T12:00:00.000Z"),
    });

    const emanuel = stats.find((s) => s.technicianId === "emp_1")!;
    expect(emanuel.assignedCount).toBe(3); // excludes isSimulated
    expect(emanuel.completedCount).toBe(2);
    expect(emanuel.inProgressCount).toBe(1);
    expect(emanuel.overdueCount).toBe(1);
    expect(emanuel.firstTimeFixCount).toBe(1);
    expect(emanuel.firstTimeFixRatePct).toBe(50);
    expect(emanuel.recurrenceRatePct).toBe(50);
    expect(emanuel.avgDiagnosisMinutes).toBe(30); // avg(45, 15)
    expect(emanuel.avgRepairMinutes).toBe(120); // avg(150, 90)
    expect(emanuel.punctualityRatePct).toBeCloseTo(33.3, 1); // 1 of 3 on time (os_a on time, os_b late, os_c overdue)
    expect(emanuel.avgClientRating).toBe(4);
    expect(emanuel.activeToolsCount).toBe(2);
  });

  it("evaluates configurable commission rules idempotently and never generates negative commission on loss-making OS", () => {
    const profitableOS = makeOrder({
      id: "os_profit",
      osNumber: "OS-101",
      priceCharged: 100000,
      costBreakdown: { laborCost: 20000, partsCostNew: 20000 }, // operating profit = 60,000
      team: [
        { id: "emp_1", name: "Emanuel Morais", role: "Principal", percentage: 75 },
        { id: "emp_2", name: "Pedro Lopes", role: "Auxiliar", percentage: 25 },
      ],
    });

    const lossOS = makeOrder({
      id: "os_loss",
      osNumber: "OS-102",
      priceCharged: 10000,
      costBreakdown: { laborCost: 15000, partsCostNew: 20000 }, // operating profit = -25,000
      technician: "Emanuel Morais",
    });

    const rules: CommissionRule[] = [
      {
        id: "rule_profit_10",
        name: "10% sobre Lucro",
        type: "participation",
        calculationBase: "operating_profit",
        percentage: 10,
        active: true,
        createdAt: "2026-11-01T00:00:00.000Z",
      },
      {
        id: "rule_labor_5",
        name: "5% Mão de Obra",
        type: "per_service",
        calculationBase: "labor_cost",
        percentage: 5,
        active: true,
        createdAt: "2026-11-01T00:00:00.000Z",
      },
    ];

    const entries = calculateTechnicianCommissions({
      orders: [profitableOS, lossOS],
      rules,
      employees: EMPLOYEES,
    });

    // Loss OS profit rule must yield 0 (never negative)
    const lossProfitEntry = entries.find(
      (e) => e.serviceOrderId === "os_loss" && e.ruleId === "rule_profit_10",
    );
    expect(lossProfitEntry?.commissionAmount).toBe(0);
    expect(lossProfitEntry?.id).toBe("comm_os_loss_rule_profit_10_emp_1");

    // Profitable OS 10% on 60,000 split 75/25 => 4,500 and 1,500 (total 6,000, zero duplication)
    const e1 = entries.find(
      (e) => e.serviceOrderId === "os_profit" && e.ruleId === "rule_profit_10" && e.technicianId === "emp_1",
    );
    const e2 = entries.find(
      (e) => e.serviceOrderId === "os_profit" && e.ruleId === "rule_profit_10" && e.technicianId === "emp_2",
    );
    expect(e1?.commissionAmount).toBe(4500);
    expect(e2?.commissionAmount).toBe(1500);
    expect(entries.every((e) => e.commissionAmount >= 0)).toBe(true);
  });
});
