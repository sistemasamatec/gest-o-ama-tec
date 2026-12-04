import React, { useState, useEffect, useMemo } from "react";
import {
  Target,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Building2,
  User,
  Phone,
  Mail,
  MapPin,
  ArrowRight,
  Handshake,
  RefreshCw,
  XCircle,
  Edit2,
  DollarSign,
  TrendingUp,
  Send,
  Sparkles,
  ShieldAlert,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { collection, onSnapshot, query, orderBy, doc } from "firebase/firestore";
import { db } from "../../firebase";
import {
  syncAddDoc as addDoc,
  syncUpdateDoc as updateDoc,
} from "../../lib/syncOperations";
import { cleanForFirestore } from "../../firebaseUtils";
import { Timestamp } from "firebase/firestore";
import {
  ConnectLead,
  ConnectPartner,
  ConnectServiceCategory,
  ConnectLeadStatus,
  ConnectLeadType,
  ConnectLeadOrigin,
  ConnectCommissionType,
  AppUser,
  getLeadCommissionRate,
} from "../../types";
import { getConnectAttribution } from "../../lib/connectAnalytics";

interface ConnectLeadsViewProps {
  currentUserData?: AppUser | null;
}

export function calculateCommission(dealValue: number, commissionRate: number): number {
  if (isNaN(dealValue) || dealValue <= 0 || isNaN(commissionRate) || commissionRate <= 0) {
    return 0;
  }
  return Math.round((dealValue * commissionRate) / 100);
}

const CATEGORY_LABELS: Record<ConnectServiceCategory, { label: string; color: string }> = {
  solar: { label: "Energia Solar", color: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" },
  cctv: { label: "CCTV & Segurança", color: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20" },
  canalizacao: { label: "Canalização", color: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20" },
  construcao_civil: { label: "Construção Civil", color: "bg-stone-500/10 text-stone-600 dark:text-stone-400 border-stone-500/20" },
  eletricidade: { label: "Eletricidade", color: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20" },
  outros: { label: "Outros Serviços", color: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20" },
};

const STATUS_CONFIG: Record<ConnectLeadStatus, { label: string; color: string; icon: React.ReactNode }> = {
  novo: { label: "Novo Lead", color: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20", icon: <Sparkles className="w-3.5 h-3.5" /> },
  encaminhado: { label: "Encaminhado", color: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20", icon: <Send className="w-3.5 h-3.5" /> },
  em_negociacao: { label: "Em Negociação", color: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20", icon: <Clock className="w-3.5 h-3.5" /> },
  ganho: { label: "Ganho / Convertido", color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  perdido: { label: "Perdido", color: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20", icon: <XCircle className="w-3.5 h-3.5" /> },
  concluido: { label: "Concluído", color: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
};

export function ConnectLeadsView({ currentUserData }: ConnectLeadsViewProps) {
  const role = (currentUserData?.role || (currentUserData as any)?.perfil || (currentUserData as any)?.funcao || "").toLowerCase();
  const isAuthorized = ["admin", "gerente", "vendedor"].includes(role);

  const [leads, setLeads] = useState<ConnectLead[]>([]);
  const [partners, setPartners] = useState<ConnectPartner[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [categoryFilter, setCategoryFilter] = useState<string>("todas");

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [forwardModalLead, setForwardModalLead] = useState<ConnectLead | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Form State for Lead Creation
  const [createForm, setCreateForm] = useState({
    title: "",
    type: "servico_terceiro" as ConnectLeadType,
    category: "solar" as ConnectServiceCategory,
    clientNome: "",
    clientTelefone: "",
    clientEmail: "",
    clientLocalizacao: "",
    estimatedValue: "",
  });

  // Forwarding State
  const [selectedPartnerId, setSelectedPartnerId] = useState("");
  const [forwardValue, setForwardValue] = useState("");

  useEffect(() => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }

    // Subscribe to connect_leads
    const qLeads = query(collection(db, "connect_leads"), orderBy("createdAt", "desc"));
    const unsubLeads = onSnapshot(
      qLeads,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectLead[];
        setLeads(list);
        setLoading(false);
      },
      (err) => {
        console.error("Erro ao carregar leads do Connect:", err);
        setLoading(false);
      }
    );

    // Subscribe to connect_partners
    const qPartners = query(collection(db, "connect_partners"), orderBy("createdAt", "desc"));
    const unsubPartners = onSnapshot(
      qPartners,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectPartner[];
        setPartners(list);
      },
      (err) => {
        console.error("Erro ao carregar parceiros no Leads:", err);
      }
    );

    return () => {
      unsubLeads();
      unsubPartners();
    };
  }, [isAuthorized]);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 4000);
  };

  const activePartners = useMemo(() => {
    return partners.filter((p) => p.status === "active");
  }, [partners]);

  // Handle Lead Creation
  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!createForm.title.trim()) {
      showToast("Título do lead é obrigatório", "error");
      return;
    }
    if (!createForm.clientNome.trim() || !createForm.clientTelefone.trim()) {
      showToast("Nome e Telefone do cliente são obrigatórios", "error");
      return;
    }

    try {
      const newLeadData = {
        title: createForm.title.trim(),
        type: createForm.type,
        category: createForm.category,
        clientInfo: {
          nome: createForm.clientNome.trim(),
          telefone: createForm.clientTelefone.trim(),
          email: createForm.clientEmail.trim() || undefined,
          localizacao: createForm.clientLocalizacao.trim() || "Luanda",
        },
        status: "novo" as ConnectLeadStatus,
        origin: "erp_manual" as ConnectLeadOrigin,
        sourceCampaignId: getConnectAttribution() || null,
        estimatedValue: createForm.estimatedValue ? Number(createForm.estimatedValue) : undefined,
        createdAt: Timestamp.now(),
      };

      await addDoc(collection(db, "connect_leads"), cleanForFirestore(newLeadData));
      showToast(`Lead "${createForm.title}" criado com sucesso!`);
      setIsCreateModalOpen(false);

      // Reset form
      setCreateForm({
        title: "",
        type: "servico_terceiro",
        category: "solar",
        clientNome: "",
        clientTelefone: "",
        clientEmail: "",
        clientLocalizacao: "",
        estimatedValue: "",
      });
    } catch (err: any) {
      console.error("Erro ao criar lead:", err);
      showToast("Erro ao criar lead", "error");
    }
  };

  // Open Forward Modal
  const handleOpenForwardModal = (lead: ConnectLead) => {
    setForwardModalLead(lead);
    // Auto-select first active partner matching category
    const matchingPartner = activePartners.find((p) => p.categories && p.categories.includes(lead.category));
    setSelectedPartnerId(matchingPartner ? matchingPartner.id : activePartners[0]?.id || "");
    setForwardValue(lead.estimatedValue ? String(lead.estimatedValue) : "");
  };

  // Submit Forwarding to Partner
  const handleConfirmForward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forwardModalLead) return;

    if (!selectedPartnerId) {
      showToast("Selecione um parceiro credenciado ativo", "error");
      return;
    }

    const partner = activePartners.find((p) => p.id === selectedPartnerId);
    if (!partner) {
      showToast("Parceiro não encontrado", "error");
      return;
    }

    const dealVal = Number(forwardValue) || 0;
    const commRate = getLeadCommissionRate(partner);
    const commAmount = calculateCommission(dealVal, commRate);

    try {
      // 1. Update Lead
      const leadRef = doc(db, "connect_leads", forwardModalLead.id);
      await updateDoc(
        leadRef,
        cleanForFirestore({
          assignedPartnerId: partner.id,
          status: "encaminhado",
          estimatedValue: dealVal > 0 ? dealVal : forwardModalLead.estimatedValue,
          commissionAmount: commAmount,
          updatedAt: Timestamp.now(),
        })
      );

      // 2. Create Commission Record
      const newCommission = {
        type: "lead" as ConnectCommissionType,
        leadId: forwardModalLead.id,
        partnerId: partner.id,
        partnerName: partner.companyName || partner.name,
        dealValue: dealVal,
        commissionRate: commRate,
        amountDue: commAmount,
        status: "pendente",
        createdAt: Timestamp.now(),
      };

      await addDoc(collection(db, "connect_commissions"), cleanForFirestore(newCommission));

      showToast(`Lead encaminhado a ${partner.companyName}! Comissão de ${commAmount.toLocaleString("pt-AO")} Kz registada.`);
      setForwardModalLead(null);
    } catch (err: any) {
      console.error("Erro ao encaminhar lead:", err);
      showToast("Erro ao encaminhar lead", "error");
    }
  };

  // Direct Status Update for Lead
  const handleUpdateStatus = async (lead: ConnectLead, newStatus: ConnectLeadStatus) => {
    try {
      const leadRef = doc(db, "connect_leads", lead.id);
      await updateDoc(leadRef, {
        status: newStatus,
        updatedAt: Timestamp.now(),
      });
      showToast(`Estado do lead "${lead.title}" alterado para ${STATUS_CONFIG[newStatus].label}.`);
    } catch (err: any) {
      console.error("Erro ao atualizar estado:", err);
      showToast("Erro ao atualizar estado", "error");
    }
  };

  // Filtered Leads
  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch =
        !searchQuery ||
        (l.title && l.title.toLowerCase().includes(searchLower)) ||
        (l.clientInfo?.nome && l.clientInfo.nome.toLowerCase().includes(searchLower)) ||
        (l.clientInfo?.telefone && l.clientInfo.telefone.includes(searchLower)) ||
        (l.clientInfo?.localizacao && l.clientInfo.localizacao.toLowerCase().includes(searchLower));

      const matchesStatus = statusFilter === "todos" || l.status === statusFilter;
      const matchesCategory = categoryFilter === "todas" || l.category === categoryFilter;

      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [leads, searchQuery, statusFilter, categoryFilter]);

  if (!isAuthorized) {
    return (
      <div className="p-8 max-w-4xl mx-auto text-center">
        <div className="w-16 h-16 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-amber-500/20">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Acesso Restrito — Encaminhamento de Leads</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          O módulo de Leads do Ama Tec 365 está disponível apenas para Admin, Gerente e Vendedor.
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
      <div className="bg-gradient-to-r from-slate-900 via-cyan-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden border border-cyan-800/40">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 text-xs font-bold uppercase tracking-wider">
              <Target className="w-3.5 h-3.5" />
              <span>Ama Tec 365 — Encaminhamento de Oportunidades</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Oportunidades & Leads para Parceiros</h1>
            <p className="text-sm text-cyan-100/80 max-w-2xl leading-relaxed">
              Registe e atribua pedidos do site público e portal do cliente aos parceiros credenciados. O encaminhamento gera automaticamente a comissão devida à Ama Tec.
            </p>
          </div>

          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-cyan-500/20 active:scale-95 shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Novo Lead / Pedido</span>
          </button>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por título do lead, cliente, telefone ou localização..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            >
              <option value="todos">Todos os Estados</option>
              <option value="novo">Novo Lead</option>
              <option value="encaminhado">Encaminhado</option>
              <option value="em_negociacao">Em Negociação</option>
              <option value="ganho">Ganho / Convertido</option>
              <option value="perdido">Perdido</option>
              <option value="concluido">Concluído</option>
            </select>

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

      {/* Leads List Table / Cards */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-cyan-500" />
            <p className="text-xs font-semibold">A carregar leads do Ama Tec 365...</p>
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <Target className="w-12 h-12 stroke-1 mx-auto text-slate-300 dark:text-slate-700" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Nenhum lead encontrado</p>
            <p className="text-xs max-w-sm mx-auto">
              {searchQuery || statusFilter !== "todos" || categoryFilter !== "todas"
                ? "Ajuste os filtros de pesquisa para visualizar outros registos."
                : "Registe a primeira oportunidade de negócio para ser encaminhada a um parceiro."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4">Lead / Serviço Solicitado</th>
                  <th className="py-3.5 px-4">Cliente & Contacto</th>
                  <th className="py-3.5 px-4">Categoria</th>
                  <th className="py-3.5 px-4">Origem</th>
                  <th className="py-3.5 px-4">Parceiro Atribuído</th>
                  <th className="py-3.5 px-4 text-center">Estado</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {filteredLeads.map((lead) => {
                  const assignedPartner = partners.find((p) => p.id === lead.assignedPartnerId);
                  const catInfo = CATEGORY_LABELS[lead.category] || { label: lead.category, color: "bg-slate-100 text-slate-700" };
                  const statusInfo = STATUS_CONFIG[lead.status] || { label: lead.status, color: "bg-slate-100 text-slate-700", icon: null };

                  return (
                    <tr key={lead.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      {/* Lead / Title */}
                      <td className="py-4 px-4">
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white text-xs leading-tight">
                            {lead.title}
                          </p>
                          {lead.estimatedValue ? (
                            <p className="text-[11px] font-extrabold text-cyan-600 dark:text-cyan-400 mt-0.5">
                              {Number(lead.estimatedValue).toLocaleString("pt-AO")} Kz
                            </p>
                          ) : (
                            <p className="text-[10px] text-slate-400 italic mt-0.5">Sem valor estimado</p>
                          )}
                        </div>
                      </td>

                      {/* Cliente */}
                      <td className="py-4 px-4">
                        <div className="space-y-0.5">
                          <p className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                            {lead.clientInfo?.nome || "Cliente"}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {lead.clientInfo?.telefone}
                          </p>
                          {lead.clientInfo?.localizacao && (
                            <p className="text-[10px] text-slate-400 flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {lead.clientInfo.localizacao}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Categoria */}
                      <td className="py-4 px-4">
                        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${catInfo.color}`}>
                          {catInfo.label}
                        </span>
                      </td>

                      {/* Origem */}
                      <td className="py-4 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold text-[10px] border border-slate-200 dark:border-slate-700">
                          {lead.origin === "site_publico" ? "Site Público" : lead.origin === "portal_cliente" ? "Portal Cliente" : "ERP Manual"}
                        </span>
                      </td>

                      {/* Parceiro Atribuído */}
                      <td className="py-4 px-4">
                        {assignedPartner ? (
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1">
                              <Building2 className="w-3.5 h-3.5 text-cyan-500" />
                              <span>{assignedPartner.companyName}</span>
                            </p>
                            <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold mt-0.5">
                              Comissão: {assignedPartner.commissionRate}%
                              {lead.commissionAmount ? ` (${Number(lead.commissionAmount).toLocaleString("pt-AO")} Kz)` : ""}
                            </p>
                          </div>
                        ) : (
                          <span className="text-amber-500 dark:text-amber-400 font-bold text-[11px] italic flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>Pendente de atribuição</span>
                          </span>
                        )}
                      </td>

                      {/* Estado */}
                      <td className="py-4 px-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold text-[10px] border ${statusInfo.color}`}>
                          {statusInfo.icon}
                          <span>{statusInfo.label}</span>
                        </span>
                      </td>

                      {/* Ações */}
                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Encaminhar a Parceiro */}
                          <button
                            onClick={() => handleOpenForwardModal(lead)}
                            title="Encaminhar / Atribuir Parceiro"
                            className="px-2.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[11px] transition-all flex items-center gap-1 shadow-sm"
                          >
                            <Send className="w-3 h-3" />
                            <span>{assignedPartner ? "Reencaminhar" : "Encaminhar"}</span>
                          </button>

                          {/* Quick Status Dropdown */}
                          <select
                            value={lead.status}
                            onChange={(e) => handleUpdateStatus(lead, e.target.value as ConnectLeadStatus)}
                            className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 text-[10px] font-bold focus:outline-none"
                          >
                            <option value="novo">Novo</option>
                            <option value="encaminhado">Encaminhado</option>
                            <option value="em_negociacao">Em Negociação</option>
                            <option value="ganho">Ganho / Convertido</option>
                            <option value="concluido">Concluído</option>
                            <option value="perdido">Perdido</option>
                          </select>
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

      {/* MODAL: Criar Lead Manual */}
      <AnimatePresence>
        {isCreateModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div onClick={() => setIsCreateModalOpen(false)} className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" />
            <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-base">
                  <Target className="w-5 h-5 text-cyan-500" />
                  <span>Registar Novo Lead / Oportunidade</span>
                </div>
                <button onClick={() => setIsCreateModalOpen(false)} className="text-slate-400 hover:text-white">
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateLead} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Título do Serviço / Projeto *</label>
                  <input
                    type="text"
                    required
                    value={createForm.title}
                    onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                    placeholder="Ex: Instalação Solar de 10kVA em Talatona"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Categoria de Serviço *</label>
                    <select
                      value={createForm.category}
                      onChange={(e) => setCreateForm({ ...createForm, category: e.target.value as ConnectServiceCategory })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-bold"
                    >
                      <option value="solar">Energia Solar</option>
                      <option value="cctv">CCTV & Segurança</option>
                      <option value="canalizacao">Canalização</option>
                      <option value="construcao_civil">Construção Civil</option>
                      <option value="eletricidade">Eletricidade</option>
                      <option value="outros">Outros Serviços</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Valor Estimado (Kz)</label>
                    <input
                      type="number"
                      value={createForm.estimatedValue}
                      onChange={(e) => setCreateForm({ ...createForm, estimatedValue: e.target.value })}
                      placeholder="Ex: 2500000"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Nome do Cliente *</label>
                    <input
                      type="text"
                      required
                      value={createForm.clientNome}
                      onChange={(e) => setCreateForm({ ...createForm, clientNome: e.target.value })}
                      placeholder="Ex: António Manuel"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Telefone do Cliente *</label>
                    <input
                      type="text"
                      required
                      value={createForm.clientTelefone}
                      onChange={(e) => setCreateForm({ ...createForm, clientTelefone: e.target.value })}
                      placeholder="Ex: 923 111 222"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Email (Opcional)</label>
                    <input
                      type="email"
                      value={createForm.clientEmail}
                      onChange={(e) => setCreateForm({ ...createForm, clientEmail: e.target.value })}
                      placeholder="cliente@gmail.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Localização</label>
                    <input
                      type="text"
                      value={createForm.clientLocalizacao}
                      onChange={(e) => setCreateForm({ ...createForm, clientLocalizacao: e.target.value })}
                      placeholder="Ex: Luanda, Viana"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="pt-3 flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreateModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold shadow-md"
                  >
                    Guardar Lead
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: Encaminhar Lead a Parceiro */}
      <AnimatePresence>
        {forwardModalLead && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div onClick={() => setForwardModalLead(null)} className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" />
            <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-base">
                  <Send className="w-5 h-5 text-cyan-500" />
                  <span>Encaminhar Lead a Parceiro</span>
                </div>
                <button onClick={() => setForwardModalLead(null)} className="text-slate-400 hover:text-white">
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleConfirmForward} className="space-y-4 text-xs">
                <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1">
                  <p className="font-bold text-slate-900 dark:text-white text-sm">{forwardModalLead.title}</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Cliente: <strong>{forwardModalLead.clientInfo?.nome}</strong> ({forwardModalLead.clientInfo?.telefone})
                  </p>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Selecione o Parceiro Credenciado Ativo *
                  </label>
                  {activePartners.length === 0 ? (
                    <p className="text-red-500 font-bold p-2 bg-red-500/10 rounded-xl text-center">
                      Nenhum parceiro ativo disponível. Ative um parceiro no separador "Rede de Parceiros" primeiro.
                    </p>
                  ) : (
                    <select
                      value={selectedPartnerId}
                      onChange={(e) => setSelectedPartnerId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-bold"
                    >
                      {activePartners.map((p) => {
                        const matchesCat = p.categories && p.categories.includes(forwardModalLead.category);
                        return (
                          <option key={p.id} value={p.id}>
                            {p.companyName} — {getLeadCommissionRate(p)}% comissão {matchesCat ? "★ (Recomendado para esta categoria)" : ""}
                          </option>
                        );
                      })}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Valor Estimado do Negócio (Kz)
                  </label>
                  <input
                    type="number"
                    value={forwardValue}
                    onChange={(e) => setForwardValue(e.target.value)}
                    placeholder="Ex: 1500000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono font-bold"
                  />
                </div>

                {/* Live Commission Calculation */}
                {selectedPartnerId && (
                  <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl space-y-1">
                    {(() => {
                      const p = activePartners.find((part) => part.id === selectedPartnerId);
                      const rate = p?.commissionRate || 0;
                      const val = Number(forwardValue) || 0;
                      const comm = calculateCommission(val, rate);
                      return (
                        <>
                          <div className="flex items-center justify-between font-bold text-indigo-700 dark:text-indigo-300 text-xs">
                            <span>Comissão Estimada Devida à Ama Tec ({rate}%):</span>
                            <span className="text-sm font-black">{comm.toLocaleString("pt-AO")} Kz</span>
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            Ao confirmar, o lead passa a "Encaminhado" e um registo de comissão pendente será gerado.
                          </p>
                        </>
                      );
                    })()}
                  </div>
                )}

                <div className="pt-2 flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setForwardModalLead(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={activePartners.length === 0}
                    className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold shadow-md disabled:opacity-50"
                  >
                    Confirmar Encaminhamento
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
