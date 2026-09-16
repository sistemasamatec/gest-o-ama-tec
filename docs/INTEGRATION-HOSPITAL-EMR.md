# Integração com Hospitais & Sistemas EMR/EHR (Epic, Cerner, TrakCare, OpenMRS)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 12 — Ecosystem Partnerships & Vertical Integrations  
**Módulo:** `hospital-emr-bridge`  

---

## 📌 1. Visão Geral
A integração bidirecional entre o **Ama Tec ERP v3.0.0** e as redes hospitalares públicas e privadas garante a continuidade dos cuidados de saúde dos colaboradores. Quando um colaborador é admitido na urgência hospitalar ou realiza exames especializados externos, os registos médicos e diagnósticos são sincronizados de forma segura e em tempo real com a sua Ficha Clínica Ocupacional no ERP.

---

## 🛠️ 2. Protocolos de Comunicação Suportados (HL7 v2.x & FHIR R4)

```
+-----------------------------------------------------------------------------------+
| ENGINE DE INTEGRACÃO HOSPITALAR (HL7 v2.x & FHIR R4)                              |
+-----------------------------------------------------------------------------------+
|  [ Hospital EMR (Epic / TrakCare) ] ─── HL7 MLLP / FHIR ───> [ MLLP Listener / API ] |
|                                                                     │             |
|  [ Mensagem HL7 ADT_A01 (Admissão Urgência) ] ──────────────────────┤             |
|  [ Mensagem HL7 ORU_R01 (Resultado de Exame) ] ─────────────────────┤             |
|                                                                     ▼             |
|                                                     [ Normalizador de Dados ]     |
|                                                                     │             |
|                                                                     ▼             |
|                                                     [ Ficha Ocupacional ERP ]     |
+-----------------------------------------------------------------------------------+
```

### Mensagens HL7 v2.x Suportadas:
- **ADT^A01 / ADT^A03:** Admissão e Alta hospitalar do colaborador.
- **ORU^R01:** Resultados não solicitados de exames laboratoriais e radiologia.
- **SIU^S12:** Agendamento de consultas externas de especialidade médica.

---

## 💻 3. Parser e Conversor de Mensagens HL7 para Firestore (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

interface HL7MessagePayload {
  rawHL7: string;
  hospitalId: string;
}

export const parseAndIngestHL7Message = onCall(async (request) => {
  if (!request.auth || !['admin', 'medico'].includes(request.auth.token.role)) {
    throw new HttpsError("permission-denied", "Acesso restrito a pessoal médico autorizador.");
  }

  const { rawHL7, hospitalId } = request.data as HL7MessagePayload;
  const db = getFirestore();

  // 1. Parser Simplificado de Segmentos HL7 (PID, MSH, OBR, OBX)
  const lines = rawHL7.split(/\r?\n|\r/);
  let patientBiNumber = "";
  let observationCode = "";
  let observationValue = "";
  let messageType = "";

  for (const line of lines) {
    const fields = line.split("|");
    const segmentType = fields[0];

    if (segmentType === "MSH") {
      messageType = fields[8]; // Ex: ORU^R01
    } else if (segmentType === "PID") {
      patientBiNumber = fields[3]; // NIF / BI do paciente
    } else if (segmentType === "OBX") {
      observationCode = fields[3]?.split("^")[0] || "LOINC-GENERIC";
      observationValue = fields[5];
    }
  }

  if (!patientBiNumber) {
    throw new HttpsError("invalid-argument", "Identificador do paciente em falta na mensagem HL7.");
  }

  // 2. Localizar o colaborador no ERP
  const userQuery = await db.collection("users").where("taxId", "==", patientBiNumber).limit(1).get();
  if (userQuery.empty) {
    return { status: "USER_NOT_FOUND", message: "Colaborador não registado no sistema." };
  }

  const userId = userQuery.docs[0].id;

  // 3. Registar o evento hospitalar no perfil de saúde
  await db.collection("healthProfiles").doc(userId).collection("hospitalEvents").add({
    hospitalId,
    messageType,
    observationCode,
    observationValue,
    rawHL7,
    receivedAt: new Date().toISOString()
  });

  return { status: "SUCCESS", userId, messageType };
});
```

---

## 🔒 4. Privacidade, Consentimento & Auditoria

1. **Consentimento Explícito (GDPR/LGPD):** Apenas eventos autorizados pelo colaborador são visíveis na Ficha Ocupacional.
2. **Desconexão de Emergência:** O utilizador pode revogar o acesso de determinada rede hospitalar a qualquer momento.
