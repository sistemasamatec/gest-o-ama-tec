import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Plus,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileCheck,
  Building2,
  DollarSign,
  FileText,
  CreditCard,
  Layers,
  ChevronRight,
  ExternalLink,
  Trash2,
  Info,
  Sparkles,
  ShoppingBag,
  Target,
  RefreshCw,
  Eye,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  collection,
  query,
  where,
  onSnapshot,
  orderBy,
  doc,
  writeBatch,
  Timestamp,
} from "firebase/firestore";
import { db } from "../../firebase";
import {
  ConnectPartner,
  ConnectCommission,
  ConnectPayout,
  ConnectPayoutMethod,
  AppUser,
} from "../../types";
import { PrivateFileLink } from "../PrivateFileLink";

interface ConnectPartnerPayoutModalProps {
  partner: ConnectPartner | null;
  currentUserData?: AppUser | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onOpenConfirmModal: (payout: ConnectPayout) => void;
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

export function ConnectPartnerPayoutModal({
  partner,
  currentUserData,
  isOpen,
  onClose,
  onSuccess,
  onOpenConfirmModal,
}: ConnectPartnerPayoutModalProps) {
  const [commissions, setCommissions] = useState<ConnectCommission[]>([]);
  const [payouts, setPayouts] = useState<ConnectPayout[]>([]);
  const [loadingCommissions, setLoadingCommissions] = useState(true);
  const [loadingPayouts, setLoadingPayouts] = useState(true);

  const [activeTab, setActiveTab] = useState<"gerar" | "historico">("gerar");
  const [selectedCommissionIds, setSelectedCommissionIds] = useState<string[]>([]);
  const [payoutMethod, setPayoutMethod] = useState<ConnectPayoutMethod>("transferencia");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 1. Escutar Comissões do Parceiro
  useEffect(() => {
    if (!isOpen || !partner?.id) {
      setCommissions([]);
      setSelectedCommissionIds([]);
      return;
    }

    setLoadingCommissions(true);
    const q = query(
      collection(db, "connect_commissions"),
      where("partnerId", "==", partner.id)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectCommission[];
        // Sort descending by createdAt
        list.sort((a, b) => {
          const tA = a.createdAt?.toMillis?.() || (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
          const tB = b.createdAt?.toMillis?.() || (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
          return tB - tA;
        });
        setCommissions(list);
        setLoadingCommissions(false);
      },
      (err) => {
        console.error("Erro ao carregar comissões do parceiro:", err);
        setLoadingCommissions(false);
      }
    );

    return () => unsubscribe();
  }, [isOpen, partner?.id]);

  // 2. Escutar Payouts do Parceiro
  useEffect(() => {
    if (!isOpen || !partner?.id) {
      setPayouts([]);
      return;
    }

    setLoadingPayouts(true);
    const q = query(
      collection(db, "connect_payouts"),
      where("partnerId", "==", partner.id)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectPayout[];
        list.sort((a, b) => {
          const tA = a.createdAt?.toMillis?.() || (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
          const tB = b.createdAt?.toMillis?.() || (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
          return tB - tA;
        });
        setPayouts(list);
        setLoadingPayouts(false);
      },
      (err) => {
        console.error("Erro ao carregar histórico de payouts do parceiro:", err);
        setLoadingPayouts(false);
      }
    );

    return () => unsubscribe();
  }, [isOpen, partner?.id]);

  // Filtrar comissões pendentes e elegíveis (sem payoutId ativo)
  const pendingEligibleCommissions = useMemo(() => {
    return commissions.filter(
      (c) => c.status === "pendente" && (!c.payoutId || c.payoutId === "")
    );
  }, [commissions]);

  // Soma do valor total das comissões selecionadas
  const selectedTotalAmount = useMemo(() => {
    const selectedSet = new Set(selectedCommissionIds);
    return pendingEligibleCommissions
      .filter((c) => selectedSet.has(c.id))
      .reduce((sum, c) => sum + (c.amountDue || 0), 0);
  }, [selectedCommissionIds, pendingEligibleCommissions]);

  // Toggle selecionar todas
  const handleToggleSelectAll = () => {
    if (selectedCommissionIds.length === pendingEligibleCommissions.length) {
      setSelectedCommissionIds([]);
    } else {
      setSelectedCommissionIds(pendingEligibleCommissions.map((c) => c.id));
    }
  };

  // Toggle seleção individual
  const handleToggleSelect = (id: string) => {
    setSelectedCommissionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Gerar Payout em estado Pendente (atómico)
  const handleCreatePendingPayout = async () => {
    if (!partner?.id) return;
    if (selectedCommissionIds.length === 0) {
      setErrorMsg("Selecione pelo menos uma comissão pendente para gerar o lote de payout.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const batch = writeBatch(db);
      const now = Timestamp.now();
      const payoutDocRef = doc(collection(db, "connect_payouts"));

      const newPayoutData: ConnectPayout = {
        partnerId: partner.id,
        partnerName: partner.companyName || partner.name,
        companyId: "amatec",
        commissionIds: selectedCommissionIds,
        amount: selectedTotalAmount,
        method: payoutMethod,
        status: "pendente",
        notes: notes.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };

      // 1. Criar Payout
      batch.set(payoutDocRef, newPayoutData);

      // 2. Associar payoutId às comissões selecionadas para evitar double-payout
      for (const commId of selectedCommissionIds) {
        const commRef = doc(db, "connect_commissions", commId);
        batch.update(commRef, {
          payoutId: payoutDocRef.id,
          updatedAt: now,
        });
      }

      await batch.commit();

      onSuccess(
        `Lote de Payout de ${formatKz(selectedTotalAmount)} gerado com sucesso para ${
          partner.companyName
        }!`
      );
      setSelectedCommissionIds([]);
      setNotes("");
      setActiveTab("historico");
    } catch (err: any) {
      console.error("Erro ao gerar lote de payout:", err);
      setErrorMsg(err.message || "Erro ao criar payout pendente. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  // Cancelar Payout Pendente (liberta comissões)
  const handleCancelPendingPayout = async (payout: ConnectPayout) => {
    if (!payout.id || payout.status !== "pendente") return;
    if (!confirm(`Deseja cancelar o lote de payout pendente no valor de ${formatKz(payout.amount)}? As comissões serão repostas para nova seleção.`)) {
      return;
    }

    try {
      const batch = writeBatch(db);
      const now = Timestamp.now();

      // Deletar ou remover o documento de payout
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
      onSuccess("Lote de payout pendente cancelado e comissões libertadas!");
    } catch (err: any) {
      console.error("Erro ao cancelar payout:", err);
      setErrorMsg("Erro ao cancelar o lote pendente.");
    }
  };

  if (!isOpen || !partner) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 max-h-[90vh] flex flex-col"
        >
          {/* Header */}
          <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-cyan-500/20 text-cyan-400 rounded-xl border border-cyan-500/30">
                <DollarSign className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-base">{partner.companyName}</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-800 text-cyan-400 border border-slate-700">
                    NIF: {partner.nif}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Agrupamento e liquidação de comissões de parceiro credenciado
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Sub Navigation Tabs */}
          <div className="flex items-center gap-2 px-6 pt-4 border-b border-slate-200 dark:border-slate-800 shrink-0 bg-slate-50/50 dark:bg-slate-950/40">
            <button
              onClick={() => setActiveTab("gerar")}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl font-bold text-xs border-b-2 transition-all ${
                activeTab === "gerar"
                  ? "border-cyan-500 text-cyan-600 dark:text-cyan-400 bg-white dark:bg-slate-900 shadow-xs"
                  : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Gerar Novo Payout</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/15 text-amber-600 dark:text-amber-400">
                {pendingEligibleCommissions.length} pendentes
              </span>
            </button>

            <button
              onClick={() => setActiveTab("historico")}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl font-bold text-xs border-b-2 transition-all ${
                activeTab === "historico"
                  ? "border-cyan-500 text-cyan-600 dark:text-cyan-400 bg-white dark:bg-slate-900 shadow-xs"
                  : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <FileCheck className="w-4 h-4" />
              <span>Histórico de Payouts ({payouts.length})</span>
            </button>
          </div>

          {/* Modal Body */}
          <div className="p-6 overflow-y-auto space-y-5 flex-1">
            {errorMsg && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* TAB 1: GERAR PAYOUT */}
            {activeTab === "gerar" && (
              <div className="space-y-5">
                {loadingCommissions ? (
                  <div className="p-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-cyan-500" />
                    <p className="text-xs">A carregar comissões pendentes...</p>
                  </div>
                ) : pendingEligibleCommissions.length === 0 ? (
                  <div className="p-12 text-center text-slate-400 bg-slate-50 dark:bg-slate-950/40 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto stroke-1" />
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      Sem comissões pendentes para este parceiro
                    </p>
                    <p className="text-xs max-w-sm mx-auto">
                      Todas as comissões geradas por leads ou artigos deste parceiro já foram liquidadas ou alocadas a lotes de payout.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Header Seleção */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="select-all"
                          checked={
                            selectedCommissionIds.length === pendingEligibleCommissions.length &&
                            pendingEligibleCommissions.length > 0
                          }
                          onChange={handleToggleSelectAll}
                          className="w-4 h-4 text-cyan-600 rounded border-slate-300 focus:ring-cyan-500 cursor-pointer"
                        />
                        <label
                          htmlFor="select-all"
                          className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          Selecionar Todas ({pendingEligibleCommissions.length})
                        </label>
                      </div>

                      <span className="text-xs font-semibold text-slate-500">
                        {selectedCommissionIds.length} de {pendingEligibleCommissions.length} selecionadas
                      </span>
                    </div>

                    {/* Lista de Comissões Selecionáveis */}
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {pendingEligibleCommissions.map((comm) => {
                        const isSelected = selectedCommissionIds.includes(comm.id);
                        const isLead = comm.type === "lead" || !comm.type;

                        return (
                          <div
                            key={comm.id}
                            onClick={() => handleToggleSelect(comm.id)}
                            className={`p-3 rounded-2xl border-2 cursor-pointer transition-all flex items-center justify-between gap-3 ${
                              isSelected
                                ? "border-cyan-500 bg-cyan-500/5 ring-1 ring-cyan-500/20"
                                : "border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-white dark:bg-slate-900"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {}} // handled by div click
                                className="w-4 h-4 text-cyan-600 rounded border-slate-300 focus:ring-cyan-500 cursor-pointer"
                              />
                              <div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 ${
                                      isLead
                                        ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                                        : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                    }`}
                                  >
                                    {isLead ? <Target className="w-3 h-3" /> : <ShoppingBag className="w-3 h-3" />}
                                    {isLead ? "Lead Encaminhado" : "Venda de Artigo"}
                                  </span>
                                  <span className="text-[11px] font-mono text-slate-400">
                                    Ref: {comm.id.slice(0, 8)}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                                  Negócio: <strong>{formatKz(comm.dealValue)}</strong> (Taxa: {comm.commissionRate}%)
                                </p>
                              </div>
                            </div>

                            <div className="text-right">
                              <p className="text-xs font-black text-cyan-600 dark:text-cyan-400">
                                {formatKz(comm.amountDue)}
                              </p>
                              <span className="text-[10px] text-slate-400">Comissão</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Resumo e Configuração do Payout */}
                    <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
                      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                          Valor Total Agrupado
                        </span>
                        <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                          {formatKz(selectedTotalAmount)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Método de Pagamento Previsto
                          </label>
                          <select
                            value={payoutMethod}
                            onChange={(e) => setPayoutMethod(e.target.value as ConnectPayoutMethod)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                          >
                            <option value="transferencia">Transferência Bancária (IBAN)</option>
                            <option value="multicaixa">Multicaixa Express</option>
                            <option value="dinheiro">Dinheiro em Caixa</option>
                            <option value="outro">Outro / Cheque</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Notas / Observações (Opcional)
                          </label>
                          <input
                            type="text"
                            placeholder="Ex: Liquidação de comissões do mês"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 2: HISTÓRICO DE PAYOUTS DO PARCEIRO */}
            {activeTab === "historico" && (
              <div className="space-y-4">
                {loadingPayouts ? (
                  <div className="p-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-cyan-500" />
                    <p className="text-xs">A carregar histórico de payouts...</p>
                  </div>
                ) : payouts.length === 0 ? (
                  <div className="p-12 text-center text-slate-400 bg-slate-50 dark:bg-slate-950/40 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <FileText className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto stroke-1" />
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      Nenhum payout registado ainda
                    </p>
                    <p className="text-xs">
                      Gere o primeiro lote de comissões para iniciar o histórico financeiro deste parceiro.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {payouts.map((payout) => {
                      const isPending = payout.status === "pendente";

                      return (
                        <div
                          key={payout.id}
                          className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                  isPending
                                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                                    : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                                }`}
                              >
                                {isPending ? "Pendente Liquidação" : "Pago / Liquidado"}
                              </span>
                              <span className="text-xs font-bold text-slate-900 dark:text-white capitalize">
                                Via {payout.method}
                              </span>
                            </div>

                            <p className="text-lg font-black text-slate-900 dark:text-white">
                              {formatKz(payout.amount)}
                            </p>

                            <p className="text-[11px] text-slate-500 flex items-center gap-2">
                              <span>{payout.commissionIds?.length || 0} comissões incluídas</span>
                              {payout.paidBy && (
                                <>
                                  <span>•</span>
                                  <span>Pago por: <strong>{payout.paidBy}</strong></span>
                                </>
                              )}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {isPending ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onOpenConfirmModal(payout)}
                                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all shadow-sm flex items-center gap-1.5"
                                >
                                  <FileCheck className="w-4 h-4" />
                                  <span>Confirmar Pagamento</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleCancelPendingPayout(payout)}
                                  title="Cancelar lote pendente e libertar comissões"
                                  className="p-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            ) : (
                              payout.proofUrl && (
                                <PrivateFileLink
                                  href={payout.proofUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 text-xs font-bold hover:bg-cyan-50 dark:hover:bg-cyan-950/30 transition-colors"
                                >
                                  <Eye className="w-4 h-4" />
                                  <span>Ver Comprovativo</span>
                                </PrivateFileLink>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Modal Footer */}
          {activeTab === "gerar" && pendingEligibleCommissions.length > 0 && (
            <div className="bg-slate-50 dark:bg-slate-950 px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <span className="text-xs font-semibold text-slate-500">
                Total selecionado: <strong className="text-slate-900 dark:text-white">{formatKz(selectedTotalAmount)}</strong>
              </span>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-all disabled:opacity-50"
                >
                  Fechar
                </button>

                <button
                  type="button"
                  onClick={handleCreatePendingPayout}
                  disabled={submitting || selectedCommissionIds.length === 0}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-all shadow-md shadow-cyan-600/20 disabled:opacity-50 active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>Gerar Lote de Payout ({formatKz(selectedTotalAmount)})</span>
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
