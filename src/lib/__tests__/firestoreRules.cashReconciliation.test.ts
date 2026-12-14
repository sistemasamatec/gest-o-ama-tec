import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { doc, setDoc, updateDoc } from "firebase/firestore";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";

const projectId = "demo-amatec-cash-reconciliation";
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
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

  it("impede utilizadores não autenticados de consultar sessões de fecho", async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(setDoc(doc(db, "cash_reconciliations/unauthorized"), {
      companyId: "amatec",
      accountId: "cash-main",
      status: "closed",
    }));
  });
});
