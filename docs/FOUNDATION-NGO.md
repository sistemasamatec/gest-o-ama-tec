# Fundação Ama Tec para a Saúde Ocupacional (Ama Tec Foundation - Nonprofit Division)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 16 — Humanitarian Health & Nonprofit Operations  
**Dotação Orçamental Inicial (Endowment):** $100,000,000 USD (Financiada por Dividendos da Ama Tec)  

---

## 📌 1. Missão e Visão da Fundação Ama Tec

A **Fundação Ama Tec para a Saúde Ocupacional** é uma instituição privada sem fins lucrativos criada para atuar onde as forças de mercado não chegam. O seu propósito primordial é erradicar as mortes e mutilações por acidentes de trabalho em comunidades mineiras informais, frentes agrícolas de subsistência e setores de construção civil em regiões de extrema pobreza.

---

## 🏥 2. Linhas de Ação Humanitária (Humanitarian Action Lines)

```
+-----------------------------------------------------------------------------------+
| PROJETOS HUMANITÁRIOS DA FUNDAÇÃO AMATEC                                          |
+-----------------------------------------------------------------------------------+
|  1. Unidades Médicas Móveis "Ama Tec Health Express"                              |
|     └── Caminhões e barcos clínicos equipados com Raios-X e Telemedicina Starlink.|
|                                                                                   |
|  2. Distribuição Gratuita de Equipamentos de Proteção Individual Inteligentes (EPI)|
|     └── Doação de capacetes com sensores de oxigénio para garimpeiros e mineiros.|
|                                                                                   |
|  3. Capacitação de Agentes Comunitários de Saúde Ocupacional                      |
|     └── Formação técnica de 50.000 voluntários locais em primeiros socorros.      |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Sistema de Agendamento das Unidades Médicas Móveis (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

interface MobileClinicDispatch {
  regionName: string;
  targetCommunity: string;
  expectedPatientsCount: number;
  assignedDoctorUid: string;
}

export const scheduleMobileHealthMission = onCall(async (request) => {
  if (!request.auth || !['foundation_admin', 'medical_director'].includes(request.auth.token.role)) {
    throw new HttpsError("permission-denied", "Acesso restrito à Direção da Fundação Ama Tec.");
  }

  const data = request.data as MobileClinicDispatch;
  const db = getFirestore();

  const missionDoc = await db.collection("foundationMissions").add({
    regionName: data.regionName,
    targetCommunity: data.targetCommunity,
    expectedPatientsCount: data.expectedPatientsCount,
    assignedDoctorUid: data.assignedDoctorUid,
    status: "SCHEDULED_DISPATCH",
    budgetAllocatedUSD: data.expectedPatientsCount * 25, // $25 por paciente atrito
    createdAt: new Date().toISOString()
  });

  return {
    status: "SUCCESS",
    missionId: missionDoc.id,
    message: `Missão clínica humanitária agendada para ${data.targetCommunity}.`
  };
});
```

---

## 📑 4. Relatório de Impacto e Transparência Financeira
- **Certificação PWC:** Auditoria independente das contas da Fundação publicada anualmente.
- **Rácio de Eficiência:** 92% de cada dólar doado vai diretamente para o atendimento médico no terreno (apenas 8% de custos administrativos).
