import { generateSAFT, downloadSAFT } from './saftExport';
import { Employee, Payroll, Invoice, CompanyInfo, HRSettings } from '../types';
import { calculateIrt, PAYROLL_CONSTANTS } from '../constants/payrollRules';
import { calculatePayrollDetailed } from './payrollEngine';
import { auth } from '../firebase';

export const safeOpen = (url: string, target: string = '_blank') => {
  const a = document.createElement("a");
  a.href = url;
  a.target = target;
  if (target === "_blank") {
    a.rel = "noopener noreferrer";
  }
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};

export const parseInputNumber = (v: string | number): number | string => {
  if (typeof v === 'number') return v;
  if (!v) return "";
  
  let str = v.toString().replace(/\s/g, '');
  
  const lastDot = str.lastIndexOf('.');
  const lastComma = str.lastIndexOf(',');
  
  if (lastComma > lastDot) {
    str = str.replace(/\./g, '');
    str = str.replace(/,/g, '.');
  } else if (lastDot > lastComma && lastComma !== -1) {
    str = str.replace(/,/g, '');
  } else if (lastDot !== -1 && lastComma === -1) {
    const parts = str.split('.');
    if (parts.length > 2) {
      str = str.replace(/\./g, '');
    } else if (parts[1].length === 3) {
      str = str.replace(/\./g, '');
    }
  }
  
  if (str.startsWith('.')) str = '0' + str;
  if (str.startsWith('-.')) str = '-0.' + str.substring(2);
  
  const parsed = parseFloat(str);
  return Number.isNaN(parsed) ? "" : parsed;
};

export const calculatePayroll = (
  employee: Employee,
  revenue: number,
  absences: number,
  isPunctual: boolean,
  isParticipative: boolean,
  reportQuality: number,
  commissionAmount: number = 0,
  otherDiscounts: number = 0,
  options?: {
    overtimeHours?: number;
    lateMinutes?: number;
    advanceDeduction?: number;
    otherBonuses?: number;
    settings?: Partial<HRSettings>;
  }
) => {
  const result = calculatePayrollDetailed(
    {
      employee,
      revenueGenerated: revenue,
      absences,
      isPunctual,
      isParticipative,
      reportQuality,
      commissionAmount,
      otherDiscounts,
      overtimeHours: options?.overtimeHours,
      lateMinutes: options?.lateMinutes,
      advanceDeduction: options?.advanceDeduction,
      otherBonuses: options?.otherBonuses,
    },
    options?.settings,
  );

  return {
    bonusPercentage: result.bonusPercentage,
    grossSalary: result.grossSalary,
    inssEmployee: result.inssEmployee,
    taxableSalary: result.taxableSalary,
    irt: result.irt,
    netSalary: result.netSalary,
    inssEmployer: result.inssEmployer,
    absenceDeduction: result.absenceDeduction,
    lateDeduction: result.lateDeduction,
    advanceDeduction: result.advanceDeduction,
    overtimeAmount: result.overtimeAmount,
    commissionAmount: result.commissionAmount,
    otherDiscounts: result.otherDiscounts,
    calculationBreakdown: result.breakdown,
  };
};

export const exportPayrollToExcel = async (payrolls: Payroll[]) => {
  const XLSX = await import("./xlsxCompat");
  const worksheet = XLSX.utils.json_to_sheet(payrolls.map(p => ({
    "Mês": p.month,
    "Nome": p.employeeName,
    "NIF / BI": p.employeeNif || "-",
    "Salário Base": p.baseSalary,
    "Subsídio Alimentação": p.foodSubsidy,
    "Subsídio Transporte": p.transportSubsidy,
    "Outros Subsídios": p.otherSubsidies,
    "Comissões (OS)": p.commissionAmount || 0,
    "Horas Extras (Kz)": p.overtimeAmount || 0,
    "Receita Gerada": p.revenueGenerated,
    "Faltas (Nº)": p.absences,
    "Pontualidade": p.isPunctual ? "Sim" : "Não",
    "Participação": p.isParticipative ? "Sim" : "Não",
    "Qualidade Relatório (%)": p.reportQuality,
    "Bónus (%)": p.bonusPercentage,
    "Salário Bruto": p.grossSalary,
    "INSS Trab. (3%)": p.inssEmployee,
    "Matéria Colectável": p.taxableSalary,
    "IRT (OGE 2026)": p.irt,
    "Adiantamentos": p.advanceDeduction || 0,
    "Outros Descontos": (p.otherDiscounts || 0) + (p.absenceDeduction || 0) + (p.lateDeduction || 0),
    "Salário Líquido": p.netSalary,
    "INSS Empregador (8%)": p.inssEmployer,
    "Estado": p.status || (p.transactionId ? "pago" : "rascunho")
  })));
  
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Folha Salarial");
  XLSX.writeFile(workbook, `Folha_Salarial_${new Date().toISOString().split('T')[0]}.xlsx`);
};

export const exportToExcel = async (data: any[], filename: string) => {
  if (data.length === 0) return;
  const XLSX = await import("./xlsxCompat");
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Dados");
  XLSX.writeFile(workbook, `${filename}.xlsx`);
};

export const exportToCSV = async (data: any[], filename: string) => {
  if (data.length === 0) return;
  const XLSX = await import("./xlsxCompat");
  const worksheet = XLSX.utils.json_to_sheet(data);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const exportSAFT = (
  invoices: any[],
  companyInfo: CompanyInfo,
  month: string,
  clients?: any[],
) => {
  const safePeriod = month && month !== 'todos' ? month : new Date().toISOString().slice(0, 7);
  let startDate = '';
  let endDate = '';
  let exportYear = new Date().getFullYear();
  let exportMonth = new Date().getMonth() + 1;

  if (/^\d{4}$/.test(safePeriod)) {
    exportYear = parseInt(safePeriod, 10);
    exportMonth = 12;
    startDate = `${safePeriod}-01-01`;
    endDate = `${safePeriod}-12-31`;
  } else if (/^\d{4}-Q[1-4]$/.test(safePeriod)) {
    const [yr, qPart] = safePeriod.split('-Q');
    exportYear = parseInt(yr, 10);
    const q = parseInt(qPart, 10);
    const startM = (q - 1) * 3 + 1;
    const endM = q * 3;
    exportMonth = endM;
    const lastDay = new Date(exportYear, endM, 0).getDate();
    startDate = `${yr}-${String(startM).padStart(2, '0')}-01`;
    endDate = `${yr}-${String(endM).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  } else {
    const [yrStr, mStr] = safePeriod.split('-');
    exportYear = parseInt(yrStr, 10) || exportYear;
    exportMonth = parseInt(mStr, 10) || exportMonth;
    const lastDay = new Date(exportYear, exportMonth, 0).getDate();
    const paddedM = String(exportMonth).padStart(2, '0');
    startDate = `${exportYear}-${paddedM}-01`;
    endDate = `${exportYear}-${paddedM}-${String(lastDay).padStart(2, '0')}`;
  }

  const clientById = new Map((clients || []).map((c: any) => [c.id, c]));
  const saftClients = Array.from(new Set(invoices.map((i) => i.clientId || 'CF'))).map((id) => {
    const known = clientById.get(id);
    const matching = invoices.find((i) => (i.clientId || 'CF') === id);
    return {
      id,
      name: known?.name || matching?.clientName || 'Cliente Genérico',
      nif: known?.nif || matching?.clientNif || '999999999',
      address: known?.address || matching?.clientAddress || 'Desconhecido',
      city: known?.city || 'Luanda',
      country: 'AO',
    } as any;
  });

  const xmlContent = generateSAFT(invoices, saftClients, companyInfo, startDate, endDate);
  downloadSAFT(xmlContent, exportYear, exportMonth);
};

export const sendWhatsAppNotification = (to: string, message: string, type: string) => {
  try {
    const cleanPhone = String(to).replace(/\D/g, '');
    const formattedPhone = cleanPhone.startsWith('244') ? cleanPhone : `244${cleanPhone}`;
    
    const url = type === "whatsapp" 
      ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`
      : `sms:${cleanPhone}?body=${encodeURIComponent(message)}`;
      
    const a = document.createElement("a");
    a.href = url;
    a.target = type === "whatsapp" ? "_blank" : "_self";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch (error) {
    console.error('Error preparing notification:', error);
  }
};

export const matchesPaymentMethod = (docPaymentMethod?: string, filterMethod?: string): boolean => {
  if (!filterMethod || filterMethod === "todos") return true;
  if (!docPaymentMethod) return false;

  const docNorm = docPaymentMethod.toLowerCase().trim();
  const filterNorm = filterMethod.toLowerCase().trim();

  if (docNorm === filterNorm) return true;

  // Cash / Dinheiro / Numerário
  if (filterNorm.includes("dinheiro") || filterNorm.includes("cash") || filterNorm.includes("numerário") || filterNorm.includes("numerario")) {
    return docNorm.includes("dinheiro") || docNorm.includes("cash") || docNorm.includes("numerário") || docNorm.includes("numerario") || docNorm.includes("especie") || docNorm.includes("espécie");
  }

  // Transferência / Banco / Depósito
  if (filterNorm.includes("transferência") || filterNorm.includes("transferencia") || filterNorm.includes("bancária") || filterNorm.includes("bancaria")) {
    return docNorm.includes("transfer") || docNorm.includes("banco") || docNorm.includes("depósito") || docNorm.includes("deposito");
  }

  // Multicaixa / Express / TPA
  if (filterNorm.includes("express") || filterNorm.includes("multicaixa") || filterNorm.includes("tpa")) {
    return docNorm.includes("express") || docNorm.includes("multicaixa") || docNorm.includes("tpa");
  }

  return docNorm.includes(filterNorm) || filterNorm.includes(docNorm);
};

export interface NotificationTemplateData {
  clientName?: string;
  osId?: string;
  osStatus?: string;
  faturaId?: string;
  equipamento?: string;
  amount?: string | number;
  portalUrl?: string;
  [key: string]: any;
}

export const formatNotificationMessage = (
  template: string,
  data: NotificationTemplateData
): string => {
  if (!template) return "";

  let result = template;

  const replacements: [RegExp, string][] = [
    [/\{\{cliente_nome\}\}/gi, data.clientName || ""],
    [/\{\{client_name\}\}/gi, data.clientName || ""],
    [/\{\{clienteName\}\}/gi, data.clientName || ""],
    [/\{\{cliente\}\}/gi, data.clientName || ""],
    [/\{clientName\}/gi, data.clientName || ""],
    [/\{cliente_nome\}/gi, data.clientName || ""],
    [/\{cliente\}/gi, data.clientName || ""],

    [/\{\{os_id\}\}/gi, data.osId || ""],
    [/\{\{osId\}\}/gi, data.osId || ""],
    [/\{\{os_number\}\}/gi, data.osId || ""],
    [/\{osId\}/gi, data.osId || ""],
    [/\{os_id\}/gi, data.osId || ""],
    [/\{os_number\}/gi, data.osId || ""],

    [/\{\{os_status\}\}/gi, data.osStatus || ""],
    [/\{\{status\}\}/gi, data.osStatus || ""],
    [/\{os_status\}/gi, data.osStatus || ""],
    [/\{status\}/gi, data.osStatus || ""],

    [/\{\{fatura_id\}\}/gi, data.faturaId || ""],
    [/\{\{faturaId\}\}/gi, data.faturaId || ""],
    [/\{fatura_id\}/gi, data.faturaId || ""],
    [/\{faturaId\}/gi, data.faturaId || ""],

    [/\{\{equipamento\}\}/gi, data.equipamento || ""],
    [/\{\{device\}\}/gi, data.equipamento || ""],
    [/\{equipamento\}/gi, data.equipamento || ""],
    [/\{device\}/gi, data.equipamento || ""],

    [/\{\{valor\}\}/gi, data.amount !== undefined ? String(data.amount) : ""],
    [/\{valor\}/gi, data.amount !== undefined ? String(data.amount) : ""],

    [/\{\{link_portal\}\}/gi, data.portalUrl || ""],
    [/\{\{portal_url\}\}/gi, data.portalUrl || ""],
    [/\{link_portal\}/gi, data.portalUrl || ""],
    [/\{portal_url\}/gi, data.portalUrl || ""],
  ];

  for (const [pattern, replacement] of replacements) {
    result = result.replace(pattern, replacement);
  }

  return result;
};

export const sendEmailNotification = async (to: string, subject: string, html: string) => {
  try {
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
    const res = await fetch('/api/emails/send', {
       method: 'POST',
       headers: {
         'Content-Type': 'application/json',
         ...(token ? { Authorization: `Bearer ${token}` } : {}),
       },
       body: JSON.stringify({ to, subject, html })
    });
    const data = await res.json();
    if (!data.success) {
      console.error("Failed to send email", data.error);
    }
    return data;
  } catch (error) {
    console.error('Error sending email notification:', error);
  }
};

/**
 * Validates invoice compliance (Angola AGT / CIVA rules)
 */
export interface InvoiceValidationReport {
  valid: boolean;
  errors: string[];
}

export function validateInvoiceCompliance(invoice: any): InvoiceValidationReport {
  const errors: string[] = [];

  // Required core fields
  if (!invoice.invoiceNo && !invoice.invoiceNumber) {
    errors.push("O número de fatura (invoiceNo/invoiceNumber) é obrigatório.");
  }
  if (!invoice.date) {
    errors.push("A data do documento (date) é obrigatória.");
  }
  if (!invoice.clientName) {
    errors.push("O nome do cliente (clientName) é obrigatório.");
  }
  if (!invoice.companyNif) {
    errors.push("O NIF do emitente (companyNif) é obrigatório.");
  }
  if (invoice.totalAmount === undefined || invoice.totalAmount === null) {
    errors.push("O valor total da fatura (totalAmount) é obrigatório.");
  }

  // Items validation
  if (!invoice.items || !Array.isArray(invoice.items) || invoice.items.length === 0) {
    errors.push("A fatura deve conter pelo menos um item nas linhas de venda.");
  } else {
    invoice.items.forEach((item: any, idx: number) => {
      if (!item.description) {
        errors.push(`Linha ${idx + 1}: Descrição do item é obrigatória.`);
      }
      if (item.unitPrice === undefined || item.unitPrice === null) {
        errors.push(`Linha ${idx + 1}: Preço unitário é obrigatório.`);
      }
      if (item.quantity === undefined || item.quantity === null || item.quantity <= 0) {
        errors.push(`Linha ${idx + 1}: Quantidade deve ser maior que zero.`);
      }

      // CIVA 0% Exemption rule check
      if (Number(item.taxRate) === 0) {
        const itemCode = item.exemptionCode || invoice.exemptionCode;
        const itemReason = item.exemptionReason || invoice.exemptionReason;

        if (!itemCode) {
          errors.push(`Linha ${idx + 1}: Código de isenção de IVA (exemptionCode) é obrigatório para taxa 0%.`);
        } else if (!["M00", "M10", "M11", "M12", "M13", "M14", "M15", "M16"].includes(itemCode)) {
          errors.push(`Linha ${idx + 1}: Código de isenção '${itemCode}' é inválido para a tabela AGT.`);
        }

        if (!itemReason || itemReason.trim().length < 5) {
          errors.push(`Linha ${idx + 1}: Motivo legal de isenção (exemptionReason) é obrigatório para taxa 0%.`);
        }
      }
    });
  }

  // Total tax zero exemption check
  const hasZeroTaxLine = invoice.items?.some((item: any) => Number(item.taxRate) === 0);
  const isZeroTaxTotal = Number(invoice.taxAmount || 0) === 0;
  if ((hasZeroTaxLine || isZeroTaxTotal) && invoice.items?.length > 0) {
    const mainCode = invoice.exemptionCode || (invoice.items && invoice.items[0]?.exemptionCode);
    const mainReason = invoice.exemptionReason || (invoice.items && invoice.items[0]?.exemptionReason);

    if (!mainCode) {
      errors.push("Cabeçalho da fatura: Código de isenção (exemptionCode) é obrigatório para faturas sem IVA.");
    }
    if (!mainReason || mainReason.trim().length < 5) {
      errors.push("Cabeçalho da fatura: Motivo legal de isenção (exemptionReason) é obrigatório para faturas sem IVA.");
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Validates structural and content compliance of SAF-T (AO) XML files
 */
export function validateSaftXmlSchema(xmlContent: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!xmlContent) {
    return { valid: false, errors: ["O conteúdo do ficheiro SAF-T está vazio."] };
  }

  // Check required root and namespace
  if (!xmlContent.includes("<AuditFile") || !xmlContent.includes("AuditFile")) {
    errors.push("Erro de Schema: Tag de raiz <AuditFile> não encontrada.");
  }

  // Header validation
  if (!xmlContent.includes("<Header>") || !xmlContent.includes("</Header>")) {
    errors.push("Erro de Schema: Secção <Header> obrigatória em falta.");
  } else {
    if (!xmlContent.includes("<SoftwareCertificateNumber>")) {
      errors.push("Erro de Schema: Licença de software homologada <SoftwareCertificateNumber> em falta.");
    }
    if (!xmlContent.includes("<AuditFileVersion>")) {
      errors.push("Erro de Schema: Versão do SAF-T <AuditFileVersion> em falta.");
    }
  }

  // MasterFiles section
  if (!xmlContent.includes("<MasterFiles>") || !xmlContent.includes("</MasterFiles>")) {
    errors.push("Erro de Schema: Secção <MasterFiles> em falta.");
  }

  // SourceDocuments (SalesInvoices) section
  if (!xmlContent.includes("<SourceDocuments>") || !xmlContent.includes("</SourceDocuments>")) {
    errors.push("Erro de Schema: Secção <SourceDocuments> em falta.");
  } else {
    if (!xmlContent.includes("<SalesInvoices>") || !xmlContent.includes("</SalesInvoices>")) {
      errors.push("Erro de Schema: Sub-secção de vendas <SalesInvoices> em falta.");
    }
  }

  // CIVA Compliance: Verify that all 0% tax references inside SourceDocuments have corresponding Exemption Reason and Code
  const sourceDocsSection = xmlContent.split("<SourceDocuments>")[1] || "";
  const zeroTaxCount = (sourceDocsSection.match(/<TaxPercentage>0\.00<\/TaxPercentage>/g) || []).length;
  const exemptionReasons = (sourceDocsSection.match(/<TaxExemptionReason>/g) || []).length;
  const exemptionCodes = (sourceDocsSection.match(/<TaxExemptionCode>/g) || []).length;

  if (zeroTaxCount > 0) {
    if (exemptionReasons < zeroTaxCount) {
      errors.push(`Conformidade CIVA: Existem ${zeroTaxCount} referências a taxa 0.00% nos documentos de venda, mas apenas ${exemptionReasons} tags <TaxExemptionReason> foram declaradas.`);
    }
    if (exemptionCodes < zeroTaxCount) {
      errors.push(`Conformidade CIVA: Existem ${zeroTaxCount} referências a taxa 0.00% nos documentos de venda, mas apenas ${exemptionCodes} tags <TaxExemptionCode> foram declaradas.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Timestamp utilities to convert various timestamp representations safely
 */
export const timestampUtils = {
  /**
   * Safely converts any Firestore Timestamp or Date representations to Unix milliseconds
   */
  toMs(val: any): number {
    if (!val) return Date.now();
    if (typeof val === "number") return val;
    if (typeof val.toMillis === "function") return val.toMillis();
    if (typeof val.seconds === "number") return val.seconds * 1000 + Math.floor((val.nanoseconds || 0) / 1000000);
    if (val instanceof Date) return val.getTime();
    if (typeof val === "string") {
      const parsed = Date.parse(val);
      return isNaN(parsed) ? Date.now() : parsed;
    }
    return Date.now();
  },

  /**
   * Safely converts to Date object
   */
  toDate(val: any): Date {
    return new Date(this.toMs(val));
  },

  /**
   * Formats into ISO YYYY-MM-DD
   */
  toDateString(val: any): string {
    const d = this.toDate(val);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  },

  /**
   * Formats into ISO YYYY-MM-DDTHH:MM:SS
   */
  toSystemEntryString(val: any): string {
    const d = this.toDate(val);
    const dateStr = this.toDateString(d);
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const seconds = String(d.getSeconds()).padStart(2, "0");
    return `${dateStr}T${hours}:${minutes}:${seconds}`;
  },

  /**
   * Formats standard Angolan display date/time (e.g. "18/07/2026 15:30:10")
   */
  formatAngolanDateTime(val: any): string {
    const d = this.toDate(val);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const seconds = String(d.getSeconds()).padStart(2, "0");
    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
  }
};

export const safeFmt = (val: any): string => {
  if (val === null || val === undefined) return "0";
  const num = Number(val);
  if (isNaN(num)) return "0";
  return num.toLocaleString();
};

export const safeStringDate = (val: any): string => {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (typeof val === "object" && typeof val.toDate === "function") {
    try {
      return val.toDate().toISOString();
    } catch {
      return "";
    }
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (typeof val === "object" && typeof val.seconds === "number") {
    return new Date(val.seconds * 1000).toISOString();
  }
  return String(val);
};

/**
 * Preserves the user's chosen phone format (e.g. "+244 924 509 164" or "922018397")
 * while trimming outer whitespace and collapsing repeated internal spaces.
 */
export const sanitizePhoneForStorage = (value: unknown): string => {
  if (typeof value !== "string") {
    if (value === null || value === undefined) return "";
    return String(value).trim().replace(/\s+/g, " ");
  }
  return value.trim().replace(/\s+/g, " ");
};

/**
 * Validates Angolan and international phone numbers, accepting both spaced
 * international formats (e.g. "+244 924 509 164") and 9-digit local numbers
 * (e.g. "922018397"). Empty values return true (required checks are separate).
 */
export const isValidPhoneNumber = (value: unknown): boolean => {
  const cleaned = sanitizePhoneForStorage(value);
  if (!cleaned) return true;
  if (!/^\+?[\d\s()-]+$/.test(cleaned)) return false;
  if (cleaned.indexOf("+", 1) !== -1) return false;

  const digits = cleaned.replace(/\D/g, "");
  if (digits.startsWith("244")) {
    return digits.length === 12;
  }
  return digits.length >= 9 && digits.length <= 15;
};
