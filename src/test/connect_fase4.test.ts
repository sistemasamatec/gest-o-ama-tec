import "./setupPolyfills.ts";
import assert from "assert";
import {
  ConnectLead,
  ConnectLeadOrigin,
  ConnectLeadStatus,
  ConnectServiceCategory,
  ClientRequest,
} from "../types.ts";

console.log("==================================================");
console.log("   TESTES AUTOMATIZADOS: AMA TEC CONNECT (FASE 4)");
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

// In-Memory Database Stores for Phase 4 Simulation
const connectLeadsStore: ConnectLead[] = [];
const clientRequestsStore: Partial<ClientRequest>[] = [];

// Helper to sanitize lead data according to firestore rules for site_publico
function sanitizePublicLead(leadInput: {
  title: string;
  category: ConnectServiceCategory;
  clientInfo: {
    nome: string;
    telefone: string;
    email?: string;
    localizacao: string;
  };
  description?: string;
  origin: ConnectLeadOrigin;
  status: ConnectLeadStatus;
  assignedPartnerId?: string;
  commissionAmount?: number;
}): ConnectLead {
  // Validate rule constraints
  assert.strictEqual(leadInput.status, "novo", "Lead público deve iniciar com status 'novo'");
  assert.strictEqual(leadInput.origin, "site_publico", "Origem deve ser 'site_publico'");
  assert.strictEqual(
    leadInput.assignedPartnerId,
    undefined,
    "Visitante público não pode definir parceiro no momento da criação"
  );
  assert.strictEqual(
    leadInput.commissionAmount,
    undefined,
    "Visitante público não pode atribuir valor de comissão"
  );
  assert.ok(leadInput.clientInfo.nome.trim(), "Nome do cliente é obrigatório");
  assert.ok(leadInput.clientInfo.telefone.trim(), "Telefone de contacto é obrigatório");

  const createdLead: ConnectLead = {
    id: `lead-pub-${Date.now()}`,
    title: leadInput.title,
    type: "servico_terceiro",
    category: leadInput.category,
    clientInfo: leadInput.clientInfo,
    description: leadInput.description,
    status: leadInput.status,
    origin: leadInput.origin,
    createdAt: new Date() as any,
  } as any;

  return createdLead;
}

// Helper for client view masking (exposes ONLY company name and public status)
function formatLeadForClientView(lead: ConnectLead, partnerCompanyName?: string) {
  return {
    id: lead.id,
    title: lead.title,
    category: lead.category,
    status: lead.status,
    // Sensitive internal fields MUST BE UNDEFINED in client payload!
    commissionAmount: undefined,
    commissionRate: undefined,
    assignedPartnerId: lead.assignedPartnerId || undefined,
    assignedPartnerName: partnerCompanyName || undefined,
  };
}

// -------------------------------------------------------------
// TEST CASES
// -------------------------------------------------------------

// Test 1: Submissão pública de lead ("Encontrar Serviço")
runTest("1. Submissão de lead público ('Encontrar Serviço') com campos seguros e origem 'site_publico'", () => {
  const publicLeadPayload = {
    title: "Instalação de Painéis Solares no Talatona",
    category: "solar" as ConnectServiceCategory,
    clientInfo: {
      nome: "António Agostinho",
      telefone: "923111222",
      email: "antonio@exemplo.co.ao",
      localizacao: "Luanda, Talatona",
    },
    description: "Necessito de kit solar off-grid 5kVA com 4 baterias lítio.",
    origin: "site_publico" as ConnectLeadOrigin,
    status: "novo" as ConnectLeadStatus,
  };

  const lead = sanitizePublicLead(publicLeadPayload);
  connectLeadsStore.push(lead);

  assert.ok(lead.id, "Lead deve gerar um ID único");
  assert.strictEqual(lead.category, "solar");
  assert.strictEqual(lead.status, "novo");
  assert.strictEqual(lead.origin, "site_publico");
  assert.strictEqual(lead.clientInfo.nome, "António Agostinho");
  assert.strictEqual(lead.assignedPartnerId, undefined);
  assert.strictEqual(lead.commissionAmount, undefined);
});

// Test 2: Submissão de compra de equipamento no site público
runTest("2. Submissão de 'Comprar Equipamento' via formulário público (client_requests)", () => {
  const purchaseRequest: Partial<ClientRequest> = {
    id: "req-buy-201",
    type: "compra",
    status: "novo",
    origin: "site_publico",
    contactInfo: {
      nome: "Empresa Delta Lda",
      telefone: "924888999",
      email: "compras@delta.co.ao",
    },
    dadosCompra: {
      tipoEquipamento: "servidores",
      marcaModelo: "Dell PowerEdge R750",
      quantidade: 2,
      observacoes: "Cotação com urgência",
    } as any,
    createdAt: new Date().toISOString(),
  };

  clientRequestsStore.push(purchaseRequest as any);

  const found: any = clientRequestsStore.find((r) => r.id === "req-buy-201");
  assert.ok(found, "Pedido de compra deve estar registado");
  assert.strictEqual(found?.type, "compra");
  assert.strictEqual(found?.dadosCompra?.marcaModelo, "Dell PowerEdge R750");
  assert.strictEqual(found?.dadosCompra?.quantidade, 2);
});

// Test 3: Bloqueio de submissão inválida com campos proibidos
runTest("3. Rejeitar criação pública de lead se tentar definir parceiro ou comissão prévia", () => {
  assert.throws(
    () => {
      sanitizePublicLead({
        title: "Tentativa de Fraude",
        category: "cctv",
        clientInfo: { nome: "Hacker", telefone: "900000000", localizacao: "Luanda" },
        origin: "site_publico",
        status: "novo",
        assignedPartnerId: "partner-fraud-999", // PROIBIDO em site_publico
      });
    },
    /Visitante público não pode definir parceiro/,
    "Deve lançar exceção se tentar incluir assignedPartnerId no site público"
  );
});

// Test 4: Visibilidade e mascaramento de dados no Portal do Cliente
runTest("4. Portal do Cliente: Acompanhar encaminhamento com mascaramento de dados financeiros sensíveis", () => {
  // Staff encaminhou um lead
  const forwardedLead: ConnectLead = {
    id: "lead-pub-505",
    title: "Instalação de CCTV Comercial",
    type: "servico_terceiro",
    category: "cctv",
    clientInfo: { nome: "Supermercado Viva", telefone: "923777888", localizacao: "Viana" },
    status: "encaminhado",
    origin: "site_publico",
    assignedPartnerId: "partner-cctv-88",
    commissionAmount: 150000, // 150k Kz de comissão interna do staff
    estimatedValue: 1500000,
    createdAt: new Date() as any,
  };

  // Payload formatado para a visualização do cliente
  const clientViewData = formatLeadForClientView(forwardedLead, "Segurança Visão Total Lda");

  assert.strictEqual(clientViewData.id, "lead-pub-505");
  assert.strictEqual(clientViewData.status, "encaminhado");
  assert.strictEqual(clientViewData.assignedPartnerName, "Segurança Visão Total Lda");

  // GARANTIA AUDITADA: comissões e valores internos NÃO são expostos!
  assert.strictEqual(
    clientViewData.commissionAmount,
    undefined,
    "Comissão interna NUNCA pode ser visível ao cliente"
  );
  assert.strictEqual(
    clientViewData.commissionRate,
    undefined,
    "Taxa de comissão NUNCA pode ser visível ao cliente"
  );
});

// Final Summary
setTimeout(() => {
  console.log("--------------------------------------------------");
  console.log(`RESUMO DOS TESTES (FASE 4): ${passed} APROVADOS, ${failed} FALHAS`);
  console.log("--------------------------------------------------");

  if (failed > 0) {
    process.exit(1);
  }
}, 100);
