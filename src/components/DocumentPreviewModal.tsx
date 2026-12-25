import React from "react";
import { motion } from "motion/react";
import { X, Download, Printer, FileText, Building, User, Calendar, Settings, Wrench, Shield, CheckCircle, HelpCircle } from "lucide-react";
import { Invoice, ServiceOrder, Client, CompanyInfo } from "../types";
import { useAuth } from "../contexts/AuthContext";
import { mergeWithOfficialCompanyInfo, getCompanyPhoneDisplay } from "../config/company";
import { EFFECTIVE_SOFTWARE_CERT_NO, AGT_CERTIFICATION_CONFIRMED } from "../lib/agtConfig";

interface DocumentPreviewModalProps {
  invoice?: Invoice;
  serviceOrder?: ServiceOrder;
  client?: Client;
  companyInfo: CompanyInfo;
  darkMode: boolean;
  onClose: () => void;
  onDownload: () => void;
  onPrint: () => void;
}

export function DocumentPreviewModal({
  invoice,
  serviceOrder,
  client,
  companyInfo,
  darkMode,
  onClose,
  onDownload,
  onPrint,
}: DocumentPreviewModalProps) {
  const { currentUserData } = useAuth();
  const isTecnico = currentUserData?.role === "tecnico";
  const comp = mergeWithOfficialCompanyInfo(companyInfo);
  
  // Format currency
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("pt-AO", {
      style: "currency",
      currency: "AOA",
    }).format(val || 0);
  };

  const docTitle = invoice 
    ? `${invoice.invoiceType || "Fatura"} ${invoice.invoiceNo || invoice.invoiceNumber || ""}`
    : `Ordem de Serviço ${serviceOrder?.osNumber || ""}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm"
      />
      
      {/* Modal Container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        className={`relative w-full max-w-4xl h-[95vh] flex flex-col rounded-3xl shadow-2xl border overflow-hidden transition-colors duration-300 ${
          darkMode ? "bg-slate-800 border-slate-700" : "bg-slate-50 border-slate-100"
        }`}
      >
        {/* Header toolbar */}
        <div className={`flex items-center justify-between px-6 py-4 border-b shrink-0 ${
          darkMode ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100"
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-gradient rounded-xl flex items-center justify-center text-white shadow-sm">
              <FileText size={20} />
            </div>
            <div>
              <h2 className={`text-sm sm:text-base font-black uppercase tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
                Visualização do Documento
              </h2>
              <p className="text-[10px] font-bold text-brand-accent uppercase tracking-wider">
                {invoice ? "Módulo de Facturação" : "Módulo de Assistência Técnica"}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {/* Download Button */}
            <button
              onClick={onDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500 hover:bg-indigo-600 text-white rounded-lg font-bold text-xs uppercase transition-colors shadow-sm"
              title="Descarregar PDF"
            >
              <Download size={14} />
              <span className="hidden sm:inline">Baixar</span>
            </button>
            
            {/* Print Button */}
            <button
              onClick={onPrint}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-lg font-bold text-xs uppercase transition-colors shadow-sm"
              title="Imprimir"
            >
              <Printer size={14} />
              <span className="hidden sm:inline">Imprimir</span>
            </button>
            
            {/* Close Button */}
            <button
              onClick={onClose}
              className={`p-1.5 rounded-full border transition-colors ${
                darkMode ? "hover:bg-slate-700 border-slate-700 text-slate-400" : "hover:bg-slate-100 border-slate-200 text-slate-500"
              }`}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Doc content - simulates A4 paper layout */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex justify-center">
          <div className={`w-full max-w-3xl border shadow-lg rounded-xl p-6 sm:p-10 text-left transition-colors font-sans ${
            darkMode ? "bg-slate-950 border-slate-800 text-slate-300" : "bg-white border-slate-200 text-slate-800"
          }`} style={{ minHeight: "297mm" }}>
            
            {/* Document Body */}
            {invoice && (
              <div className="space-y-8">
                {/* Invoice Header */}
                <div className="flex flex-col sm:flex-row justify-between gap-6 border-b border-dashed pb-6 border-slate-200 dark:border-slate-800">
                  <div className="flex items-start gap-4">
                    <img
                      src={(comp.logoUrl && !comp.logoUrl.includes("amatec_logo.jpg")) ? comp.logoUrl : "/amatec-logo.png"}
                      alt="Ama Tec"
                      className="w-16 h-16 object-contain rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm shrink-0 bg-white"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = "/logo.svg";
                      }}
                    />
                    <div>
                      <h3 className="text-xl font-black text-brand-primary dark:text-brand-accent uppercase tracking-tight">
                        {invoice.companyName || comp.name}
                      </h3>
                      <p className="text-[11px] font-bold text-slate-400 mt-0.5">
                        {comp.brandName || "Ama Tec"} — Serviços Tecnológicos & Soluções Digitais
                      </p>
                      <div className="text-[11px] text-slate-500 space-y-0.5 mt-2">
                        <p><span className="font-semibold">NIF:</span> {invoice.companyNif || comp.nif}</p>
                        <p><span className="font-semibold">Tel/WhatsApp:</span> {getCompanyPhoneDisplay(comp)}</p>
                        <p><span className="font-semibold">Email:</span> {invoice.companyEmail || comp.email}{comp.website ? <> | <span className="font-semibold">Web:</span> {comp.website}</> : null}</p>
                        <p className="max-w-xs leading-relaxed"><span className="font-semibold">Endereço:</span> {invoice.companyAddress || comp.address}</p>
                      </div>
                    </div>
                  </div>
                  <div className="text-right sm:self-start">
                    <span className={`inline-block text-[10px] font-black tracking-widest uppercase px-3 py-1 rounded-full mb-3 ${
                      invoice.status === "emitido"
                        ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                        : invoice.status === "anulado"
                        ? "bg-red-500/10 text-red-500 border border-red-500/20"
                        : "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                    }`}>
                      {invoice.status}
                    </span>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Documento N.º</p>
                    <h1 className="text-lg font-black text-slate-800 dark:text-slate-100">
                      {invoice.invoiceNo || invoice.invoiceNumber || (invoice.id || "").slice(-6).toUpperCase()}
                    </h1>
                    <p className="text-xs font-bold text-brand-accent uppercase mt-2">
                      {invoice.invoiceType || "Fatura"}
                    </p>
                    <div className="text-[11px] text-slate-400 space-y-0.5 mt-2">
                      <p>Data de Emissão: {new Date(invoice.date).toLocaleDateString("pt-PT")}</p>
                      <p>Vencimento: {new Date(invoice.dueDate).toLocaleDateString("pt-PT")}</p>
                    </div>
                  </div>
                </div>

                {/* Client Info Section */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/30">
                  <div>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                      <User size={12} className="text-slate-400" /> Adquirente / Cliente
                    </h4>
                    <p className="text-sm font-black text-slate-800 dark:text-slate-200">
                      {invoice.clientName || client?.name || "Consumidor Final"}
                    </p>
                    <div className="text-[11px] text-slate-500 space-y-0.5 mt-1.5">
                      <p>NIF: {invoice.clientNif || client?.nif || "999999999"}</p>
                      <p>Telefone: {client?.phone || client?.whatsapp || "---"}</p>
                      <p className="max-w-xs">Endereço: {invoice.clientAddress || client?.address || "Luanda, Angola"}</p>
                    </div>
                  </div>
                  <div className="sm:text-right border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-800 pt-4 sm:pt-0 sm:pl-6 flex flex-col justify-between">
                    <div>
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center sm:justify-end gap-1.5">
                        <Building size={12} className="text-slate-400" /> Dados de Pagamento
                      </h4>
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Modo: {invoice.paymentMethod || "Não especificado"}
                      </p>
                    </div>
                    {invoice.companyIban && (
                      <div className="mt-2 text-[11px] text-slate-500">
                        <p className="font-bold text-[10px] uppercase text-slate-400">Banco / IBAN</p>
                        <p>{invoice.companyBankName || companyInfo.bankName || "BAI"}</p>
                        <p className="font-mono">{invoice.companyIban}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Items Table */}
                <div className="overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 text-[10px] font-black uppercase text-slate-400 tracking-wider">
                        <th className="px-4 py-3">Descrição / Item</th>
                        <th className="px-4 py-3 text-center">Qtd</th>
                        <th className="px-4 py-3 text-right">Preço Unit.</th>
                        <th className="px-4 py-3 text-center">Imp/IVA</th>
                        <th className="px-4 py-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs text-slate-700 dark:text-slate-300">
                      {invoice.items && invoice.items.length > 0 ? (
                        invoice.items.map((item, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10">
                            <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                              {item.description}
                              {item.exemptionReason && (
                                <p className="text-[9px] font-bold text-slate-400 italic mt-0.5">{item.exemptionReason}</p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-center font-bold font-mono">{item.quantity}</td>
                            <td className="px-4 py-3 text-right font-mono">{formatCurrency(item.unitPrice)}</td>
                            <td className="px-4 py-3 text-center font-mono">
                              {item.taxRate !== undefined ? `${item.taxRate}%` : "0%"}
                            </td>
                            <td className="px-4 py-3 text-right font-black font-mono text-slate-800 dark:text-slate-200">
                              {formatCurrency(item.total)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-400 italic">
                            Nenhum item adicionado a este documento.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Summary / Totals Breakdown */}
                <div className="flex flex-col sm:flex-row justify-between gap-6 pt-2">
                  <div className="flex-1 text-[11px] text-slate-400 space-y-1 self-end leading-relaxed">
                    <p className="font-bold text-slate-500 uppercase text-[9px] tracking-wider">Regras & Observações fiscais</p>
                    <p>Processado por programa computadorizado certificado pela AGT.</p>
                    {invoice.exemptionReason && (
                      <p className="bg-amber-500/5 text-amber-600 dark:text-amber-400 border border-amber-500/10 rounded-lg p-2 font-bold mt-1">
                        Isenção: {invoice.exemptionReason} ({invoice.exemptionCode || "M10"})
                      </p>
                    )}
                    {invoice.observations && (
                      <p className="italic text-slate-500 dark:text-slate-400 mt-2">OBS: {invoice.observations}</p>
                    )}
                  </div>
                  
                  <div className="w-full sm:w-80 space-y-1.5 border-t sm:border-t-0 pt-4 sm:pt-0">
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>Subtotal</span>
                      <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{formatCurrency(invoice.subtotal)}</span>
                    </div>
                    {invoice.discountAmount > 0 && (
                      <div className="flex justify-between text-xs text-red-500">
                        <span>Desconto Comercial</span>
                        <span className="font-mono font-bold">- {formatCurrency(invoice.discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>Total de Impostos</span>
                      <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{formatCurrency(invoice.taxAmount)}</span>
                    </div>
                    {invoice.retentionAmount > 0 && (
                      <div className="flex justify-between text-xs text-amber-600 dark:text-amber-400">
                        <span>Retenção na Fonte ({invoice.retentionRate || 6.5}%)</span>
                        <span className="font-mono font-bold">- {formatCurrency(invoice.retentionAmount)}</span>
                      </div>
                    )}
                    {invoice.stampTaxAmount > 0 && (
                      <div className="flex justify-between text-xs text-slate-500">
                        <span>Imposto de Selo</span>
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{formatCurrency(invoice.stampTaxAmount)}</span>
                      </div>
                    )}
                    <div className="border-t border-slate-200 dark:border-slate-800 my-2 pt-2 flex justify-between items-center">
                      <span className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">Total Geral</span>
                      <span className="text-lg font-black font-mono text-brand-primary dark:text-brand-accent">
                        {formatCurrency(invoice.totalAmount)}
                      </span>
                    </div>
                    {invoice.netTotal !== undefined && invoice.netTotal !== invoice.totalAmount && (
                      <div className="flex justify-between text-[11px] text-slate-400 font-bold">
                        <span>Valor Líquido</span>
                        <span className="font-mono">{formatCurrency(invoice.netTotal)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Certification */}
                <div className="border-t border-dashed pt-6 text-center text-[10px] text-slate-400 space-y-1">
                  {(invoice.hash || invoice.assinaturaDigital) && (
                    <p className="font-mono text-[9px] font-bold text-slate-600 dark:text-slate-300">
                      {(() => {
                        const h = invoice.hash || invoice.assinaturaDigital || "";
                        let hc = invoice.hashControl;
                        if (!hc || hc === "1" || hc === "0" || hc.length !== 4) {
                          if (h && h.length >= 31) {
                            hc = `${h[0]}${h[10]}${h[20]}${h[30]}`;
                          } else if (h && h.length >= 4) {
                            hc = h.substring(0, 4);
                          } else {
                            hc = "0000";
                          }
                        }
                        const cert = invoice.softwareCertificateNo || EFFECTIVE_SOFTWARE_CERT_NO || "294/AGT/2026";
                        return AGT_CERTIFICATION_CONFIRMED
                          ? `${hc}-Processado por programa certificado n.º ${cert}`
                          : `${hc}-Software Ama Tec Gestão Tec - em processo de certificação AGT`;
                      })()}
                    </p>
                  )}
                  {!(invoice.hash || invoice.assinaturaDigital) && invoice.invoiceType !== 'Pro forma' && (
                    <p className="font-mono text-[9px] font-bold text-red-600">
                      SEM ASSINATURA DIGITAL - documento não válido como fatura
                    </p>
                  )}
                  <p className="font-black uppercase tracking-widest text-slate-500">
                    {AGT_CERTIFICATION_CONFIRMED && (invoice.hash || invoice.assinaturaDigital || invoice.invoiceType === 'Pro forma')
                      ? "Software de gestão da Ama Tec — Validado pela AGT"
                      : "Software de gestão da Ama Tec"}
                  </p>
                  <p>Os bens/serviços foram colocados à disposição do adquirente na data e local do documento.</p>
                </div>
              </div>
            )}

            {serviceOrder && (
              <div className="space-y-8">
                {/* OS Header */}
                <div className="flex flex-col sm:flex-row justify-between gap-6 border-b border-dashed pb-6 border-slate-200 dark:border-slate-800">
                  <div className="flex items-start gap-4">
                    <img
                      src={comp.logoUrl && !comp.logoUrl.includes("amatec_logo.jpg") ? comp.logoUrl : "/amatec-logo.png"}
                      alt="Ama Tec"
                      className="w-16 h-16 object-contain rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm shrink-0 bg-white"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = "/logo.svg";
                      }}
                    />
                    <div>
                      <h3 className="text-xl font-black text-brand-primary dark:text-brand-accent uppercase tracking-tight">
                        {comp.name}
                      </h3>
                      <p className="text-[11px] font-bold text-slate-400 mt-0.5">
                        {comp.brandName || "Ama Tec"} — Assistência Técnica de Equipamentos Electrónicos
                      </p>
                      <div className="text-[11px] text-slate-500 space-y-0.5 mt-2">
                        <p><span className="font-semibold">NIF:</span> {comp.nif}</p>
                        <p><span className="font-semibold">Tel/WhatsApp:</span> {getCompanyPhoneDisplay(comp)}</p>
                        <p><span className="font-semibold">Email:</span> {comp.email}{comp.website ? <> | <span className="font-semibold">Web:</span> {comp.website}</> : null}</p>
                        <p className="max-w-xs leading-relaxed"><span className="font-semibold">Endereço:</span> {comp.address}</p>
                      </div>
                    </div>
                  </div>
                  <div className="text-right sm:self-start">
                    <span className={`inline-block text-[10px] font-black tracking-widest uppercase px-3 py-1 rounded-full mb-3 ${
                      serviceOrder.status === "entregue" || serviceOrder.status === "concluido" || serviceOrder.status === "pronto"
                        ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                        : serviceOrder.status === "reparacao"
                        ? "bg-blue-500/10 text-blue-500 border border-blue-500/20"
                        : "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                    }`}>
                      {serviceOrder.status}
                    </span>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Documento N.º</p>
                    <h1 className="text-lg font-black text-slate-800 dark:text-slate-100">
                      {serviceOrder.osNumber || (serviceOrder.id || "").slice(-6).toUpperCase()}
                    </h1>
                    <p className="text-xs font-bold text-indigo-500 uppercase tracking-wider mt-2">
                      Guia de Ordem de Serviço
                    </p>
                    <div className="text-[11px] text-slate-400 space-y-0.5 mt-2">
                      <p>Registo: {new Date(serviceOrder.createdAt || Date.now()).toLocaleDateString("pt-PT")}</p>
                      {serviceOrder.updatedAt && (
                        <p>Última Act.: {new Date(serviceOrder.updatedAt).toLocaleDateString("pt-PT")}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Client Info & Device details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {/* Client Info */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/30">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                      <User size={12} className="text-slate-400" /> Cliente / Titular
                    </h4>
                    <p className="text-sm font-black text-slate-800 dark:text-slate-200">
                      {serviceOrder.clientName || client?.name || "Consumidor Final"}
                    </p>
                    <div className="text-[11px] text-slate-500 space-y-0.5 mt-1.5">
                      <p>Telefone: {client?.phone || serviceOrder.clientId || "---"}</p>
                      <p>WhatsApp: {client?.whatsapp || "---"}</p>
                      <p className="max-w-xs">Endereço: {client?.address || "Luanda, Angola"}</p>
                    </div>
                  </div>

                  {/* Device info */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/30">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                      <Wrench size={12} className="text-slate-400" /> Equipamento Recebido
                    </h4>
                    <p className="text-sm font-black text-slate-800 dark:text-slate-200">
                      {serviceOrder.equipmentType} - {serviceOrder.brand} {serviceOrder.model}
                    </p>
                    <div className="text-[11px] text-slate-500 space-y-0.5 mt-1.5 font-mono">
                      <p>N/S: {serviceOrder.serialNumber || "Sem S/N"}</p>
                      {serviceOrder.password && <p>Senha: {serviceOrder.password}</p>}
                      <p className="text-slate-500 font-sans">Condição: {serviceOrder.equipmentCondition || "Visual Regular"}</p>
                      {serviceOrder.accessories && <p className="text-slate-500 font-sans">Acessórios: {serviceOrder.accessories}</p>}
                    </div>
                  </div>
                </div>

                {/* Problem, Diagnosis, Solution details */}
                <div className="space-y-4">
                  {/* Defect */}
                  <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                    <h5 className="text-[10px] font-black uppercase text-red-500 tracking-wider mb-1">Avaria Relatada</h5>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono">
                      {serviceOrder.reportedDefect || serviceOrder.problem || "Nenhum problema relatado na admissão."}
                    </p>
                  </div>

                  {/* Technical Diagnosis */}
                  {(serviceOrder.technicalDiagnosis || serviceOrder.diagnosis) && (
                    <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                      <h5 className="text-[10px] font-black uppercase text-indigo-500 tracking-wider mb-1">Diagnóstico Técnico</h5>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono">
                        {serviceOrder.technicalDiagnosis || serviceOrder.diagnosis}
                      </p>
                    </div>
                  )}

                  {/* Solution */}
                  {serviceOrder.solution && (
                    <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                      <h5 className="text-[10px] font-black uppercase text-emerald-500 tracking-wider mb-1">Intervenção / Solução Executada</h5>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono">
                        {serviceOrder.solution}
                      </p>
                    </div>
                  )}
                </div>

                {/* Budget & Cost Breakdown */}
                <div className="border-t border-dashed pt-6 flex flex-col sm:flex-row justify-between gap-6">
                  <div>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Responsável Técnico</h4>
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500 rounded-full flex items-center justify-center font-bold text-xs">
                        T
                      </div>
                      <p className="text-xs font-black text-slate-700 dark:text-slate-300">
                        {serviceOrder.technician || serviceOrder.technicalName || "Técnico Não Atribuído"}
                      </p>
                    </div>
                    {serviceOrder.team && serviceOrder.team.length > 0 && (
                      <p className="text-[10px] text-slate-500 mt-1">Co-operadores: {serviceOrder.team.map(t => t.name).join(", ")}</p>
                    )}
                  </div>

                  {!isTecnico ? (
                    <div className="w-full sm:w-64 space-y-1.5 border-t sm:border-t-0 pt-4 sm:pt-0 text-right">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Valor do Serviço / Orçamento</p>
                      <h3 className="text-2xl font-black text-brand-primary dark:text-brand-accent font-mono">
                        {formatCurrency(serviceOrder.priceCharged || serviceOrder.total || 0)}
                      </h3>
                      <p className="text-[9px] text-slate-400 italic">Preço sujeito a ajustes adicionais mediante aprovação prévia do orçamento.</p>
                    </div>
                  ) : (
                    <div className="w-full sm:w-64 space-y-1.5 border-t sm:border-t-0 pt-4 sm:pt-0 text-right">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Valor do Serviço / Orçamento</p>
                      <h3 className="text-base font-bold text-slate-400 font-mono italic">
                        [Valor Oculto]
                      </h3>
                    </div>
                  )}
                </div>

                {/* Terms of Acceptance */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/30 text-[10px] text-slate-500 space-y-2 leading-relaxed border border-dashed border-slate-200 dark:border-slate-800">
                  <p className="font-bold uppercase text-slate-600 dark:text-slate-400">Termos e Condições de Serviço</p>
                  <ol className="list-decimal list-inside space-y-1">
                    <li>Garantia padrão de 90 dias limitada exclusivamente aos componentes intervencionados.</li>
                    <li>Equipamentos não levantados em até 30 dias após aviso de conclusão estão sujeitos a taxa de armazenamento.</li>
                    <li>A empresa não se responsabiliza por perdas acidentais de dados. Por favor, faça backup preventivo.</li>
                  </ol>
                </div>

                {/* Footer Certification */}
                <div className="border-t border-dashed pt-6 text-center text-[10px] text-slate-400">
                  <p className="font-black uppercase tracking-widest text-slate-500 mb-1">Ama Tec Assistência Técnica</p>
                  <p>Documento de registo interno e de cliente. Obrigado!</p>
                </div>
              </div>
            )}

          </div>
        </div>
      </motion.div>
    </div>
  );
}
