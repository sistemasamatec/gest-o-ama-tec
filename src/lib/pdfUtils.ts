import { safeOpen } from './utils';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import { Invoice, Client, InvoiceItem, TechnicalReport, Payroll, StockItem, CompanyInfo, Transaction, ServiceOrder } from '../types';
import { mergeWithOfficialCompanyInfo, getCompanyPhoneDisplay } from '../config/company';
import { EFFECTIVE_SOFTWARE_CERT_NO, AGT_CERTIFICATION_CONFIRMED } from './agtConfig';

/**
 * Mapeamento oficial de motivos legais de isenção de IVA para AGT (Angola)
 */
export const getExemptionLegalText = (code?: string, customReason?: string): string => {
  if (customReason && typeof customReason === 'string' && customReason.trim() !== '' && customReason.trim() !== '0') {
    return customReason.trim();
  }
  switch (code) {
    case 'M00':
      return 'Isento nos termos do artigo 9.º do CIVA';
    case 'M02':
      return 'Transmissão de bens e serviços não sujeitos';
    case 'M04':
      return 'Isento nos termos da alínea a) do artigo 12.º do CIVA (Regime de Exclusão)';
    case 'M10':
      return 'Isento nos termos da alínea a) do n.º 1 do artigo 12.º do CIVA';
    case 'M11':
      return 'Isento nos termos da alínea b) do n.º 1 do artigo 12.º do CIVA';
    case 'M12':
      return 'Isento nos termos da alínea c) do n.º 1 do artigo 12.º do CIVA';
    case 'M13':
      return 'Isento nos termos da alínea d) do n.º 1 do artigo 12.º do CIVA';
    case 'M14':
      return 'Isento nos termos da alínea e) do n.º 1 do artigo 12.º do CIVA';
    case 'M15':
      return 'Isento nos termos da alínea f) do n.º 1 do artigo 12.º do CIVA';
    case 'M16':
      return 'Isento nos termos da alínea g) do n.º 1 do artigo 12.º do CIVA';
    default:
      return 'Isento nos termos da alínea a) do artigo 12.º do CIVA (Regime de Exclusão)';
  }
};

export const generateQRCode = async (text: string): Promise<string | null> => {
  try {
    return await QRCode.toDataURL(text, { margin: 1, width: 100 });
  } catch (err) {
    console.error('Error generating QR code', err);
    return null;
  }
};

const loadImageAsync = (url: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    setTimeout(() => reject(new Error('Image fetch timeout')), 3000);
    img.src = url;
  });
};

export const drawAmaTecLogo = async (doc: any, x: number, y: number, companyInfo?: CompanyInfo, maxTextWidth: number = 85) => {
  const comp = mergeWithOfficialCompanyInfo(companyInfo);
  const companyName = comp.name;
  const brandName = comp.brandName || "Ama Tec";
  const primaryColor = [30, 58, 138]; // Deep Blue
  const accentColor = [59, 130, 246]; // Bright Blue
  
  let imageDrawn = false;
  const resolvedLogoUrl = (comp.logoUrl && !comp.logoUrl.includes("amatec_logo.jpg")) ? comp.logoUrl : "/amatec-logo.png";
  const candidateUrls = [resolvedLogoUrl, "/amatec-logo.png", "/logo.png", "/icon-512.png", "/logo.svg", "/amatec-logo.svg"].filter(Boolean) as string[];

  for (const url of candidateUrls) {
    try {
      const img = await loadImageAsync(url);
      const ratio = (img.width && img.height) ? img.width / img.height : 1;
      let width = 20;
      let height = 20;
      
      if (ratio > 1) {
         height = width / ratio;
      } else {
         width = height * ratio;
      }
      
      const yOffset = (20 - height) / 2;
      
      let format = 'PNG';
      if (url.toLowerCase().includes('image/jpeg') || url.toLowerCase().includes('image/jpg') || url.toLowerCase().endsWith('.jpg') || url.toLowerCase().endsWith('.jpeg')) {
        format = 'JPEG';
      } else if (url.toLowerCase().includes('image/webp') || url.toLowerCase().endsWith('.webp')) {
        format = 'WEBP';
      }
      
      doc.addImage(img, format, x, y + yOffset, width, height);
      imageDrawn = true;
      break;
    } catch {
      // Continue to next candidate
    }
  }

  if (!imageDrawn) {
    // Vector fallback for environments without DOM image loading
    doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.roundedRect(x, y, 16, 16, 3, 3, 'F');
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.8);
    doc.line(x + 3, y + 13, x + 8, y + 3);
    doc.line(x + 8, y + 3, x + 13, y + 13);
    doc.line(x + 5.5, y + 9.5, x + 10.5, y + 9.5);
  }
  
  // Company Name
  doc.setFont("helvetica", "bold");
  doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  
  if (companyName.length > 35) {
    doc.setFontSize(9.5);
  } else if (companyName.length > 20) {
    doc.setFontSize(11);
  } else {
    doc.setFontSize(14);
  }
  
  const nameLines = doc.splitTextToSize(companyName, maxTextWidth);
  const textX = x + 22;
  const startY = y + 4.5;
  doc.text(nameLines, textX, startY);
  
  const fontSize = doc.internal.getFontSize();
  const nameHeight = nameLines.length * (fontSize * 0.38);

  // Subtitle / Brand
  doc.setFontSize(7.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
  const brandY = startY + nameHeight + 1;
  doc.text(`${brandName} — Serviços Tecnológicos & Soluções Digitais`, textX, brandY);
  
  // Slogan
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text("Amamos a Electrônica e Tecnologia", textX, brandY + 3.2);
  
  // Decorative tech line
  doc.setDrawColor(accentColor[0], accentColor[1], accentColor[2]);
  doc.setLineWidth(0.4);
  const lineY = Math.max(y + 22, brandY + 5.5);
  doc.line(x, lineY, x + Math.min(maxTextWidth + 18, 95), lineY);
};

export const numberToWords = (num: number): string => {
  const units = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove"];
  const teens = ["dez", "onze", "doze", "treze", "catorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
  const tens = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
  const hundreds = ["", "cem", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

  if (num === 0) return "zero";
  if (num < 0) return "menos " + numberToWords(Math.abs(num));

  let words = "";

  if (Math.floor(num / 1000000) > 0) {
    words += numberToWords(Math.floor(num / 1000000)) + (Math.floor(num / 1000000) === 1 ? " milhão " : " milhões ");
    num %= 1000000;
  }

  if (Math.floor(num / 1000) > 0) {
    words += (Math.floor(num / 1000) === 1 ? "mil " : numberToWords(Math.floor(num / 1000)) + " mil ");
    num %= 1000;
  }

  if (Math.floor(num / 100) > 0) {
    if (num === 100) words += "cem";
    else if (num > 100 && num < 200) words += "cento e ";
    else words += hundreds[Math.floor(num / 100)] + (num % 100 > 0 ? " e " : "");
    num %= 100;
  }

  if (num > 0) {
    if (num < 10) words += units[num];
    else if (num < 20) words += teens[num - 10];
    else {
      words += tens[Math.floor(num / 10)];
      if (num % 10 > 0) words += " e " + units[num % 10];
    }
  }

  return words.trim();
};

export const formatCurrencyToWords = (amount: number): string => {
  const integerPart = Math.floor(amount);
  const decimalPart = Math.round((amount - integerPart) * 100);

  let result = numberToWords(integerPart) + (integerPart === 1 ? " kwanza" : " kwanzas");
  
  if (decimalPart > 0) {
    result += " e " + numberToWords(decimalPart) + (decimalPart === 1 ? " cêntimo" : " cêntimos");
  }

  return result.charAt(0).toUpperCase() + result.slice(1);
};

export const formatInvoiceId = (invoice: Invoice) => {
  const getInvoicePrefix = (type: string) => {
    switch (type) {
      case 'Fatura final': return 'FT';
      case 'Fatura Recibo': return 'FR';
      case 'Pro forma': return 'FP';
      case 'Recibo': return 'RE';
      default: return 'FT';
    }
  };
  const year = invoice.date ? invoice.date.split('-')[0] : new Date().getFullYear().toString();
  const shortId = invoice.id.length > 6 ? invoice.id.slice(-6).toUpperCase() : invoice.id.toUpperCase();
  return `${getInvoicePrefix(invoice.invoiceType)} ${year}/${shortId}`;
};

export const handleDownloadInvoicePDF = async (
  invoice: Invoice, 
  client: Client | undefined, 
  companyInfo: CompanyInfo, 
  action: 'download' | 'view' | 'print' | 'blob' = 'download'
) => {
  console.log(`Generating Invoice PDF: ${invoice.id}, Action: ${action}`);
  try {
    const doc = new jsPDF();
    if (action === 'print') {
      doc.autoPrint();
    }
    const clientName = invoice.clientName || client?.name || "Consumidor Final";
    const clientNif = invoice.clientNif || client?.nif || "999999999";
    const clientAddress = invoice.clientAddress || client?.address || "Endereço não disponível";
    
    // Fallback to invoice snapshot data merged with official companyInfo
    const renderCompanyInfo = mergeWithOfficialCompanyInfo({
       ...companyInfo,
       name: invoice.companyName || companyInfo?.name,
       nif: invoice.companyNif || companyInfo?.nif,
       phone: invoice.companyPhone || companyInfo?.phone,
       email: invoice.companyEmail || companyInfo?.email,
       address: invoice.companyAddress || companyInfo?.address,
       iban: invoice.companyIban || companyInfo?.iban,
       bankName: invoice.companyBankName || companyInfo?.bankName,
       logoUrl: companyInfo?.logoUrl,
    });
    
    // Format Invoice ID
    const invoiceId = (invoice as any).invoiceNumber || invoice.invoiceNo || formatInvoiceId(invoice);

  // Logo
  await drawAmaTecLogo(doc, 20, 10, renderCompanyInfo);

  // Generate QR Code
  const netTotal = invoice.netTotal || invoice.totalAmount || invoice.subtotal || 0;
  const qrData = `Empresa: ${renderCompanyInfo.name}\nFatura: ${invoiceId}\nTotal: ${netTotal} Kz\nNIF: ${renderCompanyInfo.nif}\nData: ${invoice.date}`;
  const qrCodeDataUrl = await generateQRCode(qrData);
  if (qrCodeDataUrl) {
    doc.addImage(qrCodeDataUrl, 'PNG', 165, 10, 25, 25);
  }

  // Header styling
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105); // Slate 600
  doc.text(`NIF: ${renderCompanyInfo.nif}`, 20, 45);
  doc.text(`Tel: ${getCompanyPhoneDisplay(renderCompanyInfo)}`, 20, 49);
  doc.text(`Email: ${renderCompanyInfo.email}${renderCompanyInfo.website ? ` | Web: ${renderCompanyInfo.website}` : ''}`, 20, 53);
  doc.text(`Endereço: ${renderCompanyInfo.address}`, 20, 57, { maxWidth: 105 });

  // Client Info (Right aligned)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(30, 58, 138);
  doc.text("DADOS DO CLIENTE", 130, 45);
  doc.setDrawColor(226, 232, 240);
  doc.line(130, 47, 190, 47);
  
  doc.setFontSize(9);
  doc.setTextColor(0, 0, 0);
  doc.text(clientName, 130, 52);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`NIF: ${clientNif}`, 130, 57);
  doc.text(`Tel: ${client?.phone || "---"}`, 130, 62);
  doc.text(`Endereço: ${clientAddress}`, 130, 67, { maxWidth: 60 });

  // Invoice Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(30, 58, 138);
  const categoryLabel = invoice.category === 'SRV' ? ' - Serviços' : invoice.category === 'COM' ? ' - Comércio' : '';
  doc.text(`${invoice.invoiceType || "Fatura"}${categoryLabel} N.º ${invoiceId}`, 20, 85);
  
  if (invoice.relatedInvoiceId) {
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`Ref. à Fatura: ${invoice.relatedInvoiceId}`, 20, 90);
  }

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("Original", 190, 85, { align: "right" });

    // Metadata Table Header
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.5);
    doc.line(20, 95, 190, 95);
    
    doc.setFontSize(9);
    doc.text("Data", 20, 102);
    doc.text("Vencimento", 70, 102);
    doc.text("V/ Ref", 165, 102);
    
    doc.line(20, 105, 190, 105);

    // Metadata Table Content
    doc.setFont("helvetica", "normal");
    doc.text(invoice.systemEntryDate || invoice.date || "---", 20, 112);
    doc.text(invoice.dueDate || "---", 70, 112);
    doc.text(invoice.relatedInvoiceId || "---", 165, 112);
    
    doc.line(20, 120, 190, 120);
    doc.text("OBS:", 20, 127);
    if (invoice.reason) {
      doc.setFont("helvetica", "italic");
      doc.text(`Motivo: ${invoice.reason || "---"}`, 35, 127);
      doc.setFont("helvetica", "normal");
    }
    doc.line(20, 130, 190, 130);

    // Items Table Header
    doc.setFont("helvetica", "bold");
    doc.text("CÓDIGO", 20, 140);
    doc.text("DESCRIÇÃO", 35, 140);
    doc.text("P. UNI.", 120, 140, { align: "right" });
    doc.text("QTD", 135, 140, { align: "right" });
    doc.text("TAXA(%)", 155, 140, { align: "right" });
    doc.text("DESC.", 170, 140, { align: "right" });
    doc.text("SUB TOTAL", 190, 140, { align: "right" });
    
    doc.line(20, 143, 190, 143);

    // Items Table Content
    doc.setFont("helvetica", "normal");
    let y = 150;
    invoice.items?.forEach((item: InvoiceItem, index: number) => {
      const descLines = doc.splitTextToSize(item.description || "---", 65);
      // Check if we need a new page
      if (y + (descLines.length * 4) > 230) {
        doc.addPage();
        y = 30;
        // Redraw headers on new page if needed, but for simplicity we just continue
      }
      doc.text((index + 1).toString().padStart(3, '0'), 20, y);
      doc.text(descLines, 35, y);
      doc.text((item.unitPrice || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 120, y, { align: "right" });
      doc.text((item.quantity || 0).toString(), 135, y, { align: "right" });
      doc.text((item.taxRate || 0).toString(), 155, y, { align: "right" });
      doc.text((item.discount || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 170, y, { align: "right" });
      doc.text((item.total || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 190, y, { align: "right" });
      y += Math.max(descLines.length * 4 + 3, 7);
    });

    const isExempt = (invoice.taxRate || 0) === 0 || !!invoice.exemptionCode;
    const exemptionText = isExempt ? getExemptionLegalText(invoice.exemptionCode, invoice.exemptionReason) : '';

    // Summary Section
    y = Math.max(y + 10, 200);
    if (y > 240) {
      doc.addPage();
      y = 30;
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(20, y - 5, 190, y - 5);
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("QUADRO DE IMPOSTOS", 20, y);
    y += 6;
    doc.text("TAXA", 20, y);
    doc.text("BASE", 50, y);
    doc.text("VALOR IMPOSTO", 85, y);
    doc.text("MOTIVO ISENÇÃO", 120, y);
    
    doc.setFont("helvetica", "normal");
    y += 6;
    const taxRate = invoice.items?.[0]?.taxRate || 0;
    doc.text(`IVA ${taxRate}% ${taxRate === 0 ? '(Isento)' : ''}`, 20, y);
    doc.text(((invoice.subtotal || 0) - (invoice.discountAmount || 0)).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 50, y);
    doc.text((invoice.taxAmount || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 85, y);
    if (taxRate === 0) {
      doc.text(invoice.exemptionCode || 'M04', 120, y);
    }

    y += 12;
    doc.setFont("helvetica", "bold");
    doc.text("COORDENADAS BANCÁRIAS", 20, y);
    doc.setFont("helvetica", "normal");
    y += 6;
    doc.text(`BANCO: ${renderCompanyInfo.bankName || "---"}`, 20, y);
    y += 5;
    doc.text(`IBAN: ${renderCompanyInfo.iban || "---"}`, 20, y);
    y += 5;

    // Totals Summary (Right side)
    const summaryX = 130;
    const valueX = 190;
    let summaryY = y - 29; // Align with tax table start
    
    doc.setFont("helvetica", "bold");
    doc.text("RESUMO DE VALORES", summaryX, summaryY);
    doc.line(summaryX, summaryY + 2, 190, summaryY + 2);

    const summaryRows = [
      { label: "Sub Total", value: invoice.subtotal || 0 },
      { label: "Total Imposto", value: invoice.taxAmount || 0 },
      { label: "Total Desconto", value: invoice.discountAmount || 0 },
      { label: "Retenção na Fonte", value: invoice.retentionAmount || 0 }
    ];

    summaryY += 10;
    summaryRows.forEach(row => {
      doc.setFont("helvetica", "normal");
      doc.text(row.label, summaryX, summaryY);
      doc.text((row.value || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), valueX, summaryY, { align: "right" });
      summaryY += 6;
    });

    doc.line(summaryX, summaryY, 190, summaryY);
    summaryY += 8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(30, 58, 138);
    doc.text("TOTAL A PAGAR:", summaryX, summaryY);
    const finalNetTotal = invoice.netTotal || invoice.totalAmount || invoice.subtotal || 0;
    doc.text(finalNetTotal.toLocaleString('pt-PT', { minimumFractionDigits: 2 }) + " Kz", valueX, summaryY, { align: "right" });

    doc.setTextColor(0, 0, 0);
    summaryY += 8;
    doc.setFontSize(7);
    doc.setFont("helvetica", "italic");
    doc.text(`Valor por extenso: ${formatCurrencyToWords(finalNetTotal)}`, summaryX, summaryY, { maxWidth: 60 });

    // AGT Compliance & Legal Info (Decreto Presidencial 312/18 e 71/25)
    let footerY = 265;
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    
    if (isExempt && exemptionText && exemptionText !== '0') {
      doc.setFont("helvetica", "bold");
      doc.text(exemptionText, 20, footerY);
      footerY += 4;
      doc.setFont("helvetica", "normal");
    }

    // HashControl e Assinatura Oficial AGT
    const hash = invoice.hash || invoice.assinaturaDigital || "";
    let hashControl = invoice.hashControl;
    if (!hashControl || hashControl === "1" || hashControl === "0" || hashControl.length !== 4) {
      if (hash && hash.length >= 31) {
        hashControl = `${hash[0] || "0"}${hash[10] || "0"}${hash[20] || "0"}${hash[30] || "0"}`;
      } else if (hash && hash.length >= 4) {
        hashControl = hash.substring(0, 4);
      } else {
        hashControl = "0000";
      }
    }
    const certNo = invoice.softwareCertificateNo || EFFECTIVE_SOFTWARE_CERT_NO || "294/AGT/2026";
    // Sem hash real (hash vazio/curto) o documento NÃO está assinado: não pode afirmar-se certificado
    const isProformaDoc = invoice.invoiceType === 'Pro forma';
    const hasRealHash = hash.length >= 4;
    const signature = hasRealHash || isProformaDoc
      ? (AGT_CERTIFICATION_CONFIRMED
          ? `${hashControl}-Processado por programa certificado n.º ${certNo}`
          : `${hashControl}-Software Ama Tec Gestão Tec - em processo de certificação AGT`)
      : "SEM ASSINATURA DIGITAL - documento não válido como fatura";
    doc.setFont("courier", "bold");
    doc.setFontSize(7);
    doc.text(signature, 20, footerY);
    
    footerY += 4;
    
    // Footer
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    const attendantName = invoice.hideAttendantName 
      ? (invoice.attendant ? invoice.attendant.charAt(0) + "." : "A.") 
      : (invoice.attendant || "Admin");
      
    doc.line(20, 275, 190, 275);
    doc.text(`Atendido por: ${attendantName}`, 20, 280);
    doc.text(`Impresso em: ${new Date().toLocaleString('pt-PT')}`, 20, 288);
    
    doc.setFont("helvetica", "bold");
    doc.text(
      AGT_CERTIFICATION_CONFIRMED && (hasRealHash || isProformaDoc)
        ? "Software de gestão da Ama Tec - Validado pela AGT"
        : "Software de gestão da Ama Tec",
      105, 280, { align: "center" },
    );
    
    doc.setFont("helvetica", "normal");
    const isProforma = invoice.invoiceType === 'Pro forma';
    if (isProforma) {
      doc.text("Este documento não serve de fatura.", 105, 284, { align: "center" });
    }
    
    doc.text("Os bens/serviços foram colocados à disposição do adquirente na data e local do documento.", 105, 292, { align: "center" });
    
    doc.text("Página 1 de 1", 190, 280, { align: "right" });

    if (action === 'download') {
      doc.save(`${invoiceId}.pdf`);
    } else if (action === 'view' || action === 'print') {
      const blob = doc.output('blob');
      const url = URL.createObjectURL(blob);
      safeOpen(url, '_blank');
    }
    
    return doc.output('blob');
  } catch (error) {
    console.error("Error generating Invoice PDF:", error);
    return null;
  }
};

export const handleDownloadServiceOrderPDF = async (
  order: ServiceOrder, 
  client: Client | undefined, 
  companyInfo: CompanyInfo, 
  action: 'download' | 'view' | 'print' | 'blob' = 'download', 
  isTecnico = false
) => {
  console.log(`Generating Service Order PDF: ${order.osNumber || order.id}, Action: ${action}`);
  try {
    const doc = new jsPDF();
    if (action === 'print') {
      doc.autoPrint();
    }
    const comp = mergeWithOfficialCompanyInfo(companyInfo);
    const primaryColor = [30, 58, 138];
    const secondaryColor = [71, 85, 105];

    // Logo (limit max text width to 80mm to avoid overlapping title)
    await drawAmaTecLogo(doc, 20, 10, comp, 80);

    // Generate QR Code
    const portalBase =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://gest-o-ama-tec.vercel.app";
    const statusUrl = `${portalBase}/portal-cliente/${encodeURIComponent(order.osNumber || order.id)}`;
    const qrData = statusUrl;
    const qrCodeDataUrl = await generateQRCode(qrData);
    if (qrCodeDataUrl) {
      doc.addImage(qrCodeDataUrl, 'PNG', 165, 10, 25, 25);
      doc.setFontSize(6);
      doc.setTextColor(100, 116, 139);
      doc.text("Consultar no Portal", 177.5, 38, { align: "center" });
    }

    // Title & Order Meta (right block)
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text("ORDEM DE SERVIÇO", 160, 18, { align: "right" });
    
    doc.setFontSize(8.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text(`Nº: ${order.osNumber || order.id}`, 160, 24, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.text(`Data: ${new Date(order.createdAt).toLocaleDateString('pt-PT')}`, 160, 29, { align: "right" });

    // Header (Company Details)
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text(`NIF: ${comp.nif} | Tel: ${getCompanyPhoneDisplay(comp)}`, 20, 42);
    doc.text(`Email: ${comp.email}${comp.website ? ` | Web: ${comp.website}` : ''}`, 20, 46);
    doc.text(`Endereço: ${comp.address}`, 20, 50, { maxWidth: 120 });

    // Client Info
    doc.setDrawColor(226, 232, 240);
    doc.line(20, 54, 190, 54);
    
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text("INFORMAÇÕES DO CLIENTE", 20, 60);
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text("NOME:", 20, 68);
    doc.setTextColor(51, 65, 85);
    doc.text(client?.name || "---", 50, 68);

    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text("TELEFONE:", 20, 73);
    doc.setTextColor(51, 65, 85);
    doc.text(client?.phone || "---", 50, 73);

    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text("EMAIL:", 20, 78);
    doc.setTextColor(51, 65, 85);
    doc.text(client?.email || "---", 50, 78);

    // Equipment Info
    doc.line(20, 85, 190, 85);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text("DETALHES DO EQUIPAMENTO", 20, 95);

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text("TIPO:", 20, 103);
    doc.setTextColor(51, 65, 85);
    doc.text(order.equipmentType || "---", 50, 103);

    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text("MARCA/MOD:", 20, 108);
    doc.setTextColor(51, 65, 85);
    doc.text(`${order.brand || ""} ${order.model || ""}`.trim() || "---", 50, 108);

    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text("Nº SÉRIE:", 20, 113);
    doc.setTextColor(51, 65, 85);
    doc.text(order.serialNumber || "---", 50, 113);

    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text("ESTADO:", 20, 118);
    doc.setTextColor(51, 65, 85);
    const conditionLines = doc.splitTextToSize(order.equipmentCondition || "---", 140);
    doc.text(conditionLines, 50, 118);

    let nextY = 118 + (conditionLines.length * 5);

    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text("ACESSÓRIOS:", 20, nextY);
    doc.setTextColor(51, 65, 85);
    const accLines = doc.splitTextToSize(order.accessories || "Nenhum", 140);
    doc.text(accLines, 50, nextY);
    nextY += (accLines.length * 5);

    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text("SENHA/PIN:", 20, nextY);
    doc.setTextColor(51, 65, 85);
    doc.text(order.password || "Nenhuma", 50, nextY);
    nextY += 5;

    if (order.additionalEquipments && order.additionalEquipments.length > 0) {
      doc.setFont("helvetica", "bold");
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.text("EQUIPAMENTOS ADICIONAIS:", 20, nextY);
      nextY += 5;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);

      order.additionalEquipments.forEach((extra, idx) => {
        const extraText = `#${idx + 1}: ${extra.equipmentType || ""} ${extra.brand || ""} ${extra.model || ""} | S/N: ${extra.serialNumber || "N/D"} | Estado: ${extra.equipmentCondition || "N/D"}`;
        const extraLines = doc.splitTextToSize(extraText, 170);
        doc.text(extraLines, 20, nextY);
        nextY += (extraLines.length * 4) + 2;
      });
      doc.setFontSize(9);
    }

    if (order.isWarrantyReturn) {
      doc.setTextColor(220, 38, 38); // Red
      doc.text("RETORNO DE GARANTIA", 20, nextY);
      nextY += 5;
    }

    // Service Details
    let y = nextY + 5;
    doc.line(20, y, 190, y);
    y += 10;
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text("DETALHES DO SERVIÇO", 20, y);
    y += 8;

    const sections = [
      { title: "DEFEITO RELATADO:", content: order.reportedDefect || "---" },
      { title: "DIAGNÓSTICO TÉCNICO:", content: order.technicalDiagnosis || "Aguardando diagnóstico..." }
    ];

    sections.forEach(section => {
      doc.setFont("helvetica", "bold");
      doc.text(section.title || "---", 20, y);
      y += 5;
      doc.setFont("helvetica", "normal");
      doc.setTextColor(51, 65, 85);
      const lines = doc.splitTextToSize(section.content || "---", 170);
      doc.text(lines || "---", 20, y);
      y += (lines.length * 5) + 5;
      doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    });

    // Parts Applied section
    if (order.partsUsed && order.partsUsed.length > 0) {
      if (y + 20 > 230) {
        doc.addPage();
        y = 30;
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.text("PEÇAS / COMPONENTES APLICADOS", 20, y);
      y += 5;
      
      if (!isTecnico) {
        // Table with prices
        autoTable(doc, {
          startY: y,
          head: [['Descrição', 'Qtd', 'Preço Unitário (Kz)', 'Total (Kz)']],
          body: order.partsUsed.map(p => [
            p.name || "---", 
            p.quantity.toString(), 
            (p.price || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 
            ((p.price || 0) * p.quantity).toLocaleString('pt-PT', { minimumFractionDigits: 2 })
          ]),
          theme: 'striped',
          headStyles: { fillColor: primaryColor as [number, number, number] },
          margin: { left: 20, right: 20 }
        });
        y = (doc as any).lastAutoTable.finalY + 8;
      } else {
        // Table WITHOUT prices for technician
        autoTable(doc, {
          startY: y,
          head: [['Descrição', 'Quantidade']],
          body: order.partsUsed.map(p => [
            p.name || "---", 
            p.quantity.toString()
          ]),
          theme: 'striped',
          headStyles: { fillColor: primaryColor as [number, number, number] },
          margin: { left: 20, right: 20 }
        });
        y = (doc as any).lastAutoTable.finalY + 8;
      }
    }

    // Budget / Costs Section (Only if NOT tecnico)
    if (!isTecnico) {
      if (y + 30 > 230) {
        doc.addPage();
        y = 30;
      }
      doc.line(20, y, 190, y);
      y += 10;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.text("RESUMO DOS VALORES", 20, y);
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(51, 65, 85);
      
      y += 8;
      const baseCost = order.estimatedCost || 0;
      const partsTotal = (order.partsUsed || []).reduce((sum, p) => sum + (p.price * p.quantity), 0);
      const totalCost = order.priceCharged || order.total || (baseCost + partsTotal);
      
      doc.text(`Custo Estimado de Mão de Obra:`, 20, y);
      doc.text(`Kz ${baseCost.toLocaleString('pt-PT', { minimumFractionDigits: 2 })}`, 190, y, { align: "right" });
      
      y += 6;
      doc.text(`Total em Peças Aplicadas:`, 20, y);
      doc.text(`Kz ${partsTotal.toLocaleString('pt-PT', { minimumFractionDigits: 2 })}`, 190, y, { align: "right" });
      
      y += 8;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.text(`VALOR TOTAL COBRADO:`, 20, y);
      doc.text(`Kz ${totalCost.toLocaleString('pt-PT', { minimumFractionDigits: 2 })}`, 190, y, { align: "right" });
      y += 8;
    }

    // Footer / Signatures
    y = Math.max(y, 240);
    doc.line(20, y, 190, y);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text("ASSINATURA DO TÉCNICO", 55, y + 15, { align: "center" });
    doc.text("ASSINATURA DO CLIENTE", 155, y + 15, { align: "center" });

    doc.text(`Documento processado pelo programa de gestão Ama tec`, 105, 285, { align: "center" });

    if (action === 'download') {
      const sanitizedId = (order.osNumber || order.id).replace(/\//g, '-');
      doc.save(`${sanitizedId}.pdf`);
    } else if (action === 'view' || action === 'print') {
      const blob = doc.output('blob');
      const url = URL.createObjectURL(blob);
      safeOpen(url, '_blank');
    }
    
    return doc.output('blob');
  } catch (error) {
    console.error("Error generating Service Order PDF:", error);
    return null;
  }
};

export const handleDownloadTechnicalReportPDF = async (
  report: TechnicalReport, 
  companyInfo: CompanyInfo, 
  action: 'download' | 'view' | 'print' | 'blob' = 'download'
) => {
  console.log(`Generating Technical Report PDF: ${report.id}, Action: ${action}`);
  try {
    const doc = new jsPDF();
    if (action === 'print') {
      doc.autoPrint();
    }
    const comp = mergeWithOfficialCompanyInfo(companyInfo);
    const reportId = `REL-${report.id.slice(-6).toUpperCase()}`;
    const primaryColor: [number, number, number] = [30, 58, 138];
    const secondaryColor: [number, number, number] = [71, 85, 105];

    // Logo
    await drawAmaTecLogo(doc, 20, 10, comp);

    // Generate QR Code
    const qrData = `Empresa: ${comp.name}\nRelatório: ${reportId}\nOS: ${report.orderId || 'N/A'}\nData: ${new Date(report.date).toLocaleDateString('pt-PT')}`;
    const qrCodeDataUrl = await generateQRCode(qrData);
    if (qrCodeDataUrl) {
      doc.addImage(qrCodeDataUrl, 'PNG', 165, 10, 25, 25);
    }

    // Header (Company Details)
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`NIF: ${comp.nif} | Tel: ${getCompanyPhoneDisplay(comp)}`, 20, 40);
    doc.text(`Email: ${comp.email}${comp.website ? ` | Web: ${comp.website}` : ''} | Endereço: ${comp.address}`, 20, 44, { maxWidth: 140 });

  // Header Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.text("RELATÓRIO TÉCNICO", 20, 55);
  
  doc.setFontSize(10);
  doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
  doc.text(`N.º ${reportId}`, 20, 62);
  doc.text(`Data: ${new Date(report.date).toLocaleDateString('pt-PT')}`, 190, 62, { align: "right" });

  // Order Details Section
  doc.setDrawColor(226, 232, 240);
  doc.line(20, 58, 190, 58);
  
  doc.setFont("helvetica", "bold");
  doc.text("DETALHES DA ORDEM DE SERVIÇO", 20, 65);
  
  doc.setFont("helvetica", "normal");
  doc.text(`OS N.º: ${report.orderId || "---"}`, 20, 72);
  doc.text(`Técnico: ${report.technician || "---"}`, 20, 78);
  doc.text(`Atendente: ${report.attendant || "---"}`, 130, 78);

  // Solution/Recommendation
  doc.setFont("helvetica", "bold");
  doc.text("SOLUÇÃO / RECOMENDAÇÃO TÉCNICA", 20, 90);
  doc.setFont("helvetica", "normal");
  doc.text(report.solution || "---", 20, 97, { maxWidth: 170 });

  // Parts Table if any
  if (report.partsPurchased && report.partsPurchased.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.text("PEÇAS / COMPONENTES UTILIZADOS", 20, 130);
    
    autoTable(doc, {
      startY: 135,
      head: [['Descrição', 'Fornecedor', 'Preço (Kz)']],
      body: report.partsPurchased.map(p => [p.name || "---", p.supplier || "---", (p.cost || 0).toLocaleString()]),
      theme: 'striped',
      headStyles: { fillColor: primaryColor },
    });
  }

  // Footer / Signatures
  const footerY = 250;
  doc.line(20, footerY, 80, footerY);
  doc.line(130, footerY, 190, footerY);
  doc.setFontSize(8);
  doc.text("Assinatura do Técnico", 35, footerY + 5);
  doc.text("Carimbo da Empresa", 145, footerY + 5);

  if (action === 'download') {
    doc.save(`${reportId}.pdf`);
  } else if (action === 'view' || action === 'print') {
    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    safeOpen(url, '_blank');
  }
  return doc.output('blob');
  } catch (error) {
    console.error("Error generating Technical Report PDF:", error);
  }
};

export const handleDownloadPayrollPDF = async (payroll: Payroll, companyInfo: CompanyInfo, action: 'download' | 'view' | 'print' = 'download') => {
  console.log(`Generating Payroll PDF: ${payroll.id}, Action: ${action}`);
  try {
    const doc = new jsPDF();
    if (action === 'print') {
      doc.autoPrint();
    }

    const comp = mergeWithOfficialCompanyInfo(companyInfo);

    // Logo
    await drawAmaTecLogo(doc, 20, 10, comp);

    // Header styling
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105); // Slate 600
    doc.text(`NIF: ${comp.nif}`, 20, 45);
    doc.text(`Tel: ${getCompanyPhoneDisplay(comp)}`, 20, 49);
    doc.text(`Email: ${comp.email}${comp.website ? ` | Web: ${comp.website}` : ''}`, 20, 53);
    doc.text(`Endereço: ${comp.address}`, 20, 57, { maxWidth: 100 });

    // Receipt Title
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(30, 58, 138);
    doc.text(`RECIBO DE SALÁRIO - ${payroll.month}`, 20, 85);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("Original", 190, 85, { align: "right" });

    // Employee Info
    doc.setDrawColor(226, 232, 240);
    doc.line(20, 95, 190, 95);
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);
    doc.text(`FUNCIONÁRIO: ${payroll.employeeName}`, 20, 102);
    doc.text(`ID: ${payroll.employeeId}`, 130, 102);
    doc.line(20, 105, 190, 105);

    // Payroll Details Table
    doc.setFont("helvetica", "bold");
    doc.text("DESCRIÇÃO", 20, 115);
    doc.text("VENCIMENTOS", 130, 115, { align: "right" });
    doc.text("DESCONTOS", 190, 115, { align: "right" });
    doc.line(20, 118, 190, 118);

    doc.setFont("helvetica", "normal");
    let y = 125;
    
    // Earnings
    doc.text("Salário Base", 20, y);
    doc.text((payroll.baseSalary || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 130, y, { align: "right" });
    y += 7;

    if (payroll.foodSubsidy > 0) {
      doc.text("Subsídio de Alimentação", 20, y);
      doc.text((payroll.foodSubsidy || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 130, y, { align: "right" });
      y += 7;
    }

    if (payroll.transportSubsidy > 0) {
      doc.text("Subsídio de Transporte", 20, y);
      doc.text((payroll.transportSubsidy || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 130, y, { align: "right" });
      y += 7;
    }

    if (payroll.otherSubsidies > 0) {
      doc.text("Outros Subsídios", 20, y);
      doc.text((payroll.otherSubsidies || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 130, y, { align: "right" });
      y += 7;
    }

    if (payroll.overtimeAmount && payroll.overtimeAmount > 0) {
      doc.text(`Horas Extras (${payroll.overtimeHours || 0}h)`, 20, y);
      doc.text((payroll.overtimeAmount || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 130, y, { align: "right" });
      y += 7;
    }

    if (payroll.commissionAmount > 0) {
      doc.text("Comissão OS (" + ((payroll.revenueGenerated || 0) > 0 ? "Mão de Obra: " + payroll.revenueGenerated.toLocaleString('pt-PT') : "") + ")", 20, y);
      doc.text((payroll.commissionAmount || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 130, y, { align: "right" });
      y += 7;
    }

    const performanceBonus = payroll.grossSalary - (payroll.baseSalary || 0) - (payroll.foodSubsidy || 0) - (payroll.transportSubsidy || 0) - (payroll.otherSubsidies || 0) - (payroll.overtimeAmount || 0) - (payroll.commissionAmount || 0);
    if (performanceBonus > 1) {
      doc.text(`Bónus de Performance`, 20, y);
      doc.text(performanceBonus.toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 130, y, { align: "right" });
      y += 7;
    }

    // Deductions
    doc.text("INSS (3%)", 20, y);
    doc.text((payroll.inssEmployee || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 190, y, { align: "right" });
    y += 7;

    doc.text("IRT (OGE 2026)", 20, y);
    doc.text((payroll.irt || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 190, y, { align: "right" });
    y += 7;

    if (payroll.absenceDeduction && payroll.absenceDeduction > 0) {
      doc.text(`Dedução por Faltas (${payroll.absences} ${payroll.absences === 1 ? 'dia' : 'dias'})`, 20, y);
      doc.text((payroll.absenceDeduction || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 190, y, { align: "right" });
      y += 7;
    }

    if (payroll.lateDeduction && payroll.lateDeduction > 0) {
      doc.text(`Desconto por Atrasos (${payroll.lateMinutes || 0} min)`, 20, y);
      doc.text((payroll.lateDeduction || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 190, y, { align: "right" });
      y += 7;
    }

    if (payroll.advanceDeduction && payroll.advanceDeduction > 0) {
      doc.text("Adiantamentos Salariais", 20, y);
      doc.text((payroll.advanceDeduction || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 190, y, { align: "right" });
      y += 7;
    }

    if (payroll.otherDiscounts && payroll.otherDiscounts > 0) {
      doc.text("Outros Descontos", 20, y);
      doc.text((payroll.otherDiscounts || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 190, y, { align: "right" });
      y += 7;
    }

    if (payroll.inssEmployer && payroll.inssEmployer > 0) {
      doc.setFont("helvetica", "oblique");
      doc.setTextColor(100, 116, 139);
      doc.text("INSS Patronal (8% - Ref. Empresa)", 20, y);
      doc.text((payroll.inssEmployer || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 130, y, { align: "right" });
      doc.setFont("helvetica", "normal");
      doc.setTextColor(0, 0, 0);
      y += 7;
    }

    doc.line(20, y, 190, y);
    y += 10;

    // Totals
    doc.setFont("helvetica", "bold");
    doc.text("TOTAL BRUTO", 20, y);
    doc.text((payroll.grossSalary || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 130, y, { align: "right" });
    y += 7;

    const totalDiscounts = (payroll.inssEmployee || 0) + (payroll.irt || 0) + (payroll.absenceDeduction || 0) + (payroll.lateDeduction || 0) + (payroll.advanceDeduction || 0) + (payroll.otherDiscounts || 0);
    doc.text("TOTAL DESCONTOS", 20, y);
    doc.text(totalDiscounts.toLocaleString('pt-PT', { minimumFractionDigits: 2 }), 190, y, { align: "right" });
    y += 10;

    doc.setFontSize(12);
    doc.setTextColor(30, 58, 138);
    doc.text("LÍQUIDO A RECEBER", 20, y);
    doc.text(`Kz ${(payroll.netSalary || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 })}`, 190, y, { align: "right" });
    
    y += 30;
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text("Assinatura do Funcionário", 40, y);
    doc.text("Assinatura da Empresa", 140, y);
    doc.line(20, y - 5, 80, y - 5);
    doc.line(120, y - 5, 180, y - 5);

    // Footer
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text("Este documento serve como comprovativo de pagamento de salário.", 105, 285, { align: "center" });
    doc.text(`Gerado em ${new Date().toLocaleString()}`, 105, 290, { align: "center" });

    if (action === 'download') {
      doc.save(`recibo_salario_${payroll.employeeName.replace(/\s+/g, '_')}_${payroll.month}.pdf`);
    } else if (action === 'view' || action === 'print') {
      const blob = doc.output('blob');
      const url = URL.createObjectURL(blob);
      safeOpen(url, '_blank');
    }
    return doc.output('blob');
  } catch (error) {
    console.error("Error generating Payroll PDF:", error);
  }
};

export const handleDownloadDREPDF = async (dre: any, cashFlow: any[], technicianProductivity: any[], companyInfo?: CompanyInfo) => {
  const doc = new jsPDF();
  const comp = mergeWithOfficialCompanyInfo(companyInfo);
  
  // Header
  await drawAmaTecLogo(doc, 20, 10, comp);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(30, 58, 138);
  doc.text("DEMONSTRAÇÃO DE RESULTADOS (DRE)", 20, 45);
  
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text(`NIF: ${comp.nif} | Tel: ${getCompanyPhoneDisplay(comp)} | Email: ${comp.email}`, 20, 51);
  doc.text(`Data de Emissão: ${new Date().toLocaleDateString()}`, 20, 56);
  
  // Summary Table
  autoTable(doc, {
    startY: 62,
    head: [['Descrição', 'Valor (Kz)']],
    body: [
      ['Receita Total', (dre.income || 0).toLocaleString()],
      ['Despesa Total', (dre.expenses || 0).toLocaleString()],
      ['Lucro Bruto', (dre.grossProfit || 0).toLocaleString()],
      ['Margem de Lucro', `${(dre.margin || 0).toFixed(2)}%`],
    ],
    theme: 'striped',
    headStyles: { fillColor: [30, 58, 138] },
  });

  // Expenses Breakdown
  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 10,
    head: [['Categoria de Despesa', 'Valor (Kz)']],
    body: (dre.expenseCategories || []).map((c: any) => [c.name || "---", (c.value || 0).toLocaleString()]),
    theme: 'grid',
    headStyles: { fillColor: [71, 85, 105] },
  });

  // Market Type Expenses
  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 10,
    head: [['Despesas por Tipo de Mercado', 'Valor (Kz)']],
    body: (dre.marketTypeExpenses || []).map((c: any) => [
      c.name === 'formal' ? 'Mercado Formal' : c.name === 'informal' ? 'Mercado Informal' : 'Online', 
      (c.value || 0).toLocaleString()
    ]),
    theme: 'grid',
    headStyles: { fillColor: [245, 158, 11] },
  });

  // Technician Productivity
  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 10,
    head: [['Técnico', 'Serviços', 'Receita Gerada (Kz)']],
    body: (technicianProductivity || []).map((t: any) => [t.name || "---", t.count || 0, (t.revenue || 0).toLocaleString()]),
    theme: 'grid',
    headStyles: { fillColor: [16, 185, 129] },
  });

  doc.save(`DRE_AmaTec_${new Date().toISOString().split('T')[0]}.pdf`);
};

export const handleDownloadInventoryPDF = async (stock: StockItem[], companyInfo?: CompanyInfo) => {
  const doc = new jsPDF();
  const comp = mergeWithOfficialCompanyInfo(companyInfo);
  
  await drawAmaTecLogo(doc, 20, 10, comp);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(30, 58, 138);
  doc.text("RELATÓRIO DE INVENTÁRIO / STOCK", 20, 45);
  
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text(`NIF: ${comp.nif} | Tel: ${getCompanyPhoneDisplay(comp)} | Email: ${comp.email}`, 20, 51);
  doc.text(`Data de Emissão: ${new Date().toLocaleDateString()}`, 20, 56);

  const totalValue = (stock || []).reduce((sum, item) => sum + ((item.quantity || 0) * (item.sellingPrice || 0)), 0);
  doc.text(`Valor Total em Stock: Kz ${totalValue.toLocaleString()}`, 20, 61);

  autoTable(doc, {
    startY: 67,
    head: [['Item', 'Tipo', 'Qtd', 'Preço Unit.', 'Subtotal']],
    body: (stock || []).map(item => [
      item.name || "---",
      item.itemType || "---",
      item.quantity || 0,
      (item.sellingPrice || 0).toLocaleString(),
      ((item.quantity || 0) * (item.sellingPrice || 0)).toLocaleString()
    ]),
    theme: 'striped',
    headStyles: { fillColor: [30, 58, 138] },
  });

  doc.save(`Inventario_AmaTec_${new Date().toISOString().split('T')[0]}.pdf`);
};

export const handleDownloadExpenseReportPDF = async (expenses: Transaction[], companyInfo: CompanyInfo, month: string, year: string) => {
  const doc = new jsPDF();
  const comp = mergeWithOfficialCompanyInfo(companyInfo);
  
  await drawAmaTecLogo(doc, 20, 10, comp);
  
  // Header (Company Details)
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`NIF: ${comp.nif} | Tel: ${getCompanyPhoneDisplay(comp)}`, 20, 40);
  doc.text(`Email: ${comp.email}${comp.website ? ` | Web: ${comp.website}` : ''} | Endereço: ${comp.address}`, 20, 44, { maxWidth: 160 });

  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(30, 58, 138);
  doc.text("RELATÓRIO MENSAL DE DESPESAS", 20, 55);
  
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Período: ${month}/${year}`, 20, 62);
  doc.text(`Data de Emissão: ${new Date().toLocaleDateString()}`, 20, 68);

  // Group by category
  const grouped = (expenses || []).reduce((acc: { [key: string]: number }, curr) => {
    const cat = curr.category || 'Outros';
    acc[cat] = (acc[cat] || 0) + (curr.amount || 0);
    return acc;
  }, {});

  const totalExpenses = (expenses || []).reduce((sum, e) => sum + (e.amount || 0), 0);

  // Summary Table
  autoTable(doc, {
    startY: 75,
    head: [['Categoria', 'Total (Kz)']],
    body: Object.entries(grouped).map(([cat, amount]) => [cat || "Outros", (amount || 0).toLocaleString()]),
    theme: 'striped',
    headStyles: { fillColor: [30, 58, 138] },
  });

  // Detailed Table
  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 10,
    head: [['Data', 'Descrição', 'Categoria', 'Valor (Kz)']],
    body: (expenses || []).map(e => [
      e.date ? new Date(e.date).toLocaleDateString() : "---",
      e.description || "---",
      e.category || 'Outros',
      (e.amount || 0).toLocaleString()
    ]),
    theme: 'grid',
    headStyles: { fillColor: [71, 85, 105] },
  });

  // Total
  const finalY = (doc as any).lastAutoTable.finalY + 10;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(30, 58, 138);
  doc.text(`TOTAL DE DESPESAS: Kz ${totalExpenses.toLocaleString()}`, 20, finalY);

  doc.save(`Relatorio_Despesas_${month}_${year}.pdf`);
};

export const generateOfficialDocumentPDF = async (
  employee: any | null | undefined,
  companyInfo: CompanyInfo | undefined,
  options: {
    documentType: 'bank' | 'service' | 'custom' | 'company';
    documentTitle?: string;
    recipientName?: string;
    customText?: string;
  }
) => {
  const doc = new jsPDF();
  const comp = mergeWithOfficialCompanyInfo(companyInfo);
  
  // Header with Logo
  await drawAmaTecLogo(doc, 20, 12, comp);

  // Header Company details aligned to right
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 100, 100);
  
  const compName = comp.name;
  const compAddress = comp.address;
  const compNif = comp.nif;

  doc.text(compName, 190, 18, { align: "right", maxWidth: 75 });
  if (compNif) doc.text(`NIF: ${compNif}`, 190, 26, { align: "right" });
  doc.text(compAddress, 190, 31, { align: "right", maxWidth: 75 });
  doc.text(`Tel: ${getCompanyPhoneDisplay(comp)}`, 190, 36, { align: "right" });
  doc.text(`Email: ${comp.email}${comp.website ? ` | Web: ${comp.website}` : ''}`, 190, 41, { align: "right" });

  // Divider
  doc.setDrawColor(220, 220, 220);
  doc.line(20, 48, 190, 48);

  // Document Title
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 41, 59);
  let title = options.documentTitle || "DECLARAÇÃO";
  if (options.documentType === 'bank') title = "DECLARAÇÃO PARA EFEITOS BANCÁRIOS";
  if (options.documentType === 'service') title = "DECLARAÇÃO DE SERVIÇO";
  
  doc.text(title, 105, 65, { align: "center" });

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);

  let startY = 85;

  if (options.recipientName) {
    doc.setFont("helvetica", "bold");
    doc.text(`À Sua Excelência`, 20, startY);
    startY += 6;
    doc.text(options.recipientName, 20, startY);
    startY += 15;
    doc.setFont("helvetica", "normal");
  }

  let bodyText = "";
  
  if (options.documentType === 'company' || (options.documentType === 'custom' && !employee)) {
    // Carta Oficiosa da Empresa (sem associar a um funcionário específico)
    bodyText = options.customText || "";
  } else if (employee) {
    const empDate = employee.admissionDate ? new Date(employee.admissionDate).toLocaleDateString('pt-PT') : 'a data atual';
    const salaryStr = employee.baseSalary ? new Intl.NumberFormat('pt-AO', { style: 'currency', currency: 'AOA' }).format(employee.baseSalary) : 'N/A';
  
    if (options.documentType === 'custom' && options.customText) {
      bodyText = options.customText;
    } else {
      bodyText = `A ${compName}, com sede em ${compAddress}, NIF ${compNif}, declara para os devidos efeitos legais que o(a) Sr(a). ${employee.name}, portador(a) do documento de identificação nº ${employee.idCard || '__________'}, residente em ${employee.address || 'Angola'}, é nosso funcionário desde ${empDate}, exercendo atualmente a categoria profissional de ${employee.function || employee.role}.`;
  
      if (options.documentType === 'bank') {
        bodyText += `\n\nMais se declara que o(a) mesmo(a) aufere um vencimento base mensal de ${salaryStr}, estando livre de quaisquer ónus ou encargos para com a nossa empresa.`;
      }
      
      bodyText += "\n\nPor ser verdade e nos ter sido solicitado, passamos a presente declaração que vai assinada e autenticada com o carimbo em uso de nossa instituição.";
    }
  
    // Replace placeholders Se houver um employee
    bodyText = bodyText.replace(/{name}/g, employee.name)
                       .replace(/{role}/g, employee.function || employee.role)
                       .replace(/{baseSalary}/g, salaryStr);
  }

  // Replace global placeholders
  bodyText = bodyText.replace(/{companyName}/g, compName)
                     .replace(/{companyNif}/g, compNif || '')
                     .replace(/{companyAddress}/g, compAddress || '');

  const lines = doc.splitTextToSize(bodyText, 170);
  let lineY = startY;
  
  lines.forEach((line: string) => {
    // Basic text placement with fake simple justified approach
    doc.text(line, 20, lineY, { align: 'justify', maxWidth: 170 } as any);
    lineY += doc.getTextDimensions(line).h + 2;
  });

  // Date and location
  lineY += 25;
  doc.setFont("helvetica", "normal");
  const today = new Date().toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
  doc.text(`Luanda, ${today}.`, 105, lineY, { align: 'center' });

  // Signature Block
  lineY += 35;
  doc.setDrawColor(100, 100, 100);
  doc.line(65, lineY, 145, lineY);
  lineY += 6;
  doc.setFont("helvetica", "bold");
  doc.text(employee ? "A Direção de Recursos Humanos" : "A Direção", 105, lineY, { align: 'center' });
  
  return doc;
};

export const handleDownloadTrialBalancePDF = async (
  displayedRows: any[],
  balanceteMode: 'analitico' | 'sintetico',
  balancetePeriod: string,
  periodLabel: string,
  totals: any,
  companyInfo: CompanyInfo
) => {
  const doc = new jsPDF('landscape', 'mm', 'a4');
  const comp = mergeWithOfficialCompanyInfo(companyInfo);
  
  // Header with Logo
  await drawAmaTecLogo(doc, 20, 10, comp);
  
  // Header Company details aligned to right
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 100, 100);
  
  const compName = comp.name;
  const compAddress = comp.address;
  const compNif = comp.nif;

  doc.text(compName, 277, 15, { align: "right" });
  if (compNif) doc.text(`NIF: ${compNif}`, 277, 20, { align: "right" });
  doc.text(compAddress, 277, 25, { align: "right" });
  doc.text(`Tel: ${getCompanyPhoneDisplay(comp)}`, 277, 30, { align: "right" });
  doc.text(`Email: ${comp.email}${comp.website ? ` | Web: ${comp.website}` : ''}`, 277, 35, { align: "right" });

  // Divider
  doc.setDrawColor(220, 220, 220);
  doc.line(20, 42, 277, 42);

  // Document Title
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 58, 138);
  doc.text("BALANCETE DE VERIFICAÇÃO", 20, 52);
  
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text(`Modo: ${balanceteMode === "analitico" ? "Analítico" : "Sintético"}`, 20, 58);
  doc.text(`Período: ${periodLabel}`, 20, 63);
  doc.text(`Data de Geração: ${new Date().toLocaleDateString('pt-PT')} ${new Date().toLocaleTimeString('pt-PT', {hour: '2-digit', minute:'2-digit'})}`, 20, 68);

  // Status Indicator
  const isBalanced = 
    Math.abs(totals.saldoAnteriorDevedor - totals.saldoAnteriorCredor) < 1 &&
    Math.abs(totals.periodDebit - totals.periodCredit) < 1 &&
    Math.abs(totals.saldoAcumuladoDevedor - totals.saldoAcumuladoCredor) < 1;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  if (isBalanced) {
    doc.setTextColor(16, 185, 129); // Green
    doc.text("STATUS: BALANCETE CONCILIADO (PARTIDAS DOBRADAS CONFORMES)", 20, 74);
  } else {
    doc.setTextColor(239, 68, 68); // Red
    doc.text("STATUS: BALANCETE NÃO CONCILIADO (DIVERGÊNCIA DETECTADA)", 20, 74);
  }

  // Draw Table
  autoTable(doc, {
    startY: 80,
    head: [
      [
        { content: 'Conta / Classe', rowSpan: 2, styles: { valign: 'middle', halign: 'left', fillColor: [30, 58, 138] } },
        { content: 'Saldo Anterior', colSpan: 2, styles: { halign: 'center', fillColor: [30, 58, 138] } },
        { content: 'Movimento do Período', colSpan: 2, styles: { halign: 'center', fillColor: [30, 58, 138] } },
        { content: 'Saldo Acumulado', colSpan: 2, styles: { halign: 'center', fillColor: [30, 58, 138] } }
      ],
      [
        { content: 'Devedor (Kz)', styles: { halign: 'right', fillColor: [28, 49, 115] } },
        { content: 'Credor (Kz)', styles: { halign: 'right', fillColor: [28, 49, 115] } },
        { content: 'Débito (Kz)', styles: { halign: 'right', fillColor: [28, 49, 115] } },
        { content: 'Crédito (Kz)', styles: { halign: 'right', fillColor: [28, 49, 115] } },
        { content: 'Devedor (Kz)', styles: { halign: 'right', fillColor: [28, 49, 115] } },
        { content: 'Credor (Kz)', styles: { halign: 'right', fillColor: [28, 49, 115] } }
      ]
    ],
    body: displayedRows.map(row => [
      `${row.code} - ${row.name}`,
      row.saldoAnteriorDevedor > 0 ? row.saldoAnteriorDevedor.toLocaleString('pt-PT') : "-",
      row.saldoAnteriorCredor > 0 ? row.saldoAnteriorCredor.toLocaleString('pt-PT') : "-",
      row.periodDebit > 0 ? row.periodDebit.toLocaleString('pt-PT') : "-",
      row.periodCredit > 0 ? row.periodCredit.toLocaleString('pt-PT') : "-",
      row.saldoAcumuladoDevedor > 0 ? row.saldoAcumuladoDevedor.toLocaleString('pt-PT') : "-",
      row.saldoAcumuladoCredor > 0 ? row.saldoAcumuladoCredor.toLocaleString('pt-PT') : "-"
    ]),
    foot: [
      [
        'Total Geral',
        totals.saldoAnteriorDevedor > 0 ? totals.saldoAnteriorDevedor.toLocaleString('pt-PT') : "-",
        totals.saldoAnteriorCredor > 0 ? totals.saldoAnteriorCredor.toLocaleString('pt-PT') : "-",
        totals.periodDebit > 0 ? totals.periodDebit.toLocaleString('pt-PT') : "-",
        totals.periodCredit > 0 ? totals.periodCredit.toLocaleString('pt-PT') : "-",
        totals.saldoAcumuladoDevedor > 0 ? totals.saldoAcumuladoDevedor.toLocaleString('pt-PT') : "-",
        totals.saldoAcumuladoCredor > 0 ? totals.saldoAcumuladoCredor.toLocaleString('pt-PT') : "-"
      ]
    ],
    theme: 'grid',
    headStyles: {
      fontSize: 8,
      fontStyle: 'bold',
      textColor: [255, 255, 255],
    },
    columnStyles: {
      0: { cellWidth: 'auto', halign: 'left' },
      1: { halign: 'right', fontStyle: 'normal' },
      2: { halign: 'right', fontStyle: 'normal' },
      3: { halign: 'right', fontStyle: 'normal' },
      4: { halign: 'right', fontStyle: 'normal' },
      5: { halign: 'right', fontStyle: 'bold' },
      6: { halign: 'right', fontStyle: 'bold' },
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontSize: 8,
      fontStyle: 'bold',
    },
    styles: {
      fontSize: 8,
      cellPadding: 3,
    },
    margin: { left: 20, right: 20 }
  });

  // Footer compliance note
  const finalY = (doc as any).lastAutoTable.finalY + 10;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(30, 58, 138);
  doc.text("Conformidade Contabilista Virtual AGT", 20, finalY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  const complianceText = "Este Balancete de Verificação é gerado de forma totalmente automática a partir do processamento do plano de contas local. Ele correlaciona dinamicamente as faturas registadas, folhas salariais processadas e os lançamentos do fluxo de caixa sob as diretrizes do Plano Geral de Contas (PGC) Angolano e regulamentos de auditoria da Administração Geral Tributária (AGT).";
  const complianceLines = doc.splitTextToSize(complianceText, 257);
  doc.text(complianceLines, 20, finalY + 4);

  const label = balancetePeriod === "todos" ? "acumulado" : balancetePeriod;
  doc.save(`balancete_verificacao_${balanceteMode}_${label}.pdf`);
};

export interface DirectWhatsAppParams {
  title?: string;
  filename: string;
  message: string;
  phone: string;
  pdfBlob?: Blob | null;
}

/**
 * Descarrega o PDF para os Downloads do dispositivo e abre DIRETAMENTE o contacto do cliente registado no WhatsApp (wa.me/244...).
 */
export const openDirectWhatsAppWithPDF = async ({
  filename,
  message,
  phone,
  pdfBlob,
}: DirectWhatsAppParams) => {
  // 1. Se houver blob de PDF, descarrega imediatamente no dispositivo para ficar pronto nos ficheiros recentes
  if (pdfBlob) {
    const cleanFilename = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
    const url = URL.createObjectURL(pdfBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = cleanFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  // 2. Abre diretamente a conversa do WhatsApp com o número registado do cliente
  const cleanPhone = phone.replace(/\D/g, "");
  const formattedPhone = cleanPhone.startsWith("244") ? cleanPhone : `244${cleanPhone}`;
  const whatsappUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
  safeOpen(whatsappUrl, "_blank");
};

/**
 * Partilha alternativa usando o Menu Nativo do Sistema Operacional (Share Sheet)
 */
export const shareViaSystemShareSheet = async ({
  title,
  filename,
  message,
  pdfBlob,
}: {
  title: string;
  filename: string;
  message: string;
  pdfBlob: Blob;
}) => {
  const cleanFilename = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
  const file = new File([pdfBlob], cleanFilename, { type: "application/pdf" });

  if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: title,
        text: message,
      });
      return true;
    } catch (err: any) {
      if (err.name === "AbortError") return true;
      console.warn("navigator.share falhou:", err);
    }
  }
  return false;
};

// Mantém retrocompatibilidade chamando openDirectWhatsAppWithPDF
export const shareOrSendDocumentWithPDF = openDirectWhatsAppWithPDF;


