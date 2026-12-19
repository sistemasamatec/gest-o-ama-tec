import type {
  ConnectPartner,
  ConnectPartnerPayment,
  ConnectPartnerPaymentStatusType,
  ConnectPartnerPaymentStatus,
} from "../types";
import {
  Firestore,
  collection,
  query,
  where,
  getDocs,
  writeBatch,
  doc,
  Timestamp,
} from "firebase/firestore";

import {
  DEFAULT_PAYMENT_TOLERANCE_DAYS,
  getPartnerPaymentStatus,
} from "./connectPartnerPaymentsCore.ts";

export {
  DEFAULT_PAYMENT_TOLERANCE_DAYS,
  parseDate,
  formatPeriod,
  formatKz,
  isPaymentOverdue,
  getDaysOverdue,
  calculatePaymentStatus,
  getPartnerPaymentStatusBadge,
  getPartnerPaymentStatus,
} from "./connectPartnerPaymentsCore.ts";

/**
 * Executa atualização atómica no Firestore (writeBatch) do status de pagamento do parceiro
 * e desnormaliza 'partnerPaymentStatus' em todas as suas campanhas (connect_campaigns)
 * e artigos (connect_listings).
 */
export async function syncPartnerPaymentStatusToDatabase(
  firestore: Firestore,
  partnerId: string,
  newPaymentStatus: ConnectPartnerPaymentStatusType,
  extraPartnerFields?: {
    lastPaymentPeriod?: string;
    lastPaymentDate?: any;
    paymentDueDate?: any;
  }
): Promise<void> {
  const batch = writeBatch(firestore);
  const now = Timestamp.now();

  // 1. Atualizar Documento do Parceiro
  const partnerRef = doc(firestore, "connect_partners", partnerId);
  batch.update(partnerRef, {
    currentPaymentStatus: newPaymentStatus,
    updatedAt: now,
    ...(extraPartnerFields || {}),
  });

  // 2. Buscar Campanhas do Parceiro para desnormalizar partnerPaymentStatus
  try {
    const campaignsQuery = query(
      collection(firestore, "connect_campaigns"),
      where("partnerId", "==", partnerId)
    );
    const campaignsSnap = await getDocs(campaignsQuery);
    campaignsSnap.forEach((campDoc) => {
      batch.update(campDoc.ref, {
        partnerPaymentStatus: newPaymentStatus,
      });
    });
  } catch (e) {
    console.warn(`[syncPartnerPaymentStatus] Aviso ao sincronizar campanhas do parceiro ${partnerId}:`, e);
  }

  // 3. Buscar Artigos/Listings do Parceiro para desnormalizar partnerPaymentStatus
  try {
    const listingsQuery = query(
      collection(firestore, "connect_listings"),
      where("partnerId", "==", partnerId)
    );
    const listingsSnap = await getDocs(listingsQuery);
    listingsSnap.forEach((listingDoc) => {
      batch.update(listingDoc.ref, {
        partnerPaymentStatus: newPaymentStatus,
      });
    });
  } catch (e) {
    console.warn(`[syncPartnerPaymentStatus] Aviso ao sincronizar artigos do parceiro ${partnerId}:`, e);
  }

  // 4. Commit Atómico
  await batch.commit();
}

/**
 * Utilitário para verificar e sincronizar em lote pagamentos de todos os parceiros
 */
export async function checkAndSyncAllPartnersPayments(
  firestore: Firestore,
  toleranceDays: number = DEFAULT_PAYMENT_TOLERANCE_DAYS
): Promise<{ updatedCount: number; overdueCount: number }> {
  const now = new Date();
  const partnersSnap = await getDocs(collection(firestore, "connect_partners"));
  const paymentsSnap = await getDocs(collection(firestore, "connect_partner_payments"));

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
      await syncPartnerPaymentStatusToDatabase(firestore, partner.id, computedStatus);
      updatedCount++;
    }
  }

  return { updatedCount, overdueCount };
}
