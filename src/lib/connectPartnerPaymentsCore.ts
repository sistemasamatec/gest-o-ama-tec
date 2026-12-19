import type {
  ConnectPartner,
  ConnectPartnerPayment,
  ConnectPartnerPaymentStatusType,
  ConnectPartnerPaymentStatus,
} from "../types";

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
export function formatPeriod(date?: Date | { toDate?: () => Date; seconds?: number } | string): string {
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
 * Determina o estado global de pagamento de um parceiro sem depender do SDK cliente do Firebase.
 */
export function getPartnerPaymentStatus(
  partner: Partial<ConnectPartner>,
  payments: ConnectPartnerPayment[] = [],
  toleranceDays: number = DEFAULT_PAYMENT_TOLERANCE_DAYS,
  referenceDate: Date = new Date()
): ConnectPartnerPaymentStatusType {
  if (partner.status === "suspended") {
    return "suspenso";
  }
  if (partner.currentPaymentStatus === "suspenso") {
    return "suspenso";
  }

  const partnerPayments = payments.filter((p) => p.partnerId === partner.id);

  const hasOverduePending = partnerPayments.some((p) => {
    if (p.status === "pago") return false;
    return isPaymentOverdue(p.dueDate, toleranceDays, referenceDate);
  });

  if (hasOverduePending) {
    return "atrasado";
  }

  if (partner.paymentDueDate && isPaymentOverdue(partner.paymentDueDate, toleranceDays, referenceDate)) {
    return "atrasado";
  }

  return "em_dia";
}
