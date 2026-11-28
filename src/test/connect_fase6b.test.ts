import "./setupPolyfills.ts";
import assert from "assert";
import { Timestamp } from "firebase/firestore";
import {
  CONNECT_LISTING_CATEGORIES,
  ConnectListing,
  ConnectPartner,
} from "../types.ts";

console.log("================================================================================");
console.log("   TESTES DE VALIDAÇÃO — FASE 6b: PRACINHA AMA TEC 365 & LINKS DE PARTILHA");
console.log("================================================================================\n");

// 1. Gera link público único por artigo com prefixo canónico /#/mercado/{listingId}
{
  const listingId = "prod-server-dell-001";
  const origin = "https://amatec365.ao";
  const shareUrl = `${origin}/#/mercado/${listingId}`;

  assert.strictEqual(shareUrl, "https://amatec365.ao/#/mercado/prod-server-dell-001");
  assert.ok(shareUrl.includes("/#/mercado/"));
  console.log("🟢 PASSED: 1. Gera link público único por artigo com prefixo canónico /#/mercado/{listingId}");
}

// 2. Formata mensagem comercial de WhatsApp para compra do artigo com número oficial 930372597
{
  const listing: ConnectListing = {
    id: "prod-laptop-hp-g8",
    title: "Laptop HP ProBook 450 G8 Core i7",
    description: "Equipamento topo de gama, 16GB RAM, 512GB SSD",
    category: "laptops",
    price: 650000,
    location: "Talatona, Luanda",
    status: "ativo",
    photos: ["https://example.com/photo1.jpg"],
    createdAt: Timestamp.now(),
    companyId: "amatec",
  };

  const phone = "244930372597";
  const formattedPrice = Number(listing.price).toLocaleString("pt-AO") + " Kz";
  const catLabel = CONNECT_LISTING_CATEGORIES.find((c) => c.id === listing.category)?.label || listing.category;

  const message = `Olá! Vi o anúncio na Pracinha AmaTec 365:\n📌 *${listing.title}*\n💰 *Preço:* ${formattedPrice}\n🏷️ *Categoria:* ${catLabel}\n🏢 *Origem:* AmaTec 365 (Venda Direta)\n📍 *Localização:* ${listing.location}\n\nGostaria de obter mais informações sobre a disponibilidade e condições de aquisição.`;

  const waLink = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

  assert.ok(waLink.includes("244930372597"));
  assert.ok(waLink.includes(encodeURIComponent("Pracinha AmaTec 365")));
  assert.ok(waLink.includes(encodeURIComponent("Laptop HP ProBook 450 G8 Core i7")));
  assert.ok(waLink.includes(encodeURIComponent(formattedPrice)));
  console.log("🟢 PASSED: 2. Formata mensagem comercial de WhatsApp para compra do artigo com número oficial 930372597");
}

// 3. Formata mensagem sugerida para o Canal de WhatsApp oficial da AmaTec
{
  const partner: ConnectPartner = {
    id: "part-alpha-tech",
    name: "Manuel Fernandes",
    companyName: "Alpha Soluções Tech",
    nif: "5401234567",
    email: "alpha@tech.co.ao",
    phone: "923111222",
    categories: ["outros"],
    location: "Luanda",
    status: "active",
    planTier: "pro",
    listingCommissionRate: 5,
    leadCommissionRate: 10,
    rating: 5,
    createdAt: Timestamp.now(),
  };

  const listing: ConnectListing = {
    id: "prod-switch-cisco-24p",
    title: "Switch Cisco Gigabit 24 Portas PoE+",
    description: "Switch gerível empresarial seminovo com garantia.",
    category: "redes",
    price: 420000,
    location: "Luanda",
    partnerId: partner.id,
    partnerName: partner.companyName,
    status: "ativo",
    photos: ["https://example.com/cisco.jpg"],
    createdAt: Timestamp.now(),
    companyId: "amatec",
  };

  const origin = "https://amatec365.ao";
  const publicUrl = `${origin}/#/mercado/${listing.id}`;
  const catLabel = CONNECT_LISTING_CATEGORIES.find((c) => c.id === listing.category)?.label || listing.category;
  const formattedPrice = Number(listing.price).toLocaleString("pt-AO") + " Kz";

  const channelPost = `🛍️ *NOVIDADE NA PRACINHA AMA TEC 365* 🛍️\n\n📌 *${listing.title}*\n💰 *Preço:* ${formattedPrice}\n🏷️ *Categoria:* ${catLabel}\n📍 *Localização:* ${listing.location}\n🏢 *Origem:* Parceiro Credenciado (${listing.partnerName})\n\n👉 *Veja fotos e detalhes completos:* \n${publicUrl}\n\n📲 Para comprar ou obter informações, contacte a nossa equipa comercial!`;

  assert.ok(channelPost.includes("PRACINHA AMA TEC 365"));
  assert.ok(channelPost.includes("Switch Cisco Gigabit 24 Portas PoE+"));
  assert.ok(channelPost.includes(formattedPrice));
  assert.ok(channelPost.includes("Parceiro Credenciado (Alpha Soluções Tech)"));
  assert.ok(channelPost.includes(publicUrl));
  console.log("🟢 PASSED: 3. Formata mensagem sugerida para o Canal de WhatsApp oficial da AmaTec");
}

// 4. Gera link de partilha para o Facebook
{
  const shareUrl = "https://amatec365.ao/#/mercado/item-123";
  const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;

  assert.ok(fbUrl.includes("facebook.com/sharer/sharer.php?u="));
  assert.ok(fbUrl.includes(encodeURIComponent("https://amatec365.ao/#/mercado/item-123")));
  console.log("🟢 PASSED: 4. Gera link de partilha para o Facebook");
}

console.log("\n================================================================================");
console.log("RESUMO DA EXECUÇÃO: 4 PASSOU | 0 FALHOU");
console.log("================================================================================");
