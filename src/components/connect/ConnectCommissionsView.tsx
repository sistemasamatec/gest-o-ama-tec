import React, { useState, useEffect, useMemo } from "react";
import {
  FileCheck,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Building2,
  DollarSign,
  ShieldAlert,
  RefreshCw,
  XCircle,
  Edit2,
  Calendar,
  FileText,
  Info,
  ShoppingBag,
  Target,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { collection, onSnapshot, query, orderBy, doc } from "firebase/firestore";
import { db } from "../../firebase";
import { syncUpdateDoc as updateDoc } from "../../lib/syncOperations";
import { cleanForFirestore } from "../../firebaseUtils";
import { Timestamp } from "firebase/firestore";
import {
  ConnectCommission,
  ConnectCommissionStatus,
  AppUser,
} from "../../types";

interface ConnectCommissionsViewProps {
  currentUserData?: AppUser | null;
}

const STATUS_CONFIG: Record<ConnectCommissionStatus, { label: string; color: string; icon: React.ReactNode }> = {
  pendente: {
    label: "Pendente",
    color: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  pago: {
    label: "Paga / Recebida",
    color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  cancelado: {
    label: "Cancelada",
    color: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
};

export function ConnectCommissionsView({ currentUserData }: ConnectCommissionsViewProps) {
  const role = (currentUserData?.role || (currentUserData as any)?.perfil || (currentUserData as any)?.funcao || "").toLowerCase();
  // Admin & Gerente ONLY
  const isAuthorized = ["admin", "gerente"].includes(role);

  const [commissions, setCommissions] = useState<ConnectCommission[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [typeFilter, setTypeFilter] = useState<string>("todos");

  const [editingCommission, setEditingCommission] = useState<ConnectCommission | null>(null);
  const [editStatus, setEditStatus] = useState<ConnectCommissionStatus>("pendente");
  const [editDealValue, setEditDealValue] = useState("");
  const [feedback, setFeedback] = useState<{ message: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }

    const q = query(collection(db, "connect_commissions"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectCommission[];
        setCommissions(list);
        setLoading(false);
      },
      (err) => {
        console.error("Erro ao carregar comissões do Connect:", err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [isAuthorized]);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleOpenEditModal = (comm: ConnectCommission) => {
    setEditingCommission(comm);
    setEditStatus(comm.status || "pendente");
    setEditDealValue(comm.dealValue ? String(comm.dealValue) : "");
  };

  const handleSaveCommission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCommission) return;

    const newDealValue = Number(editDealValue) || 0;
    const newAmountDue = Math.round((newDealValue * (editingCommission.commissionRate || 0)) / 100);

    try {
      const commRef = doc(db, "connect_commissions", editingCommission.id);
      const updateData: any = {
        status: editStatus,
        dealValue: newDealValue,
        amountDue: newAmountDue,
      };

      if (editStatus === "pago" && editingCommission.status !== "pago") {
        updateData.paidAt = Timestamp.now();
      }

      await updateDoc(commRef, cleanForFirestore(updateData));
      showToast(`Comissão do parceiro ${editingCommission.partnerName} atualizada!`);
      setEditingCommission(null);
    } catch (err: any) {
      console.error("Erro ao atualizar comissão:", err);
      showToast("Erro ao atualizar comissão", "error");
    }
  };

  // Filtered Commissions
  const filteredCommissions = useMemo(() => {
    return commissions.filter((c) => {
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch =
        !searchQuery ||
        (c.partnerName && c.partnerName.toLowerCase().includes(searchLower)) ||
        (c.leadId && c.leadId.toLowerCase().includes(searchLower)) ||
        (c.listingId && c.listingId.toLowerCase().includes(searchLower));

      const matchesStatus = statusFilter === "todos" || c.status === statusFilter;
      const commType = c.type || "lead";
      const matchesType = typeFilter === "todos" || commType === typeFilter;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [commissions, searchQuery, statusFilter, typeFilter]);

  // Statistics
  const stats = useMemo(() => {
    const totalCount = commissions.length;
    const totalAmountDue = commissions
      .filter((c) => c.status !== "cancelado")
      .reduce((acc, c) => acc + (c.amountDue || 0), 0);
    const totalPaid = commissions
      .filter((c) => c.status === "pago")
      .reduce((acc, c) => acc + (c.amountDue || 0), 0);
    const totalPending = commissions
      .filter((c) => c.status === "pendente")
      .reduce((acc, c) => acc + (c.amountDue || 0), 0);

    return { totalCount, totalAmountDue, totalPaid, totalPending };
  }, [commissions]);

  if (!isAuthorized) {
    return (
      <div className="p-8 max-w-4xl mx-auto text-center">
        <div className="w-16 h-16 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-amber-500/20">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Acesso Restrito — Gestão de Comissões</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          O acesso ao painel financeiro de comissões do Ama Tec 365 está restrito exclusivamente a utilizadores com perfil de <strong>Administrador</strong> ou <strong>Gerente</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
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
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden border border-indigo-800/40">
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 text-xs font-bold uppercase tracking-wider">
            <FileCheck className="w-3.5 h-3.5" />
            <span>Ama Tec 365 — Acompanhamento Financeiro</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Gestão Interna de Comissões</h1>
          <p className="text-sm text-indigo-100/80 max-w-2xl leading-relaxed">
            Acompanhe as comissões resultantes dos leads encaminhados aos parceiros credenciados. Registo exclusivo para controlo de pagamentos e reconciliação.
          </p>
        </div>
      </div>

      {/* Notice Banner */}
      <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex items-start gap-3 text-xs text-blue-700 dark:text-blue-300">
        <Info className="w-5 h-5 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Aviso de Controlo Interno:</strong> O registo de comissões neste painel destina-se apenas ao acompanhamento de comissões devidas pelos parceiros. Não altera nem emite documentos bancários nem faturas automáticas sem validação no módulo AGT.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Comissões Geradas</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {stats.totalAmountDue.toLocaleString("pt-AO")} Kz
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">{stats.totalCount} registos ativos</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Comissões Pagas / Recebidas</p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {stats.totalPaid.toLocaleString("pt-AO")} Kz
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm col-span-2 sm:col-span-1">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Comissões Pendentes</p>
          <p className="text-2xl font-black text-amber-500 mt-1">
            {stats.totalPending.toLocaleString("pt-AO")} Kz
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por nome do parceiro ou ID do lead..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="todos">Todos os Tipos</option>
              <option value="lead">Leads (Encaminhamentos)</option>
              <option value="listing">Artigos (Vendas Marketplace)</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="todos">Todos os Estados</option>
              <option value="pendente">Pendente</option>
              <option value="pago">Paga / Recebida</option>
              <option value="cancelado">Cancelada</option>
            </select>
          </div>
        </div>
      </div>

      {/* Commissions Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-indigo-500" />
            <p className="text-xs font-semibold">A carregar comissões...</p>
          </div>
        ) : filteredCommissions.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <FileCheck className="w-12 h-12 stroke-1 mx-auto text-slate-300 dark:text-slate-700" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Nenhuma comissão registada</p>
            <p className="text-xs max-w-sm mx-auto">
              As comissões são geradas automaticamente quando um lead é encaminhado a um parceiro no separador de Leads.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4">Parceiro</th>
                  <th className="py-3.5 px-4 text-center">Origem</th>
                  <th className="py-3.5 px-4">Valor Negócio</th>
                  <th className="py-3.5 px-4 text-center">Taxa (%)</th>
                  <th className="py-3.5 px-4 text-right">Comissão Devida</th>
                  <th className="py-3.5 px-4 text-center">Estado</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {filteredCommissions.map((comm) => {
                  const statusInfo = STATUS_CONFIG[comm.status] || { label: comm.status, color: "bg-slate-100 text-slate-700", icon: null };
                  const isListing = comm.type === "listing";

                  return (
                    <tr key={comm.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-indigo-500" />
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white text-xs">{comm.partnerName}</p>
                            <p className="text-[10px] text-slate-400">
                              {isListing
                                ? `Artigo ID: ${comm.listingId ? comm.listingId.substring(0, 8) : "N/A"}`
                                : `Lead ID: ${comm.leadId ? comm.leadId.substring(0, 8) : "N/A"}`}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold text-[10px] border ${
                            isListing
                              ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20"
                              : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20"
                          }`}
                        >
                          {isListing ? <ShoppingBag className="w-3 h-3" /> : <Target className="w-3 h-3" />}
                          <span>{isListing ? "Artigo" : "Lead"}</span>
                        </span>
                      </td>

                      <td className="py-4 px-4 font-mono font-bold text-slate-800 dark:text-slate-200">
                        {comm.dealValue ? `${Number(comm.dealValue).toLocaleString("pt-AO")} Kz` : "0 Kz"}
                      </td>

                      <td className="py-4 px-4 text-center font-bold text-indigo-600 dark:text-indigo-400">
                        {comm.commissionRate}%
                      </td>

                      <td className="py-4 px-4 text-right font-mono font-extrabold text-sm text-slate-900 dark:text-white">
                        {Number(comm.amountDue || 0).toLocaleString("pt-AO")} Kz
                      </td>

                      <td className="py-4 px-4 text-center">
                        <div className="space-y-1">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold text-[10px] border ${statusInfo.color}`}>
                            {statusInfo.icon}
                            <span>{statusInfo.label}</span>
                          </span>
                          {comm.payoutId && (
                            <div>
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-500">
                                Payout: #{comm.payoutId.slice(0, 6)}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-4 text-right">
                        <button
                          onClick={() => handleOpenEditModal(comm)}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-700 dark:text-slate-300 font-bold text-[11px] transition-all flex items-center gap-1 ml-auto"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Gerir</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: Editar Comissão */}
      <AnimatePresence>
        {editingCommission && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div onClick={() => setEditingCommission(null)} className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" />
            <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-base">
                  <FileCheck className="w-5 h-5 text-indigo-500" />
                  <span>Gerir Registo de Comissão</span>
                </div>
                <button onClick={() => setEditingCommission(null)} className="text-slate-400 hover:text-white">
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveCommission} className="space-y-4 text-xs">
                <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <p className="font-bold text-slate-900 dark:text-white text-sm">{editingCommission.partnerName}</p>
                  <p className="text-slate-400 mt-0.5">Taxa de Comissão: <strong>{editingCommission.commissionRate}%</strong></p>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Valor Final do Negócio (Kz)
                  </label>
                  <input
                    type="number"
                    value={editDealValue}
                    onChange={(e) => setEditDealValue(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Estado do Pagamento de Comissão
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as ConnectCommissionStatus)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-bold"
                  >
                    <option value="pendente">Pendente (Aguardar confirmação do parceiro)</option>
                    <option value="pago">Paga / Recebida (Comissão recebida na totalidade)</option>
                    <option value="cancelado">Cancelada (Negócio não concretizado)</option>
                  </select>
                </div>

                <div className="p-3 bg-indigo-500/10 rounded-2xl text-indigo-700 dark:text-indigo-300 font-bold flex items-center justify-between">
                  <span>Comissão Devida Recalculada:</span>
                  <span className="text-sm font-black">
                    {Math.round(((Number(editDealValue) || 0) * (editingCommission.commissionRate || 0)) / 100).toLocaleString("pt-AO")} Kz
                  </span>
                </div>

                <div className="pt-2 flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setEditingCommission(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-md"
                  >
                    Guardar Alterações
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
