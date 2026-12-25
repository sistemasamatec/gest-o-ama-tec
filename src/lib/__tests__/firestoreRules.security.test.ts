import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";

const projectId = "demo-amatec-security-rules";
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
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await Promise.all([
      setDoc(doc(db, "users/admin-1"), {
        companyId: "amatec",
        role: "admin",
        status: "active",
      }),
      setDoc(doc(db, "users/manager-1"), {
        companyId: "amatec",
        role: "gerente",
        status: "active",
      }),
      setDoc(doc(db, "users/hr-1"), {
        companyId: "amatec",
        role: "rh",
        status: "active",
      }),
      setDoc(doc(db, "users/finance-1"), {
        companyId: "amatec",
        role: "financeiro",
        status: "active",
      }),
      setDoc(doc(db, "users/cashier-1"), {
        companyId: "amatec",
        role: "caixa",
        status: "active",
      }),
      setDoc(doc(db, "users/tech-1"), {
        companyId: "amatec",
        role: "tecnico",
        status: "active",
      }),
      setDoc(doc(db, "users/attendant-1"), {
        companyId: "amatec",
        role: "atendente",
        status: "active",
      }),
      setDoc(doc(db, "users/pending-1"), {
        companyId: "amatec",
        role: "pending",
        status: "pending",
      }),
      setDoc(doc(db, "clients/client-1"), {
        companyId: "amatec",
        name: "Cliente Teste",
      }),
      setDoc(doc(db, "invites/inv-1"), {
        companyId: "amatec",
        email: "novo@amatec.ao",
        role: "tecnico",
        token: "abcdef0123456789abcdef0123456789abcdef0123456789",
        status: "pending",
        expiresAt: "2099-01-01T00:00:00.000Z",
      }),
      setDoc(doc(db, "invoices/inv-draft"), {
        companyId: "amatec",
        status: "rascunho",
        locked: false,
      }),
      setDoc(doc(db, "invoices/inv-hashed-unlocked"), {
        companyId: "amatec",
        status: "emitida",
        locked: false,
        hash: "HASH_RSA_ASSINADO_123",
      }),
      setDoc(doc(db, "invoices/inv-locked"), {
        companyId: "amatec",
        status: "emitida",
        locked: true,
        isLockedForAudit: true,
        hash: "HASH_RSA_LOCKED_456",
      }),
      setDoc(doc(db, "invoices/inv-old-cancelled"), {
        companyId: "amatec",
        status: "anulado",
        locked: true,
        hash: "HASH_OLD_789",
      }),
    ]);
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe("Firestore rules — notifications (payloads reais + bloqueios)", () => {
  const now = "2026-12-24T12:00:00.000Z";

  it("permite os 5 payloads públicos/suporte reais (copiados do código)", async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();

    // 1. PublicBookingPage.tsx:290
    await assertSucceeds(
      addDoc(collection(anonDb, "notifications"), {
        title: "Novo Agendamento Online: João Silva",
        message: "Reparação solicitada para 2026-12-30 (09:00). Canal: web.",
        type: "booking",
        category: "booking",
        targetRole: "admin",
        createdAt: now,
        read: false,
        source: "web",
      }),
    );

    // 2. ServiceRequestForm.tsx:131
    await assertSucceeds(
      addDoc(collection(anonDb, "notifications"), {
        title: "Novo Pedido de Serviço",
        message: "O cliente João Silva solicitou assistência técnica para Informática (Reparação).",
        type: "service_request",
        targetRoles: ["admin", "gerente", "tecnico"],
        targetId: "req-123",
        read: false,
        createdAt: now,
      }),
    );

    // 3. EquipmentPurchaseForm.tsx:95
    await assertSucceeds(
      addDoc(collection(anonDb, "notifications"), {
        title: "Novo Pedido de Cotação / Compra",
        message: "João Silva solicitou orçamento para a compra de: Laptop Dell.",
        type: "equipment_purchase",
        targetRoles: ["admin", "gerente", "vendedor"],
        targetId: "req-456",
        read: false,
        createdAt: now,
      }),
    );

    // 4. PublicConnectPage.tsx:194
    await assertSucceeds(
      addDoc(collection(anonDb, "notifications"), {
        title: "Novo Lead no Ama Tec 365",
        message: "O visitante João Silva solicitou o serviço (Electricidade) em Luanda.",
        type: "connect_inquiry",
        targetRoles: ["admin", "gerente", "vendedor"],
        createdAt: now,
        read: false,
      }),
    );

    // 5. SupportTicketsView.tsx:134 (como cliente do Portal)
    const portalDb = testEnv
      .authenticatedContext("client-uid-1", { isClientPortal: true, clientId: "client-1" })
      .firestore();
    await assertSucceeds(
      addDoc(collection(portalDb, "notifications"), {
        companyId: "amatec",
        title: "Novo Ticket de Suporte (SUP-2026/0001)",
        message: "Cliente Teste abriu ticket [Dúvida sobre Orçamento]: Preciso de apoio...",
        type: "support_ticket",
        targetRoles: ["admin", "gerente", "tecnico"],
        targetId: "sup-123",
        read: false,
        createdAt: now,
      }),
    );
  });

  it("permite os 2 payloads autenticados reais do ClientPortalView (payment_proof e negotiation_proposal)", async () => {
    const portalDb = testEnv
      .authenticatedContext("client-uid-1", { isClientPortal: true, clientId: "client-1" })
      .firestore();

    // 6. ClientPortalView.tsx:1479
    await assertSucceeds(
      addDoc(collection(portalDb, "notifications"), {
        companyId: "amatec",
        title: "Novo comprovativo de pagamento recebido",
        description: "Cliente Cliente Teste enviou comprovativo de Kz 50.000 para OS OS-001 via TRANSFERENCIA",
        type: "payment_proof",
        osId: "os-001",
        osNumber: "OS-001",
        clientId: "client-1",
        clientName: "Cliente Teste",
        paymentAmount: 50000,
        paymentMethod: "transferencia",
        createdAt: now,
        read: false,
        targetRoles: ["admin", "gerente", "financeiro"],
      }),
    );

    // 7. ClientPortalView.tsx:1250
    await assertSucceeds(
      addDoc(collection(portalDb, "notifications"), {
        companyId: "amatec",
        title: "Nova proposta de negociação recebida",
        description: "Cliente Cliente Teste enviou proposta para OS OS-001: Kz 40.000 (Motivo: Orçamento)",
        type: "negotiation_proposal",
        osId: "os-001",
        osNumber: "OS-001",
        clientId: "client-1",
        clientName: "Cliente Teste",
        originalBudget: 50000,
        suggestedBudget: 40000,
        reason: "Orçamento",
        createdAt: now,
        read: false,
        targetRoles: ["admin", "gerente"],
      }),
    );
  });

  it("rejeita anónimo com targetRoles ['client'], targetRole 'client', tipos removidos e tamanhos excessivos", async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();

    await assertFails(
      addDoc(collection(anonDb, "notifications"), {
        title: "Pedido de pagamento falso",
        message: "Transfira já",
        type: "booking",
        targetRoles: ["client"],
        createdAt: now,
        read: false,
      }),
    );

    await assertFails(
      addDoc(collection(anonDb, "notifications"), {
        title: "Aviso falso",
        message: "Pague agora",
        type: "booking",
        targetRole: "client",
        createdAt: now,
        read: false,
      }),
    );

    await assertFails(
      addDoc(collection(anonDb, "notifications"), {
        title: "Teste",
        message: "Msg",
        type: "portal_update",
        targetRoles: ["admin"],
        createdAt: now,
        read: false,
      }),
    );

    await assertFails(
      addDoc(collection(anonDb, "notifications"), {
        title: "Teste",
        message: "Msg",
        type: "client_message",
        targetRoles: ["admin"],
        createdAt: now,
        read: false,
      }),
    );

    await assertFails(
      addDoc(collection(anonDb, "notifications"), {
        title: "A".repeat(161),
        message: "Msg",
        type: "booking",
        targetRole: "admin",
        createdAt: now,
        read: false,
      }),
    );

    await assertFails(
      addDoc(collection(anonDb, "notifications"), {
        title: "Falso payment proof",
        description: "Spoof",
        type: "payment_proof",
        clientId: "client-1",
        paymentAmount: 99999,
        paymentMethod: "transferencia",
        targetRoles: ["admin", "gerente", "financeiro"],
        createdAt: now,
        read: false,
      }),
    );
  });
});

describe("Firestore rules — users, pending e invites", () => {
  it("permite auto-registo apenas como pending e bloqueia escalada de privilégios", async () => {
    const newDb = testEnv.authenticatedContext("new-user-1").firestore();

    await assertSucceeds(
      setDoc(doc(newDb, "users/new-user-1"), {
        uid: "new-user-1",
        name: "Novo",
        email: "novo@gmail.com",
        role: "pending",
        status: "pending",
        companyId: "amatec",
      }),
    );

    const newDb2 = testEnv.authenticatedContext("new-user-2").firestore();
    await assertFails(
      setDoc(doc(newDb2, "users/new-user-2"), {
        uid: "new-user-2",
        role: "tecnico",
        status: "active",
        companyId: "amatec",
      }),
    );
    await assertFails(
      setDoc(doc(newDb2, "users/new-user-2"), {
        uid: "new-user-2",
        role: "admin",
        status: "pending",
        companyId: "amatec",
      }),
    );
    await assertFails(
      setDoc(doc(newDb2, "users/new-user-2"), {
        uid: "new-user-2",
        perfil: "admin",
        companyId: "amatec",
      }),
    );
  });

  it("impede utilizador pending de ler coleções internas e impede tecnico/atendente de listar users", async () => {
    const pendingDb = testEnv.authenticatedContext("pending-1").firestore();
    await assertSucceeds(getDoc(doc(pendingDb, "users/pending-1")));
    await assertFails(getDoc(doc(pendingDb, "clients/client-1")));
    await assertFails(getDoc(doc(pendingDb, "invoices/inv-draft")));

    const techDb = testEnv.authenticatedContext("tech-1").firestore();
    await assertFails(getDocs(collection(techDb, "users")));

    const attendantDb = testEnv.authenticatedContext("attendant-1").firestore();
    await assertFails(getDocs(collection(attendantDb, "users")));

    const adminDb = testEnv.authenticatedContext("admin-1").firestore();
    await assertSucceeds(
      updateDoc(doc(adminDb, "users/pending-1"), { role: "tecnico", status: "active" }),
    );
  });

  it("restringe invites a gestão (admin/gerente)", async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const techDb = testEnv.authenticatedContext("tech-1").firestore();
    const hrDb = testEnv.authenticatedContext("hr-1").firestore();
    const adminDb = testEnv.authenticatedContext("admin-1").firestore();

    await assertFails(getDoc(doc(anonDb, "invites/inv-1")));
    await assertFails(getDoc(doc(techDb, "invites/inv-1")));
    await assertFails(getDoc(doc(hrDb, "invites/inv-1")));
    await assertSucceeds(getDoc(doc(adminDb, "invites/inv-1")));
  });
});

describe("Firestore rules — invoices (hash, locked e anulação)", () => {
  it("impede caixa de anular fatura com hash mesmo com locked=false", async () => {
    const cashierDb = testEnv.authenticatedContext("cashier-1").firestore();
    await assertFails(
      updateDoc(doc(cashierDb, "invoices/inv-hashed-unlocked"), {
        status: "anulado",
        cancellationNoteId: "nc-1",
      }),
    );
    await assertFails(
      updateDoc(doc(cashierDb, "invoices/inv-locked"), {
        status: "anulado",
        cancellationNoteId: "nc-1",
      }),
    );
  });

  it("impede admin de anular fatura bloqueada/com hash sem nota de anulação, e permite com nota vinculada", async () => {
    const adminDb = testEnv.authenticatedContext("admin-1").firestore();
    await assertFails(
      updateDoc(doc(adminDb, "invoices/inv-hashed-unlocked"), {
        status: "anulado",
        cancellationReason: "Erro",
      }),
    );
    await assertSucceeds(
      updateDoc(doc(adminDb, "invoices/inv-hashed-unlocked"), {
        status: "anulado",
        cancellationReason: "Erro",
        cancellationNoteId: "nc-100",
      }),
    );
    await assertSucceeds(
      updateDoc(doc(adminDb, "invoices/inv-draft"), {
        status: "anulado",
        cancellationReason: "Rascunho descartado",
      }),
    );
    // Fatura antiga já anulada continua a poder atualizar metadados sem mudar status
    await assertSucceeds(
      updateDoc(doc(adminDb, "invoices/inv-old-cancelled"), {
        agtSubmissionStatus: "rejeitada",
      }),
    );
    // Bloqueios são monotónicos e hash é imutável
    await assertFails(
      updateDoc(doc(adminDb, "invoices/inv-locked"), { locked: false }),
    );
    await assertFails(
      updateDoc(doc(adminDb, "invoices/inv-locked"), { isLockedForAudit: false }),
    );
    await assertFails(
      updateDoc(doc(adminDb, "invoices/inv-hashed-unlocked"), { hash: "TAMPERED" }),
    );
  });
});

describe("Firestore rules — zones, zoneAnalytics e ineCommunes (só gestão)", () => {
  it("bloqueia leitura/criação/edição por técnico/caixa e permite admin/gerente", async () => {
    const techDb = testEnv.authenticatedContext("tech-1").firestore();
    const cashierDb = testEnv.authenticatedContext("cashier-1").firestore();
    const adminDb = testEnv.authenticatedContext("admin-1").firestore();
    const managerDb = testEnv.authenticatedContext("manager-1").firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "zones/z1"), {
        companyId: "amatec",
        name: "Talatona",
        center: { lat: -8.9189, lng: 13.1856 },
        radiusKm: 3,
      });
      await setDoc(doc(ctx.firestore(), "ineCommunes/talatona"), {
        companyId: "amatec",
        communeName: "Talatona",
      });
    });

    await assertFails(getDoc(doc(techDb, "zones/z1")));
    await assertFails(updateDoc(doc(techDb, "zones/z1"), { name: "Alterado" }));
    await assertFails(
      setDoc(doc(cashierDb, "zones/z2"), { companyId: "amatec", name: "Nova" }),
    );
    await assertFails(getDoc(doc(techDb, "ineCommunes/talatona")));

    await assertSucceeds(getDoc(doc(adminDb, "zones/z1")));
    await assertSucceeds(updateDoc(doc(managerDb, "zones/z1"), { radiusKm: 5 }));
    await assertSucceeds(
      setDoc(doc(adminDb, "zoneAnalytics/a1"), { companyId: "amatec", zoneId: "z1" }),
    );
    await assertSucceeds(getDoc(doc(managerDb, "ineCommunes/talatona")));
  });

  it("reconhece papel guardado no campo profile (fallback de getUserRole)", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "users/profile-mgr"), {
        profile: "gerente",
        companyId: "amatec",
        active: true,
      });
      await setDoc(doc(ctx.firestore(), "zones/z-prof"), {
        companyId: "amatec",
        name: "Kilamba",
        center: { lat: -8.995, lng: 13.256 },
        radiusKm: 3,
      });
    });

    const profMgrDb = testEnv.authenticatedContext("profile-mgr").firestore();
    await assertSucceeds(getDoc(doc(profMgrDb, "zones/z-prof")));
  });
});


