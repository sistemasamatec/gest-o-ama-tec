# AmaTec 365 — Fase 9: Subscrições de Parceiros & Cloud Function Agendada

## Visão Geral
A Fase 9 introduz a gestão manual e auditável das mensalidades e planos de adesão de parceiros externos credenciados (**Plano Básico** e **Plano PRO**), garantindo o bloqueio automático de visibilidade pública dos anúncios e campanhas quando o pagamento de mensalidade está fora da tolerância legal de 5 dias.

---

## 1. Cloud Function Agendada (Firebase Functions v2)

Caso pretenda efetuar o deploy da Cloud Function diária no Firebase Functions para correr automaticamente todos os dias às 02:00 da manhã (horário de Angola / GMT+1):

```typescript
import { onSchedule } from "firebase-functions/v2/scheduler";
import * as admin from "firebase-admin";

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

export const checkAndSyncPartnerPaymentsDaily = onSchedule(
  {
    schedule: "0 2 * * *", // Diariamente às 02:00
    timeZone: "Africa/Luanda",
    memory: "256MiB",
  },
  async (event) => {
    const TOLERANCE_DAYS = 5;
    const now = new Date();
    const nowTimestamp = admin.firestore.Timestamp.now();

    console.log(`[AmaTec 365] Iniciando verificação diária de pagamentos de parceiros (${now.toISOString()})...`);

    const partnersSnap = await db.collection("connect_partners").get();
    let overdueCount = 0;
    let updatedCount = 0;

    for (const partnerDoc of partnersSnap.docs) {
      const partner = partnerDoc.data();
      const partnerId = partnerDoc.id;

      if (partner.status === "suspended") {
        continue;
      }

      // Se dueDate estiver atrasada
      let isOverdue = false;
      if (partner.paymentDueDate) {
        const dueDate = partner.paymentDueDate.toDate();
        const diffDays = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays > TOLERANCE_DAYS) {
          isOverdue = true;
        }
      }

      const newStatus = isOverdue ? "atrasado" : "em_dia";

      if (partner.currentPaymentStatus !== newStatus) {
        const batch = db.batch();

        // 1. Atualiza o parceiro
        batch.update(partnerDoc.ref, {
          currentPaymentStatus: newStatus,
          updatedAt: nowTimestamp,
        });

        // 2. Propaga para campanhas
        const campaignsSnap = await db.collection("connect_campaigns").where("partnerId", "==", partnerId).get();
        campaignsSnap.forEach((cDoc) => {
          batch.update(cDoc.ref, { partnerPaymentStatus: newStatus });
        });

        // 3. Propaga para anúncios no marketplace
        const listingsSnap = await db.collection("connect_listings").where("partnerId", "==", partnerId).get();
        listingsSnap.forEach((lDoc) => {
          batch.update(lDoc.ref, { partnerPaymentStatus: newStatus });
        });

        await batch.commit();
        updatedCount++;
        if (isOverdue) overdueCount++;
      }
    }

    console.log(`[AmaTec 365] Verificação concluída. ${overdueCount} parceiros em atraso, ${updatedCount} atualizados.`);
  }
);
```

---

## 2. Endpoint REST no Servidor Interno
O servidor Node Express (`server.ts`) já inclui o endpoint correspondente:
- **Método**: `POST`
- **URL**: `/api/connect/sync-partner-payments`
- **Payload (opcional)**: `{ "toleranceDays": 5 }`
- **Resposta**: `{ "success": true, "totalPartners": N, "overdueCount": X, "updatedCount": Y }`

Também pode ser acionado em 1 clique na interface do Staff através do botão **"Auditar Prazos"** na aba **Mensalidades & Adesões**.
