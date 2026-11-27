import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, User, Hash, MapPin, Plus, Trash2, AlertCircle, Search, Check, Users } from "lucide-react";
import {
  Invoice,
  InvoiceItem,
  InvoiceType,
  InvoiceCategory,
  PaymentMethod,
  CompanyInfo,
  Client,
} from "../types";
import { auth } from "../firebase";
import { handleDownloadInvoicePDF } from "../lib/pdfUtils";
import { useAppStore } from "../store";
import { safeFmt } from "../lib/utils";
import { generateInvoiceSecurityData } from "../lib/agtUtils";

interface DirectInvoiceModalProps {
  onClose: () => void;
  onConfirm: (
    invoice: Invoice,
  ) => Promise<{ invoiceId: string; invoiceNumber: string } | void>;
  companyInfo: CompanyInfo;
}

export function DirectInvoiceModal({
  onClose,
  onConfirm,
  companyInfo,
}: DirectInvoiceModalProps) {
  const { employees, clients } = useAppStore();
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [clientSearchQuery, setClientSearchQuery] = useState("");
  const [isSearchingClient, setIsSearchingClient] = useState(false);
  const [clientName, setClientName] = useState("");
  const [clientNif, setClientNif] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [items, setItems] = useState<InvoiceItem[]>([
    { description: "", quantity: 1, unitPrice: 0, total: 0 },
  ]);
  const [taxRate, setTaxRate] = useState(
    companyInfo?.taxRegime === "geral"
      ? 14
      : companyInfo?.taxRegime === "simplificado"
        ? 7
        : 0,
  );
  const [exemptionReason, setExemptionReason] = useState(
    !companyInfo?.taxRegime || companyInfo?.taxRegime === "exclusao"
      ? "Regime de Não Sujeição"
      : "",
  );
  const [exemptionCode, setExemptionCode] = useState<
    "M10" | "M15" | "M00" | "M02" | "M04"
  >(!companyInfo?.taxRegime || companyInfo?.taxRegime === "exclusao" ? "M02" : "M10");
  const [discount, setDiscount] = useState(0);
  const [retentionRate, setRetentionRate] = useState(0);
  const [invoiceType, setInvoiceType] = useState<InvoiceType>("Fatura Recibo");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Transferência bancária");
  const [category, setCategory] = useState<InvoiceCategory>("SRV");
  const [attendant, setAttendant] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filteredClients = useMemo(() => {
    if (!clientSearchQuery.trim()) return clients.slice(0, 8);
    const q = clientSearchQuery.toLowerCase();
    return clients.filter(
      (c) =>
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.nif && c.nif.toLowerCase().includes(q)) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.whatsapp && c.whatsapp.toLowerCase().includes(q)),
    ).slice(0, 10);
  }, [clients, clientSearchQuery]);

  const handleSelectClient = (c: Client) => {
    setSelectedClientId(c.id);
    setClientName(c.name);
    setClientNif(c.nif || "999999999");
    setClientAddress(c.address || "");
    setIsSearchingClient(false);
    setClientSearchQuery("");
  };

  const handleSetFinalConsumer = () => {
    setSelectedClientId("DIRECT_SALE");
    setClientName("Consumidor Final");
    setClientNif("999999999");
    setClientAddress("Endereço não disponível");
    setIsSearchingClient(false);
  };

  const handleClearClient = () => {
    setSelectedClientId("");
    setClientName("");
    setClientNif("");
    setClientAddress("");
    setIsSearchingClient(false);
  };

  const subtotal = items.reduce((acc, item) => acc + item.total, 0);
  const discountAmount = (subtotal * discount) / 100;
  const taxableAmount = subtotal - discountAmount;
  const taxAmount = (taxableAmount * taxRate) / 100;
  const totalAmount = taxableAmount + taxAmount;
  const retentionAmount = (taxableAmount * retentionRate) / 100;
  const netTotal = totalAmount - retentionAmount;

  const exemptionCodes = [
    { code: "M10", label: "Isenção Artigo 12.º n.º 1 alínea a) do CIVA" },
    { code: "M15", label: "Isenção Artigo 12.º n.º 1 alínea b) do CIVA" },
    { code: "M00", label: "Isento nos termos do artigo 9.º do CIVA" },
    { code: "M02", label: "Transmissão de bens e serviços não sujeita a IVA" },
    { code: "M04", label: "IVA - Regime de Exclusão" },
  ];

  const handleAddItem = () => {
    setItems([
      ...items,
      { description: "", quantity: 1, unitPrice: 0, total: 0 },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const handleItemChange = (
    index: number,
    field: keyof InvoiceItem,
    value: any,
  ) => {
    const newItems = [...items];
    const item = { ...newItems[index], [field]: value };

    if (field === "quantity" || field === "unitPrice") {
      item.total = Number(item.quantity) * Number(item.unitPrice);
    }

    newItems[index] = item;
    setItems(newItems);
  };

  const handleGenerate = async () => {
    if (!attendant.trim()) {
      setErrors({ attendant: "Nome do atendente/funcionário é obrigatório" });
      return;
    }
    if (!clientName.trim()) {
      setErrors({ clientName: "Nome do cliente é obrigatório" });
      return;
    }
    if (items.some((item) => !item.description.trim() || item.unitPrice <= 0)) {
      setErrors({
        items: "Todos os itens devem ter descrição e preço positivo",
      });
      return;
    }
    if (taxRate === 0 && !exemptionReason.trim()) {
      setErrors({
        exemptionReason: "Motivo de isenção é obrigatório para taxa 0%",
      });
      return;
    }

    setIsSaving(true);
    try {
      const year = new Date().getFullYear();
      const typePrefix =
        invoiceType === "Fatura final"
          ? "FT"
          : invoiceType === "Fatura Recibo"
            ? "FR"
            : invoiceType === "Pro forma"
              ? "FP"
              : "RE";

      const finalClientNif =
        clientNif && clientNif.trim() !== "" ? clientNif : "999999999";
      const finalClientName =
        clientName && clientName.trim() !== ""
          ? clientName
          : "Consumidor Final";

      const matchedClient = clients.find((c) => c.id === selectedClientId || c.name.toLowerCase() === clientName.toLowerCase());
      const sequence = Math.floor(Math.random() * 9000) + 1000;
      const invoiceNo = `${typePrefix} ${category}/${year}/${sequence}`;
      const dateStr = new Date().toISOString().split("T")[0];
      const systemEntryDate = new Date()
        .toISOString()
        .replace("T", " ")
        .split(".")[0];

      const securityData = await generateInvoiceSecurityData(
        dateStr,
        systemEntryDate,
        invoiceNo,
        netTotal
      );

      const invoice: Invoice = {
        id: invoiceNo,
        invoiceNo: invoiceNo,
        clientId: matchedClient?.id || selectedClientId || "DIRECT_SALE",
        clientName: finalClientName,
        clientNif: finalClientNif,
        clientAddress: clientAddress || "Endereço não disponível",
        clientPhone: matchedClient?.phone || matchedClient?.whatsapp || "",
        date: dateStr,
        dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000)
          .toISOString()
          .split("T")[0],
        systemEntryDate: systemEntryDate,
        status: invoiceType === "Fatura Recibo" ? "pago" : "pendente",
        paymentMethod: paymentMethod,
        subtotal,
        taxAmount,
        discountAmount,
        retentionAmount,
        retentionRate,
        stampTaxAmount: 0,
        totalAmount,
        netTotal,
        items: items.map((item) => ({ ...item, taxRate })),
        attendant: attendant,
        invoiceType: invoiceType,
        discount: discount,
        taxRate: taxRate,
        exemptionReason:
          taxRate === 0
            ? exemptionCodes.find((c) => c.code === exemptionCode)?.label ||
              exemptionReason
            : undefined,
        exemptionCode: taxRate === 0 ? exemptionCode : undefined,
        hash: securityData.hash,
        hashControl: securityData.hashControl,
        softwareCertificateNo: securityData.softwareCertificateNo,
        assinaturaDigital: securityData.assinaturaDigital,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        category: category,
      };

      const result = await onConfirm(invoice);

      const mockInvoice = {
        ...invoice,
        id: (result as any)?.invoiceId || "TEMP-" + Date.now(),
        invoiceNumber: (result as any)?.invoiceNumber || invoiceNo,
      } as unknown as Invoice;

      // Generate PDF with matched client object or fallback
      handleDownloadInvoicePDF(
        mockInvoice,
        matchedClient || {
          id: matchedClient?.id || "DIRECT",
          name: finalClientName,
          nif: finalClientNif,
          address: clientAddress || "Endereço não disponível",
          phone: "",
          email: "",
          whatsapp: "",
          province: "",
          neighborhood: "",
          clientType: "singular",
          createdAt: new Date().toISOString(),
        },
        companyInfo,
      ).catch(console.error);

      onClose();
    } catch (error) {
      console.error("Error generating direct invoice:", error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-slate-800 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-slate-100 dark:border-slate-700"
      >
        <div className="p-6 md:p-8 border-b border-slate-50 dark:border-slate-700 flex justify-between items-center">
          <div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
              Emissão de Fatura
            </h3>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Faturação com busca de cliente na base de dados ou venda direta
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors text-slate-400"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 md:p-8 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
          {/* Client Selection from Database or Manual */}
          <div className="space-y-3 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700/60">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users size={16} className="text-brand-accent" />
                <span className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  Cliente / Destinatário
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSetFinalConsumer}
                  className="px-2.5 py-1 text-[10px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  Consumidor Final
                </button>
                {selectedClientId && (
                  <button
                    type="button"
                    onClick={handleClearClient}
                    className="px-2.5 py-1 text-[10px] font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>

            {/* Client Search / Dropdown */}
            <div className="relative">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={clientSearchQuery}
                  onChange={(e) => {
                    setClientSearchQuery(e.target.value);
                    setIsSearchingClient(true);
                  }}
                  onFocus={() => setIsSearchingClient(true)}
                  placeholder={`Buscar na base de dados (${clients.length} clientes cadastrados)...`}
                  className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-brand-accent/20 dark:text-white"
                />
              </div>

              {/* Suggestions Popup */}
              {isSearchingClient && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl z-30 max-h-48 overflow-y-auto">
                  <div className="p-2 border-b border-slate-100 dark:border-slate-700/50 flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase">
                    <span>Clientes na Base de Dados</span>
                    <button
                      type="button"
                      onClick={() => setIsSearchingClient(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      Fechar
                    </button>
                  </div>
                  {filteredClients.length === 0 ? (
                    <div className="p-3 text-xs text-slate-400 text-center">
                      Nenhum cliente encontrado com "{clientSearchQuery}"
                    </div>
                  ) : (
                    filteredClients.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectClient(c)}
                        className="w-full p-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center justify-between transition-colors border-b border-slate-50 dark:border-slate-700/30 last:border-0"
                      >
                        <div>
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                            {c.name}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            NIF: {c.nif || "Sem NIF"} {c.phone ? `• Tel: ${c.phone}` : ""}
                          </p>
                        </div>
                        {selectedClientId === c.id && (
                          <Check size={14} className="text-emerald-500" />
                        )}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Selected Client Form Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                  Nome do Cliente
                </label>
                <div className="relative">
                  <User
                    size={14}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => {
                      setClientName(e.target.value);
                      if (selectedClientId && selectedClientId !== "DIRECT_SALE") {
                        const found = clients.find(c => c.id === selectedClientId);
                        if (found && found.name !== e.target.value) {
                          setSelectedClientId("");
                        }
                      }
                    }}
                    placeholder="Nome completo ou Consumidor Final"
                    className={`w-full pl-11 pr-5 py-2.5 bg-white dark:bg-slate-800 rounded-xl border ${errors.clientName ? "border-red-500" : "border-slate-200 dark:border-slate-700"} text-xs focus:outline-none focus:ring-2 focus:ring-brand-accent/20 transition-all dark:text-white`}
                  />
                </div>
                {errors.clientName && (
                  <p className="text-[9px] text-red-500 font-bold ml-1">
                    {errors.clientName}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                  NIF
                </label>
                <div className="relative">
                  <Hash
                    size={14}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={clientNif}
                    onChange={(e) => setClientNif(e.target.value)}
                    placeholder="999999999"
                    className="w-full pl-11 pr-5 py-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-brand-accent/20 transition-all dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Endereço
              </label>
              <div className="relative">
                <MapPin
                  size={14}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  placeholder="Endereço / Localização do cliente"
                  className="w-full pl-11 pr-5 py-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-brand-accent/20 transition-all dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Itens da Fatura
              </label>
              <button
                onClick={handleAddItem}
                className="flex items-center gap-1 text-[10px] font-black text-brand-accent uppercase tracking-widest hover:opacity-80 transition-opacity"
              >
                <Plus size={12} /> Adicionar Item
              </button>
            </div>

            <div className="space-y-3">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-3"
                >
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          handleItemChange(idx, "description", e.target.value)
                        }
                        placeholder="Descrição do serviço ou produto"
                        className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs dark:text-white focus:outline-none focus:border-brand-accent/50"
                      />
                    </div>
                    <button
                      onClick={() => handleRemoveItem(idx)}
                      className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest ml-1">
                        Qtd
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="any"
                        value={item.quantity}
                        onChange={(e) =>
                          handleItemChange(
                            idx,
                            "quantity",
                            e.target.value === ""
                              ? 0
                              : parseFloat(e.target.value),
                          )
                        }
                        className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs dark:text-white focus:outline-none focus:border-brand-accent/50"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest ml-1">
                        Preço Unit. (Kz)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={item.unitPrice}
                        onChange={(e) =>
                          handleItemChange(
                            idx,
                            "unitPrice",
                            e.target.value === ""
                              ? 0
                              : parseFloat(e.target.value),
                          )
                        }
                        className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs dark:text-white focus:outline-none focus:border-brand-accent/50"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest ml-1">
                        Total
                      </label>
                      <div className="w-full bg-slate-100 dark:bg-slate-900 border border-transparent rounded-xl px-4 py-2 text-xs font-black text-slate-700 dark:text-slate-300">
                        Kz {safeFmt(item.total)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {errors.items && (
                <p className="text-[9px] text-red-500 font-bold ml-1">
                  {errors.items}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Tipo
              </label>
              <select
                value={invoiceType}
                onChange={(e) => setInvoiceType(e.target.value as InvoiceType)}
                className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-xs dark:text-white outline-none focus:border-brand-accent/50 appearance-none"
              >
                <option value="Fatura Recibo">FR</option>
                <option value="Fatura final">FT</option>
                <option value="Pro forma">FP</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as InvoiceCategory)}
                className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-xs dark:text-white outline-none focus:border-brand-accent/50 appearance-none"
              >
                <option value="SRV">SRV</option>
                <option value="COM">COM</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Atendido por
              </label>
              <select
                value={attendant}
                onChange={(e) => setAttendant(e.target.value)}
                className={`w-full bg-slate-50 dark:bg-slate-900/50 border ${errors.attendant ? "border-red-500" : "border-slate-100 dark:border-slate-700"} rounded-xl p-3 text-xs dark:text-white outline-none focus:border-brand-accent/50 appearance-none`}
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
              {errors.attendant && (
                <p className="text-[9px] text-red-500 font-bold ml-1">
                  {errors.attendant}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Método de Pagamento
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-xs dark:text-white outline-none focus:border-brand-accent/50 appearance-none font-bold"
              >
                <option value="Transferência bancária">Transferência Bancária</option>
                <option value="Dinheiro em espécie">Dinheiro em espécie</option>
                <option value="Pagamento por multicaixa Express">Multicaixa Express</option>
                <option value="TPA">TPA</option>
                <option value="Multicaixa">Multicaixa / Depósito</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                IVA (%)
              </label>
              <input
                type="number"
                step="any"
                value={taxRate}
                onChange={(e) =>
                  setTaxRate(e.target.value === "" ? 0 : Number(e.target.value))
                }
                className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-xs dark:text-white outline-none focus:border-brand-accent/50"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Desc. (%)
              </label>
              <input
                type="number"
                step="any"
                value={discount}
                onChange={(e) =>
                  setDiscount(
                    e.target.value === "" ? 0 : Number(e.target.value),
                  )
                }
                className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-xs dark:text-white outline-none focus:border-brand-accent/50"
              />
            </div>
          </div>

          {taxRate === 0 && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                  Código de Isenção (AGT)
                </label>
                <select
                  value={exemptionCode}
                  onChange={(e) => setExemptionCode(e.target.value as any)}
                  className={`w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-xs dark:text-white outline-none focus:border-brand-accent/50 appearance-none`}
                >
                  {exemptionCodes.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.code} - {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                  Motivo de Isenção (Texto Livre)
                </label>
                <input
                  type="text"
                  value={exemptionReason}
                  onChange={(e) => setExemptionReason(e.target.value)}
                  placeholder="Especifique o motivo se necessário"
                  className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-xs dark:text-white outline-none focus:border-brand-accent/50"
                />
              </div>
            </motion.div>
          )}

          <div className="p-6 bg-brand-accent/5 dark:bg-brand-accent/10 rounded-3xl space-y-3">
            <div className="flex justify-between text-xs font-bold text-slate-500">
              <span className="uppercase tracking-widest">Subtotal:</span>
              <span>Kz {safeFmt(subtotal)}</span>
            </div>
            <div className="flex justify-between text-xs font-bold text-slate-500">
              <span className="uppercase tracking-widest">
                IVA ({taxRate}%):
              </span>
              <span>Kz {safeFmt(taxAmount)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-xs font-bold text-red-500">
                <span className="uppercase tracking-widest">
                  Desconto ({discount}%):
                </span>
                <span>- Kz {safeFmt(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-xl font-black text-brand-accent pt-3 border-t-2 border-slate-100 dark:border-slate-700">
              <span className="uppercase tracking-tighter">Total Líquido:</span>
              <span>Kz {safeFmt(netTotal)}</span>
            </div>
          </div>
        </div>

        <div className="p-6 md:p-8 bg-slate-50 dark:bg-slate-900/30 flex flex-col gap-4">
          <div className="flex gap-4">
            <button
              onClick={onClose}
              disabled={isSaving}
              className="flex-1 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-50 transition-all active:scale-95 shadow-sm disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              onClick={handleGenerate}
              disabled={isSaving}
              className="flex-1 py-4 bg-emerald-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-emerald-500/20 hover:bg-emerald-700 transition-all active:scale-95 disabled:opacity-50"
            >
              {isSaving ? "A Processar..." : "Emitir Fatura Definitiva"}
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
}
