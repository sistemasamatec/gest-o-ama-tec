import React, { useState, useEffect, useMemo } from "react";
import {
  FileCheck,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Building2,
  DollarSign,
  Filter,
  RefreshCw,
  Eye,
  ExternalLink,
  CreditCard,
  Trash2,
  FileText,
  Calendar,
  Layers,
  ChevronRight,
  Sparkles,
  ShoppingBag,
  Target,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  writeBatch,
  Timestamp,
  getDocs,
  where,
} from "firebase/firestore";
import { db } from "../../firebase";
import {
  ConnectPayout,
  ConnectPartner,
  ConnectCommission,
  AppUser,
  ConnectPayoutStatus,
} from "../../types";
import { ConnectConfirmPayoutModal } from "./ConnectConfirmPayoutModal";
import { PrivateFileLink } from "../PrivateFileLink";

interface ConnectPayoutsHistoryViewProps {
  currentUserData?: AppUser | null;
  onOpenPartnerPayout?: (partner: ConnectPartner) => void;
}

const formatKz = (val: number) => {
  return new Intl.NumberFormat("pt-AO", {
    style: "currency",
    currency: "AOA",
    maximumFractionDigits: 0,
  })
    .format(val)
    .replace("AOA", "Kz");
};

export function ConnectPayoutsHistoryView({
  currentUserData,
  onOpenPartnerPayout,
}: ConnectPayoutsHistoryViewProps) {
  const [payouts, setPayouts] = useState<ConnectPayout[]>([]);
  const [partners, setPartners] = useState<ConnectPartner[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [partnerFilter, setPartnerFilter] = useState<string>("todos");
  const [methodFilter, setMethodFilter] = useState<string>("todos");

  // Modals
  const [selectedPayoutForConfirm, setSelectedPayoutForConfirm] = useState<ConnectPayout | null>(null);
  const [selectedPayoutForDetails, setSelectedPayoutForDetails] = useState<ConnectPayout | null>(null);
  const [detailsCommissions, setDetailsCommissions] = useState<ConnectCommission[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 4000);
  };

  // 1. Carregar Payouts
  useEffect(() => {
    const q = query(collection(db, "connect_payouts"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectPayout[];
        setPayouts(list);
        setLoading(false);
      },
      (err) => {
        console.error("Erro ao carregar histórico de payouts:", err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // 2. Carregar Parceiros para filtro
  useEffect(() => {
    const q = query(collection(db, "connect_partners"), orderBy("companyName", "asc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectPartner[];
        setPartners(list);
      },
      (err) => {
        console.warn("Erro ao carregar lista de parceiros:", err);
      }
    );

    return () => unsubscribe();
  }, []);

  // Carregar Comissões do Payout selecionado para detalhes
  const handleOpenDetails = async (payout: ConnectPayout) => {
    setSelectedPayoutForDetails(payout);
    setLoadingDetails(true);
    setDetailsCommissions([]);

    if (!payout.commissionIds || payout.commissionIds.length === 0) {
      setLoadingDetails(false);
      return;
    }

    try {
      // Chunk queries by 10 to respect Firestore 'in' limit if needed
      const commIds = payout.commissionIds;
      const chunks: string[][] = [];
      for (let i = 0; i < commIds.length; i += 10) {
        chunks.push(commIds.slice(i, i + 10));
      }

      const fetchedCommissions: ConnectCommission[] = [];
      for (const chunk of chunks) {
        const q = query(
          collection(db, "connect_commissions"),
          where("__name__", "in", chunk)
        );
        const snap = await getDocs(q);
        snap.docs.forEach((d) => {
          fetchedCommissions.push({ id: d.id, ...d.data() } as ConnectCommission);
        });
      }

      setDetailsCommissions(fetchedCommissions);
    } catch (err) {
      console.error("Erro ao carregar comissões do payout:", err);
    } finally {
      setLoadingDetails(false);
    }
  };

  // Cancelar Payout Pendente (libertando comissões)
  const handleCancelPendingPayout = async (payout: ConnectPayout) => {
    if (!payout.id || payout.status !== "pendente") return;
    if (
      !confirm(
        `Deseja cancelar este lote de payout pendente no valor de ${formatKz(
          payout.amount
        )}? As comissões serão repostas para nova seleção.`
      )
    ) {
      return;
    }

    try {
      const batch = writeBatch(db);
      const now = Timestamp.now();

      // Deletar o payout
      const payoutRef = doc(db, "connect_payouts", payout.id);
      batch.delete(payoutRef);

      // Libertar comissões
      if (payout.commissionIds && payout.commissionIds.length > 0) {
        for (const commId of payout.commissionIds) {
          const commRef = doc(db, "connect_commissions", commId);
          batch.update(commRef, {
            payoutId: null,
            updatedAt: now,
          });
        }
      }

      await batch.commit();
      showToast("Lote de payout cancelado com sucesso!");
    } catch (err: any) {
      console.error("Erro ao cancelar payout:", err);
      showToast("Erro ao cancelar payout", "error");
    }
  };

  // Filtered list
  const filteredPayouts = useMemo(() => {
    return payouts.filter((p) => {
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch =
        !searchQuery ||
        (p.partnerName && p.partnerName.toLowerCase().includes(searchLower)) ||
        (p.id && p.id.toLowerCase().includes(searchLower)) ||
        (p.notes && p.notes.toLowerCase().includes(searchLower)) ||
        (p.paidBy && p.paidBy.toLowerCase().includes(searchLower));

      const matchesStatus = statusFilter === "todos" || p.status === statusFilter;
      const matchesPartner = partnerFilter === "todos" || p.partnerId === partnerFilter;
      const matchesMethod = methodFilter === "todos" || p.method === methodFilter;

      return matchesSearch && matchesStatus && matchesPartner && matchesMethod;
    });
  }, [payouts, searchQuery, statusFilter, partnerFilter, methodFilter]);

  // Statistics
  const stats = useMemo(() => {
    const totalPaid = payouts
      .filter((p) => p.status === "pago")
      .reduce((sum, p) => sum + (p.amount || 0), 0);

    const totalPending = payouts
      .filter((p) => p.status === "pendente")
      .reduce((sum, p) => sum + (p.amount || 0), 0);

    const pendingCount = payouts.filter((p) => p.status === "pendente").length;
    const paidCount = payouts.filter((p) => p.status === "pago").length;

    const totalCommissionsSettled = payouts
      .filter((p) => p.status === "pago")
      .reduce((sum, p) => sum + (p.commissionIds?.length || 0), 0);

    return { totalPaid, totalPending, pendingCount, paidCount, totalCommissionsSettled };
  }, [payouts]);

  return (
    <div className="space-y-6">
      {/* Toast Feedback */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-4 right-4 z-[99999] px-4 py-3 rounded-xl shadow-lg border flex items-center gap-3 text-xs font-semibold ${
              feedback.type === "success"
                ? "bg-emerald-500 text-white border-emerald-600 shadow-emerald-500/20"
                : "bg-red-500 text-white border-red-600 shadow-red-500/20"
            }`}
          >
            {feedback.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{feedback.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-cyan-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden border border-cyan-800/40">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-bold uppercase tracking-wider">
              <FileCheck className="w-3.5 h-3.5" />
              <span>Controlo de Liquidação & Payouts</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Histórico de Payouts aos Parceiros
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Registo de lotes de pagamento manual (Transferência, Multicaixa, Dinheiro) com upload obrigatório de comprovativo e reconciliação atómica das comissões.
            </p>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Liquidado */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Pago aos Parceiros</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {formatKz(stats.totalPaid)}
            </p>
            <span className="text-[11px] text-slate-400 font-medium">
              {stats.paidCount} lotes ({stats.totalCommissionsSettled} comissões pagas)
            </span>
          </div>
          <div className="p-3 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        {/* Total Pendente */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Lotes Pendentes de Pagamento</p>
            <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
              {formatKz(stats.totalPending)}
            </p>
            <span className="text-[11px] text-slate-400 font-medium">
              {stats.pendingCount} lotes a aguardar comprovativo
            </span>
          </div>
          <div className="p-3 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        {/* Total Payouts Gerados */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Volume Total de Payouts</p>
            <p className="text-2xl font-black text-cyan-600 dark:text-cyan-400 mt-1">
              {formatKz(stats.totalPaid + stats.totalPending)}
            </p>
            <span className="text-[11px] text-slate-400 font-medium">
              {payouts.length} lotes registados
            </span>
          </div>
          <div className="p-3 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 rounded-xl">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Pesquisar por parceiro, ID do payout, notas ou responsável..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter */}
            <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setStatusFilter("todos")}
                className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-all ${
                  statusFilter === "todos"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Todos ({payouts.length})
              </button>
              <button
                onClick={() => setStatusFilter("pendente")}
                className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-all ${
                  statusFilter === "pendente"
                    ? "bg-amber-500 text-white shadow-sm"
                    : "text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
                }`}
              >
                Pendentes ({stats.pendingCount})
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
            </div>

            {/* Partner Dropdown */}
            <select
              value={partnerFilter}
              onChange={(e) => setPartnerFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            >
              <option value="todos">Todos os Parceiros</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.companyName || p.name}
                </option>
              ))}
            </select>

            {/* Method Dropdown */}
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            >
              <option value="todos">Todos os Métodos</option>
              <option value="transferencia">Transferência Bancária</option>
              <option value="multicaixa">Multicaixa Express</option>
              <option value="dinheiro">Dinheiro</option>
              <option value="outro">Outro</option>
            </select>
          </div>
        </div>
      </div>

      {/* Payouts List Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-cyan-500" />
            <p className="text-xs font-semibold">A carregar histórico de payouts...</p>
          </div>
        ) : filteredPayouts.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <FileText className="w-12 h-12 stroke-1 mx-auto text-slate-300 dark:text-slate-700" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Nenhum lote de payout encontrado</p>
            <p className="text-xs max-w-sm mx-auto">
              {searchQuery || statusFilter !== "todos" || partnerFilter !== "todos" || methodFilter !== "todos"
                ? "Tente ajustar os filtros de pesquisa."
                : "Selecione um parceiro na aba 'Rede de Parceiros' para agrupar comissões e gerar o primeiro payout."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4">Ref / Data</th>
                  <th className="py-3.5 px-4">Parceiro</th>
                  <th className="py-3.5 px-4">Valor Total</th>
                  <th className="py-3.5 px-4 text-center">Comissões</th>
                  <th className="py-3.5 px-4">Método</th>
                  <th className="py-3.5 px-4 text-center">Estado</th>
                  <th className="py-3.5 px-4">Comprovativo / Responsável</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {filteredPayouts.map((payout) => {
                  const isPending = payout.status === "pendente";
                  const dateStr = payout.createdAt?.toDate
                    ? payout.createdAt.toDate().toLocaleDateString("pt-AO")
                    : payout.createdAt?.seconds
                    ? new Date(payout.createdAt.seconds * 1000).toLocaleDateString("pt-AO")
                    : "—";

                  return (
                    <tr
                      key={payout.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Ref / Data */}
                      <td className="py-4 px-4">
                        <div className="font-mono text-slate-900 dark:text-white font-bold">
                          #{payout.id?.slice(0, 8)}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3" />
                          <span>{dateStr}</span>
                        </div>
                      </td>

                      {/* Parceiro */}
                      <td className="py-4 px-4">
                        <p className="font-bold text-slate-900 dark:text-white text-xs">
                          {payout.partnerName}
                        </p>
                        {payout.notes && (
                          <p className="text-[11px] text-slate-400 truncate max-w-xs italic">
                            "{payout.notes}"
                          </p>
                        )}
                      </td>

                      {/* Valor Total */}
                      <td className="py-4 px-4">
                        <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                          {formatKz(payout.amount)}
                        </span>
                      </td>

                      {/* Qtd Comissões */}
                      <td className="py-4 px-4 text-center">
                        <button
                          onClick={() => handleOpenDetails(payout)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[11px] hover:bg-cyan-50 dark:hover:bg-cyan-950/40 hover:text-cyan-600 transition-colors"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>{payout.commissionIds?.length || 0} itens</span>
                        </button>
                      </td>

                      {/* Método */}
                      <td className="py-4 px-4">
                        <span className="capitalize font-semibold text-slate-700 dark:text-slate-300">
                          {payout.method}
                        </span>
                      </td>

                      {/* Estado */}
                      <td className="py-4 px-4 text-center">
                        {isPending ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold text-[11px]">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Pendente</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Pago</span>
                          </span>
                        )}
                      </td>

                      {/* Comprovativo / Responsável */}
                      <td className="py-4 px-4">
                        {payout.proofUrl ? (
                          <div className="space-y-1">
                            <PrivateFileLink
                              href={payout.proofUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-600 dark:text-cyan-400 hover:underline"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Comprovativo Anexo</span>
                            </PrivateFileLink>
                            {payout.paidBy && (
                              <p className="text-[10px] text-slate-400">
                                Por: <strong className="font-semibold text-slate-600 dark:text-slate-300">{payout.paidBy}</strong>
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Sem comprovativo</span>
                        )}
                      </td>

                      {/* Ações */}
                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isPending && (
                            <>
                              <button
                                onClick={() => setSelectedPayoutForConfirm(payout)}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition-all shadow-sm"
                              >
                                <FileCheck className="w-3.5 h-3.5" />
                                <span>Liquidar</span>
                              </button>

                              <button
                                onClick={() => handleCancelPendingPayout(payout)}
                                title="Cancelar lote e libertar comissões"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          <button
                            onClick={() => handleOpenDetails(payout)}
                            title="Ver Detalhes do Lote"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-cyan-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <ChevronRight className="w-4 h-4" />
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

      {/* MODAL: CONFIRMAR PAGAMENTO (UPLOAD PROOF) */}
      {selectedPayoutForConfirm && (
        <ConnectConfirmPayoutModal
          payout={selectedPayoutForConfirm}
          currentUserData={currentUserData}
          isOpen={!!selectedPayoutForConfirm}
          onClose={() => setSelectedPayoutForConfirm(null)}
          onSuccess={(msg) => showToast(msg, "success")}
        />
      )}

      {/* MODAL: DETALHES DO PAYOUT & COMISSÕES INCLUÍDAS */}
      <AnimatePresence>
        {selectedPayoutForDetails && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedPayoutForDetails(null)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 max-h-[90vh] flex flex-col"
            >
              {/* Header */}
              <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between border-b border-slate-800 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-cyan-500/20 text-cyan-400 rounded-xl border border-cyan-500/30">
                    <FileCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">
                      Lote de Payout #{selectedPayoutForDetails.id?.slice(0, 8)}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Parceiro: <strong>{selectedPayoutForDetails.partnerName}</strong>
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedPayoutForDetails(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 overflow-y-auto space-y-5 flex-1">
                {/* Summary Box */}
                <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Valor Total</span>
                    <p className="text-base font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {formatKz(selectedPayoutForDetails.amount)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Método</span>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300 capitalize mt-0.5">
                      {selectedPayoutForDetails.method}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Estado</span>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300 capitalize mt-0.5">
                      {selectedPayoutForDetails.status}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Comissões</span>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mt-0.5">
                      {selectedPayoutForDetails.commissionIds?.length || 0} itens
                    </p>
                  </div>
                </div>

                {/* Comprovativo Link if available */}
                {selectedPayoutForDetails.proofUrl && (
                  <div className="p-4 bg-cyan-500/5 rounded-2xl border border-cyan-500/20 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-cyan-700 dark:text-cyan-300 text-xs font-bold">
                      <FileCheck className="w-4 h-4" />
                      <span>Comprovativo Bancário / Recibo Anexo</span>
                    </div>
                    <PrivateFileLink
                      href={selectedPayoutForDetails.proofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-all shadow-xs"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Abrir Documento</span>
                    </PrivateFileLink>
                  </div>
                )}

                {/* Commissions List */}
                <div>
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                    Comissões Reconciliadas neste Lote
                  </h4>

                  {loadingDetails ? (
                    <div className="p-6 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
                      <p className="text-xs">A carregar detalhes das comissões...</p>
                    </div>
                  ) : detailsCommissions.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">
                      Identificadores: {selectedPayoutForDetails.commissionIds?.join(", ")}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {detailsCommissions.map((c) => {
                        const isLead = c.type === "lead" || !c.type;
                        return (
                          <div
                            key={c.id}
                            className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    isLead
                                      ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                                      : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                  }`}
                                >
                                  {isLead ? "Lead" : "Artigo"}
                                </span>
                                <span className="font-mono text-slate-400">Ref: {c.id.slice(0, 8)}</span>
                              </div>
                              <p className="text-slate-500 text-[11px] mt-0.5">
                                Negócio: {formatKz(c.dealValue)} (Taxa: {c.commissionRate}%)
                              </p>
                            </div>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {formatKz(c.amountDue)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="bg-slate-50 dark:bg-slate-950 px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                {selectedPayoutForDetails.status === "pendente" ? (
                  <button
                    onClick={() => {
                      const p = selectedPayoutForDetails;
                      setSelectedPayoutForDetails(null);
                      setSelectedPayoutForConfirm(p);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition-all"
                  >
                    <FileCheck className="w-4 h-4" />
                    <span>Confirmar Pagamento deste Lote</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    Liquidado em {selectedPayoutForDetails.paidAt?.toDate ? selectedPayoutForDetails.paidAt.toDate().toLocaleString("pt-AO") : "—"} por {selectedPayoutForDetails.paidBy || "Staff"}
                  </span>
                )}

                <button
                  onClick={() => setSelectedPayoutForDetails(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-all"
                >
                  Fechar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
