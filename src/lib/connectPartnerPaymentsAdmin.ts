import type { Firestore as AdminFirestore } from "firebase-admin/firestore";
import { Timestamp } from "firebase-admin/firestore";
import type {
  ConnectPartner,
  ConnectPartnerPayment,
  ConnectPartnerPaymentStatusType,
} from "../types";
import {
  DEFAULT_PAYMENT_TOLERANCE_DAYS,
  getPartnerPaymentStatus,
} from "./connectPartnerPaymentsCore.ts";

/**
 * Executa atualização atómica no Firestore via Admin SDK (WriteBatch com privilégios de sistema)
 * Atualiza o status de pagamento do parceiro e desnormaliza 'partnerPaymentStatus'
 * em todas as suas campanhas (connect_campaigns) e artigos (connect_listings).
 */
export async function syncPartnerPaymentStatusAdmin(
  adminDb: AdminFirestore,
  partnerId: string,
  newPaymentStatus: ConnectPartnerPaymentStatusType,
  extraPartnerFields?: {
    lastPaymentPeriod?: string;
    lastPaymentDate?: any;
    paymentDueDate?: any;
  }
): Promise<void> {
  const batch = adminDb.batch();
  const now = Timestamp.now();

  // 1. Atualizar Documento do Parceiro
  const partnerRef = adminDb.collection("connect_partners").doc(partnerId);
  batch.update(partnerRef, {
    currentPaymentStatus: newPaymentStatus,
    updatedAt: now,
    ...(extraPartnerFields || {}),
  });

  // 2. Buscar Campanhas do Parceiro para desnormalizar partnerPaymentStatus
  try {
    const campaignsSnap = await adminDb
      .collection("connect_campaigns")
      .where("partnerId", "==", partnerId)
      .get();

    campaignsSnap.forEach((campDoc) => {
      batch.update(campDoc.ref, {
        partnerPaymentStatus: newPaymentStatus,
      });
    });
  } catch (e: any) {
    console.warn(
      `[syncPartnerPaymentStatusAdmin] Aviso ao sincronizar campanhas do parceiro ${partnerId}:`,
      e?.message || e
    );
  }

  // 3. Buscar Artigos/Listings do Parceiro para desnormalizar partnerPaymentStatus
  try {
    const listingsSnap = await adminDb
      .collection("connect_listings")
      .where("partnerId", "==", partnerId)
      .get();

    listingsSnap.forEach((listingDoc) => {
      batch.update(listingDoc.ref, {
        partnerPaymentStatus: newPaymentStatus,
      });
    });
  } catch (e: any) {
    console.warn(
      `[syncPartnerPaymentStatusAdmin] Aviso ao sincronizar artigos do parceiro ${partnerId}:`,
      e?.message || e
    );
  }

  // 4. Commit Atómico via Admin SDK
  await batch.commit();
}

/**
 * Utilitário executado no servidor (Admin SDK) para verificar e sincronizar em lote
 * o estado de mensalidades de todos os parceiros de forma completamente autónoma.
 */
export async function checkAndSyncAllPartnersPaymentsAdmin(
  adminDb: AdminFirestore,
  toleranceDays: number = DEFAULT_PAYMENT_TOLERANCE_DAYS
): Promise<{ updatedCount: number; overdueCount: number; totalPartners: number }> {
  const now = new Date();
  const partnersSnap = await adminDb.collection("connect_partners").get();
  const paymentsSnap = await adminDb.collection("connect_partner_payments").get();

  const allPayments = paymentsSnap.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  })) as ConnectPartnerPayment[];

  let updatedCount = 0;
  let overdueCount = 0;

  for (const partnerDoc of partnersSnap.docs) {
    const partner = { id: partnerDoc.id, ...partnerDoc.data() } as ConnectPartner;
    const computedStatus = getPartnerPaymentStatus(partner, allPayments, toleranceDays, now);

    if (computedStatus === "atrasado") {
      overdueCount++;
    }

    if (partner.currentPaymentStatus !== computedStatus) {
      await syncPartnerPaymentStatusAdmin(adminDb, partner.id, computedStatus);
      updatedCount++;
    }
  }

  return { updatedCount, overdueCount, totalPartners: partnersSnap.docs.length };
}
