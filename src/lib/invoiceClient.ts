import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db as firestoreDb } from "../firebase";
import { db as dexieDb } from "./db";
import { validateInvoiceCompliance } from "./utils";
import { generateInvoiceSecurityData, getInvoiceNextSequence } from "./agtUtils";
import { addToQueue } from "./offlineQueue";

export interface EmitInvoiceResult {
  success: boolean;
  invoice?: any;
  offline: boolean;
  errors?: string[];
  receiptId?: string;
}

/**
 * Client-side invoice emission and certification manager.
 * Respects AGT digital signature guidelines, local compliance, and handles offline queue fallback.
 */
export async function emitInvoiceClient(
  invoiceInput: any,
  invoicesList: any[],
  companyInfo: any,
  firestoreAddDocFn?: (collectionName: string, data: any) => Promise<{ id: string }>
): Promise<EmitInvoiceResult> {
  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;

  // 1. Setup date & serial number
  const dateStr = invoiceInput.date || new Date().toISOString().split("T")[0];
  const systemEntryDate = invoiceInput.systemEntryDate || new Date().toISOString().split(".")[0].replace("Z", "");
  const year = new Date(dateStr).getFullYear();
  const invoiceType = invoiceInput.invoiceType || "Fatura Recibo";

  let invoiceNo = invoiceInput.invoiceNo || invoiceInput.invoiceNumber;
  if (!invoiceNo) {
    const seqResult = getInvoiceNextSequence(invoicesList, invoiceType, year, companyInfo?.name);
    invoiceNo = seqResult.invoiceNo;
  }

  // 2. Chaining: Find previous invoice of same type/series to get its hash
  let previousHash = invoiceInput.hashAnterior || "";
  if (!previousHash && invoicesList.length > 0) {
    // Filter by type and series (e.g. matching invoice prefix)
    const matching = invoicesList
      .filter((inv) => {
        const t = inv.invoiceType || "";
        const no = inv.invoiceNo || inv.invoiceNumber || "";
        return t === invoiceType && no.split("/")[0] === invoiceNo.split("/")[0];
      })
      .sort((a, b) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime());
    
    if (matching.length > 0) {
      previousHash = matching[0].hash || "";
    }
  }

  // If still empty and no previous invoice found, we use a default previous hash seed
  if (!previousHash) {
    previousHash = "INICIAL_ZERO_SEED_2026";
  }

  // 3. Compute digital signature (using Web Crypto API for client environments)
  const grossTotal = Number(invoiceInput.totalAmount || invoiceInput.netTotal || 0);
  const cryptoResult = await generateInvoiceSecurityData(
    dateStr,
    systemEntryDate,
    invoiceNo,
    grossTotal,
    previousHash
  );

  // 4. Construct complete compliant invoice payload
  const invoiceData = {
    ...invoiceInput,
    invoiceNo,
    invoiceNumber: invoiceNo,
    numeroSerie: invoiceNo.split("/")[0],
    date: dateStr,
    systemEntryDate,
    hashAnterior: previousHash,
    hash: cryptoResult.hash,
    hashControl: cryptoResult.hashControl,
    assinaturaDigital: cryptoResult.assinaturaDigital,
    companyName: companyInfo?.name || invoiceInput.companyName || "",
    companyNif: companyInfo?.nif || invoiceInput.companyNif || "",
    companyAddress: companyInfo?.address || invoiceInput.companyAddress || "",
    companyPhone: companyInfo?.phone || invoiceInput.companyPhone || "",
    companyEmail: companyInfo?.email || invoiceInput.companyEmail || "",
    createdAt: invoiceInput.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    synced: isOnline
  };

  // 5. Compliance validation
  const validation = validateInvoiceCompliance(invoiceData);
  if (!validation.valid) {
    return {
      success: false,
      errors: validation.errors,
      offline: !isOnline
    };
  }

  // 6. Persistence & Webhook Transmission
  if (isOnline) {
    try {
      let docRef: { id: string };
      if (firestoreAddDocFn) {
        docRef = await firestoreAddDocFn("invoices", invoiceData);
      } else {
        // Direct Firebase persistence
        docRef = await addDoc(collection(firestoreDb, "invoices"), {
          ...invoiceData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      invoiceData.id = docRef.id;

      // Update Local Dexie database cache
      await dexieDb.invoices.put({ ...invoiceData, id: docRef.id });

      // Simulate AGT Webhook transmission
      let receiptId = undefined;
      try {
        const webhookResponse = await fetch("/api/agt/webhook/transmit", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer agt_webhook_secure_token_2026"
          },
          body: JSON.stringify({
            event: "invoice.certified",
            invoice: {
              invoiceNo: invoiceData.invoiceNo,
              totalAmount: invoiceData.totalAmount,
              taxAmount: invoiceData.taxAmount || 0,
              exemptionCode: invoiceData.exemptionCode || "",
              exemptionReason: invoiceData.exemptionReason || "",
              hash: invoiceData.hash,
              hashControl: invoiceData.hashControl,
              date: invoiceData.date,
              clientName: invoiceData.clientName,
              companyNif: invoiceData.companyNif,
              items: invoiceData.items
            }
          })
        });
        
        if (webhookResponse.ok) {
          const resBody = await webhookResponse.json();
          receiptId = resBody.receiptId;
          
          // Store receiptId on local record
          invoiceData.receiptId = receiptId;
          await dexieDb.invoices.put(invoiceData);
        }
      } catch (webhookErr) {
        console.warn("Simulated webhook transmission failed in background", webhookErr);
      }

      return {
        success: true,
        invoice: invoiceData,
        offline: false,
        receiptId
      };
    } catch (err: any) {
      console.warn("Failed saving online, falling back to offline mode:", err);
      // Fallback to offline mode on connection error
    }
  }

  // 7. Offline persistence mode
  const offlineId = "off_" + Math.random().toString(36).substr(2, 9);
  invoiceData.id = offlineId;
  invoiceData.synced = false;

  // Save to Dexie cache
  await dexieDb.invoices.put(invoiceData);

  // Add CREATE action to offline Sync Queue
  await addToQueue("invoices", offlineId, "CREATE", invoiceData);

  return {
    success: true,
    invoice: invoiceData,
    offline: true
  };
}

export const invoiceClient = {
  emitInvoiceClient
};
