import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { initializeFirestore, addDoc, setDoc, doc, collection } from 'firebase/firestore';
import fs from 'fs';

const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const dbId = config.firestoreDatabaseId || 'ai-studio-034be117-61c0-4a3e-91fd-6ad22b09cb4e';

const app = initializeApp(config);
const auth = getAuth(app);
const db = initializeFirestore(app, { experimentalForceLongPolling: true }, dbId);

async function runSeeder() {
  console.log('--- INICIANDO SEEDER DE SAÚDE OCUPACIONAL (BUKULO GESTE) ---');
  
  // 1. Autenticação Admin
  let user;
  try {
    const cred = await signInWithEmailAndPassword(auth, 'seeduser@amatec.co.ao', 'Amatec2026!');
    user = cred.user;
    console.log('Autenticado como Admin com sucesso:', user.email);
  } catch (e) {
    console.log('Criando conta de Admin Seeder...');
    const cred = await createUserWithEmailAndPassword(auth, 'seeduser@amatec.co.ao', 'Amatec2026!');
    user = cred.user;
  }

  // Garantir perfil Admin no Firestore
  await setDoc(doc(db, 'users', user.uid), {
    email: 'seeduser@amatec.co.ao',
    name: 'Administrador do Sistema',
    role: 'admin',
    createdAt: new Date().toISOString()
  });
  console.log('Perfil de permissão Admin verificado.');

  // Dados para healthProfiles / occupationalHealthRecords
  const profilesData = [
    {
      employeeId: 'EMP_001',
      employeeName: 'Carlos Manuel Silva',
      department: 'Manutenção Técnica',
      jobTitle: 'Técnico Especialista de Campo',
      bloodType: 'O+',
      allergies: ['Penicilina', 'Poeira Industrial'],
      chronicConditions: ['Hipertensão Arterial Sistêmica'],
      continuousMedications: ['Enalapril 10mg'],
      emergencyContactName: 'Maria Silva (Esposa)',
      emergencyContactPhone: '+244 923 111 222',
      weightKg: 78.5,
      heightCm: 175,
      bmi: 25.6,
      bmiCategory: 'Sobrepeso',
      lastExamDate: '2026-01-15',
      nextExamDate: '2027-01-15',
      status: 'ativo',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_002',
      employeeName: 'Ana Beatriz Neto',
      department: 'Recursos Humanos',
      jobTitle: 'Analista de Gestão de Pessoas',
      bloodType: 'A+',
      allergies: ['Nenhuma'],
      chronicConditions: ['Nenhuma'],
      continuousMedications: ['Nenhum'],
      emergencyContactName: 'João Neto (Pai)',
      emergencyContactPhone: '+244 912 333 444',
      weightKg: 62.0,
      heightCm: 168,
      bmi: 22.0,
      bmiCategory: 'Normal',
      lastExamDate: '2025-11-20',
      nextExamDate: '2026-11-20',
      status: 'ativo',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_003',
      employeeName: 'Mateus Domingos Kiala',
      department: 'Operações e Logística',
      jobTitle: 'Supervisora de Operações de Carga',
      bloodType: 'B+',
      allergies: ['Látex'],
      chronicConditions: ['Asma Leve Fisiológica'],
      continuousMedications: ['Salbutamol Spray (SOS)'],
      emergencyContactName: 'Teresa Kiala (Mãe)',
      emergencyContactPhone: '+244 931 555 666',
      weightKg: 85.0,
      heightCm: 180,
      bmi: 26.2,
      bmiCategory: 'Sobrepeso',
      lastExamDate: '2026-03-10',
      nextExamDate: '2027-03-10',
      status: 'ativo',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_004',
      employeeName: 'Lurdes Esmeralda Gaspar',
      department: 'Finanças e Contabilidade',
      jobTitle: 'Contadora Sénior',
      bloodType: 'AB+',
      allergies: ['Aspirina'],
      chronicConditions: ['Enxaqueca Crónica'],
      continuousMedications: ['Sumatriptana'],
      emergencyContactName: 'Pedro Gaspar (Irmão)',
      emergencyContactPhone: '+244 944 777 888',
      weightKg: 58.0,
      heightCm: 162,
      bmi: 22.1,
      bmiCategory: 'Normal',
      lastExamDate: '2025-09-05',
      nextExamDate: '2026-09-05',
      status: 'ativo',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_005',
      employeeName: 'António Francisco Zua',
      department: 'Segurança e HST',
      jobTitle: 'Inspector de Segurança no Trabalho',
      bloodType: 'O-',
      allergies: ['Pílucas de Sulfa'],
      chronicConditions: ['Diabetes Tipo 2'],
      continuousMedications: ['Metformina 850mg'],
      emergencyContactName: 'Rosa Zua (Esposa)',
      emergencyContactPhone: '+244 925 999 000',
      weightKg: 92.0,
      heightCm: 178,
      bmi: 29.0,
      bmiCategory: 'Sobrepeso',
      lastExamDate: '2026-02-18',
      nextExamDate: '2027-02-18',
      status: 'ativo',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  ];

  // Dados para healthReadings
  const readingsData = [
    {
      employeeId: 'EMP_001',
      employeeName: 'Carlos Manuel Silva',
      systolicBP: 165,
      diastolicBP: 105,
      heartRate: 98,
      spo2: 94,
      temperature: 36.8,
      glucose: 110,
      weight: 78.5,
      height: 175,
      bmi: 25.6,
      riskLevel: 'crítico',
      deviceId: 'STATION_LUANDA_01',
      notes: 'Crise hipertensiva detetada na triagem da manhã. Encaminhado ao posto.',
      timestamp: new Date().toISOString()
    },
    {
      employeeId: 'EMP_002',
      employeeName: 'Ana Beatriz Neto',
      systolicBP: 118,
      diastolicBP: 78,
      heartRate: 72,
      spo2: 99,
      temperature: 36.5,
      glucose: 92,
      weight: 62.0,
      height: 168,
      bmi: 22.0,
      riskLevel: 'normal',
      deviceId: 'STATION_LUANDA_01',
      notes: 'Check-up biométrico de rotina sem alterações.',
      timestamp: new Date().toISOString()
    },
    {
      employeeId: 'EMP_003',
      employeeName: 'Mateus Domingos Kiala',
      systolicBP: 135,
      diastolicBP: 88,
      heartRate: 85,
      spo2: 93,
      temperature: 37.1,
      glucose: 105,
      weight: 85.0,
      height: 180,
      bmi: 26.2,
      riskLevel: 'atenção',
      deviceId: 'STATION_VIANA_02',
      notes: 'Ligeira hipoxia e pressão pré-hipertensiva após turno de carga.',
      timestamp: new Date().toISOString()
    },
    {
      employeeId: 'EMP_004',
      employeeName: 'Lurdes Esmeralda Gaspar',
      systolicBP: 122,
      diastolicBP: 80,
      heartRate: 76,
      spo2: 98,
      temperature: 36.6,
      glucose: 88,
      weight: 58.0,
      height: 162,
      bmi: 22.1,
      riskLevel: 'normal',
      deviceId: 'STATION_LUANDA_01',
      notes: 'Parâmetros fisiológicos ideais registrados.',
      timestamp: new Date().toISOString()
    },
    {
      employeeId: 'EMP_005',
      employeeName: 'António Francisco Zua',
      systolicBP: 150,
      diastolicBP: 95,
      heartRate: 90,
      spo2: 96,
      temperature: 37.0,
      glucose: 185,
      weight: 92.0,
      height: 178,
      bmi: 29.0,
      riskLevel: 'atenção',
      deviceId: 'STATION_BENFICA_03',
      notes: 'Glicemia em jejum elevada e hipertensão Estágio 1.',
      timestamp: new Date().toISOString()
    }
  ];

  // Dados para healthAlerts
  const alertsData = [
    {
      employeeId: 'EMP_001',
      employeeName: 'Carlos Manuel Silva',
      alertType: 'Hipertensão Arterial Crítica',
      riskLevel: 'crítico',
      metricValue: '165/105 mmHg',
      thresholdValue: '140/90 mmHg',
      status: 'ativo',
      description: 'Pressão arterial em níveis de emergência médica. Requer acompanhamento imediato.',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_003',
      employeeName: 'Mateus Domingos Kiala',
      alertType: 'Hipoxia Leve (SpO2 Reduzido)',
      riskLevel: 'atenção',
      metricValue: '93%',
      thresholdValue: '95%',
      status: 'em_analise',
      description: 'Saturação de oxigénio abaixo do limite operacional de segurança.',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_005',
      employeeName: 'António Francisco Zua',
      alertType: 'Hiperglicemia Moderada',
      riskLevel: 'atenção',
      metricValue: '185 mg/dL',
      thresholdValue: '140 mg/dL',
      status: 'ativo',
      description: 'Glicemia capilar elevada pós-prandial ou em jejum prolongado.',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_001',
      employeeName: 'Carlos Manuel Silva',
      alertType: 'Frequência Cardíaca Elevada (Taquicardia)',
      riskLevel: 'atenção',
      metricValue: '108 bpm',
      thresholdValue: '100 bpm',
      status: 'resolvido',
      description: 'Pulsação acelerada resolvida após descanso de 20 minutos no posto.',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_005',
      employeeName: 'António Francisco Zua',
      alertType: 'Pressão Arterial Alterada (Estágio 1)',
      riskLevel: 'atenção',
      metricValue: '150/95 mmHg',
      thresholdValue: '130/80 mmHg',
      status: 'em_analise',
      description: 'Registado durante vistoria no terreno. Agendada reavaliação.',
      createdAt: new Date().toISOString()
    }
  ];

  // Dados para healthFollowUps
  const followUpsData = [
    {
      employeeId: 'EMP_001',
      employeeName: 'Carlos Manuel Silva',
      doctorName: 'Dra. Maria Eugénia Santos (Medicina do Trabalho)',
      specialty: 'Cardiologia / Saúde Ocupacional',
      reason: 'Acompanhamento de Crise Hipertensiva e Ajuste Medicamentoso',
      scheduledDate: '2026-07-28T09:00:00Z',
      status: 'agendado',
      notes: 'Trazer diário de pressão arterial dos últimos 7 dias.',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_003',
      employeeName: 'Mateus Domingos Kiala',
      doctorName: 'Dr. Afonso Burity',
      specialty: 'Pneumologia Ocupacional',
      reason: 'Avaliação da Capacidade Pulmonar e Espirometria de Controlo',
      scheduledDate: '2026-08-02T14:30:00Z',
      status: 'agendado',
      notes: 'Realizar teste de função respiratória no Centro Médico Luanda.',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_005',
      employeeName: 'António Francisco Zua',
      doctorName: 'Dra. Patricia Vasconcelos',
      specialty: 'Endocrinologia',
      reason: 'Acompanhamento de Hemoglobina Glicada e Curva Glicémica',
      scheduledDate: '2026-08-05T10:15:00Z',
      status: 'pendente',
      notes: 'Aguardando confirmação de disponibilidade da clínica parceira.',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_002',
      employeeName: 'Ana Beatriz Neto',
      doctorName: 'Dr. Fernando Luvualu',
      specialty: 'Oftalmologia Ocupacional',
      reason: 'Exame de Acuidade Visual Periódico para Trabalho com Telas',
      scheduledDate: '2026-06-12T11:00:00Z',
      status: 'concluido',
      notes: 'Exame concluído. Sem necessidade de lentes corretivas adicionais.',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_004',
      employeeName: 'Lurdes Esmeralda Gaspar',
      doctorName: 'Dra. Cláudia Rocha',
      specialty: 'Ergonomia e Fisioterapia',
      reason: 'Avaliação Postural e Ajuste da Estação de Trabalho',
      scheduledDate: '2026-07-15T15:00:00Z',
      status: 'concluido',
      notes: 'Suporte lombar recomendado e adaptado com sucesso.',
      createdAt: new Date().toISOString()
    }
  ];

  // Dados para healthASOs / occupationalHealthASO
  const asosData = [
    {
      employeeId: 'EMP_001',
      employeeName: 'Carlos Manuel Silva',
      examType: 'periodico',
      examDate: '2026-01-15',
      validUntil: '2027-01-15',
      result: 'Apto com Restrições',
      doctorName: 'Dra. Maria Eugénia Santos',
      crmDoc: 'Ordem dos Médicos Angola - CÓD 4412',
      restrictions: 'Restrição para trabalho em altura acima de 2m até estabilização da PA.',
      certificateUrl: 'https://storage.googleapis.com/bukulo-geste/aso/aso_emp001_2026.pdf',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_002',
      employeeName: 'Ana Beatriz Neto',
      examType: 'periodico',
      examDate: '2025-11-20',
      validUntil: '2026-11-20',
      result: 'Apto',
      doctorName: 'Dr. Afonso Burity',
      crmDoc: 'Ordem dos Médicos Angola - CÓD 3190',
      restrictions: 'Sem restrições declaradas.',
      certificateUrl: 'https://storage.googleapis.com/bukulo-geste/aso/aso_emp002_2025.pdf',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_003',
      employeeName: 'Mateus Domingos Kiala',
      examType: 'mudanca_funcao',
      examDate: '2026-03-10',
      validUntil: '2027-03-10',
      result: 'Apto',
      doctorName: 'Dra. Maria Eugénia Santos',
      crmDoc: 'Ordem dos Médicos Angola - CÓD 4412',
      restrictions: 'Uso obrigatório de máscara de proteção respiratória PFF2 em ambientes de poeira.',
      certificateUrl: 'https://storage.googleapis.com/bukulo-geste/aso/aso_emp003_2026.pdf',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_004',
      employeeName: 'Lurdes Esmeralda Gaspar',
      examType: 'admissional',
      examDate: '2025-09-05',
      validUntil: '2026-09-05',
      result: 'Apto',
      doctorName: 'Dr. Fernando Luvualu',
      crmDoc: 'Ordem dos Médicos Angola - CÓD 5122',
      restrictions: 'Sem restrições.',
      certificateUrl: 'https://storage.googleapis.com/bukulo-geste/aso/aso_emp004_2025.pdf',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_005',
      employeeName: 'António Francisco Zua',
      examType: 'periodico',
      examDate: '2026-02-18',
      validUntil: '2027-02-18',
      result: 'Apto com Restrições',
      doctorName: 'Dra. Cláudia Rocha',
      crmDoc: 'Ordem dos Médicos Angola - CÓD 2891',
      restrictions: 'Evitar esforços físicos intensos sem pausas de hidratação e medição glicémica.',
      certificateUrl: 'https://storage.googleapis.com/bukulo-geste/aso/aso_emp005_2026.pdf',
      createdAt: new Date().toISOString()
    }
  ];

  // Dados para healthEPIs / occupationalHealthEPI
  const episData = [
    {
      employeeId: 'EMP_001',
      employeeName: 'Carlos Manuel Silva',
      epiName: 'Capacete de Segurança com Carneira Catraca - Classe B',
      caNumber: 'CA-38192',
      quantity: 1,
      deliveryDate: '2026-01-10',
      replacementDate: '2027-01-10',
      status: 'entregue',
      deliveryProofUrl: 'https://storage.googleapis.com/bukulo-geste/epi/comprovativo_emp001_capacete.pdf',
      notes: 'Equipamento entregue em perfeito estado de conservação.',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_001',
      employeeName: 'Carlos Manuel Silva',
      epiName: 'Bota de Proteção em Couro com Biqueira de Aço S3',
      caNumber: 'CA-41002',
      quantity: 1,
      deliveryDate: '2025-07-15',
      replacementDate: '2026-07-15',
      status: 'vencido',
      deliveryProofUrl: 'https://storage.googleapis.com/bukulo-geste/epi/comprovativo_emp001_bota.pdf',
      notes: 'Necessita de substituição imediata por desgaste da sola.',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_003',
      employeeName: 'Mateus Domingos Kiala',
      epiName: 'Protector Auricular Tipo Concha 26dB',
      caNumber: 'CA-29110',
      quantity: 2,
      deliveryDate: '2026-03-12',
      replacementDate: '2026-09-12',
      status: 'entregue',
      deliveryProofUrl: 'https://storage.googleapis.com/bukulo-geste/epi/comprovativo_emp003_abafador.pdf',
      notes: 'Para utilização nas zonas de máquinas de alta frequência sonora.',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_005',
      employeeName: 'António Francisco Zua',
      epiName: 'Óculos de Proteção Policarbonato Anti-Risco e Anti-Embaçante',
      caNumber: 'CA-18223',
      quantity: 1,
      deliveryDate: '2026-02-20',
      replacementDate: '2027-02-20',
      status: 'entregue',
      deliveryProofUrl: 'https://storage.googleapis.com/bukulo-geste/epi/comprovativo_emp005_oculos.pdf',
      notes: 'Para inspecções de campo e prevenção de impacto de partículas.',
      createdAt: new Date().toISOString()
    },
    {
      employeeId: 'EMP_003',
      employeeName: 'Mateus Domingos Kiala',
      epiName: 'Luva de Proteção Mecânica Anti-Corte Nível 5',
      caNumber: 'CA-33811',
      quantity: 3,
      deliveryDate: '2026-04-01',
      replacementDate: '2026-10-01',
      status: 'entregue',
      deliveryProofUrl: 'https://storage.googleapis.com/bukulo-geste/epi/comprovativo_emp003_luvas.pdf',
      notes: 'Entregues 3 pares para rotação semanal.',
      createdAt: new Date().toISOString()
    }
  ];

  // Helper de Inserção
  async function seedCollection(primaryColName: string, fallbackColName: string, dataset: any[]) {
    let successCount = 0;
    console.log(`\n---> Povoando coleção: ${primaryColName} (e ${fallbackColName})...`);
    for (let i = 0; i < dataset.length; i++) {
      const item = dataset[i];
      let inserted = false;
      
      try {
        const docRef = await addDoc(collection(db, primaryColName), item);
        console.log(`   [${i+1}/5] Documento inserido em '${primaryColName}' - ID: ${docRef.id}`);
        inserted = true;
      } catch (err: any) {
        console.log(`   [${i+1}/5] '${primaryColName}' indisponível (${err.code}). Tentando '${fallbackColName}'...`);
      }

      if (fallbackColName && fallbackColName !== primaryColName) {
        try {
          const docRef2 = await addDoc(collection(db, fallbackColName), item);
          console.log(`   [${i+1}/5] Documento inserido em '${fallbackColName}' - ID: ${docRef2.id}`);
          inserted = true;
        } catch (err2: any) {
          console.log(`   [${i+1}/5] Erro no fallback '${fallbackColName}': ${err2.message}`);
        }
      }

      if (inserted) successCount++;
    }
    console.log(`Total inserido para ${primaryColName}/${fallbackColName}: ${successCount} de ${dataset.length} documentos.`);
  }

  // Execução para as 6 coleções
  await seedCollection('healthProfiles', 'occupationalHealthRecords', profilesData);
  await seedCollection('healthReadings', 'healthReadings', readingsData);
  await seedCollection('healthAlerts', 'healthAlerts', alertsData);
  await seedCollection('healthFollowUps', 'healthFollowUps', followUpsData);
  await seedCollection('healthASOs', 'occupationalHealthASO', asosData);
  await seedCollection('healthEPIs', 'occupationalHealthEPI', episData);

  console.log('\n======================================================');
  console.log('✅ POVOAMENTO DAS COLEÇÕES CONCLUÍDO COM SUCESSO!');
  console.log('======================================================');
}

runSeeder().catch(console.error);
