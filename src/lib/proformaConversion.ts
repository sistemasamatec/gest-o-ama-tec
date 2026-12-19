import {
  collection,
  doc,
  getDocs,
  query,
  where,
  runTransaction,
  writeBatch,
} from "firebase/firestore";
import { Invoice } from "../types";
import { isValidTransaction } from "./financialAccounts";
import {
  generateInvoiceSecurityData,
  reserveNextInvoiceNumberInTransaction,
} from "./agtUtils";

export interface ConvertProformaParams {
  db: any;
  proformaId: string;
  invoices: Invoice[];
  user: any;
  companyInfo?: any;
  currentBranchId?: string;
  customReason?: string;
}

export interface ConvertProformaResult {
  invoiceId: string;
  invoiceNumber: string;
  cancellationNoteId: string;
  cancellationNumber: string;
  finalInvoice: Invoice;
  cancellationNote: any;
  remainingBalance: number;
}

/**
 * Remove recursivamente ou limpa valores undefined para que o Firestore não rejeite o payload.
 */
function cleanFirestoreData<T extends Record<string, any>>(obj: T): T {
  const clean: any = {};
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (val !== undefined) {
      if (val !== null && typeof val === "object" && !Array.isArray(val) && !(val instanceof Date)) {
        clean[key] = cleanFirestoreData(val);
      } else {
        clean[key] = val;
      }
    }
  }
  return clean;
}

/**
 * Formata moeda para a observação fiscal.
 */
function formatKz(val: number): string {
  return new Intl.NumberFormat("pt-AO", {
    style: "currency",
    currency: "AOA",
    minimumFractionDigits: 2,
  }).format(val || 0);
}

/**
 * Converte atómica e compliantemente uma Pro Forma paga em Fatura Final,
 * em estrita conformidade com a Norma Interna do AmaTec ERP e regras da AGT.
 * 
 * AUDITORIA E GARANTIAS FISCAIS / TRANSACIONAIS:
 * 1. O cancelamento interno usa a série 'Cancelamento Interno' (prefixo CI), sem poluir as Notas de Crédito fiscais (NC).
 * 2. Toda a persistência (contadores CI/FT, documento CI, documento FT, tranca da Pro Forma e transações de tesouraria)
 *    é executada atomicamente dentro de uma única `runTransaction`.
 * 3. O estado da Pro Forma é verificado dentro da transação para garantir idempotência contra conversões concorrentes.
 */
export async function convertProformaToFinalInvoice({
  db,
  proformaId,
  invoices: _invoices,
  user,
  companyInfo,
  currentBranchId,
  customReason,
}: ConvertProformaParams): Promise<ConvertProformaResult> {
  if (!proformaId) {
    throw new Error("ID da Pro Forma não fornecido.");
  }

  /**
   * NOTA DE AUDITORIA FISCAL & ARQUITETURA FIRESTORE (SDK CLIENT LIMITATION):
   * O Firestore Web Client SDK (v9+) não suporta `transaction.get(query)`.
   * Por esta razão, a leitura da coleção `transactions` é executada previamente via `getDocs(txQuery)`.
   * 
   * RISCO RESIDUAL IDENTIFICADO:
   * Se um pagamento for registado exatamente na fração de segundo entre o `getDocs` e a resolução do `runTransaction`,
   * essa transação financeira específica não será reassociada no passo de atualização e ficará com `invoiceId` apontando
   * para a Pró-Forma convertida.
   * 
   * MEDIDAS DE MITIGAÇÃO IMPLEMENTADAS:
   * 1. A Pro Forma é trancada atomicamente dentro da transação para `status: 'convertida'`, bloqueando novos pagamentos de UI.
   * 2. Foi disponibilizada e agendada a função `reconcileConvertedProformaTransactions(db)` tanto no arranque da aplicação
   *    (boot effect) quanto por gatilho manual no painel financeiro para reconciliação periódica e auto-recuperação.
   */
  const proformaRef = doc(db, "invoices", proformaId);
  const txQuery = query(
    collection(db, "transactions"),
    where("invoiceId", "==", proformaId),
    where("type", "==", "income")
  );
  const txSnapshot = await getDocs(txQuery);

  let paidAmount = 0;
  const transactionRefs: string[] = [];
  const transactionDocs: { ref: any; data: any }[] = [];

  txSnapshot.forEach((d) => {
    const data = d.data();
    if (!isValidTransaction({ id: d.id, ...(data as any) })) return;
    paidAmount += Number(data.amount || 0);
    transactionRefs.push(data.reference || d.id.slice(-6).toUpperCase());
    transactionDocs.push({ ref: d.ref, data });
  });

  const year = new Date().getFullYear();
  const currentDate = new Date().toISOString().split("T")[0];
  const systemEntryDate = new Date().toISOString().replace("T", " ").split(".")[0];
  const companyName = companyInfo?.name || "Ama Tec";
  const companyId = companyInfo?.companyId || user?.companyId || "amatec";
  const userName = user?.displayName || user?.name || user?.email || "Administrador";
  const userUid = user?.uid || "";

  const cancellationDocRef = doc(collection(db, "invoices"));
  const finalInvoiceDocRef = doc(collection(db, "invoices"));

  const result = await runTransaction(db, async (t) => {
    // 1. LEITURA 1: Carregar Pro Forma e validar idempotência
    const proformaSnap = await t.get(proformaRef);
    if (!proformaSnap.exists()) {
      throw new Error("Documento Pro Forma não encontrado.");
    }

    const proforma = { id: proformaSnap.id, ...proformaSnap.data() } as Invoice;

    if (proforma.status === "convertida" || (proforma as any).convertedInvoiceId) {
      throw new Error(
        `Esta Pro Forma já foi convertida anteriormente na fatura ${(proforma as any).convertedInvoiceId || ""}.`
      );
    }

    const isPaid =
      proforma.status === "pago" ||
      proforma.status === "paid" ||
      (proforma as any).paymentStatus === "pago";

    if (!isPaid) {
      throw new Error(
        "Apenas Pro Formas com pagamento registado (estado 'pago') podem ser convertidas em Fatura Final."
      );
    }

    const proformaTotal = Number(proforma.totalAmount || proforma.netTotal || 0);
    const effectivePaid = paidAmount > 0 ? paidAmount : proformaTotal;
    const remainingBalance = Math.max(proformaTotal - effectivePaid, 0);

    // 2. LEITURA 2: Reservar sequência e hash para Cancelamento Interno (CI)
    const resCI = await reserveNextInvoiceNumberInTransaction(t, db, {
      companyId,
      companyName,
      invoiceType: "Cancelamento Interno",
      year,
    });

    // 3. LEITURA 3: Reservar sequência e hash para Fatura Final (FT)
    const resFT = await reserveNextInvoiceNumberInTransaction(t, db, {
      companyId,
      companyName,
      invoiceType: "Fatura final",
      year,
    });

    // 4. COMPUTAR ASSINATURAS AGT
    const cancellationSecurity = await generateInvoiceSecurityData(
      currentDate,
      systemEntryDate,
      resCI.invoiceNumber,
      proformaTotal,
      resCI.previousHash
    );

    const finalSecurity = await generateInvoiceSecurityData(
      currentDate,
      systemEntryDate,
      resFT.invoiceNumber,
      proformaTotal,
      resFT.previousHash
    );

    // 5. Montar Observação Fiscal Obrigatória
    const paymentRefText =
      transactionRefs.length > 0 ? `comprovativo [${transactionRefs.join(", ")}]` : `recibo original`;
    let observation =
      `Fatura emitida em substituição da Pro Forma nº ${proforma.invoiceNumber || proforma.invoiceNo || proforma.id}, ` +
      `cancelada através de Cancelamento Interno nº ${resCI.invoiceNumber} em ${currentDate}. ` +
      `Pagamento original de ${formatKz(effectivePaid)} referente a ${currentDate} / ${paymentRefText} ` +
      `reassociado a este documento — sem entrada de novo valor em caixa/tesouraria. ` +
      `Responsável pela conversão: ${userName}`;

    if (customReason && customReason.trim()) {
      observation += ` | Motivo: ${customReason.trim()}`;
    }
    if (remainingBalance > 0) {
      observation += ` | Saldo pendente após conversão: ${formatKz(remainingBalance)}.`;
    }

    // 6. Dados da Nota de Cancelamento Interno (CI)
    const cancellationNoteData = cleanFirestoreData({
      id: cancellationDocRef.id,
      invoiceType: "Cancelamento Interno",
      invoiceNumber: resCI.invoiceNumber,
      invoiceNo: resCI.invoiceNumber,
      sequenceNumber: resCI.sequence,
      series: `${resCI.prefix} ${year}`,
      seriesId: resCI.seriesId,
      numeroSerie: resCI.invoiceNumber.split("/")[0],
      date: currentDate,
      dueDate: currentDate,
      systemEntryDate,
      status: "anulado",
      clientId: proforma.clientId,
      clientName: proforma.clientName,
      clientNif: proforma.clientNif || "999999999",
      clientAddress: proforma.clientAddress || "",
      subtotal: proforma.subtotal || proformaTotal,
      taxAmount: proforma.taxAmount || 0,
      totalAmount: proformaTotal,
      netTotal: proformaTotal,
      items: proforma.items || [],
      refInvoiceId: proforma.id,
      refInvoiceNumber: proforma.invoiceNumber || proforma.invoiceNo || proforma.id,
      proformaId: proforma.id,
      proformaNumber: proforma.invoiceNumber || proforma.invoiceNo || proforma.id,
      reason: "Conversão em Fatura Final (Norma Interna)",
      cancellationReason: "Conversão em Fatura Final",
      companyId,
      branchId: currentBranchId || (proforma as any).branchId || "default",
      hash: cancellationSecurity.hash,
      hashControl: cancellationSecurity.hashControl,
      hashAnterior: resCI.previousHash,
      assinaturaDigital: cancellationSecurity.assinaturaDigital,
      createdBy: userName,
      createdByUid: userUid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // 7. Dados da Fatura Final (FT)
    const { id: _oldProformaId, ...proformaBaseData } = proforma as any;
    const finalInvoiceData: any = cleanFirestoreData({
      ...proformaBaseData,
      id: finalInvoiceDocRef.id,
      invoiceType: "Fatura final",
      invoiceNumber: resFT.invoiceNumber,
      invoiceNo: resFT.invoiceNumber,
      sequenceNumber: resFT.sequence,
      series: `${resFT.prefix} ${year}`,
      seriesId: resFT.seriesId,
      numeroSerie: resFT.invoiceNumber.split("/")[0],
      date: currentDate,
      dueDate: proforma.dueDate || currentDate,
      systemEntryDate,
      status: remainingBalance > 0 ? "parcialmente_paga" : "pago",
      paymentStatus: remainingBalance > 0 ? "parcialmente_paga" : "pago",
      paidAmount: effectivePaid,
      remainingBalance,
      totalAmount: proformaTotal,
      netTotal: proformaTotal,
      observation,
      notes: observation,
      proformaOriginId: proforma.id,
      cancellationNoteId: cancellationDocRef.id,
      cancellationNumber: resCI.invoiceNumber,
      convertedFromProformaNumber: proforma.invoiceNumber || proforma.invoiceNo,
      companyId,
      branchId: currentBranchId || (proforma as any).branchId || "default",
      hash: finalSecurity.hash,
      hashControl: finalSecurity.hashControl,
      hashAnterior: resFT.previousHash,
      assinaturaDigital: finalSecurity.assinaturaDigital,
      agtSubmissionStatus: "pendente",
      createdBy: userName,
      createdByUid: userUid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // 8. ESCRITA 1: Atualizar contador da série CI
    t.set(
      resCI.counterDocRef,
      {
        companyId,
        seriesId: resCI.seriesId,
        prefix: resCI.prefix,
        year,
        currentSequence: resCI.sequence,
        lastHash: cancellationSecurity.hash,
        lastInvoiceNumber: resCI.invoiceNumber,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    // 9. ESCRITA 2: Atualizar contador da série FT
    t.set(
      resFT.counterDocRef,
      {
        companyId,
        seriesId: resFT.seriesId,
        prefix: resFT.prefix,
        year,
        currentSequence: resFT.sequence,
        lastHash: finalSecurity.hash,
        lastInvoiceNumber: resFT.invoiceNumber,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    // 10. ESCRITA 3: Gravar Cancelamento Interno
    t.set(cancellationDocRef, cancellationNoteData);

    // 11. ESCRITA 4: Gravar Fatura Final
    t.set(finalInvoiceDocRef, finalInvoiceData);

    // 12. ESCRITA 5: Trancar a Pro Forma de Origem
    t.update(proformaRef, {
      status: "convertida",
      convertedInvoiceId: finalInvoiceDocRef.id,
      convertedInvoiceNumber: resFT.invoiceNumber,
      convertedAt: new Date().toISOString(),
      convertedBy: userName,
      convertedByUid: userUid,
      cancellationNoteId: cancellationDocRef.id,
      cancellationNumber: resCI.invoiceNumber,
      updatedAt: new Date().toISOString(),
    });

    // 13. ESCRITA 6: Reassociar transações de tesouraria
    for (const tDoc of transactionDocs) {
      t.update(tDoc.ref, {
        invoiceId: finalInvoiceDocRef.id,
        refInvoiceId: finalInvoiceDocRef.id,
        convertedFromProformaId: proforma.id,
        convertedAt: new Date().toISOString(),
        convertedBy: userName,
        updatedAt: new Date().toISOString(),
      });
    }

    return {
      invoiceId: finalInvoiceDocRef.id,
      invoiceNumber: resFT.invoiceNumber,
      cancellationNoteId: cancellationDocRef.id,
      cancellationNumber: resCI.invoiceNumber,
      finalInvoice: finalInvoiceData,
      cancellationNote: cancellationNoteData,
      remainingBalance,
    };
  });

  return result;
}

/**
 * Rotina de Reconciliação Periódica / Auto-Heal de Transações Órfãs de Pró-Formas Convertidas.
 * Varre transações que ainda apontem para Pró-Formas com status 'convertida' e migra o `invoiceId`
 * para a Fatura Final correspondente.
 */
export async function reconcileConvertedProformaTransactions(db: any): Promise<number> {
  try {
    const convertedProformasSnap = await getDocs(
      query(collection(db, "invoices"), where("status", "==", "convertida"))
    );
    
    if (convertedProformasSnap.empty) return 0;

    let fixedCount = 0;
    const batch = writeBatch(db);

    for (const pDoc of convertedProformasSnap.docs) {
      const pData = pDoc.data();
      const targetFinalInvoiceId = pData.convertedInvoiceId;
      if (!targetFinalInvoiceId) continue;

      const orphanTxSnap = await getDocs(
        query(collection(db, "transactions"), where("invoiceId", "==", pDoc.id))
      );

      orphanTxSnap.forEach((txDoc) => {
        batch.update(txDoc.ref, {
          invoiceId: targetFinalInvoiceId,
          refInvoiceId: targetFinalInvoiceId,
          convertedFromProformaId: pDoc.id,
          reconciledAt: new Date().toISOString(),
        });
        fixedCount++;
      });
    }

    if (fixedCount > 0) {
      await batch.commit();
    }
    return fixedCount;
  } catch (error) {
    console.error("Erro na reconciliação de transações órfãs de pró-formas:", error);
    return 0;
  }
}
