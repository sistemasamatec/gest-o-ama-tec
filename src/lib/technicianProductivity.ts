import type {
  CommissionCalculationBase,
  CommissionEntry,
  CommissionRule,
  Employee,
  Invoice,
  PerformanceReview,
  ServiceOrder,
  ServiceSchedule,
  StockItem,
  ToolAssignment,
  Transaction,
} from "../types";
import { calculateOSProfitability, type OSProfitabilityMetrics } from "./osProfitability";
import { isValidTransaction } from "./financialAccounts";
import { safeStringDate } from "./utils";

export const COMPLETED_OS_STATUSES = new Set([
  "concluido",
  "pronto",
  "entregue",
  "entrega",
]);

export const CLOSED_UNREPAIRED_OS_STATUSES = new Set([
  "irreparavel",
  "sem_reparacao",
  "cancelado",
]);

export interface NormalizedTeamAllocation {
  technicianId?: string;
  technicianName: string;
  role: string;
  participationPercentage: number;
  shareRatio: number;
}

export interface TechnicianProductivityStats {
  technicianId: string;
  technicianName: string;
  employee?: Employee;
  assignedCount: number;
  completedCount: number;
  inProgressCount: number;
  overdueCount: number;
  warrantyReturnsCount: number;
  qcPassedCount: number;
  firstTimeFixCount: number;
  firstTimeFixRatePct: number;
  recurrenceRatePct: number;
  avgDiagnosisMinutes: number | null;
  avgRepairMinutes: number | null;
  punctualityRatePct: number | null;
  punctualitySampleSize: number;
  revenueGenerated: number;
  laborCostGenerated: number;
  costIncurred: number;
  operatingProfitGenerated: number;
  marginPercent: number;
  avgClientRating: number | null;
  clientRatingCount: number;
  avgHRReviewRating: number | null;
  procedureComplianceAvg: number | null;
  reportOrganizationAvg: number | null;
  activeToolsCount: number;
  qualityScore: number;
}

export interface ComputeTechnicianProductivityInput {
  orders?: ServiceOrder[];
  stock?: StockItem[];
  invoices?: Invoice[];
  transactions?: Transaction[];
  employees?: Employee[];
  serviceSchedules?: ServiceSchedule[];
  performanceReviews?: PerformanceReview[];
  toolAssignments?: ToolAssignment[];
  period?: string; // YYYY-MM or 'all'
  now?: Date;
}

export interface CalculateTechnicianCommissionsInput {
  orders?: ServiceOrder[];
  stock?: StockItem[];
  invoices?: Invoice[];
  transactions?: Transaction[];
  rules?: CommissionRule[];
  employees?: Employee[];
  techniciansStats?: TechnicianProductivityStats[];
  existingEntries?: CommissionEntry[];
  period?: string; // YYYY-MM or 'all'
}

const cleanName = (val?: string): string => String(val || "").trim();
const normalizeKey = (val?: string): string => cleanName(val).toLowerCase();

const sanitizeDocIdPart = (val: string): string =>
  val
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "") || "tech";

function parseDateMs(raw: unknown): number | null {
  if (!raw) return null;
  const iso = safeStringDate(raw);
  if (iso) {
    const t = Date.parse(iso);
    if (Number.isFinite(t)) return t;
  }
  if (typeof raw === "string") {
    const t = Date.parse(raw);
    if (Number.isFinite(t)) return t;
  }
  return null;
}

function diffMinutes(startRaw: unknown, endRaw: unknown): number | null {
  const s = parseDateMs(startRaw);
  const e = parseDateMs(endRaw);
  if (s === null || e === null || e < s) return null;
  return Math.round(((e - s) / 60000) * 10) / 10;
}

function getOrderPeriod(order: ServiceOrder): string {
  const iso =
    safeStringDate(order.checkOutAt) ||
    safeStringDate(order.updatedAt) ||
    safeStringDate(order.createdAt);
  return iso && iso.length >= 7 ? iso.slice(0, 7) : "";
}

function findMatchingEmployee(
  employees: Employee[],
  id?: string,
  name?: string,
): Employee | undefined {
  if (id) {
    const byId = employees.find((e) => e.id === id);
    if (byId) return byId;
  }
  const nKey = normalizeKey(name);
  if (nKey) {
    return employees.find((e) => normalizeKey(e.name) === nKey);
  }
  return undefined;
}

/**
 * Normalizes team allocations on a ServiceOrder so total shareRatio <= 1.0
 * and sum of participationPercentage <= 100%, preventing double-counting of
 * revenue, profit, and commissions when multiple technicians collaborate.
 */
export function getNormalizedTeamAllocations(
  order: ServiceOrder,
  employees: Employee[] = [],
): NormalizedTeamAllocation[] {
  if (Array.isArray(order.team) && order.team.length > 0) {
    const valid = order.team.filter(
      (m) => cleanName(m.name).length > 0 || cleanName(m.id).length > 0,
    );
    if (valid.length > 0) {
      const parsedPcts = valid.map((m) => {
        const n = Number(m.percentage);
        return Number.isFinite(n) && n > 0 ? n : 0;
      });
      const explicitSum = parsedPcts.reduce((a, b) => a + b, 0);
      const zeroCount = parsedPcts.filter((p) => p === 0).length;

      let finalPcts: number[] = [];
      if (explicitSum <= 0) {
        const equal = 100 / valid.length;
        finalPcts = valid.map(() => equal);
      } else if (explicitSum > 100) {
        finalPcts = parsedPcts.map((p) => (p / explicitSum) * 100);
      } else if (zeroCount > 0) {
        const remaining = Math.max(0, 100 - explicitSum);
        const perOmitted = remaining / zeroCount;
        finalPcts = parsedPcts.map((p) => (p > 0 ? p : perOmitted));
      } else {
        finalPcts = parsedPcts;
      }

      // Deduplicate by resolved technician key within the same order
      const merged = new Map<string, NormalizedTeamAllocation>();
      valid.forEach((member, idx) => {
        const emp = findMatchingEmployee(employees, member.id, member.name);
        const resolvedId = emp?.id || cleanName(member.id) || undefined;
        const resolvedName = emp?.name || cleanName(member.name) || "Técnico";
        const key = resolvedId || normalizeKey(resolvedName);
        const pct = Math.round(finalPcts[idx] * 100) / 100;
        const ratio = pct / 100;
        const existing = merged.get(key);
        if (existing) {
          existing.participationPercentage =
            Math.round((existing.participationPercentage + pct) * 100) / 100;
          existing.shareRatio = existing.participationPercentage / 100;
        } else {
          merged.set(key, {
            technicianId: resolvedId,
            technicianName: resolvedName,
            role: member.role || "Técnico",
            participationPercentage: pct,
            shareRatio: ratio,
          });
        }
      });
      return Array.from(merged.values());
    }
  }

  const primary = cleanName(order.technician);
  const secondary = cleanName(order.secondaryTechnician);

  if (primary && secondary && normalizeKey(primary) !== normalizeKey(secondary)) {
    const emp1 = findMatchingEmployee(employees, undefined, primary);
    const emp2 = findMatchingEmployee(employees, undefined, secondary);
    return [
      {
        technicianId: emp1?.id,
        technicianName: emp1?.name || primary,
        role: "Principal",
        participationPercentage: 70,
        shareRatio: 0.7,
      },
      {
        technicianId: emp2?.id,
        technicianName: emp2?.name || secondary,
        role: "Auxiliar",
        participationPercentage: 30,
        shareRatio: 0.3,
      },
    ];
  }

  if (primary) {
    const emp = findMatchingEmployee(employees, undefined, primary);
    return [
      {
        technicianId: emp?.id,
        technicianName: emp?.name || primary,
        role: "Principal",
        participationPercentage: 100,
        shareRatio: 1,
      },
    ];
  }

  return [];
}

function isTechnicalEmployee(emp: Employee): boolean {
  const roleStr = `${emp.role || ""} ${emp.function || ""} ${emp.department || ""}`.toLowerCase();
  return (
    roleStr.includes("técnic") ||
    roleStr.includes("tecnic") ||
    roleStr.includes("assist") ||
    roleStr.includes("oficina") ||
    roleStr.includes("repara") ||
    roleStr.includes("manuten") ||
    roleStr.includes("eletr") ||
    roleStr.includes("electr")
  );
}

export function computeTechnicianProductivity({
  orders = [],
  stock = [],
  invoices = [],
  transactions = [],
  employees = [],
  serviceSchedules = [],
  performanceReviews = [],
  toolAssignments = [],
  period = "all",
  now = new Date(),
}: ComputeTechnicianProductivityInput): TechnicianProductivityStats[] {
  const cleanOrders = (orders || []).filter((o) => {
    if (!o || o.isTestData || o.isSimulated) return false;
    if (period && period !== "all") {
      const p = getOrderPeriod(o);
      const createdP = (safeStringDate(o.createdAt) || "").slice(0, 7);
      return p === period || createdP === period;
    }
    return true;
  });

  const cleanInvoices = (invoices || []).filter((i) => !i.isTestData && !i.isSimulated);
  const cleanTransactions = (transactions || []).filter(
    (t) => !t.isTestData && !t.isSimulated && isValidTransaction(t),
  );

  interface Accumulator {
    technicianId: string;
    technicianName: string;
    employee?: Employee;
    assignedCount: number;
    completedCount: number;
    inProgressCount: number;
    overdueCount: number;
    warrantyReturnsCount: number;
    qcPassedCount: number;
    firstTimeFixCount: number;
    diagDurations: number[];
    repairDurations: number[];
    punctualityTotal: number;
    punctualityOnTime: number;
    revenueGenerated: number;
    laborCostGenerated: number;
    costIncurred: number;
    operatingProfitGenerated: number;
    clientRatings: number[];
    procedureScores: number[];
    reportScores: number[];
  }

  const accMap = new Map<string, Accumulator>();

  const ensureAcc = (
    techId: string | undefined,
    techName: string,
    emp?: Employee,
  ): Accumulator => {
    const resolvedEmp = emp || findMatchingEmployee(employees, techId, techName);
    const key = resolvedEmp?.id || techId || normalizeKey(techName);
    const existing = accMap.get(key);
    if (existing) return existing;
    const created: Accumulator = {
      technicianId: resolvedEmp?.id || techId || sanitizeDocIdPart(techName),
      technicianName: resolvedEmp?.name || techName,
      employee: resolvedEmp,
      assignedCount: 0,
      completedCount: 0,
      inProgressCount: 0,
      overdueCount: 0,
      warrantyReturnsCount: 0,
      qcPassedCount: 0,
      firstTimeFixCount: 0,
      diagDurations: [],
      repairDurations: [],
      punctualityTotal: 0,
      punctualityOnTime: 0,
      revenueGenerated: 0,
      laborCostGenerated: 0,
      costIncurred: 0,
      operatingProfitGenerated: 0,
      clientRatings: [],
      procedureScores: [],
      reportScores: [],
    };
    accMap.set(key, created);
    return created;
  };

  // Seed active technical employees so technicians without orders still appear accurately with 0s
  employees.forEach((emp) => {
    if (emp.status !== "inactive" && isTechnicalEmployee(emp)) {
      ensureAcc(emp.id, emp.name, emp);
    }
  });

  const schedulesByOrderId = new Map<string, ServiceSchedule[]>();
  (serviceSchedules || []).forEach((s) => {
    if (!s.serviceOrderId) return;
    const list = schedulesByOrderId.get(s.serviceOrderId) || [];
    list.push(s);
    schedulesByOrderId.set(s.serviceOrderId, list);
  });

  const nowMs = now.getTime();

  cleanOrders.forEach((order) => {
    const allocations = getNormalizedTeamAllocations(order, employees);
    if (allocations.length === 0) return;

    const prof: OSProfitabilityMetrics = calculateOSProfitability(order, {
      stock,
      invoices: cleanInvoices,
      transactions: cleanTransactions,
    });

    const statusLower = String(order.status || "").toLowerCase();
    const isCompleted = COMPLETED_OS_STATUSES.has(statusLower);
    const isClosedUnrepaired = CLOSED_UNREPAIRED_OS_STATUSES.has(statusLower);
    const isInProgress = !isCompleted && !isClosedUnrepaired;
    const isWarrantyReturn = Boolean(order.isWarrantyReturn || statusLower === "garantia");

    const linkedSchedules = schedulesByOrderId.get(order.id) || [];
    const expectedMs =
      parseDateMs(order.expectedCompletionDate) ||
      (linkedSchedules.length > 0 ? parseDateMs(linkedSchedules[0].scheduledDate) : null);

    const completionMs =
      parseDateMs(order.checkOutAt) || (isCompleted ? parseDateMs(order.updatedAt) : null);

    const isOverdue = isInProgress && expectedMs !== null && expectedMs < nowMs;

    const diagMin =
      order.diagnosisCompletedAt
        ? diffMinutes(order.checkInAt || order.createdAt, order.diagnosisCompletedAt)
        : null;

    const repairMin =
      order.checkInAt && order.checkOutAt
        ? diffMinutes(order.checkInAt, order.checkOutAt)
        : isCompleted
          ? diffMinutes(order.createdAt, order.updatedAt)
          : null;

    allocations.forEach((alloc) => {
      const acc = ensureAcc(alloc.technicianId, alloc.technicianName);
      const r = alloc.shareRatio;

      acc.assignedCount += 1;
      if (isCompleted) {
        acc.completedCount += 1;
        if (order.qcPassed === true) acc.qcPassedCount += 1;
        if (!isWarrantyReturn && order.qcPassed !== false) {
          acc.firstTimeFixCount += 1;
        }
      }
      if (isInProgress) acc.inProgressCount += 1;
      if (isOverdue) acc.overdueCount += 1;
      if (isWarrantyReturn) acc.warrantyReturnsCount += 1;

      if (diagMin !== null) acc.diagDurations.push(diagMin);
      if (repairMin !== null) acc.repairDurations.push(repairMin);

      if (expectedMs !== null && (completionMs !== null || isOverdue)) {
        acc.punctualityTotal += 1;
        if (completionMs !== null && completionMs <= expectedMs) {
          acc.punctualityOnTime += 1;
        }
      }

      acc.revenueGenerated += prof.netRevenue * r;
      acc.laborCostGenerated += prof.directCosts.laborCost * r;
      acc.costIncurred += prof.totalCost * r;
      acc.operatingProfitGenerated += prof.operatingResult * r;

      const clientRating = Number(order.clientRating);
      if (Number.isFinite(clientRating) && clientRating > 0 && clientRating <= 5) {
        acc.clientRatings.push(clientRating);
      }

      const procScore = Number(order.procedureComplianceScore);
      if (Number.isFinite(procScore) && procScore > 0 && procScore <= 5) {
        acc.procedureScores.push(procScore);
      }

      const repScore = Number(order.reportOrganizationScore);
      if (Number.isFinite(repScore) && repScore > 0 && repScore <= 5) {
        acc.reportScores.push(repScore);
      }
    });
  });

  // Also include punctuality from completed/rescheduled ServiceSchedules without OS duplication
  (serviceSchedules || []).forEach((sched) => {
    if (sched.serviceOrderId) return;
    if (period && period !== "all") {
      const sPeriod = (safeStringDate(sched.scheduledDate) || "").slice(0, 7);
      if (sPeriod !== period) return;
    }
    const schedTechName = cleanName(sched.technicianName);
    if (!sched.technicianId && !schedTechName) return;
    const st = String(sched.status || "").toLowerCase();
    if (!["concluido", "converted", "reagendado"].includes(st)) return;

    const acc = ensureAcc(sched.technicianId, schedTechName || "Técnico");
    acc.punctualityTotal += 1;
    if (st === "concluido" || st === "converted") {
      acc.punctualityOnTime += 1;
    }
  });

  const avg = (arr: number[]): number | null =>
    arr.length > 0
      ? Math.round((arr.reduce((s, n) => s + n, 0) / arr.length) * 10) / 10
      : null;

  const stats: TechnicianProductivityStats[] = Array.from(accMap.values()).map((acc) => {
    const empReviews = (performanceReviews || []).filter(
      (r) => r.employeeId === acc.technicianId && Number(r.rating) > 0,
    );
    const avgHRReviewRating =
      empReviews.length > 0
        ? Math.round(
            (empReviews.reduce((s, r) => s + Number(r.rating), 0) / empReviews.length) *
              10,
          ) / 10
        : acc.employee?.performanceRating && acc.employee.performanceRating > 0
          ? Number(acc.employee.performanceRating)
          : null;

    const activeToolsCount = (toolAssignments || [])
      .filter((t) => {
        if (t.status !== "active") return false;
        if (t.assignedToId && t.assignedToId === acc.technicianId) return true;
        return (
          normalizeKey(t.assignedToName) !== "" &&
          normalizeKey(t.assignedToName) === normalizeKey(acc.technicianName)
        );
      })
      .reduce((sum, t) => sum + (Number(t.quantity) || 1), 0);

    const firstTimeFixRatePct =
      acc.completedCount > 0
        ? Math.round((acc.firstTimeFixCount / acc.completedCount) * 1000) / 10
        : 0;

    const recurrenceRatePct =
      acc.completedCount > 0
        ? Math.round((acc.warrantyReturnsCount / acc.completedCount) * 1000) / 10
        : 0;

    const punctualityRatePct =
      acc.punctualityTotal > 0
        ? Math.round((acc.punctualityOnTime / acc.punctualityTotal) * 1000) / 10
        : null;

    const avgClientRating = avg(acc.clientRatings);
    const procedureComplianceAvg = avg(acc.procedureScores);
    const reportOrganizationAvg = avg(acc.reportScores);

    const rev = Math.round(acc.revenueGenerated * 100) / 100;
    const labor = Math.round(acc.laborCostGenerated * 100) / 100;
    const cost = Math.round(acc.costIncurred * 100) / 100;
    const profit = Math.round(acc.operatingProfitGenerated * 100) / 100;
    const marginPercent =
      rev > 0 ? Math.round((profit / rev) * 1000) / 10 : cost > 0 ? -100 : 0;

    // Composite Quality Score (0-100) using only real observed signals
    const weightedComponents: { score: number; weight: number }[] = [];
    if (acc.completedCount > 0) {
      weightedComponents.push({ score: firstTimeFixRatePct, weight: 0.35 });
    }
    if (punctualityRatePct !== null) {
      weightedComponents.push({ score: punctualityRatePct, weight: 0.25 });
    }
    if (avgClientRating !== null) {
      weightedComponents.push({ score: (avgClientRating / 5) * 100, weight: 0.2 });
    }
    if (procedureComplianceAvg !== null) {
      weightedComponents.push({
        score: (procedureComplianceAvg / 5) * 100,
        weight: 0.1,
      });
    }
    if (reportOrganizationAvg !== null) {
      weightedComponents.push({
        score: (reportOrganizationAvg / 5) * 100,
        weight: 0.1,
      });
    }

    const totalWeight = weightedComponents.reduce((s, c) => s + c.weight, 0);
    const qualityScore =
      totalWeight > 0
        ? Math.round(
            (weightedComponents.reduce((s, c) => s + c.score * c.weight, 0) /
              totalWeight) *
              10,
          ) / 10
        : 0;

    return {
      technicianId: acc.technicianId,
      technicianName: acc.technicianName,
      employee: acc.employee,
      assignedCount: acc.assignedCount,
      completedCount: acc.completedCount,
      inProgressCount: acc.inProgressCount,
      overdueCount: acc.overdueCount,
      warrantyReturnsCount: acc.warrantyReturnsCount,
      qcPassedCount: acc.qcPassedCount,
      firstTimeFixCount: acc.firstTimeFixCount,
      firstTimeFixRatePct,
      recurrenceRatePct,
      avgDiagnosisMinutes: avg(acc.diagDurations),
      avgRepairMinutes: avg(acc.repairDurations),
      punctualityRatePct,
      punctualitySampleSize: acc.punctualityTotal,
      revenueGenerated: rev,
      laborCostGenerated: labor,
      costIncurred: cost,
      operatingProfitGenerated: profit,
      marginPercent,
      avgClientRating,
      clientRatingCount: acc.clientRatings.length,
      avgHRReviewRating,
      procedureComplianceAvg,
      reportOrganizationAvg,
      activeToolsCount,
      qualityScore,
    };
  });

  return stats.sort(
    (a, b) =>
      b.operatingProfitGenerated - a.operatingProfitGenerated ||
      b.completedCount - a.completedCount,
  );
}

function getCalculationBaseValue(
  base: CommissionCalculationBase,
  prof: OSProfitabilityMetrics,
): number {
  switch (base) {
    case "operating_profit":
      return prof.operatingResult;
    case "labor_cost":
      return prof.directCosts.laborCost;
    case "net_revenue":
    default:
      return prof.netRevenue;
  }
}

export function calculateTechnicianCommissions({
  orders = [],
  stock = [],
  invoices = [],
  transactions = [],
  rules = [],
  employees = [],
  techniciansStats,
  existingEntries = [],
  period = "all",
}: CalculateTechnicianCommissionsInput): CommissionEntry[] {
  const activeRules = (rules || []).filter(
    (r) => r && r.active && !r.isTestData && !r.isSimulated,
  );
  if (activeRules.length === 0) return [];

  const cleanInvoices = (invoices || []).filter((i) => !i.isTestData && !i.isSimulated);
  const cleanTransactions = (transactions || []).filter(
    (t) => !t.isTestData && !t.isSimulated && isValidTransaction(t),
  );

  const statsList =
    techniciansStats ||
    computeTechnicianProductivity({
      orders,
      stock,
      invoices: cleanInvoices,
      transactions: cleanTransactions,
      employees,
      period,
    });

  const statsByKey = new Map<string, TechnicianProductivityStats>();
  statsList.forEach((st) => {
    statsByKey.set(st.technicianId, st);
    statsByKey.set(normalizeKey(st.technicianName), st);
  });

  const existingById = new Map<string, CommissionEntry>();
  (existingEntries || []).forEach((e) => {
    if (e?.id) existingById.set(e.id, e);
  });

  const completedOrders = (orders || []).filter((o) => {
    if (!o || o.isTestData || o.isSimulated) return false;
    const statusLower = String(o.status || "").toLowerCase();
    if (!COMPLETED_OS_STATUSES.has(statusLower)) return false;
    if (period && period !== "all") {
      return getOrderPeriod(o) === period;
    }
    return true;
  });

  const entries: CommissionEntry[] = [];

  completedOrders.forEach((order) => {
    const allocations = getNormalizedTeamAllocations(order, employees);
    if (allocations.length === 0) return;

    const prof = calculateOSProfitability(order, {
      stock,
      invoices: cleanInvoices,
      transactions: cleanTransactions,
    });

    const orderPeriod = getOrderPeriod(order) || new Date().toISOString().slice(0, 7);

    activeRules.forEach((rule) => {
      if (
        rule.serviceCategory &&
        rule.serviceCategory !== "all" &&
        normalizeKey(order.serviceCategory) !== normalizeKey(rule.serviceCategory)
      ) {
        return;
      }

      const rawBase = getCalculationBaseValue(rule.calculationBase, prof);
      const pct = Number(rule.percentage) || 0;
      const fixed = Number(rule.fixedAmount) || 0;

      allocations.forEach((alloc) => {
        const techKey = alloc.technicianId || sanitizeDocIdPart(alloc.technicianName);
        const techStats =
          statsByKey.get(techKey) || statsByKey.get(normalizeKey(alloc.technicianName));

        // Rule eligibility gates
        if (rule.type === "productivity_bonus" || rule.type === "target_bonus") {
          const target = Number(rule.monthlyOrderTarget) || 1;
          if (!techStats || techStats.completedCount < target) return;
        }
        if (rule.type === "quality_bonus") {
          if (!techStats) return;
          if (
            rule.minFirstTimeFixRate !== undefined &&
            techStats.firstTimeFixRatePct < rule.minFirstTimeFixRate
          ) {
            return;
          }
          if (rule.minRating !== undefined) {
            const effectiveRating =
              techStats.avgClientRating ??
              techStats.procedureComplianceAvg ??
              techStats.avgHRReviewRating ??
              0;
            if (effectiveRating < rule.minRating) return;
          }
        }

        const proratedBase = Math.max(0, Math.round(rawBase * alloc.shareRatio * 100) / 100);

        let commissionAmount = 0;
        if (pct > 0) {
          commissionAmount += (proratedBase * pct) / 100;
        }
        if (fixed > 0) {
          // Avoid paying fixed profit bonus when OS operating profit is <= 0
          if (rule.calculationBase !== "operating_profit" || prof.operatingResult > 0) {
            commissionAmount += fixed * alloc.shareRatio;
          }
        }

        commissionAmount = Math.max(0, Math.round(commissionAmount * 100) / 100);
        const entryId = `comm_${order.id}_${rule.id}_${sanitizeDocIdPart(techKey)}`;
        const existing = existingById.get(entryId);

        entries.push({
          id: entryId,
          companyId: order.companyId || "amatec",
          branchId: order.branchId,
          technicianId: techKey,
          technicianName: alloc.technicianName,
          serviceOrderId: order.id,
          osNumber: order.osNumber || order.id,
          ruleId: rule.id,
          ruleName: rule.name,
          period: orderPeriod,
          participationPercentage: alloc.participationPercentage,
          baseAmount: proratedBase,
          commissionAmount,
          status: existing?.status || "pending",
          createdAt: existing?.createdAt || new Date().toISOString(),
          approvedBy: existing?.approvedBy,
          approvedAt: existing?.approvedAt,
        });
      });
    });
  });

  return entries.sort((a, b) => b.commissionAmount - a.commissionAmount);
}
