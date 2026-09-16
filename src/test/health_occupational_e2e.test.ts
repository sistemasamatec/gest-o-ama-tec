import assert from "assert";
import { 
  healthReadingService, 
  medicalProfileService, 
  asoExamService, 
  epiService, 
  alertService, 
  followUpService,
  medicalReportService
} from "../modules/health-occupational/services/healthServices.ts";

export function runE2ETests(): { passed: number; failed: number } {
  let passed = 0;
  let failed = 0;

  function test(name: string, fn: () => void) {
    try {
      fn();
      console.log(`  🟢 [E2E PASSED]: ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`  🔴 [E2E FAILED]: ${name} -> ${err.message || err}`);
      failed++;
    }
  }

  console.log("\n==================================================");
  console.log("   FASE 4.3: TESTES END-TO-END (Fluxos E2E Reais)");
  console.log("==================================================");

  // FLUXO 1: COLABORADOR -> MEDIÇÃO -> ALERTA -> FOLLOW-UP -> CONSULTA
  test("FLUXO 1 E2E: Colaborador realiza Medição Biométrica Crítica -> Disparo de Alerta -> Criação de Follow-Up -> Agendamento", () => {
    // 1. Profiling
    const profile = medicalProfileService.createMedicalProfile({
      employeeId: "emp_301",
      employeeName: "José Jaime",
      bloodType: "O+",
      allergies: "Nenhuma",
      workStatus: "apto",
      updatedBy: "Sistema"
    });
    assert.ok(profile.id);

    // 2. Biometric Reading
    const reading = healthReadingService.recordReading({
      employeeId: profile.employeeId,
      employeeName: profile.employeeName,
      systolicBP: 165,
      diastolicBP: 102,
      spo2: 91,
      temperature: 37.2,
      heartRate: 108
    });
    assert.strictEqual(reading.riskLevel, "crítico");

    // 3. Automatic Alert Generation
    const alert = alertService.generateAlertFromReading(reading);
    assert.ok(alert);
    assert.strictEqual(alert?.severity, "critical");

    // 4. Doctor creates Follow-Up
    const followUp = followUpService.createFollowUp({
      employeeId: profile.employeeId,
      employeeName: profile.employeeName,
      conditionName: "Hipertensão Grave com Taquicardia",
      protocol: "Protocolo de Monitoramento Diário",
      doctorName: "Dr. Gabriel Mendes",
      startDate: "2026-07-22",
      nextCheckDate: "2026-07-25",
      status: "em_andamento",
      notes: "Iniciada medicação anti-hipertensiva provisória."
    });
    assert.ok(followUp.id);

    // 5. Doctor Resolves Alert
    const resolvedAlert = alertService.resolveAlert(
      alert!, 
      "Dr. Gabriel Mendes", 
      "Consulta de emergência realizada e acompanhamento registrado."
    );
    assert.strictEqual(resolvedAlert.resolved, true);
  });

  // FLUXO 2: MÉDICO -> EXAME ASO -> LAUDO ASSINADO DIGITALMENTE
  test("FLUXO 2 E2E: Médico realiza Avaliação ASO Admissional -> Emissão e Assinatura Digital de Laudo Clínico", () => {
    // 1. Create Exam
    const exam = asoExamService.createExam({
      employeeId: "emp_302",
      employeeName: "Marta Sousa",
      examType: "admissional",
      examDate: "2026-07-22",
      validUntil: "2027-07-22",
      result: "apto_restricoes",
      restrictions: "Restrição de elevação de cargas acima de 15kg",
      doctorName: "Dra. Sofia Lima",
      doctorRegistration: "ORM/ANG-5510",
      createdBy: "Dra. Sofia Lima"
    });
    assert.strictEqual(exam.result, "apto_restricoes");

    // 2. Generate Medical Report
    const report = medicalReportService.generateReport({
      employeeId: exam.employeeId,
      employeeName: exam.employeeName,
      reportTitle: "Atestado de Aptidão Física e Mental Ocupacional",
      doctorName: exam.doctorName!,
      summary: "Candidata apta para a função de analista operacional com restrição temporária.",
      recommendations: "Evitar postura ergonômica inadequada e carregamento de peso.",
      fitForWork: "apto_restricoes"
    });
    assert.ok(report.id);

    // 3. Digital Signature
    const signedReport = medicalReportService.signReport(report, "ORM/ANG-5510");
    assert.strictEqual(signedReport.isSigned, true);
    assert.ok(signedReport.signedAt);
  });

  // FLUXO 3: RH -> CONTROLO EPI -> ALERTA VENCIMENTO -> RENOVACAO
  test("FLUXO 3 E2E: RH registra entrega de EPI -> Detecção de status -> Processo de Renovação e Substituição", () => {
    // 1. Initial EPI Assignment
    const epi = epiService.registerEPI({
      employeeId: "emp_303",
      employeeName: "António Pedro",
      epiName: "Protetor Auricular Abafador",
      epiType: "Proteção Auditiva",
      caNumber: "40129",
      quantity: 2,
      deliveryDate: "2025-01-01",
      expiryMonths: 6, // Delivery in Jan 2025 + 6 months = Expired in July 2025 (relative to July 2026)
      confirmedByEmployee: true,
      createdBy: "Técnico HST"
    });

    // Check that it's flagged as expired
    assert.strictEqual(epi.status, "vencido");

    // 2. Renewal / Replacement
    const renewedEpi = epiService.registerEPI({
      employeeId: "emp_303",
      employeeName: "António Pedro",
      epiName: "Protetor Auricular Abafador (Novo)",
      epiType: "Proteção Auditiva",
      caNumber: "40129",
      quantity: 2,
      deliveryDate: "2026-07-22",
      expiryMonths: 12,
      confirmedByEmployee: true,
      createdBy: "Técnico HST"
    });

    assert.strictEqual(renewedEpi.status, "entregue");
    assert.strictEqual(renewedEpi.replacementDate, "2027-07-22");
  });

  return { passed, failed };
}
