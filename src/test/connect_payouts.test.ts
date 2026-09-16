import "./setupPolyfills.ts";
import assert from "assert";
import {
  ConnectPayout,
  ConnectCommission,
  ConnectPartner,
  ConnectPayoutStatus,
  ConnectPayoutMethod,
  AppUser,
} from "../types.ts";

console.log("==================================================");
console.log("   TESTES AUTOMATIZADOS: AMA TEC CONNECT PAYOUTS");
console.log("==================================================\n");

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    console.log(`▶ Testando: ${name}...`);
    const res = fn();
    if (res && typeof (res as any).then === "function") {
      (res as any)
        .then(() => {
          console.log(`🟢 PASSED: ${name}\n`);
          passed++;
        })
        .catch((err: any) => {
          console.error(`🔴 FAILED: ${name}`);
          console.error(`   Erro: ${err.message || err}\n`);
          failed++;
        });
    } else {
      console.log(`🟢 PASSED: ${name}\n`);
      passed++;
    }
  } catch (err: any) {
    console.error(`🔴 FAILED: ${name}`);
    console.error(`   Erro: ${err.message || err}\n`);
    failed++;
  }
}

// In-Memory Simulation Store
const mockCommissions: ConnectCommission[] = [
  {
    id: "comm_1",
    partnerId: "partner_solar_1",
    partnerName: "SolTec Lda",
    dealValue: 500000,
    commissionRate: 10,
    amountDue: 50000,
    status: "pendente",
    createdAt: { seconds: 1700000000 } as any,
  },
  {
    id: "comm_2",
    partnerId: "partner_solar_1",
    partnerName: "SolTec Lda",
    dealValue: 300000,
    commissionRate: 10,
    amountDue: 30000,
    status: "pendente",
    createdAt: { seconds: 1700000100 } as any,
  },
  {
    id: "comm_3",
    partnerId: "partner_solar_1",
    partnerName: "SolTec Lda",
    dealValue: 200000,
    commissionRate: 10,
    amountDue: 20000,
    status: "pendente",
    createdAt: { seconds: 1700000200 } as any,
  },
  {
    id: "comm_4",
    partnerId: "partner_other_2",
    partnerName: "Outro Parceiro",
    dealValue: 100000,
    commissionRate: 5,
    amountDue: 5000,
    status: "pendente",
    createdAt: { seconds: 1700000300 } as any,
  },
];

const mockPayouts: ConnectPayout[] = [];

// Helper: Filter eligible pending commissions for partner
function getEligiblePendingCommissions(partnerId: string, store: ConnectCommission[]) {
  return store.filter(
    (c) => c.partnerId === partnerId && c.status === "pendente" && (!c.payoutId || c.payoutId === "")
  );
}

// Helper: Generate Payout (Atomic Batch Simulation)
function createPendingPayout(
  partnerId: string,
  partnerName: string,
  selectedCommissionIds: string[],
  method: ConnectPayoutMethod,
  notes?: string
): ConnectPayout {
  if (selectedCommissionIds.length === 0) {
    throw new Error("Pelo menos uma comissão deve ser selecionada.");
  }

  // Verify none of the selected commissions are already assigned to a payout
  for (const id of selectedCommissionIds) {
    const comm = mockCommissions.find((c) => c.id === id);
    if (!comm) throw new Error(`Comissão ${id} não encontrada.`);
    if (comm.payoutId) throw new Error(`Comissão ${id} já está alocada a outro payout.`);
    if (comm.status !== "pendente") throw new Error(`Comissão ${id} não está pendente.`);
  }

  const selectedComms = mockCommissions.filter((c) => selectedCommissionIds.includes(c.id));
  const totalAmount = selectedComms.reduce((sum, c) => sum + c.amountDue, 0);

  const payoutId = `payout_${Date.now()}`;
  const newPayout: ConnectPayout = {
    id: payoutId,
    partnerId,
    partnerName,
    companyId: "amatec",
    commissionIds: selectedCommissionIds,
    amount: totalAmount,
    method,
    status: "pendente",
    notes,
    createdAt: { seconds: Math.floor(Date.now() / 1000) } as any,
    updatedAt: { seconds: Math.floor(Date.now() / 1000) } as any,
  };

  // Atomic update: assign payoutId to selected commissions
  for (const comm of selectedComms) {
    comm.payoutId = payoutId;
  }

  mockPayouts.push(newPayout);
  return newPayout;
}

// Helper: Confirm Payout (Atomic Transition Simulation)
function confirmPayout(
  payoutId: string,
  proofUrl: string,
  staffUser: Partial<AppUser>
): ConnectPayout {
  const payout = mockPayouts.find((p) => p.id === payoutId);
  if (!payout) throw new Error("Payout não encontrado.");
  if (payout.status === "pago") throw new Error("Payout já se encontra liquidado/pago.");

  if (!proofUrl || proofUrl.trim().length === 0) {
    throw new Error("Comprovativo de pagamento é obrigatório.");
  }

  const staffIdentifier = staffUser.name || staffUser.email || "Staff";
  const now = { seconds: Math.floor(Date.now() / 1000) } as any;

  // 1. Update payout
  payout.status = "pago";
  payout.proofUrl = proofUrl;
  payout.paidBy = staffIdentifier;
  payout.paidAt = now;
  payout.updatedAt = now;

  // 2. Atomically update commissions
  for (const commId of payout.commissionIds) {
    const comm = mockCommissions.find((c) => c.id === commId);
    if (comm) {
      comm.status = "pago";
      comm.paidAt = now;
      comm.payoutId = payout.id;
      comm.updatedAt = now;
    }
  }

  return payout;
}

// Helper: Cancel Pending Payout
function cancelPendingPayout(payoutId: string) {
  const index = mockPayouts.findIndex((p) => p.id === payoutId);
  if (index === -1) throw new Error("Payout não encontrado.");
  const payout = mockPayouts[index];
  if (payout.status === "pago") {
    throw new Error("Não é permitido cancelar um payout já liquidado.");
  }

  // Release commissions
  for (const commId of payout.commissionIds) {
    const comm = mockCommissions.find((c) => c.id === commId);
    if (comm) {
      comm.payoutId = null;
    }
  }

  mockPayouts.splice(index, 1);
}

// ── TESTES ──────────────────────────────────────

runTest("1. Cálculo correto do somatório de comissões selecionadas", () => {
  const eligible = getEligiblePendingCommissions("partner_solar_1", mockCommissions);
  assert.strictEqual(eligible.length, 3);

  const selectedIds = ["comm_1", "comm_2"];
  const total = eligible
    .filter((c) => selectedIds.includes(c.id))
    .reduce((sum, c) => sum + c.amountDue, 0);

  assert.strictEqual(total, 80000, "Soma de 50000 + 30000 deve ser 80000 Kz");
});

runTest("2. Criação atómica de Payout Pendente e alocação de payoutId", () => {
  const payout = createPendingPayout(
    "partner_solar_1",
    "SolTec Lda",
    ["comm_1", "comm_2"],
    "transferencia",
    "Lote semanal"
  );

  assert.strictEqual(payout.status, "pendente");
  assert.strictEqual(payout.amount, 80000);
  assert.strictEqual(payout.commissionIds.length, 2);

  // Check commissions have payoutId assigned
  const comm1 = mockCommissions.find((c) => c.id === "comm_1");
  const comm2 = mockCommissions.find((c) => c.id === "comm_2");
  const comm3 = mockCommissions.find((c) => c.id === "comm_3");

  assert.strictEqual(comm1?.payoutId, payout.id);
  assert.strictEqual(comm2?.payoutId, payout.id);
  assert.strictEqual(comm3?.payoutId, undefined); // Unselected remains unassigned
});

runTest("3. Prevenção de double-payout (comissão alocada não fica elegível para novo payout)", () => {
  const eligibleAfter = getEligiblePendingCommissions("partner_solar_1", mockCommissions);
  assert.strictEqual(eligibleAfter.length, 1, "Apenas comm_3 deve estar elegível agora");
  assert.strictEqual(eligibleAfter[0].id, "comm_3");

  // Attempting to create payout with comm_1 again must throw
  assert.throws(() => {
    createPendingPayout("partner_solar_1", "SolTec Lda", ["comm_1"], "multicaixa");
  }, /já está alocada a outro payout/);
});

runTest("4. Obrigatoriedade de comprovativo ao confirmar pagamento", () => {
  const currentPayout = mockPayouts[0];
  assert.ok(currentPayout);

  assert.throws(() => {
    confirmPayout(currentPayout.id!, "", { name: "Admin Test" });
  }, /Comprovativo de pagamento é obrigatório/);
});

runTest("5. Transição atómica ao confirmar pagamento (Payout -> pago, Comissões -> pago)", () => {
  const currentPayout = mockPayouts[0];
  const proofUrl = "https://firebasestorage.googleapis.com/v0/b/payouts/proof.pdf";
  const staff = { name: "Carlos Gerente", email: "carlos@amatec.ao" };

  const confirmed = confirmPayout(currentPayout.id!, proofUrl, staff);

  assert.strictEqual(confirmed.status, "pago");
  assert.strictEqual(confirmed.proofUrl, proofUrl);
  assert.strictEqual(confirmed.paidBy, "Carlos Gerente");
  assert.ok(confirmed.paidAt);

  // Check atomic update of commissions
  const comm1 = mockCommissions.find((c) => c.id === "comm_1");
  const comm2 = mockCommissions.find((c) => c.id === "comm_2");

  assert.strictEqual(comm1?.status, "pago");
  assert.strictEqual(comm2?.status, "pago");
  assert.ok(comm1?.paidAt);
  assert.ok(comm2?.paidAt);
});

runTest("6. Imutabilidade / Proibição de reverter payout liquidado para pendente", () => {
  const currentPayout = mockPayouts[0];
  assert.throws(() => {
    confirmPayout(currentPayout.id!, "any_url", { name: "Admin" });
  }, /Payout já se encontra liquidado\/pago/);

  assert.throws(() => {
    cancelPendingPayout(currentPayout.id!);
  }, /Não é permitido cancelar um payout já liquidado/);
});

runTest("7. Cancelamento de Payout Pendente liberta comissões para nova seleção", () => {
  // Create payout for comm_3
  const payout2 = createPendingPayout(
    "partner_solar_1",
    "SolTec Lda",
    ["comm_3"],
    "dinheiro"
  );

  const comm3Before = mockCommissions.find((c) => c.id === "comm_3");
  assert.strictEqual(comm3Before?.payoutId, payout2.id);

  // Cancel pending payout
  cancelPendingPayout(payout2.id!);

  const comm3After = mockCommissions.find((c) => c.id === "comm_3");
  assert.strictEqual(comm3After?.payoutId, null);

  const eligibleNow = getEligiblePendingCommissions("partner_solar_1", mockCommissions);
  assert.strictEqual(eligibleNow.length, 1);
  assert.strictEqual(eligibleNow[0].id, "comm_3");
});

console.log(`\n==================================================`);
console.log(`RESUMO DOS TESTES: ${passed} Passaram, ${failed} Falharam`);
console.log(`==================================================`);

if (failed > 0) {
  process.exit(1);
}
