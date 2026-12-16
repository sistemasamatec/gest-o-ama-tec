import React, { useMemo, useState } from "react";
import * as XLSX from "../../lib/xlsxCompat";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Plus,
  Receipt,
  Search,
  Wallet,
  X,
} from "lucide-react";
import type {
  AccountingPeriodLock,
  CompanyInfo,
  FinancialAccount,
  Supplier,
  SupplierExpenseNature,
  SupplierInvoice,
  SupplierInvoiceStatus,
} from "../../types";
import {
  calculateSupplierInvoiceTotals,
  findClosedPeriodLock,
} from "../../lib/accountingFase2";
import { getDefaultVatRate } from "../../lib/taxRegime";
import { matchesFiscalPeriod } from "../../lib/accountingFase1";

interface SupplierInvoicesPanelProps {
  supplierInvoices: SupplierInvoice[];
  suppliers: Supplier[];
  financialAccounts: FinancialAccount[];
  accountingPeriods: AccountingPeriodLock[];
  accountingPeriod: string;
  companyInfo: CompanyInfo;
  onCreateSupplierInvoice?: (payload: {
    supplierId?: string;
    supplierName: string;
    supplierNif?: string;
    invoiceNumber: string;
    issueDate: string;
    dueDate: string;
    category: string;
    costCenter?: string;
    description?: string;
    expenseNature?: SupplierExpenseNature;
    baseAmount: number;
    vatRate?: number;
    isVatDeductible?: boolean;
    hasRetention?: boolean;
    retentionRate?: number;
  }) => Promise<void>;
  onPaySupplierInvoice?: (
    invoice: SupplierInvoice,
    payment: {
      amount: number;
      date: string;
      paymentMethod: string;
      accountId?: string;
      notes?: string;
    },
  ) => Promise<void>;
  onAnnulSupplierInvoice?: (invoice: SupplierInvoice, reason: string) => Promise<void>;
}

const fmtKz = (v: number): string =>
  `${Math.round((Number(v) || 0) * 100) / 100 === Math.round(Number(v) || 0)
    ? (Number(v) || 0).toLocaleString("pt-AO")
    : (Number(v) || 0).toLocaleString("pt-AO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Kz`;

const STATUS_META: Record<
  SupplierInvoiceStatus,
  { label: string; badgeClass: string }
> = {
  pendente: {
    label: "Pendente",
    badgeClass:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/60",
  },
  pago_parcial: {
    label: "Pago Parcial",
    badgeClass:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800/60",
  },
  pago: {
    label: "Pago",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800/60",
  },
  anulado: {
    label: "Anulado",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800/60",
  },
};

export const SupplierInvoicesPanel: React.FC<SupplierInvoicesPanelProps> = ({
  supplierInvoices,
  suppliers,
  financialAccounts,
  accountingPeriods,
  accountingPeriod,
  companyInfo,
  onCreateSupplierInvoice,
  onPaySupplierInvoice,
  onAnnulSupplierInvoice,
}) => {
  const todayStr = new Date().toISOString().split("T")[0];
  const defaultVatRate = getDefaultVatRate(companyInfo);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"todos" | SupplierInvoiceStatus>("todos");
  const [natureFilter, setNatureFilter] = useState<"todos" | SupplierExpenseNature>("todos");

  // Create modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [supplierNif, setSupplierNif] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [issueDate, setIssueDate] = useState(todayStr);
  const [dueDate, setDueDate] = useState(todayStr);
  const [expenseNature, setExpenseNature] = useState<SupplierExpenseNature>("servico");
  const [category, setCategory] = useState("Fornecimentos e Serviços");
  const [costCenter, setCostCenter] = useState("Operacional");
  const [description, setDescription] = useState("");
  const [baseAmountInput, setBaseAmountInput] = useState("");
  const [vatRateInput, setVatRateInput] = useState<string>(String(defaultVatRate));
  const [isVatDeductible, setIsVatDeductible] = useState<boolean>(defaultVatRate > 0);
  const [hasRetention, setHasRetention] = useState<boolean>(false);
  const [retentionRateInput, setRetentionRateInput] = useState<string>("6.5");
  const [savingCreate, setSavingCreate] = useState(false);
  const [createError, setCreateError] = useState("");

  // Payment modal state
  const [payingInvoice, setPayingInvoice] = useState<SupplierInvoice | null>(null);
  const [payAmountInput, setPayAmountInput] = useState("");
  const [payDate, setPayDate] = useState(todayStr);
  const [payMethod, setPayMethod] = useState("Transferência bancária");
  const [payAccountId, setPayAccountId] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);
  const [payError, setPayError] = useState("");

  // Annul modal state
  const [annullingInvoice, setAnnullingInvoice] = useState<SupplierInvoice | null>(null);
  const [annulReason, setAnnulReason] = useState("");
  const [savingAnnul, setSavingAnnul] = useState(false);

  const periodFiltered = useMemo(() => {
    return (supplierInvoices || []).filter((si) =>
      matchesFiscalPeriod(si.issueDate, accountingPeriod),
    );
  }, [supplierInvoices, accountingPeriod]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return periodFiltered.filter((si) => {
      if (statusFilter !== "todos" && si.status !== statusFilter) return false;
      if (natureFilter !== "todos" && (si.expenseNature || "servico") !== natureFilter) return false;
      if (!q) return true;
      return (
        (si.supplierName || "").toLowerCase().includes(q) ||
        (si.supplierNif || "").toLowerCase().includes(q) ||
        (si.invoiceNumber || "").toLowerCase().includes(q) ||
        (si.category || "").toLowerCase().includes(q)
      );
    });
  }, [periodFiltered, search, statusFilter, natureFilter]);

  const summary = useMemo(() => {
    const active = periodFiltered.filter((si) => si.status !== "anulado");
    const totalBilled = active.reduce((s, si) => s + (Number(si.totalAmount) || 0), 0);
    const totalOpen = active.reduce((s, si) => s + (Number(si.remainingBalance) || 0), 0);
    const totalVatDed = active.reduce(
      (s, si) => s + (si.isVatDeductible !== false ? Number(si.vatDeductibleAmount) || 0 : 0),
      0,
    );
    const totalRetention = active.reduce(
      (s, si) => s + (si.hasRetention ? Number(si.retentionAmount) || 0 : 0),
      0,
    );
    const openCount = active.filter((si) => (Number(si.remainingBalance) || 0) > 0.01).length;
    return { totalBilled, totalOpen, totalVatDed, totalRetention, openCount };
  }, [periodFiltered]);

  const liveCreatePreview = useMemo(() => {
    return calculateSupplierInvoiceTotals({
      baseAmount: Number(baseAmountInput) || 0,
      vatRate: Number(vatRateInput) || 0,
      isVatDeductible,
      hasRetention,
      retentionRate: Number(retentionRateInput) || 6.5,
      paidAmount: 0,
      companyInfo,
    });
  }, [baseAmountInput, vatRateInput, isVatDeductible, hasRetention, retentionRateInput, companyInfo]);

  const createPeriodLock = useMemo(
    () => findClosedPeriodLock(issueDate, accountingPeriods),
    [issueDate, accountingPeriods],
  );
  const payPeriodLock = useMemo(
    () => findClosedPeriodLock(payDate, accountingPeriods),
    [payDate, accountingPeriods],
  );

  const openCreateModal = () => {
    setSelectedSupplierId("");
    setSupplierName("");
    setSupplierNif("");
    setInvoiceNumber("");
    setIssueDate(todayStr);
    setDueDate(todayStr);
    setExpenseNature("servico");
    setCategory("Fornecimentos e Serviços");
    setCostCenter("Operacional");
    setDescription("");
    setBaseAmountInput("");
    setVatRateInput(String(defaultVatRate));
    setIsVatDeductible(defaultVatRate > 0);
    setHasRetention(false);
    setRetentionRateInput("6.5");
    setCreateError("");
    setShowCreateModal(true);
  };

  const handleSelectSupplier = (supId: string) => {
    setSelectedSupplierId(supId);
    const found = suppliers.find((s) => s.id === supId);
    if (found) {
      setSupplierName(found.name);
      setSupplierNif(found.nif || "");
    }
  };

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateSupplierInvoice) return;
    if (createPeriodLock) {
      setCreateError(`Período ${createPeriodLock.period} está fechado e bloqueado.`);
      return;
    }
    if (!supplierName.trim() || !invoiceNumber.trim()) {
      setCreateError("Preencha o fornecedor e o número da fatura.");
      return;
    }
    const baseVal = Number(baseAmountInput);
    if (!Number.isFinite(baseVal) || baseVal <= 0) {
      setCreateError("Informe um valor base positivo.");
      return;
    }
    setCreateError("");
    setSavingCreate(true);
    try {
      await onCreateSupplierInvoice({
        supplierId: selectedSupplierId || undefined,
        supplierName: supplierName.trim(),
        supplierNif: supplierNif.trim() || undefined,
        invoiceNumber: invoiceNumber.trim(),
        issueDate,
        dueDate: dueDate || issueDate,
        category: category.trim() || "Fornecimentos e Serviços",
        costCenter: costCenter.trim() || undefined,
        description: description.trim() || undefined,
        expenseNature,
        baseAmount: baseVal,
        vatRate: Number(vatRateInput) || 0,
        isVatDeductible,
        hasRetention,
        retentionRate: hasRetention ? Number(retentionRateInput) || 6.5 : 0,
      });
      setShowCreateModal(false);
    } catch (err: any) {
      setCreateError(err?.message || "Erro ao registar fatura.");
    } finally {
      setSavingCreate(false);
    }
  };

  const openPayModal = (si: SupplierInvoice) => {
    setPayingInvoice(si);
    setPayAmountInput(String(si.remainingBalance));
    setPayDate(todayStr);
    setPayMethod("Transferência bancária");
    const defaultAcc =
      financialAccounts.find((a) => a.type === "empresarial" || a.isDefaultBankTransferAccount)?.id ||
      financialAccounts[0]?.id ||
      "";
    setPayAccountId(defaultAcc);
    setPayNotes("");
    setPayError("");
  };

  const handleSubmitPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice || !onPaySupplierInvoice) return;
    if (payPeriodLock) {
      setPayError(`Período ${payPeriodLock.period} está fechado e bloqueado.`);
      return;
    }
    const amt = Number(payAmountInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayError("Informe um valor de pagamento positivo.");
      return;
    }
    if (amt > payingInvoice.remainingBalance + 0.05) {
      setPayError("O pagamento não pode ultrapassar o saldo em aberto.");
      return;
    }
    setPayError("");
    setSavingPayment(true);
    try {
      await onPaySupplierInvoice(payingInvoice, {
        amount: amt,
        date: payDate,
        paymentMethod: payMethod,
        accountId: payAccountId || undefined,
        notes: payNotes.trim() || undefined,
      });
      setPayingInvoice(null);
    } catch (err: any) {
      setPayError(err?.message || "Erro ao registar pagamento.");
    } finally {
      setSavingPayment(false);
    }
  };

  const handleConfirmAnnul = async () => {
    if (!annullingInvoice || !onAnnulSupplierInvoice) return;
    setSavingAnnul(true);
    try {
      await onAnnulSupplierInvoice(annullingInvoice, annulReason);
      setAnnullingInvoice(null);
      setAnnulReason("");
    } finally {
      setSavingAnnul(false);
    }
  };

  const handleExportExcel = () => {
    const rows = filteredList.map((si) => ({
      "Nº Fatura": si.invoiceNumber,
      Fornecedor: si.supplierName,
      NIF: si.supplierNif || "",
      "Data Emissão": si.issueDate,
      "Data Vencimento": si.dueDate,
      Natureza: si.expenseNature || "servico",
      Categoria: si.category,
      "Base (Kz)": si.baseAmount,
      "IVA (%)": si.vatRate,
      "IVA Dedutível (Kz)": si.isVatDeductible !== false ? si.vatDeductibleAmount : 0,
      "Retenção 6,5% (Kz)": si.retentionAmount,
      "Total Documento (Kz)": si.totalAmount,
      "Líquido a Pagar (Kz)": si.netPayableToSupplier,
      "Valor Pago (Kz)": si.paidAmount,
      "Em Aberto (Kz)": si.remainingBalance,
      Estado: STATUS_META[si.status]?.label || si.status,
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Faturas Fornecedores");
    XLSX.writeFile(wb, `Faturas_Fornecedores_${accountingPeriod}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500" />
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              Total Faturado Fornecedores
            </span>
            <Receipt size={16} className="text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">
            {fmtKz(summary.totalBilled)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Registos ativos no período ({accountingPeriod === "todos" ? "Histórico" : accountingPeriod})
          </p>
        </div>

        <div className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-amber-500" />
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              Em Aberto (Conta 32)
            </span>
            <Wallet size={16} className="text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400">
            {fmtKz(summary.totalOpen)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {summary.openCount} fatura(s) por liquidar
          </p>
        </div>

        <div className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500" />
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              IVA Dedutível (Conta 35.2)
            </span>
            <CheckCircle2 size={16} className="text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {fmtKz(summary.totalVatDed)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Integrado automaticamente no apuramento IVA
          </p>
        </div>

        <div className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-purple-500" />
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              Retenções 6,5% (Conta 35.4)
            </span>
            <FileText size={16} className="text-purple-500" />
          </div>
          <p className="text-2xl font-black text-purple-600 dark:text-purple-400">
            {fmtKz(summary.totalRetention)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Retenção na fonte a entregar ao Estado
          </p>
        </div>
      </div>

      {/* Controls & Filters */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
              Faturas de Fornecedores (Contas a Pagar — Conta 32)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Registo de faturas recebidas, IVA suportado dedutível, retenções e liquidação parcial/total.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
            >
              <Download size={13} /> Exportar Excel
            </button>
            {onCreateSupplierInvoice && (
              <button
                onClick={openCreateModal}
                className="flex items-center gap-1.5 px-4 py-2 bg-brand-primary hover:bg-brand-accent text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-md shadow-brand-primary/20"
              >
                <Plus size={14} /> Registar Fatura Fornecedor
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar fornecedor, NIF, nº fatura ou categoria..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 outline-none focus:border-brand-primary"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="todos">Todos os Estados</option>
            <option value="pendente">Pendentes</option>
            <option value="pago_parcial">Pago Parcial</option>
            <option value="pago">Pagos</option>
            <option value="anulado">Anulados</option>
          </select>
          <select
            value={natureFilter}
            onChange={(e) => setNatureFilter(e.target.value as any)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="todos">Todas as Naturezas</option>
            <option value="servico">Serviços / Fornecimentos (62)</option>
            <option value="mercadoria">Mercadorias (21)</option>
            <option value="consumivel">Matérias-primas e consumíveis (22)</option>
            <option value="imobilizado">Imobilizado (11)</option>
          </select>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700 text-[10px] font-black uppercase tracking-wider text-slate-400">
                <th className="py-3 px-3">Fatura / Natureza</th>
                <th className="py-3 px-3">Fornecedor</th>
                <th className="py-3 px-3">Emissão / Venc.</th>
                <th className="py-3 px-3 text-right">Base + IVA</th>
                <th className="py-3 px-3 text-right">Ret. 6,5%</th>
                <th className="py-3 px-3 text-right">A Pagar / Aberto</th>
                <th className="py-3 px-3 text-center">Estado</th>
                <th className="py-3 px-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-xs">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400 font-medium">
                    Nenhuma fatura de fornecedor registada para os filtros atuais.
                  </td>
                </tr>
              ) : (
                filteredList.map((si) => {
                  const meta = STATUS_META[si.status] || STATUS_META.pendente;
                  const isOverdue =
                    si.status !== "pago" &&
                    si.status !== "anulado" &&
                    si.dueDate &&
                    si.dueDate < todayStr;
                  return (
                    <tr
                      key={si.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="py-3 px-3">
                        <p className="font-black text-slate-900 dark:text-white">{si.invoiceNumber}</p>
                        <p className="text-[10px] text-slate-500">
                          {si.expenseNature === "imobilizado"
                            ? "Imobilizado (11)"
                            : si.expenseNature === "mercadoria"
                              ? "Mercadorias (21)"
                              : si.expenseNature === "consumivel"
                                ? "Consumíveis (22)"
                                : "Serviços (62)"}{" "}
                          · {si.category}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-bold text-slate-800 dark:text-slate-100">{si.supplierName}</p>
                        <p className="text-[10px] text-slate-400">
                          {si.supplierNif ? `NIF: ${si.supplierNif}` : "Sem NIF"}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-slate-700 dark:text-slate-300">{si.issueDate}</p>
                        <p
                          className={`text-[10px] font-bold ${
                            isOverdue ? "text-rose-500" : "text-slate-400"
                          }`}
                        >
                          Venc: {si.dueDate} {isOverdue ? "(Vencida)" : ""}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <p className="font-bold text-slate-800 dark:text-slate-200">{fmtKz(si.baseAmount)}</p>
                        <p className="text-[10px] text-emerald-600 dark:text-emerald-400">
                          IVA ({si.vatRate}%): {fmtKz(si.vatDeductibleAmount)}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right">
                        {si.hasRetention && si.retentionAmount > 0 ? (
                          <span className="font-bold text-purple-600 dark:text-purple-400">
                            {fmtKz(si.retentionAmount)}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <p className="font-black text-slate-900 dark:text-white">
                          {fmtKz(si.remainingBalance)}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          Líq: {fmtKz(si.netPayableToSupplier)} | Pago: {fmtKz(si.paidAmount)}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {(si.status === "pendente" || si.status === "pago_parcial") &&
                            onPaySupplierInvoice && (
                              <button
                                onClick={() => openPayModal(si)}
                                className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 rounded-lg text-[10px] font-black uppercase flex items-center gap-1 transition-colors"
                              >
                                <CreditCard size={12} /> Pagar
                              </button>
                            )}
                          {si.status !== "anulado" &&
                            (Number(si.paidAmount) || 0) === 0 &&
                            onAnnulSupplierInvoice && (
                              <button
                                onClick={() => {
                                  setAnnullingInvoice(si);
                                  setAnnulReason("");
                                }}
                                className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 rounded-lg text-[10px] font-black uppercase flex items-center gap-1 transition-colors"
                                title="Anular fatura"
                              >
                                <Ban size={12} /> Anular
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Supplier Invoice Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  Registar Fatura de Fornecedor
                </h4>
                <p className="text-xs text-slate-500">
                  Lançamento em Contas a Pagar (Conta 32) com apuramento de IVA e retenção
                </p>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitCreate} className="p-6 space-y-4 overflow-y-auto">
              {createPeriodLock && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle size={16} />
                  O período {createPeriodLock.period} está fechado e bloqueado. Escolha outra data ou solicite reabertura à Gerência.
                </div>
              )}
              {createError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-900/30 border border-rose-200 text-rose-700 dark:text-rose-300 text-xs font-bold">
                  {createError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Selecionar Fornecedor Registado
                  </label>
                  <select
                    value={selectedSupplierId}
                    onChange={(e) => handleSelectSupplier(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none"
                  >
                    <option value="">-- Fornecedor Avulso / Manual --</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} {s.nif ? `(${s.nif})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Nº Fatura do Fornecedor *
                  </label>
                  <input
                    type="text"
                    required
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="Ex: FT F2026/0142"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Nome do Fornecedor *
                  </label>
                  <input
                    type="text"
                    required
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    placeholder="Designação social do fornecedor"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    NIF do Fornecedor
                  </label>
                  <input
                    type="text"
                    value={supplierNif}
                    onChange={(e) => setSupplierNif(e.target.value)}
                    placeholder="Ex: 5417000000"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Data de Emissão *
                  </label>
                  <input
                    type="date"
                    required
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Data de Vencimento *
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Natureza PGC
                  </label>
                  <select
                    value={expenseNature}
                    onChange={(e) => setExpenseNature(e.target.value as SupplierExpenseNature)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none"
                  >
                    <option value="servico">Fornecimentos e Serviços (Conta 62)</option>
                    <option value="mercadoria">Mercadorias / Stock (Conta 21)</option>
                    <option value="consumivel">Peças e consumíveis de oficina (Conta 22)</option>
                    <option value="imobilizado">Imobilizado / Equipamentos (Conta 11)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Categoria / Centro de Custo
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Ex: Energia, Telecomunicações, Peças"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Valor Base (Ilíquido Kz) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={baseAmountInput}
                    onChange={(e) => setBaseAmountInput(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-black outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Taxa IVA Suportado (%)
                  </label>
                  <select
                    value={vatRateInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setVatRateInput(val);
                      setIsVatDeductible(Number(val) > 0 && defaultVatRate > 0);
                    }}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none"
                  >
                    <option value="0">0% (Isento / Exclusão)</option>
                    <option value="7">7% (Regime Simplificado)</option>
                    <option value="14">14% (Regime Geral)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isVatDeductible}
                    onChange={(e) => setIsVatDeductible(e.target.checked)}
                    disabled={Number(vatRateInput) <= 0}
                    className="rounded border-slate-300"
                  />
                  IVA Dedutível (Conta 35.2)
                </label>

                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasRetention}
                    onChange={(e) => setHasRetention(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Aplicar Retenção na Fonte (6,5% — Conta 35.4)
                </label>
              </div>

              {/* Preview Box */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">Base</p>
                  <p className="font-black text-slate-800 dark:text-white">{fmtKz(liveCreatePreview.baseAmount)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">IVA ({liveCreatePreview.vatRate}%)</p>
                  <p className="font-black text-emerald-600">{fmtKz(liveCreatePreview.vatDeductibleAmount)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">Retenção ({liveCreatePreview.retentionRate}%)</p>
                  <p className="font-black text-purple-600">- {fmtKz(liveCreatePreview.retentionAmount)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">Líquido a Pagar</p>
                  <p className="font-black text-brand-primary">{fmtKz(liveCreatePreview.netPayableToSupplier)}</p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingCreate || Boolean(createPeriodLock)}
                  className="px-5 py-2 rounded-xl bg-brand-primary hover:bg-brand-accent disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider"
                >
                  {savingCreate ? "A guardar..." : "Registar Fatura"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {payingInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  Liquidar Fatura Fornecedor
                </h4>
                <p className="text-xs text-slate-500">
                  {payingInvoice.invoiceNumber} — {payingInvoice.supplierName}
                </p>
              </div>
              <button
                onClick={() => setPayingInvoice(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmitPay} className="p-6 space-y-4">
              {payPeriodLock && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-900/30 border border-rose-200 text-rose-700 dark:text-rose-300 text-xs font-bold">
                  Período {payPeriodLock.period} fechado. Selecione uma data em período aberto.
                </div>
              )}
              {payError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {payError}
                </div>
              )}
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200/70 text-xs flex justify-between">
                <span className="font-bold text-amber-800 dark:text-amber-300">Saldo em Aberto:</span>
                <span className="font-black text-amber-900 dark:text-amber-200">
                  {fmtKz(payingInvoice.remainingBalance)}
                </span>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Valor a Pagar (Kz) *
                </label>
                <input
                  type="number"
                  min="0.01"
                  max={payingInvoice.remainingBalance}
                  step="0.01"
                  required
                  value={payAmountInput}
                  onChange={(e) => setPayAmountInput(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-black outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Data do Pagamento *
                  </label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Método
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none"
                  >
                    <option value="Transferência bancária">Transferência bancária</option>
                    <option value="Dinheiro em espécie">Dinheiro em espécie</option>
                    <option value="Pagamento por multicaixa Express">Multicaixa Express</option>
                  </select>
                </div>
              </div>
              {financialAccounts.length > 0 && (
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Conta de Saída
                  </label>
                  <select
                    value={payAccountId}
                    onChange={(e) => setPayAccountId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none"
                  >
                    {financialAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({fmtKz(acc.currentBalance)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Observações
                </label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Comprovativo / Referência bancária"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingInvoice(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPayment || Boolean(payPeriodLock)}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider"
                >
                  {savingPayment ? "A liquidar..." : "Confirmar Pagamento"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Annul Confirmation Modal */}
      {annullingInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 space-y-4">
            <h4 className="text-base font-black text-rose-600 uppercase tracking-tight">
              Anular Fatura de Fornecedor
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Confirma a anulação da fatura <strong>{annullingInvoice.invoiceNumber}</strong> ({annullingInvoice.supplierName})? O documento permanece no histórico contabilístico como Anulado.
            </p>
            <div>
              <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                Motivo da Anulação *
              </label>
              <input
                type="text"
                value={annulReason}
                onChange={(e) => setAnnulReason(e.target.value)}
                placeholder="Ex: Lançamento duplicado / Nota de crédito recebida"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAnnullingInvoice(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={savingAnnul || annulReason.trim().length < 3}
                onClick={handleConfirmAnnul}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-black uppercase"
              >
                {savingAnnul ? "A anular..." : "Confirmar Anulação"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
