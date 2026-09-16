import { generateSAFT, downloadSAFT } from "./saftExport";
import { validateSaftXmlSchema } from "./utils";

export interface SaftExportReport {
  xml: string;
  valid: boolean;
  errors: string[];
}

/**
 * Generates and validates SAF-T (AO) XML content in a single step using utils.ts validators.
 */
export function exportAndValidateSAFT(
  invoices: any[],
  clients: any[],
  companyInfo: any,
  startDate: string,
  endDate: string
): SaftExportReport {
  // 1. Generate XML
  const xml = generateSAFT(invoices, clients, companyInfo, startDate, endDate);

  // 2. Validate structural compliance
  const { valid, errors } = validateSaftXmlSchema(xml);

  return {
    xml,
    valid,
    errors
  };
}

/**
 * Trigger client-side browser download for SAF-T file
 */
export function downloadValidatedSAFT(xmlContent: string, year: number, month: number): void {
  downloadSAFT(xmlContent, year, month);
}

export const saftDownload = {
  exportAndValidateSAFT,
  downloadValidatedSAFT
};
