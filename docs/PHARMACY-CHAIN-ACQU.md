# Plano de Aquisição: Rede Farmacêutica Digital & e-Prescribing (Pharmacy Network Acquisition)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 15 — M&A Execution: Digital Pharmacy  
**Empresa Alvo Prioritária:** PharmaNet Global (Integração de Prescrição Eletrónica & Dispensa)  
**Valor de Aquisição Estimado:** $20,000,000 USD (85% Cash / 15% Ama Tec Equity)  

---

## 📌 1. Raciocínio Estratégico da Aquisição

A cadeia de prescrição médica e fornecimento de medicamentos para tratamento de acidentes de trabalho e doenças crónicas profissionais é frequentemente fragmentada e lenta. Com a aquisição da **PharmaNet Global**, a **Ama Tec** conecta diretamente os prescritores (Médicos de Medicina do Trabalho) a uma rede de mais de **1.500 farmácias parceiras**, permitindo a entrega de medicação aos colaboradores com faturação direta às empresas ou seguradoras.

---

## 🛠️ 2. Fluxo da Prescrição Médica Digital e Entrega de Medicamentos

```
+-----------------------------------------------------------------------------------+
| FLUXO PHARMANET ➔ AMATEC PHARMACY HUB                                            |
+-----------------------------------------------------------------------------------+
|  [ Médico Emite Receita Eletrónica no Doctor-Copilot ]                           |
|                         │                                                         |
|                         ▼                                                         |
|  [ Assinatura Digital Avançada (ICP-Brasil / Certificado Digital MAPTSS / EU) ]  |
|                         │                                                         |
|                         ▼                                                         |
|  [ Envio do Código QR Seguro ao Colaborador via Personal Health Copilot ]         |
|                         │                                                         |
|                         ▼                                                         |
|  [ Opção A: Levantamento em Farmácia ]    [ Opção B: Entrega ao Domicílio / Fábrica ]
|  - Leitura do Código QR ao Balcão          - Envio expresso pelo estafeta em 2h   |
|                         │                                                         |
|                         ▼                                                         |
|  [ Liquidação Automática com a Seguradora via InsurTech Engine ]                 |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Emissor de Prescrição Médica Eletrónica Integrada (TypeScript)

```typescript
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

interface PrescribeMedicationPayload {
  patientUserId: string;
  medications: Array<{
    name: string;
    dosage: string;
    frequencyDays: number;
    quantity: number;
  }>;
  doctorLicenseNumber: string;
}

export const createDigitalPrescription = onCall(async (request) => {
  if (!request.auth || request.auth.token.role !== "medico") {
    throw new HttpsError("permission-denied", "Apenas médicos credenciados podem emitir receitas.");
  }

  const data = request.data as PrescribeMedicationPayload;
  const db = getFirestore();

  // 1. Gerar Código Único de Prescrição com QR Code
  const prescriptionCode = `RX-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  // 2. Guardar a Prescrição no Repositório PharmaNet
  const prescriptionDoc = await db.collection("digitalPrescriptions").add({
    prescriptionCode,
    patientUserId: data.patientUserId,
    doctorUid: request.auth.uid,
    doctorLicenseNumber: data.doctorLicenseNumber,
    medications: data.medications,
    status: "ACTIVE_UNFULFILLED",
    issuedAt: new Date().toISOString()
  });

  return {
    status: "SUCCESS",
    prescriptionId: prescriptionDoc.id,
    prescriptionCode,
    qrCodeData: `https://pharmacy.amatec.health/verify/${prescriptionCode}`
  };
});
```

---

## 📊 4. Benefícios Económicos do Módulo de Farmácia Digital
- **Poupança de Custos com Medicamentos:** Desconto negociado de 18% a 25% na aquisição centralizada de medicamentos para empresas.
- **Transparência e Combate à Fraude:** Eliminação total de receitas médicas em papel rasuradas ou falsificadas.
