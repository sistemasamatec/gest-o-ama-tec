import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from "firebase/firestore";
import { executeInternalAccountTransfer, recoverCashReconciliationSession } from "../financialAccounts";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";

const projectId = "demo-amatec-cash-reconciliation";
const firebaseConfig = JSON.parse(readFileSync("firebase.json", "utf8"));
const appFirebaseConfig = JSON.parse(readFileSync("firebase-applet-config.json", "utf8"));
const configuredDatabaseId = firebaseConfig.firestore?.[0]?.database;
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  expect(configuredDatabaseId).toBe(appFirebaseConfig.firestoreDatabaseId);
  expect(configuredDatabaseId).not.toBe("(default)");
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: "127.0.0.1",
      port: 8080,
      rules: readFileSync("firestore.rules", "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all([
      setDoc(doc(db, "users/cashier-1"), { companyId: "amatec", role: "caixa" }),
      setDoc(doc(db, "users/finance-1"), { companyId: "amatec", role: "financeiro" }),
      setDoc(doc(db, "users/attendant-1"), { companyId: "amatec", role: "atendente" }),
      setDoc(doc(db, "users/technician-1"), { companyId: "amatec", role: "tecnico" }),
      setDoc(doc(db, "transactions/tx-1"), {
        companyId: "amatec",
        accountId: "cash-main",
        amount: 25000,
        status: "completed",
      }),
      setDoc(doc(db, "cash_reconciliations/rec-1"), {
        companyId: "amatec",
        accountId: "cash-main",
        status: "open",
        expectedCashBalance: 25000,
      }),
    ]);
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe("Firestore rules — fecho de caixa", () => {
  it("permite ao caixa bloquear movimento apenas com os campos de auditoria autorizados", async () => {
    const db = testEnv.authenticatedContext("cashier-1").firestore();
    await assertSucceeds(updateDoc(doc(db, "transactions/tx-1"), {
      isLockedForAudit: true,
      reconciledSessionId: "rec-1",
      reconciledAt: "2026-12-15T00:00:00.000Z",
    }));
  });

  it("permite ao financeiro concluir uma sessão aberta com os totais auditados", async () => {
    const db = testEnv.authenticatedContext("finance-1").firestore();
    await assertSucceeds(updateDoc(doc(db, "cash_reconciliations/rec-1"), {
      status: "closed",
      openingBalance: 10000,
      totalCashIncome: 15000,
      totalCashExpenses: 0,
      totalTransfersIn: 0,
      totalTransfersOut: 0,
      updatedAt: "2026-12-15T00:00:00.000Z",
      reviewedBy: "finance-1",
      reviewedAt: "2026-12-15T00:00:00.000Z",
      recoveredAt: "2026-12-15T00:00:00.000Z",
      recoveredBy: "finance-1",
      recoveredByUid: "finance-1",
      recoveredTransactions: 1,
    }));
  });

  it("impede alterações financeiras fora da lista autorizada e impede atendente de reservar chave", async () => {
    const cashierDb = testEnv.authenticatedContext("cashier-1").firestore();
    await assertFails(updateDoc(doc(cashierDb, "transactions/tx-1"), { amount: 1 }));

    const attendantDb = testEnv.authenticatedContext("attendant-1").firestore();
    await assertFails(setDoc(doc(attendantDb, "cash_reconciliation_keys/lock-1"), {
      companyId: "amatec",
      accountId: "cash-main",
      branchId: null,
      closingDate: "2026-12-15",
      sessionId: "rec-1",
    }));
  });


  it("restringe a criação de movimentos financeiros a perfis autorizados", async () => {
    const cashierDb = testEnv.authenticatedContext("cashier-1").firestore();
    await assertSucceeds(setDoc(doc(cashierDb, "transactions/tx-cashier-created"), {
      companyId: "amatec", type: "income", amount: 1000, status: "completed",
    }));

    const financeDb = testEnv.authenticatedContext("finance-1").firestore();
    await assertSucceeds(setDoc(doc(financeDb, "transactions/tx-finance-created"), {
      companyId: "amatec", type: "expense", amount: 500, status: "completed",
    }));

    const attendantDb = testEnv.authenticatedContext("attendant-1").firestore();
    await assertFails(setDoc(doc(attendantDb, "transactions/tx-attendant-created"), {
      companyId: "amatec", type: "income", amount: 1000, status: "completed",
    }));

    const technicianDb = testEnv.authenticatedContext("technician-1").firestore();
    await assertFails(setDoc(doc(technicianDb, "transactions/tx-technician-created"), {
      companyId: "amatec", type: "expense", amount: 500, status: "completed",
    }));
  });

  it("permite ao financeiro guardar uma conciliação bancária e linhas imutáveis", async () => {
    const db = testEnv.authenticatedContext("finance-1").firestore();
    await assertSucceeds(setDoc(doc(db, "bank_reconciliations/bankrec-1"), {
      companyId: "amatec", accountId: "bank-main", accountName: "BAI",
      bankName: "BAI Directo", fileName: "extrato.csv", fileHash: "hash-001",
      statementOpeningBalance: 0, statementBalance: 15000, statementMovementTotal: 15000,
      statementArithmeticDifference: 0, periodStartDate: "2026-12-15", periodEndDate: "2026-12-15",
      systemBalance: 15000, ledgerBalanceAtEnd: 15000, ledgerDifference: 0, balanceDifference: 0,
      totalLines: 1, matchedLines: 1, unmatchedLines: 0, ambiguousLines: 0,
      status: "processing", createdAt: new Date(), createdByUid: "finance-1",
      createdByName: "Financeiro",
    }));
    await assertSucceeds(setDoc(doc(db, "bank_reconciliations/bankrec-1/lines/000001"), {
      lineNumber: 1, date: "2026-12-15", description: "Recebimento", amount: 15000,
      status: "conciliado", suggestion: "Correspondência", reason: "",
      matchedTransactionId: "tx-1", matchedTransactionDescription: "Recebimento",
      candidateTransactionIds: [],
    }));
    await assertSucceeds(updateDoc(doc(db, "bank_reconciliations/bankrec-1"), {
      status: "saved", savedAt: new Date(),
    }));
    await assertFails(updateDoc(doc(db, "bank_reconciliations/bankrec-1/lines/000001"), {
      amount: 1,
    }));
    await assertFails(deleteDoc(doc(db, "bank_reconciliations/bankrec-1")));
    const history = await assertSucceeds(getDocs(query(collection(db, "bank_reconciliations"), where("companyId", "==", "amatec"))));
    expect(history.size).toBe(1);
  });

  it("impede atendimento de listar conciliações bancárias", async () => {
    const db = testEnv.authenticatedContext("attendant-1").firestore();
    await assertFails(getDocs(query(collection(db, "bank_reconciliations"), where("companyId", "==", "amatec"))));
  });

  it("impede atendimento de criar conciliações bancárias", async () => {
    const db = testEnv.authenticatedContext("attendant-1").firestore();
    await assertFails(setDoc(doc(db, "bank_reconciliations/forbidden"), {
      companyId: "amatec", accountId: "bank-main", accountName: "BAI",
      bankName: "BAI", fileName: "extrato.csv", fileHash: "hash-002",
      statementBalance: 0, systemBalance: 0, balanceDifference: 0,
      totalLines: 0, matchedLines: 0, unmatchedLines: 0, ambiguousLines: 0,
      status: "processing", createdAt: new Date(), createdByUid: "attendant-1",
      createdByName: "Atendimento",
    }));
  });

  it("impede utilizadores não autenticados de consultar sessões de fecho", async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(setDoc(doc(db, "cash_reconciliations/unauthorized"), {
      companyId: "amatec",
      accountId: "cash-main",
      status: "closed",
    }));
  });
});


describe("Acesso à chave idempotente de transferência", () => {
  it("permite ao financeiro consultar uma chave ainda inexistente sem abrir listagem a perfis não financeiros", async () => {
    const financeDb = testEnv.authenticatedContext("finance-1").firestore();
    const missing = await getDoc(doc(financeDb, "account_transfers/not-created-yet"));
    expect(missing.exists()).toBe(false);

    const attendantDb = testEnv.authenticatedContext("attendant-1").firestore();
    await assertFails(getDoc(doc(attendantDb, "account_transfers/not-created-yet")));
  });
});

describe("Transferências idempotentes — Firestore Emulator", () => {
  it("duas submissões simultâneas com a mesma chave criam apenas dois movimentos e atualizam saldos uma vez", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await Promise.all([
        setDoc(doc(db, "financial_accounts/source"), {
          companyId: "amatec", currentBalance: 100000, status: "active",
        }),
        setDoc(doc(db, "financial_accounts/destination"), {
          companyId: "amatec", currentBalance: 0, status: "active",
        }),
      ]);
    });

    const db = testEnv.authenticatedContext("finance-1").firestore();
    const payload = {
      idempotencyKey: "idem-transfer-concurrent-001",
      sourceAccountId: "source",
      sourceAccountName: "Conta de Origem",
      destinationAccountId: "destination",
      destinationAccountName: "Conta de Destino",
      amount: 10000,
      reason: "Teste de idempotência",
      userId: "finance-1",
      userName: "Financeiro",
    };

    const results = await Promise.all([
      executeInternalAccountTransfer(db, payload),
      executeInternalAccountTransfer(db, payload),
    ]);

    expect(results[0].id).toBe(results[1].id);
    const movements = await getDocs(query(
      collection(db, "transactions"),
      where("idempotencyKey", "==", payload.idempotencyKey),
    ));
    expect(movements.size).toBe(2);

    const source = await getDoc(doc(db, "financial_accounts/source"));
    const destination = await getDoc(doc(db, "financial_accounts/destination"));
    expect(source.data()?.currentBalance).toBe(90000);
    expect(destination.data()?.currentBalance).toBe(10000);
  });

  it("rejeita reutilizar a mesma chave com dados diferentes sem criar novos movimentos", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await Promise.all([
        setDoc(doc(db, "financial_accounts/source"), {
          companyId: "amatec", currentBalance: 100000, status: "active",
        }),
        setDoc(doc(db, "financial_accounts/destination"), {
          companyId: "amatec", currentBalance: 0, status: "active",
        }),
      ]);
    });

    const db = testEnv.authenticatedContext("finance-1").firestore();
    const payload = {
      idempotencyKey: "idem-transfer-payload-002",
      sourceAccountId: "source",
      sourceAccountName: "Conta de Origem",
      destinationAccountId: "destination",
      destinationAccountName: "Conta de Destino",
      amount: 10000,
      reason: "Teste de colisão",
      userId: "finance-1",
      userName: "Financeiro",
    };
    await executeInternalAccountTransfer(db, payload);
    await expect(executeInternalAccountTransfer(db, {
      ...payload,
      amount: 20000,
    })).rejects.toThrow("já foi utilizada com outros dados");

    const movements = await getDocs(query(
      collection(db, "transactions"),
      where("idempotencyKey", "==", payload.idempotencyKey),
    ));
    expect(movements.size).toBe(2);
  });
});

describe("Recuperação real de fechos — Firestore Emulator", () => {
  const lockId = "amatec__principal__cash-main__2026-12-15";

  async function seedOpenSession() {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, "cash_reconciliations/rec-1"), {
        companyId: "amatec",
        accountId: "cash-main",
        branchId: null,
        closingDate: "2026-12-15",
        status: "open",
        requestedFinalStatus: "closed",
        expectedCashBalance: 25000,
        openingBalance: 25000,
      });
      await setDoc(doc(db, `cash_reconciliation_keys/${lockId}`), {
        companyId: "amatec",
        accountId: "cash-main",
        branchId: null,
        closingDate: "2026-12-15",
        sessionId: "rec-1",
      });
      await setDoc(doc(db, "transactions/tx-1"), {
        companyId: "amatec",
        accountId: "cash-main",
        date: "2026-12-15",
        type: "income",
        amount: 25000,
        status: "completed",
      });
    });
  }

  it("recupera todos os movimentos e uma repetição devolve o mesmo resultado persistido", async () => {
    await seedOpenSession();
    const db = testEnv.authenticatedContext("finance-1").firestore();
    const first = await recoverCashReconciliationSession(db, "rec-1", { uid: "finance-1", displayName: "Financeiro" });
    const repeated = await recoverCashReconciliationSession(db, "rec-1", { uid: "finance-1", displayName: "Financeiro" });

    expect(first).toEqual({ recoveredTransactions: 1, status: "closed" });
    expect(repeated).toEqual(first);
    const tx = await getDoc(doc(db, "transactions/tx-1"));
    const session = await getDoc(doc(db, "cash_reconciliations/rec-1"));
    expect(tx.data()?.reconciledSessionId).toBe("rec-1");
    expect(session.data()?.status).toBe("closed");
    expect(session.data()?.recoveredTransactions).toBe(1);
  });

  it("não conclui a sessão nem altera movimento que pertence a outra sessão", async () => {
    await seedOpenSession();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await updateDoc(doc(context.firestore(), "transactions/tx-1"), {
        isLockedForAudit: true,
        reconciledSessionId: "another-session",
      });
    });
    const db = testEnv.authenticatedContext("finance-1").firestore();
    await expect(recoverCashReconciliationSession(db, "rec-1", { uid: "finance-1" }))
      .rejects.toThrow("já está bloqueado por outra sessão");
    const session = await getDoc(doc(db, "cash_reconciliations/rec-1"));
    const tx = await getDoc(doc(db, "transactions/tx-1"));
    expect(session.data()?.status).toBe("open");
    expect(tx.data()?.reconciledSessionId).toBe("another-session");
  });

  it("preserva os 450 primeiros bloqueios e mantém a sessão aberta quando o lote seguinte falha", async () => {
    await seedOpenSession();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      const writes = [];
      for (let i = 0; i < 450; i++) {
        writes.push(setDoc(doc(db, `transactions/tx-${String(i).padStart(3, "0")}`), {
          companyId: "amatec", accountId: "cash-main", date: "2026-12-15",
          type: "income", amount: 100, status: "completed",
        }));
      }
      writes.push(setDoc(doc(db, "transactions/tx-450"), {
        companyId: "amatec", accountId: "cash-main", date: "2026-12-15",
        type: "income", amount: 100, status: "completed",
        isLockedForAudit: true, reconciledSessionId: "foreign-session",
      }));
      await Promise.all(writes);
    });
    const db = testEnv.authenticatedContext("finance-1").firestore();
    await expect(recoverCashReconciliationSession(db, "rec-1", { uid: "finance-1" }))
      .rejects.toThrow("já está bloqueado por outra sessão");
    const firstBatchDoc = await getDoc(doc(db, "transactions/tx-000"));
    const foreignDoc = await getDoc(doc(db, "transactions/tx-450"));
    const session = await getDoc(doc(db, "cash_reconciliations/rec-1"));
    expect(firstBatchDoc.data()?.reconciledSessionId).toBe("rec-1");
    expect(foreignDoc.data()?.reconciledSessionId).toBe("foreign-session");
    expect(session.data()?.status).toBe("open");
  });

  it("duas recuperações simultâneas convergem para o mesmo resultado gravado", async () => {
    await seedOpenSession();
    const db = testEnv.authenticatedContext("finance-1").firestore();
    const results = await Promise.all([
      recoverCashReconciliationSession(db, "rec-1", { uid: "finance-1" }),
      recoverCashReconciliationSession(db, "rec-1", { uid: "finance-1" }),
    ]);
    expect(results).toEqual([
      { recoveredTransactions: 1, status: "closed" },
      { recoveredTransactions: 1, status: "closed" },
    ]);
    const session = await getDoc(doc(db, "cash_reconciliations/rec-1"));
    expect(session.data()?.status).toBe("closed");
    expect(session.data()?.recoveredTransactions).toBe(1);
  });
});
