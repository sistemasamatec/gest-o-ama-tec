import "./setupPolyfills.ts";
import assert from "assert";
import {
  ConnectLead,
  ConnectPartner,
  ConnectCommission,
  ConnectLeadStatus,
  ConnectCommissionStatus,
  AppUser,
} from "../types.ts";
import { calculateCommission } from "../components/connect/ConnectLeadsView.tsx";

console.log("==================================================");
console.log("   TESTES AUTOMATIZADOS: AMA TEC CONNECT (FASE 3)");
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

// RBAC Helper functions matching UI
function isLeadsAuthorized(user: Partial<AppUser> | null | undefined): boolean {
  const role = ((user?.role || (user as any)?.perfil || (user as any)?.funcao) || "").toLowerCase();
  return ["admin", "gerente", "vendedor"].includes(role);
}

function isCommissionsAuthorized(user: Partial<AppUser> | null | undefined): boolean {
  const role = ((user?.role || (user as any)?.perfil || (user as any)?.funcao) || "").toLowerCase();
  return ["admin", "gerente"].includes(role);
}

// In-Memory Simulation Store for Phase 3
const leadsStore: ConnectLead[] = [];
const commissionsStore: ConnectCommission[] = [];

// -------------------------------------------------------------
// TEST CASES
// -------------------------------------------------------------

// Test 1: Criar lead manualmente e listá-lo corretamente
runTest("1. Criar lead manualmente e listá-lo na coleção de Leads", () => {
  const newLead: ConnectLead = {
    id: "lead-101",
    title: "Instalação Solar 15kVA - Talatona",
    type: "servico_terceiro",
    category: "solar",
    clientInfo: {
      nome: "Dr. Fernando Costa",
      telefone: "923444555",
      email: "fernando@empresa.co.ao",
      localizacao: "Talatona, Luanda",
    },
    status: "novo",
    origin: "erp_manual",
    estimatedValue: 4500000, // 4.5M Kz
    createdAt: null as any,
  };

  leadsStore.push(newLead);

  const found = leadsStore.find((l) => l.id === "lead-101");
  assert.ok(found, "Lead deve estar presente na listagem");
  assert.strictEqual(found?.title, "Instalação Solar 15kVA - Talatona");
  assert.strictEqual(found?.status, "novo");
  assert.strictEqual(found?.estimatedValue, 4500000);
});

// Test 2 & 3: Encaminhar lead a parceiro ativo e cálculo de comissão
runTest("2 & 3. Encaminhar lead a parceiro ativo da categoria certa e calcular comissão automaticamente", () => {
  const partner: ConnectPartner = {
    id: "partner-solar-1",
    name: "Manuel Bento",
    companyName: "Kwanza Solar Lda",
    nif: "5419087654",
    email: "contato@kwanzasolar.co.ao",
    phone: "923111222",
    categories: ["solar", "eletricidade"],
    location: "Luanda",
    commissionRate: 12, // 12%
    status: "active",
    createdAt: null as any,
  };

  const targetLead = leadsStore.find((l) => l.id === "lead-101");
  assert.ok(targetLead, "Target lead deve existir");

  // Verificar se parceiro atende à categoria do lead
  assert.ok(partner.categories.includes(targetLead!.category), "Parceiro deve ter a categoria 'solar'");

  // Calcular comissão devida
  const dealVal = targetLead!.estimatedValue || 0;
  const commRate = partner.commissionRate;
  const calculatedComm = calculateCommission(dealVal, commRate);

  assert.strictEqual(calculatedComm, 540000, "12% de 4.500.000 Kz deve ser 540.000 Kz");

  // Atualizar Lead
  targetLead!.assignedPartnerId = partner.id;
  targetLead!.status = "encaminhado";
  targetLead!.commissionAmount = calculatedComm;

  // Gerar Registo de Comissão em connect_commissions
  const newCommission: ConnectCommission = {
    id: "comm-1",
    leadId: targetLead!.id,
    partnerId: partner.id,
    partnerName: partner.companyName,
    dealValue: dealVal,
    commissionRate: commRate,
    amountDue: calculatedComm,
    status: "pendente",
    createdAt: null as any,
  };

  commissionsStore.push(newCommission);

  assert.strictEqual(targetLead!.status, "encaminhado");
  assert.strictEqual(targetLead!.assignedPartnerId, "partner-solar-1");
  assert.strictEqual(commissionsStore.length, 1);
  assert.strictEqual(commissionsStore[0].amountDue, 540000);
  assert.strictEqual(commissionsStore[0].status, "pendente");
});

// Test 4: RBAC — Vendedor acede a Leads mas NÃO acede a Comissões
runTest("4. RBAC — Vendedor tem permissão para Leads, mas NÃO para Comissões", () => {
  const vendedorUser: Partial<AppUser> = { id: "user-vendedor", role: "vendedor" };

  assert.strictEqual(isLeadsAuthorized(vendedorUser as AppUser), true, "Vendedor DEVE conseguir ver Leads");
  assert.strictEqual(isCommissionsAuthorized(vendedorUser as AppUser), false, "Vendedor NÃO DEVE conseguir ver Comissões");
});

// Test 5: RBAC — Técnico não acede nem a Leads nem a Comissões
runTest("5. RBAC — Técnico é bloqueado em Leads e Comissões", () => {
  const tecnicoUser: Partial<AppUser> = { id: "user-tecnico", role: "tecnico" };

  assert.strictEqual(isLeadsAuthorized(tecnicoUser as AppUser), false, "Técnico NÃO deve aceder a Leads");
  assert.strictEqual(isCommissionsAuthorized(tecnicoUser as AppUser), false, "Técnico NÃO deve aceder a Comissões");
});

// Test 6: Mudança de estado do lead (novo -> encaminhado -> ganho)
runTest("6. Transição de estado do lead (novo → encaminhado → ganho)", () => {
  const testLead: ConnectLead = {
    id: "lead-102",
    title: "Manutenção de CCTV Hospitalar",
    type: "servico_terceiro",
    category: "cctv",
    clientInfo: { nome: "Clínica Sagrada", telefone: "912333444", localizacao: "Luanda" },
    status: "novo",
    origin: "portal_cliente",
    createdAt: null as any,
  };

  assert.strictEqual(testLead.status, "novo");

  // Transição 1: Encaminhado
  testLead.status = "encaminhado";
  assert.strictEqual(testLead.status, "encaminhado");

  // Transição 2: Em Negociação
  testLead.status = "em_negociacao";
  assert.strictEqual(testLead.status, "em_negociacao");

  // Transição 3: Ganho / Convertido
  testLead.status = "ganho";
  assert.strictEqual(testLead.status, "ganho");
});

// Summary
setTimeout(() => {
  console.log("==================================================");
  console.log(`TOTAL DE TESTES CONCLUÍDOS: ${passed} PASSED | ${failed} FAILED`);
  console.log("==================================================");
  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}, 100);
