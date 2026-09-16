# Rede Médica Especializada de Consulta & Segunda Opinião (Doctor-to-Doctor Network)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 12 — Ecosystem Partnerships & Vertical Integrations  
**Módulo:** `doctor-peer-network`  

---

## 📌 1. Visão Geral
A rede **Doctor-to-Doctor (P2P Medical Consultation Network)** do **Ama Tec ERP v3.0.0** permite que Médicos do Trabalho em instalações remotas ou empresas solicitem consultoria especializada e segunda opinião médica (*Second Opinion*) a uma rede global de especialistas (Cardiologistas, Pneumologistas, Ortopedistas, Toxicologistas e Psiquiatras Ocupacionais).

---

## 🛠️ 2. Fluxo da Consulta Médica Inter-Especialidades

```
+-----------------------------------------------------------------------------------+
| FLUXO DE SOLICITAÇÃO DE SEGUNDA OPINIÃO MÉDICA                                    |
+-----------------------------------------------------------------------------------+
|  1. Médico Ocupacional identifica alteração em ECG/Espirometria do Colaborador     |
|  2. ERP anonimiza parcialmente os dados e cria um "Peer Consultation Case"        |
|  3. Encaminhamento automático por IA ao Especialista (Cardiologista/Pneumologista)|
|  4. Tele-consultoria assíncrona ou por Vídeo em Alta Definição com E2EE           |
|  5. Emissão do Parecer Médico de Especialidade assinado com Certificado Digital   |
|  6. Integração do parecer no ASO e Ficha Ocupacional do Colaborador              |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Motor de Consulta Inter-Médica (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

export const requestDoctorSecondOpinion = onCall(async (request) => {
  if (!request.auth || request.auth.token.role !== "medico") {
    throw new HttpsError("permission-denied", "Apenas médicos credenciados podem solicitar pareceres.");
  }

  const { patientUserId, specialtyRequired, clinicalSummary, attachments } = request.data;
  const db = getFirestore();

  // Criar caso de consulta médica
  const caseDoc = await db.collection("doctorConsultations").add({
    requestingDoctorUid: request.auth.uid,
    patientUserId,
    specialtyRequired, // Ex: 'CARDIOLOGY', 'PULMONOLOGY', 'TOXICOLOGY'
    clinicalSummary,
    attachments: attachments || [],
    status: "OPEN", // OPEN, ASSIGNED, COMPLETED
    requestedAt: new Date().toISOString()
  });

  return { status: "SUCCESS", caseId: caseDoc.id };
});
```
