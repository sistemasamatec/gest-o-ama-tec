import {
  Attendance,
  CommissionEntry,
  Employee,
  HRSettings,
  Payroll,
  PayrollAdvance,
  PayrollCalculationBreakdown,
} from "../types";
import {
  calculateIrt,
  DEFAULT_HR_SETTINGS,
  IRT_2026_BRACKETS,
  IrtBracket,
} from "../constants/payrollRules";

export interface PayrollCalculationInput {
  employee: Employee;
  revenueGenerated?: number;
  absences?: number; // Unjustified absence days
  lateMinutes?: number;
  overtimeHours?: number;
  isHolidayOvertime?: boolean;
  isPunctual?: boolean;
  isParticipative?: boolean;
  reportQuality?: number; // 0-5%
  commissionAmount?: number;
  otherBonuses?: number;
  advanceDeduction?: number;
  otherDiscounts?: number;
}

export interface PayrollCalculationResult {
  bonusPercentage: number;
  bonusAmount: number;
  overtimeAmount: number;
  grossSalary: number;
  inssEmployee: number;
  taxableSalary: number;
  irt: number;
  netSalary: number;
  inssEmployer: number;
  absenceDeduction: number;
  lateDeduction: number;
  advanceDeduction: number;
  commissionAmount: number;
  otherDiscounts: number;
  carryOverDebt?: number;
  breakdown: PayrollCalculationBreakdown;
}

const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

export function calculatePayrollDetailed(
  input: PayrollCalculationInput,
  settings: Partial<HRSettings> = DEFAULT_HR_SETTINGS,
  irtBrackets: IrtBracket[] = IRT_2026_BRACKETS,
): PayrollCalculationResult {
  const emp = input.employee;
  const base = Math.max(0, Number(emp.baseSalary) || 0);
  const workDays =
    Number(emp.workDays) > 0
      ? Number(emp.workDays)
      : settings.standardMonthlyWorkDays || 22;
  const dailyHours = settings.standardDailyWorkHours || 8;

  const dailyRate = workDays > 0 ? base / workDays : 0;
  const hourlyRate = dailyHours > 0 ? dailyRate / dailyHours : 0;

  const rawInssEmp =
    settings.inssEmployeeRate ?? DEFAULT_HR_SETTINGS.inssEmployeeRate;
  const inssEmpRate = rawInssEmp > 1 ? rawInssEmp / 100 : rawInssEmp;
  const rawInssEmployer =
    settings.inssEmployerRate ?? DEFAULT_HR_SETTINGS.inssEmployerRate;
  const inssEmployerRate =
    rawInssEmployer > 1 ? rawInssEmployer / 100 : rawInssEmployer;
  const foodExemption =
    settings.foodSubsidyExemption ?? DEFAULT_HR_SETTINGS.foodSubsidyExemption;
  const transportExemption =
    settings.transportSubsidyExemption ??
    DEFAULT_HR_SETTINGS.transportSubsidyExemption;

  const revenue = Math.max(0, Number(input.revenueGenerated) || 0);
  const absences = Math.max(0, Number(input.absences) || 0);
  const lateMinutes = Math.max(0, Number(input.lateMinutes) || 0);
  const overtimeHours = Math.max(0, Number(input.overtimeHours) || 0);
  const commissionAmount = Math.max(0, Number(input.commissionAmount) || 0);
  const otherBonuses = Math.max(0, Number(input.otherBonuses) || 0);
  const advanceDeduction = Math.max(0, Number(input.advanceDeduction) || 0);
  const otherDiscounts = Math.max(0, Number(input.otherDiscounts) || 0);

  // Bonus calculation (preserves legacy rules while remaining transparent)
  let revenueBonus = 0;
  if (revenue >= 150000) revenueBonus = 5;
  else if (revenue >= 75000) revenueBonus = 2.5;

  const punctualityBonus = input.isPunctual ? 2 : 0;
  const participationBonus = input.isParticipative ? 2 : 0;
  const qualityBonus = Math.max(0, Math.min(5, Number(input.reportQuality) || 0));

  const bonusPercentage = Math.min(
    10,
    revenueBonus + punctualityBonus + participationBonus + qualityBonus,
  );
  const bonusAmount = round2((base * bonusPercentage) / 100);

  const overtimeMult = input.isHolidayOvertime
    ? settings.overtimeMultiplierHoliday || 2.0
    : settings.overtimeMultiplierWeekday || 1.5;
  const overtimeAmount = round2(overtimeHours * hourlyRate * overtimeMult);

  const food = Math.max(0, Number(emp.foodSubsidy) || 0);
  const transport = Math.max(0, Number(emp.transportSubsidy) || 0);
  const others = Math.max(
    0,
    Number(emp.otherSubsidies ?? emp.allowances ?? emp.housingSubsidy) || 0,
  );

  const grossSalary = round2(
    base +
      food +
      transport +
      others +
      bonusAmount +
      commissionAmount +
      overtimeAmount +
      otherBonuses,
  );

  // Angola INSS base: remuneration subject to social security (excl. food/transport up to statutory treatment)
  const inssBase = round2(
    base + others + bonusAmount + commissionAmount + overtimeAmount + otherBonuses,
  );
  const inssEmployee = round2(inssBase * inssEmpRate);
  const inssEmployer = round2(inssBase * inssEmployerRate);

  const foodTaxable = Math.max(0, food - foodExemption);
  const foodExempt = Math.max(0, food - foodTaxable);
  const transportTaxable = Math.max(0, transport - transportExemption);
  const transportExempt = Math.max(0, transport - transportTaxable);

  const taxableSalary = round2(
    Math.max(0, inssBase - inssEmployee + foodTaxable + transportTaxable),
  );
  const irt = round2(calculateIrt(taxableSalary, irtBrackets));

  const absenceDeduction = round2(dailyRate * absences);
  const lateDeduction = round2((lateMinutes / 60) * hourlyRate);
  const totalDiscounts = round2(
    inssEmployee + irt + absenceDeduction + lateDeduction + advanceDeduction + otherDiscounts,
  );
  const rawNet = round2(grossSalary - totalDiscounts);
  const netSalary = round2(Math.max(0, rawNet));
  const carryOverDebt = rawNet < 0 ? round2(Math.abs(rawNet)) : 0;
  const totalEmployerCost = round2(grossSalary + inssEmployer);

  const formulaSummary = [
    `Base ${base.toLocaleString("pt-AO")} Kz`,
    `Subsídios ${(food + transport + others).toLocaleString("pt-AO")} Kz (Isento Alim/Transp até ${foodExemption.toLocaleString("pt-AO")} / ${transportExemption.toLocaleString("pt-AO")} Kz)`,
    overtimeAmount > 0
      ? `Horas Extras ${overtimeHours}h x ${overtimeMult} = ${overtimeAmount.toLocaleString("pt-AO")} Kz`
      : null,
    commissionAmount > 0
      ? `Comissões OS ${commissionAmount.toLocaleString("pt-AO")} Kz`
      : null,
    bonusAmount > 0 ? `Bónus ${bonusPercentage}% = ${bonusAmount.toLocaleString("pt-AO")} Kz` : null,
    `INSS Trab (${(inssEmpRate * 100).toFixed(1)}%) = -${inssEmployee.toLocaleString("pt-AO")} Kz`,
    `Matéria Colectável IRT = ${taxableSalary.toLocaleString("pt-AO")} Kz -> IRT = -${irt.toLocaleString("pt-AO")} Kz`,
    absenceDeduction > 0
      ? `Faltas (${absences}d) = -${absenceDeduction.toLocaleString("pt-AO")} Kz`
      : null,
    lateDeduction > 0
      ? `Atrasos (${lateMinutes}m) = -${lateDeduction.toLocaleString("pt-AO")} Kz`
      : null,
    advanceDeduction > 0
      ? `Adiantamentos = -${advanceDeduction.toLocaleString("pt-AO")} Kz`
      : null,
  ]
    .filter(Boolean)
    .join(" • ");

  return {
    bonusPercentage,
    bonusAmount,
    overtimeAmount,
    grossSalary,
    inssEmployee,
    taxableSalary,
    irt,
    netSalary,
    carryOverDebt,
    inssEmployer,
    absenceDeduction,
    lateDeduction,
    advanceDeduction,
    commissionAmount,
    otherDiscounts,
    breakdown: {
      baseSalary: base,
      dailyRate: round2(dailyRate),
      hourlyRate: round2(hourlyRate),
      foodSubsidyTotal: food,
      foodSubsidyExempt: foodExempt,
      foodSubsidyTaxable: foodTaxable,
      transportSubsidyTotal: transport,
      transportSubsidyExempt: transportExempt,
      transportSubsidyTaxable: transportTaxable,
      otherSubsidies: others,
      overtimeHours,
      overtimeAmount,
      bonusPercentage,
      bonusAmount,
      commissionAmount,
      otherBonuses,
      grossSalary,
      inssBase,
      inssEmployeeRate: inssEmpRate,
      inssEmployee,
      inssEmployerRate,
      inssEmployer,
      taxableSalary,
      irt,
      absenceDeduction,
      lateDeduction,
      advanceDeduction,
      otherDiscounts,
      totalDiscounts,
      netSalary,
      totalEmployerCost,
      formulaSummary,
    },
  };
}

export function gatherEmployeeMonthInputs({
  employee,
  monthStr,
  attendance = [],
  commissionEntries = [],
  advances = [],
  fallbackRevenue = 0,
  fallbackCommission = 0,
}: {
  employee: Employee;
  monthStr: string;
  attendance?: Attendance[];
  commissionEntries?: CommissionEntry[];
  advances?: PayrollAdvance[];
  fallbackRevenue?: number;
  fallbackCommission?: number;
}) {
  const empIds = new Set(
    [employee.id, employee.userId].filter(Boolean) as string[],
  );
  const empNameNorm = employee.name.trim().toLowerCase();

  const monthAtt = attendance.filter((a) => {
    const d = typeof a.date === "string" ? a.date : "";
    return empIds.has(a.employeeId) && d.startsWith(monthStr);
  });

  const unjustifiedAbsentDays = monthAtt.filter(
    (a) => a.status === "absent" && !a.isJustified,
  ).length;
  const justifiedAbsentDays = monthAtt.filter(
    (a) => a.status === "absent" && a.isJustified,
  ).length;
  const halfDays = monthAtt.filter((a) => a.status === "half_day").length;
  const lateDays = monthAtt.filter((a) => a.status === "late").length;
  const lateMinutes = monthAtt.reduce(
    (s, a) => s + (Number(a.lateMinutes) || 0),
    0,
  );
  const overtimeHours = round2(
    monthAtt.reduce((s, a) => s + (Number(a.overtimeMinutes) || 0), 0) / 60,
  );
  const workedDays = monthAtt.filter(
    (a) => a.status === "present" || a.status === "late" || a.status === "half_day",
  ).length;

  const approvedCommissions = commissionEntries.filter(
    (c) =>
      c.period === monthStr &&
      c.status === "approved" &&
      !c.payrollId &&
      (empIds.has(c.technicianId) ||
        c.technicianName?.trim().toLowerCase() === empNameNorm),
  );

  const approvedCommissionAmount = round2(
    approvedCommissions.reduce((s, c) => s + (Number(c.commissionAmount) || 0), 0),
  );
  const commissionAmount =
    approvedCommissionAmount > 0 ? approvedCommissionAmount : fallbackCommission;
  const commissionEntryIds = approvedCommissions.map((c) => c.id);

  const monthAdvances = advances.filter(
    (adv) =>
      adv.month === monthStr &&
      adv.status === "aprovado" &&
      !adv.payrollId &&
      empIds.has(adv.employeeId),
  );
  const advanceDeduction = round2(
    monthAdvances.reduce((s, a) => s + (Number(a.amount) || 0), 0),
  );

  return {
    absences: unjustifiedAbsentDays + halfDays * 0.5,
    justifiedAbsences: justifiedAbsentDays,
    unjustifiedAbsences: unjustifiedAbsentDays,
    lateDays,
    lateMinutes,
    overtimeHours,
    workedDays,
    hasAttendanceRecords: monthAtt.length > 0,
    isPunctual: monthAtt.length > 0 && lateDays === 0,
    isParticipative: monthAtt.length > 0 && unjustifiedAbsentDays <= 1,
    commissionAmount,
    commissionEntryIds,
    advanceDeduction,
    advanceIds: monthAdvances.map((a) => a.id),
    revenueGenerated: fallbackRevenue,
  };
}

export function computeMonthlyFiscalSummary(payrolls: Payroll[], monthStr: string) {
  const list = payrolls.filter((p) => {
    if (p.month !== monthStr) return false;
    const st = String(p.status || "").toLowerCase();
    return st !== "rascunho" && st !== "anulado" && st !== "cancelled";
  });
  return {
    month: monthStr,
    count: list.length,
    totalGross: round2(list.reduce((s, p) => s + (Number(p.grossSalary) || 0), 0)),
    totalNet: round2(list.reduce((s, p) => s + (Number(p.netSalary) || 0), 0)),
    totalIrt: round2(list.reduce((s, p) => s + (Number(p.irt) || 0), 0)),
    totalInssEmployee: round2(
      list.reduce((s, p) => s + (Number(p.inssEmployee) || 0), 0),
    ),
    totalInssEmployer: round2(
      list.reduce((s, p) => s + (Number(p.inssEmployer) || 0), 0),
    ),
    totalInssCombined: round2(
      list.reduce(
        (s, p) => s + (Number(p.inssEmployee) || 0) + (Number(p.inssEmployer) || 0),
        0,
      ),
    ),
    totalCommissions: round2(
      list.reduce((s, p) => s + (Number(p.commissionAmount) || 0), 0),
    ),
  };
}
