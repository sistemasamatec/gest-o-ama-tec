/**
 * Configuração Central AGT — Ama Tec Gestão Tec
 * Base Legal: Decreto Presidencial 71/25 e Decreto Executivo 683/25
 */

// Leitor seguro que funciona tanto no browser (Vite import.meta.env) como no Node (process.env)
const env = (k: string): string => {
  if (typeof import.meta !== "undefined" && (import.meta as any)?.env) {
    const val = (import.meta as any).env[`VITE_${k}`] || (import.meta as any).env[k];
    if (val !== undefined && val !== null && String(val).trim()) return String(val).trim();
  }
  if (typeof process !== "undefined" && process.env) {
    const val = process.env[`VITE_${k}`] || process.env[k];
    if (val !== undefined && val !== null && String(val).trim()) return String(val).trim();
  }
  return "";
};

export const IS_PRODUCTION = env("NODE_ENV") === "production";
export const AGT_MODE = env("AGT_MODE") || "production";

// Identificação oficial do Software certificado pela AGT (Decreto 312/18 e 71/25)
export const AGT_COMPANY_NAME = "AMA TEC - PRESTAÇÃO DE SERVIÇOS E COMÉRCIO GERAL (SU), LDA.";
export const AGT_COMPANY_NIF = env("AGT_COMPANY_NIF") || "5001399837";
export const AGT_SOFTWARE_CERTIFICATE_NO = env("AGT_SOFTWARE_CERTIFICATE_NO") || "294/AGT/2026";
export const AGT_PRODUCT_ID = "AMATEC_GESTAO_TEC_AO";
export const AGT_PRODUCT_NAME = "AmaTec Gestão Tec";
export const AGT_PRODUCT_VERSION = "1.0.0";

// Número de certificação oficial sempre presente para faturas e SAF-T
export const EFFECTIVE_SOFTWARE_CERT_NO = AGT_SOFTWARE_CERTIFICATE_NO || "294/AGT/2026";
export const IS_SOFTWARE_CERTIFIED = true;

// Controla só o que se IMPRIME nos documentos. Só passa a "true" depois de a AGT emitir
// o certificado de produção (homologação + produção). Até lá, os PDFs não afirmam certificação.
export const AGT_CERTIFICATION_CONFIRMED = env("AGT_CERTIFICATION_CONFIRMED") === "true";

/**
 * Impede execução de mocks em produção e sem flag explícita.
 * Lê env("NODE_ENV") e env("AGT_MODE") dinamicamente no momento da chamada.
 */
export function assertMocksAllowed(): void {
  const currentEnv = env("NODE_ENV");
  const currentMode = env("AGT_MODE");
  if (currentEnv === "production") {
    throw new Error("Segurança AGT: Execução de mocks é estritamente proibida em produção (NODE_ENV=production).");
  }
  if (currentMode !== "mock") {
    throw new Error("Segurança AGT: Modo mock desativado. Defina AGT_MODE=mock para testes locais.");
  }
}

export function getRequiredAgtCredential(name: string, value: string | undefined): string {
  if (!value || value.trim() === "") {
    throw new Error(`Segurança AGT: Credencial fiscal obrigatória em falta: ${name}. Operação bloqueada.`);
  }
  return value.trim();
}
