import type {
  Equipment,
  MaintenanceContract,
  MaintenanceFrequency,
  PreventiveChecklistItem,
  PreventiveMaintenanceTask,
  ServiceOrder,
} from "../types";
import { safeStringDate } from "./utils";

export const DEFAULT_PREVENTIVE_CHECKLIST: string[] = [
  "Inspeção visual externa e cablagem",
  "Limpeza interna e remoção de poeira/oxidação",
  "Verificação térmica e ventilação",
  "Teste de alimentação eléctrica e tensões",
  "Calibração e testes funcionais pós-manutenção",
];

export type PreventiveAlertType =
  | "upcoming_maintenance"
  | "overdue_maintenance"
  | "contract_expiring"
  | "recurring_equipment_fault"
  | "part_replacement_due";

export interface PreventiveAlert {
  id: string;
  type: PreventiveAlertType;
  severity: "high" | "medium" | "low";
  title: string;
  description: string;
  contractId?: string;
  equipmentId?: string;
  taskId?: string;
  clientId?: string;
  dueDate?: string;
}

export interface ContractKPI {
  contractId: string;
  contractNumber: string;
  title: string;
  clientName: string;
  status: MaintenanceContract["status"];
  equipmentCount: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  complianceRatePercent: number;
  monthlyValue: number;
  contractRevenue: number;
  totalCost: number;
  profitabilityAmount: number;
  profitabilityMarginPercent: number;
}

export interface MaintenanceSummaryKPIs {
  activeContracts: number;
  expiringContracts: number;
  expiredContracts: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  overallComplianceRate: number;
  totalContractRevenue: number;
  totalContractCost: number;
  netContractProfit: number;
}

function toIsoDate(d: Date): string {
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function parseIsoDateUTC(dateStr: string): Date {
  const clean = (safeStringDate(dateStr) || dateStr || "").slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (!match) return new Date(Date.UTC(2026, 0, 1));
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

export function addMonthsClampedUTC(baseDateStr: string, monthsToAdd: number): string {
  const base = parseIsoDateUTC(baseDateStr);
  const year = base.getUTCFullYear();
  const month = base.getUTCMonth() + monthsToAdd;
  const day = base.getUTCDate();

  const targetMonthStart = new Date(Date.UTC(year, month, 1));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetMonthStart.getUTCFullYear(), targetMonthStart.getUTCMonth() + 1, 0),
  ).getUTCDate();

  const clampedDay = Math.min(day, lastDayOfTargetMonth);
  return toIsoDate(
    new Date(
      Date.UTC(targetMonthStart.getUTCFullYear(), targetMonthStart.getUTCMonth(), clampedDay),
    ),
  );
}

export function calculateNextMaintenanceDate(
  baseDateStr: string,
  frequency: MaintenanceFrequency,
  customIntervalDays?: number,
): string {
  switch (frequency) {
    case "monthly":
      return addMonthsClampedUTC(baseDateStr, 1);
    case "quarterly":
      return addMonthsClampedUTC(baseDateStr, 3);
    case "semiannual":
      return addMonthsClampedUTC(baseDateStr, 6);
    case "annual":
      return addMonthsClampedUTC(baseDateStr, 12);
    case "custom": {
      const days = Math.max(1, Math.round(Number(customIntervalDays) || 30));
      const d = parseIsoDateUTC(baseDateStr);
      d.setUTCDate(d.getUTCDate() + days);
      return toIsoDate(d);
    }
    default:
      return addMonthsClampedUTC(baseDateStr, 3);
  }
}

export function buildPreventivePeriodKey(scheduledDate: string, frequency: MaintenanceFrequency): string {
  const clean = scheduledDate.slice(0, 10);
  if (frequency === "custom") return clean;
  return clean.slice(0, 7); // YYYY-MM
}

export function buildPreventiveIdempotencyKey(
  contractId: string,
  equipmentId: string,
  periodKey: string,
): string {
  const safeContract = contractId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const safeEquip = equipmentId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const safePeriod = periodKey.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `pm_${safeContract}_${safeEquip}_${safePeriod}`;
}

export function buildChecklistItems(template?: string[]): PreventiveChecklistItem[] {
  const list = template && template.length > 0 ? template : DEFAULT_PREVENTIVE_CHECKLIST;
  return list.map((item) => ({ item, checked: false }));
}

export function planContractSchedules(
  contract: MaintenanceContract,
  existingTasks: PreventiveMaintenanceTask[],
  equipmentList: Equipment[],
  referenceDateStr: string,
  horizonMonths = 3,
): Omit<PreventiveMaintenanceTask, "id" | "createdAt" | "updatedAt">[] {
  if (contract.status !== "active" || contract.isTestData || contract.isSimulated) return [];

  const horizonEnd = addMonthsClampedUTC(referenceDateStr, horizonMonths);
  const contractEnd = (contract.endDate || "").slice(0, 10);
  const effectiveLimitDate =
    contractEnd && contractEnd < horizonEnd ? contractEnd : horizonEnd;

  const existingKeys = new Set(
    existingTasks
      .filter((t) => !t.isTestData && !t.isSimulated)
      .map((t) => t.idempotencyKey),
  );

  const equipById = new Map<string, Equipment>();
  equipmentList.forEach((e) => {
    if (e?.id) equipById.set(e.id, e);
  });

  const planned: Omit<PreventiveMaintenanceTask, "id" | "createdAt" | "updatedAt">[] = [];
  const startClean = (contract.startDate || referenceDateStr).slice(0, 10);

  (contract.equipmentIds || []).forEach((equipmentId) => {
    const eq = equipById.get(equipmentId);
    if (!eq) return;

    let cursor = startClean;
    // Advance cursor from startDate until >= referenceDateStr (or within recent 30 days so missed current cycle isn't skipped)
    const minWindowDate = addMonthsClampedUTC(referenceDateStr, -1);
    let safety = 0;
    while (cursor < minWindowDate && safety < 120) {
      cursor = calculateNextMaintenanceDate(cursor, contract.frequency, contract.customIntervalDays);
      safety += 1;
    }

    let stepCount = 0;
    while (cursor <= effectiveLimitDate && stepCount < 24) {
      const periodKey = buildPreventivePeriodKey(cursor, contract.frequency);
      const idempotencyKey = buildPreventiveIdempotencyKey(contract.id, equipmentId, periodKey);

      if (!existingKeys.has(idempotencyKey)) {
        existingKeys.add(idempotencyKey);
        planned.push({
          companyId: contract.companyId,
          branchId: contract.branchId,
          idempotencyKey,
          contractId: contract.id,
          contractNumber: contract.contractNumber,
          clientId: contract.clientId,
          clientName: contract.clientName,
          equipmentId: eq.id,
          equipmentName: `${eq.brand} ${eq.model}`.trim() || eq.type,
          equipmentType: eq.type,
          serialNumber: eq.serialNumber,
          scheduledDate: cursor,
          periodKey,
          status: cursor < referenceDateStr ? "overdue" : "scheduled",
          checklist: buildChecklistItems(contract.checklistTemplate),
          technicianId: contract.defaultTechnicianId,
          technicianName: contract.defaultTechnicianName,
        });
      }

      cursor = calculateNextMaintenanceDate(cursor, contract.frequency, contract.customIntervalDays);
      stepCount += 1;
    }
  });

  return planned;
}

function daysBetween(dateAStr: string, dateBStr: string): number {
  const a = parseIsoDateUTC(dateAStr).getTime();
  const b = parseIsoDateUTC(dateBStr).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function evaluatePreventiveAlerts(
  contracts: MaintenanceContract[],
  tasks: PreventiveMaintenanceTask[],
  equipmentList: Equipment[],
  orders: ServiceOrder[],
  referenceDateStr: string,
): PreventiveAlert[] {
  const alerts: PreventiveAlert[] = [];
  const today = referenceDateStr.slice(0, 10);

  // 1. Contract expiration alerts (<= 30 days or already expired while still marked active)
  contracts
    .filter((c) => !c.isTestData && !c.isSimulated && c.status === "active")
    .forEach((c) => {
      const endClean = (c.endDate || "").slice(0, 10);
      if (!endClean) return;
      const diff = daysBetween(today, endClean);
      if (diff <= 30) {
        alerts.push({
          id: `contract_exp_${c.id}`,
          type: "contract_expiring",
          severity: diff < 0 ? "high" : diff <= 10 ? "high" : "medium",
          title:
            diff < 0
              ? `Contrato ${c.contractNumber} vencido`
              : `Contrato ${c.contractNumber} vence em ${diff} dias`,
          description: `${c.clientName} • Fim de vigência: ${endClean}`,
          contractId: c.id,
          clientId: c.clientId,
          dueDate: endClean,
        });
      }
    });

  // 2. Upcoming & overdue preventive tasks
  tasks
    .filter(
      (t) =>
        !t.isTestData &&
        !t.isSimulated &&
        t.status !== "completed" &&
        t.status !== "cancelled",
    )
    .forEach((t) => {
      const sched = (t.scheduledDate || "").slice(0, 10);
      if (!sched) return;
      const diff = daysBetween(today, sched);
      if (diff < 0 || t.status === "overdue") {
        alerts.push({
          id: `task_overdue_${t.id}`,
          type: "overdue_maintenance",
          severity: "high",
          title: `Manutenção em atraso: ${t.equipmentName}`,
          description: `${t.clientName} • Prevista para ${sched} (${Math.abs(diff)}d de atraso)`,
          contractId: t.contractId,
          equipmentId: t.equipmentId,
          taskId: t.id,
          clientId: t.clientId,
          dueDate: sched,
        });
      } else if (diff <= 15) {
        alerts.push({
          id: `task_upcoming_${t.id}`,
          type: "upcoming_maintenance",
          severity: diff <= 3 ? "medium" : "low",
          title: `Manutenção próxima: ${t.equipmentName}`,
          description: `${t.clientName} • Agendada para ${sched} (em ${diff} dias)`,
          contractId: t.contractId,
          equipmentId: t.equipmentId,
          taskId: t.id,
          clientId: t.clientId,
          dueDate: sched,
        });
      }
    });

  // 3. Standalone equipment with preventiveMaintenanceEnabled & overdue
  const taskEquipIds = new Set(tasks.map((t) => t.equipmentId));
  equipmentList.forEach((eq) => {
    if (!eq.preventiveMaintenanceEnabled || !eq.nextMaintenanceDate) return;
    if (taskEquipIds.has(eq.id)) return;
    const nextStr = safeStringDate(eq.nextMaintenanceDate).slice(0, 10);
    if (!nextStr) return;
    const diff = daysBetween(today, nextStr);
    if (diff < 0) {
      alerts.push({
        id: `eq_overdue_${eq.id}`,
        type: "overdue_maintenance",
        severity: "high",
        title: `Preventiva do equipamento em atraso: ${eq.brand} ${eq.model}`,
        description: `S/N ${eq.serialNumber} • Prevista para ${nextStr}`,
        equipmentId: eq.id,
        clientId: eq.clientId,
        dueDate: nextStr,
      });
    }
  });

  // 4. Recurring equipment faults (>= 3 corrective OS in last 90 days)
  const ninetyDaysAgo = parseIsoDateUTC(today);
  ninetyDaysAgo.setUTCDate(ninetyDaysAgo.getUTCDate() - 90);
  const cutoffIso = toIsoDate(ninetyDaysAgo);

  const recentFaultsByEquip = new Map<string, ServiceOrder[]>();
  orders
    .filter(
      (o) =>
        !o.isTestData &&
        !o.isSimulated &&
        o.serviceCategory !== "manutencao" &&
        o.equipmentId &&
        (safeStringDate(o.createdAt).slice(0, 10) >= cutoffIso),
    )
    .forEach((o) => {
      const list = recentFaultsByEquip.get(o.equipmentId!) || [];
      list.push(o);
      recentFaultsByEquip.set(o.equipmentId!, list);
    });

  recentFaultsByEquip.forEach((equipOrders, eqId) => {
    if (equipOrders.length >= 3) {
      const eq = equipmentList.find((e) => e.id === eqId);
      const label = eq ? `${eq.brand} ${eq.model}` : equipOrders[0].equipmentType;
      alerts.push({
        id: `recurring_${eqId}`,
        type: "recurring_equipment_fault",
        severity: "high",
        title: `Avaria recorrente detectada: ${label}`,
        description: `${equipOrders.length} OS correctivas nos últimos 90 dias. Recomenda-se revisão preventiva/substituição de peças.`,
        equipmentId: eqId,
        clientId: eq?.clientId || equipOrders[0].clientId,
      });
    }
  });

  // 5. Part replacement recommendation for equipment with repeated preventive parts replaced >= 2 times
  const partReplaceCounts = new Map<string, { eqName: string; count: number; eqId: string; clientId: string }>();
  tasks
    .filter((t) => t.status === "completed" && (t.partsReplaced || []).length > 0)
    .forEach((t) => {
      const existing = partReplaceCounts.get(t.equipmentId) || {
        eqName: t.equipmentName,
        count: 0,
        eqId: t.equipmentId,
        clientId: t.clientId,
      };
      existing.count += (t.partsReplaced || []).length;
      partReplaceCounts.set(t.equipmentId, existing);
    });

  partReplaceCounts.forEach((info) => {
    if (info.count >= 4) {
      alerts.push({
        id: `part_replace_${info.eqId}`,
        type: "part_replacement_due",
        severity: "medium",
        title: `Elevado desgaste de peças: ${info.eqName}`,
        description: `${info.count} substituições de componentes registadas em preventivas.`,
        equipmentId: info.eqId,
        clientId: info.clientId,
      });
    }
  });

  const severityOrder = { high: 0, medium: 1, low: 2 };
  return alerts.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
}

function estimateContractMonths(contract: MaintenanceContract): number {
  const start = parseIsoDateUTC(contract.startDate || "2026-01-01");
  const end = parseIsoDateUTC(contract.endDate || contract.startDate || "2026-12-31");
  const months =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    (end.getUTCMonth() - start.getUTCMonth()) +
    1;
  return Math.max(1, months);
}

export function calculateContractKPIs(
  contracts: MaintenanceContract[],
  tasks: PreventiveMaintenanceTask[],
  orders: ServiceOrder[],
  referenceDateStr: string,
): { contracts: ContractKPI[]; summary: MaintenanceSummaryKPIs } {
  const today = referenceDateStr.slice(0, 10);
  const validContracts = contracts.filter((c) => !c.isTestData && !c.isSimulated);
  const validTasks = tasks.filter((t) => !t.isTestData && !t.isSimulated);
  const orderById = new Map<string, ServiceOrder>();
  orders
    .filter((o) => !o.isTestData && !o.isSimulated)
    .forEach((o) => orderById.set(o.id, o));

  const contractKPIs: ContractKPI[] = validContracts.map((c) => {
    const cTasks = validTasks.filter((t) => t.contractId === c.id);
    const completedTasks = cTasks.filter((t) => t.status === "completed").length;
    const overdueTasks = cTasks.filter(
      (t) =>
        t.status === "overdue" ||
        ((t.status === "scheduled" || t.status === "in_progress") &&
          (t.scheduledDate || "").slice(0, 10) < today),
    ).length;
    const pendingTasks = cTasks.filter(
      (t) =>
        (t.status === "scheduled" || t.status === "in_progress") &&
        (t.scheduledDate || "").slice(0, 10) >= today,
    ).length;

    const activeScheduleDenominator = completedTasks + pendingTasks + overdueTasks;
    const complianceRatePercent =
      activeScheduleDenominator > 0 ? (completedTasks / activeScheduleDenominator) * 100 : 100;

    const months = estimateContractMonths(c);
    const contractRevenue =
      c.annualValue && c.annualValue > 0
        ? c.annualValue
        : (Number(c.monthlyValue) || 0) * months;

    const totalCost = cTasks.reduce((sum, t) => {
      const linkedOS = t.serviceOrderId ? orderById.get(t.serviceOrderId) : undefined;
      const osCost = linkedOS ? Number(linkedOS.cost || 0) + Number(linkedOS.indirectCostAllocated || 0) : 0;
      const taskCost = Number(t.cost || 0);
      return sum + Math.max(osCost, taskCost);
    }, 0);

    const profitabilityAmount = contractRevenue - totalCost;
    const profitabilityMarginPercent =
      contractRevenue > 0 ? (profitabilityAmount / contractRevenue) * 100 : 0;

    return {
      contractId: c.id,
      contractNumber: c.contractNumber,
      title: c.title,
      clientName: c.clientName,
      status: c.status,
      equipmentCount: (c.equipmentIds || []).length,
      totalTasks: cTasks.length,
      completedTasks,
      pendingTasks,
      overdueTasks,
      complianceRatePercent,
      monthlyValue: Number(c.monthlyValue) || 0,
      contractRevenue,
      totalCost,
      profitabilityAmount,
      profitabilityMarginPercent,
    };
  });

  const activeContracts = validContracts.filter((c) => c.status === "active").length;
  const expiringContracts = validContracts.filter((c) => {
    if (c.status !== "active" || !c.endDate) return false;
    const diff = daysBetween(today, c.endDate.slice(0, 10));
    return diff >= 0 && diff <= 30;
  }).length;
  const expiredContracts = validContracts.filter(
    (c) => c.status === "expired" || (c.status === "active" && c.endDate && c.endDate.slice(0, 10) < today),
  ).length;

  const completedTasks = contractKPIs.reduce((s, k) => s + k.completedTasks, 0);
  const pendingTasks = contractKPIs.reduce((s, k) => s + k.pendingTasks, 0);
  const overdueTasks = contractKPIs.reduce((s, k) => s + k.overdueTasks, 0);
  const totalTasks = contractKPIs.reduce((s, k) => s + k.totalTasks, 0);
  const totalDenom = completedTasks + pendingTasks + overdueTasks;
  const overallComplianceRate = totalDenom > 0 ? (completedTasks / totalDenom) * 100 : 100;

  const totalContractRevenue = contractKPIs.reduce((s, k) => s + k.contractRevenue, 0);
  const totalContractCost = contractKPIs.reduce((s, k) => s + k.totalCost, 0);

  return {
    contracts: contractKPIs,
    summary: {
      activeContracts,
      expiringContracts,
      expiredContracts,
      totalTasks,
      completedTasks,
      pendingTasks,
      overdueTasks,
      overallComplianceRate,
      totalContractRevenue,
      totalContractCost,
      netContractProfit: totalContractRevenue - totalContractCost,
    },
  };
}
