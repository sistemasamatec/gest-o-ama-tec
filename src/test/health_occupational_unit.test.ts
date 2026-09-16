import assert from "assert";
import {
  calculateBMI,
  classifyBloodPressure,
  classifySpO2,
  calculateRiskLevel,
  validateHealthMetrics,
  medicalProfileService,
  asoExamService,
  epiService,
  healthReadingService,
  alertService,
  followUpService,
  medicalReportService
} from "../modules/health-occupational/services/healthServices.ts";

export function runUnitTests(): { passed: number; failed: number } {
  let passed = 0;
  let failed = 0;

  function test(name: string, fn: () => void) {
    try {
      fn();
      console.log(`  🟢 [UNIT PASSED]: ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`  🔴 [UNIT FAILED]: ${name} -> ${err.message || err}`);
      failed++;
    }
  }

  console.log("\n==================================================");
  console.log("   FASE 4.1: TESTES UNITÁRIOS (Saúde Ocupacional)");
  console.log("==================================================");

  // 1. BMI CALCULATIONS
  test("Calcula IMC e categoria de forma precisa para peso e altura normais", () => {
    const { bmi, category } = calculateBMI(75, 175);
    assert.strictEqual(bmi, 24.5);
    assert.strictEqual(category, "Normal");
  });

  test("Classifica corretamente IMC em Sobrepeso", () => {
    const { bmi, category } = calculateBMI(85, 170);
    assert.strictEqual(bmi, 29.4);
    assert.strictEqual(category, "Sobrepeso");
  });

  test("Classifica corretamente IMC em Obesidade Grau I", () => {
    const { bmi, category } = calculateBMI(95, 170);
    assert.strictEqual(bmi, 32.9);
    assert.strictEqual(category, "Obesidade Grau I");
  });

  test("Trata dados de peso ou altura zerados ou negativos com segurança", () => {
    const { bmi, category } = calculateBMI(0, 170);
    assert.strictEqual(bmi, 0);
    assert.strictEqual(category, "Desconhecido");
  });

  // 2. BLOOD PRESSURE CLASSIFICATION
  test("Classifica Pressão Normal (120/80)", () => {
    const { classification, isAbnormal } = classifyBloodPressure(118, 78);
    assert.strictEqual(classification, "Pressão Normal");
    assert.strictEqual(isAbnormal, false);
  });

  test("Classifica Hipertensão Estágio 1 (135/85)", () => {
    const { classification, isAbnormal } = classifyBloodPressure(135, 85);
    assert.strictEqual(classification, "Hipertensão Estágio 1");
    assert.strictEqual(isAbnormal, true);
  });

  test("Classifica Hipertensão Estágio 2 (145/95)", () => {
    const { classification, isAbnormal } = classifyBloodPressure(145, 95);
    assert.strictEqual(classification, "Hipertensão Estágio 2");
    assert.strictEqual(isAbnormal, true);
  });

  test("Classifica Crise Hipertensiva (185/125)", () => {
    const { classification, isAbnormal } = classifyBloodPressure(185, 125);
    assert.strictEqual(classification, "Crise Hipertensiva");
    assert.strictEqual(isAbnormal, true);
  });

  // 3. SPO2 CLASSIFICATION
  test("Classifica Saturação de Oxigênio Normal (98%)", () => {
    const { classification, isAbnormal, level } = classifySpO2(98);
    assert.strictEqual(classification, "Saturação Normal");
    assert.strictEqual(isAbnormal, false);
    assert.strictEqual(level, "normal");
  });

  test("Classifica Hipoxia Leve/Atenção (92%)", () => {
    const { classification, isAbnormal, level } = classifySpO2(92);
    assert.strictEqual(classification, "Hipoxia Leve/Atenção");
    assert.strictEqual(isAbnormal, true);
    assert.strictEqual(level, "atenção");
  });

  test("Classifica Hipoxia Grave (88%)", () => {
    const { classification, isAbnormal, level } = classifySpO2(88);
    assert.strictEqual(classification, "Hipoxia Grave");
    assert.strictEqual(isAbnormal, true);
    assert.strictEqual(level, "crítico");
  });

  // 4. METRICS VALIDATION
  test("Valida métricas dentro de limites normais sem erros", () => {
    const { isValid, errors } = validateHealthMetrics({
      systolicBP: 120,
      diastolicBP: 80,
      spo2: 98,
      temperature: 36.6,
      heartRate: 72
    });
    assert.strictEqual(isValid, true);
    assert.strictEqual(errors.length, 0);
  });

  test("Rejeita valores fora de faixa fisiológica", () => {
    const { isValid, errors } = validateHealthMetrics({
      systolicBP: 300,
      spo2: 30
    });
    assert.strictEqual(isValid, false);
    assert.ok(errors.length >= 2);
  });

  // 5. RISK LEVEL CALCULATION
  test("Calcula Nível de Risco 'normal' para medições ideais", () => {
    const risk = calculateRiskLevel({ systolicBP: 120, diastolicBP: 80, spo2: 98, temperature: 36.5 });
    assert.strictEqual(risk, "normal");
  });

  test("Calcula Nível de Risco 'atenção' para febre moderada ou pré-hipertensão", () => {
    const risk = calculateRiskLevel({ systolicBP: 138, diastolicBP: 88, spo2: 96, temperature: 37.9 });
    assert.strictEqual(risk, "atenção");
  });

  test("Calcula Nível de Risco 'crítico' para SpO2 gravemente baixa ou PA muito elevada", () => {
    const risk = calculateRiskLevel({ systolicBP: 170, diastolicBP: 105, spo2: 88 });
    assert.strictEqual(risk, "crítico");
  });

  // 6. MEDICAL PROFILE SERVICE
  test("Cria perfil médico com dados válidos e atribui ID", () => {
    const prof = medicalProfileService.createMedicalProfile({
      employeeId: "emp_101",
      employeeName: "Manuel Afonso",
      bloodType: "O+",
      allergies: "Penicilina",
      chronicConditions: "Nenhuma",
      workStatus: "apto",
      updatedBy: "Dr. Silva"
    });
    assert.ok(prof.id);
    assert.strictEqual(prof.bloodType, "O+");
    assert.strictEqual(prof.workStatus, "apto");
  });

  test("Lança erro ao tentar criar perfil com tipo sanguíneo inválido", () => {
    assert.throws(() => {
      medicalProfileService.createMedicalProfile({
        employeeId: "emp_102",
        employeeName: "Ana Maria",
        bloodType: "XX" as any,
        workStatus: "apto",
        updatedBy: "Dr. Silva"
      });
    }, /Tipo sanguíneo inválido/);
  });

  // 7. ASO EXAM SERVICE
  test("Calcula validade de 1 ano para Exame ASO Periódico e valida status", () => {
    const exam = asoExamService.createExam({
      employeeId: "emp_101",
      employeeName: "Manuel Afonso",
      examType: "periodico",
      examDate: "2026-01-15",
      validUntil: "2027-01-15",
      result: "apto",
      doctorName: "Dr. Santos",
      createdBy: "RH Admin"
    });
    assert.ok(exam.id);
    assert.strictEqual(exam.validUntil, "2027-01-15");
    assert.strictEqual(asoExamService.isExamValid("2027-01-15"), true);
  });

  test("Detecta Exame ASO Vencido", () => {
    assert.strictEqual(asoExamService.isExamValid("2025-01-01"), false);
  });

  // 8. EPI SERVICE
  test("Registra entrega de EPI e calcula data de substituição", () => {
    const epi = epiService.registerEPI({
      employeeId: "emp_101",
      employeeName: "Manuel Afonso",
      epiName: "Capacete de Proteção",
      epiType: "Proteção de Cabeça",
      caNumber: "34820",
      quantity: 1,
      deliveryDate: "2026-01-01",
      expiryMonths: 12,
      confirmedByEmployee: true,
      createdBy: "Segurança do Trabalho"
    });
    assert.ok(epi.id);
    assert.strictEqual(epi.replacementDate, "2027-01-01");
    assert.strictEqual(epi.status, "entregue");
  });

  // 9. HEALTH READING SERVICE
  test("Registra leitura biométrica completa e avalia risco automaticamente", () => {
    const reading = healthReadingService.recordReading({
      employeeId: "emp_101",
      employeeName: "Manuel Afonso",
      systolicBP: 125,
      diastolicBP: 82,
      spo2: 97,
      temperature: 36.6,
      heartRate: 75,
      weight: 80,
      height: 180
    });
    assert.ok(reading.id);
    assert.strictEqual(reading.bmi, 24.7);
    assert.strictEqual(reading.riskLevel, "atenção");
  });

  // 10. ALERT & RESOLUTION SERVICE
  test("Gera alerta automático a partir de leitura biométrica com risco crítico", () => {
    const reading = healthReadingService.recordReading({
      employeeId: "emp_101",
      employeeName: "Manuel Afonso",
      systolicBP: 165,
      diastolicBP: 105,
      spo2: 92
    });

    const alert = alertService.generateAlertFromReading(reading);
    assert.ok(alert);
    assert.strictEqual(alert?.alertType, "Hipertensão Arterial");
    assert.strictEqual(alert?.severity, "critical");

    const resolved = alertService.resolveAlert(alert!, "Dr. Silva", "Encaminhado para consulta médica de urgência");
    assert.strictEqual(resolved.resolved, true);
    assert.strictEqual(resolved.resolvedBy, "Dr. Silva");
  });

  // 11. FOLLOW-UP & MEDICAL REPORT SERVICE
  test("Cria acompanhamento follow-up e gera laudo assinado digitalmente", () => {
    const fup = followUpService.createFollowUp({
      employeeId: "emp_101",
      employeeName: "Manuel Afonso",
      conditionName: "Monitoramento de Hipertensão",
      protocol: "Aferição Semanal",
      doctorName: "Dr. Silva",
      startDate: "2026-07-22",
      nextCheckDate: "2026-07-29",
      status: "em_andamento"
    });
    assert.ok(fup.id);
    assert.strictEqual(fup.status, "em_andamento");

    const rep = medicalReportService.generateReport({
      employeeId: "emp_101",
      employeeName: "Manuel Afonso",
      reportTitle: "Atestado de Aptidão Ocupacional",
      doctorName: "Dr. Silva",
      summary: "Colaborador avaliado e apto com restrições de carga pesada.",
      recommendations: "Fazer pausas a cada 2 horas.",
      fitForWork: "apto_restricoes"
    });
    assert.ok(rep.id);
    assert.strictEqual(rep.fitForWork, "apto_restricoes");

    const signedRep = medicalReportService.signReport(rep, "ORM/ANG-8821");
    assert.strictEqual(signedRep.isSigned, true);
    assert.strictEqual(signedRep.doctorRegistration, "ORM/ANG-8821");
  });

  return { passed, failed };
}
