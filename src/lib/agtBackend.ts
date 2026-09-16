import crypto from "crypto";
import { doc, getDoc, collection, addDoc, getDocs, query, where, orderBy, limit, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase.js";

// Hardcoded default secret token for local webhook security validation
export const AGT_WEBHOOK_SECRET = process.env.AGT_WEBHOOK_SECRET || "agt_webhook_secure_token_2026";

// Standard AGT VAT Exemption Codes in Angola
export const VALID_EXEMPTION_CODES = ["M00", "M10", "M11", "M12", "M13", "M14", "M15", "M16"];

// Dynamic generation of an RSA Keypair for authentic mock digital signatures
let rsaKeys: { privateKey: string; publicKey: string };
try {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  rsaKeys = { privateKey, publicKey };
} catch (err) {
  console.error("Failed to generate RSA keys, falling back to static strings", err);
  rsaKeys = {
    privateKey: "MOCK_PRIVATE_KEY",
    publicKey: "MOCK_PUBLIC_KEY",
  };
}

/**
 * Formula de assinatura digital (Decreto Presidencial 312/18 e atualizações):
 * Assinatura = RSA_SHA1(Date + ";" + SystemEntryDate + ";" + InvoiceNo + ";" + GrossTotal + ";" + PreviousHash)
 * Onde GrossTotal é formatado com duas casas decimais e separador de ponto.
 */
export function calculateAgtSignature(
  dateStr: string,           // YYYY-MM-DD
  systemEntryDate: string,   // YYYY-MM-DDTHH:MM:SS
  invoiceNo: string,         // e.g. "FR AMAT 2026/0004"
  grossTotal: number,        // e.g. 150000.00
  previousHash: string = "", // Assinatura da fatura anterior na mesma série
  privateKeyPem: string = rsaKeys.privateKey
): { hash: string; hashControl: string } {
  // Validate format of dates and invoice numbers
  if (!dateStr || !systemEntryDate || !invoiceNo) {
    throw new Error("Missing parameters for AGT signature calculation");
  }

  const grossTotalStr = grossTotal.toFixed(2);
  const rawString = `${dateStr};${systemEntryDate};${invoiceNo};${grossTotalStr};${previousHash}`;

  let base64Hash = "";
  if (privateKeyPem.startsWith("-----BEGIN")) {
    try {
      const sign = crypto.createSign("RSA-SHA1");
      sign.update(rawString);
      base64Hash = sign.sign(privateKeyPem, "base64");
    } catch (err: any) {
      console.warn("Crypto signing failed, falling back to HMAC-SHA1:", err.message);
      base64Hash = crypto.createHmac("sha1", "fallback-secret").update(rawString).digest("base64");
    }
  } else {
    // Fallback HMAC in case of missing proper pem
    base64Hash = crypto.createHmac("sha1", privateKeyPem).update(rawString).digest("base64");
  }

  // HashControl: Characters at position 1, 11, 21, 31 (1-indexed, i.e. 0, 10, 20, 30 in JavaScript)
  const hashControl = [0, 10, 20, 30]
    .map((pos) => (pos < base64Hash.length ? base64Hash[pos] : "0"))
    .join("");

  return {
    hash: base64Hash,
    hashControl,
  };
}

/**
 * Enforces Angolan 0% VAT compliance rules.
 * If any line has 0% tax or the total tax is zero, a valid exemption code (e.g. M12) and reason must be present.
 */
export function validateVatExemption(invoiceData: any): void {
  const hasZeroTaxLine = invoiceData.items?.some((item: any) => Number(item.taxRate) === 0);
  const isZeroTaxTotal = Number(invoiceData.taxAmount) === 0;

  if (hasZeroTaxLine || isZeroTaxTotal) {
    const code = invoiceData.exemptionCode || "";
    const reason = invoiceData.exemptionReason || "";

    if (!code) {
      throw new Error("AGT Compliance Error: Exemption Code (exemptionCode) is required for 0% VAT invoices.");
    }
    if (!VALID_EXEMPTION_CODES.includes(code)) {
      throw new Error(`AGT Compliance Error: Exemption Code '${code}' is invalid. Allowed codes: ${VALID_EXEMPTION_CODES.join(", ")}`);
    }
    if (!reason || reason.trim().length < 5) {
      throw new Error("AGT Compliance Error: A valid legal Exemption Reason (exemptionReason) is required for 0% VAT invoices.");
    }
  }
}

/**
 * Gets the previous certified invoice in the database to chain the signature hashes.
 */
export async function getPreviousInvoiceHash(companyId: string, invoiceType: string): Promise<string> {
  try {
    const invoicesRef = collection(db, "invoices");
    const q = query(
      invoicesRef,
      where("companyId", "==", companyId),
      where("invoiceType", "==", invoiceType),
      orderBy("createdAt", "desc"),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const prevInvoice = snap.docs[0].data();
      return prevInvoice.hash || "";
    }
  } catch (err) {
    console.warn("Failed to retrieve previous invoice for hash chaining, assuming empty:", err);
  }
  return "";
}

/**
 * Server-side implementation to emit and certify an invoice according to AGT specifications.
 */
export async function emitCertifiedInvoice(invoiceData: any): Promise<any> {
  // 1. Enforce 0% VAT compliance check (Exclusion/Exemption regime)
  validateVatExemption(invoiceData);

  const companyId = invoiceData.companyId || "amatec";
  const invoiceType = invoiceData.invoiceType || "Fatura Recibo";
  
  // 2. Hash Chaining: Retrieve previous invoice hash
  const prevHash = await getPreviousInvoiceHash(companyId, invoiceType);

  // 3. System entry date generation (server-side, ISO formatted with T separator)
  const systemEntryDate = new Date().toISOString().split(".")[0]; // YYYY-MM-DDTHH:MM:SS
  const dateStr = invoiceData.date || new Date().toISOString().split("T")[0];

  // 4. Generate next sequential number if not set
  let invoiceNo = invoiceData.invoiceNo || invoiceData.invoiceNumber;
  if (!invoiceNo) {
    // Simulated next sequence number (this should be run inside a transaction in production)
    const randomSeq = Math.floor(Math.random() * 9000) + 1000;
    const year = new Date().getFullYear();
    const prefix = invoiceType === "Fatura Recibo" ? "FR" : "FT";
    invoiceNo = `${prefix} AMAT2026/${randomSeq}`;
  }

  // 5. Calculate digital signature
  const grossTotal = Number(invoiceData.totalAmount || invoiceData.netTotal || 0);
  const { hash, hashControl } = calculateAgtSignature(
    dateStr,
    systemEntryDate,
    invoiceNo,
    grossTotal,
    prevHash
  );

  const certifiedData = {
    ...invoiceData,
    invoiceNumber: invoiceNo,
    invoiceNo,
    hash,
    hashControl,
    previousHash: prevHash,
    systemEntryDate,
    certifiedBy: "AmaTec Server Motor",
    softwareCertificateNo: "294/AGT/2026", // Mock software certification number
    status: invoiceData.status || "pago",
    createdAt: new Date().toISOString()
  };

  // 6. Save certified invoice to Firestore
  const docRef = await addDoc(collection(db, "invoices"), certifiedData);

  return {
    success: true,
    invoiceId: docRef.id,
    invoiceNo,
    hash,
    hashControl,
    systemEntryDate,
    softwareCertificateNo: "294/AGT/2026"
  };
}

/**
 * Triggers the automatic transmission of invoice data (webhook) to AGT mock gateway.
 */
export async function transmitInvoiceToAgt(invoice: any): Promise<any> {
  const payload = {
    event: "invoice.certified",
    timestamp: new Date().toISOString(),
    invoiceId: invoice.id || "unknown",
    invoiceNo: invoice.invoiceNo || invoice.invoiceNumber,
    grossTotal: invoice.totalAmount || invoice.netTotal || 0,
    hash: invoice.hash,
    hashControl: invoice.hashControl,
    exemptionCode: invoice.exemptionCode,
    exemptionReason: invoice.exemptionReason,
    nifContribuinte: invoice.clientNif || "999999999",
    nifEmitente: "541728193", // AmaTec NIF
    softwareCertificateNo: invoice.softwareCertificateNo || "294/AGT/2026"
  };

  // Log webhook attempt to Firestore
  const logRef = await addDoc(collection(db, "agt_webhook_transmissions"), {
    invoiceNo: payload.invoiceNo,
    payload,
    status: "transmitted",
    timestamp: new Date().toISOString()
  });

  return {
    success: true,
    transmissionId: logRef.id,
    status: "RECEIVED_OK",
    agtReceiptId: `REC-AGT-2026-${Math.floor(Math.random() * 1000000)}`
  };
}

/**
 * Simple validator to parse and check a simulated SAF-T file for general compliance
 */
export function validateSaftXml(xmlContent: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!xmlContent.includes("<AuditFile")) {
    errors.push("Missing root element <AuditFile>");
  }
  if (!xmlContent.includes("<Header>")) {
    errors.push("Missing section <Header>");
  }
  if (!xmlContent.includes("<MasterFiles>")) {
    errors.push("Missing section <MasterFiles>");
  }
  if (!xmlContent.includes("<SourceDocuments>")) {
    errors.push("Missing section <SourceDocuments>");
  }
  if (!xmlContent.includes("<SoftwareCertificateNumber>")) {
    errors.push("Missing <SoftwareCertificateNumber>");
  }
  
  // Verify 0% exemption in XML
  const zeroTaxInvoicesCount = (xmlContent.match(/<TaxPercentage>0.00<\/TaxPercentage>/g) || []).length;
  const exemptionReasonsCount = (xmlContent.match(/<TaxExemptionReason>/g) || []).length;
  
  if (zeroTaxInvoicesCount > 0 && exemptionReasonsCount < zeroTaxInvoicesCount) {
    errors.push(`CIVA Compliance Failure: Found ${zeroTaxInvoicesCount} tax percentage references of 0.00, but only ${exemptionReasonsCount} <TaxExemptionReason> tags exist.`);
  }

  return {
    valid: errors.length === 0,
    errors
  };
}
