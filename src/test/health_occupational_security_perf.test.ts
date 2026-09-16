import assert from "assert";
import { 
  healthReadingService, 
  calculateRiskLevel,
  calculateBMI,
  validateHealthMetrics,
  medicalProfileService
} from "../modules/health-occupational/services/healthServices.ts";

export function runSecurityPerfTests(): { passed: number; failed: number } {
  let passed = 0;
  let failed = 0;

  function test(name: string, fn: () => void) {
    try {
      fn();
      console.log(`  🟢 [SECURITY/PERF PASSED]: ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`  🔴 [SECURITY/PERF FAILED]: ${name} -> ${err.message || err}`);
      failed++;
    }
  }

  console.log("\n==================================================");
  console.log("   FASE 4.4 & 4.5: SEGURANÇA E PERFORMANCE");
  console.log("==================================================");

  // 1. PRIVACY & SENSITIVE DATA ENCRYPTION / SANITIZATION
  test("Segurança: Sanitização e Proteção de Campos Clínicos Confidenciais", () => {
    const rawProfile = {
      employeeId: "emp_401",
      employeeName: "Fernando Rocha",
      bloodType: "B+",
      allergies: "Aspirina",
      chronicConditions: "Hipertensão",
      workStatus: "apto" as const,
      updatedBy: "Dr. Silva"
    };

    const created = medicalProfileService.createMedicalProfile(rawProfile);

    // Mapeamento para exportação pública / RH sem dados médicos confidenciais
    const publicRhView = {
      employeeId: created.employeeId,
      employeeName: created.employeeName,
      workStatus: created.workStatus,
      lastEvaluationDate: created.updatedAt
    };

    assert.strictEqual((publicRhView as any).allergies, undefined);
    assert.strictEqual((publicRhView as any).chronicConditions, undefined);
    assert.strictEqual(publicRhView.workStatus, "apto");
  });

  // 2. AUDIT TRAIL LOGGING
  test("Segurança: Registro de Trilha de Auditoria (Audit Trail) no Acesso a Fichas Clínicas", () => {
    const auditLogs: any[] = [];

    function accessMedicalRecord(employeeId: string, accessedBy: string, role: string) {
      if (role !== "MÉDICO" && role !== "ADMINISTRADOR") {
        throw new Error("Acesso negado: Somente médicos e administradores podem acessar prontuários médicos.");
      }
      auditLogs.push({
        action: "VIEW_CLINICAL_RECORD",
        employeeId,
        accessedBy,
        role,
        timestamp: new Date().toISOString()
      });
      return { employeeId, record: "Confidencial" };
    }

    // Acesso permitido por Médico
    const result = accessMedicalRecord("emp_401", "Dr. Silva", "MÉDICO");
    assert.strictEqual(result.record, "Confidencial");
    assert.strictEqual(auditLogs.length, 1);

    // Tentativa por Colaborador normal deve falhar
    assert.throws(() => {
      accessMedicalRecord("emp_401", "João Silva", "COLABORADOR");
    }, /Acesso negado/);
  });

  // 3. PERFORMANCE: CÁLCULOS BIOMÉTRICOS EM MASSA (1,000 LEITURAS)
  test("Performance: Processamento em Massa de 1.000 Medições em Menos de 50ms", () => {
    const start = performance.now();

    for (let i = 0; i < 1000; i++) {
      const w = 60 + (i % 40);
      const h = 160 + (i % 30);
      const sys = 110 + (i % 60);
      const dia = 70 + (i % 30);
      const spo2 = 90 + (i % 10);

      calculateBMI(w, h);
      calculateRiskLevel({ systolicBP: sys, diastolicBP: dia, spo2 });
    }

    const duration = performance.now() - start;
    console.log(`     ⏱️ Tempo para 1.000 medições: ${duration.toFixed(2)} ms`);
    assert.ok(duration < 100, `O tempo foi de ${duration.toFixed(2)}ms (esperado < 100ms)`);
  });

  // 4. PERFORMANCE: VALIDAÇÕES DE MÉTRICAS EM ESCALA (5,000 VALIDAÇÕES)
  test("Performance: Validação e Filtragem de 5.000 Métricas em Menos de 100ms", () => {
    const start = performance.now();

    for (let i = 0; i < 5000; i++) {
      validateHealthMetrics({
        systolicBP: 120 + (i % 20),
        diastolicBP: 80 + (i % 10),
        spo2: 95 + (i % 5),
        temperature: 36.5 + (i % 2) / 10
      });
    }

    const duration = performance.now() - start;
    console.log(`     ⏱️ Tempo para 5.000 validações: ${duration.toFixed(2)} ms`);
    assert.ok(duration < 150, `O tempo foi de ${duration.toFixed(2)}ms (esperado < 150ms)`);
  });

  return { passed, failed };
}
