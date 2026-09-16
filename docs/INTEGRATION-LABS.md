# Integração com Laboratórios, LIMS & Painéis Genéticos (Labs & Diagnostic Test Ingestion)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 12 — Ecosystem Partnerships & Vertical Integrations  
**Módulo:** `lims-genetic-bridge`  

---

## 📌 1. Visão Geral
A integração do **Ama Tec ERP v3.0.0** com Sistemas de Informação de Laboratório (LIMS) e centros de sequenciação de painéis genéticos (Farmacogenómica e Predisposição Hereditária Ocupacional) automatiza a receção, interpretação e indexação de laudos analíticos. Todos os resultados são codificados segundo os padrões internacionais **LOINC** e **SNOMED-CT**.

---

## 🛠️ 2. Arquitetura de Ingestão de Exames & Painéis Genéticos

```
+-----------------------------------------------------------------------------------+
| INGESTÃO AUTOMÁTICA DE RESULTADOS LABORATORIAIS & PAINÉIS GENÉTICOS (LIMS / NGS)  |
+-----------------------------------------------------------------------------------+
|  [ Laboratório / LIMS / Illumina NGS ] ─── FHIR Observation / HL7 ORU_R01 ──>    |
|                                                                     │             |
|                                                     [ Engine LOINC & HL7 ]        |
|                                                                     │             |
|                                                     [ Motor de Risco Biomarkers ] |
|                                                                     │             |
|                                                     [ Perfil de Saúde ERP ]       |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código de Processamento de Laudo Analítico LOINC (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

interface LabResultEntry {
  loincCode: string; // Ex: '2345-7' (Glicose em jejum)
  testName: string;
  value: number;
  unit: string;
  referenceRange: string;
  flag: 'NORMAL' | 'HIGH' | 'LOW' | 'CRITICAL';
}

export const ingestLabResults = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Autenticação requerida.");
  }

  const { userId, labName, examDate, results } = request.data;
  const db = getFirestore();

  const batch = db.batch();

  for (const res of results as LabResultEntry[]) {
    const docRef = db.collection("healthReadings").doc();
    batch.set(docRef, {
      userId,
      source: "LIMS_LAB",
      labName,
      loincCode: res.loincCode,
      testName: res.testName,
      numericValue: res.value,
      unit: res.unit,
      referenceRange: res.referenceRange,
      riskLevel: res.flag === "CRITICAL" ? "Crítico" : res.flag === "HIGH" ? "Atenção" : "Normal",
      timestamp: examDate || new Date().toISOString()
    });

    // Disparar Alerta se o resultado for Crítico
    if (res.flag === "CRITICAL") {
      const alertRef = db.collection("healthAlerts").doc();
      batch.set(alertRef, {
        userId,
        type: "LAB_RESULT_CRITICAL",
        message: `Resultado laboratorial crítico para ${res.testName}: ${res.value} ${res.unit}`,
        status: "Pendente",
        createdAt: new Date().toISOString()
      });
    }
  }

  await batch.commit();
  return { status: "SUCCESS", count: results.length };
});
```

---

## 🧬 4. Painéis Genéticos e Farmacogenómica (PGx)
- **Metabolismo de Fármacos (CYP2D6, CYP2C19):** Orientação sobre dosagem recomendada de medicação laboral para prevenir toxicidade.
- **Predisposição a Lesões Ergonómicas / Tendinopatias:** Recomendação de ajustes ergonómicos preventivos baseados em polimorfismos de colagénio.
