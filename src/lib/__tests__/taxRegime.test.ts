import { describe, it, expect } from "vitest";
import {
  getTaxRegime,
  getDefaultVatRate,
  getDefaultExemption,
  FALLBACK_EXEMPTION_CODE,
} from "../taxRegime";
import { calculateIrt, IRT_2026_BRACKETS } from "../../constants/payrollRules";

describe("taxRegime — fonte única do regime fiscal", () => {
  it("sem regime definido assume Exclusão (0%)", () => {
    expect(getTaxRegime(undefined)).toBe("exclusao");
    expect(getTaxRegime(null)).toBe("exclusao");
    expect(getDefaultVatRate({})).toBe(0);
  });

  it("taxa por regime: exclusão 0, simplificado 7, geral 14", () => {
    expect(getDefaultVatRate({ taxRegime: "exclusao" })).toBe(0);
    expect(getDefaultVatRate({ taxRegime: "simplificado" })).toBe(7);
    expect(getDefaultVatRate({ taxRegime: "geral" })).toBe(14);
  });

  it("regime inválido volta a Exclusão em vez de rebentar", () => {
    expect(getTaxRegime({ taxRegime: "xpto" as any })).toBe("exclusao");
  });

  it("isenção por defeito é configurável e tem valor de reserva", () => {
    expect(getDefaultExemption(undefined).code).toBe(FALLBACK_EXEMPTION_CODE);
    expect(
      getDefaultExemption({ defaultExemptionCode: "M10", defaultExemptionReason: "Art. 12.º" }),
    ).toEqual({ code: "M10", reason: "Art. 12.º" });
  });
});

describe("IRT — regras básicas da tabela", () => {
  it("rendimento 0 não paga IRT", () => {
    expect(calculateIrt(0)).toBe(0);
  });

  it("até ao limite de isenção não paga IRT", () => {
    const exempt = IRT_2026_BRACKETS.find((b) => b.rate === 0);
    expect(exempt).toBeDefined();
    expect(calculateIrt(exempt!.limitMax as number)).toBe(0);
  });

  it("o imposto nunca diminui quando o rendimento aumenta", () => {
    let prev = 0;
    for (let v = 0; v <= 3_000_000; v += 5_000) {
      const t = calculateIrt(v);
      expect(t).toBeGreaterThanOrEqual(prev);
      prev = t;
    }
  });

  // Escalões 2 e 3 têm saltos (0→12.500 aos 150.001 e 20.500→31.250 aos 200.001).
  // Ativar quando a tabela oficial da AGT (Lei 14/25) for confirmada.
  it.todo("escalões contínuos entre si (confirmar tabela oficial AGT)");
});
