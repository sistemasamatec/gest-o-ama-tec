import { describe, expect, it } from "vitest";
import {
  buildPreventiveIdempotencyKey,
  calculateContractKPIs,
  calculateNextMaintenanceDate,
  evaluatePreventiveAlerts,
  planContractSchedules,
} from "../preventiveMaintenance";
import type {
  Equipment,
  MaintenanceContract,
  PreventiveMaintenanceTask,
  ServiceOrder,
} from "../../types";

const sampleEquipment: Equipment[] = [
  {
    id: "eq_1",
    clientId: "cli_1",
    type: "Ar Condicionado",
    brand: "LG",
    model: "Inverter 24k",
    serialNumber: "SN-AC-01",
    condition: "Bom",
    repairHistory: [],
  },
];

const sampleContract: MaintenanceContract = {
  id: "ctr_1",
  contractNumber: "CTR-2026/0001",
  title: "Contrato Climatização Sede",
  clientId: "cli_1",
  clientName: "Banco Sol",
  equipmentIds: ["eq_1"],
  frequency: "monthly",
  startDate: "2026-04-01",
  endDate: "2026-12-31",
  monthlyValue: 50000,
  annualValue: 600000,
  checklistTemplate: ["Limpeza filtros", "Teste pressão"],
  status: "active",
  createdAt: "2026-04-01T09:00:00.000Z",
  updatedAt: "2026-04-01T09:00:00.000Z",
};

describe("Pilar 2 — Manutenção Preventiva e Contratos", () => {
  it("calcula próximas datas para todas as periodicidades com ajuste de fim de mês", () => {
    expect(calculateNextMaintenanceDate("2026-01-31", "monthly")).toBe("2026-02-28");
    expect(calculateNextMaintenanceDate("2026-01-15", "quarterly")).toBe("2026-04-15");
    expect(calculateNextMaintenanceDate("2026-01-15", "semiannual")).toBe("2026-07-15");
    expect(calculateNextMaintenanceDate("2026-01-15", "annual")).toBe("2027-01-15");
    expect(calculateNextMaintenanceDate("2026-04-01", "custom", 14)).toBe("2026-04-15");
  });

  it("gera planeamento trimestral sem duplicar tarefas existentes (idempotência)", () => {
    const firstPass = planContractSchedules(
      sampleContract,
      [],
      sampleEquipment,
      "2026-04-05",
      3,
    );
    expect(firstPass.length).toBeGreaterThanOrEqual(3);
    expect(firstPass[0].idempotencyKey).toBe(
      buildPreventiveIdempotencyKey("ctr_1", "eq_1", "2026-04"),
    );

    const materialized: PreventiveMaintenanceTask[] = firstPass.map((p, idx) => ({
      ...p,
      id: p.idempotencyKey || `t_${idx}`,
      createdAt: "2026-04-05T09:00:00.000Z",
      updatedAt: "2026-04-05T09:00:00.000Z",
    }));

    const secondPass = planContractSchedules(
      sampleContract,
      materialized,
      sampleEquipment,
      "2026-04-05",
      3,
    );
    expect(secondPass).toHaveLength(0);
  });

  it("emite alertas de atraso, vencimento próximo de contrato e avaria recorrente", () => {
    const expiringContract: MaintenanceContract = {
      ...sampleContract,
      id: "ctr_exp",
      contractNumber: "CTR-EXP",
      endDate: "2026-04-20",
    };

    const overdueTask: PreventiveMaintenanceTask = {
      id: "pm_overdue",
      idempotencyKey: "pm_overdue",
      contractId: "ctr_exp",
      clientId: "cli_1",
      clientName: "Banco Sol",
      equipmentId: "eq_1",
      equipmentName: "LG Inverter 24k",
      scheduledDate: "2026-04-01",
      periodKey: "2026-04",
      status: "scheduled",
      checklist: [],
      createdAt: "2026-03-15",
      updatedAt: "2026-03-15",
    };

    const correctiveOrders: ServiceOrder[] = [1, 2, 3].map((n) => ({
      id: `os_corr_${n}`,
      clientId: "cli_1",
      equipmentId: "eq_1",
      equipmentType: "Ar Condicionado",
      brand: "LG",
      model: "Inverter 24k",
      serialNumber: "SN-AC-01",
      equipmentCondition: "Usado",
      reportedDefect: "Falha compressor",
      serviceCategory: "reparacao",
      partsUsed: [],
      technician: "Emanuel",
      cost: 10000,
      priceCharged: 25000,
      status: "entrega",
      createdAt: `2026-04-0${n}T10:00:00.000Z`,
      updatedAt: `2026-04-0${n}T12:00:00.000Z`,
    }));

    const alerts = evaluatePreventiveAlerts(
      [expiringContract],
      [overdueTask],
      sampleEquipment,
      correctiveOrders,
      "2026-04-10",
    );

    expect(alerts.some((a) => a.type === "contract_expiring")).toBe(true);
    expect(alerts.some((a) => a.type === "overdue_maintenance")).toBe(true);
    expect(alerts.some((a) => a.type === "recurring_equipment_fault")).toBe(true);
  });

  it("calcula KPIs de cumprimento preventivo, custo e rentabilidade por contrato", () => {
    const tasks: PreventiveMaintenanceTask[] = [
      {
        id: "t1",
        idempotencyKey: "k1",
        contractId: "ctr_1",
        clientId: "cli_1",
        clientName: "Banco Sol",
        equipmentId: "eq_1",
        equipmentName: "LG Inverter",
        scheduledDate: "2026-04-01",
        periodKey: "2026-04",
        status: "completed",
        checklist: [],
        cost: 20000,
        createdAt: "2026-04-01",
        updatedAt: "2026-04-01",
      },
      {
        id: "t2",
        idempotencyKey: "k2",
        contractId: "ctr_1",
        clientId: "cli_1",
        clientName: "Banco Sol",
        equipmentId: "eq_1",
        equipmentName: "LG Inverter",
        scheduledDate: "2026-05-01",
        periodKey: "2026-05",
        status: "scheduled",
        checklist: [],
        createdAt: "2026-04-01",
        updatedAt: "2026-04-01",
      },
    ];

    const res = calculateContractKPIs([sampleContract], tasks, [], "2026-04-10");
    expect(res.summary.activeContracts).toBe(1);
    expect(res.summary.completedTasks).toBe(1);
    expect(res.summary.pendingTasks).toBe(1);
    expect(res.summary.overallComplianceRate).toBe(50);
    expect(res.contracts[0].contractRevenue).toBe(600000);
    expect(res.contracts[0].totalCost).toBe(20000);
    expect(res.contracts[0].profitabilityAmount).toBe(580000);
  });
});
