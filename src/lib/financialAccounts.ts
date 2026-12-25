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
  runTransaction
} from "firebase/firestore";
import { FinancialAccount, Transaction, AccountTransfer, CashReconciliationSession } from "../types";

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


export function getTransactionReversalDetails(
  original: Pick<Transaction, "type" | "amount" | "isInternalTransfer">,
): { reversalType: Transaction["type"]; amount: number; accountBalanceDelta: number } {
  const type = String(original.type || "").trim().toLowerCase();
  const amount = Math.abs(Number(original.amount) || 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Não é possível estornar uma transação sem valor válido.");
  }
  if (original.isInternalTransfer || type === "transfer_in" || type === "transfer_out") {
    throw new Error("Transferências internas devem ser estornadas em conjunto, pelas duas contas.");
  }

  const isIncome = type === "income" || type === "receita";
  const isExpense = type === "expense" || type === "despesa";
  if (!isIncome && !isExpense) {
    throw new Error(
      `Tipo de transação inválido ou ausente ('${original.type ?? ""}'). Não é possível estornar automaticamente.`,
    );
  }

  return {
    reversalType: isIncome ? "expense" : "income",
    amount,
    accountBalanceDelta: isIncome ? -amount : amount,
  };
}

const resolveInternalTransferDirection = (
  data: { type?: unknown; direction?: unknown; amount?: unknown },
): "in" | "out" => {
  const type = String(data.type || "").trim().toLowerCase();
  const dir = String(data.direction || "").trim().toLowerCase();
  if (type === "transfer_out" || type === "expense" || type === "despesa" || dir === "out") {
    return "out";
  }
  if (type === "transfer_in" || type === "income" || type === "receita" || dir === "in") {
    return "in";
  }
  return Number(data.amount) < 0 ? "out" : "in";
};

export interface ReverseFinancialTransactionOptions {
  reason: string;
  userName: string;
  userId?: string;
  companyId?: string;
  branchId?: string;
  description?: string;
  extraData?: Record<string, unknown>;
  persistAccountBalance?: boolean;
}

/**
 * Reverses a confirmed financial transaction exactly once.
 * The reversal record, original status and persisted account balance are committed atomically.
 */
export async function reverseFinancialTransaction(
  db: any,
  transactionId: string,
  options: ReverseFinancialTransactionOptions,
): Promise<{ reversalId: string; accountId: string; accountBalanceDelta: number; reversal: Record<string, unknown> }> {
  if (!transactionId) throw new Error("ID da transação não fornecido.");
  if (!options.reason?.trim()) throw new Error("O motivo do estorno é obrigatório.");

  const originalRef = doc(db, "transactions", transactionId);
  const reversalRef = doc(collection(db, "transactions"));

  return runTransaction(db, async (firestoreTransaction) => {
    const originalSnap = await firestoreTransaction.get(originalRef);
    if (!originalSnap.exists()) throw new Error("Transação original não encontrada.");
    const original = { id: originalSnap.id, ...originalSnap.data() } as Transaction;

    if (isTransactionReversal(original) || isTransactionCancelledOrReversed(original)) {
      throw new Error("Esta transação já foi anulada ou estornada.");
    }
    const status = String(original.status || "").trim().toLowerCase();
    if (status === "pending" || status === "pendente") {
      throw new Error("Transações pendentes devem ser canceladas sem estorno.");
    }

    const details = getTransactionReversalDetails(original);
    const accountId = original.accountId || getAccountIdForPaymentMethod(original.paymentMethod);
    const accountRef = doc(db, "financial_accounts", accountId);
    const accountSnap = options.persistAccountBalance === false
      ? null
      : await firestoreTransaction.get(accountRef);

    const reversal: Record<string, unknown> = {
      ...options.extraData,
      companyId: options.companyId || original.companyId || "amatec",
      type: details.reversalType,
      amount: details.amount,
      description: `[ESTORNO] ${options.description || original.description || "Movimento financeiro"}`,
      date: new Date().toISOString().slice(0, 10),
      category: "Estorno",
      paymentMethod: original.paymentMethod || "Transferência bancária",
      accountId,
      branchId: options.branchId || original.branchId,
      status: "completed",
      isReversal: true,
      isIvaDeductible: false,
      originalTransactionId: original.id,
      reversesTransactionId: original.id,
      reversalReason: options.reason.trim(),
      createdBy: options.userName || "Sistema",
      createdByUid: options.userId || "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    Object.keys(reversal).forEach((key) => {
      if (reversal[key] === undefined) delete reversal[key];
    });

    firestoreTransaction.set(reversalRef, reversal);
    firestoreTransaction.update(originalRef, {
      status: "estornado",
      reversed: true,
      reversedAt: serverTimestamp(),
      reversedBy: options.userName || "Sistema",
      reversalTransactionId: reversalRef.id,
      reversalReason: options.reason.trim(),
      updatedAt: serverTimestamp(),
    });

    if (accountSnap?.exists()) {
      const accountData = accountSnap.data();
      const currentBalance = Number(accountData.currentBalance ?? accountData.openingBalance ?? 0) || 0;
      const nextBalance = Math.round((currentBalance + details.accountBalanceDelta) * 100) / 100;
      firestoreTransaction.update(accountRef, {
        currentBalance: nextBalance,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      reversalId: reversalRef.id,
      accountId,
      accountBalanceDelta: details.accountBalanceDelta,
      reversal,
    };
  });
}

/**
 * Executes an internal transfer between two financial accounts atomically.
 * Uses writeBatch(db) so that:
 * 1. Transaction Out (source account debit)
 * 2. Transaction In (destination account credit)
 * 3. AccountTransfer audit document
 * are committed together atomically (all-or-nothing).
 * After the batch commit, calls updateFinancialAccountBalance to debit source and credit destination.
 */
export async function executeInternalAccountTransfer(
  db: any,
  transferPayload: {
    idempotencyKey?: string;
    companyId?: string;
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
  const dateStr = new Date().toISOString().split("T")[0];
  const amt = Math.abs(transferPayload.amount);
  const idempotencyKey = transferPayload.idempotencyKey?.trim();
  const companyId = transferPayload.companyId || "amatec";

  if (idempotencyKey) {
    const safeKey = idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, "_");
    const transferDocRef = doc(db, "account_transfers", safeKey);
    const sourceTxRef = doc(db, "transactions", `${safeKey}_out`);
    const destTxRef = doc(db, "transactions", `${safeKey}_in`);
    const sourceAccRef = doc(db, "financial_accounts", transferPayload.sourceAccountId);
    const destAccRef = doc(db, "financial_accounts", transferPayload.destinationAccountId);

    return runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(transferDocRef);
      if (existingSnap.exists()) {
        const existing = existingSnap.data() as Record<string, any>;
        const matches =
          existing.sourceAccountId === transferPayload.sourceAccountId &&
          existing.destinationAccountId === transferPayload.destinationAccountId &&
          Math.abs((Number(existing.amount) || 0) - amt) < 0.001 &&
          (existing.reason || "") === (transferPayload.reason || "");
        if (!matches) {
          throw new Error(
            `A chave de idempotência '${idempotencyKey}' já foi utilizada com outros dados.`,
          );
        }
        return {
          id: existingSnap.id,
          ...(existing as Omit<AccountTransfer, "id">),
        };
      }

      const [sourceAccSnap, destAccSnap] = await Promise.all([
        tx.get(sourceAccRef),
        tx.get(destAccRef),
      ]);

      const nowIso = new Date().toISOString();
      const sourceTxData: any = {
        companyId,
        idempotencyKey,
        type: "transfer_out",
        direction: "out",
        amount: -amt,
        category: "Transferência Interna",
        description: `Transferência enviada para ${transferPayload.destinationAccountName} - ${transferPayload.reason}`,
        date: dateStr,
        status: "completed",
        accountId: transferPayload.sourceAccountId,
        destinationAccountId: transferPayload.destinationAccountId,
        transferId: safeKey,
        isInternalTransfer: true,
        branchId: transferPayload.branchId || null,
        isTestData: Boolean(transferPayload.isTestData),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const destTxData: any = {
        companyId,
        idempotencyKey,
        type: "transfer_in",
        direction: "in",
        amount: amt,
        category: "Transferência Interna",
        description: `Transferência recebida de ${transferPayload.sourceAccountName} - ${transferPayload.reason}`,
        date: dateStr,
        status: "completed",
        accountId: transferPayload.destinationAccountId,
        transferId: safeKey,
        isInternalTransfer: true,
        branchId: transferPayload.branchId || null,
        isTestData: Boolean(transferPayload.isTestData),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const transferDoc: any = {
        companyId,
        idempotencyKey,
        sourceAccountId: transferPayload.sourceAccountId,
        sourceAccountName: transferPayload.sourceAccountName,
        destinationAccountId: transferPayload.destinationAccountId,
        destinationAccountName: transferPayload.destinationAccountName,
        amount: amt,
        date: dateStr,
        reason: transferPayload.reason,
        observations: transferPayload.observations || "",
        attachment: transferPayload.attachment || "",
        sourceTransactionId: sourceTxRef.id,
        destinationTransactionId: destTxRef.id,
        status: "completed",
        createdBy: transferPayload.userId || "system",
        createdByName: transferPayload.userName || "Sistema",
        branchId: transferPayload.branchId || null,
        isTestData: Boolean(transferPayload.isTestData),
        createdAt: nowIso,
      };

      tx.set(sourceTxRef, sourceTxData);
      tx.set(destTxRef, destTxData);
      tx.set(transferDocRef, transferDoc);

      const sourceCur = sourceAccSnap.exists()
        ? Number(sourceAccSnap.data().currentBalance ?? sourceAccSnap.data().openingBalance ?? 0) || 0
        : 0;
      const destCur = destAccSnap.exists()
        ? Number(destAccSnap.data().currentBalance ?? destAccSnap.data().openingBalance ?? 0) || 0
        : 0;

      tx.set(
        sourceAccRef,
        {
          id: transferPayload.sourceAccountId,
          companyId,
          currentBalance: Math.round((sourceCur - amt) * 100) / 100,
          updatedAt: nowIso,
        },
        { merge: true },
      );
      tx.set(
        destAccRef,
        {
          id: transferPayload.destinationAccountId,
          companyId,
          currentBalance: Math.round((destCur + amt) * 100) / 100,
          updatedAt: nowIso,
        },
        { merge: true },
      );

      return {
        id: transferDocRef.id,
        ...transferDoc,
      };
    });
  }

  const transferId = `trf_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  // Initialize atomic Firestore batch
  const batch = writeBatch(db);

  // 1. Transaction Out Document Reference & Payload (Conta de Origem - Débito)
  const sourceTxRef = doc(collection(db, "transactions"));
  const sourceTxData: any = {
    type: "transfer_out",
    direction: "out",
    amount: -amt,
    category: "Transferência Interna",
    description: `Transferência enviada para ${transferPayload.destinationAccountName} - ${transferPayload.reason}`,
    date: dateStr,
    status: "completed",
    accountId: transferPayload.sourceAccountId,
    destinationAccountId: transferPayload.destinationAccountId,
    transferId,
    isInternalTransfer: true, // EXCLUÍDO DO DRE/Receitas/Despesas
    branchId: transferPayload.branchId || null,
    isTestData: Boolean(transferPayload.isTestData),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  batch.set(sourceTxRef, sourceTxData);

  // 2. Transaction In Document Reference & Payload (Conta de Destino - Crédito)
  const destTxRef = doc(collection(db, "transactions"));
  const destTxData: any = {
    type: "transfer_in",
    direction: "in",
    amount: amt,
    category: "Transferência Interna",
    description: `Transferência recebida de ${transferPayload.sourceAccountName} - ${transferPayload.reason}`,
    date: dateStr,
    status: "completed",
    accountId: transferPayload.destinationAccountId,
    transferId,
    isInternalTransfer: true, // EXCLUÍDO DO DRE/Receitas/Despesas
    branchId: transferPayload.branchId || null,
    isTestData: Boolean(transferPayload.isTestData),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  batch.set(destTxRef, destTxData);

  // 3. AccountTransfer Master Audit Document
  const transferDocRef = doc(collection(db, "account_transfers"));
  const transferDoc: any = {
    sourceAccountId: transferPayload.sourceAccountId,
    sourceAccountName: transferPayload.sourceAccountName,
    destinationAccountId: transferPayload.destinationAccountId,
    destinationAccountName: transferPayload.destinationAccountName,
    amount: amt,
    date: dateStr,
    reason: transferPayload.reason,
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
  batch.set(transferDocRef, transferDoc);

  // 4. Update account balances inside the SAME atomic batch (debit source, credit destination)
  const nowIso = new Date().toISOString();
  const sourceAccRef = doc(collection(db, "financial_accounts"), transferPayload.sourceAccountId);
  batch.set(
    sourceAccRef,
    {
      id: transferPayload.sourceAccountId,
      currentBalance: increment(-amt),
      updatedAt: nowIso,
    },
    { merge: true }
  );
  const destAccRef = doc(collection(db, "financial_accounts"), transferPayload.destinationAccountId);
  batch.set(
    destAccRef,
    {
      id: transferPayload.destinationAccountId,
      currentBalance: increment(amt),
      updatedAt: nowIso,
    },
    { merge: true }
  );

  // Commit all 5 operations atomically (all-or-nothing)
  await batch.commit();

  return {
    id: transferDocRef.id,
    ...transferDoc,
  };
}

/**
 * Registers a Cash Reconciliation session atomically and locks day's transactions for audit.
 * Directly queries Firestore by date + accountId to guarantee no transactions escape due to client pagination.
 */
export async function createCashReconciliationSession(
  db: any,
  sessionData: Omit<CashReconciliationSession, "id">
): Promise<CashReconciliationSession> {
  const batch = writeBatch(db);
  const recDocRef = doc(collection(db, "cash_reconciliations"));

  batch.set(recDocRef, {
    ...sessionData,
    createdAt: new Date().toISOString(),
  });

  // Query Firestore directly for the date to avoid client pagination escapes
  const txRef = collection(db, "transactions");
  const q = query(
    txRef,
    where("date", "==", sessionData.closingDate)
  );

  const snap = await getDocs(q);
  snap.docs.forEach((docSnap) => {
    const data = docSnap.data();
    const targetAccount = data.accountId || getAccountIdForPaymentMethod(data.paymentMethod);
    if (targetAccount === sessionData.accountId) {
      batch.update(docSnap.ref, {
        isLockedForAudit: true,
        reconciledSessionId: recDocRef.id,
        reconciledAt: new Date().toISOString(),
      });
    }
  });

  await batch.commit();

  return {
    id: recDocRef.id,
    ...sessionData,
  };
}

/**
 * Recovers an open cash reconciliation session by locking all matching day transactions
 * in chunks of up to 450 operations and atomically marking the session as closed/adjusted.
 * Re-running or running concurrently converges idempotently to the persisted result.
 */
export async function recoverCashReconciliationSession(
  db: any,
  sessionId: string,
  user: { uid: string; displayName?: string },
): Promise<{ recoveredTransactions: number; status: "closed" | "adjusted" }> {
  if (!sessionId) throw new Error("ID da sessão de fecho não fornecido.");
  const sessionRef = doc(db, "cash_reconciliations", sessionId);
  const initialSnap = await getDoc(sessionRef);
  if (!initialSnap.exists()) {
    throw new Error("Sessão de fecho de caixa não encontrada.");
  }

  const initialData = initialSnap.data() as Record<string, any>;
  if (initialData.status === "closed" || initialData.status === "adjusted") {
    return {
      recoveredTransactions: Number(initialData.recoveredTransactions) || 0,
      status: initialData.status,
    };
  }

  const accountId = initialData.accountId;
  const closingDate = initialData.closingDate;
  const requestedStatus: "closed" | "adjusted" =
    initialData.requestedFinalStatus === "adjusted" ? "adjusted" : "closed";

  const txQuery = query(collection(db, "transactions"), where("date", "==", closingDate));
  const txSnap = await getDocs(txQuery);

  const matchingDocs = txSnap.docs
    .filter((d) => {
      const data = d.data();
      const targetAccount = data.accountId || getAccountIdForPaymentMethod(data.paymentMethod);
      return targetAccount === accountId;
    })
    .sort((a, b) => a.id.localeCompare(b.id));

  const nowIso = new Date().toISOString();
  const BATCH_SIZE = 450;
  let totalCashIncome = 0;
  let totalCashExpenses = 0;
  let totalTransfersIn = 0;
  let totalTransfersOut = 0;

  for (const d of matchingDocs) {
    const data = d.data();
    const amt = Math.abs(Number(data.amount) || 0);
    const type = String(data.type || "").toLowerCase();
    if (data.isInternalTransfer || type === "transfer_in" || type === "transfer_out") {
      if (resolveInternalTransferDirection(data) === "in") totalTransfersIn += amt;
      else totalTransfersOut += amt;
    } else if (type === "income" || type === "receita") {
      totalCashIncome += amt;
    } else if (type === "expense" || type === "despesa") {
      totalCashExpenses += amt;
    }
  }

  for (let i = 0; i < matchingDocs.length; i += BATCH_SIZE) {
    const chunk = matchingDocs.slice(i, i + BATCH_SIZE);
    // Validate locks for this chunk BEFORE committing the chunk so earlier chunks
    // stay preserved while a conflicting chunk aborts without closing the session.
    for (const d of chunk) {
      const data = d.data();
      if (data.isLockedForAudit && data.reconciledSessionId && data.reconciledSessionId !== sessionId) {
        throw new Error(
          `O movimento '${d.id}' já está bloqueado por outra sessão de fecho ('${data.reconciledSessionId}').`,
        );
      }
    }

    const batch = writeBatch(db);
    let hasWrites = false;
    for (const d of chunk) {
      const data = d.data();
      if (data.reconciledSessionId === sessionId && data.isLockedForAudit === true) {
        continue;
      }
      batch.update(d.ref, {
        isLockedForAudit: true,
        reconciledSessionId: sessionId,
        reconciledAt: nowIso,
      });
      hasWrites = true;
    }
    if (hasWrites) {
      await batch.commit();
    }
  }

  return runTransaction(db, async (tx) => {
    const freshSnap = await tx.get(sessionRef);
    if (!freshSnap.exists()) {
      throw new Error("Sessão de fecho de caixa não encontrada.");
    }
    const fresh = freshSnap.data() as Record<string, any>;
    if (fresh.status === "closed" || fresh.status === "adjusted") {
      return {
        recoveredTransactions: Number(fresh.recoveredTransactions) || matchingDocs.length,
        status: fresh.status,
      };
    }

    const finalPatch = {
      status: requestedStatus,
      openingBalance: Number(fresh.openingBalance) || 0,
      totalCashIncome,
      totalCashExpenses,
      totalTransfersIn,
      totalTransfersOut,
      updatedAt: nowIso,
      reviewedBy: user.uid,
      reviewedAt: nowIso,
      recoveredAt: nowIso,
      recoveredBy: user.displayName || user.uid,
      recoveredByUid: user.uid,
      recoveredTransactions: matchingDocs.length,
    };

    tx.update(sessionRef, finalPatch);
    return {
      recoveredTransactions: matchingDocs.length,
      status: requestedStatus,
    };
  });
}

const normalizeReversalDateYmd = (raw: unknown): string => {
  if (!raw) return "";
  if (raw instanceof Date) {
    return isNaN(raw.getTime()) ? "" : raw.toISOString().slice(0, 10);
  }
  if (typeof raw === "object" && "toDate" in raw && typeof (raw as any).toDate === "function") {
    const d = (raw as any).toDate();
    return d instanceof Date && !isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : "";
  }
  const s = String(raw).trim();
  const match = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
};

const getTransactionDirection = (
  t: Partial<Transaction> | null | undefined,
): "income" | "expense" | null => {
  if (!t) return null;
  const type = String((t as any).type || "").trim().toLowerCase();
  if ((t as any).isInternalTransfer || type === "transfer" || type === "transfer_in" || type === "transfer_out") {
    return null;
  }
  if (type === "income" || type === "receita") return "income";
  if (type === "expense" || type === "despesa") return "expense";
  return null;
};

const stripReversalDescription = (rawDesc: unknown): string =>
  String(rawDesc || "")
    .trim()
    .replace(/^(?:\[estorno\]\s*)+/i, "")
    .replace(/^estorno\s*[:\-–—]\s*/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const stripReversalReasonSuffix = (desc: string): string =>
  desc.replace(/\s*[—–-]\s*motivo\s*:.*$/i, "").trim();

/**
 * Returns true if the transaction is an automatic/accounting reversal counter-entry.
 */
export const isTransactionReversal = (
  t: Partial<Transaction> | null | undefined,
): boolean => {
  if (!t) return false;
  const raw = t as any;
  if (raw.isReversal === true) return true;
  if (raw.originalTransactionId || raw.reversesTransactionId) return true;
  const sourceType = String(raw.sourceType || "").trim().toLowerCase();
  if (sourceType === "reversal" || sourceType === "estorno") return true;
  const cat = String(raw.category || "").trim().toLowerCase();
  const desc = String(raw.description || "").trim();
  if (/^\[estorno\]/i.test(desc)) return true;
  if (cat === "estorno" && /^estorno(?:\b|[\s:\-–—])/i.test(desc)) return true;
  return false;
};

/**
 * Returns true if the transaction was cancelled, annulled, rejected, or reversed.
 * Accepts an optional set of original transaction IDs inferred from reversal counter-entries
 * (covering legacy/orphaned reversals and transactions outside paginated snapshots).
 */
export const isTransactionCancelledOrReversed = (
  t: Partial<Transaction> | null | undefined,
  reversedOriginalIds?: ReadonlySet<string>,
): boolean => {
  if (!t) return false;
  const raw = t as any;
  if (raw.reversed === true || Boolean(raw.reversalTransactionId)) return true;
  if (raw.id && reversedOriginalIds?.has(String(raw.id))) return true;
  const st = String(raw.status || "").trim().toLowerCase();
  return (
    st === "estornado" ||
    st === "estornada" ||
    st === "reversed" ||
    st === "anulado" ||
    st === "anulada" ||
    st === "cancelled" ||
    st === "cancelado" ||
    st === "cancelada" ||
    st === "rejected"
  );
};

/**
 * Collects the IDs of original transactions that have been reversed by a counter-entry
 * in the provided list — both via explicit ID links (`originalTransactionId`,
 * `reversesTransactionId`, `reversalTransactionId`) and via safe 1-to-1 matching for
 * legacy unlinked `[ESTORNO]` entries whose original document was never stamped as reversed.
 */
export function getReversedOriginalTransactionIds(
  transactionsList: ReadonlyArray<Partial<Transaction> | null | undefined> | null | undefined,
): Set<string> {
  const reversedIds = new Set<string>();
  if (!transactionsList || transactionsList.length === 0) return reversedIds;

  const items = transactionsList.filter((t): t is Partial<Transaction> => Boolean(t));
  const pairedReversalKeys = new Set<string>();
  const pairedOriginalIds = new Set<string>();
  const reversals: Array<{ tx: Partial<Transaction>; key: string; idx: number }> = [];

  items.forEach((tx, idx) => {
    const raw = tx as any;
    const txId = raw.id ? String(raw.id) : "";
    const key = txId || `__idx_${idx}`;

    if (raw.reversalTransactionId) {
      if (txId) {
        reversedIds.add(txId);
        pairedOriginalIds.add(txId);
      }
      pairedReversalKeys.add(String(raw.reversalTransactionId));
    }

    if (isTransactionReversal(tx)) {
      reversals.push({ tx, key, idx });
      const linkedTarget = raw.originalTransactionId || raw.reversesTransactionId;
      if (linkedTarget) {
        const targetId = String(linkedTarget);
        reversedIds.add(targetId);
        pairedOriginalIds.add(targetId);
        pairedReversalKeys.add(key);
      }
    }
  });

  // Pass 2: 1-to-1 fallback for legacy unlinked reversals (no originalTransactionId/reversesTransactionId).
  // Process oldest first; prioritize already-marked originals so a new valid re-entry is never cancelled.
  const unlinkedReversals = reversals
    .filter(({ tx, key }) => {
      if (pairedReversalKeys.has(key)) return false;
      const rawDesc = String((tx as any).description || "").trim();
      // Double-tagged [ESTORNO] [ESTORNO] targets a reversal, not an active operational transaction.
      if (/^\[estorno\]\s*\[estorno\]/i.test(rawDesc)) return false;
      return true;
    })
    .sort((a, b) => {
      const da = normalizeReversalDateYmd(a.tx.date);
      const db = normalizeReversalDateYmd(b.tx.date);
      if (da !== db) return da.localeCompare(db);
      return a.idx - b.idx;
    });

  if (unlinkedReversals.length === 0) return reversedIds;

  const nonReversalCandidates = items.filter((tx) => {
    if (!tx.id || isTransactionReversal(tx)) return false;
    const st = String((tx as any).status || "").trim().toLowerCase();
    return st !== "pending" && st !== "pendente";
  });

  for (const { tx: rev, key: revKey } of unlinkedReversals) {
    const revDir = getTransactionDirection(rev);
    const revAmt = Math.abs(Number(rev.amount) || 0);
    const revDesc = stripReversalDescription(rev.description);
    const revDescNoReason = stripReversalReasonSuffix(revDesc);
    if (!revDir || revAmt <= 0 || revDescNoReason.length < 2) continue;

    const expectedOrigDir = revDir === "income" ? "expense" : "income";
    const revDate = normalizeReversalDateYmd(rev.date);
    const revAccount = rev.accountId || getAccountIdForPaymentMethod(rev.paymentMethod);
    const revPm = String(rev.paymentMethod || "").trim().toLowerCase();

    const matches = nonReversalCandidates
      .map((orig) => {
        const origId = String(orig.id);
        if (pairedOriginalIds.has(origId)) return null;
        if (getTransactionDirection(orig) !== expectedOrigDir) return null;
        const origAmt = Math.abs(Number(orig.amount) || 0);
        if (Math.abs(origAmt - revAmt) > 0.01) return null;

        const origDesc = stripReversalDescription((orig as any).originalDescription || orig.description);
        if (!origDesc) return null;
        const exactMatch = origDesc === revDesc;
        const reasonTrimMatch = !exactMatch && origDesc === revDescNoReason;
        if (!exactMatch && !reasonTrimMatch) return null;

        const origDate = normalizeReversalDateYmd(orig.date);
        const isOnOrBefore = !revDate || !origDate || origDate <= revDate;
        const origAccount = orig.accountId || getAccountIdForPaymentMethod(orig.paymentMethod);
        const origPm = String(orig.paymentMethod || "").trim().toLowerCase();
        const alreadyMarked = isTransactionCancelledOrReversed(orig);
        const dayDiff =
          revDate && origDate
            ? Math.abs(new Date(revDate).getTime() - new Date(origDate).getTime())
            : Number.MAX_SAFE_INTEGER;

        return {
          origId,
          alreadyMarked,
          exactMatch,
          isOnOrBefore,
          sameAccount: origAccount === revAccount,
          samePm: Boolean(revPm && origPm && revPm === origPm),
          dayDiff,
        };
      })
      .filter((m): m is NonNullable<typeof m> => m !== null);

    if (matches.length === 0) continue;

    matches.sort((a, b) => {
      if (a.alreadyMarked !== b.alreadyMarked) return a.alreadyMarked ? -1 : 1;
      if (a.isOnOrBefore !== b.isOnOrBefore) return a.isOnOrBefore ? -1 : 1;
      if (a.exactMatch !== b.exactMatch) return a.exactMatch ? -1 : 1;
      if (a.sameAccount !== b.sameAccount) return a.sameAccount ? -1 : 1;
      if (a.samePm !== b.samePm) return a.samePm ? -1 : 1;
      if (a.dayDiff !== b.dayDiff) return a.dayDiff - b.dayDiff;
      return a.origId.localeCompare(b.origId);
    });

    const best = matches[0];
    pairedOriginalIds.add(best.origId);
    pairedReversalKeys.add(revKey);
    if (!best.alreadyMarked) {
      reversedIds.add(best.origId);
    }
  }

  return reversedIds;
}

export const isValidTransaction = (
  t: Transaction | null | undefined,
  reversedOriginalIds?: ReadonlySet<string>,
): boolean => {
  if (!t) return false;
  // Must check reversal/cancelled flags BEFORE checking missing status:
  // reversal entries created without a status field must never be counted as active expenses/incomes.
  if (isTransactionReversal(t)) return false;
  if (isTransactionCancelledOrReversed(t, reversedOriginalIds)) return false;
  const st = String((t as any).status || "").trim().toLowerCase();
  if (st === "pending" || st === "pendente") return false;
  return true; // Includes valid legacy transactions with undefined status
};

/**
 * Filters a list of transactions to only active, non-pending, non-reversed movements,
 * automatically excluding both reversal counter-entries and their original transactions.
 */
export function filterValidTransactions<T extends Transaction>(
  transactionsList: ReadonlyArray<T | null | undefined> | null | undefined,
  reversedOriginalIds?: ReadonlySet<string>,
): T[] {
  if (!transactionsList || transactionsList.length === 0) return [];
  const ids = reversedOriginalIds ?? getReversedOriginalTransactionIds(transactionsList);
  return transactionsList.filter((t): t is T => Boolean(t && isValidTransaction(t, ids)));
}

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

  filterValidTransactions(transactionsList).forEach((t) => {
    // Ponto de Corte: Se a transação for anterior à data de corte, é ignorada matematicamente
    if (cutoff && t.date < cutoff.cutOffDate) return;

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
      if (resolveInternalTransferDirection(t) === "in") {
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

  // Verificação de fecho diário de caixa / auditoria e estorno
  if (txData.isLockedForAudit) {
    throw new Error("Esta transação já foi trancada para auditoria (fecho diário de caixa concluído) e não pode ter a sua conta reatribuída.");
  }
  if (txData.reversed === true || txData.status === "cancelled" || (txData as any).status === "anulado") {
    throw new Error("Transações estornadas ou anuladas não podem ter a sua conta reatribuída.");
  }

  const amount = Math.abs(txData.amount || 0);
  const txTypeLower = String(txData.type || "").trim().toLowerCase();
  const isIncome = txTypeLower === "income" || txTypeLower === "receita";
  const isExpense = txTypeLower === "expense" || txTypeLower === "despesa";
  const isTransfer = Boolean(txData.isInternalTransfer) || txTypeLower === "transfer_in" || txTypeLower === "transfer_out";

  // Calculate net impact of this transaction on an account balance
  let netDelta = 0;
  if (isTransfer) {
    netDelta = resolveInternalTransferDirection(txData) === "in" ? amount : -amount;
  } else if (isIncome) {
    netDelta = amount;
  } else if (isExpense) {
    netDelta = -amount;
  } else {
    throw new Error(
      `Tipo de transação inválido ou ausente ('${txData.type ?? ""}'). Não é possível reatribuir a conta automaticamente.`,
    );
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

