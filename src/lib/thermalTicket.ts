import { safeOpen } from './utils';
import { jsPDF } from 'jspdf';
import { generateQRCode } from './pdfUtils';
import { ServiceOrder, Client, CompanyInfo } from '../types';
import { mergeWithOfficialCompanyInfo, getCompanyPhoneDisplay } from '../config/company';

export const generateThermalTicket = async (order: ServiceOrder, client: Client | undefined, company: CompanyInfo | undefined) => {
  const comp = mergeWithOfficialCompanyInfo(company);

  // Thermal typical width: 80mm paper (~72mm printable area)
  // Let's create a very long narrow PDF.
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [80, 200]
  });

  const pageWidth = 80;
  let y = 10;

  // Header
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  const nameLines = doc.splitTextToSize(comp.name, 70);
  doc.text(nameLines, pageWidth / 2, y, { align: "center" });
  y += nameLines.length * 4.2;
  
  doc.setFontSize(7.5);
  doc.setFont("helvetica", "normal");
  doc.text(`NIF: ${comp.nif}`, pageWidth / 2, y, { align: "center" });
  y += 3.8;
  doc.text(`Tel: ${getCompanyPhoneDisplay(comp)}`, pageWidth / 2, y, { align: "center" });
  y += 3.8;
  doc.text(`Email: ${comp.email}${comp.website ? ` | ${comp.website}` : ''}`, pageWidth / 2, y, { align: "center" });
  y += 3.8;
  const addrLines = doc.splitTextToSize(comp.address, 70);
  doc.text(addrLines, pageWidth / 2, y, { align: "center" });
  y += addrLines.length * 3.6 + 2;
  doc.text("------------------------------------------------", pageWidth / 2, y, { align: "center" });
  y += 5;
  
  // OS Ticket Info
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("GUIA DE ENTRADA / OS", pageWidth / 2, y, { align: "center" });
  y += 6;
  doc.text(`N: ${order.id.substring(0, 8).toUpperCase()}`, pageWidth / 2, y, { align: "center" });
  y += 6;
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(`Data: ${new Date().toLocaleString('pt-PT')}`, pageWidth / 2, y, { align: "center" });
  y += 6;
  doc.text("------------------------------------------------", pageWidth / 2, y, { align: "center" });
  y += 6;

  // Client Info
  doc.setFontSize(9);
  doc.text(`Cliente: ${client?.name || 'Consumidor Final'}`, 5, y);
  y += 5;
  doc.text(`Tel: ${client?.phone || 'N/A'}`, 5, y);
  y += 6;
  doc.text("------------------------------------------------", pageWidth / 2, y, { align: "center" });
  y += 6;

  // Equip Info
  doc.setFont("helvetica", "bold");
  doc.text("Equipamento:", 5, y);
  doc.setFont("helvetica", "normal");
  y += 5;
  doc.text(`${order.brand} ${order.model}`, 5, y);
  y += 5;
  doc.text(`Tipo: ${order.equipmentType}`, 5, y);
  y += 5;
  doc.text(`SN: ${order.serialNumber || 'N/A'}`, 5, y);
  y += 5;
  doc.text(`Acessórios: ${order.accessories || 'N/A'}`, 5, y);
  y += 5;
  doc.text(`Senha: ${order.password || 'N/A'}`, 5, y);
  y += 6;
  doc.text("------------------------------------------------", pageWidth / 2, y, { align: "center" });
  y += 6;

  // Defect
  doc.setFont("helvetica", "bold");
  doc.text("Defeito Reportado:", 5, y);
  doc.setFont("helvetica", "normal");
  y += 5;
  const splitDefect = doc.splitTextToSize(order.reportedDefect || '', 70);
  doc.text(splitDefect, 5, y);
  y += (splitDefect.length * 4) + 2;

  // QR Code
  try {
    const qrData = await generateQRCode(order.id);
    if (qrData) {
      y += 5;
      doc.addImage(qrData, 'PNG', (pageWidth - 30) / 2, y, 30, 30);
      y += 32;
    }
  } catch (e) {
    console.error(e);
  }

  // Footer
  doc.setFontSize(7);
  doc.text("Guarde este talao para levantamento", pageWidth / 2, y, { align: "center" });
  y += 4;
  doc.text("O equipamento devera ser levantado num", pageWidth / 2, y, { align: "center" });
  y += 4;
  doc.text("prazo maximo de 30 dias.", pageWidth / 2, y, { align: "center" });
  
  // Cut paper at y + 10
  const finalPdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [80, y + 10]
  });

  // Re-generate on correctly sized page to avoid blank space at bottom
  let fy = 10;
  finalPdf.setFontSize(14);
  finalPdf.setFont("helvetica", "bold");
  finalPdf.text(company?.name || "Ama Tec", pageWidth / 2, fy, { align: "center" });
  fy += 5;
  finalPdf.setFontSize(8);
  finalPdf.setFont("helvetica", "normal");
  if(company?.nif) {
    finalPdf.text(`NIF: ${company.nif}`, pageWidth / 2, fy, { align: "center" });
    fy += 4;
  }
  finalPdf.text(company?.address || "Angola", pageWidth / 2, fy, { align: "center" });
  fy += 6;
  finalPdf.text("------------------------------------------------", pageWidth / 2, fy, { align: "center" });
  fy += 6;
  
  finalPdf.setFontSize(12);
  finalPdf.setFont("helvetica", "bold");
  finalPdf.text("GUIA DE ENTRADA / OS", pageWidth / 2, fy, { align: "center" });
  fy += 6;
  finalPdf.text(`N: ${order.id.substring(0, 8).toUpperCase()}`, pageWidth / 2, fy, { align: "center" });
  fy += 6;
  finalPdf.setFontSize(8);
  finalPdf.setFont("helvetica", "normal");
  finalPdf.text(`Data: ${new Date().toLocaleString('pt-PT')}`, pageWidth / 2, fy, { align: "center" });
  fy += 6;
  finalPdf.text("------------------------------------------------", pageWidth / 2, fy, { align: "center" });
  fy += 6;
  
  finalPdf.setFontSize(9);
  finalPdf.text(`Cliente: ${client?.name || 'Consumidor Final'}`, 5, fy);
  fy += 5;
  finalPdf.text(`Tel: ${client?.phone || 'N/A'}`, 5, fy);
  fy += 6;
  finalPdf.text("------------------------------------------------", pageWidth / 2, fy, { align: "center" });
  fy += 6;
  
  finalPdf.setFont("helvetica", "bold");
  finalPdf.text("Equipamento:", 5, fy);
  finalPdf.setFont("helvetica", "normal");
  fy += 5;
  finalPdf.text(`${order.brand} ${order.model}`, 5, fy);
  fy += 5;
  finalPdf.text(`Tipo: ${order.equipmentType}`, 5, fy);
  fy += 5;
  finalPdf.text(`SN: ${order.serialNumber || 'N/A'}`, 5, fy);
  fy += 5;
  finalPdf.text(`Acessórios: ${order.accessories || 'N/A'}`, 5, fy);
  fy += 5;
  finalPdf.text(`Senha: ${order.password || 'N/A'}`, 5, fy);
  fy += 6;
  finalPdf.text("------------------------------------------------", pageWidth / 2, fy, { align: "center" });
  fy += 6;
  
  finalPdf.setFont("helvetica", "bold");
  finalPdf.text("Defeito Reportado:", 5, fy);
  finalPdf.setFont("helvetica", "normal");
  fy += 5;
  finalPdf.text(splitDefect, 5, fy);
  fy += (splitDefect.length * 4) + 2;
  
  try {
    const qrData = await generateQRCode(order.id);
    if (qrData) {
      fy += 5;
      finalPdf.addImage(qrData, 'PNG', (pageWidth - 30) / 2, fy, 30, 30);
      fy += 32;
    }
  } catch (e) {}

  finalPdf.setFontSize(7);
  finalPdf.text("Guarde este talao para levantamento", pageWidth / 2, fy, { align: "center" });
  fy += 4;
  finalPdf.text("O equipamento devera ser levantado num", pageWidth / 2, fy, { align: "center" });
  fy += 4;
  finalPdf.text("prazo maximo de 30 dias.", pageWidth / 2, fy, { align: "center" });

  const blob = finalPdf.output('blob');
  const url = URL.createObjectURL(blob);
  safeOpen(url, '_blank');
};
