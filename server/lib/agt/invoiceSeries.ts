import { getAdminFirestore } from "../../../src/lib/firebaseAdmin.ts";

export async function getNextSequenceNumber(
  seriesId: string,
  isContingency: boolean = false
): Promise<{
  sequenceNumber: number;
  invoiceNo: string; // ex: "FT 2026/0001" ou "FT CO 2026/0001"
  seriesType: string; // "normal" ou "contingency"
}> {
  const adminDb = getAdminFirestore();
  const effectiveSeriesId = isContingency
    ? seriesId.replace("FT", "FT_CO")
    : seriesId;

  const docRef = adminDb.collection("invoiceSequences").doc(effectiveSeriesId);
  let sequenceNumber = 0;

  return await adminDb.runTransaction(async (transaction) => {
    const docSnapshot = await transaction.get(docRef);

    if (!docSnapshot.exists) {
      sequenceNumber = 1;
      const data = {
        seriesId: effectiveSeriesId,
        lastSequenceNumber: 1,
        lastInvoiceHash: "",
        isContingency,
        totalInvoicesInSeries: 1,
        lastUpdatedAt: new Date().toISOString(),
        lockedForTransaction: false,
      };
      transaction.set(docRef, data);
    } else {
      const current = (docSnapshot.data() || {}) as any;
      sequenceNumber = (current.lastSequenceNumber || 0) + 1;

      transaction.update(docRef, {
        lastSequenceNumber: sequenceNumber,
        totalInvoicesInSeries: (current.totalInvoicesInSeries || 0) + 1,
        lastUpdatedAt: new Date().toISOString(),
      });
    }

    const prefix = isContingency ? "FT CO" : "FT";
    const year = new Date().getFullYear();
    const invoiceNo = `${prefix} ${year}/${String(sequenceNumber).padStart(4, "0")}`;

    return {
      sequenceNumber,
      invoiceNo,
      seriesType: isContingency ? "contingency" : "normal",
    };
  });
}

export async function syncContingencyInvoices(
  contingencyInvoiceIds: string[],
  privateKeyPem?: string
): Promise<{
  synced: number;
  failed: number;
  normalizedInvoices: Array<{ contingencyId: string; newInvoiceNo: string }>;
}> {
  const adminDb = getAdminFirestore();
  const results: Array<{ contingencyId: string; newInvoiceNo: string }> = [];
  let synced = 0;
  let failed = 0;

  for (const contingencyId of contingencyInvoiceIds) {
    try {
      const contingencyDocRef = adminDb.collection("invoices").doc(contingencyId);
      const contingencyDoc = await contingencyDocRef.get();
      if (!contingencyDoc.exists) throw new Error("Invoice not found");

      const nextSequence = await getNextSequenceNumber("FT_2026", false);

      await contingencyDocRef.update({
        normalizedInvoiceNo: nextSequence.invoiceNo,
        normalizedAt: new Date().toISOString(),
        syncStatus: "synced",
        invoiceNo: nextSequence.invoiceNo,
        invoiceNumber: nextSequence.invoiceNo,
        synced: true,
        updatedAt: new Date().toISOString(),
      });

      results.push({
        contingencyId,
        newInvoiceNo: nextSequence.invoiceNo,
      });
      synced++;
    } catch (err) {
      console.error(`Sync failed for ${contingencyId}:`, err);
      failed++;
    }
  }

  return { synced, failed, normalizedInvoices: results };
}
