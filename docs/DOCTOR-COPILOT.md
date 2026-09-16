# Doctor-Copilot (Assistente Clínico para Médicos de Medicina do Trabalho)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 13 — Copilot Ecosystem  
**Módulo:** `doctor-clinical-copilot`  

---

## 📌 1. Visão Geral
O **Doctor-Copilot** é o assistente clínico inteligente integrado na estação de trabalho do Médico Ocupacional no **Ama Tec ERP v3.0.0**. O assistente atua como um copiloto de decisão médica (*Clinical Decision Support System - CDSS*), realizando o pré-processamento de prontuários, comparando exames biométricos atuais com históricos anteriores, detetando anomalias em eletrocardiogramas e espirometria e sugerindo a redação do **Atestado de Saúde Ocupacional (ASO)** de acordo com o perfil do posto de trabalho e a legislação vigente.

---

## 🛠️ 2. Principais Funcionalidades Clínicas do Doctor-Copilot

```
+-----------------------------------------------------------------------------------+
| FUNCIONALIDADES CLÍNICAS DO DOCTOR-COPILOT                                        |
+-----------------------------------------------------------------------------------+
|  1. Síntese Inteligente de Prontuário Médico (Medical Summary)                    |
|     ├── Agregação automática de ASOs anteriores, análises, vacinas e acidentes    |
|     └── Destaque de fatores de risco (ex: HTA, Diabetes, Ruído, Poeiras)          |
|                                                                                   |
|  2. Análise de Exames Biométricos e Imagem (ECG, Audiometria, Espirometria)       |
|     ├── Cruzamento automático com valores de referência OIT / LOINC / WHO         |
|     └── Identificação de Mudança Permanente do Limiar Auditivo (STS em audiometria)|
|                                                                                   |
|  3. Redação Rápida de ASO & Restrições Laborais                                    |
|     ├── Rascunho automático do parecer: "Apto", "Apto com Restrições" ou "Inapto" |
|     └── Sugestão de cláusulas de restrição ergonómica ou de exposição ambiental   |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Motor de Apoio à Decisão Médica (TypeScript / Cloud Function)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

interface ClinicalDecisionPayload {
  patientUserId: string;
  currentVitals: {
    bloodPressureSystolic: number;
    bloodPressureDiastolic: number;
    heartRate: number;
    spirometryFvc: number;
    spirometryFev1: number;
  };
  jobRole: string; // Ex: 'Operador de Escavadora - Mineração'
}

export const generateDoctorClinicalAdvice = onCall(async (request) => {
  if (!request.auth || request.auth.token.role !== "medico") {
    throw new HttpsError("permission-denied", "Apenas Médicos com cédula profissional podem aceder ao Doctor-Copilot.");
  }

  const { patientUserId, currentVitals, jobRole } = request.data as ClinicalDecisionPayload;
  const db = getFirestore();

  // 1. Obter ficha histórica do colaborador
  const profileDoc = await db.collection("healthProfiles").doc(patientUserId).get();
  const profileData = profileDoc.data() || {};

  // 2. Análise de Regras Clínicas Automáticas
  const warnings: string[] = [];
  let suggestedStatus: "APTO" | "APTO_COM_RESTRICAO" | "INAPTO" = "APTO";

  // Avaliação de Pressão Arterial
  if (currentVitals.bloodPressureSystolic >= 160 || currentVitals.bloodPressureDiastolic >= 100) {
    suggestedStatus = "APTO_COM_RESTRICAO";
    warnings.push("Hipertensão Estágio 2 detetada. Restrição para trabalhos em altura e condução de veículos pesados.");
  }

  // Avaliação de Função Respiratória (Ratio FEV1/FVC)
  const fev1FvcRatio = (currentVitals.spirometryFev1 / currentVitals.spirometryFvc) * 100;
  if (fev1FvcRatio < 70) {
    if (suggestedStatus !== "INAPTO") suggestedStatus = "APTO_COM_RESTRICAO";
    warnings.push(`Padrão Obstrutivo na Espirometria (FEV1/FVC = ${fev1FvcRatio.toFixed(1)}%). Recomenda-se reavaliação pneumológica e afastamento de poeiras intensas.`);
  }

  // 3. Rascunho da Minuta de ASO para o Médico
  const asoDraft = {
    patientUserId,
    jobRole,
    suggestedStatus,
    clinicalWarnings: warnings,
    recommendedRestrictions: warnings.length > 0 ? warnings.join(" ") : "Sem restrições apuradas.",
    generatedAt: new Date().toISOString()
  };

  return { status: "SUCCESS", asoDraft };
});
```

---

## 🔒 4. Responsabilidade Médica & Decisão Final
1. **O Médico no Comando (Human-in-the-Loop):** O Doctor-Copilot **nunca assina nem emite um ASO de forma totalmente autónoma**. Todas as sugestões do copiloto devem ser obrigatoriamente revistas, validadas e assinadas digitalmente pelo Médico de Medicina do Trabalho.
2. **Trilho de Auditoria Clínica:** O sistema guarda o registo da sugestão original da IA e do texto final assinado pelo médico para efeitos de auditoria do Conselho de Médicos.
