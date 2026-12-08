// Angola Payroll Rules and Rates for IRT 2026 (Lei n.º 14/25 - OGE 2026)

export interface IrtBracket {
  limitMin: number;
  limitMax: number | null; // null means no upper limit
  fixedAmount: number;
  rate: number; // e.g., 0.13 for 13%
}

import type { HRSettings } from "../types";

export const PAYROLL_CONSTANTS = {
  // INSS Rates (Angola)
  INSS_EMPLOYEE_RATE: 0.03, // 3%
  INSS_EMPLOYER_RATE: 0.08, // 8%

  // Subsidy Exemptions (evaluated individually)
  FOOD_SUBSIDY_EXEMPTION: 30000, // 30,000 Kz
  TRANSPORT_SUBSIDY_EXEMPTION: 30000, // 30,000 Kz
};

export const DEFAULT_HR_SETTINGS: HRSettings = {
  id: "default",
  companyId: "amatec",
  inssEmployeeRate: PAYROLL_CONSTANTS.INSS_EMPLOYEE_RATE,
  inssEmployerRate: PAYROLL_CONSTANTS.INSS_EMPLOYER_RATE,
  foodSubsidyExemption: PAYROLL_CONSTANTS.FOOD_SUBSIDY_EXEMPTION,
  transportSubsidyExemption: PAYROLL_CONSTANTS.TRANSPORT_SUBSIDY_EXEMPTION,
  defaultFoodSubsidyDaily: 2500,
  defaultTransportSubsidyDaily: 2000,
  standardMonthlyWorkDays: 22,
  standardDailyWorkHours: 8,
  overtimeMultiplierWeekday: 1.5,
  overtimeMultiplierHoliday: 2.0,
  lateToleranceMinutes: 15,
  defaultAnnualVacationDays: 22,
  enableAutoFieldPresenceFromOS: true,
  fiscalDisclaimerNote:
    "Parâmetros baseados na LGT Angola, INSS (3%/8%) e IRT OGE 2026 (Lei n.º 14/25). Validar periodicamente com contabilista certificado ou especialista laboral.",
};

// Official 11 Brackets for IRT 2026 (Lei n.º 14/25 - OGE 2026)
export const IRT_2026_BRACKETS: IrtBracket[] = [
  { limitMin: 0, limitMax: 150000, fixedAmount: 0, rate: 0.0 }, // Isento up to 150,000 Kz
  { limitMin: 150000, limitMax: 200000, fixedAmount: 12500, rate: 0.16 }, // 12,500 + 16% on excess of 150,000 Kz
  { limitMin: 200000, limitMax: 300000, fixedAmount: 31250, rate: 0.18 }, // 31,250 + 18% on excess of 200,000 Kz
  { limitMin: 300000, limitMax: 500000, fixedAmount: 49250, rate: 0.19 }, // 49,250 + 19% on excess of 300,000 Kz
  { limitMin: 500000, limitMax: 1000000, fixedAmount: 87250, rate: 0.20 }, // 87,250 + 20% on excess of 500,000 Kz
  { limitMin: 1000000, limitMax: 1500000, fixedAmount: 187250, rate: 0.21 }, // 187,250 + 21% on excess of 1,000,000 Kz
  { limitMin: 1500000, limitMax: 2000000, fixedAmount: 292250, rate: 0.22 }, // 292,250 + 22% on excess of 1,500,000 Kz
  { limitMin: 2000000, limitMax: 2500000, fixedAmount: 402250, rate: 0.23 }, // 402,250 + 23% on excess of 2,000,000 Kz
  { limitMin: 2500000, limitMax: 5000000, fixedAmount: 517250, rate: 0.24 }, // 517,250 + 24% on excess of 2,500,000 Kz
  { limitMin: 5000000, limitMax: 10000000, fixedAmount: 1117250, rate: 0.245 }, // 1,117,250 + 24.5% on excess of 5,000,000 Kz
  { limitMin: 10000000, limitMax: null, fixedAmount: 2342250, rate: 0.25 }, // 2,342,250 + 25% on excess of 10,000,000 Kz
];

/**
 * Calculates IRT based on the 11 brackets of OGE 2026 (Lei n.º 14/25)
 * Formula: IRT = Parcela Fixa + (Rendimento Colectável - Limite Inferior) * Taxa
 */
export function calculateIrt(
  taxableSalary: number,
  brackets: IrtBracket[] = IRT_2026_BRACKETS,
): number {
  const safeTaxable = Math.max(0, Number(taxableSalary) || 0);
  const exemptCeiling = brackets[0]?.rate === 0 ? brackets[0].limitMax ?? 150000 : 150000;

  if (safeTaxable <= exemptCeiling) {
    return 0;
  }

  const bracket = brackets.find(
    (b) => safeTaxable > b.limitMin && (b.limitMax === null || safeTaxable <= b.limitMax),
  );

  if (!bracket) {
    return 0;
  }

  return Math.max(
    0,
    bracket.fixedAmount + (safeTaxable - bracket.limitMin) * bracket.rate,
  );
}
