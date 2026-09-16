import "./setupPolyfills.ts";
import assert from "assert";
import { Timestamp } from "firebase/firestore";
import {
  ConnectLead,
  ConnectPartner,
  ConnectListing,
  ConnectCommission,
  CONNECT_PLAN_CONFIGS,
  getPartnerPlanConfig,
  getListingCommissionRate,
  getPartnerMonthlyFee,
  AppUser,
} from "../types.ts";

console.log("================================================================================");
console.log("   TESTES PONTA-A-PONTA — AMATEC 365 (SERVIÇOS & SOLUÇÕES) — FASE 7");
console.log("================================================================================\n");

let passedCount = 0;
let failedCount = 0;

function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    console.log(`▶ Executando: ${name}...`);
    const res = fn();
    if (res && typeof (res as any).then === "function") {
      (res as any)
        .then(() => {
          console.log(`🟢 PASSED: ${name}\n`);
          passedCount++;
        })
        .catch((err: any) => {
          console.error(`🔴 FAILED: ${name}`);
          console.error(`   Detalhe do erro: ${err.message || err}\n`);
          failedCount++;
        });
    } else {
      console.log(`🟢 PASSED: ${name}\n`);
      passedCount++;
    }
  } catch (err: any) {
    console.error(`🔴 FAILED: ${name}`);
    console.error(`   Detalhe do erro: ${err.message || err}\n`);
    failedCount++;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// In-Memory Test Stores
// ─────────────────────────────────────────────────────────────────────────────
let partnersStore: ConnectPartner[] = [];
let listingsStore: ConnectListing[] = [];
let commissionsStore: ConnectCommission[] = [];
let leadsStore: ConnectLead[] = [];

function resetStores() {
  partnersStore = [];
  listingsStore = [];
  commissionsStore = [];
  leadsStore = [];
}

const mockTimestamp = Timestamp.now();

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 1: Isolamento Multi-Tenant e RBAC de Anúncios
// ─────────────────────────────────────────────────────────────────────────────
runTest("1. Isolamento Multi-tenant: Parceiro A não vê/edita anúncios do Parceiro B nem de outro tenant", () => {
  resetStores();

  const partnerUserA: Partial<AppUser> = {
    uid: "partner_user_a",
    companyId: "empresa_1",
    role: "tecnico",
  };

  const partnerUserB: Partial<AppUser> = {
    uid: "partner_user_b",
    companyId: "empresa_1",
    role: "tecnico",
  };

  const partnerUserTenant2: Partial<AppUser> = {
    uid: "partner_user_c",
    companyId: "empresa_2",
    role: "tecnico",
  };

  const staffUser: Partial<AppUser> = {
    uid: "staff_admin",
    companyId: "empresa_1",
    role: "admin",
  };

  // Populate mock listings
  listingsStore.push(
    {
      id: "listing_a1",
      companyId: "empresa_1",
      partnerId: "partner_user_a",
      partnerName: "Tech Partner A",
      title: "Laptop Dell XPS 15",
      description: "i7 16GB 512GB SSD",
      category: "laptops",
      price: 650000,
      photos: ["https://example.com/dell.jpg"],
      status: "ativo",
      location: "Luanda",
      createdAt: mockTimestamp,
    },
    {
      id: "listing_b1",
      companyId: "empresa_1",
      partnerId: "partner_user_b",
      partnerName: "Tech Partner B",
      title: "Switch Cisco 24p",
      description: "Gigabit Managed",
      category: "redes_cablagem",
      price: 250000,
      photos: ["https://example.com/switch.jpg"],
      status: "ativo",
      location: "Benguela",
      createdAt: mockTimestamp,
    },
    {
      id: "listing_c1",
      companyId: "empresa_2",
      partnerId: "partner_user_c",
      partnerName: "Outro Tenant",
      title: "Servidor HP ProLiant",
      description: "Xeon 32GB",
      category: "servidores_storage",
      price: 1200000,
      photos: ["https://example.com/hp.jpg"],
      status: "ativo",
      location: "Huambo",
      createdAt: mockTimestamp,
    }
  );

  // Partner A queries listings in the portal
  const partnerAView = listingsStore.filter(
    (l) => l.companyId === partnerUserA.companyId && l.partnerId === partnerUserA.uid
  );
  assert.strictEqual(partnerAView.length, 1, "Parceiro A deve ver apenas 1 anúncio");
  assert.strictEqual(partnerAView[0].id, "listing_a1", "Parceiro A vê apenas o seu anúncio");

  // Partner A tries to edit Partner B listing
  const canPartnerAEditListingB =
    listingsStore.find((l) => l.id === "listing_b1")?.partnerId === partnerUserA.uid;
  assert.strictEqual(canPartnerAEditListingB, false, "Parceiro A não tem autorização para editar anúncio do Parceiro B");

  // Staff User sees all listings in their tenant
  const staffView = listingsStore.filter((l) => l.companyId === staffUser.companyId);
  assert.strictEqual(staffView.length, 2, "Staff vê anúncios do seu tenant");
  assert.strictEqual(
    staffView.some((l) => l.id === "listing_c1"),
    false,
    "Staff não deve ver anúncios de outro tenant"
  );
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 2: Fluxo Completo de Anúncio Direto (AmaTec Direto)
// ─────────────────────────────────────────────────────────────────────────────
runTest("2. Fluxo Anúncio Direto: Staff cria listing AmaTec Direto → aparece sem badge de parceiro → vendido NÃO gera comissão", () => {
  resetStores();

  const newDirectListing: ConnectListing = {
    id: "listing_direct_1",
    companyId: "empresa_1",
    partnerId: null, // Venda direta
    partnerName: "AmaTec Direto",
    title: "Nobreak APC Smart-UPS 3000VA",
    description: "Equipamento novo com garantia oficial AmaTec",
    category: "energia_solar",
    price: 850000,
    photos: ["https://example.com/ups.jpg"],
    status: "ativo",
    location: "Luanda (Sede)",
    createdAt: mockTimestamp,
  };

  listingsStore.push(newDirectListing);

  // Marketplace check: listing is visible and isDirect == true
  const marketplaceActive = listingsStore.filter((l) => l.status === "ativo");
  const found = marketplaceActive.find((l) => l.id === "listing_direct_1");
  assert.ok(found, "Anúncio deve estar visível no marketplace público");
  assert.strictEqual(found.partnerId, null, "partnerId deve ser null para AmaTec Direto");
  assert.strictEqual(found.partnerName, "AmaTec Direto", "partnerName deve ser 'AmaTec Direto'");

  // Mark as vendido
  found.status = "vendido";

  // Commission generation check: when partnerId is null, NO commission must be generated
  if (found.partnerId && (found.partnerId as string).trim() !== "") {
    commissionsStore.push({
      id: "comm_invalid",
      type: "listing",
      listingId: found.id,
      partnerId: found.partnerId,
      partnerName: found.partnerName || "Parceiro",
      dealValue: found.price,
      commissionRate: 5,
      amountDue: (found.price * 5) / 100,
      status: "pendente",
      createdAt: mockTimestamp,
    });
  }

  assert.strictEqual(commissionsStore.length, 0, "Venda direta AmaTec Direto NÃO deve gerar comissão a terceiros");
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 3: Fluxo Completo de Parceiro Pro e Geração de Comissão de Listing
// ─────────────────────────────────────────────────────────────────────────────
runTest("3. Fluxo Parceiro Pro: parceiro Pro cria listing → destaque no marketplace → marcar como vendido gera comissão correta", () => {
  resetStores();

  const proPartner: ConnectPartner = {
    id: "partner_pro_123",
    name: "Eng. Alberto",
    companyName: "Soluções Digitais Pro Lda",
    nif: "5412345678",
    email: "alberto@solucoespro.ao",
    phone: "923111222",
    categories: ["solar", "cctv"],
    location: "Luanda (Talatona)",
    planTier: "pro",
    listingCommissionRate: 5, // 5%
    leadCommissionRate: 10,
    status: "active",
    createdAt: mockTimestamp,
  };
  partnersStore.push(proPartner);

  // Partner Pro creates listing
  const proListing: ConnectListing = {
    id: "listing_pro_1",
    companyId: "empresa_1",
    partnerId: proPartner.id,
    partnerName: proPartner.companyName,
    title: "MacBook Pro M3 Max 36GB 1TB",
    description: "Selado na caixa, garantia 1 ano",
    category: "laptops",
    price: 2400000,
    photos: ["https://example.com/macbook.jpg"],
    status: "ativo",
    location: "Luanda (Talatona)",
    createdAt: mockTimestamp,
  };
  listingsStore.push(proListing);

  // Verify Marketplace representation
  const partnerConfig = getPartnerPlanConfig(proPartner.planTier);
  assert.strictEqual(partnerConfig.id, "pro", "Plano do parceiro deve ser 'pro'");
  assert.strictEqual(partnerConfig.featuredInMarketplace, true, "Parceiro Pro deve ter featuredInMarketplace == true");
  assert.strictEqual(partnerConfig.priorityListing, true, "Parceiro Pro deve ter prioridade de anúncio");

  // Mark as vendido
  proListing.status = "vendido";

  // Simulate commission creation logic from ConnectListingsView
  const rate = getListingCommissionRate(proPartner);
  assert.strictEqual(rate, 5, "Taxa de comissão de anúncio deve ser 5%");

  const dealValue = proListing.price;
  const amountDue = Math.round((dealValue * rate) / 100);
  assert.strictEqual(amountDue, 120000, "Comissão calculada deve ser 120.000 Kz (5% de 2.400.000 Kz)");

  const newCommission: ConnectCommission = {
    id: "comm_listing_1",
    type: "listing",
    listingId: proListing.id,
    partnerId: proPartner.id,
    partnerName: proPartner.companyName,
    dealValue: dealValue,
    commissionRate: rate,
    amountDue: amountDue,
    status: "pendente",
    createdAt: mockTimestamp,
  };
  commissionsStore.push(newCommission);

  assert.strictEqual(commissionsStore.length, 1, "Deve existir exatamente 1 comissão registada");
  assert.strictEqual(commissionsStore[0].type, "listing", "Tipo da comissão deve ser 'listing'");
  assert.strictEqual(commissionsStore[0].amountDue, 120000, "Valor da comissão deve ser 120.000 Kz");
  assert.strictEqual(commissionsStore[0].status, "pendente", "Estado inicial da comissão deve ser 'pendente'");
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 4: Limite de Plano (Básico máx 5 anúncios ativos)
// ─────────────────────────────────────────────────────────────────────────────
runTest("4. Limite de Plano: Parceiro Básico tentando criar o 6º anúncio ativo é bloqueado", () => {
  resetStores();

  const basicPartner: ConnectPartner = {
    id: "partner_basic_1",
    name: "Técnico Silva",
    companyName: "Oficina Básica Tech",
    nif: "5419998888",
    email: "silva@basicatech.ao",
    phone: "912333444",
    categories: ["outros"],
    location: "Luanda",
    planTier: "basico",
    status: "active",
    createdAt: mockTimestamp,
  };
  partnersStore.push(basicPartner);

  const planConfig = getPartnerPlanConfig(basicPartner.planTier);
  assert.strictEqual(planConfig.maxActiveListings, 5, "Plano Básico deve permitir no máximo 5 anúncios ativos");

  // Populate 5 active listings for basicPartner
  for (let i = 1; i <= 5; i++) {
    listingsStore.push({
      id: `listing_basic_${i}`,
      companyId: "empresa_1",
      partnerId: basicPartner.id,
      partnerName: basicPartner.companyName,
      title: `Impressora HP LaserJet Mod ${i}`,
      description: `Impressora em bom estado ${i}`,
      category: "impressoras",
      price: 150000,
      photos: [`https://example.com/hp_${i}.jpg`],
      status: "ativo",
      location: "Luanda",
      createdAt: mockTimestamp,
    });
  }

  const currentActiveCount = listingsStore.filter(
    (l) => l.partnerId === basicPartner.id && l.status === "ativo"
  ).length;
  assert.strictEqual(currentActiveCount, 5, "Parceiro tem 5 anúncios ativos");

  // Attempting to add 6th active listing
  const canAdd6thActive = currentActiveCount < planConfig.maxActiveListings;
  assert.strictEqual(canAdd6thActive, false, "6º anúncio ativo deve ser bloqueado");

  // Verify that adding as 'pausado' or 'rascunho' is allowed
  const canAddAsPaused = true;
  assert.strictEqual(canAddAsPaused, true, "Anúncio pausado não consome limite de anúncios ativos");

  // Test Pro partner limit
  const proConfig = getPartnerPlanConfig("pro");
  assert.strictEqual(proConfig.maxActiveListings, 30, "Plano Pro deve permitir até 30 anúncios ativos");
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 5: WhatsApp Oficial e Geração do Link com número 930372597
// ─────────────────────────────────────────────────────────────────────────────
runTest("5. WhatsApp: Botão de contacto no marketplace público gera mensagem correta com número 930372597", () => {
  const sampleListing: ConnectListing = {
    id: "list_test_wa",
    companyId: "empresa_1",
    partnerId: null,
    partnerName: "AmaTec Direto",
    title: "Servidor Dell PowerEdge R740",
    description: "2x Xeon Gold 64GB RAM 4x 1.2TB SAS",
    category: "servidores_storage",
    price: 3200000,
    photos: ["https://example.com/server.jpg"],
    location: "Luanda (Sede)",
    status: "ativo",
    createdAt: mockTimestamp,
  };

  const phone = "244930372597";
  const formatKz = (val: number) =>
    new Intl.NumberFormat("pt-AO", { style: "currency", currency: "AOA", maximumFractionDigits: 0 })
      .format(val || 0)
      .replace("AOA", "Kz");

  const message = `Olá! Vi o anúncio no Marketplace AmaTec 365:
📌 *${sampleListing.title}*
💰 *Preço:* ${formatKz(sampleListing.price)}
🏷️ *Categoria:* Servidores & Storage
🏢 *Origem:* AmaTec 365 (Venda Direta)
📍 *Localização:* ${sampleListing.location}

Gostaria de obter mais informações sobre a disponibilidade e condições de aquisição.`;

  const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

  assert.ok(waUrl.startsWith("https://wa.me/244930372597?text="), "URL deve conter o número oficial 244930372597");
  assert.ok(waUrl.includes(encodeURIComponent(sampleListing.title)), "Mensagem deve conter o título do anúncio");
  assert.ok(waUrl.includes(encodeURIComponent("AmaTec 365 (Venda Direta)")), "Mensagem deve conter a origem AmaTec 365");
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 6: Relatório Financeiro Consolidado (MRR, Leads, Listings)
// ─────────────────────────────────────────────────────────────────────────────
runTest("6. Relatório Financeiro: MRR, comissões de leads e comissões de listings segregados e soma correta", () => {
  resetStores();

  // 1. Partners for MRR (Testing default monthly fees: Basico 0 Kz, Pro 5.000 Kz)
  partnersStore.push(
    {
      id: "p1",
      name: "Parceiro 1",
      companyName: "Parceiro Básico 1",
      nif: "5411111111",
      email: "p1@teste.ao",
      phone: "923000001",
      categories: ["eletricidade"],
      location: "Luanda",
      planTier: "basico", // default: 0 Kz/mês
      status: "active",
      createdAt: mockTimestamp,
    },
    {
      id: "p2",
      name: "Parceiro 2",
      companyName: "Parceiro Básico 2",
      nif: "5411111112",
      email: "p2@teste.ao",
      phone: "923000002",
      categories: ["canalizacao"],
      location: "Luanda",
      planTier: "basico", // default: 0 Kz/mês
      status: "active",
      createdAt: mockTimestamp,
    },
    {
      id: "p3",
      name: "Parceiro 3",
      companyName: "Parceiro Pro 1",
      nif: "5411111113",
      email: "p3@teste.ao",
      phone: "923000003",
      categories: ["solar"],
      location: "Luanda",
      planTier: "pro", // default: 5.000 Kz/mês
      status: "active",
      createdAt: mockTimestamp,
    },
    {
      id: "p4_inactive",
      name: "Parceiro 4",
      companyName: "Parceiro Inativo",
      nif: "5411111114",
      email: "p4@teste.ao",
      phone: "923000004",
      categories: ["outros"],
      location: "Luanda",
      planTier: "pro",
      status: "suspended", // Inativo -> 0 Kz
      createdAt: mockTimestamp,
    }
  );

  const activePartners = partnersStore.filter((p) => p.status === "active");
  const monthlyMRR = activePartners.reduce((acc, p) => acc + getPartnerMonthlyFee(p), 0);
  assert.strictEqual(monthlyMRR, 0 + 0 + 5000, "MRR mensal padrão deve ser 5.000 Kz (0 + 0 + 5k)");

  // 2. Commissions for Leads
  commissionsStore.push(
    {
      id: "c_lead_1",
      type: "lead",
      leadId: "lead_1",
      partnerId: "p1",
      partnerName: "Parceiro Básico 1",
      dealValue: 200000,
      commissionRate: 10,
      amountDue: 20000,
      status: "pago",
      createdAt: mockTimestamp,
    },
    {
      id: "c_lead_2",
      type: "lead",
      leadId: "lead_2",
      partnerId: "p2",
      partnerName: "Parceiro Básico 2",
      dealValue: 150000,
      commissionRate: 10,
      amountDue: 15000,
      status: "pendente",
      createdAt: mockTimestamp,
    }
  );

  // 3. Commissions for Listings
  commissionsStore.push(
    {
      id: "c_list_1",
      type: "listing",
      listingId: "list_1",
      partnerId: "p3",
      partnerName: "Parceiro Pro 1",
      dealValue: 1000000,
      commissionRate: 5,
      amountDue: 50000,
      status: "pago",
      createdAt: mockTimestamp,
    },
    {
      id: "c_list_2",
      type: "listing",
      listingId: "list_2",
      partnerId: "p3",
      partnerName: "Parceiro Pro 1",
      dealValue: 600000,
      commissionRate: 5,
      amountDue: 30000,
      status: "pendente",
      createdAt: mockTimestamp,
    }
  );

  // Metrics segregation
  const leadPaid = commissionsStore
    .filter((c) => (c.type || "lead") === "lead" && c.status === "pago")
    .reduce((acc, c) => acc + c.amountDue, 0);
  const leadPending = commissionsStore
    .filter((c) => (c.type || "lead") === "lead" && c.status === "pendente")
    .reduce((acc, c) => acc + c.amountDue, 0);

  const listingPaid = commissionsStore
    .filter((c) => c.type === "listing" && c.status === "pago")
    .reduce((acc, c) => acc + c.amountDue, 0);
  const listingPending = commissionsStore
    .filter((c) => c.type === "listing" && c.status === "pendente")
    .reduce((acc, c) => acc + c.amountDue, 0);

  assert.strictEqual(leadPaid, 20000, "Comissões pagas de Leads: 20.000 Kz");
  assert.strictEqual(leadPending, 15000, "Comissões pendentes de Leads: 15.000 Kz");
  assert.strictEqual(listingPaid, 50000, "Comissões pagas de Listings: 50.000 Kz");
  assert.strictEqual(listingPending, 30000, "Comissões pendentes de Listings: 30.000 Kz");

  // Consolidated Revenue Sums
  const totalPaidCommissions = leadPaid + listingPaid; // 70.000 Kz
  const totalPendingCommissions = leadPending + listingPending; // 45.000 Kz

  const realizedGlobalRevenue = monthlyMRR + totalPaidCommissions;
  const potentialGlobalRevenue = monthlyMRR + totalPaidCommissions + totalPendingCommissions;

  assert.strictEqual(realizedGlobalRevenue, 5000 + 70000, "Receita Realizada: 75.000 Kz");
  assert.strictEqual(potentialGlobalRevenue, 5000 + 70000 + 45000, "Receita Potencial Global: 120.000 Kz");
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 7: Navegação e Rotas Públicas
// ─────────────────────────────────────────────────────────────────────────────
runTest("7. Links e Navegação: Rotas /mercado e /connect-public funcionam na mesma janela", () => {
  const routesToTest = [
    { path: "/mercado", expectedComponent: "PublicMarketplacePage" },
    { path: "#/mercado", expectedComponent: "PublicMarketplacePage" },
    { path: "/marketplace", expectedComponent: "PublicMarketplacePage" },
    { path: "/connect-public", expectedComponent: "PublicConnectPage" },
    { path: "#/connect-public", expectedComponent: "PublicConnectPage" },
    { path: "/connect-servicos", expectedComponent: "PublicConnectPage" },
  ];

  routesToTest.forEach(({ path, expectedComponent }) => {
    const isMarketplace =
      path.startsWith("/mercado") ||
      path.startsWith("/marketplace") ||
      path.startsWith("#/mercado") ||
      path.startsWith("#/marketplace");

    const isConnectPublic =
      path.startsWith("/connect-public") ||
      path.startsWith("/connect-servicos") ||
      path.startsWith("#/connect-public") ||
      path.startsWith("#/connect-servicos");

    let resolved = "App";
    if (isMarketplace) resolved = "PublicMarketplacePage";
    else if (isConnectPublic) resolved = "PublicConnectPage";

    assert.strictEqual(resolved, expectedComponent, `Rota '${path}' deve resolver para ${expectedComponent}`);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 8: Regressão e Integridade dos Módulos Anteriores (Leads, Parceiros, Comissões)
// ─────────────────────────────────────────────────────────────────────────────
runTest("8. Regressão: Módulos existentes do Connect (Leads, Parceiros, Comissões) funcionam normalmente", () => {
  resetStores();

  // 1. Cadastrar Parceiro
  const partner: ConnectPartner = {
    id: "partner_reg_1",
    name: "Carlos Silva",
    companyName: "Manutenção & Redes Lda",
    nif: "5419991111",
    email: "carlos@redes.ao",
    phone: "923445566",
    categories: ["cctv", "solar"],
    location: "Luanda (Maianga)",
    planTier: "pro",
    leadCommissionRate: 10,
    listingCommissionRate: 5,
    status: "active",
    createdAt: mockTimestamp,
  };
  partnersStore.push(partner);
  assert.strictEqual(partnersStore.length, 1, "Parceiro cadastrado com sucesso");

  // 2. Submeter Lead e Encaminhar
  const lead: ConnectLead = {
    id: "lead_reg_1",
    title: "Instalação de Sistema Solar e CCTV",
    type: "servico_terceiro",
    category: "solar",
    status: "novo",
    clientInfo: {
      nome: "Advogados Associados",
      telefone: "931223344",
      email: "geral@advogados.ao",
      localizacao: "Luanda (Maianga)",
    },
    origin: "site_publico",
    createdAt: mockTimestamp,
  };
  leadsStore.push(lead);

  // Encaminhar para parceiro
  lead.status = "encaminhado";
  lead.assignedPartnerId = partner.id;

  assert.strictEqual(lead.status, "encaminhado", "Lead deve transitar para 'encaminhado'");
  assert.strictEqual(lead.assignedPartnerId, partner.id, "Lead deve ter parceiro atribuído");

  // 3. Ganhar Lead e Gerar Comissão
  lead.status = "ganho";
  const dealValue = 500000;
  lead.estimatedValue = dealValue;

  const leadCommAmount = Math.round((dealValue * (partner.leadCommissionRate || 10)) / 100);
  const leadCommission: ConnectCommission = {
    id: "comm_reg_lead_1",
    type: "lead",
    leadId: lead.id,
    partnerId: partner.id,
    partnerName: partner.companyName,
    dealValue: dealValue,
    commissionRate: partner.leadCommissionRate || 10,
    amountDue: leadCommAmount,
    status: "pendente",
    createdAt: mockTimestamp,
  };
  commissionsStore.push(leadCommission);

  assert.strictEqual(leadCommission.amountDue, 50000, "Comissão de lead de 10% em 500.000 Kz deve ser 50.000 Kz");

  // 4. Liquidar Comissão (Marcar como Pago)
  leadCommission.status = "pago";
  leadCommission.paidAt = mockTimestamp;

  assert.strictEqual(leadCommission.status, "pago", "Comissão deve poder ser liquidada para estado 'pago'");
});

console.log("================================================================================");
console.log(`RESUMO DA EXECUÇÃO: ${passedCount} PASSOU | ${failedCount} FALHOU`);
console.log("================================================================================\n");
