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

export const DEFAULT_PAYMENT_TOLERANCE_DAYS = 5;

/**
 * Converte qualquer formato de data (Firestore Timestamp, Date, String ISO ou número) para objeto Date
 */
export function parseDate(dateVal: any): Date | null {
  if (!dateVal) return null;
  if (dateVal instanceof Date) return dateVal;
  if (typeof dateVal.toDate === "function") return dateVal.toDate();
  if (typeof dateVal.seconds === "number") return new Date(dateVal.seconds * 1000);
  if (typeof dateVal === "string" || typeof dateVal === "number") {
    const d = new Date(dateVal);
    if (!isNaN(d.getTime())) return d;
  }
  return null;
}

/**
 * Formata um período no padrão AAAA-MM (ex: '2026-08')
 */
export function formatPeriod(date?: Date | Timestamp | string): string {
  const d = parseDate(date) || new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * Formata valores monetários em Kwanzas (Kz)
 */
export function formatKz(val: number): string {
  return new Intl.NumberFormat("pt-AO", {
    style: "currency",
    currency: "AOA",
    maximumFractionDigits: 0,
  })
    .format(val || 0)
    .replace("AOA", "Kz");
}

/**
 * Verifica se uma data de vencimento (dueDate) já expirou tendo em conta a tolerância em dias.
 * Se a tolerância for 5 dias, dueDate vence no dia X + 5 dias às 23:59:59.
 */
export function isPaymentOverdue(
  dueDateVal: any,
  toleranceDays: number = DEFAULT_PAYMENT_TOLERANCE_DAYS,
  referenceDate: Date = new Date()
): boolean {
  const due = parseDate(dueDateVal);
  if (!due) return false;

  const deadline = new Date(due.getTime());
  deadline.setDate(deadline.getDate() + toleranceDays);
  // Fim do dia da tolerância
  deadline.setHours(23, 59, 59, 999);

  return referenceDate.getTime() > deadline.getTime();
}

/**
 * Calcula o número de dias em atraso relativamente à tolerância
 */
export function getDaysOverdue(
  dueDateVal: any,
  toleranceDays: number = DEFAULT_PAYMENT_TOLERANCE_DAYS,
  referenceDate: Date = new Date()
): number {
  const due = parseDate(dueDateVal);
  if (!due) return 0;

  const deadline = new Date(due.getTime());
  deadline.setDate(deadline.getDate() + toleranceDays);
  deadline.setHours(23, 59, 59, 999);

  const diffMs = referenceDate.getTime() - deadline.getTime();
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Calcula o estado individual de um pagamento (pendente, pago ou atrasado)
 */
export function calculatePaymentStatus(
  payment: Partial<ConnectPartnerPayment>,
  toleranceDays: number = DEFAULT_PAYMENT_TOLERANCE_DAYS,
  referenceDate: Date = new Date()
): ConnectPartnerPaymentStatus {
  if (payment.status === "pago") return "pago";

  if (isPaymentOverdue(payment.dueDate, toleranceDays, referenceDate)) {
    return "atrasado";
  }

  return "pendente";
}

/**
 * Retorna classes visuais e etiqueta para o estado de pagamento do parceiro
 */
export function getPartnerPaymentStatusBadge(status?: ConnectPartnerPaymentStatusType | string): {
  label: string;
  bg: string;
  text: string;
  border: string;
} {
  switch (status) {
    case "em_dia":
      return {
        label: "Mensalidade em Dia",
        bg: "bg-emerald-500/10",
        text: "text-emerald-600 dark:text-emerald-400",
        border: "border-emerald-500/20",
      };
    case "atrasado":
      return {
        label: "Mensalidade Atrasada",
        bg: "bg-amber-500/10",
        text: "text-amber-600 dark:text-amber-400",
        border: "border-amber-500/20",
      };
    case "suspenso":
      return {
        label: "Acesso Suspenso",
        bg: "bg-rose-500/10",
        text: "text-rose-600 dark:text-rose-400",
        border: "border-rose-500/20",
      };
    default:
      return {
        label: "Em Dia",
        bg: "bg-emerald-500/10",
        text: "text-emerald-600 dark:text-emerald-400",
        border: "border-emerald-500/20",
      };
  }
}

/**
 * REGRA CENTRAL DE NEGÓCIO: Determina o estado global de pagamento de um parceiro.
 * Se o parceiro estiver explicitamente suspenso pelo staff (status === 'suspenso'), retorna 'suspenso'.
 * Se houver algum pagamento com dueDate vencida além da tolerância que continue pendente ou atrasado, retorna 'atrasado'.
 * Caso contrário, se todos os pagamentos estiverem em dia ou pagos, retorna 'em_dia'.
 */
export function getPartnerPaymentStatus(
  partner: Partial<ConnectPartner>,
  payments: ConnectPartnerPayment[] = [],
  toleranceDays: number = DEFAULT_PAYMENT_TOLERANCE_DAYS,
  referenceDate: Date = new Date()
): ConnectPartnerPaymentStatusType {
  // 1. Se o parceiro estiver marcado com status geral inativo/suspenso
  if (partner.status === "suspended") {
    return "suspenso";
  }
  if (partner.currentPaymentStatus === "suspenso") {
    return "suspenso";
  }

  // 2. Filtrar pagamentos pertencentes ao parceiro
  const partnerPayments = payments.filter((p) => p.partnerId === partner.id);

  // 3. Verificar se existe algum pagamento pendente que já ultrapassou o vencimento + tolerância
  const hasOverduePending = partnerPayments.some((p) => {
    if (p.status === "pago") return false;
    return isPaymentOverdue(p.dueDate, toleranceDays, referenceDate);
  });

  if (hasOverduePending) {
    return "atrasado";
  }

  // Se o próprio parceiro já tiver paymentDueDate no seu documento e esta estiver vencida
  if (partner.paymentDueDate && isPaymentOverdue(partner.paymentDueDate, toleranceDays, referenceDate)) {
    return "atrasado";
  }

  return "em_dia";
}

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
