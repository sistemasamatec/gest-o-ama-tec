import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  FileText,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  User,
  Hash,
  Percent,
  Calculator,
} from "lucide-react";
import {
  ServiceOrder,
  Client,
  Invoice,
  InvoiceItem,
  InvoiceType,
  CompanyInfo,
} from "../types";
import { handleDownloadInvoicePDF } from "../lib/pdfUtils";
import { auth } from "../firebase";
import { useAppStore } from "../store";
import { safeFmt } from "../lib/utils";

interface InvoiceGenerationModalProps {
  order: ServiceOrder;
  client: Client | undefined;
  companyInfo: CompanyInfo;
  defaultType?: InvoiceType;
  onClose: () => void;
  onConfirm: (
    invoiceData: any,
  ) => Promise<{ invoiceId: string; invoiceNumber: string } | void>;
}

export const InvoiceGenerationModal: React.FC<InvoiceGenerationModalProps> = ({
  order,
  client,
  companyInfo,
  defaultType = "Fatura final",
  onClose,
  onConfirm,
}) => {
  const { employees } = useAppStore();
  const [invoiceType, setInvoiceType] = useState<InvoiceType>(defaultType);
  const [category, setCategory] = useState<"SRV" | "COM">("SRV");
  const [attendant, setAttendant] = useState("");
  const [taxRate, setTaxRate] = useState(
    companyInfo?.taxRegime === "exclusao"
      ? 0
      : companyInfo?.taxRegime === "simplificado"
        ? 7
        : 14,
  );
  const [exemptionReason, setExemptionReason] = useState(
    companyInfo?.taxRegime === "exclusao" ? "Regime de Não Sujeição" : "",
  );
  const [exemptionCode, setExemptionCode] = useState<
    "M10" | "M15" | "M00" | "M02" | "M04"
  >(companyInfo?.taxRegime === "exclusao" ? "M02" : "M10");
  const [discountRate, setDiscountRate] = useState(0);
  const [retentionRate, setRetentionRate] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const exemptionCodes = [
    { code: "M10", label: "Isenção Artigo 12.º n.º 1 alínea a) do CIVA" },
    { code: "M15", label: "Isenção Artigo 12.º n.º 1 alínea b) do CIVA" },
    { code: "M00", label: "Isento nos termos do artigo 9.º do CIVA" },
    { code: "M02", label: "Transmissão de bens e serviços não sujeita a IVA" },
    { code: "M04", label: "IVA - Regime de Exclusão" },
  ];

  // Calculate totals
  const subtotal = Number(order.priceCharged || order.total || 0);
  const discountAmount = (subtotal * discountRate) / 100;
  const netBeforeTax = subtotal - discountAmount;
  const taxAmount = (netBeforeTax * taxRate) / 100;
  const retentionAmount = (netBeforeTax * retentionRate) / 100;
  const netTotal = netBeforeTax + taxAmount - retentionAmount;

  useEffect(() => {
    const newErrors: Record<string, string> = {};
    if (!attendant) newErrors.attendant = "Nome do atendente é obrigatório";
    if (taxRate === 0 && !exemptionReason.trim())
      newErrors.exemptionReason =
        "Motivo de isenção é obrigatório para taxa 0%";
    setErrors(newErrors);
  }, [attendant, taxRate, exemptionReason]);

  const handleGenerate = async () => {
    if (Object.keys(errors).length > 0) return;

    setIsSaving(true);
    try {
      const invoiceData = {
        orderId: order.id,
        clientId: order.clientId,
        clientName: client?.name || "Consumidor Final",
        clientNif: client?.nif || "999999999",
        clientAddress: client?.address || "",
        date: new Date().toISOString().split("T")[0],
        systemEntryDate: new Date()
          .toISOString()
          .replace("T", " ")
          .split(".")[0],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
          .toISOString()
          .split("T")[0],
        items: [
          {
            description: `Serviço Técnico: ${order.equipmentType} ${order.brand} ${order.model} - ${order.reportedDefect}${
              order.additionalEquipments && order.additionalEquipments.length > 0
                ? ` (+${order.additionalEquipments.length} equip. extra: ${order.additionalEquipments.map(e => `${e.equipmentType || ''} ${e.brand || ''} ${e.model || ''}`.trim()).join(', ')})`
                : ''
            }`,
            quantity: 1,
            unitPrice: subtotal,
            taxRate: taxRate,
            discount: discountAmount,
            total: subtotal,
          },
        ],
        subtotal,
        taxAmount,
        discountAmount,
        retentionAmount,
        totalAmount: netBeforeTax + taxAmount,
        netTotal,
        taxRate,
        discountRate,
        retentionRate,
        exemptionReason:
          taxRate === 0
            ? exemptionCodes.find((c) => c.code === exemptionCode)?.label ||
              exemptionReason
            : undefined,
        exemptionCode: taxRate === 0 ? exemptionCode : undefined,
        invoiceType,
        category,
        attendant,
        status: "pending",
      };

      const result = await onConfirm(invoiceData);

      // Generate PDF
      const mockInvoice = {
        ...invoiceData,
        id: (result as any)?.invoiceId || "TEMP-" + Date.now(),
        invoiceNumber: (result as any)?.invoiceNumber,
      } as unknown as Invoice;
      handleDownloadInvoicePDF(mockInvoice, client, companyInfo).catch(
        console.error,
      );

      onClose();
    } catch (error) {
      console.error("Error generating invoice:", error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white dark:bg-slate-800 w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden border border-white/20"
      >
        <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-indigo-600">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-xl">
              <FileText className="text-white" size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-white uppercase tracking-tight">
                Gerar Fatura
              </h2>
              <p className="text-indigo-100 text-xs font-bold">
                OS N.º {(order.id || "").slice(-6).toUpperCase()}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-full transition-colors text-white"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-8 max-h-[70vh] overflow-y-auto custom-scrollbar space-y-8">
          {/* Configuration Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">
                Tipo de Documento
              </label>
              <div className="flex p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl">
                {(["Fatura final", "Fatura Recibo", "Pro forma"] as const).map(
                  (type) => (
                    <button
                      key={type}
                      onClick={() => setInvoiceType(type)}
                      className={`flex-1 py-2 text-[10px] font-black uppercase rounded-xl transition-all ${invoiceType === type ? "bg-white dark:bg-slate-800 text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                    >
                      {type.split(" ")[0]}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">
                Categoria
              </label>
              <div className="flex p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl">
                {(["SRV", "COM"] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`flex-1 py-2 text-[10px] font-black uppercase rounded-xl transition-all ${category === cat ? "bg-white dark:bg-slate-800 text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                  >
                    {cat === "SRV" ? "Serviços" : "Comércio"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">
              Atendente Responsável
            </label>
            <div className="relative">
              <User
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                size={18}
              />
              <select
                value={attendant}
                onChange={(e) => setAttendant(e.target.value)}
                className={`w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-900 border ${errors.attendant ? "border-red-300" : "border-slate-200 dark:border-slate-700"} rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm font-bold appearance-none`}
              >
                <option value="">Selecionar Funcionário...</option>
                {employees
                  ?.filter((e) => e.status !== "inactive")
                  .map((e) => (
                    <option key={e.id} value={e.name}>
                      {e.name} ({e.function || e.role})
                    </option>
                  ))}
              </select>
            </div>
            {errors.attendant && (
              <p className="text-[10px] text-red-500 font-bold ml-1">
                {errors.attendant}
              </p>
            )}
          </div>

          {/* Rates Section */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">
                IVA (%)
              </label>
              <div className="relative">
                <Percent
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={14}
                />
                <input
                  type="number"
                  step="any"
                  value={taxRate}
                  onChange={(e) => setTaxRate(Number(e.target.value))}
                  className="w-full pl-9 pr-3 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-bold"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">
                Desc. (%)
              </label>
              <div className="relative">
                <Calculator
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={14}
                />
                <input
                  type="number"
                  step="any"
                  value={discountRate}
                  onChange={(e) => setDiscountRate(Number(e.target.value))}
                  className="w-full pl-9 pr-3 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-bold"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">
                Retenção (%)
              </label>
              <div className="relative">
                <Hash
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={14}
                />
                <input
                  type="number"
                  step="any"
                  value={retentionRate}
                  onChange={(e) => setRetentionRate(Number(e.target.value))}
                  className="w-full pl-9 pr-3 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-bold"
                />
              </div>
            </div>
          </div>

          {taxRate === 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="space-y-4 overflow-hidden"
            >
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">
                  Código de Isenção (AGT)
                </label>
                <select
                  value={exemptionCode}
                  onChange={(e) => setExemptionCode(e.target.value as any)}
                  className={`w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm font-bold appearance-none`}
                >
                  {exemptionCodes.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.code} - {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">
                  Motivo de Isenção (Texto Livre)
                </label>
                <input
                  type="text"
                  value={exemptionReason}
                  onChange={(e) => setExemptionReason(e.target.value)}
                  placeholder="Especifique o motivo se necessário"
                  className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm font-bold"
                />
              </div>
            </motion.div>
          )}

          {/* Summary Preview */}
          <div className="p-6 bg-indigo-50 dark:bg-indigo-900/20 rounded-3xl border border-indigo-100 dark:border-indigo-800/50 space-y-4">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-bold uppercase">
                Subtotal
              </span>
              <span className="text-slate-900 dark:text-white font-black">
                Kz {safeFmt(subtotal)}
              </span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-xs">
                <span className="text-red-500 font-bold uppercase">
                  Desconto ({discountRate}%)
                </span>
                <span className="text-red-600 font-black">
                  - Kz {safeFmt(discountAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-xs">
              <span className="text-indigo-600 dark:text-indigo-400 font-bold uppercase">
                IVA ({taxRate}%)
              </span>
              <span className="text-indigo-900 dark:text-indigo-200 font-black">
                Kz {safeFmt(taxAmount)}
              </span>
            </div>
            {retentionRate > 0 && (
              <div className="flex justify-between text-xs">
                <span className="text-orange-600 dark:text-orange-400 font-bold uppercase">
                  Retenção ({retentionRate}%)
                </span>
                <span className="text-orange-900 dark:text-orange-300 font-black">
                  - Kz {safeFmt(retentionAmount)}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-indigo-100 dark:border-indigo-800 flex justify-between items-center">
              <span className="text-sm font-black text-indigo-900 dark:text-white uppercase">
                Total Líquido
              </span>
              <span className="text-xl font-black text-indigo-600 dark:text-indigo-400">
                Kz {safeFmt(netTotal)}
              </span>
            </div>
          </div>
        </div>

        <div className="p-6 bg-slate-50 dark:bg-slate-900/30 flex flex-col gap-4">
          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={isSaving}
              className="flex-1 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 rounded-2xl font-bold text-sm hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              onClick={handleGenerate}
              disabled={isSaving || Object.keys(errors).length > 0}
              className={`flex-1 py-3 bg-emerald-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-emerald-500/20 transition-all active:scale-95 flex items-center justify-center gap-2 ${isSaving || Object.keys(errors).length > 0 ? "opacity-70 cursor-not-allowed" : "hover:bg-emerald-700"}`}
            >
              {isSaving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>A Processar...</span>
                </>
              ) : (
                <>
                  <FileText size={16} />
                  <span>Emitir Fatura Definitiva</span>
                </>
              )}
            </button>
          </div>
          <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 rounded-xl">
            <AlertCircle
              size={16}
              className="text-amber-600 dark:text-amber-500 shrink-0 mt-0.5"
            />
            <p className="text-[10px] font-bold text-amber-800 dark:text-amber-400 uppercase tracking-wider">
              Aviso de Conformidade AGT: Após a emissão, esta fatura não poderá
              ser alterada ou excluída. Será gerado um hash de segurança.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
