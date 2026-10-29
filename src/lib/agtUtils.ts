import { doc, runTransaction, Firestore, Transaction } from "firebase/firestore";
import { EFFECTIVE_SOFTWARE_CERT_NO } from "./agtConfig";

export async function generateInvoiceSecurityData(
  dateStr: string,
  systemEntryDate: string,
  invoiceNo: string,
  grossTotal: number,
  previousHash: string = ''
) {
  // Hash formula: concat params with delimiters (Decreto Presidencial 312/18)
  const rawString = `${dateStr};${systemEntryDate};${invoiceNo};${grossTotal.toFixed(2)};${previousHash}`;
  
  // Use Web Crypto API for SHA-1
  const encoder = new TextEncoder();
  const data = encoder.encode(rawString);
  const hashBuffer = await crypto.subtle.digest('SHA-1', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  
  // Base64 encode the string (AGT requirement representation)
  const base64Hash = btoa(String.fromCharCode.apply(null, hashArray));
  
  // HashControl oficial AGT: Caracteres nas posições 1, 11, 21 e 31 (1-indexed, i.e. 0, 10, 20, 30 em JS)
  const hashControl = [0, 10, 20, 30]
    .map((pos) => (pos < base64Hash.length ? base64Hash[pos] : "0"))
    .join("");

  return { 
    hash: base64Hash, 
    hashControl, 
    assinaturaDigital: base64Hash,
    softwareCertificateNo: EFFECTIVE_SOFTWARE_CERT_NO || "294/AGT/2026"
  };
}

export function getCompanyPrefix(companyName: string): string {
  if (!companyName) return '';
  const cleaned = companyName.toUpperCase().replace(/[^A-Z0-9 ]/g, '');
  const words = cleaned.split(' ').filter(w => w.length > 0 && !['DE','A','E','O','DA','DO','LIMITADA','LDA','SA'].includes(w));
  if (words.length === 1) {
    return words[0].substring(0, 3);
  } else if (words.length > 1) {
    return words.map(w => w[0]).join('').substring(0, 4);
  }
  return '';
}

export function getInvoiceNextSequence(invoices: any[], invoiceType: string, year: number, companyName?: string): { sequence: number; invoiceNo: string } {
  const prefixMap: Record<string, string> = {
    'Fatura final': 'FT',
    'Fatura Recibo': 'FR',
    'Pro forma': 'FP',
    'Recibo': 'RC',
    'Nota de Crédito': 'NC',
    'Nota de Débito': 'ND',
    'Nota de Cancelamento': 'CI',
    'Cancelamento Interno': 'CI'
  };
  
  const prefix = prefixMap[invoiceType] || 'FT';
  const compPrefix = companyName ? getCompanyPrefix(companyName) : '';
  const prefixFull = compPrefix ? `${prefix} ${compPrefix} ${year}/` : `${prefix} ${year}/`;

  // Filter invoices only matching the prefix
  const matchingInvoices = invoices.filter(inv => {
    const no = inv.invoiceNumber || inv.invoiceNo || '';
    return no.startsWith(prefixFull);
  });

  // Extract sequence number
  const sequences = matchingInvoices.map(inv => {
    const no = inv.invoiceNumber || inv.invoiceNo || '';
    const parts = no.split('/');
    if (parts.length > 1) {
      return parseInt(parts[1], 10) || 0;
    }
    return 0;
  });

  const nextSequence = sequences.length > 0 ? Math.max(...sequences) + 1 : 1;
  const invoiceNo = `${prefixFull}${nextSequence.toString().padStart(4, '0')}`;

  return { sequence: nextSequence, invoiceNo };
}

/**
 * Executa a leitura e reserva do próximo número sequencial de faturação e obtém o previousHash
 * DENTRO de uma transação Firestore externa existente.
 * 
 * ATENÇÃO MANDATÓRIA DE DESIGN FISCAL:
 * Esta função NÃO realiza a escrita final no counterDocRef para permitir que o chamador agregue
 * o novo `lastHash` da fatura assinada juntamente com o `currentSequence`.
 * QUALQUER CALLER QUE UTILIZE ESTA FUNÇÃO É ESTRITAMENTE OBRIGADO A PERSISTIR o `counterDocRef`
 * via `transaction.set(counterDocRef, { ..., currentSequence: sequence, lastHash: ..., updatedAt })`
 * dentro da mesma transação, garantindo ausência de gaps e integridade total de hash.
 */
export async function reserveNextInvoiceNumberInTransaction(
  transaction: Transaction,
  db: Firestore,
  {
    companyId = "amatec",
    companyName = "AmaTec",
    invoiceType,
    year = new Date().getFullYear(),
  }: {
    companyId?: string;
    companyName?: string;
    invoiceType: string;
    year?: number;
  }
): Promise<{ sequence: number; invoiceNumber: string; prefix: string; seriesId: string; counterDocRef: any; previousHash: string }> {
  const prefixMap: Record<string, string> = {
    'Fatura final': 'FT',
    'Fatura Recibo': 'FR',
    'Pro forma': 'FP',
    'Recibo': 'RC',
    'Nota de Crédito': 'NC',
    'Nota de Débito': 'ND',
    'Nota de Cancelamento': 'CI',
    'Cancelamento Interno': 'CI',
  };

  const prefix = prefixMap[invoiceType] || 'FT';
  const compPrefix = companyName ? getCompanyPrefix(companyName) : '';
  const seriesId = compPrefix ? `${prefix}_${compPrefix}_${year}` : `${prefix}_${year}`;
  const counterDocRef = doc(db, "series_counters", `${companyId}_${seriesId}`);

  const counterSnap = await transaction.get(counterDocRef);
  const currentSeq = counterSnap.exists() ? (counterSnap.data().currentSequence || 0) : 0;
  const previousHash = counterSnap.exists() ? (counterSnap.data().lastHash || "") : "";
  const nextSeq = currentSeq + 1;

  const prefixFull = compPrefix ? `${prefix} ${compPrefix} ${year}/` : `${prefix} ${year}/`;
  const formattedNo = `${prefixFull}${nextSeq.toString().padStart(4, "0")}`;

  return { sequence: nextSeq, invoiceNumber: formattedNo, prefix, seriesId, counterDocRef, previousHash };
}

/**
 * Wrapper autónomo para reserva atómica do próximo número sequencial de faturação utilizando runTransaction.
 * Persiste explicitamente o incremento no Firestore antes de retornar, prevenindo repetição de sequências.
 */
export async function reserveNextInvoiceNumberAtomic(
  db: Firestore,
  params: {
    companyId?: string;
    companyName?: string;
    invoiceType: string;
    year?: number;
  }
): Promise<{ sequence: number; invoiceNumber: string; prefix: string; seriesId: string }> {
  return await runTransaction(db, async (transaction) => {
    const res = await reserveNextInvoiceNumberInTransaction(transaction, db, params);
    
    // Persistir atomicamente a sequência consumida para este contador
    transaction.set(
      res.counterDocRef,
      {
        companyId: params.companyId || "amatec",
        seriesId: res.seriesId,
        prefix: res.prefix,
        year: params.year || new Date().getFullYear(),
        currentSequence: res.sequence,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    return {
      sequence: res.sequence,
      invoiceNumber: res.invoiceNumber,
      prefix: res.prefix,
      seriesId: res.seriesId,
    };
  });
}
