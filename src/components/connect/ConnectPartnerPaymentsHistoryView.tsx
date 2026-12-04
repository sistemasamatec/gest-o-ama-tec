import React, { useState, useEffect, useMemo } from "react";
import {
  CreditCard,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  Crown,
  Building2,
  Calendar,
  DollarSign,
  RefreshCw,
  FileCheck,
  Eye,
  Trash2,
  Edit2,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { collection, onSnapshot, query, orderBy, doc, deleteDoc } from "firebase/firestore";
import { db } from "../../firebase";
import {
  ConnectPartnerPayment,
  ConnectPartner,
  ConnectPartnerPaymentStatus,
  AppUser,
} from "../../types";
import {
  formatKz,
  formatPeriod,
  calculatePaymentStatus,
  getDaysOverdue,
  checkAndSyncAllPartnersPayments,
  DEFAULT_PAYMENT_TOLERANCE_DAYS,
} from "../../lib/connectPartnerPayments";
import { ConnectPartnerPaymentModal } from "./ConnectPartnerPaymentModal";

interface ConnectPartnerPaymentsHistoryViewProps {
  currentUserData?: AppUser | null;
  partners: ConnectPartner[];
  onOpenCreatePaymentForPartner?: (partner: ConnectPartner) => void;
}

export function ConnectPartnerPaymentsHistoryView({
  currentUserData,
  partners,
  onOpenCreatePaymentForPartner,
}: ConnectPartnerPaymentsHistoryViewProps) {
  const [payments, setPayments] = useState<ConnectPartnerPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [planFilter, setPlanFilter] = useState<string>("todos");
  const [periodFilter, setPeriodFilter] = useState<string>("todos");
  const [syncing, setSyncing] = useState(false);

  // Modais e Feedback
  const [selectedPartnerForPayment, setSelectedPartnerForPayment] = useState<ConnectPartner | null>(null);
  const [editingPayment, setEditingPayment] = useState<ConnectPartnerPayment | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Carregar Pagamentos
  useEffect(() => {
    const q = query(
      collection(db, "connect_partner_payments"),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectPartnerPayment[];
        setPayments(list);
        setLoading(false);
      },
      (err) => {
        console.error("Erro ao carregar pagamentos de parceiros:", err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Sincronizar atrasos e vencimentos
  const handleCheckOverdue = async () => {
    setSyncing(true);
    try {
      const res = await checkAndSyncAllPartnersPayments(db, DEFAULT_PAYMENT_TOLERANCE_DAYS);
      showToast(
        `Verificação concluída! ${res.overdueCount} parceiro(s) em atraso identificado(s), ${res.updatedCount} atualizado(s).`
      );
    } catch (err: any) {
      console.error("Erro ao verificar vencimentos:", err);
      showToast("Erro ao verificar vencimentos de pagamentos.", "error");
    } finally {
      setSyncing(false);
    }
  };

  // Mapa de parceiros por ID
  const partnersMap = useMemo(() => {
    const map: Record<string, ConnectPartner> = {};
    partners.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [partners]);

  // Lista de períodos únicos disponíveis
  const availablePeriods = useMemo(() => {
    const set = new Set<string>();
    payments.forEach((p) => {
      if (p.periodo) set.add(p.periodo);
    });
    return Array.from(set).sort().reverse();
  }, [payments]);

  // Filtros
  const filteredPayments = useMemo(() => {
    return payments.filter((payment) => {
      // Estado calculado com base na tolerância
      const currentCalculatedStatus = calculatePaymentStatus(payment, DEFAULT_PAYMENT_TOLERANCE_DAYS);

      if (statusFilter !== "todos") {
        if (statusFilter === "pago" && payment.status !== "pago") return false;
        if (statusFilter === "pendente" && (payment.status !== "pendente" || currentCalculatedStatus === "atrasado")) return false;
        if (statusFilter === "atrasado" && currentCalculatedStatus !== "atrasado" && payment.status !== "atrasado") return false;
      }

      if (planFilter !== "todos" && payment.plano !== planFilter) {
        return false;
      }

      if (periodFilter !== "todos" && payment.periodo !== periodFilter) {
        return false;
      }

      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const partner = partnersMap[payment.partnerId];
        const matchName = payment.partnerName?.toLowerCase().includes(q);
        const matchPartnerCompany = partner?.companyName?.toLowerCase().includes(q);
        const matchPeriod = payment.periodo?.toLowerCase().includes(q);
        const matchMethod = payment.method?.toLowerCase().includes(q);
        const matchNotes = payment.notes?.toLowerCase().includes(q);

        if (!matchName && !matchPartnerCompany && !matchPeriod && !matchMethod && !matchNotes) {
          return false;
        }
      }

      return true;
    });
  }, [payments, statusFilter, planFilter, periodFilter, searchQuery, partnersMap]);

  // Métricas
  const stats = useMemo(() => {
    let totalCollected = 0;
    let totalPending = 0;
    let overdueCount = 0;
    let paidCount = 0;

    payments.forEach((p) => {
      const calcStatus = calculatePaymentStatus(p, DEFAULT_PAYMENT_TOLERANCE_DAYS);
      if (p.status === "pago") {
        totalCollected += p.valor || 0;
        paidCount++;
      } else if (calcStatus === "atrasado" || p.status === "atrasado") {
        totalPending += p.valor || 0;
        overdueCount++;
      } else {
        totalPending += p.valor || 0;
      }
    });

    return {
      totalCollected,
      totalPending,
      overdueCount,
      paidCount,
      total: payments.length,
    };
  }, [payments]);

  const handleOpenEditPayment = (payment: ConnectPartnerPayment) => {
    const partner = partnersMap[payment.partnerId] || {
      id: payment.partnerId,
      name: payment.partnerName,
      companyName: payment.partnerName,
      nif: "N/D",
      phone: "N/D",
      email: "N/D",
      status: "active",
      categories: ["solar"],
      location: "Luanda",
      createdAt: null as any,
    };
    setSelectedPartnerForPayment(partner);
    setEditingPayment(payment);
    setIsPaymentModalOpen(true);
  };

  const handleOpenNewPaymentModal = () => {
    if (partners.length === 0) {
      showToast("Registe pelo menos um parceiro antes de emitir cobranças.", "error");
      return;
    }
    setSelectedPartnerForPayment(partners[0]);
    setEditingPayment(null);
    setIsPaymentModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-4 right-4 z-[99999] px-4 py-3 rounded-xl shadow-lg border flex items-center gap-3 text-xs font-semibold ${
              toastMessage.type === "success"
                ? "bg-emerald-500 text-white border-emerald-600 shadow-emerald-500/20"
                : "bg-red-500 text-white border-red-600 shadow-red-500/20"
            }`}
          >
            {toastMessage.type === "success" ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
            <span>{toastMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Cobrado (Pago)</p>
            <p className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {formatKz(stats.totalCollected)}
            </p>
            <p className="text-[10px] text-slate-400 font-semibold">{stats.paidCount} mensalidades liquidadas</p>
          </div>
          <div className="p-3 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Pendente / A Cobrar</p>
            <p className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
              {formatKz(stats.totalPending)}
            </p>
            <p className="text-[10px] text-slate-400 font-semibold">Previsão em cobrança</p>
          </div>
          <div className="p-3 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Mensalidades em Atraso</p>
            <p className="text-2xl font-black text-red-600 dark:text-red-400 mt-1">{stats.overdueCount}</p>
            <p className="text-[10px] text-red-500 font-semibold">Tolerância: {DEFAULT_PAYMENT_TOLERANCE_DAYS} dias</p>
          </div>
          <div className="p-3 bg-red-500/10 text-red-600 dark:text-red-400 rounded-xl">
            <ShieldAlert className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Ações de Cobrança</p>
            <div className="flex items-center gap-2 mt-2">
              <button
                onClick={handleCheckOverdue}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-all border border-slate-300 dark:border-slate-700"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin text-cyan-500" : ""}`} />
                <span>{syncing ? "A verificar..." : "Auditar Prazos"}</span>
              </button>
            </div>
          </div>
          <div className="p-3 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 rounded-xl">
            <CreditCard className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Controls: Search & Filters */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          {/* Search Bar */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por parceiro, período, método ou notas..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
              <button
                onClick={() => setStatusFilter("todos")}
                className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-all ${
                  statusFilter === "todos"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Todos ({payments.length})
              </button>
              <button
                onClick={() => setStatusFilter("pago")}
                className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-all ${
                  statusFilter === "pago"
                    ? "bg-emerald-500 text-white shadow-sm"
                    : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                }`}
              >
                Pagos ({stats.paidCount})
              </button>
              <button
                onClick={() => setStatusFilter("pendente")}
                className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-all ${
                  statusFilter === "pendente"
                    ? "bg-amber-500 text-white shadow-sm"
                    : "text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
                }`}
              >
                Pendentes
              </button>
              <button
                onClick={() => setStatusFilter("atrasado")}
                className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-all ${
                  statusFilter === "atrasado"
                    ? "bg-red-500 text-white shadow-sm"
                    : "text-red-600 dark:text-red-400 hover:bg-red-500/10"
                }`}
              >
                Atrasados ({stats.overdueCount})
              </button>
            </div>

            {/* Plan Filter */}
            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            >
              <option value="todos">Todos os Planos</option>
              <option value="pro">Plano PRO</option>
              <option value="basico">Plano Básico</option>
            </select>

            {/* Period Filter */}
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            >
              <option value="todos">Todos os Períodos</option>
              {availablePeriods.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <button
              onClick={handleOpenNewPaymentModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-cyan-500/20 active:scale-95"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Lançar Mensalidade</span>
            </button>
          </div>
        </div>
      </div>

      {/* Table of Payments */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-cyan-500" />
            <p className="text-xs font-semibold">A carregar histórico de pagamentos...</p>
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <CreditCard className="w-12 h-12 stroke-1 mx-auto text-slate-300 dark:text-slate-700" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Nenhum pagamento encontrado</p>
            <p className="text-xs max-w-sm mx-auto">
              {searchQuery || statusFilter !== "todos" || planFilter !== "todos" || periodFilter !== "todos"
                ? "Ajuste os filtros aplicados para visualizar outros registos de mensalidades."
                : "Registe a primeira mensalidade/adesão para iniciar o controlo financeiro de parceiros."}
            </p>
            <button
              onClick={handleOpenNewPaymentModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-all shadow-md shadow-cyan-600/20 mt-2"
            >
              <Plus className="w-4 h-4" />
              <span>Lançar Mensalidade</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4">Parceiro & Plano</th>
                  <th className="py-3.5 px-4">Período / Referência</th>
                  <th className="py-3.5 px-4">Valor</th>
                  <th className="py-3.5 px-4">Vencimento & Atraso</th>
                  <th className="py-3.5 px-4">Método & Comprovativo</th>
                  <th className="py-3.5 px-4 text-center">Estado</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {filteredPayments.map((payment) => {
                  const partner = partnersMap[payment.partnerId];
                  const calculatedStatus = calculatePaymentStatus(payment, DEFAULT_PAYMENT_TOLERANCE_DAYS);
                  const isOverdue = calculatedStatus === "atrasado" || payment.status === "atrasado";
                  const isPaid = payment.status === "pago";
                  const daysOverdue = getDaysOverdue(payment.dueDate, DEFAULT_PAYMENT_TOLERANCE_DAYS);

                  const dueDateFormatted = payment.dueDate
                    ? (payment.dueDate.toDate ? payment.dueDate.toDate() : new Date(payment.dueDate)).toLocaleDateString("pt-PT")
                    : "N/D";

                  const isPro = payment.plano === "pro";

                  return (
                    <tr
                      key={payment.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Parceiro & Plano */}
                      <td className="py-4 px-4">
                        <div className="flex items-start gap-2.5">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 border ${
                            isPro
                              ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                              : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20"
                          }`}>
                            {isPro ? <Crown className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white text-xs leading-tight">
                              {payment.partnerName || partner?.companyName || "Parceiro"}
                            </p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className={`px-2 py-0.2 rounded-md text-[10px] font-bold ${
                                isPro
                                  ? "bg-gradient-to-r from-amber-500/10 to-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                              }`}>
                                {isPro ? "Plano PRO" : "Plano Básico"}
                              </span>
                              {partner?.nif && (
                                <span className="text-[10px] text-slate-400 font-mono">• {partner.nif}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Período / Referência */}
                      <td className="py-4 px-4">
                        <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                          {payment.periodo}
                        </span>
                        {payment.notes && (
                          <p className="text-[10px] text-slate-400 mt-1 max-w-xs truncate" title={payment.notes}>
                            {payment.notes}
                          </p>
                        )}
                      </td>

                      {/* Valor */}
                      <td className="py-4 px-4">
                        <p className="text-xs font-black text-slate-900 dark:text-white">
                          {formatKz(payment.valor)}
                        </p>
                      </td>

                      {/* Vencimento & Atraso */}
                      <td className="py-4 px-4 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 text-xs">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{dueDateFormatted}</span>
                        </div>
                        {isOverdue && !isPaid && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-red-600 dark:text-red-400 bg-red-500/10 px-2 py-0.5 rounded-md border border-red-500/20">
                            <ShieldAlert className="w-3 h-3" />
                            {daysOverdue > 0 ? `${daysOverdue} dias atrasado` : "Atrasado (fora da tolerância)"}
                          </span>
                        )}
                      </td>

                      {/* Método & Comprovativo */}
                      <td className="py-4 px-4 space-y-1">
                        <span className="text-xs font-semibold capitalize text-slate-700 dark:text-slate-300 block">
                          {payment.method}
                        </span>
                        {payment.proofUrl ? (
                          <a
                            href={payment.proofUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-600 hover:text-cyan-500 dark:text-cyan-400 hover:underline"
                          >
                            <FileCheck className="w-3.5 h-3.5" />
                            <span>Ver Comprovativo</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">Sem comprovativo</span>
                        )}
                      </td>

                      {/* Estado */}
                      <td className="py-4 px-4 text-center">
                        {isPaid && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Pago</span>
                          </span>
                        )}
                        {!isPaid && !isOverdue && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold text-[11px]">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Pendente</span>
                          </span>
                        )}
                        {!isPaid && isOverdue && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 font-bold text-[11px]">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>Atrasado</span>
                          </span>
                        )}
                      </td>

                      {/* Ações */}
                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isPaid && (
                            <button
                              onClick={() => handleOpenEditPayment(payment)}
                              className="px-2.5 py-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500 text-cyan-600 dark:text-cyan-400 hover:text-white font-bold text-[11px] transition-all flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Liquidar</span>
                            </button>
                          )}
                          <button
                            onClick={() => handleOpenEditPayment(payment)}
                            title="Editar / Ver Detalhes"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-cyan-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Pagamento */}
      {isPaymentModalOpen && selectedPartnerForPayment && (
        <ConnectPartnerPaymentModal
          partner={selectedPartnerForPayment}
          existingPayment={editingPayment}
          currentUserData={currentUserData}
          isOpen={isPaymentModalOpen}
          onClose={() => {
            setIsPaymentModalOpen(false);
            setEditingPayment(null);
            setSelectedPartnerForPayment(null);
          }}
          onSuccess={(msg) => {
            showToast(msg);
            setIsPaymentModalOpen(false);
            setEditingPayment(null);
            setSelectedPartnerForPayment(null);
          }}
        />
      )}
    </div>
  );
}
