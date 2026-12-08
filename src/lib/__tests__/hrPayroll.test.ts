import { describe, expect, it } from "vitest";
import type {
  Attendance,
  CommissionEntry,
  Employee,
  HRTraining,
  LeaveRequest,
  Payroll,
  PayrollAdvance,
  PerformanceReview,
  ServiceOrder,
  ServiceSchedule,
  WorkSchedule,
} from "../../types";
import { calculateIrt, DEFAULT_HR_SETTINGS } from "../../constants/payrollRules";
import {
  calculatePayrollDetailed,
  computeMonthlyFiscalSummary,
  gatherEmployeeMonthInputs,
} from "../payrollEngine";
import {
  buildMAPTSSVacationMapRows,
  calculateObjectiveEmployeeKPIs,
  calculateVacationBalance,
  classifyDailyAttendance,
  computeHRTeamMetrics,
} from "../hrManagement";

const EMP_ACTIVE: Employee = {
  id: "emp_1",
  userId: "uid_1",
  name: "Carlos Mendes",
  nif: "500123456LA041",
  inssNumber: "INSS-901",
  role: "tecnico",
  function: "Técnico Sénior",
  department: "Assistência Técnica",
  status: "active",
  baseSalary: 200000,
  foodSubsidy: 30000,
  transportSubsidy: 35000, // 5,000 above 30k exemption
  otherSubsidies: 0,
  workDays: 22,
  createdAt: "2025-01-10T08:00:00.000Z",
};

const WORK_SCHEDULE: WorkSchedule = {
  id: "ws_1",
  name: "Horário Comercial Sede",
  type: "fixo",
  startTime: "08:00",
  endTime: "17:00",
  breakMinutes: 60,
  dailyHours: 8,
  weeklyDays: [1, 2, 3, 4, 5],
  toleranceMinutes: 15,
  isDefault: true,
  active: true,
  createdAt: "2026-01-01T00:00:00.000Z",
};

describe("Angolan OGE 2026 Payroll Engine & INSS", () => {
  it("applies OGE 2026 IRT brackets accurately (150k exempt, progressive above 150k)", () => {
    expect(calculateIrt(150000)).toBe(0);
    expect(calculateIrt(149999)).toBe(0);
    // 180,000 -> 12,500 + (30,000 * 0.16) = 17,300
    expect(calculateIrt(180000)).toBe(17300);
    // 250,000 -> 31,250 + (50,000 * 0.18) = 40,250
    expect(calculateIrt(250000)).toBe(40250);
  });

  it("computes INSS 3%/8%, individual 30k subsidy exemptions, overtime, commissions, and advances", () => {
    const attendance: Attendance[] = [
      {
        id: "att_1",
        employeeId: "emp_1",
        employeeName: "Carlos Mendes",
        date: "2026-11-03",
        status: "present",
        overtimeMinutes: 120, // 2 hours
        lateMinutes: 0,
        createdAt: "2026-11-03T08:00:00.000Z",
      },
      {
        id: "att_2",
        employeeId: "emp_1",
        employeeName: "Carlos Mendes",
        date: "2026-11-04",
        status: "absent",
        isJustified: true, // justified absence -> 0 deduction
        createdAt: "2026-11-04T08:00:00.000Z",
      },
      {
        id: "att_3",
        employeeId: "emp_1",
        employeeName: "Carlos Mendes",
        date: "2026-11-05",
        status: "absent",
        isJustified: false, // 1 unjustified day
        createdAt: "2026-11-05T08:00:00.000Z",
      },
    ];

    const commissions: CommissionEntry[] = [
      {
        id: "comm_1",
        technicianId: "emp_1",
        technicianName: "Carlos Mendes",
        serviceOrderId: "os_1",
        osNumber: "OS-001",
        ruleId: "rule_1",
        ruleName: "Comissão OS",
        participationPercentage: 100,
        baseAmount: 100000,
        commissionAmount: 10000,
        period: "2026-11",
        status: "approved",
        createdAt: "2026-11-10T10:00:00.000Z",
      },
      {
        id: "comm_2_pending",
        technicianId: "emp_1",
        technicianName: "Carlos Mendes",
        serviceOrderId: "os_2",
        osNumber: "OS-002",
        ruleId: "rule_1",
        ruleName: "Comissão OS",
        participationPercentage: 100,
        baseAmount: 50000,
        commissionAmount: 5000,
        period: "2026-11",
        status: "pending", // not approved yet -> ignored
        createdAt: "2026-11-11T10:00:00.000Z",
      },
    ];

    const advances: PayrollAdvance[] = [
      {
        id: "adv_1",
        employeeId: "emp_1",
        employeeName: "Carlos Mendes",
        month: "2026-11",
        amount: 20000,
        reason: "Adiantamento escolar",
        status: "aprovado",
        createdAt: "2026-11-12T08:00:00.000Z",
      },
    ];

    const gathered = gatherEmployeeMonthInputs({
      employee: EMP_ACTIVE,
      monthStr: "2026-11",
      attendance,
      commissionEntries: commissions,
      advances,
    });

    expect(gathered.absences).toBe(1);
    expect(gathered.justifiedAbsences).toBe(1);
    expect(gathered.overtimeHours).toBe(2);
    expect(gathered.commissionAmount).toBe(10000);
    expect(gathered.advanceDeduction).toBe(20000);

    const result = calculatePayrollDetailed(
      {
        employee: EMP_ACTIVE,
        absences: gathered.absences,
        overtimeHours: gathered.overtimeHours,
        commissionAmount: gathered.commissionAmount,
        advanceDeduction: gathered.advanceDeduction,
        isPunctual: false,
        isParticipative: false,
        reportQuality: 0,
      },
      DEFAULT_HR_SETTINGS,
    );

    // dailyRate = 200000 / 22 = 9090.909... hourlyRate = 1136.3636...
    // overtime 2h * 1.5 * 1136.3636 = 3409.09
    expect(result.overtimeAmount).toBeCloseTo(3409.09, 2);
    // inssBase = 200000 + 10000 + 3409.09 = 213409.09
    // inssEmployee 3% = 6402.27; inssEmployer 8% = 17072.73
    expect(result.inssEmployee).toBeCloseTo(6402.27, 2);
    expect(result.inssEmployer).toBeCloseTo(17072.73, 2);
    // foodExempt = 30000, foodTaxable = 0; transportExempt = 30000, transportTaxable = 5000
    expect(result.breakdown.foodSubsidyExempt).toBe(30000);
    expect(result.breakdown.transportSubsidyTaxable).toBe(5000);
    // taxableSalary = 213409.09 - 6402.27 + 5000 = 212006.82
    expect(result.taxableSalary).toBeCloseTo(212006.82, 2);
    expect(result.irt).toBeGreaterThan(0);
    expect(result.netSalary).toBeLessThan(result.grossSalary);
  });

  it("summarizes monthly fiscal totals across processed payrolls", () => {
    const payrolls: Payroll[] = [
      {
        id: "p1",
        employeeId: "emp_1",
        employeeName: "Carlos Mendes",
        month: "2026-11",
        baseSalary: 200000,
        foodSubsidy: 30000,
        transportSubsidy: 30000,
        otherSubsidies: 0,
        revenueGenerated: 0,
        absences: 0,
        isPunctual: true,
        isParticipative: true,
        reportQuality: 3,
        bonusPercentage: 4,
        grossSalary: 278000,
        inssEmployee: 6240,
        taxableSalary: 201760,
        irt: 31566.8,
        netSalary: 240193.2,
        inssEmployer: 16640,
        commissionAmount: 10000,
        createdAt: "2026-11-30T10:00:00.000Z",
      },
    ];
    const summary = computeMonthlyFiscalSummary(payrolls, "2026-11");
    expect(summary.count).toBe(1);
    expect(summary.totalInssCombined).toBeCloseTo(22880, 2);
    expect(summary.totalIrt).toBeCloseTo(31566.8, 2);
    expect(summary.totalCommissions).toBe(10000);
  });
});

describe("LGT Vacations, Field OS Attendance, KPIs & Team Metrics", () => {
  it("calculates 22 business days entitlement and MAPTSS export excluding terminated staff", () => {
    const leaves: LeaveRequest[] = [
      {
        id: "l_1",
        employeeId: "emp_1",
        employeeName: "Carlos Mendes",
        type: "vacation",
        startDate: "2026-08-03", // Mon
        endDate: "2026-08-07", // Fri -> 5 business days
        reason: "Férias anuais",
        status: "approved",
        createdAt: "2026-07-15T09:00:00.000Z",
      },
      {
        id: "l_2",
        employeeId: "emp_1",
        employeeName: "Carlos Mendes",
        type: "vacation",
        startDate: "2026-12-21", // Mon
        endDate: "2026-12-23", // Wed -> 3 business days pending
        reason: "Natal",
        status: "pending",
        createdAt: "2026-11-10T09:00:00.000Z",
      },
    ];

    const bal = calculateVacationBalance(EMP_ACTIVE, leaves, 2026);
    expect(bal.annualEntitlementDays).toBe(22);
    expect(bal.usedDays).toBe(5);
    expect(bal.pendingDays).toBe(3);
    expect(bal.remainingDays).toBe(17);

    const formerEmployee: Employee = {
      ...EMP_ACTIVE,
      id: "emp_old",
      name: "Ex Colaborador",
      status: "desligado",
    };
    const maptssRows = buildMAPTSSVacationMapRows([EMP_ACTIVE, formerEmployee], leaves, 2026);
    expect(maptssRows).toHaveLength(1);
    expect(maptssRows[0].Saldo_Disponivel).toBe(17);
  });

  it("auto-recognizes field OS and schedules as valid attendance without false absence", () => {
    const externalOS: ServiceOrder = {
      id: "os_ext_1",
      osNumber: "OS-2026/0120",
      clientId: "c1",
      clientName: "Banco Sol",
      equipmentType: "UPS",
      brand: "APC",
      model: "10kVA",
      serialNumber: "SN99",
      equipmentCondition: "Bom",
      reportedDefect: "Alarme bateria",
      partsUsed: [],
      technician: "Carlos Mendes",
      serviceType: "externo",
      checkInAt: "2026-11-16T08:30:00.000Z",
      cost: 0,
      priceCharged: 85000,
      status: "reparacao",
      createdAt: "2026-11-16T08:00:00.000Z",
      updatedAt: "2026-11-16T10:00:00.000Z",
    };

    const schedule: ServiceSchedule = {
      id: "sch_1",
      clientId: "c1",
      clientName: "Banco Sol",
      technicianId: "emp_1",
      technicianName: "Carlos Mendes",
      device: "UPS APC 10kVA",
      defect: "Alarme bateria",
      observations: "Visita técnica externa",
      scheduledDate: "2026-11-17T09:00:00.000Z",
      status: "confirmado",
      locationType: "domicilio",
      createdAt: "2026-11-15T10:00:00.000Z",
    };

    // Monday with external OS check-in and no HQ geo log -> campo_os present
    const dayWithOS = classifyDailyAttendance({
      employee: EMP_ACTIVE,
      date: "2026-11-16",
      serviceOrders: [externalOS],
      workSchedule: WORK_SCHEDULE,
    });
    expect(dayWithOS.status).toBe("present");
    expect(dayWithOS.workMode).toBe("campo_os");
    expect(dayWithOS.source).toBe("auto_os");

    // Tuesday with scheduled client visit -> campo_os present
    const dayWithSched = classifyDailyAttendance({
      employee: EMP_ACTIVE,
      date: "2026-11-17",
      serviceSchedules: [schedule],
      workSchedule: WORK_SCHEDULE,
    });
    expect(dayWithSched.status).toBe("present");
    expect(dayWithSched.workMode).toBe("campo_os");

    // Saturday rest day -> folga
    const saturday = classifyDailyAttendance({
      employee: EMP_ACTIVE,
      date: "2026-11-21",
      workSchedule: WORK_SCHEDULE,
    });
    expect(saturday.workMode).toBe("folga");
    expect(saturday.status).toBe("present");

    // Weekday with neither GPS, OS, schedule, nor leave -> absent
    const missingDay = classifyDailyAttendance({
      employee: EMP_ACTIVE,
      date: "2026-11-18",
      workSchedule: WORK_SCHEDULE,
    });
    expect(missingDay.status).toBe("absent");
  });

  it("computes objective employee KPIs and team metrics strictly from real records (null when empty)", () => {
    const emptyTeam = computeHRTeamMetrics({
      employees: [],
      payrolls: [],
      attendance: [],
      performanceReviews: [],
      monthStr: "2026-11",
    });
    expect(emptyTeam.totalHeadcount).toBe(0);
    expect(emptyTeam.realAbsenceRatePct).toBeNull();
    expect(emptyTeam.realTurnoverRatePct).toBeNull();
    expect(emptyTeam.avgPerformanceRating).toBeNull();

    const trainings: HRTraining[] = [
      {
        id: "tr_1",
        employeeId: "emp_1",
        employeeName: "Carlos Mendes",
        title: "Refrigeração Industrial",
        category: "tecnica",
        hours: 16,
        status: "concluida",
        createdAt: "2026-10-01T00:00:00.000Z",
      },
    ];
    const reviews: PerformanceReview[] = [
      {
        id: "rev_1",
        employeeId: "emp_1",
        employeeName: "Carlos Mendes",
        reviewerId: "uid_dir",
        reviewerName: "Diretor Técnico",
        period: "2026-11",
        date: "2026-11-25",
        rating: 4.5,
        comments: "Bom desempenho",
        strengths: [],
        improvements: [],
        createdAt: "2026-11-25T10:00:00.000Z",
      },
    ];

    const kpi = calculateObjectiveEmployeeKPIs({
      employee: EMP_ACTIVE,
      trainings,
      performanceReviews: reviews,
      period: "2026-11",
    });
    expect(kpi.completedTrainingsCount).toBe(1);
    expect(kpi.totalTrainingHours).toBe(16);
    expect(kpi.avgHRReviewRating).toBe(4.5);
  });
});
