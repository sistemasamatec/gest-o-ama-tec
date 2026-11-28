/**
 * Fonte única de verdade do regime fiscal (IVA).
 * O regime define-se em Configurações → Conformidade AGT (companyInfo.taxRegime).
 * Todos os ecrãs (POS, faturas, finanças) devem ler daqui, nunca fixar 0/7/14 no código.
 * Documentos já emitidos guardam a sua própria taxa e não são afetados por uma mudança de regime.
 */
import type { CompanyInfo } from "../types";

export type TaxRegime = "geral" | "simplificado" | "exclusao";

export const DEFAULT_TAX_REGIME: TaxRegime = "exclusao";

/** Taxa de IVA (%) por regime. */
export const VAT_RATE_BY_REGIME: Record<TaxRegime, number> = {
  exclusao: 0,
  simplificado: 7,
  geral: 14,
};

type RegimeSource = Pick<CompanyInfo, "taxRegime"> | null | undefined;

export const getTaxRegime = (info: RegimeSource): TaxRegime =>
  info?.taxRegime && info.taxRegime in VAT_RATE_BY_REGIME
    ? info.taxRegime
    : DEFAULT_TAX_REGIME;

/** Taxa de IVA (%) a aplicar por defeito em documentos novos. */
export const getDefaultVatRate = (info: RegimeSource): number =>
  VAT_RATE_BY_REGIME[getTaxRegime(info)];

/** Motivo/código de isenção por defeito (configurável em Configurações). */
export const FALLBACK_EXEMPTION_CODE = "M02";
export const FALLBACK_EXEMPTION_REASON = "Regime de Não Sujeição";

export const getDefaultExemption = (
  info: (RegimeSource & { defaultExemptionCode?: string; defaultExemptionReason?: string }) | null | undefined,
): { code: string; reason: string } => ({
  code: info?.defaultExemptionCode || FALLBACK_EXEMPTION_CODE,
  reason: info?.defaultExemptionReason || FALLBACK_EXEMPTION_REASON,
});
