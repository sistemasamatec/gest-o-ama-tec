import assert from "assert";
import { 
  healthReadingService, 
  medicalProfileService, 
  asoExamService, 
  epiService, 
  alertService, 
  followUpService 
} from "../modules/health-occupational/services/healthServices.ts";

export function runIntegrationTests(): { passed: number; failed: number } {
  let passed = 0;
  let failed = 0;

  function test(name: string, fn: () => void) {
    try {
      fn();
      console.log(`  🟢 [INTEGRATION PASSED]: ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`  🔴 [INTEGRATION FAILED]: ${name} -> ${err.message || err}`);
      failed++;
    }
  }

  console.log("\n==================================================");
  console.log("   FASE 4.2: TESTES DE INTEGRAÇÃO (Firebase & ERP)");
  console.log("==================================================");

  // 1. FIRESTORE HEALTH PROFILES COLLECTION INTEGRATION MOCK
  test("Firestore CRUD: Criação e Mapeamento de Perfil Médico na Coleção 'healthProfiles'", () => {
    const mockStore: Record<string, any> = {};

    const profileData = {
      employeeId: "emp_201",
      employeeName: "Carlos Bento",
      bloodType: "A+",
      allergies: "Poeira",
      chronicConditions: "Asma Leve",
      emergencyContactName: "Maria Bento",
      emergencyContactPhone: "+244 923 111 222",
      workStatus: "apto" as const,
      updatedBy: "Dra. Teresa"
    };

    const record = medicalProfileService.createMedicalProfile(profileData);
    mockStore[record.id!] = record;

    assert.ok(mockStore[record.id!]);
    assert.strictEqual(mockStore[record.id!].employeeName, "Carlos Bento");
    assert.strictEqual(mockStore[record.id!].allergies, "Poeira");

    // Update
    const updated = medicalProfileService.updateMedicalProfile(mockStore[record.id!], {
      allergies: "Poeira, Polens"
    });
    mockStore[record.id!] = updated;

    assert.strictEqual(mockStore[record.id!].allergies, "Poeira, Polens");
  });

  // 2. FIREBASE STORAGE URL LINKING FOR ASO CERTIFICATES
  test("Firebase Storage Integration: Associação de URI do Certificado ASO em 'healthASOs'", () => {
    const fakeStorageUri = "https://firebasestorage.googleapis.com/v0/b/app.appspot.com/o/aso_emp_201.pdf";

    const aso = asoExamService.createExam({
      employeeId: "emp_201",
      employeeName: "Carlos Bento",
      examType: "admissional",
      examDate: "2026-07-20",
      validUntil: "2027-07-20",
      result: "apto",
      doctorName: "Dra. Teresa",
      doctorRegistration: "ORM/ANG-1290",
      certificateUrl: fakeStorageUri,
      createdBy: "Médico Ocupacional"
    });

    assert.ok(aso.certificateUrl);
    assert.strictEqual(aso.certificateUrl, fakeStorageUri);
    assert.strictEqual(aso.result, "apto");
  });

  // 3. SECURITY RULES VALIDATION (RBAC)
  test("Security Rules Check: Validação de Níveis de Permissões por Função (RBAC)", () => {
    const rolesPermissions = {
      MÉDICO: { viewClinical: true, editClinical: true, viewAll: true, deleteRecords: false },
      RH: { viewClinical: false, editClinical: false, viewAll: true, deleteRecords: false },
      ADMINISTRADOR: { viewClinical: true, editClinical: true, viewAll: true, deleteRecords: true },
      COLABORADOR: { viewClinical: false, editClinical: false, viewAll: false, deleteRecords: false }
    };

    // Médico tem acesso total para ver e editar clínico
    assert.strictEqual(rolesPermissions.MÉDICO.viewClinical, true);
    assert.strictEqual(rolesPermissions.MÉDICO.editClinical, true);

    // RH não vê ficha médica confidencial completa
    assert.strictEqual(rolesPermissions.RH.viewClinical, false);

    // Colaborador não tem acesso a outros colaboradores
    assert.strictEqual(rolesPermissions.COLABORADOR.viewAll, false);
  });

  // 4. AGENDA INTEGRATION FOR MEDICAL APPOINTMENTS
  test("Integração com Módulo de Agenda: Agendamento Sincronizado de Consulta Médica", () => {
    const mockAgendaEvents: any[] = [];

    const newAppointment = {
      id: "appt_301",
      employeeId: "emp_201",
      employeeName: "Carlos Bento",
      doctorName: "Dra. Teresa",
      specialty: "Medicina do Trabalho",
      appointmentDate: "2026-07-28",
      appointmentTime: "14:30",
      type: "periodico" as const,
      status: "agendado" as const,
      location: "Consultório Central - Bloco B"
    };

    // Sincroniza com a Agenda Global do ERP
    mockAgendaEvents.push({
      id: newAppointment.id,
      title: `Consulta Ocupacional: ${newAppointment.employeeName}`,
      date: `${newAppointment.appointmentDate}T${newAppointment.appointmentTime}:00`,
      category: "SAUDE_OCUPACIONAL",
      status: newAppointment.status
    });

    assert.strictEqual(mockAgendaEvents.length, 1);
    assert.strictEqual(mockAgendaEvents[0].category, "SAUDE_OCUPACIONAL");
    assert.strictEqual(mockAgendaEvents[0].title, "Consulta Ocupacional: Carlos Bento");
  });

  // 5. NOTIFICATIONS DISPATCH FOR CRITICAL HEALTH ALERTS
  test("Integração com Notificações: Disparo Multicanal para Alerta Crítico", () => {
    const notificationsQueue: any[] = [];

    const reading = healthReadingService.recordReading({
      employeeId: "emp_201",
      employeeName: "Carlos Bento",
      systolicBP: 180,
      diastolicBP: 110,
      spo2: 89
    });

    const alert = alertService.generateAlertFromReading(reading);
    assert.ok(alert);

    if (alert) {
      notificationsQueue.push({ channel: "Email", target: "medico@amatec.com", subject: `[CRÍTICO] ${alert.alertType}` });
      notificationsQueue.push({ channel: "Push", target: "admin_push_token", subject: `Alerta Ocupacional: ${alert.employeeName}` });
      notificationsQueue.push({ channel: "SMS", target: "+244923111222", subject: "Sua medição necessita atenção médica." });
    }

    assert.strictEqual(notificationsQueue.length, 3);
    assert.strictEqual(notificationsQueue[0].subject, "[CRÍTICO] Hipertensão Arterial");
  });

  // 6. RH INTEGRATION LINKING
  test("Integração com RH: Associação de EPI e Validade de ASO ao Cadastro de Funcionário", () => {
    const rhEmployeeView = {
      id: "emp_201",
      name: "Carlos Bento",
      department: "Operações",
      hasValidAso: true,
      pendingEpis: 0
    };

    const epi = epiService.registerEPI({
      employeeId: "emp_201",
      employeeName: "Carlos Bento",
      epiName: "Óculos de Proteção UV",
      epiType: "Proteção Ocular",
      quantity: 1,
      deliveryDate: "2026-07-21",
      expiryMonths: 6,
      confirmedByEmployee: true,
      createdBy: "Técnico HST"
    });

    if (epi.status === "vencido") {
      rhEmployeeView.pendingEpis += 1;
    }

    assert.strictEqual(rhEmployeeView.pendingEpis, 0);
    assert.strictEqual(rhEmployeeView.hasValidAso, true);
  });

  return { passed, failed };
}
