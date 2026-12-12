import React, { useState, useEffect, useMemo } from "react";
import {
  Users,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Edit2,
  Shield,
  ShieldAlert,
  Percent,
  MapPin,
  Phone,
  Mail,
  Building2,
  FileText,
  Star,
  RefreshCw,
  SlidersHorizontal,
  Handshake,
  ExternalLink,
  Crown,
  Sparkles,
  Zap,
  TrendingUp,
  ShoppingBag,
  Layers,
  DollarSign,
  FileCheck,
  CreditCard,
  Key,
  Send,
  Copy,
  Check,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { collection, onSnapshot, query, orderBy, doc } from "firebase/firestore";
import { auth, db } from "../../firebase";
import {
  syncAddDoc as addDoc,
  syncUpdateDoc as updateDoc,
} from "../../lib/syncOperations";
import { cleanForFirestore } from "../../firebaseUtils";
import { isValidPhoneNumber, sanitizePhoneForStorage } from "../../lib/utils";
import { Timestamp } from "firebase/firestore";
import {
  ConnectPartner,
  ConnectPartnerStatus,
  ConnectServiceCategory,
  ConnectPlanTier,
  CONNECT_PLAN_CONFIGS,
  getPartnerPlanConfig,
  getPartnerMonthlyFee,
  ConnectListing,
  AppUser,
  getLeadCommissionRate,
  ConnectPayout,
  ConnectPartnerPayment,
} from "../../types";
import { ConnectPartnerPayoutModal } from "./ConnectPartnerPayoutModal";
import { ConnectConfirmPayoutModal } from "./ConnectConfirmPayoutModal";
import { ConnectPayoutsHistoryView } from "./ConnectPayoutsHistoryView";
import { ConnectPartnerPaymentModal } from "./ConnectPartnerPaymentModal";
import { ConnectPartnerPaymentsHistoryView } from "./ConnectPartnerPaymentsHistoryView";
import {
  checkAndSyncAllPartnersPayments,
  DEFAULT_PAYMENT_TOLERANCE_DAYS,
  getDaysOverdue,
  isPaymentOverdue,
} from "../../lib/connectPartnerPayments";

interface ConnectPartnersViewProps {
  currentUserData?: AppUser | null;
}

const CATEGORY_LABELS: Record<ConnectServiceCategory, { label: string; color: string }> = {
  solar: { label: "Energia Solar", color: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" },
  cctv: { label: "CCTV & Segurança", color: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20" },
  canalizacao: { label: "Canalização", color: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20" },
  construcao_civil: { label: "Construção Civil", color: "bg-stone-500/10 text-stone-600 dark:text-stone-400 border-stone-500/20" },
  eletricidade: { label: "Eletricidade", color: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20" },
  outros: { label: "Outros Serviços", color: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20" },
};

export function ConnectPartnersView({ currentUserData }: ConnectPartnersViewProps) {
  const role = (currentUserData?.role || (currentUserData as any)?.perfil || (currentUserData as any)?.funcao || "").toLowerCase();
  const isAuthorized = ["admin", "gerente", "vendedor"].includes(role);

  const [partners, setPartners] = useState<ConnectPartner[]>([]);
  const [activeListingsCountByPartner, setActiveListingsCountByPartner] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [categoryFilter, setCategoryFilter] = useState<string>("todas");
  const [planFilter, setPlanFilter] = useState<string>("todos");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<ConnectPartner | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Sub-tab: parceiros vs pagamentos/mensalidades vs payouts
  const [currentTab, setCurrentTab] = useState<"partners" | "payments" | "payouts">("partners");
  const [selectedPartnerForPayout, setSelectedPartnerForPayout] = useState<ConnectPartner | null>(null);
  const [selectedPayoutForConfirm, setSelectedPayoutForConfirm] = useState<ConnectPayout | null>(null);
  const [selectedPartnerForPayment, setSelectedPartnerForPayment] = useState<ConnectPartner | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [syncingPayments, setSyncingPayments] = useState(false);
  const [invitingPartnerId, setInvitingPartnerId] = useState<string | null>(null);
  const [inviteModalData, setInviteModalData] = useState<{ partner: ConnectPartner; resetLink?: string; message: string; copied?: boolean } | null>(null);

  // Convite de Parceiro para o Portal
  const handleInvitePartner = async (partner: ConnectPartner) => {
    if (!partner.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(partner.email)) {
      showToast("O parceiro não possui um email válido registado. Atualize os dados primeiro.", "error");
      return;
    }
    setInvitingPartnerId(partner.id);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        throw new Error("Sessão expirada. Por favor, recarregue a página.");
      }

      const res = await fetch("/api/connect/invite-partner", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ partnerId: partner.id }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Falha ao emitir convite do parceiro.");
      }

      setInviteModalData({
        partner,
        resetLink: data.passwordResetLink,
        message: data.message,
      });
      showToast(data.message, "success");
    } catch (err: any) {
      console.error("Erro ao convidar parceiro:", err);
      showToast(err.message || "Erro ao convidar parceiro.", "error");
    } finally {
      setInvitingPartnerId(null);
    }
  };

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    companyName: "",
    nif: "",
    email: "",
    phone: "",
    location: "",
    planTier: "basico" as ConnectPlanTier,
    monthlyFee: CONNECT_PLAN_CONFIGS.basico.defaultMonthlyFee,
    commissionRate: 10,
    listingCommissionRate: 5,
    status: "pending" as ConnectPartnerStatus,
    categories: [] as ConnectServiceCategory[],
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // 1. Carregar Parceiros
  useEffect(() => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }

    const q = query(collection(db, "connect_partners"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: ConnectPartner[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectPartner[];
        setPartners(list);
        setLoading(false);
      },
      (err) => {
        console.error("Erro ao carregar parceiros do Connect:", err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [isAuthorized]);

  // 2. Carregar Anúncios Ativos para contagem por parceiro
  useEffect(() => {
    if (!isAuthorized) return;

    const q = query(collection(db, "connect_listings"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const counts: Record<string, number> = {};
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data() as ConnectListing;
          if (data.status === "ativo" && data.partnerId) {
            counts[data.partnerId] = (counts[data.partnerId] || 0) + 1;
          }
        });
        setActiveListingsCountByPartner(counts);
      },
      (err) => {
        console.warn("Aviso ao carregar estatísticas de anúncios:", err);
      }
    );

    return () => unsubscribe();
  }, [isAuthorized]);

  // 3. Auto-auditoria preventiva de prazos (executada com a sessão autenticada do Staff)
  useEffect(() => {
    if (!isAuthorized) return;
    const runInitialSync = async () => {
      try {
        await checkAndSyncAllPartnersPayments(db, DEFAULT_PAYMENT_TOLERANCE_DAYS);
      } catch (err) {
        console.warn("[ConnectPartnersView] Aviso na auto-verificação preventiva de mensalidades:", err);
      }
    };
    runInitialSync();
  }, [isAuthorized]);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 4000);
  };

  const formatKz = (val: number) => {
    return new Intl.NumberFormat("pt-AO", {
      style: "currency",
      currency: "AOA",
      maximumFractionDigits: 0,
    })
      .format(val || 0)
      .replace("AOA", "Kz");
  };

  const handleOpenCreateModal = () => {
    setEditingPartner(null);
    setFormData({
      name: "",
      companyName: "",
      nif: "",
      email: "",
      phone: "",
      location: "",
      planTier: "basico",
      monthlyFee: CONNECT_PLAN_CONFIGS.basico.defaultMonthlyFee,
      commissionRate: 10,
      listingCommissionRate: 5,
      status: "pending",
      categories: ["solar"],
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (partner: ConnectPartner) => {
    setEditingPartner(partner);
    const plan = partner.planTier || "basico";
    setFormData({
      name: partner.name || "",
      companyName: partner.companyName || "",
      nif: partner.nif || "",
      email: partner.email || "",
      phone: partner.phone || "",
      location: partner.location || "",
      planTier: plan,
      monthlyFee: getPartnerMonthlyFee(partner),
      commissionRate: getLeadCommissionRate(partner),
      listingCommissionRate: partner.listingCommissionRate ?? 5,
      status: partner.status || "pending",
      categories: partner.categories || [],
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const toggleCategory = (cat: ConnectServiceCategory) => {
    setFormData((prev) => {
      const exists = prev.categories.includes(cat);
      if (exists) {
        return { ...prev, categories: prev.categories.filter((c) => c !== cat) };
      } else {
        return { ...prev, categories: [...prev.categories, cat] };
      }
    });
  };

  const handleSelectPlan = (tier: ConnectPlanTier) => {
    const config = CONNECT_PLAN_CONFIGS[tier];
    setFormData((prev) => ({
      ...prev,
      planTier: tier,
      monthlyFee: config.defaultMonthlyFee,
    }));
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData.name.trim()) errors.name = "Nome do responsável é obrigatório";
    if (!formData.companyName.trim()) errors.companyName = "Nome da empresa é obrigatório";

    const cleanNif = formData.nif.trim();
    if (!cleanNif) {
      errors.nif = "NIF é obrigatório";
    } else {
      const duplicate = partners.find(
        (p) => p.nif.trim().toLowerCase() === cleanNif.toLowerCase() && p.id !== editingPartner?.id
      );
      if (duplicate) {
        errors.nif = `Já existe um parceiro registado com o NIF "${cleanNif}" (${duplicate.companyName})`;
      }
    }

    if (!formData.email.trim()) {
      errors.email = "Email é obrigatório";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errors.email = "Formato de email inválido";
    }

    if (!formData.phone.trim()) {
      errors.phone = "Telefone é obrigatório";
    } else if (!isValidPhoneNumber(formData.phone)) {
      errors.phone = "Formato inválido (Ex: +244 924 509 164 ou 922018397)";
    }
    if (!formData.location.trim()) errors.location = "Localização é obrigatória";

    if (formData.categories.length === 0) {
      errors.categories = "Selecione pelo menos 1 categoria de serviço";
    }

    if (isNaN(Number(formData.commissionRate)) || formData.commissionRate < 0 || formData.commissionRate > 100) {
      errors.commissionRate = "A comissão de leads deve ser entre 0% e 100%";
    }

    if (isNaN(Number(formData.listingCommissionRate)) || formData.listingCommissionRate < 0 || formData.listingCommissionRate > 100) {
      errors.listingCommissionRate = "A comissão de artigos deve ser entre 0% e 100%";
    }

    if (isNaN(Number(formData.monthlyFee)) || formData.monthlyFee < 0) {
      errors.monthlyFee = "O valor da mensalidade deve ser um número positivo";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      const partnerData = {
        name: formData.name.trim(),
        companyName: formData.companyName.trim(),
        nif: formData.nif.trim().toUpperCase(),
        email: formData.email.trim().toLowerCase(),
        phone: sanitizePhoneForStorage(formData.phone),
        location: formData.location.trim(),
        categories: formData.categories,
        planTier: formData.planTier,
        monthlyFee: Number(formData.monthlyFee),
        leadCommissionRate: Number(formData.commissionRate),
        commissionRate: Number(formData.commissionRate),
        listingCommissionRate: Number(formData.listingCommissionRate),
        status: formData.status,
        updatedAt: Timestamp.now(),
      };

      if (editingPartner) {
        const partnerRef = doc(db, "connect_partners", editingPartner.id);
        await updateDoc(partnerRef, cleanForFirestore(partnerData));
        showToast(`Parceiro "${formData.companyName}" atualizado com sucesso!`);
      } else {
        const newPartnerData = {
          ...partnerData,
          status: formData.status || "pending",
          createdAt: Timestamp.now(),
        };
        await addDoc(collection(db, "connect_partners"), cleanForFirestore(newPartnerData));
        showToast(`Parceiro "${formData.companyName}" registado com sucesso!`);
      }

      setIsModalOpen(false);
    } catch (err: any) {
      console.error("Erro ao guardar parceiro:", err);
      showToast(err.message || "Erro ao guardar parceiro.", "error");
    }
  };

  const handleToggleStatus = async (partner: ConnectPartner, newStatus: ConnectPartnerStatus) => {
    try {
      const partnerRef = doc(db, "connect_partners", partner.id);
      await updateDoc(partnerRef, {
        status: newStatus,
        updatedAt: Timestamp.now(),
      });
      const statusText = newStatus === "active" ? "Ativado" : newStatus === "suspended" ? "Suspenso" : "Pendente";
      showToast(`Estado do parceiro ${partner.companyName} alterado para ${statusText}.`);
    } catch (err: any) {
      console.error("Erro ao alterar estado do parceiro:", err);
      showToast("Erro ao alterar estado.", "error");
    }
  };

  // Filtered Partners
  const filteredPartners = useMemo(() => {
    return partners.filter((p) => {
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch =
        !searchQuery ||
        (p.name && p.name.toLowerCase().includes(searchLower)) ||
        (p.companyName && p.companyName.toLowerCase().includes(searchLower)) ||
        (p.nif && p.nif.toLowerCase().includes(searchLower)) ||
        (p.email && p.email.toLowerCase().includes(searchLower)) ||
        (p.phone && p.phone.includes(searchLower)) ||
        (p.location && p.location.toLowerCase().includes(searchLower));

      const matchesStatus = statusFilter === "todos" || p.status === statusFilter;
      const matchesCategory =
        categoryFilter === "todas" || (p.categories && p.categories.includes(categoryFilter as ConnectServiceCategory));
      
      const partnerTier = p.planTier || "basico";
      const matchesPlan = planFilter === "todos" || partnerTier === planFilter;

      return matchesSearch && matchesStatus && matchesCategory && matchesPlan;
    });
  }, [partners, searchQuery, statusFilter, categoryFilter, planFilter]);

  // Statistics
  const stats = useMemo(() => {
    const total = partners.length;
    const active = partners.filter((p) => p.status === "active").length;
    const pending = partners.filter((p) => p.status === "pending").length;
    const suspended = partners.filter((p) => p.status === "suspended").length;
    const proCount = partners.filter((p) => (p.planTier || "basico") === "pro").length;
    const basicoCount = total - proCount;
    
    // MRR (Monthly Recurring Revenue de Mensalidades de parceiros ativos)
    const mrr = partners
      .filter((p) => p.status === "active")
      .reduce((acc, curr) => acc + getPartnerMonthlyFee(curr), 0);

    const avgCommission =
      total > 0
        ? (partners.reduce((acc, curr) => acc + getLeadCommissionRate(curr), 0) / total).toFixed(1)
        : "0.0";

    return { total, active, pending, suspended, proCount, basicoCount, mrr, avgCommission };
  }, [partners]);

  if (!isAuthorized) {
    return (
      <div className="p-8 max-w-4xl mx-auto text-center">
        <div className="w-16 h-16 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-amber-500/20">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Acesso Restrito — Ama Tec 365</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          A gestão de Parceiros do Ama Tec 365 está restrita a utilizadores com perfil de <strong>Admin</strong>, <strong>Gerente</strong> ou <strong>Vendedor</strong>.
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
      <div className="bg-gradient-to-r from-cyan-950 via-slate-900 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden border border-cyan-800/40">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-cyan-500/20 via-transparent to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 text-xs font-bold uppercase tracking-wider">
              <Handshake className="w-3.5 h-3.5" />
              <span>Ama Tec 365 — Ecossistema de Parceiros & Planos</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Rede de Parceiros Credenciados</h1>
            <p className="text-sm text-cyan-100/80 max-w-2xl leading-relaxed">
              Gestão de prestadores externos, planos de adesão (Básico e PRO), limites de anúncios na Pracinha, taxas de comissão e liquidação auditável de payouts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setCurrentTab("payments")}
              className={`flex items-center justify-center gap-2 px-4 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all border shrink-0 ${
                currentTab === "payments"
                  ? "bg-cyan-500 text-slate-950 border-cyan-400 shadow-lg shadow-cyan-500/20"
                  : "bg-white/10 hover:bg-white/20 text-white border-white/20 active:scale-95"
              }`}
            >
              <CreditCard className="w-4 h-4" />
              <span>Mensalidades</span>
            </button>

            <button
              onClick={() => setCurrentTab("payouts")}
              className={`flex items-center justify-center gap-2 px-4 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all border shrink-0 ${
                currentTab === "payouts"
                  ? "bg-cyan-500 text-slate-950 border-cyan-400 shadow-lg shadow-cyan-500/20"
                  : "bg-white/10 hover:bg-white/20 text-white border-white/20 active:scale-95"
              }`}
            >
              <FileCheck className="w-4 h-4" />
              <span>Payouts</span>
            </button>

            {currentTab === "partners" && (
              <button
                onClick={handleOpenCreateModal}
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-cyan-500/20 active:scale-95 shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>Registar Parceiro</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sub-Tab Navigation Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-1">
        <button
          onClick={() => setCurrentTab("partners")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs transition-all ${
            currentTab === "partners"
              ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 shadow-xs"
              : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Parceiros Credenciados ({partners.length})</span>
        </button>

        <button
          onClick={() => setCurrentTab("payments")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs transition-all ${
            currentTab === "payments"
              ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 shadow-xs"
              : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Mensalidades & Adesões</span>
        </button>

        <button
          onClick={() => setCurrentTab("payouts")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs transition-all ${
            currentTab === "payouts"
              ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 shadow-xs"
              : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <FileCheck className="w-4 h-4" />
          <span>Histórico & Liquidação de Payouts</span>
        </button>
      </div>

      {currentTab === "payments" ? (
        <ConnectPartnerPaymentsHistoryView
          currentUserData={currentUserData}
          partners={partners}
          onOpenCreatePaymentForPartner={(p) => {
            setSelectedPartnerForPayment(p);
            setIsPaymentModalOpen(true);
          }}
        />
      ) : currentTab === "payouts" ? (
        <ConnectPayoutsHistoryView
          currentUserData={currentUserData}
          onOpenPartnerPayout={(p) => setSelectedPartnerForPayout(p)}
        />
      ) : (
        <>
      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Total & Ativos */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Parceiros Ativos</p>
            <div className="flex items-baseline gap-2 mt-1">
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{stats.active}</p>
              <span className="text-xs text-slate-400 font-semibold">/ {stats.total} total</span>
            </div>
          </div>
          <div className="p-3 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Planos PRO vs Básico */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Distribuição de Planos</p>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-black border border-indigo-500/20">
                <Crown className="w-3 h-3" /> {stats.proCount} PRO
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold">
                {stats.basicoCount} Básico
              </span>
            </div>
          </div>
          <div className="p-3 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <Crown className="w-5 h-5" />
          </div>
        </div>

        {/* MRR de Mensalidades */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">MRR de Adesões</p>
            <p className="text-xl font-black text-cyan-600 dark:text-cyan-400 mt-1">{formatKz(stats.mrr)}</p>
            <p className="text-[10px] text-slate-400">Receita mensal prevista</p>
          </div>
          <div className="p-3 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 rounded-xl">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        {/* Comissão Média */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Comissão Média</p>
            <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{stats.avgCommission}%</p>
            <p className="text-[10px] text-amber-500 font-semibold">{stats.pending} em validação</p>
          </div>
          <div className="p-3 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <Percent className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Controls: Search and Filters */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          {/* Search Bar */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por empresa, responsável, NIF, email ou localização..."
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
                Todos ({partners.length})
              </button>
              <button
                onClick={() => setStatusFilter("active")}
                className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-all ${
                  statusFilter === "active"
                    ? "bg-emerald-500 text-white shadow-sm"
                    : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                }`}
              >
                Ativos ({stats.active})
              </button>
              <button
                onClick={() => setStatusFilter("pending")}
                className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-all ${
                  statusFilter === "pending"
                    ? "bg-amber-500 text-white shadow-sm"
                    : "text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
                }`}
              >
                Pendentes ({stats.pending})
              </button>
            </div>

            {/* Plan Tier Filter */}
            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            >
              <option value="todos">Todos os Planos</option>
              <option value="pro">Plano PRO ({stats.proCount})</option>
              <option value="basico">Plano Básico ({stats.basicoCount})</option>
            </select>

            {/* Category Dropdown Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            >
              <option value="todas">Todas as Categorias</option>
              <option value="solar">Energia Solar</option>
              <option value="cctv">CCTV & Segurança</option>
              <option value="canalizacao">Canalização</option>
              <option value="construcao_civil">Construção Civil</option>
              <option value="eletricidade">Eletricidade</option>
              <option value="outros">Outros Serviços</option>
            </select>
          </div>
        </div>
      </div>

      {/* Partners List Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-cyan-500" />
            <p className="text-xs font-semibold">A carregar rede de parceiros...</p>
          </div>
        ) : filteredPartners.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <Building2 className="w-12 h-12 stroke-1 mx-auto text-slate-300 dark:text-slate-700" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Nenhum parceiro encontrado</p>
            <p className="text-xs max-w-sm mx-auto">
              {searchQuery || statusFilter !== "todos" || categoryFilter !== "todas" || planFilter !== "todos"
                ? "Tente ajustar os termos de pesquisa ou limpar os filtros aplicados."
                : "Registe o primeiro parceiro externo para iniciar a rede Ama Tec 365."}
            </p>
            {!searchQuery && statusFilter === "todos" && categoryFilter === "todas" && (
              <button
                onClick={handleOpenCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-all shadow-md shadow-cyan-600/20 mt-2"
              >
                <Plus className="w-4 h-4" />
                <span>Registar Parceiro</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4">Empresa / Responsável</th>
                  <th className="py-3.5 px-4">Plano & Mensalidade</th>
                  <th className="py-3.5 px-4 text-center">Situação Mensalidade</th>
                  <th className="py-3.5 px-4">Anúncios no Mercado</th>
                  <th className="py-3.5 px-4">Categorias</th>
                  <th className="py-3.5 px-4">Localização & Contactos</th>
                  <th className="py-3.5 px-4 text-center">Comissões</th>
                  <th className="py-3.5 px-4 text-center">Estado</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {filteredPartners.map((partner) => {
                  const planTier = partner.planTier || "basico";
                  const planConfig = getPartnerPlanConfig(planTier);
                  const isPro = planTier === "pro";
                  const monthlyFee = getPartnerMonthlyFee(partner);
                  const activeListings = activeListingsCountByPartner[partner.id] || 0;
                  const isAtLimit = activeListings >= planConfig.maxActiveListings;
                  const usagePercent = Math.min(100, Math.round((activeListings / planConfig.maxActiveListings) * 100));

                  return (
                    <tr
                      key={partner.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Empresa / Responsável */}
                      <td className="py-4 px-4">
                        <div className="flex items-start gap-3">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm shrink-0 border ${
                            isPro
                              ? "bg-gradient-to-br from-amber-500/20 to-indigo-500/20 text-indigo-600 dark:text-indigo-300 border-indigo-500/30"
                              : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20"
                          }`}>
                            {partner.companyName ? partner.companyName.charAt(0).toUpperCase() : "P"}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-slate-900 dark:text-white text-xs leading-tight">
                                {partner.companyName}
                              </p>
                              {isPro && (
                                <span title="Parceiro PRO Verificado" className="text-amber-500">
                                  <Sparkles className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                              <span>Resp:</span> <strong className="font-semibold text-slate-700 dark:text-slate-300">{partner.name}</strong>
                              <span className="text-slate-300 dark:text-slate-700">•</span>
                              <span className="font-mono text-[10px]">{partner.nif}</span>
                            </p>
                            {partner.authUid ? (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 mt-1">
                                <Key className="w-2.5 h-2.5" /> Portal Ativo
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[9px] font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded mt-1">
                                Sem acesso ao portal
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Plano & Mensalidade */}
                      <td className="py-4 px-4">
                        <div className="space-y-1">
                          {isPro ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-gradient-to-r from-amber-500/20 via-indigo-500/20 to-purple-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 shadow-xs">
                              <Crown className="w-3 h-3 text-amber-500 fill-amber-400" />
                              Plano PRO
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              Plano Básico
                            </span>
                          )}
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                            {formatKz(monthlyFee)}<span className="text-[10px] font-normal text-slate-400">/mês</span>
                          </p>
                        </div>
                      </td>

                      {/* Situação da Mensalidade (Fase 9) */}
                      <td className="py-4 px-4 text-center">
                        {(() => {
                          const paymentStatus = partner.currentPaymentStatus || "em_dia";
                          const isOverdue = paymentStatus === "atrasado" || isPaymentOverdue(partner.paymentDueDate, DEFAULT_PAYMENT_TOLERANCE_DAYS);
                          const daysOverdue = getDaysOverdue(partner.paymentDueDate, DEFAULT_PAYMENT_TOLERANCE_DAYS);

                          if (partner.status === "suspended") {
                            return (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 text-[10px] font-bold">
                                Bloqueado
                              </span>
                            );
                          }

                          if (isOverdue) {
                            return (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 font-bold text-[10px]">
                                  <ShieldAlert className="w-3 h-3" />
                                  <span>Em Atraso</span>
                                </span>
                                <p className="text-[9px] font-extrabold text-red-500 block">
                                  {daysOverdue > 0 ? `${daysOverdue}d atraso` : "Fora do prazo"} • Anúncios Ocultos
                                </p>
                              </div>
                            );
                          }

                          return (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold text-[10px]">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Em Dia</span>
                              </span>
                              {partner.lastPaymentPeriod && (
                                <p className="text-[9px] text-slate-400 font-mono">
                                  Ref: {partner.lastPaymentPeriod}
                                </p>
                              )}
                            </div>
                          );
                        })()}
                      </td>

                      {/* Anúncios no Mercado (Uso vs Limite) */}
                      <td className="py-4 px-4 min-w-[140px]">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-slate-700 dark:text-slate-300">
                              {activeListings} <span className="text-slate-400 font-normal">/ {planConfig.maxActiveListings} ativos</span>
                            </span>
                            {isAtLimit && (
                              <span className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase">
                                Limite
                              </span>
                            )}
                          </div>
                          {/* Progress Bar */}
                          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isAtLimit
                                  ? "bg-amber-500"
                                  : isPro
                                  ? "bg-indigo-500"
                                  : "bg-cyan-500"
                              }`}
                              style={{ width: `${usagePercent}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Categorias */}
                      <td className="py-4 px-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {partner.categories && partner.categories.length > 0 ? (
                            partner.categories.map((cat) => {
                              const catInfo = CATEGORY_LABELS[cat] || { label: cat, color: "bg-slate-100 text-slate-700" };
                              return (
                                <span
                                  key={cat}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${catInfo.color}`}
                                >
                                  {catInfo.label}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-slate-400 italic text-[11px]">Nenhuma</span>
                          )}
                        </div>
                      </td>

                      {/* Localização & Contactos */}
                      <td className="py-4 px-4 space-y-1">
                        <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[160px]">{partner.location}</span>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-slate-500">
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {partner.phone}
                          </span>
                          <span className="flex items-center gap-1 truncate max-w-[130px]" title={partner.email}>
                            <Mail className="w-3 h-3 text-slate-400" />
                            {partner.email}
                          </span>
                        </div>
                      </td>

                      {/* Taxa de Comissão */}
                      <td className="py-4 px-4 text-center">
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-extrabold text-xs">
                            {getLeadCommissionRate(partner)}% <span className="text-[10px] font-normal text-slate-400">leads</span>
                          </span>
                          <p className="text-[10px] text-slate-400">
                            {partner.listingCommissionRate ?? 5}% artigos
                          </p>
                        </div>
                      </td>

                      {/* Estado */}
                      <td className="py-4 px-4 text-center">
                        {partner.status === "active" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Ativo</span>
                          </span>
                        )}
                        {partner.status === "pending" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold text-[11px]">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Pendente</span>
                          </span>
                        )}
                        {partner.status === "suspended" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 font-bold text-[11px]">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Suspenso</span>
                          </span>
                        )}
                      </td>

                      {/* Ações */}
                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleInvitePartner(partner)}
                            disabled={invitingPartnerId === partner.id}
                            title={partner.authUid ? "Reenviar Convite / Gerar Link de Acesso ao Portal" : "Convidar Parceiro para o Portal"}
                            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all ${
                              partner.authUid
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500 hover:text-white"
                                : "bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-white"
                            }`}
                          >
                            {invitingPartnerId === partner.id ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Key className="w-3.5 h-3.5" />
                            )}
                            <span>{partner.authUid ? "Acesso" : "Convidar"}</span>
                          </button>

                          <button
                            onClick={() => {
                              setSelectedPartnerForPayment(partner);
                              setIsPaymentModalOpen(true);
                            }}
                            title="Registar / Liquidar Mensalidade deste Parceiro"
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500 hover:text-white font-bold text-[11px] transition-all"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Cobrança</span>
                          </button>

                          <button
                            onClick={() => setSelectedPartnerForPayout(partner)}
                            title="Gerar / Liquidar Payout deste Parceiro"
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500 hover:text-white font-bold text-[11px] transition-all"
                          >
                            <DollarSign className="w-3.5 h-3.5" />
                            <span>Payout</span>
                          </button>

                          <button
                            onClick={() => handleOpenEditModal(partner)}
                            title="Editar Dados do Parceiro"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-cyan-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          {partner.status === "pending" && (
                            <button
                              onClick={() => handleToggleStatus(partner, "active")}
                              title="Aprovar & Ativar Parceiro"
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition-all shadow-sm"
                            >
                              Ativar
                            </button>
                          )}

                          {partner.status === "active" && (
                            <button
                              onClick={() => handleToggleStatus(partner, "suspended")}
                              title="Suspender Credenciamento"
                              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-red-600 hover:bg-red-500 hover:text-white font-bold text-[11px] transition-all"
                            >
                              Suspender
                            </button>
                          )}

                          {partner.status === "suspended" && (
                            <button
                              onClick={() => handleToggleStatus(partner, "active")}
                              title="Reativar Parceiro"
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition-all shadow-sm"
                            >
                              Reativar
                            </button>
                          )}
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
      </>
      )}

      {/* MODAL: REGISTAR / LIQUIDAR MENSALIDADE DO PARCEIRO */}
      {isPaymentModalOpen && selectedPartnerForPayment && (
        <ConnectPartnerPaymentModal
          partner={selectedPartnerForPayment}
          currentUserData={currentUserData}
          isOpen={isPaymentModalOpen}
          onClose={() => {
            setIsPaymentModalOpen(false);
            setSelectedPartnerForPayment(null);
          }}
          onSuccess={(msg) => {
            showToast(msg, "success");
            setIsPaymentModalOpen(false);
            setSelectedPartnerForPayment(null);
          }}
        />
      )}

      {/* MODAL: GESTÃO DE PAYOUT DO PARCEIRO */}
      {selectedPartnerForPayout && (
        <ConnectPartnerPayoutModal
          partner={selectedPartnerForPayout}
          currentUserData={currentUserData}
          isOpen={!!selectedPartnerForPayout}
          onClose={() => setSelectedPartnerForPayout(null)}
          onSuccess={(msg) => showToast(msg, "success")}
          onOpenConfirmModal={(payout) => setSelectedPayoutForConfirm(payout)}
        />
      )}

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

      {/* MODAL: Criar / Editar Parceiro com Planos de Adesão */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 max-h-[90vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-cyan-500/20 text-cyan-400 rounded-xl border border-cyan-500/30">
                    <Handshake className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">
                      {editingPartner ? "Editar Parceiro & Plano Ama Tec 365" : "Registar Novo Parceiro Ama Tec 365"}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {editingPartner
                        ? `A atualizar credenciamento e plano de ${editingPartner.companyName}`
                        : "Registe a empresa, selecione o nível de adesão e configure as condições comerciais."}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              {/* Form Body */}
              <form onSubmit={handleSavePartner} className="p-6 overflow-y-auto space-y-5 flex-1">
                {/* 1. SELEÇÃO DO PLANO DE ADESÃO (BÁSICO VS PRO) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Nível do Plano de Adesão (Ama Tec 365) <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Cartão Plano Básico */}
                    <div
                      onClick={() => handleSelectPlan("basico")}
                      className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                        formData.planTier === "basico"
                          ? "border-cyan-500 bg-cyan-500/5 ring-2 ring-cyan-500/20"
                          : "border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-slate-50/50 dark:bg-slate-950/50"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          Plano Básico
                        </span>
                        <span className="text-xs font-extrabold text-cyan-600 dark:text-cyan-400">
                          {formatKz(CONNECT_PLAN_CONFIGS.basico.defaultMonthlyFee)}/mês
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2.5">
                        {CONNECT_PLAN_CONFIGS.basico.tagline}
                      </p>
                      <ul className="space-y-1 text-[10px] text-slate-600 dark:text-slate-300">
                        {CONNECT_PLAN_CONFIGS.basico.features.map((f, i) => (
                          <li key={i} className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3 h-3 text-cyan-600 shrink-0" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Cartão Plano PRO */}
                    <div
                      onClick={() => handleSelectPlan("pro")}
                      className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                        formData.planTier === "pro"
                          ? "border-indigo-500 bg-indigo-500/5 ring-2 ring-indigo-500/20 shadow-md"
                          : "border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-slate-50/50 dark:bg-slate-950/50"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-gradient-to-r from-amber-500/20 to-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                          <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                          Plano Profissional (PRO)
                        </span>
                        <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">
                          {formatKz(CONNECT_PLAN_CONFIGS.pro.defaultMonthlyFee)}/mês
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2.5">
                        {CONNECT_PLAN_CONFIGS.pro.tagline}
                      </p>
                      <ul className="space-y-1 text-[10px] text-slate-600 dark:text-slate-300">
                        {CONNECT_PLAN_CONFIGS.pro.features.map((f, i) => (
                          <li key={i} className="flex items-center gap-1.5 font-medium">
                            <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* 2. DADOS DA EMPRESA E CONTACTO */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Nome da Empresa */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Razão Social / Nome da Empresa <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.companyName}
                      onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                      placeholder="Ex: SolTec Angola Lda"
                      className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 ${
                        formErrors.companyName ? "border-red-500 focus:ring-red-500/30" : "border-slate-200 dark:border-slate-800 focus:ring-cyan-500/30"
                      }`}
                    />
                    {formErrors.companyName && (
                      <p className="text-[11px] text-red-500 font-medium mt-1">{formErrors.companyName}</p>
                    )}
                  </div>

                  {/* Responsável */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Nome do Responsável / Contacto <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Ex: Eng.º Carlos Silva"
                      className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 ${
                        formErrors.name ? "border-red-500 focus:ring-red-500/30" : "border-slate-200 dark:border-slate-800 focus:ring-cyan-500/30"
                      }`}
                    />
                    {formErrors.name && (
                      <p className="text-[11px] text-red-500 font-medium mt-1">{formErrors.name}</p>
                    )}
                  </div>

                  {/* NIF */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      NIF (Número de Identificação Fiscal) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.nif}
                      onChange={(e) => setFormData({ ...formData, nif: e.target.value })}
                      placeholder="Ex: 5417089123"
                      className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-mono uppercase focus:outline-none focus:ring-2 ${
                        formErrors.nif ? "border-red-500 focus:ring-red-500/30" : "border-slate-200 dark:border-slate-800 focus:ring-cyan-500/30"
                      }`}
                    />
                    {formErrors.nif && (
                      <p className="text-[11px] text-red-500 font-medium mt-1">{formErrors.nif}</p>
                    )}
                  </div>

                  {/* Telefone */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Telefone de Contacto <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="Ex: +244 924 509 164 ou 922018397"
                      className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 ${
                        formErrors.phone ? "border-red-500 focus:ring-red-500/30" : "border-slate-200 dark:border-slate-800 focus:ring-cyan-500/30"
                      }`}
                    />
                    {formErrors.phone && (
                      <p className="text-[11px] text-red-500 font-medium mt-1">{formErrors.phone}</p>
                    )}
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Email Corporativo <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="Ex: contacto@soltec.co.ao"
                      className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 ${
                        formErrors.email ? "border-red-500 focus:ring-red-500/30" : "border-slate-200 dark:border-slate-800 focus:ring-cyan-500/30"
                      }`}
                    />
                    {formErrors.email && (
                      <p className="text-[11px] text-red-500 font-medium mt-1">{formErrors.email}</p>
                    )}
                  </div>

                  {/* Localização */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Localização / Província <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.location}
                      onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                      placeholder="Ex: Luanda, Talatona"
                      className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 ${
                        formErrors.location ? "border-red-500 focus:ring-red-500/30" : "border-slate-200 dark:border-slate-800 focus:ring-cyan-500/30"
                      }`}
                    />
                    {formErrors.location && (
                      <p className="text-[11px] text-red-500 font-medium mt-1">{formErrors.location}</p>
                    )}
                  </div>
                </div>

                {/* 3. CATEGORIAS DE SERVIÇO */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Categorias de Serviço Prestado <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
                    {(Object.keys(CATEGORY_LABELS) as ConnectServiceCategory[]).map((cat) => {
                      const isSelected = formData.categories.includes(cat);
                      const catInfo = CATEGORY_LABELS[cat];
                      return (
                        <button
                          type="button"
                          key={cat}
                          onClick={() => toggleCategory(cat)}
                          className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-all text-xs font-medium ${
                            isSelected
                              ? "bg-cyan-500/10 border-cyan-500 text-cyan-700 dark:text-cyan-300 font-bold"
                              : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                              isSelected ? "bg-cyan-600 border-cyan-600 text-white" : "border-slate-300 dark:border-slate-700"
                            }`}
                          >
                            {isSelected && <CheckCircle2 className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <span>{catInfo.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {formErrors.categories && (
                    <p className="text-[11px] text-red-500 font-medium mt-1">{formErrors.categories}</p>
                  )}
                </div>

                {/* 4. CONDIÇÕES FINANCEIRAS: MENSALIDADE, COMISSÕES & ESTADO */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {/* Mensalidade Acordada */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Mensalidade Acordada (Kz) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={formData.monthlyFee}
                      onChange={(e) => setFormData({ ...formData, monthlyFee: parseFloat(e.target.value) || 0 })}
                      className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 ${
                        formErrors.monthlyFee ? "border-red-500 focus:ring-red-500/30" : "border-slate-200 dark:border-slate-800 focus:ring-cyan-500/30"
                      }`}
                    />
                    <p className="text-[11px] text-slate-400 mt-1">Valor da taxa de subscrição mensal.</p>
                  </div>

                  {/* Comissão Leads */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Comissão s/ Leads (%) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={formData.commissionRate}
                        onChange={(e) => setFormData({ ...formData, commissionRate: parseFloat(e.target.value) || 0 })}
                        className="w-full pl-3.5 pr-8 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                      />
                      <Percent className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">Percentagem devida por cada lead ganho.</p>
                  </div>

                  {/* Comissão Artigos */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Comissão s/ Artigos (%) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={formData.listingCommissionRate}
                        onChange={(e) => setFormData({ ...formData, listingCommissionRate: parseFloat(e.target.value) || 0 })}
                        className="w-full pl-3.5 pr-8 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                      />
                      <Percent className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">Percentagem sobre artigos vendidos.</p>
                  </div>
                </div>

                {/* Estado de Credenciamento */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Estado de Credenciamento <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as ConnectPartnerStatus })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                  >
                    <option value="pending">Pendente (Em Validação Manual)</option>
                    <option value="active">Ativo (Credenciado para Receber Leads & Publicar Artigos)</option>
                    <option value="suspended">Suspenso (Temporariamente Bloqueado)</option>
                  </select>
                </div>

                {/* Footer buttons */}
                <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-all shadow-md shadow-cyan-600/20"
                  >
                    {editingPartner ? "Guardar Alterações" : "Registar Parceiro"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: Convite de Acesso ao Parceiro (Link / Notificação) */}
      <AnimatePresence>
        {inviteModalData && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInviteModalData(null)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden z-10"
            >
              <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                    <Key className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Acesso ao Portal do Parceiro
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {inviteModalData.partner.companyName} ({inviteModalData.partner.name})
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setInviteModalData(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">{inviteModalData.message}</p>
                    <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5">
                      Email de login: <strong>{inviteModalData.partner.email}</strong>
                    </p>
                  </div>
                </div>

                {inviteModalData.resetLink && (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Link Seguro de Ativação / Definição de Palavra-Passe:
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={inviteModalData.resetLink}
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 select-all"
                      />
                      <button
                        onClick={() => {
                          if (inviteModalData.resetLink) {
                            navigator.clipboard.writeText(inviteModalData.resetLink);
                            setInviteModalData({ ...inviteModalData, copied: true });
                            setTimeout(() => {
                              setInviteModalData((prev) => prev ? { ...prev, copied: false } : null);
                            }, 2500);
                          }
                        }}
                        className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-all shadow-sm"
                      >
                        {inviteModalData.copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{inviteModalData.copied ? "Copiado!" : "Copiar"}</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Pode partilhar este link diretamente com o parceiro via WhatsApp ou Email caso necessite de suporte imediato.
                    </p>
                  </div>
                )}

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                  <p className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <ExternalLink className="w-3.5 h-3.5 text-cyan-500" />
                    Endereço de Acesso ao Portal:
                  </p>
                  <p className="font-mono text-[11px] text-cyan-600 dark:text-cyan-400">
                    {window.location.origin}/parceiro
                  </p>
                </div>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  onClick={() => setInviteModalData(null)}
                  className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs hover:bg-slate-800 dark:hover:bg-slate-100 transition-all"
                >
                  Concluir
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

