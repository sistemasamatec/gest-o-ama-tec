import {
  Attendance,
  AttendanceWorkMode,
  CommissionEntry,
  Employee,
  EmployeeStatus,
  HRDisciplinaryRecord,
  HRSettings,
  HRTraining,
  LeaveRequest,
  Payroll,
  PerformanceReview,
  ServiceOrder,
  ServiceSchedule,
  WorkSchedule,
} from "../types";
import { DEFAULT_HR_SETTINGS } from "../constants/payrollRules";
import { computeTechnicianProductivity } from "./technicianProductivity";

export type NormalizedEmployeeStatus =
  | "activo"
  | "suspenso"
  | "ferias"
  | "licenca"
  | "desligado";

export function normalizeEmployeeStatus(
  status?: EmployeeStatus | string | null,
): NormalizedEmployeeStatus {
  const s = String(status || "active")
    .trim()
    .toLowerCase();
  if (s === "active" || s === "activo" || s === "ativo") return "activo";
  if (s === "suspenso" || s === "suspended") return "suspenso";
  if (s === "on_leave" || s === "ferias" || s === "férias") return "ferias";
  if (s === "licenca" || s === "licença") return "licenca";
  if (s === "inactive" || s === "inativo" || s === "desligado") return "desligado";
  return "activo";
}

export function isEmployeeActiveStatus(status?: EmployeeStatus | string | null): boolean {
  const norm = normalizeEmployeeStatus(status);
  return norm === "activo" || norm === "ferias" || norm === "licenca";
}

export function getEmployeeStatusMeta(status?: EmployeeStatus | string | null): {
  normalized: NormalizedEmployeeStatus;
  label: string;
  badgeVariant: "success" | "warning" | "danger" | "neutral";
} {
  const normalized = normalizeEmployeeStatus(status);
  switch (normalized) {
    case "activo":
      return { normalized, label: "Ativo", badgeVariant: "success" };
    case "ferias":
      return { normalized, label: "Em Férias", badgeVariant: "warning" };
    case "licenca":
      return { normalized, label: "Em Licença", badgeVariant: "warning" };
    case "suspenso":
      return { normalized, label: "Suspenso", badgeVariant: "danger" };
    case "desligado":
    default:
      return { normalized, label: "Desligado", badgeVariant: "neutral" };
  }
}

export function calculateCalendarDaysInclusive(startDate: string, endDate: string): number {
  const s = Date.parse(startDate);
  const e = Date.parse(endDate);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return 0;
  return Math.floor((e - s) / 86400000) + 1;
}

export function calculateBusinessDaysInclusive(startDate: string, endDate: string): number {
  const s = new Date(`${startDate.slice(0, 10)}T00:00:00Z`);
  const e = new Date(`${endDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  let count = 0;
  const cursor = new Date(s);
  while (cursor <= e) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}

export interface VacationBalanceSummary {
  employeeId: string;
  employeeName: string;
  department: string;
  year: number;
  annualEntitlementDays: number;
  usedDays: number;
  pendingDays: number;
  remainingDays: number;
  approvedLeaves: LeaveRequest[];
}

export function calculateVacationBalance(
  employee: Employee,
  leaveRequests: LeaveRequest[] = [],
  year: number = new Date().getFullYear(),
  settings: Partial<HRSettings> = DEFAULT_HR_SETTINGS,
): VacationBalanceSummary {
  const entitlement =
    Number(employee.annualVacationDays) > 0
      ? Number(employee.annualVacationDays)
      : settings.defaultAnnualVacationDays || 22;

  const empIds = new Set(
    [employee.id, employee.userId].filter(Boolean) as string[],
  );

  const yearVacations = (leaveRequests || []).filter((req) => {
    if (!req || req.type !== "vacation") return false;
    if (!empIds.has(req.employeeId)) return false;
    const startYear = Number(String(req.startDate || "").slice(0, 4));
    const endYear = Number(String(req.endDate || "").slice(0, 4));
    return startYear === year || endYear === year;
  });

  const approvedLeaves = yearVacations.filter((r) => r.status === "approved");
  const pendingLeaves = yearVacations.filter((r) => r.status === "pending");

  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const countDaysInYear = (start: string, end: string) => {
    const s = start < yearStart ? yearStart : start;
    const e = end > yearEnd ? yearEnd : end;
    return s > e ? 0 : calculateBusinessDaysInclusive(s, e);
  };

  const usedDays = approvedLeaves.reduce(
    (sum, r) => sum + countDaysInYear(r.startDate, r.endDate),
    0,
  );
  const pendingDays = pendingLeaves.reduce(
    (sum, r) => sum + countDaysInYear(r.startDate, r.endDate),
    0,
  );

  return {
    employeeId: employee.id,
    employeeName: employee.name,
    department: employee.department || "Geral",
    year,
    annualEntitlementDays: entitlement,
    usedDays,
    pendingDays,
    remainingDays: Math.max(0, entitlement - usedDays),
    approvedLeaves,
  };
}

export interface MAPTSSVacationMapRow {
  Colaborador: string;
  NIF_BI: string;
  Departamento: string;
  Funcao: string;
  Data_Admissao: string;
  Dias_Direito: number;
  Dias_Gozados: number;
  Dias_Pendentes: number;
  Saldo_Disponivel: number;
  Periodos_Aprovados: string;
}

export function buildMAPTSSVacationMapRows(
  employees: Employee[] = [],
  leaveRequests: LeaveRequest[] = [],
  year: number = new Date().getFullYear(),
  settings: Partial<HRSettings> = DEFAULT_HR_SETTINGS,
): MAPTSSVacationMapRow[] {
  return employees
    .filter((e) => normalizeEmployeeStatus(e.status) !== "desligado")
    .map((emp) => {
      const bal = calculateVacationBalance(emp, leaveRequests, year, settings);
      const periods = bal.approvedLeaves
        .map((l) => `${l.startDate} a ${l.endDate}`)
        .join(" | ");
      return {
        Colaborador: emp.name,
        NIF_BI: emp.nif || emp.biNumber || "-",
        Departamento: emp.department || "Geral",
        Funcao: emp.function || emp.role || "-",
        Data_Admissao: emp.admissionDate || "-",
        Dias_Direito: bal.annualEntitlementDays,
        Dias_Gozados: bal.usedDays,
        Dias_Pendentes: bal.pendingDays,
        Saldo_Disponivel: bal.remainingDays,
        Periodos_Aprovados: periods || "Sem período agendado",
      };
    });
}

export async function exportMAPTSSVacationMapExcel(
  employees: Employee[],
  leaveRequests: LeaveRequest[],
  year: number = new Date().getFullYear(),
  settings: Partial<HRSettings> = DEFAULT_HR_SETTINGS,
) {
  const XLSX = await import("./xlsxCompat");
  const rows = buildMAPTSSVacationMapRows(employees, leaveRequests, year, settings);
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Mapa_Ferias_${year}`);
  XLSX.writeFile(wb, `Mapa_Ferias_MAPTSS_${year}.xlsx`);
}

export interface GeoAttendanceLogLike {
  id?: string;
  userId?: string;
  userName?: string;
  action: "entrada" | "inicio_pausa" | "fim_pausa" | "saida" | string;
  timestamp: string;
  isWithinGeofence?: boolean;
  serviceOrderId?: string;
  osNumber?: string;
  workContext?: string;
}

export interface ClassifiedDailyAttendance {
  employeeId: string;
  employeeName: string;
  date: string;
  status: "present" | "absent" | "late" | "half_day";
  workMode: AttendanceWorkMode;
  source: "manual" | "geo" | "auto_os";
  checkIn?: string;
  checkOut?: string;
  workedMinutes: number;
  overtimeMinutes: number;
  lateMinutes: number;
  serviceOrderId?: string;
  osNumber?: string;
  scheduleId?: string;
  reason: string;
}

function parseHHmmToMinutes(hhmm?: string): number | null {
  if (!hhmm || !hhmm.includes(":")) return null;
  const [h, m] = hhmm.split(":").map((x) => Number(x));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function getIsoDateOnly(raw?: unknown): string {
  if (!raw) return "";
  if (typeof raw === "string") return raw.slice(0, 10);
  if (typeof (raw as any)?.toDate === "function") {
    return (raw as any).toDate().toISOString().slice(0, 10);
  }
  return "";
}

function formatTimeHHmm(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Classifies an employee's attendance on a specific date by combining:
 * 1) Existing manual attendance record (authoritative if manually overridden)
 * 2) Approved leaves (vacation / sick / personal / maternity / paternity)
 * 3) Approved trainings
 * 4) Geo time tracking logs (sede geofence vs external field work)
 * 5) Assigned ServiceSchedules or ServiceOrders on that date (so technicians visiting clients aren't penalized as absent!)
 */
export function classifyDailyAttendance({
  employee,
  date,
  manualAttendance = [],
  geoLogs = [],
  leaveRequests = [],
  serviceSchedules = [],
  serviceOrders = [],
  trainings = [],
  workSchedule,
  settings = DEFAULT_HR_SETTINGS,
}: {
  employee: Employee;
  date: string; // YYYY-MM-DD
  manualAttendance?: Attendance[];
  geoLogs?: GeoAttendanceLogLike[];
  leaveRequests?: LeaveRequest[];
  serviceSchedules?: ServiceSchedule[];
  serviceOrders?: ServiceOrder[];
  trainings?: HRTraining[];
  workSchedule?: WorkSchedule;
  settings?: Partial<HRSettings>;
}): ClassifiedDailyAttendance {
  const empIds = new Set(
    [employee.id, employee.userId].filter(Boolean) as string[],
  );
  const empNameNorm = employee.name.trim().toLowerCase();

  // 1. Existing manual attendance record
  const manual = manualAttendance.find(
    (a) => a.employeeId === employee.id && getIsoDateOnly(a.date) === date,
  );
  if (manual && manual.source !== "auto_os") {
    return {
      employeeId: employee.id,
      employeeName: employee.name,
      date,
      status: manual.status,
      workMode: manual.workMode || (manual.status === "absent" ? "justificada" : "sede"),
      source: manual.source || "manual",
      checkIn: manual.checkIn,
      checkOut: manual.checkOut,
      workedMinutes: manual.workedMinutes || 0,
      overtimeMinutes: manual.overtimeMinutes || 0,
      lateMinutes: manual.lateMinutes || 0,
      serviceOrderId: manual.serviceOrderId,
      osNumber: manual.osNumber,
      scheduleId: manual.scheduleId,
      reason: manual.notes || "Registo manual de assiduidade",
    };
  }

  // 2. Approved leave overlapping this date
  const activeLeave = leaveRequests.find(
    (l) =>
      l.status === "approved" &&
      empIds.has(l.employeeId) &&
      getIsoDateOnly(l.startDate) <= date &&
      getIsoDateOnly(l.endDate) >= date,
  );
  if (activeLeave) {
    return {
      employeeId: employee.id,
      employeeName: employee.name,
      date,
      status: "present",
      workMode: activeLeave.type === "vacation" ? "ferias" : "justificada",
      source: "auto_os",
      workedMinutes: 0,
      overtimeMinutes: 0,
      lateMinutes: 0,
      reason:
        activeLeave.type === "vacation"
          ? "Em Férias Aprovadas"
          : `Ausência Justificada (${activeLeave.type})`,
    };
  }

  // 3. Training on that date
  const activeTraining = trainings.find(
    (t) =>
      empIds.has(t.employeeId) &&
      t.status !== "expirada" &&
      getIsoDateOnly(t.completionDate) === date,
  );
  if (activeTraining) {
    return {
      employeeId: employee.id,
      employeeName: employee.name,
      date,
      status: "present",
      workMode: "formacao",
      source: "auto_os",
      workedMinutes: Math.round((activeTraining.hours || 8) * 60),
      overtimeMinutes: 0,
      lateMinutes: 0,
      reason: `Formação: ${activeTraining.title}`,
    };
  }

  // 4. Geo logs for this user/employee on date
  const dayGeo = geoLogs
    .filter((g) => {
      const gDate = getIsoDateOnly(g.timestamp);
      if (gDate !== date) return false;
      if (g.userId && empIds.has(g.userId)) return true;
      return Boolean(g.userName && g.userName.trim().toLowerCase() === empNameNorm);
    })
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

  // 5. External field ServiceOrders or ServiceSchedules on that date
  const dayOS = serviceOrders.find((os) => {
    const matchesTech =
      os.technician?.trim().toLowerCase() === empNameNorm ||
      os.secondaryTechnician?.trim().toLowerCase() === empNameNorm ||
      (Array.isArray(os.team) &&
        os.team.some(
          (m) =>
            (m.id && empIds.has(m.id)) ||
            m.name?.trim().toLowerCase() === empNameNorm,
        ));
    if (!matchesTech) return false;
    const checkInDate = getIsoDateOnly(os.checkInAt);
    const checkOutDate = getIsoDateOnly(os.checkOutAt);
    const updatedDate = getIsoDateOnly(os.updatedAt);
    const createdDate = getIsoDateOnly(os.createdAt);
    return (
      checkInDate === date ||
      checkOutDate === date ||
      (os.serviceType === "externo" && (updatedDate === date || createdDate === date))
    );
  });

  const daySchedule = serviceSchedules.find((s) => {
    const matchesTech =
      (s.technicianId && empIds.has(s.technicianId)) ||
      s.technicianName?.trim().toLowerCase() === empNameNorm;
    if (!matchesTech) return false;
    return getIsoDateOnly(s.scheduledDate) === date && s.status !== "cancelled" && s.status !== "cancelado";
  });

  const expectedStartMinutes =
    parseHHmmToMinutes(workSchedule?.startTime) ?? 8 * 60;
  const expectedDailyMinutes =
    Math.round((workSchedule?.dailyHours || settings.standardDailyWorkHours || 8) * 60);
  const toleranceMinutes =
    workSchedule?.toleranceMinutes ?? settings.lateToleranceMinutes ?? 15;

  if (dayGeo.length > 0) {
    const firstIn = dayGeo.find((g) => g.action === "entrada") || dayGeo[0];
    const lastOut = [...dayGeo].reverse().find((g) => g.action === "saida");
    const checkInTime = formatTimeHHmm(firstIn.timestamp);
    const checkOutTime = formatTimeHHmm(lastOut?.timestamp);

    const checkInMins = parseHHmmToMinutes(checkInTime);
    const lateMinutes =
      checkInMins !== null && checkInMins > expectedStartMinutes + toleranceMinutes
        ? checkInMins - expectedStartMinutes
        : 0;

    let workedMinutes = 0;
    if (firstIn && lastOut) {
      const diff = Math.round(
        (Date.parse(lastOut.timestamp) - Date.parse(firstIn.timestamp)) / 60000,
      );
      workedMinutes = Math.max(0, diff - (workSchedule?.breakMinutes || 60));
    }

    const overtimeMinutes = Math.max(0, workedMinutes - expectedDailyMinutes);
    const isField = !firstIn.isWithinGeofence || Boolean(dayOS) || Boolean(daySchedule?.locationType !== "instalacoes_amatec");

    return {
      employeeId: employee.id,
      employeeName: employee.name,
      date,
      status: lateMinutes > 0 ? "late" : "present",
      workMode: dayOS || daySchedule ? "campo_os" : isField ? "externo" : "sede",
      source: "geo",
      checkIn: checkInTime,
      checkOut: checkOutTime,
      workedMinutes,
      overtimeMinutes,
      lateMinutes,
      serviceOrderId: dayOS?.id || firstIn.serviceOrderId || daySchedule?.serviceOrderId,
      osNumber: dayOS?.osNumber || firstIn.osNumber || daySchedule?.osNumber,
      scheduleId: daySchedule?.id,
      reason:
        dayOS || daySchedule
          ? `Ponto GPS + Atividade Externa (${dayOS?.osNumber || daySchedule?.osNumber || "OS/Visita"})`
          : firstIn.isWithinGeofence
            ? "Ponto GPS na Sede"
            : "Ponto GPS em Trabalho Externo",
    };
  }

  // No HQ geo check-in, check if employee has active field OS / external schedule
  if ((settings.enableAutoFieldPresenceFromOS ?? true) && (dayOS || daySchedule)) {
    return {
      employeeId: employee.id,
      employeeName: employee.name,
      date,
      status: "present",
      workMode: "campo_os",
      source: "auto_os",
      workedMinutes: expectedDailyMinutes,
      overtimeMinutes: 0,
      lateMinutes: 0,
      serviceOrderId: dayOS?.id || daySchedule?.serviceOrderId,
      osNumber: dayOS?.osNumber || daySchedule?.osNumber,
      scheduleId: daySchedule?.id,
      reason: `Atendimento Externo / OS (${dayOS?.osNumber || daySchedule?.osNumber || daySchedule?.clientName || "Campo"})`,
    };
  }

  // Weekend / non-working day check according to WorkSchedule
  const dateObj = new Date(`${date}T00:00:00Z`);
  const dayOfWeek = dateObj.getUTCDay();
  const workingDays = workSchedule?.weeklyDays || [1, 2, 3, 4, 5];
  if (!workingDays.includes(dayOfWeek)) {
    return {
      employeeId: employee.id,
      employeeName: employee.name,
      date,
      status: "present",
      workMode: "folga",
      source: "auto_os",
      workedMinutes: 0,
      overtimeMinutes: 0,
      lateMinutes: 0,
      reason: "Descanso Semanal / Folga de Escala",
    };
  }

  return {
    employeeId: employee.id,
    employeeName: employee.name,
    date,
    status: "absent",
    workMode: "justificada",
    source: "auto_os",
    workedMinutes: 0,
    overtimeMinutes: 0,
    lateMinutes: 0,
    reason: "Sem registo de ponto nem OS externa na data",
  };
}

export interface ObjectiveEmployeeKPIs {
  employeeId: string;
  osAssigned: number;
  osCompleted: number;
  firstTimeFixRatePct: number;
  recurrenceRatePct: number;
  avgClientRating: number | null;
  punctualityRatePct: number | null;
  attendanceDaysPresent: number;
  attendanceDaysAbsent: number;
  attendanceDaysLate: number;
  attendanceRatePct: number | null;
  completedTrainingsCount: number;
  totalTrainingHours: number;
  disciplinaryWarningsCount: number;
  commendationsCount: number;
  approvedCommissionsTotal: number;
  pendingCommissionsTotal: number;
  avgHRReviewRating: number | null;
  qualityScore: number;
}

export function calculateObjectiveEmployeeKPIs({
  employee,
  orders = [],
  serviceSchedules = [],
  attendance = [],
  performanceReviews = [],
  trainings = [],
  disciplinaryRecords = [],
  commissionEntries = [],
  period = "all",
}: {
  employee: Employee;
  orders?: ServiceOrder[];
  serviceSchedules?: ServiceSchedule[];
  attendance?: Attendance[];
  performanceReviews?: PerformanceReview[];
  trainings?: HRTraining[];
  disciplinaryRecords?: HRDisciplinaryRecord[];
  commissionEntries?: CommissionEntry[];
  period?: string;
}): ObjectiveEmployeeKPIs {
  const empIds = new Set(
    [employee.id, employee.userId].filter(Boolean) as string[],
  );

  const techStatsList = computeTechnicianProductivity({
    orders,
    employees: [employee],
    serviceSchedules,
    performanceReviews,
    period,
  });
  const techStat = techStatsList.find((t) => t.technicianId === employee.id);

  const empAttendance = attendance.filter((a) => {
    if (!empIds.has(a.employeeId)) return false;
    if (period !== "all") {
      return getIsoDateOnly(a.date).startsWith(period);
    }
    return true;
  });

  const attendanceDaysPresent = empAttendance.filter(
    (a) => a.status === "present" || a.status === "half_day",
  ).length;
  const attendanceDaysLate = empAttendance.filter((a) => a.status === "late").length;
  const attendanceDaysAbsent = empAttendance.filter((a) => a.status === "absent").length;
  const totalAtt = attendanceDaysPresent + attendanceDaysLate + attendanceDaysAbsent;
  const attendanceRatePct =
    totalAtt > 0
      ? Math.round(((attendanceDaysPresent + attendanceDaysLate * 0.5) / totalAtt) * 1000) / 10
      : null;

  const empTrainings = trainings.filter((t) => empIds.has(t.employeeId));
  const completedTrainings = empTrainings.filter((t) => t.status === "concluida");
  const totalTrainingHours = completedTrainings.reduce(
    (sum, t) => sum + (Number(t.hours) || 0),
    0,
  );

  const empDisc = disciplinaryRecords.filter((d) => empIds.has(d.employeeId));
  const disciplinaryWarningsCount = empDisc.filter((d) =>
    ["advertencia_verbal", "advertencia_escrita", "suspensao"].includes(d.type),
  ).length;
  const commendationsCount = empDisc.filter((d) => d.type === "elogio").length;

  const empComm = commissionEntries.filter((c) => {
    if (!empIds.has(c.technicianId) && c.technicianName?.trim().toLowerCase() !== employee.name.trim().toLowerCase()) {
      return false;
    }
    if (period !== "all") return c.period === period;
    return true;
  });

  const approvedCommissionsTotal = empComm
    .filter((c) => c.status === "approved" || c.status === "paid")
    .reduce((s, c) => s + (Number(c.commissionAmount) || 0), 0);
  const pendingCommissionsTotal = empComm
    .filter((c) => c.status === "pending")
    .reduce((s, c) => s + (Number(c.commissionAmount) || 0), 0);

  const empReviews = performanceReviews.filter((r) => empIds.has(r.employeeId));
  const avgHRReviewRating =
    empReviews.length > 0
      ? Math.round(
          (empReviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / empReviews.length) *
            10,
        ) / 10
      : employee.performanceRating && employee.performanceRating > 0
        ? employee.performanceRating
        : null;

  return {
    employeeId: employee.id,
    osAssigned: techStat?.assignedCount || 0,
    osCompleted: techStat?.completedCount || 0,
    firstTimeFixRatePct: techStat?.firstTimeFixRatePct || 0,
    recurrenceRatePct: techStat?.recurrenceRatePct || 0,
    avgClientRating: techStat?.avgClientRating ?? null,
    punctualityRatePct: techStat?.punctualityRatePct ?? attendanceRatePct,
    attendanceDaysPresent,
    attendanceDaysAbsent,
    attendanceDaysLate,
    attendanceRatePct,
    completedTrainingsCount: completedTrainings.length,
    totalTrainingHours,
    disciplinaryWarningsCount,
    commendationsCount,
    approvedCommissionsTotal: Math.round(approvedCommissionsTotal * 100) / 100,
    pendingCommissionsTotal: Math.round(pendingCommissionsTotal * 100) / 100,
    avgHRReviewRating,
    qualityScore: techStat?.qualityScore || 0,
  };
}

export interface HRTeamAggregateMetrics {
  totalHeadcount: number;
  activeCount: number;
  onVacationCount: number;
  suspendedCount: number;
  terminatedCount: number;
  expiringContracts30d: number;
  monthlyPayrollBruto: number;
  monthlyPayrollLiquido: number;
  monthlyIrtTotal: number;
  monthlyInssTotal: number;
  monthlyEmployerInssTotal: number;
  realAbsenceRatePct: number | null;
  realTurnoverRatePct: number | null;
  avgPerformanceRating: number | null;
}

export function computeHRTeamMetrics({
  employees = [],
  payrolls = [],
  attendance = [],
  performanceReviews = [],
  monthStr = new Date().toISOString().slice(0, 7),
}: {
  employees?: Employee[];
  payrolls?: Payroll[];
  attendance?: Attendance[];
  performanceReviews?: PerformanceReview[];
  monthStr?: string;
}): HRTeamAggregateMetrics {
  const totalHeadcount = employees.length;
  let activeCount = 0;
  let onVacationCount = 0;
  let suspendedCount = 0;
  let terminatedCount = 0;

  const now = new Date();
  const in30Days = new Date();
  in30Days.setDate(now.getDate() + 30);
  let expiringContracts30d = 0;

  employees.forEach((emp) => {
    const st = normalizeEmployeeStatus(emp.status);
    if (st === "activo") activeCount++;
    else if (st === "ferias" || st === "licenca") onVacationCount++;
    else if (st === "suspenso") suspendedCount++;
    else if (st === "desligado") terminatedCount++;

    if (emp.contractExpirationDate && st !== "desligado") {
      const exp = new Date(emp.contractExpirationDate);
      if (!Number.isNaN(exp.getTime()) && exp >= now && exp <= in30Days) {
        expiringContracts30d++;
      }
    }
  });

  const monthPayrolls = payrolls.filter((p) => p.month === monthStr);
  const monthlyPayrollBruto = monthPayrolls.reduce(
    (s, p) => s + (Number(p.grossSalary) || 0),
    0,
  );
  const monthlyPayrollLiquido = monthPayrolls.reduce(
    (s, p) => s + (Number(p.netSalary) || 0),
    0,
  );
  const monthlyIrtTotal = monthPayrolls.reduce((s, p) => s + (Number(p.irt) || 0), 0);
  const monthlyInssTotal = monthPayrolls.reduce(
    (s, p) => s + (Number(p.inssEmployee) || 0),
    0,
  );
  const monthlyEmployerInssTotal = monthPayrolls.reduce(
    (s, p) => s + (Number(p.inssEmployer) || 0),
    0,
  );

  const monthAtt = attendance.filter((a) => getIsoDateOnly(a.date).startsWith(monthStr));
  const absCount = monthAtt.filter((a) => a.status === "absent").length;
  const realAbsenceRatePct =
    monthAtt.length > 0 ? Math.round((absCount / monthAtt.length) * 1000) / 10 : null;

  const realTurnoverRatePct =
    totalHeadcount > 0
      ? Math.round((terminatedCount / totalHeadcount) * 1000) / 10
      : null;

  const validRatings =
    performanceReviews.length > 0
      ? performanceReviews.map((r) => Number(r.rating) || 0).filter((n) => n > 0)
      : employees.map((e) => Number(e.performanceRating) || 0).filter((n) => n > 0);
  const avgPerformanceRating =
    validRatings.length > 0
      ? Math.round((validRatings.reduce((s, n) => s + n, 0) / validRatings.length) * 10) / 10
      : null;

  return {
    totalHeadcount,
    activeCount,
    onVacationCount,
    suspendedCount,
    terminatedCount,
    expiringContracts30d,
    monthlyPayrollBruto,
    monthlyPayrollLiquido,
    monthlyIrtTotal,
    monthlyInssTotal,
    monthlyEmployerInssTotal,
    realAbsenceRatePct,
    realTurnoverRatePct,
    avgPerformanceRating,
  };
}
