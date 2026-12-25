import type { Invoice } from "../types";

export interface InvoiceCancellationCheck {
  allowed: boolean;
  isLockedOrSigned: boolean;
  cancellationNoteId: string;
  cancellationNumber: string;
  errorMessage?: string;
}

export function isInvoiceLockedOrSigned(invoice?: Partial<Invoice> | null): boolean {
  if (!invoice) return false;
  return Boolean(
    invoice.locked === true ||
      (invoice as any).isLockedForAudit === true ||
      (typeof invoice.hash === "string" && invoice.hash.trim() !== "")
  );
}

export function isCreditNoteDocument(invoice?: Partial<Invoice> | null): boolean {
  if (!invoice) return false;
  const docType = String(invoice.type || (invoice as any).invoiceType || "").toLowerCase();
  return docType.includes("crédito") || docType.includes("credito");
}

export function findLinkedCreditNote(
  targetInvoice: Partial<Invoice> | null | undefined,
  allInvoices: Partial<Invoice>[]
): Partial<Invoice> | undefined {
  if (!targetInvoice) return undefined;

  const targetRefs = new Set(
    [targetInvoice.invoiceNumber, targetInvoice.invoiceNo, targetInvoice.id].filter(
      (v): v is string => typeof v === "string" && v.trim() !== ""
    )
  );
  if (targetRefs.size === 0) return undefined;

  return allInvoices.find(
    (inv) =>
      isCreditNoteDocument(inv) &&
      typeof inv.relatedInvoiceId === "string" &&
      targetRefs.has(inv.relatedInvoiceId)
  );
}

/**
 * Validates whether a manual invoice cancellation complies with Decree 312/18 + 71/25
 * and the hardened Firestore rules (locked/signed invoices require a linked Credit Note).
 */
export function evaluateInvoiceCancellation(
  targetInvoice: Partial<Invoice> | null | undefined,
  allInvoices: Partial<Invoice>[]
): InvoiceCancellationCheck {
  const lockedOrSigned = isInvoiceLockedOrSigned(targetInvoice);
  const linkedCreditNote = findLinkedCreditNote(targetInvoice, allInvoices);

  const cancellationNoteId =
    (typeof targetInvoice?.cancellationNoteId === "string" && targetInvoice.cancellationNoteId.trim()) ||
    (typeof linkedCreditNote?.id === "string" && linkedCreditNote.id.trim()) ||
    "";

  const cancellationNumber =
    (typeof targetInvoice?.cancellationNumber === "string" && targetInvoice.cancellationNumber.trim()) ||
    (typeof linkedCreditNote?.invoiceNumber === "string" && linkedCreditNote.invoiceNumber.trim()) ||
    (typeof linkedCreditNote?.invoiceNo === "string" && linkedCreditNote.invoiceNo.trim()) ||
    "";

  if (lockedOrSigned && !cancellationNoteId && !cancellationNumber) {
    return {
      allowed: false,
      isLockedOrSigned: true,
      cancellationNoteId: "",
      cancellationNumber: "",
      errorMessage:
        "Faturas emitidas/assinadas só podem ser anuladas com Nota de Crédito vinculada. Emita primeiro a Nota de Crédito.",
    };
  }

  return {
    allowed: true,
    isLockedOrSigned: lockedOrSigned,
    cancellationNoteId,
    cancellationNumber,
  };
}
