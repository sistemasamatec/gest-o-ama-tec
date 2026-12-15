import { 
  collection, 
  addDoc, 
  getDocs, 
  getDoc,
  query, 
  where, 
  serverTimestamp, 
  doc, 
  setDoc,
  updateDoc,
  writeBatch,
  increment,
  runTransaction,
  Timestamp
} from "firebase/firestore";
import { FinancialAccount, Transaction, AccountTransfer, CashReconciliationSession } from "../types";

/**
 * Pesquisa global nos campos operacionais mais relevantes de um movimento.
 * Ignora maiúsculas, acentos e separadores numéricos comuns.
 */
export function matchesTransactionSearch(
  transaction: Partial<Transaction>,
  searchTerm: string,
): boolean {
  const normalize = (value: unknown) =>
    String(value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  const query = normalize(searchTerm);
  if (!query) return true;

  const data = transaction as unknown as Partial<Transaction> & Record<string, unknown>;
  const values: unknown[] = [
    data.id,
    data.date,
    data.description,
    data.category,
    data.subcategory,
    data.reference,
    data.documentNumber,
    data.clientName,
    data.supplierName,
    data.serviceOrderId,
    data.accountId,
    data.paymentMethod,
    data.costCenter,
    data.createdBy,
    data.createdByName,
    data.responsibleUserName,
    data.userName,
    data.sourceType,
    data.sourceId,
    data.invoiceId,
    data.supplierInvoiceId,
    data.branchId,
    data.responsibleName,
    data.technicianName,
    data.type,
    data.amount,
    Math.abs(Number(data.amount) || 0).toLocaleString("pt-AO", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
  ];

  const compactQuery = query.replace(/[^a-z0-9]/g, "");
  return values.some((value) => {
    const normalizedValue = normalize(value);
    if (normalizedValue.includes(query)) return true;
    return compactQuery.length > 0 &&
      normalizedValue.replace(/[^a-z0-9]/g, "").includes(compactQuery);
  });
}


export const DEFAULT_ACCOUNTS: FinancialAccount[] = [
  {
    id: "conta_empresarial",
    name: "Conta Empresarial",
    type: "empresarial",
    currency: "AOA",
    status: "active",
    openingBalance: 0,
    currentBalance: 0,
    isInternal: false,
    isDefaultExpressAccount: true,
    isDefaultBankTransferAccount: true,
  },
  {
    id: "conta_gestao_operacional",
    name: "Conta de Gestão Operacional",
    type: "gestao_operacional",
    currency: "AOA",
    status: "active",
    openingBalance: 0,
    currentBalance: 0,
    isInternal: true,
    isDefaultCashAccount: true,
  },
];

/**
 * Determines which account should receive/spend money based on payment method.
 * - Cash -> Conta de Gestão Operacional
 * - Express -> Conta Empresarial
 * - Transfer / Multicaixa / TPA -> Conta Empresarial
 */
export function getAccountIdForPaymentMethod(paymentMethod?: string, customAccountId?: string): string {
  if (customAccountId && customAccountId.trim() !== "") {
    return customAccountId;
  }
  if (!paymentMethod) {
    return "conta_gestao_operacional";
  }

  const normalized = paymentMethod.toLowerCase().trim();

  if (
    normalized.includes("dinheiro") ||
    normalized.includes("espécie") ||
    normalized.includes("especie") ||
    normalized.includes("cash") ||
    normalized.includes("numerário") ||
    normalized.includes("numerario") ||
    normalized.includes("mão")
  ) {
    return "conta_gestao_operacional";
  }

  if (
    normalized.includes("express") ||
    normalized.includes("multicaixa express")
  ) {
    return "conta_empresarial";
  }

  if (
    normalized.includes("transferência") ||
    normalized.includes("transferencia") ||
    normalized.includes("banco") ||
    normalized.includes("multicaixa") ||
    normalized.includes("tpa") ||
    normalized.includes("cartão") ||
    normalized.includes("cartao")
  ) {
    return "conta_empresarial";
  }

  return "conta_gestao_operacional";
}

/**
 * Idempotent Transaction Creator:
 * Ensures 1 Sale -> 1 Invoice -> 1 Payment -> 1 Transaction.
 * Prevents creation of duplicate transactions in Firestore.
 */
export async function createIdempotentTransaction(
  db: any,
  transactionData: Partial<Transaction>
): Promise<{ created: boolean; transactionId: string }> {
  try {
    let baseDocId = transactionData.id;

    // 1. Gerar ID determinístico base
    if (!baseDocId) {
      if (transactionData.paymentId) {
        baseDocId = `tx_pay_${transactionData.paymentId}`;
      } else if (transactionData.sourceType && transactionData.sourceId && transactionData.sourceType !== "manual") {
        baseDocId = `tx_${transactionData.sourceType}_${transactionData.sourceId}`;
      } else if (transactionData.invoiceId) {
        baseDocId = `tx_inv_${transactionData.invoiceId}_${transactionData.type || "income"}`;
      } else {
        baseDocId = doc(collection(db, "transactions")).id; // Manual/avulsa
      }
    }

    // 2. Transação Atómica com encadeamento de tentativas (Linked Retries)
    const result = await runTransaction(db, async (transaction) => {
      let currentDocRef = doc(db, "transactions", baseDocId);
      let existingDoc = await transaction.get(currentDocRef);

      // Percorrer cadeia se houver repagamentos anteriores
      let safetyCounter = 0;
      while (existingDoc.exists() && existingDoc.data().nextAttemptId && safetyCounter < 10) {
        currentDocRef = doc(db, "transactions", existingDoc.data().nextAttemptId);
        existingDoc = await transaction.get(currentDocRef);
        safetyCounter++;
      }

      if (safetyCounter >= 10) {
        console.error(`[Idempotência] ALERTA CRÍTICO: Cadeia de repagamentos excedeu 10 elos para o documento base ${baseDocId}. Possível loop ou anomalia estrutural.`);
      }

      if (existingDoc.exists()) {
        const data = existingDoc.data();
        // Se a transação estiver morta (estornada), geramos um retry ID
        if ((data.status as string) === "estornado" || (data.status as string) === "anulado" || (data.status as string) === "cancelado") {
          const retryId = `${baseDocId}_r${Date.now()}_${Math.floor(Math.random() * 1000)}`;
          const newDocRef = doc(db, "transactions", retryId);
          
          // Marcamos a velha com nextAttemptId para proteger contra duplos cliques concorrentes!
          transaction.update(currentDocRef, { nextAttemptId: retryId });
          
          currentDocRef = newDocRef; // Preparamos para escrever na nova
        } else {
          // Transação ativa já existe. Rejeitar duplicado.
          return { created: false, transactionId: currentDocRef.id };
        }
      }

      const finalDocId = currentDocRef.id;
      const accountId = transactionData.accountId || getAccountIdForPaymentMethod(transactionData.paymentMethod);

      const newDocData: any = {
        ...transactionData,
        id: finalDocId,
        accountId,
        status: transactionData.status || "completed",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      Object.keys(newDocData).forEach((key) => {
        if (newDocData[key] === undefined) delete newDocData[key];
      });

      transaction.set(currentDocRef, newDocData);
      return { created: true, transactionId: finalDocId };
    });

    if (!result.created) {
      console.warn(`[Idempotência] Transação duplicada bloqueada. ID: ${result.transactionId}`);
    }

    return result;
  } catch (error) {
    console.error("Error creating idempotent transaction:", error);
    throw error;
  }
}

/**
 * Updates a financial account balance in Firestore (if explicit account document exists)
 * Supports delta additions/subtractions (or absolute setting).
 */
export async function updateFinancialAccountBalance(
  db: any,
  accountId: string,
  amountDelta: number
): Promise<void> {
  try {
    const accountRef = doc(db, "financial_accounts", accountId);
    await setDoc(
      accountRef,
      {
        id: accountId,
        currentBalance: increment(amountDelta),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (error) {
    console.warn(`[updateFinancialAccountBalance] Could not update direct account doc for ${accountId}:`, error);
  }
}

/**
 * Valida os dados mínimos de uma transferência interna antes de qualquer escrita.
 * Não aplica regras de saldo mínimo/descoberto, que dependem da política da empresa.
 */
export function getInternalTransferValidationError(payload: {
  sourceAccountId: string;
  destinationAccountId: string;
  amount: number;
  reason: string;
  idempotencyKey?: string;
}): string | null {
  if (!payload.sourceAccountId || !payload.destinationAccountId) {
    return "Selecione as contas de origem e destino.";
  }
  if (payload.sourceAccountId === payload.destinationAccountId) {
    return "A conta de origem deve ser diferente da conta de destino.";
  }
  if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
    return "O valor da transferência deve ser superior a zero.";
  }
  if (!payload.reason || !payload.reason.trim()) {
    return "Indique o motivo da transferência.";
  }
  if (!payload.idempotencyKey || !payload.idempotencyKey.trim() || payload.idempotencyKey.includes("/")) {
    return "Não foi possível identificar esta tentativa de transferência. Atualize o formulário e tente novamente.";
  }
  return null;
}

/**
 * Regista transferência, movimentos, documento de auditoria e saldos em
 * uma única operação Firestore batch (tudo-ou-nada).
 */
export async function executeInternalAccountTransfer(
  db: any,
  transferPayload: {
    idempotencyKey: string;
    sourceAccountId: string;
    sourceAccountName: string;
    destinationAccountId: string;
    destinationAccountName: string;
    amount: number;
    reason: string;
    observations?: string;
    attachment?: string;
    userId?: string;
    userName?: string;
    branchId?: string;
    isTestData?: boolean;
  }
): Promise<AccountTransfer> {
  const validationError = getInternalTransferValidationError({
    sourceAccountId: transferPayload.sourceAccountId,
    destinationAccountId: transferPayload.destinationAccountId,
    amount: transferPayload.amount,
    reason: transferPayload.reason,
    idempotencyKey: transferPayload.idempotencyKey,
  });
  if (validationError) throw new Error(validationError);

  const idempotencyKey = transferPayload.idempotencyKey.trim();
  const dateStr = new Date().toISOString().split("T")[0];
  const amt = transferPayload.amount;
  const sourceTxRef = doc(collection(db, "transactions"));
  const destTxRef = doc(collection(db, "transactions"));
  // A chave estável é também o ID do documento de auditoria. O documento
  // funciona como registo de idempotência e é lido na mesma transação.
  const transferDocRef = doc(db, "account_transfers", idempotencyKey);

  return runTransaction(db, async (firestoreTransaction) => {
    const existingTransfer = await firestoreTransaction.get(transferDocRef);
    if (existingTransfer.exists()) {
      const existing = existingTransfer.data();
      const sameRequest =
        existing.sourceAccountId === transferPayload.sourceAccountId &&
        existing.destinationAccountId === transferPayload.destinationAccountId &&
        Number(existing.amount) === amt &&
        String(existing.reason || "") === transferPayload.reason.trim() &&
        String(existing.createdBy || "") === String(transferPayload.userId || "system") &&
        String(existing.branchId || "") === String(transferPayload.branchId || "") &&
        Boolean(existing.isTestData) === Boolean(transferPayload.isTestData);
      if (!sameRequest) {
        throw new Error(
          "Esta chave de transferência já foi utilizada com outros dados. Verifique o histórico antes de tentar novamente.",
        );
      }
      return { id: existingTransfer.id, ...existing } as AccountTransfer;
    }

    const sourceTxData: any = {
      type: "transfer_out",
      direction: "out",
      amount: -amt,
      category: "Transferência Interna",
      description: `Transferência enviada para ${transferPayload.destinationAccountName} - ${transferPayload.reason.trim()}`,
      date: dateStr,
      status: "completed",
      accountId: transferPayload.sourceAccountId,
      destinationAccountId: transferPayload.destinationAccountId,
      transferId: idempotencyKey,
      idempotencyKey,
      isInternalTransfer: true,
      branchId: transferPayload.branchId || null,
      isTestData: Boolean(transferPayload.isTestData),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const destTxData: any = {
      type: "transfer_in",
      direction: "in",
      amount: amt,
      category: "Transferência Interna",
      description: `Transferência recebida de ${transferPayload.sourceAccountName} - ${transferPayload.reason.trim()}`,
      date: dateStr,
      status: "completed",
      accountId: transferPayload.destinationAccountId,
      transferId: idempotencyKey,
      idempotencyKey,
      isInternalTransfer: true,
      branchId: transferPayload.branchId || null,
      isTestData: Boolean(transferPayload.isTestData),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const transferDoc: any = {
      idempotencyKey,
      sourceAccountId: transferPayload.sourceAccountId,
      sourceAccountName: transferPayload.sourceAccountName,
      destinationAccountId: transferPayload.destinationAccountId,
      destinationAccountName: transferPayload.destinationAccountName,
      amount: amt,
      date: dateStr,
      reason: transferPayload.reason.trim(),
      observations: transferPayload.observations || "",
      attachment: transferPayload.attachment || "",
      sourceTransactionId: sourceTxRef.id,
      destinationTransactionId: destTxRef.id,
      status: "completed",
      createdBy: transferPayload.userId || "system",
      createdByName: transferPayload.userName || "Sistema",
      branchId: transferPayload.branchId || null,
      isTestData: Boolean(transferPayload.isTestData),
      createdAt: new Date().toISOString(),
    };

    firestoreTransaction.set(sourceTxRef, sourceTxData);
    firestoreTransaction.set(destTxRef, destTxData);
    firestoreTransaction.set(transferDocRef, transferDoc);
    firestoreTransaction.set(
      doc(db, "financial_accounts", transferPayload.sourceAccountId),
      {
        id: transferPayload.sourceAccountId,
        currentBalance: increment(-amt),
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
    firestoreTransaction.set(
      doc(db, "financial_accounts", transferPayload.destinationAccountId),
      {
        id: transferPayload.destinationAccountId,
        currentBalance: increment(amt),
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );

    return { id: transferDocRef.id, ...transferDoc } as AccountTransfer;
  });
}

/**
 * Registers a Cash Reconciliation session atomically and locks day's transactions for audit.
 * Directly queries Firestore by date + accountId to guarantee no transactions escape due to client pagination.
 */
export function calculateCashReconciliationSnapshot(
  expectedBalance: number,
  transactions: Array<Partial<Transaction> & { isReversal?: boolean }>
): {
  openingBalance: number;
  totalCashIncome: number;
  totalCashExpenses: number;
  totalTransfersIn: number;
  totalTransfersOut: number;
} {
  const totals = transactions.reduce((result, transaction) => {
    const status = String(transaction.status || "").toLowerCase();
    if (["pending", "rejected", "estornado", "anulado", "cancelled"].includes(status) ||
        transaction.isReversal === true) return result;

    const amount = Math.abs(Number(transaction.amount) || 0);
    if (transaction.isInternalTransfer || transaction.type === "transfer_in" || transaction.type === "transfer_out") {
      if (transaction.type === "transfer_in" || Number(transaction.amount) > 0) result.totalTransfersIn += amount;
      else result.totalTransfersOut += amount;
    } else if (transaction.type === "income" || transaction.type === "receita") {
      result.totalCashIncome += amount;
    } else if (transaction.type === "expense" || transaction.type === "despesa") {
      result.totalCashExpenses += amount;
    }
    return result;
  }, {
    totalCashIncome: 0,
    totalCashExpenses: 0,
    totalTransfersIn: 0,
    totalTransfersOut: 0,
  });

  const dailyNet = totals.totalCashIncome - totals.totalCashExpenses +
    totals.totalTransfersIn - totals.totalTransfersOut;

  return {
    ...totals,
    openingBalance: expectedBalance - dailyNet,
  };
}

/**
 * Regista o fecho de caixa com processamento em lotes abaixo do limite
 * de 500 escritas do Firestore. A sessão nasce como "open" e só é fechada
 * depois de todos os movimentos elegíveis ficarem ligados à sessão.
 *
 * Se um lote falhar, a sessão permanece "open" para permitir auditoria
 * e recuperação, em vez de afirmar falsamente que o fecho foi concluído.
 */
function getNextDateString(dateString: string): string {
  const next = new Date(`${dateString}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

export function getLuandaDateString(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Luanda",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export async function createCashReconciliationSession(
  db: any,
  sessionData: Omit<CashReconciliationSession, "id">
): Promise<CashReconciliationSession> {
  const recDocRef = doc(collection(db, "cash_reconciliations"));
  const finalStatus = sessionData.status;
  const createdAt = new Date().toISOString();

  // Evita um segundo fecho para a mesma conta/filial/dia, incluindo sessões
  // abertas por falha parcial. A verificação é conservadora para proteger a auditoria.
  const existingSessions = await getDocs(query(
    collection(db, "cash_reconciliations"),
    where("accountId", "==", sessionData.accountId),
  ));
  const duplicateSession = existingSessions.docs.find((docSnap) => {
    const existing = docSnap.data();
    if (existing.closingDate !== sessionData.closingDate) return false;
    if ((existing.branchId || null) !== (sessionData.branchId || null)) return false;
    if (sessionData.companyId && existing.companyId &&
        existing.companyId !== sessionData.companyId) return false;
    return ["open", "closed", "adjusted"].includes(String(existing.status));
  });
  if (duplicateSession) {
    const state = String(duplicateSession.data().status || "open");
    throw new Error(`Já existe um fecho ${state} para esta conta, filial e data. Consulte o histórico antes de tentar novamente.`);
  }

  const transactionsRef = collection(db, "transactions");
  // Compatibilidade com o histórico: existem documentos com date como YYYY-MM-DD
  // e registos legados onde date foi persistido como Firestore Timestamp.
  // África/Luanda usa UTC+1: o dia civil começa às 23:00 UTC do dia anterior.
  const closingDayStart = new Date(`${sessionData.closingDate}T00:00:00.000+01:00`);
  const closingDayEnd = new Date(closingDayStart);
  closingDayEnd.setUTCDate(closingDayEnd.getUTCDate() + 1);
  const [dateOnlySnapshot, isoDateSnapshot, timestampDateSnapshot] = await Promise.all([
    getDocs(query(
      transactionsRef,
      where("date", "==", sessionData.closingDate),
    )),
    getDocs(query(
      transactionsRef,
      where("date", ">=", `${sessionData.closingDate}T00:00:00`),
      where("date", "<", `${getNextDateString(sessionData.closingDate)}T00:00:00`),
    )),
    getDocs(query(
      transactionsRef,
      where("date", ">=", Timestamp.fromDate(closingDayStart)),
      where("date", "<", Timestamp.fromDate(closingDayEnd)),
    )),
  ]);
  const transactionDocsById = new Map<string, (typeof dateOnlySnapshot.docs)[number]>();
  [...dateOnlySnapshot.docs, ...isoDateSnapshot.docs, ...timestampDateSnapshot.docs].forEach((docSnap) => {
    transactionDocsById.set(docSnap.id, docSnap);
  });
  const allClosingDayTransactions = Array.from(transactionDocsById.values());
  const eligible = allClosingDayTransactions.filter((docSnap) => {
    const data = docSnap.data();
    const targetAccount = data.accountId || getAccountIdForPaymentMethod(data.paymentMethod);
    if (targetAccount !== sessionData.accountId) return false;

    // Não misturar filiais. Registos legados sem branchId continuam elegíveis
    // para a filial principal; registos explicitamente noutra filial são excluídos.
    const transactionBranchId = data.branchId || null;
    const sessionBranchId = sessionData.branchId || null;
    if (transactionBranchId && transactionBranchId !== sessionBranchId) return false;

    // Quando ambos os documentos identificam a empresa, exigir correspondência.
    if (sessionData.companyId && data.companyId &&
        data.companyId !== sessionData.companyId) return false;

    return !data.isLockedForAudit;
  });

  // Os totais do fecho são do dia conciliado, não acumulados desde sempre.
  const snapshot = calculateCashReconciliationSnapshot(
    sessionData.expectedCashBalance,
    eligible.map((docSnap) => docSnap.data() as Partial<Transaction> & { isReversal?: boolean }),
  );
  const reconciledSession = {
    ...sessionData,
    ...snapshot,
  };

  // Chave determinística criada na mesma transação que a sessão: impede
  // fechos duplicados mesmo quando dois dispositivos submetem em simultâneo.
  const lockKey = [
    sessionData.companyId || "amatec",
    sessionData.branchId || "principal",
    sessionData.accountId,
    sessionData.closingDate,
  ].map((part) => encodeURIComponent(String(part))).join("__");
  const lockRef = doc(db, "cash_reconciliation_keys", lockKey);

  // Registar primeiro a sessão como "open" e reservar a chave atomicamente.
  // Se qualquer lote posterior falhar, a sessão e a chave ficam auditáveis.
  await runTransaction(db, async (transaction) => {
    const existingLock = await transaction.get(lockRef);
    if (existingLock.exists()) {
      throw new Error("Já existe um fecho ou uma tentativa de fecho para esta conta, filial e data. Consulte o histórico antes de repetir.");
    }
    transaction.set(lockRef, {
      ...(sessionData.companyId ? { companyId: sessionData.companyId } : {}),
      branchId: sessionData.branchId || null,
      accountId: sessionData.accountId,
      closingDate: sessionData.closingDate,
      sessionId: recDocRef.id,
      createdAt,
    });
    transaction.set(recDocRef, {
      ...reconciledSession,
      status: "open",
      requestedFinalStatus: finalStatus,
      createdAt,
      updatedAt: createdAt,
    });
  });

  // Firestore limita cada WriteBatch a 500 operações. Reservamos margem
  // para futuras escritas auxiliares e processamos no máximo 450 por lote.
  const batchSize = 450;
  for (let offset = 0; offset < eligible.length; offset += batchSize) {
    const batch = writeBatch(db);
    const chunk = eligible.slice(offset, offset + batchSize);
    chunk.forEach((docSnap) => {
      batch.update(docSnap.ref, {
        isLockedForAudit: true,
        reconciledSessionId: recDocRef.id,
        reconciledAt: new Date().toISOString(),
      });
    });
    await batch.commit();
  }

  // O estado final só é publicado após todos os lotes terem sido confirmados.
  await updateDoc(recDocRef, {
    status: finalStatus,
    updatedAt: new Date().toISOString(),
    reviewedBy: sessionData.closedBy || sessionData.openedBy || "system",
    reviewedAt: new Date().toISOString(),
  });

  return {
    id: recDocRef.id,
    ...reconciledSession,
    createdAt,
  };
}


/**
 * Retoma uma sessão de fecho interrompida sem libertar movimentos já bloqueados.
 * A chave determinística tem de apontar para a sessão; cada lote verifica a
 * propriedade dos bloqueios dentro de uma transação Firestore antes de escrever.
 */
export async function recoverCashReconciliationSession(
  db: any,
  sessionId: string,
  user: { uid?: string; displayName?: string; email?: string },
): Promise<{ recoveredTransactions: number; status: "closed" | "adjusted" }> {
  if (!sessionId) throw new Error("Sessão de fecho não identificada.");
  const sessionRef = doc(db, "cash_reconciliations", sessionId);
  const sessionSnap = await getDoc(sessionRef);
  if (!sessionSnap.exists()) throw new Error("Sessão de fecho não encontrada.");
  const session = sessionSnap.data() as CashReconciliationSession & {
    requestedFinalStatus?: "closed" | "adjusted";
    recoveredTransactions?: number;
  };
  const finalStatus = session.requestedFinalStatus;
  if (finalStatus !== "closed" && finalStatus !== "adjusted") {
    throw new Error("A sessão não contém um estado final válido. Solicite revisão da gestão.");
  }

  const lockKey = [
    session.companyId || "amatec",
    session.branchId || "principal",
    session.accountId,
    session.closingDate,
  ].map((part) => encodeURIComponent(String(part))).join("__");
  const lockRef = doc(db, "cash_reconciliation_keys", lockKey);
  const lockSnap = await getDoc(lockRef);
  if (!lockSnap.exists() || lockSnap.data().sessionId !== sessionId) {
    throw new Error("A chave de auditoria não pertence a esta sessão. Recuperação bloqueada.");
  }

  // Repetições após sucesso devolvem o resultado persistido: seguro para duplo clique,
  // retry de rede e concorrência entre operadores.
  if (session.status === finalStatus) {
    return {
      recoveredTransactions: Number(session.recoveredTransactions) || 0,
      status: finalStatus,
    };
  }
  if (session.status !== "open") {
    throw new Error("Só é possível recuperar sessões que permanecem abertas.");
  }

  const dayStart = new Date(`${session.closingDate}T00:00:00.000+01:00`);
  const dayEnd = new Date(dayStart);
  dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);
  const [dateOnly, isoDates, timestampDates] = await Promise.all([
    getDocs(query(collection(db, "transactions"), where("date", "==", session.closingDate))),
    getDocs(query(
      collection(db, "transactions"),
      where("date", ">=", `${session.closingDate}T00:00:00`),
      where("date", "<", `${getNextDateString(session.closingDate)}T00:00:00`),
    )),
    getDocs(query(
      collection(db, "transactions"),
      where("date", ">=", Timestamp.fromDate(dayStart)),
      where("date", "<", Timestamp.fromDate(dayEnd)),
    )),
  ]);
  const uniqueDocs = new Map<string, (typeof dateOnly.docs)[number]>();
  [...dateOnly.docs, ...isoDates.docs, ...timestampDates.docs].forEach((item) => uniqueDocs.set(item.id, item));
  const eligible = [...uniqueDocs.values()].filter((item) => {
    const data = item.data();
    if ((data.accountId || getAccountIdForPaymentMethod(data.paymentMethod)) !== session.accountId) return false;
    if ((data.branchId || null) && (data.branchId || null) !== (session.branchId || null)) return false;
    if (session.companyId && data.companyId && data.companyId !== session.companyId) return false;
    return true;
  });

  const snapshot = calculateCashReconciliationSnapshot(
    session.expectedCashBalance,
    eligible.map((item) => item.data() as Partial<Transaction> & { isReversal?: boolean }),
  );
  let recoveredTransactions = 0;
  for (let offset = 0; offset < eligible.length; offset += 450) {
    const chunk = eligible.slice(offset, offset + 450);
    const newlyLocked = await runTransaction(db, async (transaction) => {
      const currentDocs = await Promise.all(chunk.map((item) => transaction.get(item.ref)));
      currentDocs.forEach((current) => {
        if (!current.exists()) throw new Error("Um movimento do fecho deixou de existir. A recuperação foi interrompida.");
        const data = current.data();
        if (data.isLockedForAudit && data.reconciledSessionId !== sessionId) {
          throw new Error(`O movimento ${current.id} já está bloqueado por outra sessão. A recuperação foi interrompida sem alterar esse registo.`);
        }
      });
      let changed = 0;
      currentDocs.forEach((current) => {
        if (!current.data().isLockedForAudit) {
          transaction.update(current.ref, {
            isLockedForAudit: true,
            reconciledSessionId: sessionId,
            reconciledAt: new Date().toISOString(),
          });
          changed += 1;
        }
      });
      return changed;
    });
    recoveredTransactions += newlyLocked;
  }

  const persistedRecoveredTransactions = await runTransaction(db, async (transaction) => {
    const [currentSession, currentLock] = await Promise.all([
      transaction.get(sessionRef),
      transaction.get(lockRef),
    ]);
    if (!currentSession.exists() || !currentLock.exists() || currentLock.data().sessionId !== sessionId) {
      throw new Error("A sessão ou a chave de auditoria foi alterada. Não foi possível concluir a recuperação.");
    }
    const currentData = currentSession.data();
    if (currentData.status !== "open") {
      if (currentData.status === finalStatus) {
        return Number(currentData.recoveredTransactions) || 0;
      }
      throw new Error("O estado da sessão foi alterado por outro utilizador.");
    }
    transaction.update(sessionRef, {
      ...snapshot,
      status: finalStatus,
      updatedAt: new Date().toISOString(),
      reviewedBy: user.displayName || user.email || user.uid || "Gestor",
      reviewedAt: new Date().toISOString(),
      recoveredAt: new Date().toISOString(),
      recoveredBy: user.displayName || user.email || user.uid || "Gestor",
      recoveredByUid: user.uid || null,
      recoveredTransactions,
    });
    return recoveredTransactions;
  });

  return { recoveredTransactions: persistedRecoveredTransactions, status: finalStatus };
}

export const isValidTransaction = (t: Transaction) => {
  if (!t.status) return true; // Legacy support
  return !(
    t.status === "pending" ||
    t.status === "rejected" ||
    (t.status as string) === "estornado" ||
    (t.status as string) === "anulado" ||
    t.status === "cancelled" ||
    (t as any).isReversal === true
  );
};

/**
 * Calculates current account balances dynamically from transactions and default accounts
 */
export function calculateAccountBalances(
  accountsList: FinancialAccount[],
  transactionsList: Transaction[],
  cutoff?: { cutOffDate: string, balances: Record<string, number> }
): Record<string, { balance: number; totalIncome: number; totalExpense: number; totalTransfersIn: number; totalTransfersOut: number }> {
  const result: Record<string, { balance: number; totalIncome: number; totalExpense: number; totalTransfersIn: number; totalTransfersOut: number }> = {};

  accountsList.forEach((acc) => {
    const startBalance = cutoff && cutoff.balances[acc.id] !== undefined ? cutoff.balances[acc.id] : (acc.openingBalance || 0);
    result[acc.id] = {
      balance: startBalance,
      totalIncome: 0,
      totalExpense: 0,
      totalTransfersIn: 0,
      totalTransfersOut: 0,
    };
  });

  // Ensure default accounts exist in result
  DEFAULT_ACCOUNTS.forEach((acc) => {
    if (!result[acc.id]) {
      const startBalance = cutoff && cutoff.balances[acc.id] !== undefined ? cutoff.balances[acc.id] : 0;
      result[acc.id] = {
        balance: startBalance,
        totalIncome: 0,
        totalExpense: 0,
        totalTransfersIn: 0,
        totalTransfersOut: 0,
      };
    }
  });

  // cutOffDate pode ter sido gravada como ISO completo (YYYY-MM-DDTHH:mm:ss.sssZ),
  // enquanto as transações usam apenas YYYY-MM-DD. Comparar as strings completas
  // excluía incorretamente os movimentos do próprio dia do corte.
  const cutoffDay = cutoff?.cutOffDate
    ? String(cutoff.cutOffDate).slice(0, 10)
    : undefined;

  transactionsList.filter(isValidTransaction).forEach((t) => {
    // O saldo de abertura do corte já representa a posição no início desse dia.
    // Mantemos todos os movimentos datados no próprio dia e posteriores.
    const transactionDay = typeof t.date === "string" ? t.date.slice(0, 10) : "";
    if (cutoffDay && transactionDay && transactionDay < cutoffDay) return;

    const targetAccount = t.accountId || getAccountIdForPaymentMethod(t.paymentMethod);
    if (!result[targetAccount]) {
      result[targetAccount] = {
        balance: 0,
        totalIncome: 0,
        totalExpense: 0,
        totalTransfersIn: 0,
        totalTransfersOut: 0,
      };
    }

    const amt = Math.abs(t.amount || 0);
    if (t.isInternalTransfer || t.type === "transfer_in" || t.type === "transfer_out") {
      if (t.type === "transfer_in" || t.amount > 0) {
        result[targetAccount].balance += amt;
        result[targetAccount].totalTransfersIn += amt;
      } else {
        result[targetAccount].balance -= amt;
        result[targetAccount].totalTransfersOut += amt;
      }
    } else if (t.type === "income" || t.type === "receita") {
      result[targetAccount].balance += amt;
      result[targetAccount].totalIncome += amt;
    } else if (t.type === "expense" || t.type === "despesa") {
      result[targetAccount].balance -= amt;
      result[targetAccount].totalExpense += amt;
    }
  });

  return result;
}

export interface FinancialAccountBalanceAudit {
  accountId: string;
  accountName: string;
  storedBalance: number | null;
  ledgerBalance: number;
  difference: number | null;
  status: "balanced" | "divergent" | "missing_cache";
}

/**
 * Compara o saldo materializado da conta com o saldo reconstruído a partir
 * do saldo de abertura/corte e do livro de movimentos. É somente leitura:
 * nunca corrige automaticamente divergências financeiras.
 */
export function auditFinancialAccountBalances(
  accountsList: FinancialAccount[],
  transactionsList: Transaction[],
  cutoff?: { cutOffDate: string; balances: Record<string, number> },
): FinancialAccountBalanceAudit[] {
  const ledgerBalances = calculateAccountBalances(accountsList, transactionsList, cutoff);
  return accountsList.map((account) => {
    const hasStoredBalance =
      account.currentBalance !== undefined &&
      account.currentBalance !== null &&
      Number.isFinite(Number(account.currentBalance));
    const storedBalance = hasStoredBalance ? Number(account.currentBalance) : null;
    const ledgerBalance = Number(ledgerBalances[account.id]?.balance || 0);
    const difference = storedBalance === null
      ? null
      : Math.round((storedBalance - ledgerBalance) * 100) / 100;
    return {
      accountId: account.id,
      accountName: account.name,
      storedBalance,
      ledgerBalance,
      difference,
      status: storedBalance === null
        ? "missing_cache"
        : Math.abs(difference || 0) <= 0.01
          ? "balanced"
          : "divergent",
    };
  });
}

/**
 * Reassigns the accountId of an existing transaction individually with full audit trail:
 * 1. Updates transaction with new accountId, accountPreviousValue, accountCorrectedBy, accountCorrectedAt, accountCorrectionReason, updatedAt.
 * 2. Increments old account balance (-netDelta).
 * 3. Increments new account balance (+netDelta).
 * 4. Writes audit log entry in audit_logs.
 * All 4 operations are grouped in a single writeBatch(db) (all-or-nothing).
 */
export async function reassignTransactionAccount(
  db: any,
  transactionId: string,
  newAccountId: string,
  reason: string,
  user: any
): Promise<{ success: boolean; oldAccountId: string; newAccountId: string }> {
  if (!transactionId) {
    throw new Error("ID da transação não fornecido.");
  }
  if (!newAccountId) {
    throw new Error("Conta de destino não fornecida.");
  }

  const txRef = doc(collection(db, "transactions"), transactionId);
  const txSnap = await getDoc(txRef);
  if (!txSnap.exists()) {
    throw new Error("Transação não encontrada no sistema.");
  }

  const txData = txSnap.data() as Transaction;
  const oldAccountId = txData.accountId || getAccountIdForPaymentMethod(txData.paymentMethod);

  if (oldAccountId === newAccountId) {
    throw new Error("A conta selecionada é idêntica à conta atual da transação.");
  }

  // Verificação de fecho diário de caixa / auditoria
  if (txData.isLockedForAudit) {
    throw new Error("Esta transação já foi trancada para auditoria (fecho diário de caixa concluído) e não pode ter a sua conta reatribuída.");
  }

  const amount = Math.abs(txData.amount || 0);
  const isIncome = txData.type === "income" || txData.type === "receita" || (txData.amount && txData.amount > 0);
  const isTransfer = txData.isInternalTransfer || txData.type === "transfer_in" || txData.type === "transfer_out";

  // Calculate net impact of this transaction on an account balance
  let netDelta = 0;
  if (isTransfer) {
    netDelta = (txData.type === "transfer_in" || txData.amount > 0) ? amount : -amount;
  } else if (isIncome) {
    netDelta = amount;
  } else {
    netDelta = -amount;
  }

  const userName = user?.displayName || user?.email || user?.uid || "Gestor";
  const now = new Date().toISOString();

  // Iniciar writeBatch atómico para todas as 4 operações (tudo-ou-nada)
  const batch = writeBatch(db);

  // 1. Update da transação com campos de auditoria
  batch.update(txRef, {
    accountId: newAccountId,
    accountPreviousValue: oldAccountId,
    accountCorrectedBy: userName,
    accountCorrectedAt: now,
    accountCorrectionReason: reason || "Correção manual de conta (Caixa <-> Banco)",
    updatedAt: serverTimestamp(),
  });

  // 2. Increment do saldo da conta antiga (-netDelta)
  const oldAccountRef = doc(collection(db, "financial_accounts"), oldAccountId);
  batch.set(
    oldAccountRef,
    {
      id: oldAccountId,
      currentBalance: increment(-netDelta),
      updatedAt: now,
    },
    { merge: true }
  );

  // 3. Increment do saldo da conta nova (+netDelta)
  const newAccountRef = doc(collection(db, "financial_accounts"), newAccountId);
  batch.set(
    newAccountRef,
    {
      id: newAccountId,
      currentBalance: increment(netDelta),
      updatedAt: now,
    },
    { merge: true }
  );

  // 4. Registo no log de auditoria usando doc(collection(db, "audit_logs"))
  const auditLogRef = doc(collection(db, "audit_logs"));
  batch.set(auditLogRef, {
    userId: user?.uid || "system",
    userName: userName,
    action: "REASSIGN_TRANSACTION_ACCOUNT",
    module: "finance",
    details: `Reatribuição da conta da transação '${transactionId}' (${txData.description || "Sem descrição"}) de '${oldAccountId}' para '${newAccountId}'. Motivo: ${reason || "Correção manual"}`,
    oldValue: {
      transactionId,
      accountId: oldAccountId,
    },
    newValue: {
      transactionId,
      accountId: newAccountId,
      reason: reason || "Correção manual",
    },
    timestamp: now,
    createdAt: serverTimestamp(),
  });

  // Execução atómica de todas as 4 operações (tudo-ou-nada)
  await batch.commit();

  return {
    success: true,
    oldAccountId,
    newAccountId,
  };
}

