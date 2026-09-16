# Solução Vertical para o Sector da Saúde (Healthcare Workers Vertical)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 12 — Industry Verticalizations  
**Módulo:** `vertical-healthcare-workers`  

---

## 📌 1. Visão Geral
Os profissionais de saúde (médicos, enfermeiros, técnicos de diagnóstico) enfrentam um perfil único de riscos ocupacionais, incluindo exposição a agentes biológicos altamente infeciosos (agulhas, acidentes com fluidos corporais), radiação ionizante em radiologia, turnos noturnos prolongados e elevadas taxas de *Burnout*. O módulo **Healthcare Vertical** garante a vigilância epidemiológica e imunológica contínua desta força de trabalho crítica.

---

## 🛠️ 2. Módulos do Sector Hospitalar e Clínico

```
+-----------------------------------------------------------------------------------+
| RECURSOS DO MÓDULO HEALTHCARE VERTICAL                                            |
+-----------------------------------------------------------------------------------+
|  1. Gestão de Acidentes de Trabalho Biológicos (Perfurocortantes)                  |
|     ├── Protocolo Imediato de Profilaxia Pós-Exposição (PEP / HIV / Hepatite B/C)   |
|     └── Rastreamento Automático de Caducidade de Vacinas Obrigatórias             |
|                                                                                   |
|  2. Dosimetria de Radiação para Profissionais de Imagem                           |
|     ├── Registo Mensal de Leitura de Dosímetros de Lapela (mSv)                   |
|     └── Bloqueio Temporário em Bloco Operatório/Radiologia ao Atingir Limite      |
|                                                                                   |
|  3. Prevenção de Burnout & Escores de Fadiga em Turnos Médicos                    |
|     ├── Escala Maslach de Burnout (MBI) integrada no Portal do Profissional       |
|     └── Escala Automática de Rotação de Folgas após Turnos de Urgência > 24h      |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Registo e Protocolo de Notificação de Perfurocortantes (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

export const reportBiologicalExposure = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Autenticação requerida.");
  }

  const { workerUserId, exposureType, sourcePatientStatus, bodySite } = request.data;
  const db = getFirestore();

  // 1. Criar Registo de Emergência Biológica
  const docRef = await db.collection("biologicalExposures").add({
    workerUserId,
    exposureType, // Ex: 'NEEDLESTICK_INJURY'
    sourcePatientStatus, // Ex: 'HIV_POSITIVE', 'UNKNOWN'
    bodySite,
    pepInitiated: true,
    pepDetails: "PEP Triplo Protocolo Hospitalar iniciado < 2h pós-exposição",
    status: "UNDER_MONITORING",
    reportedAt: new Date().toISOString()
  });

  // 2. Disparar Notificação Crítica ao Médico de Medicina do Trabalho
  await db.collection("healthAlerts").add({
    userId: workerUserId,
    type: "BIOLOGICAL_EXPOSURE_CRITICAL",
    message: `Acidente com Perfurocortante reportado pelo profissional. Protocolo PEP ativado.`,
    status: "Pendente",
    createdAt: new Date().toISOString()
  });

  return { status: "SUCCESS", exposureReportId: docRef.id };
});
```
