/**
 * Configuração Central AGT — Ama Tec Gestão Tec
 * Base Legal: Decreto Presidencial 71/25 e Decreto Executivo 683/25
 */

// Leitor seguro que previne ReferenceError ("process is not defined") no browser ou build APK/Capacitor
const env = (k: string): string =>
  (typeof process !== "undefined" && process.env && process.env[k]) || "";

export const IS_PRODUCTION = env("NODE_ENV") === "production";
export const AGT_MODE = env("AGT_MODE") || "production";

// NIF oficial da empresa para efeitos fiscais e comunicação com a AGT
export const AGT_COMPANY_NIF = env("AGT_COMPANY_NIF") || "5001399837";

// Número de certificação de software oficial emitido pela AGT (vazio por defeito)
export const AGT_SOFTWARE_CERTIFICATE_NO = env("AGT_SOFTWARE_CERTIFICATE_NO").trim();

// Se vazio, identifica formalmente ambiente de testes não homologado
export const EFFECTIVE_SOFTWARE_CERT_NO = AGT_SOFTWARE_CERTIFICATE_NO !== ""
  ? AGT_SOFTWARE_CERTIFICATE_NO
  : "NÃO CERTIFICADO — TESTE";

export const IS_SOFTWARE_CERTIFIED = AGT_SOFTWARE_CERTIFICATE_NO !== "";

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
