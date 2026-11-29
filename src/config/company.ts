import type { CompanyInfo } from "../types";

/**
 * Fonte oficial e central de dados cadastrais e de apresentação da Ama Tec.
 * Dados oficiais estabelecidos:
 * - Nome: AMA TEC PRESTAÇÃO DE SERVIÇOS & COMÉRCIO GERAL (SU)
 * - Marca: Ama Tec
 * - NIF: 5001399837
 * - Telefone/WhatsApp: 930 372 597
 * - Telefone adicional: 951 158 866
 * - E-mail: geral@amatec.ao
 * - Website: amatec.ao
 * - Endereço: Golf 2, Rua dos Príncipes, Luanda, Angola
 */
export const OFFICIAL_COMPANY_INFO: CompanyInfo = {
  companyId: "amatec",
  name: "AMA TEC - PRESTAÇÃO DE SERVIÇOS E COMÉRCIO GERAL (SU), LDA.",
  brandName: "Ama Tec",
  nif: "5001399837",
  phone: "930 372 597",
  phoneSecondary: "951 158 866",
  email: "geral@amatec.ao",
  website: "amatec.ao",
  address: "Distrito Urbano de Golf, Bairro Golf 2, Rua dos Príncipes, Casa nº 58, Kilamba Kiaxi, Luanda, Angola",
  operationalAddress: "Golf 2, Av. Pedro de Castro Van-Dúnem 'Loy', Luanda, Angola",
  logo: "/amatec-logo.png",
  logoUrl: "/amatec-logo.png",
  iban: "AO0040000041151227101 38",
  bankName: "BAI",
  bank: "BAI",
  accountNumber: "0040 0000 41151227101 38",
  taxRegime: "exclusao",
  taxProvisionPercentage: 0,
  expenseApprovalThreshold: 0,
  targetExpensePercentage: 0,
  allowNegotiation: true,
};

/**
 * Retorna os telefones formatados para apresentação consistente em documentos e cabeçalhos.
 */
export function getCompanyPhoneDisplay(info?: Partial<CompanyInfo>): string {
  const primary = info?.phone || OFFICIAL_COMPANY_INFO.phone;
  const secondary = info?.phoneSecondary || OFFICIAL_COMPANY_INFO.phoneSecondary;
  if (secondary && !primary.includes(secondary.replace(/\s+/g, ""))) {
    return `${primary} | ${secondary}`;
  }
  return primary;
}

/**
 * Garante que os dados da empresa possuam todos os campos oficiais preenchidos,
 * com fallback consistente para a fonte oficial caso algum campo esteja vazio.
 */
export function mergeWithOfficialCompanyInfo(current?: Partial<CompanyInfo> | null): CompanyInfo {
  if (!current) return { ...OFFICIAL_COMPANY_INFO };
  const rawLogoUrl = current.logoUrl || current.logo;
  const officialLogo = "/amatec-logo.png";
  const resolvedLogo = (rawLogoUrl && !rawLogoUrl.includes("amatec_logo.jpg")) ? rawLogoUrl : officialLogo;

  return {
    ...OFFICIAL_COMPANY_INFO,
    ...current,
    name: current.name || OFFICIAL_COMPANY_INFO.name,
    brandName: current.brandName || OFFICIAL_COMPANY_INFO.brandName,
    nif: current.nif || OFFICIAL_COMPANY_INFO.nif,
    phone: current.phone || OFFICIAL_COMPANY_INFO.phone,
    phoneSecondary: current.phoneSecondary || OFFICIAL_COMPANY_INFO.phoneSecondary,
    email: current.email || OFFICIAL_COMPANY_INFO.email,
    website: current.website || OFFICIAL_COMPANY_INFO.website,
    address: current.address || OFFICIAL_COMPANY_INFO.address,
    operationalAddress: current.operationalAddress || OFFICIAL_COMPANY_INFO.operationalAddress,
    logoUrl: resolvedLogo,
    logo: resolvedLogo,
  };
}
