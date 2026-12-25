import { describe, expect, it } from "vitest";
import {
  evaluateInvoiceCancellation,
  findLinkedCreditNote,
  isCreditNoteDocument,
  isInvoiceLockedOrSigned,
} from "../invoiceCancellation";
import type { Invoice } from "../../types";

describe("invoiceCancellation (Decreto 312/18 + 71/25)", () => {
  it("deteta faturas bloqueadas por locked, isLockedForAudit ou hash não vazio", () => {
    expect(isInvoiceLockedOrSigned(null)).toBe(false);
    expect(isInvoiceLockedOrSigned({ locked: false, hash: "" })).toBe(false);
    expect(isInvoiceLockedOrSigned({ locked: true })).toBe(true);
    expect(isInvoiceLockedOrSigned({ isLockedForAudit: true } as any)).toBe(true);
    expect(isInvoiceLockedOrSigned({ locked: false, hash: "RSA_HASH_ABC" })).toBe(true);
    expect(isInvoiceLockedOrSigned({ locked: false, hash: "   " })).toBe(false);
  });

  it("identifica corretamente documentos de Nota de Crédito", () => {
    expect(isCreditNoteDocument({ type: "Nota de Crédito" } as any)).toBe(true);
    expect(isCreditNoteDocument({ invoiceType: "nota de credito" } as any)).toBe(true);
    expect(isCreditNoteDocument({ type: "Fatura" } as any)).toBe(false);
    expect(isCreditNoteDocument({ type: "Nota de Débito" } as any)).toBe(false);
  });

  it("bloqueia anulação manual de fatura bloqueada ou assinada sem Nota de Crédito vinculada", () => {
    const lockedInvoice: Partial<Invoice> = {
      id: "inv-1",
      invoiceNo: "FT 2026/1",
      locked: true,
      hash: "abc123",
    };

    const res = evaluateInvoiceCancellation(lockedInvoice, [lockedInvoice]);
    expect(res.allowed).toBe(false);
    expect(res.isLockedOrSigned).toBe(true);
    expect(res.errorMessage).toContain("Nota de Crédito");

    const hashOnlyInvoice: Partial<Invoice> = {
      id: "inv-2",
      invoiceNo: "FT 2026/2",
      locked: false,
      hash: "signed-hash",
    };
    expect(evaluateInvoiceCancellation(hashOnlyInvoice, [hashOnlyInvoice]).allowed).toBe(false);
  });

  it("permite anular fatura bloqueada quando encontra Nota de Crédito vinculada por invoiceNo, invoiceNumber ou id", () => {
    const inv: Partial<Invoice> = {
      id: "inv-10",
      invoiceNumber: "FT 2026/10",
      invoiceNo: "FT 2026/10",
      locked: true,
      hash: "hash-10",
    };
    const nc: Partial<Invoice> = {
      id: "nc-1",
      type: "Nota de Crédito",
      invoiceNumber: "NC 2026/1",
      invoiceNo: "NC 2026/1",
      relatedInvoiceId: "FT 2026/10",
    };

    expect(findLinkedCreditNote(inv, [inv, nc])?.id).toBe("nc-1");

    const res = evaluateInvoiceCancellation(inv, [inv, nc]);
    expect(res.allowed).toBe(true);
    expect(res.cancellationNoteId).toBe("nc-1");
    expect(res.cancellationNumber).toBe("NC 2026/1");
  });

  it("preserva cancellationNoteId/cancellationNumber já gravados na fatura original", () => {
    const inv: Partial<Invoice> = {
      id: "inv-20",
      invoiceNo: "FT 2026/20",
      locked: true,
      cancellationNoteId: "nc-20",
      cancellationNumber: "NC 2026/20",
    };

    const res = evaluateInvoiceCancellation(inv, [inv]);
    expect(res.allowed).toBe(true);
    expect(res.cancellationNoteId).toBe("nc-20");
    expect(res.cancellationNumber).toBe("NC 2026/20");
  });

  it("permite anular rascunho/proforma ainda não bloqueado nem assinado", () => {
    const draft: Partial<Invoice> = {
      id: "pf-1",
      invoiceNo: "PF 2026/1",
      locked: false,
      hash: "",
    };

    const res = evaluateInvoiceCancellation(draft, [draft]);
    expect(res.allowed).toBe(true);
    expect(res.isLockedOrSigned).toBe(false);
  });
});
