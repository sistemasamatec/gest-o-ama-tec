import { db } from "../firebase";
import { doc, runTransaction, getDoc, updateDoc } from "firebase/firestore";

export async function getNextSequenceNumber(
  seriesId: string,
  isContingency: boolean = false
): Promise<{
  sequenceNumber: number;
  invoiceNo: string; // ex: "FT 2026/0001" ou "FT CO 2026/0001"
  seriesType: string; // "normal" ou "contingency"
}> {
  // Adiciona sufixo " CO" se contingência
  const effectiveSeriesId = isContingency 
    ? seriesId.replace("FT", "FT_CO") 
    : seriesId;
  
  const docRef = doc(db, "invoiceSequences", effectiveSeriesId);
  let sequenceNumber = 0;
  
  return await runTransaction(db, async (transaction) => {
    const docSnapshot = await transaction.get(docRef);
    
    if (!docSnapshot.exists()) {
      // Primeira vez: inicializa a série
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
      // Série já existe: incrementa
      const current = docSnapshot.data() as any;
      sequenceNumber = (current.lastSequenceNumber || 0) + 1;
      
      transaction.update(docRef, {
        lastSequenceNumber: sequenceNumber,
        totalInvoicesInSeries: (current.totalInvoicesInSeries || 0) + 1,
        lastUpdatedAt: new Date().toISOString(),
      });
    }
    
    // Build invoice number (ex: "FT 2026/0001" ou "FT CO 2026/0001")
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
  const results: Array<{ contingencyId: string; newInvoiceNo: string }> = [];
  let synced = 0;
  let failed = 0;
  
  for (const contingencyId of contingencyInvoiceIds) {
    try {
      const contingencyDocRef = doc(db, "invoices", contingencyId);
      const contingencyDoc = await getDoc(contingencyDocRef);
      if (!contingencyDoc.exists()) throw new Error("Invoice not found");
      
      // Get next normal sequence number
      const nextSequence = await getNextSequenceNumber("FT_2026", false);
      
      // Update the contingency invoice doc
      // Mark it as synced to normal
      await updateDoc(contingencyDocRef, {
        normalizedInvoiceNo: nextSequence.invoiceNo,
        normalizedAt: new Date().toISOString(),
        syncStatus: "synced",
        invoiceNo: nextSequence.invoiceNo,
        invoiceNumber: nextSequence.invoiceNo,
        synced: true,
        updatedAt: new Date().toISOString()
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
