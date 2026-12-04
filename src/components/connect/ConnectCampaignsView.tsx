import React, { useState, useEffect, useMemo } from "react";
import {
  Megaphone,
  Plus,
  Search,
  Eye,
  MousePointerClick,
  TrendingUp,
  ShoppingBag,
  Target,
  Calendar,
  Building2,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  Trash2,
  Edit2,
  RefreshCw,
  Sparkles,
  Layers,
  ArrowUpRight,
  Filter,
  User,
  Phone,
  Tag,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "../../firebase";
import {
  ConnectCampaign,
  ConnectPartner,
  ConnectServiceCategory,
  ConnectCampaignStatus,
  ClientRequest,
  ConnectLead,
  AppUser,
} from "../../types";
import { countAttributedOrders } from "../../lib/connectAnalytics";

interface ConnectCampaignsViewProps {
  currentUserData?: AppUser | null;
}

const SERVICE_CATEGORIES: { id: ConnectServiceCategory; label: string }[] = [
  { id: "solar", label: "Energia Solar & Inversores" },
  { id: "cctv", label: "CCTV & Segurança Eletrónica" },
  { id: "eletricidade", label: "Eletricidade Industrial & Residencial" },
  { id: "canalizacao", label: "Canalização & Hidráulica" },
  { id: "construcao_civil", label: "Construção Civil & Remodelações" },
  { id: "outros", label: "Outros Serviços Especializados" },
];

export function ConnectCampaignsView({ currentUserData }: ConnectCampaignsViewProps) {
  const [campaigns, setCampaigns] = useState<ConnectCampaign[]>([]);
  const [partners, setPartners] = useState<ConnectPartner[]>([]);
  const [clientRequests, setClientRequests] = useState<ClientRequest[]>([]);
  const [connectLeads, setConnectLeads] = useState<ConnectLead[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [categoryFilter, setCategoryFilter] = useState<string>("todas");

  // Modais
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [inspectCampaign, setInspectCampaign] = useState<ConnectCampaign | null>(null);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Form State
  const [formTitle, setFormTitle] = useState("");
  const [formPartnerId, setFormPartnerId] = useState("");
  const [formCategory, setFormCategory] = useState<ConnectServiceCategory>("solar");
  const [formBannerUrl, setFormBannerUrl] = useState("");
  const [formStartDate, setFormStartDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [formEndDate, setFormEndDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [formStatus, setFormStatus] = useState<ConnectCampaignStatus>("ativa");
  const [submitting, setSubmitting] = useState(false);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // 1. Escutar Campanhas em tempo real
  useEffect(() => {
    const q = query(collection(db, "connect_campaigns"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: ConnectCampaign[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as ConnectCampaign[];
        setCampaigns(list);
        setLoading(false);
      },
      (err) => {
        console.warn("Aviso ao carregar campanhas:", err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // 2. Escutar Parceiros
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "connect_partners"),
      (snapshot) => {
        const list: ConnectPartner[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as ConnectPartner[];
        setPartners(list);
      },
      (err) => {
        console.warn("Aviso ao carregar parceiros:", err);
      }
    );
    return () => unsub();
  }, []);

  // 3. Escutar Pedidos de Cliente (client_requests) para atribuição
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "client_requests"),
      (snapshot) => {
        const list: ClientRequest[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as ClientRequest[];
        setClientRequests(list);
      },
      (err) => {
        console.warn("Aviso ao carregar client_requests:", err);
      }
    );
    return () => unsub();
  }, []);

  // 4. Escutar Leads (connect_leads) para atribuição
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "connect_leads"),
      (snapshot) => {
        const list: ConnectLead[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as ConnectLead[];
        setConnectLeads(list);
      },
      (err) => {
        console.warn("Aviso ao carregar connect_leads:", err);
      }
    );
    return () => unsub();
  }, []);

  // Mapa de parceiros por ID
  const partnersMap = useMemo(() => {
    const map = new Map<string, ConnectPartner>();
    partners.forEach((p) => map.set(p.id, p));
    return map;
  }, [partners]);

  // Campanhas enriquecidas com métricas de atribuição
  const campaignsWithMetrics = useMemo(() => {
    return campaigns.map((camp) => {
      const impressions = camp.impressionsCount || 0;
      const clicks = camp.clicksCount || 0;
      const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;

      const { clientRequestsCount, leadsCount, totalOrders } = countAttributedOrders(
        camp.id,
        clientRequests,
        connectLeads
      );

      const conversionRate = clicks > 0 ? (totalOrders / clicks) * 100 : 0;

      return {
        ...camp,
        impressions,
        clicks,
        ctr,
        clientRequestsCount,
        leadsCount,
        totalOrders,
        conversionRate,
      };
    });
  }, [campaigns, clientRequests, connectLeads]);

  // Métricas Totais Globais
  const globalMetrics = useMemo(() => {
    let totalImpressions = 0;
    let totalClicks = 0;
    let totalOrders = 0;
    let activeCount = 0;

    campaignsWithMetrics.forEach((c) => {
      totalImpressions += c.impressions;
      totalClicks += c.clicks;
      totalOrders += c.totalOrders;
      if (c.status === "ativa") activeCount++;
    });

    const avgCtr = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0;
    const globalConversion = totalClicks > 0 ? (totalOrders / totalClicks) * 100 : 0;

    return {
      totalCampaigns: campaigns.length,
      activeCount,
      totalImpressions,
      totalClicks,
      avgCtr,
      totalOrders,
      globalConversion,
    };
  }, [campaignsWithMetrics, campaigns.length]);

  // Filtragem
  const filteredCampaigns = useMemo(() => {
    return campaignsWithMetrics.filter((camp) => {
      const partner = partnersMap.get(camp.partnerId);
      const partnerName = partner?.companyName || partner?.name || "";
      const searchMatch =
        searchTerm === "" ||
        camp.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        partnerName.toLowerCase().includes(searchTerm.toLowerCase());

      const statusMatch = statusFilter === "todos" || camp.status === statusFilter;
      const catMatch = categoryFilter === "todas" || camp.targetCategory === categoryFilter;

      return searchMatch && statusMatch && catMatch;
    });
  }, [campaignsWithMetrics, searchTerm, statusFilter, categoryFilter, partnersMap]);

  // Criar Campanha
  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showToast("Introduza o título da campanha", "error");
      return;
    }

    setSubmitting(true);
    try {
      const selectedPartner = partners.find((p) => p.id === formPartnerId);
      const isPartnerCampaign = formPartnerId && formPartnerId !== "direto_amatec";
      // Falha fechada (Fail-closed): Se for parceiro e não tiver status comprovado, define como 'atrasado' (oculto por omissão)
      const resolvedPaymentStatus = isPartnerCampaign
        ? (selectedPartner?.currentPaymentStatus || "atrasado")
        : "em_dia";

      const newCampData = {
        title: formTitle.trim(),
        partnerId: formPartnerId || (partners[0]?.id || "direto_amatec"),
        partnerPaymentStatus: resolvedPaymentStatus,
        targetCategory: formCategory,
        bannerUrl: formBannerUrl.trim() || "",
        startDate: Timestamp.fromDate(new Date(formStartDate)),
        endDate: Timestamp.fromDate(new Date(formEndDate)),
        impressionsCount: 0,
        clicksCount: 0,
        status: formStatus,
        createdAt: Timestamp.now(),
      };

      await addDoc(collection(db, "connect_campaigns"), newCampData);
      showToast("Campanha publicitária criada com sucesso!");
      setIsCreateModalOpen(false);
      setFormTitle("");
      setFormBannerUrl("");
    } catch (err: any) {
      console.error("Erro ao criar campanha:", err);
      showToast("Falha ao registar campanha no Firestore", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Alterar Status
  const handleToggleStatus = async (camp: ConnectCampaign, newStatus: ConnectCampaignStatus) => {
    try {
      await updateDoc(doc(db, "connect_campaigns", camp.id), {
        status: newStatus,
      });
      showToast(`Estado da campanha alterado para ${newStatus}.`);
    } catch (err) {
      console.error("Erro ao atualizar estado da campanha:", err);
      showToast("Erro ao atualizar estado", "error");
    }
  };

  // Excluir Campanha
  const handleDeleteCampaign = async (campId: string) => {
    if (!window.confirm("Tem a certeza que deseja remover esta campanha?")) return;
    try {
      await deleteDoc(doc(db, "connect_campaigns", campId));
      showToast("Campanha removida com sucesso.");
    } catch (err) {
      console.error("Erro ao remover campanha:", err);
      showToast("Erro ao remover campanha", "error");
    }
  };

  // Documentos atribuídos para inspeção detalhada
  const attributedItemsForInspect = useMemo(() => {
    if (!inspectCampaign) return { requests: [], leads: [] };
    const requests = clientRequests.filter((r) => r.sourceCampaignId === inspectCampaign.id);
    const leads = connectLeads.filter((l) => l.sourceCampaignId === inspectCampaign.id);
    return { requests, leads };
  }, [inspectCampaign, clientRequests, connectLeads]);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-5 right-5 z-[99999] px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-3 text-sm font-semibold ${
              toastMessage.type === "success"
                ? "bg-emerald-950/90 text-emerald-300 border-emerald-500/40 backdrop-blur-md"
                : "bg-rose-950/90 text-rose-300 border-rose-500/40 backdrop-blur-md"
            }`}
          >
            {toastMessage.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-400" />
            )}
            <span>{toastMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Banner & Global Metrics */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white border border-slate-700/50 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-bold border border-cyan-500/30">
              <Megaphone className="w-3.5 h-3.5" />
              <span>Ama Tec 365 — Atribuição & Campanhas</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Gestão de Campanhas & Conversões
            </h2>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Monitore o desempenho de anúncios, cliques, CTR e rastreie exatamente quais{" "}
              <strong className="text-cyan-300 font-bold">pedidos e leads</strong> foram gerados por cada campanha
              através de atribuição em sessão (24h).
            </p>
          </div>

          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/20 transition-all active:scale-95 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Campanha</span>
          </button>
        </div>

        {/* Top KPI Cards Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-6 pt-6 border-t border-slate-700/50">
          <div className="bg-slate-800/60 backdrop-blur-md rounded-2xl p-4 border border-slate-700/40">
            <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-1">
              <span>Campanhas Ativas</span>
              <Megaphone className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-2xl font-black text-white">
              {globalMetrics.activeCount}{" "}
              <span className="text-xs font-normal text-slate-400">/ {globalMetrics.totalCampaigns}</span>
            </div>
          </div>

          <div className="bg-slate-800/60 backdrop-blur-md rounded-2xl p-4 border border-slate-700/40">
            <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-1">
              <span>Impressões</span>
              <Eye className="w-4 h-4 text-sky-400" />
            </div>
            <div className="text-2xl font-black text-sky-300">
              {globalMetrics.totalImpressions.toLocaleString()}
            </div>
          </div>

          <div className="bg-slate-800/60 backdrop-blur-md rounded-2xl p-4 border border-slate-700/40">
            <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-1">
              <span>Cliques</span>
              <MousePointerClick className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-black text-amber-300">
              {globalMetrics.totalClicks.toLocaleString()}
            </div>
          </div>

          <div className="bg-slate-800/60 backdrop-blur-md rounded-2xl p-4 border border-slate-700/40">
            <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-1">
              <span>CTR Médio</span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black text-emerald-300">
              {globalMetrics.avgCtr.toFixed(1)}%
            </div>
          </div>

          <div className="bg-cyan-950/40 backdrop-blur-md rounded-2xl p-4 border border-cyan-500/40 col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between text-cyan-300 text-xs font-semibold mb-1">
              <span>Pedidos Gerados</span>
              <ShoppingBag className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-2xl font-black text-cyan-200">
              {globalMetrics.totalOrders}{" "}
              <span className="text-xs font-normal text-cyan-400/80">({globalMetrics.globalConversion.toFixed(1)}% conv)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Pesquisar por título de campanha ou parceiro..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold focus:outline-none"
          >
            <option value="todos">Todos os Estados</option>
            <option value="ativa">Ativas</option>
            <option value="rascunho">Rascunho</option>
            <option value="expirada">Expiradas</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold focus:outline-none"
          >
            <option value="todas">Todas as Categorias</option>
            {SERVICE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Campaigns Table / Cards */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-cyan-500" />
            <p className="text-xs">A carregar campanhas publicitárias...</p>
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center mx-auto border border-cyan-500/20">
              <Megaphone className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Nenhuma campanha encontrada</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Crie uma nova campanha para divulgar serviços dos parceiros ou produtos e acompanhar pedidos gerados.
            </p>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs hover:bg-cyan-400 transition-all inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Criar Primeira Campanha</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 px-4">Campanha & Categoria</th>
                  <th className="py-3.5 px-4">Parceiro</th>
                  <th className="py-3.5 px-4">Estado</th>
                  <th className="py-3.5 px-4 text-center">Impressões</th>
                  <th className="py-3.5 px-4 text-center">Cliques</th>
                  <th className="py-3.5 px-4 text-center">CTR</th>
                  <th className="py-3.5 px-4 text-center bg-cyan-500/5 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-black">
                    Pedidos Gerados
                  </th>
                  <th className="py-3.5 px-4 text-center">Conv. %</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCampaigns.map((camp) => {
                  const partner = partnersMap.get(camp.partnerId);
                  const catLabel =
                    SERVICE_CATEGORIES.find((c) => c.id === camp.targetCategory)?.label ||
                    camp.targetCategory;

                  return (
                    <tr
                      key={camp.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors group"
                    >
                      {/* Campanha */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {camp.bannerUrl ? (
                            <img
                              src={camp.bannerUrl}
                              alt={camp.title}
                              className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0 border border-cyan-500/20">
                              <Megaphone className="w-5 h-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-white truncate max-w-xs sm:max-w-sm">
                              {camp.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                              <Tag className="w-3 h-3 text-cyan-500" />
                              <span>{catLabel}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Parceiro */}
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {partner?.companyName || partner?.name || "Ama Tec Direto"}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {partner?.location ? `${partner.location}, Angola` : "Geral"}
                        </div>
                      </td>

                      {/* Estado */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            camp.status === "ativa"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                              : camp.status === "rascunho"
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                              : "bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              camp.status === "ativa"
                                ? "bg-emerald-500 animate-pulse"
                                : camp.status === "rascunho"
                                ? "bg-amber-500"
                                : "bg-slate-500"
                            }`}
                          />
                          {camp.status}
                        </span>
                      </td>

                      {/* Impressões */}
                      <td className="py-3.5 px-4 text-center font-bold text-slate-700 dark:text-slate-300">
                        {camp.impressions.toLocaleString()}
                      </td>

                      {/* Cliques */}
                      <td className="py-3.5 px-4 text-center font-bold text-amber-600 dark:text-amber-400">
                        {camp.clicks.toLocaleString()}
                      </td>

                      {/* CTR */}
                      <td className="py-3.5 px-4 text-center font-bold text-emerald-600 dark:text-emerald-400">
                        {camp.ctr.toFixed(1)}%
                      </td>

                      {/* Pedidos Gerados (Métrica Atribuição) */}
                      <td className="py-3.5 px-4 text-center bg-cyan-500/5 dark:bg-cyan-500/10">
                        <button
                          onClick={() => setInspectCampaign(camp)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-800 dark:text-cyan-200 font-black text-xs border border-cyan-500/30 transition-all hover:scale-105"
                          title="Clique para ver a lista de pedidos gerados por esta campanha"
                        >
                          <ShoppingBag className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                          <span>{camp.totalOrders}</span>
                          <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-normal">
                            ({camp.clientRequestsCount} req / {camp.leadsCount} lead)
                          </span>
                        </button>
                      </td>

                      {/* Conv. % */}
                      <td className="py-3.5 px-4 text-center font-bold text-slate-700 dark:text-slate-300">
                        {camp.conversionRate.toFixed(1)}%
                      </td>

                      {/* Ações */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {camp.status === "ativa" ? (
                            <button
                              onClick={() => handleToggleStatus(camp, "expirada")}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Pausar / Finalizar Campanha"
                            >
                              <Clock className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleToggleStatus(camp, "ativa")}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Ativar Campanha"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            onClick={() => setInspectCampaign(camp)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Ver Detalhes & Atribuições"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => handleDeleteCampaign(camp.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Eliminar Campanha"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* MODAL: Criar Nova Campanha */}
      <AnimatePresence>
        {isCreateModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center border border-cyan-500/20">
                    <Megaphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">Nova Campanha de Anúncio</h3>
                    <p className="text-xs text-slate-500">Configurar publicidade e rastreio de atribuição</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsCreateModalOpen(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateCampaign} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Título do Anúncio / Campanha *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Instalação Solar Residencial - Parceiro SunPower"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Parceiro Vinculado
                    </label>
                    <select
                      value={formPartnerId}
                      onChange={(e) => setFormPartnerId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
                    >
                      <option value="">Ama Tec Direto (Próprio)</option>
                      {partners.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.companyName || p.name} ({p.location || "Angola"})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Categoria Alvo
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as ConnectServiceCategory)}
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
                    >
                      {SERVICE_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    URL do Banner / Imagem (Opcional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://exemplo.com/banner-solar.jpg"
                    value={formBannerUrl}
                    onChange={(e) => setFormBannerUrl(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Data Início
                    </label>
                    <input
                      type="date"
                      value={formStartDate}
                      onChange={(e) => setFormStartDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Data Fim
                    </label>
                    <input
                      type="date"
                      value={formEndDate}
                      onChange={(e) => setFormEndDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Estado Inicial
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as ConnectCampaignStatus)}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="ativa">Ativa (Visível imediatamente)</option>
                    <option value="rascunho">Rascunho (Não visível)</option>
                  </select>
                </div>

                <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreateModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/20 transition-all disabled:opacity-50"
                  >
                    {submitting ? "A Gravar..." : "Criar Campanha"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: Inspecionar Pedidos & Leads Atribuídos */}
      <AnimatePresence>
        {inspectCampaign && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 max-w-2xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5 max-h-[85vh] flex flex-col"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center border border-cyan-500/20">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Pedidos & Leads Atribuídos
                    </h3>
                    <p className="text-xs text-slate-500 truncate max-w-md">
                      Campanha: <strong className="text-cyan-500">{inspectCampaign.title}</strong>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setInspectCampaign(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  ✕
                </button>
              </div>

              {/* Stats Bar inside Modal */}
              <div className="grid grid-cols-3 gap-3 shrink-0">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Total Pedidos</div>
                  <div className="text-xl font-black text-cyan-500">
                    {attributedItemsForInspect.requests.length + attributedItemsForInspect.leads.length}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Pedidos Portal</div>
                  <div className="text-xl font-black text-slate-800 dark:text-white">
                    {attributedItemsForInspect.requests.length}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Leads Públicos</div>
                  <div className="text-xl font-black text-slate-800 dark:text-white">
                    {attributedItemsForInspect.leads.length}
                  </div>
                </div>
              </div>

              {/* Scrollable list */}
              <div className="overflow-y-auto space-y-3 flex-1 custom-scrollbar pr-1">
                {attributedItemsForInspect.requests.length === 0 &&
                attributedItemsForInspect.leads.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 text-xs">
                    Nenhum pedido ou lead atribuído a esta campanha até ao momento.
                  </div>
                ) : (
                  <>
                    {attributedItemsForInspect.requests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400 font-bold text-[10px]">
                              Portal ({req.type})
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {req.contactInfo?.nome || "Cliente"}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {req.dadosServico?.descricaoProblema || req.dadosCompra?.produtoDesejado || "Pedido de serviço"}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            {req.status}
                          </span>
                          <div className="text-[10px] text-slate-400 mt-1">
                            {req.createdAt ? new Date(req.createdAt).toLocaleDateString("pt-PT") : "Recente"}
                          </div>
                        </div>
                      </div>
                    ))}

                    {attributedItemsForInspect.leads.map((lead) => (
                      <div
                        key={lead.id}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold text-[10px]">
                              Lead ({lead.origin})
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {lead.clientInfo?.nome || lead.title}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lead.title} • {lead.clientInfo?.localizacao || "Luanda"}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                            {lead.status}
                          </span>
                          <div className="text-[10px] text-slate-400 mt-1">
                            {lead.createdAt?.toDate ? lead.createdAt.toDate().toLocaleDateString("pt-PT") : "Recente"}
                          </div>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end shrink-0">
                <button
                  onClick={() => setInspectCampaign(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-200"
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
