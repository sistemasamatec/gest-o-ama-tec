/**
 * Configuração centralizada dos canais de WhatsApp da AmaTec 365.
 * Segrega o canal comercial de vendas da Pracinha do canal de assistência técnica/serviços.
 */

// 🛒 CANAL DE VENDAS DEDICADO — Pracinha AmaTec 365 (Marketplace, Artigos, Carrinho)
export const WHATSAPP_VENDAS = "244951158866";
export const WHATSAPP_VENDAS_DISPLAY = "+244 951 158 866";
export const WHATSAPP_VENDAS_RAW = "951158866";

// 🔧 CANAL DE SERVIÇOS TÉCNICOS & LEADS — Assistência técnica, solicitações e encaminhamento
export const WHATSAPP_SERVICOS = "244930372597";
export const WHATSAPP_SERVICOS_DISPLAY = "+244 930 372 597";
export const WHATSAPP_SERVICOS_RAW = "930372597";

/**
 * Gera link direto wa.me para o Canal de Vendas (Pracinha)
 */
export function getWhatsAppVendasLink(message: string): string {
  return `https://wa.me/${WHATSAPP_VENDAS}?text=${encodeURIComponent(message)}`;
}

/**
 * Gera link direto wa.me para o Canal de Serviços Técnicos (Assistência / Leads)
 */
export function getWhatsAppServicosLink(message: string): string {
  return `https://wa.me/${WHATSAPP_SERVICOS}?text=${encodeURIComponent(message)}`;
}
