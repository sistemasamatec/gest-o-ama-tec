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

  const isIncome = type === "income" || type === "receita" ||
    (!(type === "expense" || type === "despesa") && Number(original.amount) > 0);

  return {
    reversalType: isIncome ? "expense" : "income",
    amount,
    accountBalanceDelta: isIncome ? -amount : amount,
  };
}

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
  const transferId = `trf_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const amt = Math.abs(transferPayload.amount);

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

  // Commit the 3 operations atomically (all-or-nothing)
  await batch.commit();

  // Update account balances post-commit (debit source, credit destination)
  await Promise.all([
    updateFinancialAccountBalance(db, transferPayload.sourceAccountId, -amt),
    updateFinancialAccountBalance(db, transferPayload.destinationAccountId, amt),
  ]);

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
 * Returns true if the transaction is an automatic/accounting reversal counter-entry.
 */
export const isTransactionReversal = (
  t: Partial<Transaction> | null | undefined,
): boolean => {
  if (!t) return false;
  const raw = t as any;
  if (raw.isReversal === true) return true;
  if (raw.originalTransactionId || raw.reversesTransactionId) return true;
  const cat = String(raw.category || "").trim().toLowerCase();
  const desc = String(raw.description || "").trim();
  if (cat === "estorno" && /^\[estorno\]/i.test(desc)) return true;
  return false;
};

/**
 * Returns true if the transaction was cancelled, annulled, rejected, or reversed.
 */
export const isTransactionCancelledOrReversed = (
  t: Partial<Transaction> | null | undefined,
): boolean => {
  if (!t) return false;
  const raw = t as any;
  if (raw.reversed === true || Boolean(raw.reversalTransactionId)) return true;
  const st = String(raw.status || "").trim().toLowerCase();
  return (
    st === "estornado" ||
    st === "anulado" ||
    st === "cancelled" ||
    st === "cancelado" ||
    st === "rejected"
  );
};

export const isValidTransaction = (t: Transaction | null | undefined): boolean => {
  if (!t) return false;
  // Must check reversal/cancelled flags BEFORE checking missing status:
  // reversal entries created without a status field must never be counted as active expenses/incomes.
  if (isTransactionReversal(t)) return false;
  if (isTransactionCancelledOrReversed(t)) return false;
  const st = String((t as any).status || "").trim().toLowerCase();
  if (st === "pending" || st === "pendente") return false;
  return true; // Includes valid legacy transactions with undefined status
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

  transactionsList.filter(isValidTransaction).forEach((t) => {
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

