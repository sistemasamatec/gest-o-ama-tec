# Integração com Redes de Farmácias & Controlo Medicamentoso (Pharmacy & Medication Tracking)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 12 — Ecosystem Partnerships & Vertical Integrations  
**Módulo:** `e-prescribing-pharmacy`  

---

## 📌 1. Visão Geral
A integração de **Receita Médica Eletrónica (e-Prescribing)** e rastreio de medicação contínua conecta o Médico Ocupacional do **Ama Tec ERP v3.0.0** diretamente às redes de farmácias e distribuidores farmacêuticos. A funcionalidade permite a emissão de receitas médicas digitais com validação em tempo real de contra-indicações e interações medicamentosas, além do acompanhamento da adesão terapêutica do colaborador.

---

## 🛠️ 2. Arquitetura da Receita Digital & Rastreabilidade GS1

```
+-----------------------------------------------------------------------------------+
| FLUXO DE EMISSÃO DE RECEITA DIGITAL & DISPENSA EM FARMÁCIA                         |
+-----------------------------------------------------------------------------------+
|  1. Médico Ocupacional prescreve medicamento no ERP                               |
|  2. Motor de IA valida interações e alergias registradas na Ficha Médica          |
|  3. Assinatura Digital do Médico (Certificado Digital PKI / QR Code encriptado)   |
|  4. Envio do token da receita via SMS/Push para o colaborador e para a Farmácia  |
|  5. Farmácia lê o Código GS1 DataMatrix e efetua a dispensa                      |
|  6. Confirmação de dispensa e plano de tomas sincronizado no ERP                  |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Motor de Prescrição Eletrónica & Deteção de Interações (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

interface PrescriptionItem {
  drugName: string;
  substanceCode: string; // Ex: CPT / ATC Code
  dosage: string;
  frequency: string;
  durationDays: number;
}

export const createEPrescription = onCall(async (request) => {
  if (!request.auth || request.auth.token.role !== "medico") {
    throw new HttpsError("permission-denied", "Apenas Médicos Ocupacionais podem emitir receitas digitais.");
  }

  const { patientUserId, items, notes } = request.data;
  const db = getFirestore();

  // 1. Obter ficha de saúde e alergias do paciente
  const profileDoc = await db.collection("healthProfiles").doc(patientUserId).get();
  if (!profileDoc.exists) {
    throw new HttpsError("not-found", "Perfil de saúde do colaborador não encontrado.");
  }

  const knownAllergies = profileDoc.data()?.allergies || [];

  // 2. Validação simples de interação / alergia
  const conflicts: string[] = [];
  for (const item of items as PrescriptionItem[]) {
    if (knownAllergies.includes(item.drugName) || knownAllergies.includes(item.substanceCode)) {
      conflicts.push(`Conflito: Paciente possui alergia conhecida a ${item.drugName}`);
    }
  }

  if (conflicts.length > 0) {
    return { status: "WARNING_CONFLICT", conflicts };
  }

  // 3. Emitir a Receita com Hash e Código de Acesso
  const prescriptionCode = `RX-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
  
  const prescriptionDoc = await db.collection("prescriptions").add({
    prescriptionCode,
    doctorUid: request.auth.uid,
    patientUserId,
    items,
    notes,
    status: "ACTIVE", // ACTIVE, DISPENSED, EXPIRED
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
  });

  return { status: "SUCCESS", prescriptionCode, prescriptionId: prescriptionDoc.id };
});
```

---

## 🔒 4. Rastreabilidade & Validação em Farmácia
1. **Lembretes Posológicos na App Móvel:** Envio automático de lembretes nos horários de tomas definidos na receita.
2. **Eliminação da Duplicação de Compras:** Bloqueio automático do código da receita após dispensa na farmácia.
