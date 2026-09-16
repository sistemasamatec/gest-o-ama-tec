import "./setupPolyfills.ts";
import assert from "assert";
import { Timestamp } from "firebase/firestore";
import {
  CONNECT_LISTING_CATEGORIES,
  ConnectListing,
  ConnectPartner,
  ConnectListingCategory,
} from "../types.ts";
import {
  WHATSAPP_VENDAS,
  WHATSAPP_VENDAS_DISPLAY,
  WHATSAPP_SERVICOS,
  WHATSAPP_SERVICOS_DISPLAY,
  getWhatsAppVendasLink,
  getWhatsAppServicosLink,
} from "../config/whatsapp.ts";
import {
  formatKzHelper,
  generateListingWhatsAppMessage,
  generateCartWhatsAppMessage,
  MarketplaceCartItem,
  getListingShareUrl,
} from "../components/connect/PublicMarketplacePage.tsx";

console.log("================================================================================");
console.log("   TESTES DE VALIDAÇÃO — FASE 8: CARRINHO DE COMPRAS & WHATSAPP DE VENDAS DEDICADO");
console.log("================================================================================\n");

function runTest(description: string, fn: () => void) {
  try {
    fn();
    console.log(`🟢 PASSED: ${description}`);
  } catch (err: any) {
    console.error(`🔴 FAILED: ${description}`);
    console.error(err);
    process.exit(1);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 1: Configuração Centralizada e Segregação dos Canais de WhatsApp
// ─────────────────────────────────────────────────────────────────────────────
runTest("1. WhatsApp: WHATSAPP_VENDAS é 244951158866 e WHATSAPP_SERVICOS é 244930372597", () => {
  assert.strictEqual(WHATSAPP_VENDAS, "244951158866", "WhatsApp de Vendas deve ser 244951158866");
  assert.strictEqual(WHATSAPP_SERVICOS, "244930372597", "WhatsApp de Serviços deve ser 244930372597");
  assert.notStrictEqual(WHATSAPP_VENDAS, WHATSAPP_SERVICOS, "Os canais de Vendas e Serviços não podem ser misturados");

  // Test Link generation helpers
  const vendasLink = getWhatsAppVendasLink("Olá Vendas");
  assert.ok(vendasLink.startsWith("https://wa.me/244951158866?text="), "Link de vendas deve usar 244951158866");
  assert.ok(vendasLink.includes(encodeURIComponent("Olá Vendas")));

  const servicosLink = getWhatsAppServicosLink("Olá Serviços");
  assert.ok(servicosLink.startsWith("https://wa.me/244930372597?text="), "Link de serviços deve usar 244930372597");
  assert.ok(servicosLink.includes(encodeURIComponent("Olá Serviços")));
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 2: Novas Categorias da Pracinha AmaTec 365
// ─────────────────────────────────────────────────────────────────────────────
runTest("2. Categorias: Contém Eletrodomésticos, Veículos & Peças, Ferramentas & Bricolage, Casa & Escritório e Diversos / Outros", () => {
  const categoryIds = CONNECT_LISTING_CATEGORIES.map((c) => c.id);

  assert.ok(categoryIds.includes("eletrodomesticos"), "Deve conter a categoria eletrodomesticos");
  assert.ok(categoryIds.includes("veiculos_pecas"), "Deve conter a categoria veiculos_pecas");
  assert.ok(categoryIds.includes("ferramentas_bricolage"), "Deve conter a categoria ferramentas_bricolage");
  assert.ok(categoryIds.includes("casa_escritorio"), "Deve conter a categoria casa_escritorio");
  assert.ok(categoryIds.includes("outros_tech"), "Deve conter a categoria outros_tech (Outros Equipamentos & Soluções TI)");
  assert.ok(categoryIds.includes("outros_diversos"), "Deve conter a categoria outros_diversos (Diversos / Outros)");

  // Check specific labels
  const eletro = CONNECT_LISTING_CATEGORIES.find((c) => c.id === "eletrodomesticos");
  assert.strictEqual(eletro?.label, "Eletrodomésticos");

  const veiculos = CONNECT_LISTING_CATEGORIES.find((c) => c.id === "veiculos_pecas");
  assert.strictEqual(veiculos?.label, "Veículos & Peças");

  const ferramentas = CONNECT_LISTING_CATEGORIES.find((c) => c.id === "ferramentas_bricolage");
  assert.strictEqual(ferramentas?.label, "Ferramentas & Bricolage");

  const casa = CONNECT_LISTING_CATEGORIES.find((c) => c.id === "casa_escritorio");
  assert.strictEqual(casa?.label, "Casa & Escritório");

  const outrosTech = CONNECT_LISTING_CATEGORIES.find((c) => c.id === "outros_tech");
  assert.strictEqual(outrosTech?.label, "Outros Equipamentos & Soluções TI");

  const outrosDiversos = CONNECT_LISTING_CATEGORIES.find((c) => c.id === "outros_diversos");
  assert.strictEqual(outrosDiversos?.label, "Diversos / Outros");

  // Ensure total categories is at least 14
  assert.ok(CONNECT_LISTING_CATEGORIES.length >= 14, `Total de categorias deve ser pelo menos 14 (atual: ${CONNECT_LISTING_CATEGORIES.length})`);
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 3: Cálculo e Operações do Carrinho de Compras
// ─────────────────────────────────────────────────────────────────────────────
runTest("3. Carrinho: Adição, quantidades, subtotais e cálculo do valor consolidado", () => {
  const item1: ConnectListing = {
    id: "art-1",
    companyId: "emp-1",
    title: "Frigorífico NoFrost Inox 320L",
    description: "Excelente estado com garantia de 6 meses",
    category: "eletrodomesticos",
    price: 350000,
    photos: ["https://example.com/frigo.jpg"],
    status: "ativo",
    createdAt: Timestamp.now(),
  };

  const item2: ConnectListing = {
    id: "art-2",
    companyId: "emp-1",
    title: "Berbequim Percussão 850W c/ Maleta",
    description: "Conjunto completo com brocas",
    category: "ferramentas_bricolage",
    price: 65000,
    photos: ["https://example.com/drill.jpg"],
    status: "ativo",
    createdAt: Timestamp.now(),
  };

  const cart: MarketplaceCartItem[] = [
    { listing: item1, quantity: 2 }, // 2 * 350.000 = 700.000 Kz
    { listing: item2, quantity: 1 }, // 1 * 65.000  =  65.000 Kz
  ];

  const totalItemsCount = cart.reduce((acc, c) => acc + c.quantity, 0);
  const totalCartValue = cart.reduce((acc, c) => acc + c.listing.price * c.quantity, 0);

  assert.strictEqual(totalItemsCount, 3, "Total de unidades no carrinho deve ser 3");
  assert.strictEqual(totalCartValue, 765000, "Valor total consolidado deve ser 765.000 Kz");
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 4: Geração de Mensagem Consolidada para Checkout no WhatsApp
// ─────────────────────────────────────────────────────────────────────────────
runTest("4. Carrinho WhatsApp: Mensagem consolidada contém todos os artigos, quantidades, subtotais e número de vendas", () => {
  const item1: ConnectListing = {
    id: "prod-macbook-pro",
    companyId: "amatec",
    title: "MacBook Pro M2 16GB 512GB",
    description: "Sem marcas de uso",
    category: "laptops",
    price: 1200000,
    photos: ["https://example.com/macbook.jpg"],
    status: "ativo",
    createdAt: Timestamp.now(),
  };

  const item2: ConnectListing = {
    id: "prod-cadeira-ergonomica",
    companyId: "amatec",
    title: "Cadeira Ergonómica de Escritório com Apoio Lombar",
    description: "Ajuste lombar e braços 3D",
    category: "casa_escritorio",
    price: 95000,
    photos: ["https://example.com/chair.jpg"],
    status: "ativo",
    createdAt: Timestamp.now(),
  };

  const cart: MarketplaceCartItem[] = [
    { listing: item1, quantity: 1 },
    { listing: item2, quantity: 3 },
  ];

  const totalVal = 1 * 1200000 + 3 * 95000; // 1.200.000 + 285.000 = 1.485.000 Kz

  const message = generateCartWhatsAppMessage(cart, totalVal);

  assert.ok(message.includes("RESUMO DO PEDIDO NO CARRINHO"), "Deve conter o cabeçalho do carrinho");
  assert.ok(message.includes("MacBook Pro M2"), "Deve listar o MacBook Pro");
  assert.ok(message.includes("Cadeira Ergonómica"), "Deve listar a Cadeira Ergonómica");
  assert.ok(message.includes("Quantidade: 1x"), "Deve conter a quantidade 1x");
  assert.ok(message.includes("Quantidade: 3x"), "Deve conter a quantidade 3x");
  assert.ok(message.includes("4 unidade(s)"), "Deve indicar 4 unidades no total");

  const checkoutUrl = getWhatsAppVendasLink(message);
  assert.ok(checkoutUrl.startsWith(`https://wa.me/${WHATSAPP_VENDAS}?text=`), "URL de checkout deve usar o número de vendas");
  assert.ok(checkoutUrl.includes("244951158866"), "URL de checkout deve conter 244951158866");
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 5: Contacto Individual de Artigo no Marketplace usa Canal de Vendas
// ─────────────────────────────────────────────────────────────────────────────
runTest("5. Artigo Individual: Contacto / Compra no WhatsApp usa o número de vendas 244951158866", () => {
  const listing: ConnectListing = {
    id: "prod-gerador-caterpillar",
    companyId: "amatec",
    title: "Gerador Inverter Silencioso 3.5kVA",
    description: "Gasolina, arranque elétrico",
    category: "energia_solar",
    price: 480000,
    location: "Viana, Luanda",
    photos: ["https://example.com/generator.jpg"],
    status: "ativo",
    createdAt: Timestamp.now(),
  };

  const msg = generateListingWhatsAppMessage(listing, null, "Energia Solar & Inversores");
  assert.ok(msg.includes("Gerador Inverter Silencioso"), "Mensagem deve conter o título do produto");
  assert.ok(msg.includes("Venda Direta"), "Mensagem deve indicar venda direta AmaTec");

  const waUrl = getWhatsAppVendasLink(msg);
  assert.ok(waUrl.startsWith("https://wa.me/244951158866?text="), "Contacto de artigo individual deve ser enviado para 244951158866");
});

console.log("\n================================================================================");
console.log("   TODOS OS TESTES DA FASE 8 FORAM EXECUTADOS COM SUCESSO! 🛒🎉");
console.log("================================================================================\n");
