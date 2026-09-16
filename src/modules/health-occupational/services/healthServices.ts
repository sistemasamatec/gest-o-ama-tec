import { 
  OccupationalHealthRecord, 
  OccupationalHealthASO, 
  OccupationalHealthEPI, 
  HealthReading, 
  HealthDevice, 
  HealthAlert, 
  HealthFollowUp, 
  MedicalAppointment, 
  MedicalReport,
  ASOExamType
} from "../../../types";

// ==========================================
// 1. CALCULATORS & VALIDATORS
// ==========================================

export function calculateBMI(weightKg: number, heightCm: number): { bmi: number; category: string } {
  if (!weightKg || !heightCm || heightCm <= 0 || weightKg <= 0) {
    return { bmi: 0, category: "Desconhecido" };
  }
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  
  let category = "Normal";
  if (bmi < 18.5) category = "Abaixo do Peso";
  else if (bmi < 25) category = "Normal";
  else if (bmi < 30) category = "Sobrepeso";
  else if (bmi < 35) category = "Obesidade Grau I";
  else if (bmi < 40) category = "Obesidade Grau II";
  else category = "Obesidade Grau III";

  return { bmi, category };
}

export function classifyBloodPressure(systolic?: number, diastolic?: number): { classification: string; isAbnormal: boolean } {
  if (!systolic || !diastolic) return { classification: "Não Informado", isAbnormal: false };
  
  if (systolic >= 180 || diastolic >= 120) {
    return { classification: "Crise Hipertensiva", isAbnormal: true };
  }
  if (systolic >= 140 || diastolic >= 90) {
    return { classification: "Hipertensão Estágio 2", isAbnormal: true };
  }
  if ((systolic >= 130 && systolic < 140) || (diastolic > 80 && diastolic < 90)) {
    return { classification: "Hipertensão Estágio 1", isAbnormal: true };
  }
  if (systolic >= 120 && systolic < 130 && diastolic <= 80) {
    return { classification: "Pressão Elevada", isAbnormal: false };
  }
  if (systolic < 90 || diastolic < 60) {
    return { classification: "Hipotensão", isAbnormal: true };
  }
  return { classification: "Pressão Normal", isAbnormal: false };
}

export function classifySpO2(spo2?: number): { classification: string; isAbnormal: boolean; level: "normal" | "atenção" | "crítico" } {
  if (!spo2) return { classification: "Não Informado", isAbnormal: false, level: "normal" };
  if (spo2 < 90) return { classification: "Hipoxia Grave", isAbnormal: true, level: "crítico" };
  if (spo2 < 95) return { classification: "Hipoxia Leve/Atenção", isAbnormal: true, level: "atenção" };
  return { classification: "Saturação Normal", isAbnormal: false, level: "normal" };
}

export function calculateRiskLevel(reading: Partial<HealthReading>): "normal" | "atenção" | "crítico" {
  const bpClass = classifyBloodPressure(reading.systolicBP, reading.diastolicBP);
  const spo2Class = classifySpO2(reading.spo2);
  
  if (
    (reading.systolicBP && reading.systolicBP >= 160) ||
    (reading.diastolicBP && reading.diastolicBP >= 100) ||
    (reading.spo2 && reading.spo2 < 90) ||
    (reading.temperature && reading.temperature >= 39) ||
    (reading.glucose && (reading.glucose > 250 || reading.glucose < 60))
  ) {
    return "crítico";
  }

  if (
    bpClass.isAbnormal ||
    spo2Class.isAbnormal ||
    (reading.temperature && reading.temperature >= 37.8) ||
    (reading.glucose && reading.glucose > 140) ||
    (reading.heartRate && (reading.heartRate > 100 || reading.heartRate < 50))
  ) {
    return "atenção";
  }

  return "normal";
}

export function validateHealthMetrics(metrics: Partial<HealthReading>): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (metrics.systolicBP !== undefined && (metrics.systolicBP < 50 || metrics.systolicBP > 260)) {
    errors.push("Pressão sistólica fora da faixa fisiológica (50-260 mmHg)");
  }
  if (metrics.diastolicBP !== undefined && (metrics.diastolicBP < 30 || metrics.diastolicBP > 160)) {
    errors.push("Pressão diastólica fora da faixa fisiológica (30-160 mmHg)");
  }
  if (metrics.spo2 !== undefined && (metrics.spo2 < 50 || metrics.spo2 > 100)) {
    errors.push("SpO2 deve estar entre 50% e 100%");
  }
  if (metrics.temperature !== undefined && (metrics.temperature < 30 || metrics.temperature > 45)) {
    errors.push("Temperatura fora da faixa permitida (30-45°C)");
  }
  if (metrics.heartRate !== undefined && (metrics.heartRate < 30 || metrics.heartRate > 250)) {
    errors.push("Frequência cardíaca fora da faixa fisiológica (30-250 bpm)");
  }

  return { isValid: errors.length === 0, errors };
}

// ==========================================
// 2. MEDICAL PROFILE SERVICE
// ==========================================
export const medicalProfileService = {
  validate(profile: Partial<OccupationalHealthRecord>): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    if (!profile.employeeId) errors.push("ID do colaborador é obrigatório");
    if (!profile.employeeName) errors.push("Nome do colaborador é obrigatório");
    if (profile.bloodType && !["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].includes(profile.bloodType)) {
      errors.push("Tipo sanguíneo inválido");
    }
    return { isValid: errors.length === 0, errors };
  },

  createMedicalProfile(data: Omit<OccupationalHealthRecord, "id" | "updatedAt">): OccupationalHealthRecord {
    const validation = this.validate(data);
    if (!validation.isValid) {
      throw new Error(`Dados do perfil médico inválidos: ${validation.errors.join(", ")}`);
    }
    return {
      ...data,
      id: `prof_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      updatedAt: new Date().toISOString()
    };
  },

  updateMedicalProfile(current: OccupationalHealthRecord, updates: Partial<OccupationalHealthRecord>): OccupationalHealthRecord {
    return {
      ...current,
      ...updates,
      updatedAt: new Date().toISOString()
    };
  }
};

// ==========================================
// 3. ASO EXAM SERVICE
// ==========================================
export const asoExamService = {
  calculateExpiryDate(examDate: string, examType: ASOExamType): string {
    const d = new Date(examDate);
    // Periodico: 12 months, Admissional: 12 months, Demissional: 12 months, etc.
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().split("T")[0];
  },

  isExamValid(validUntil: string): boolean {
    const expiry = new Date(validUntil);
    const now = new Date();
    return expiry >= now;
  },

  createExam(data: Omit<OccupationalHealthASO, "id" | "createdAt">): OccupationalHealthASO {
    if (!data.employeeId || !data.examType || !data.examDate) {
      throw new Error("Dados de exame ASO incompletos");
    }
    const validUntil = data.validUntil || this.calculateExpiryDate(data.examDate, data.examType);
    return {
      ...data,
      validUntil,
      id: `aso_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      createdAt: new Date().toISOString()
    };
  }
};

// ==========================================
// 4. EPI SERVICE
// ==========================================
export const epiService = {
  calculateReplacementDate(deliveryDate: string, expiryMonths: number): string {
    const d = new Date(deliveryDate);
    d.setMonth(d.getMonth() + (expiryMonths || 6));
    return d.toISOString().split("T")[0];
  },

  checkEpiStatus(deliveryDate: string, expiryMonths: number): "entregue" | "vencido" {
    const replacement = new Date(this.calculateReplacementDate(deliveryDate, expiryMonths));
    const now = new Date();
    return replacement < now ? "vencido" : "entregue";
  },

  registerEPI(data: Omit<OccupationalHealthEPI, "id" | "createdAt" | "replacementDate" | "status">): OccupationalHealthEPI {
    if (!data.employeeId || !data.epiName || !data.quantity || data.quantity <= 0) {
      throw new Error("Dados de EPI inválidos");
    }
    const replacementDate = this.calculateReplacementDate(data.deliveryDate, data.expiryMonths);
    const status = this.checkEpiStatus(data.deliveryDate, data.expiryMonths);
    return {
      ...data,
      replacementDate,
      status,
      id: `epi_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      createdAt: new Date().toISOString()
    };
  }
};

// ==========================================
// 5. HEALTH DEVICE & READING SERVICE
// ==========================================
export const healthReadingService = {
  recordReading(readingInput: Omit<HealthReading, "id" | "timestamp" | "riskLevel"> & { bmi?: number }): HealthReading {
    const validation = validateHealthMetrics(readingInput);
    if (!validation.isValid) {
      throw new Error(`Métricas de saúde inválidas: ${validation.errors.join("; ")}`);
    }

    let bmi = readingInput.bmi;
    if (!bmi && readingInput.weight && readingInput.height) {
      bmi = calculateBMI(readingInput.weight, readingInput.height).bmi;
    }

    const fullReading: HealthReading = {
      ...readingInput,
      bmi,
      riskLevel: "normal",
      timestamp: new Date().toISOString(),
      id: `read_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`
    };

    fullReading.riskLevel = calculateRiskLevel(fullReading);
    return fullReading;
  }
};

// ==========================================
// 6. ALERT & FOLLOW-UP SERVICE
// ==========================================
export const alertService = {
  generateAlertFromReading(reading: HealthReading): HealthAlert | null {
    if (reading.riskLevel === "normal") return null;

    let alertType = "Anormalidade Geral";
    let metricValue = "N/A";
    let thresholdValue = "N/A";

    if (reading.systolicBP && reading.systolicBP >= 140) {
      alertType = "Hipertensão Arterial";
      metricValue = `${reading.systolicBP}/${reading.diastolicBP} mmHg`;
      thresholdValue = "140/90 mmHg";
    } else if (reading.spo2 && reading.spo2 < 94) {
      alertType = "Hipoxia em Nível de Alerta";
      metricValue = `${reading.spo2}%`;
      thresholdValue = "94%";
    } else if (reading.temperature && reading.temperature >= 38) {
      alertType = "Febre Detectada";
      metricValue = `${reading.temperature} °C`;
      thresholdValue = "37.8 °C";
    }

    return {
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      employeeId: reading.employeeId,
      employeeName: reading.employeeName,
      alertType,
      severity: reading.riskLevel === "crítico" ? "critical" : "high",
      metricValue,
      thresholdValue,
      timestamp: new Date().toISOString(),
      resolved: false
    };
  },

  resolveAlert(alert: HealthAlert, resolvedBy: string, actionTaken: string): HealthAlert {
    return {
      ...alert,
      resolved: true,
      resolvedBy,
      resolvedAt: new Date().toISOString(),
      actionTaken
    };
  }
};

export const followUpService = {
  createFollowUp(data: Omit<HealthFollowUp, "id" | "createdAt">): HealthFollowUp {
    if (!data.employeeId || !data.conditionName || !data.doctorName) {
      throw new Error("Dados de Follow-Up incompletos");
    }
    return {
      ...data,
      id: `fup_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      createdAt: new Date().toISOString()
    };
  }
};

// ==========================================
// 7. MEDICAL REPORT SERVICE
// ==========================================
export const medicalReportService = {
  generateReport(data: Omit<MedicalReport, "id" | "issueDate">): MedicalReport {
    if (!data.employeeId || !data.doctorName || !data.summary) {
      throw new Error("Dados de Laudo Médico incompletos");
    }
    return {
      ...data,
      id: `rep_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      issueDate: new Date().toISOString().split("T")[0]
    };
  },

  signReport(report: MedicalReport, doctorRegistration: string): MedicalReport & { isSigned: boolean; doctorRegistration: string; signedAt: string } {
    return {
      ...report,
      isSigned: true,
      doctorRegistration,
      signedAt: new Date().toISOString()
    };
  }
};
