import React, { useState, useEffect } from "react";
import {
  Sun,
  ShieldCheck,
  Droplets,
  Building2,
  Zap,
  HelpCircle,
  ShoppingBag,
  Wrench,
  CheckCircle2,
  ArrowLeft,
  Clock,
  Send,
  MapPin,
  User,
  Phone,
  Mail,
  AlertCircle,
  ExternalLink,
  Sparkles,
  Megaphone,
  MousePointerClick,
  Tag,
} from "lucide-react";
import { collection, addDoc, Timestamp, query, where, onSnapshot } from "firebase/firestore";
import { db } from "../../firebase";
import { ConnectServiceCategory, ConnectCampaign } from "../../types";
import { getConnectAttribution, recordCampaignEvent } from "../../lib/connectAnalytics";
import { EquipmentPurchaseForm } from "../portal/EquipmentPurchaseForm";

interface PublicConnectPageProps {
  onBack?: () => void;
  darkMode?: boolean;
}

const SERVICE_CATEGORIES: {
  id: ConnectServiceCategory;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  color: string;
}[] = [
  {
    id: "solar",
    label: "Energia Solar & Inversores",
    description: "Instalação de painéis solares, baterias de lítio e sistemas off-grid/hybrid",
    icon: Sun,
    color: "from-amber-500 to-orange-600",
  },
  {
    id: "cctv",
    label: "CCTV & Segurança Eletrónica",
    description: "Câmaras de vigilância, alarmes, controlo de acessos e cercas elétricas",
    icon: ShieldCheck,
    color: "from-blue-500 to-indigo-600",
  },
  {
    id: "eletricidade",
    label: "Eletricidade Industrial & Residencial",
    description: "Quadros elétricos, geradores, redes de alta/baixa tensão e certificações",
    icon: Zap,
    color: "from-yellow-400 to-amber-600",
  },
  {
    id: "canalizacao",
    label: "Canalização & Hidráulica",
    description: "Sistemas de bombagem de água, redes prediais e saneamento",
    icon: Droplets,
    color: "from-cyan-500 to-blue-600",
  },
  {
    id: "construcao_civil",
    label: "Construção Civil & Remodelações",
    description: "Obras, pinturas técnicas, estruturas metálicas e acabamentos",
    icon: Building2,
    color: "from-slate-600 to-slate-800",
  },
  {
    id: "outros",
    label: "Outros Serviços Especializados",
    description: "Outras especialidades técnicas prestadas por parceiros credenciados",
    icon: HelpCircle,
    color: "from-purple-500 to-indigo-700",
  },
];

export function PublicConnectPage({ onBack, darkMode = false }: PublicConnectPageProps) {
  const [activeTab, setActiveTab] = useState<"servicos" | "equipamento">("servicos");
  const [campaigns, setCampaigns] = useState<ConnectCampaign[]>([]);
  const [activeCampaignNotice, setActiveCampaignNotice] = useState<string | null>(null);

  // Lead Form State
  const [selectedCategory, setSelectedCategory] = useState<ConnectServiceCategory>("solar");
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [localizacao, setLocalizacao] = useState("");
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  // Escutar campanhas ativas e registar impressões
  useEffect(() => {
    const q = query(
      collection(db, "connect_campaigns"),
      where("status", "==", "ativa")
    );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list = (snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as ConnectCampaign[]).filter((camp) => {
          return !camp.partnerPaymentStatus || camp.partnerPaymentStatus === "em_dia";
        });
        setCampaigns(list);

        // Registar impressão para as campanhas exibidas
        list.forEach((camp) => {
          recordCampaignEvent(camp.id, "impression", "site_publico");
        });
      },
      (err) => {
        console.warn("Aviso ao carregar campanhas ativas:", err);
      }
    );

    return () => unsub();
  }, []);

  const handleCampaignClick = (camp: ConnectCampaign) => {
    // 1. Registar clique e gravar na sessão
    recordCampaignEvent(camp.id, "click", "site_publico");

    // 2. Se a campanha tiver categoria alvo, selecionar automaticamente
    if (camp.targetCategory && SERVICE_CATEGORIES.some((c) => c.id === camp.targetCategory)) {
      setSelectedCategory(camp.targetCategory);
      setActiveTab("servicos");
    }

    // 3. Notificar o utilizador que a campanha está vinculada
    setActiveCampaignNotice(`Campanha vinculada: "${camp.title}". O seu pedido será associado.`);
  };

  const handleSubmitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!nome.trim() || !telefone.trim()) {
      setError("Por favor preencha o seu nome e telefone de contacto.");
      return;
    }

    if (!localizacao.trim()) {
      setError("Por favor indique a localização onde o serviço será executado.");
      return;
    }

    setSubmitting(true);

    try {
      const categoryObj = SERVICE_CATEGORIES.find((c) => c.id === selectedCategory);
      const leadTitle = titulo.trim() || `Solicitação de ${categoryObj?.label || selectedCategory}`;

      const sourceCampaignId = getConnectAttribution();

      const newLeadData = {
        title: leadTitle,
        type: "servico_terceiro",
        category: selectedCategory,
        clientInfo: {
          nome: nome.trim(),
          telefone: telefone.trim(),
          email: email.trim() || undefined,
          localizacao: localizacao.trim(),
        },
        description: descricao.trim() || undefined,
        status: "novo",
        origin: "site_publico",
        sourceCampaignId: sourceCampaignId || null,
        createdAt: Timestamp.now(),
      };

      await addDoc(collection(db, "connect_leads"), newLeadData);

      // Send staff notification
      try {
        await addDoc(collection(db, "notifications"), {
          title: "Novo Lead no Ama Tec 365",
          message: `O visitante ${nome.trim()} solicitou o serviço (${categoryObj?.label}) em ${localizacao.trim()}.`,
          type: "connect_inquiry",
          targetRoles: ["admin", "gerente", "vendedor"],
          createdAt: new Date().toISOString(),
          read: false,
        });
      } catch (eNotif) {
        console.warn("Aviso ao criar notificação:", eNotif);
      }

      setSuccess(true);
      setSubmitting(false);
    } catch (err: any) {
      console.error("Erro ao submeter lead:", err);
      setError("Ocorreu um erro ao enviar o seu pedido. Por favor tente novamente.");
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSuccess(false);
    setError("");
    setTitulo("");
    setDescricao("");
    setLocalizacao("");
    setNome("");
    setTelefone("");
    setEmail("");
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Top Header Navigation */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={onBack || (() => (window.location.href = "/"))}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 shadow-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft size={16} />
            <span>Voltar ao Site Principal</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 text-white shadow-xs">
              <Wrench size={14} />
              <span>Serviços & Soluções</span>
            </span>

            <a
              id="link-marketplace-header"
              href="/mercado"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors border border-slate-200 dark:border-slate-700"
            >
              <ShoppingBag size={14} className="text-blue-600 dark:text-blue-400" />
              <span>Pracinha Ama Tec 365</span>
            </a>
          </div>
        </div>

        {/* Hero Section */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 p-8 sm:p-10 text-white shadow-xl border border-slate-800">
          <div className="absolute top-0 right-0 -translate-y-12 translate-x-12 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-blue-500/20 text-blue-300 border border-blue-400/30">
              <Sparkles size={14} />
              <span>Ama Tec 365</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Ama Tec 365 — Serviços & Soluções
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              O ecossistema oficial da Ama Tec para <strong className="text-white">Aquisição de Equipamentos</strong> e{" "}
              <strong className="text-white">Encaminhamento de Serviços Especializados</strong> junto da nossa rede de parceiros credenciados.
            </p>
            <p className="text-xs text-blue-300 font-medium tracking-wide">
              Uma necessidade. Uma solução.
            </p>
          </div>
        </div>

        {/* Campanhas & Banners Promocionais Ativos */}
        {campaigns.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1">
              <Megaphone className="w-4 h-4 text-cyan-500" />
              <span>Destaques & Oportunidades Parceiras</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {campaigns.slice(0, 2).map((camp) => (
                <div
                  key={camp.id}
                  onClick={() => handleCampaignClick(camp)}
                  className="group relative cursor-pointer overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 p-5 text-white border border-cyan-500/30 hover:border-cyan-400 shadow-md hover:shadow-cyan-500/10 transition-all active:scale-[0.99]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 flex-1">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                        <Sparkles className="w-3 h-3" /> Patrocinado
                      </span>
                      <h4 className="font-bold text-sm text-white group-hover:text-cyan-300 transition-colors">
                        {camp.title}
                      </h4>
                      <p className="text-xs text-slate-300">
                        Clique para solicitar cotação com condições especiais de parceiro.
                      </p>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center shrink-0 border border-cyan-500/30 group-hover:scale-110 transition-transform">
                      <MousePointerClick className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Notificação de Campanha Vinculada */}
        {activeCampaignNotice && (
          <div className="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-800 dark:text-cyan-200 text-xs font-semibold flex items-center justify-between gap-2 animate-fadeIn">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-500 shrink-0" />
              <span>{activeCampaignNotice}</span>
            </div>
            <button
              onClick={() => setActiveCampaignNotice(null)}
              className="text-cyan-500 hover:text-cyan-700 dark:hover:text-cyan-100 text-xs font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {/* Tab Switcher */}
        <div className="flex p-1.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs max-w-md mx-auto">
          <button
            onClick={() => setActiveTab("servicos")}
            className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === "servicos"
                ? "bg-blue-600 text-white shadow-md"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Wrench size={18} />
            <span>Encontrar Serviço</span>
          </button>
          <button
            onClick={() => setActiveTab("equipamento")}
            className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === "equipamento"
                ? "bg-blue-600 text-white shadow-md"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <ShoppingBag size={18} />
            <span>Comprar Equipamento</span>
          </button>
        </div>

        {/* TAB 1: ENCONTRAR SERVIÇO */}
        {activeTab === "servicos" && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-8">
            {success ? (
              <div className="text-center py-12 space-y-6 max-w-md mx-auto">
                <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 size={40} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-2xl font-black text-slate-900 dark:text-white">
                    Pedido Enviado com Sucesso!
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    O seu pedido de serviço foi registado na plataforma Ama Tec 365. A nossa equipa irá selecionar o parceiro credenciado mais adequado para a sua necessidade e entrará em contacto muito em breve.
                  </p>
                </div>
                <button
                  onClick={handleResetForm}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold text-sm shadow-md transition-all"
                >
                  Submeter Outro Pedido
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitLead} className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1">
                    1. Selecione a Categoria do Serviço
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                    Serviços executados por parceiros auditados e recomendados pela Ama Tec.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {SERVICE_CATEGORIES.map((cat) => {
                      const Icon = cat.icon;
                      const isSelected = selectedCategory === cat.id;

                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSelectedCategory(cat.id)}
                          className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                            isSelected
                              ? "border-blue-600 bg-blue-50/50 dark:bg-blue-950/30 ring-2 ring-blue-500/30"
                              : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-3">
                            <div className={`p-2.5 rounded-xl bg-gradient-to-br ${cat.color} text-white shadow-xs`}>
                              <Icon size={20} />
                            </div>
                            {isSelected && <CheckCircle2 size={18} className="text-blue-600 dark:text-blue-400" />}
                          </div>
                          <div>
                            <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-0.5">
                              {cat.label}
                            </h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                              {cat.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    2. Detalhes do Pedido & Localização
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Título ou Resumo do Pedido (Opcional)
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Instalação de sistema solar de 5kVA no Talatona"
                        value={titulo}
                        onChange={(e) => setTitulo(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:border-blue-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Localização / Província / Município *
                      </label>
                      <div className="relative">
                        <MapPin size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          required
                          placeholder="Ex: Luanda, Talatona (Condomínio X)"
                          value={localizacao}
                          onChange={(e) => setLocalizacao(e.target.value)}
                          className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Descrição Adicional do Pedido
                      </label>
                      <textarea
                        rows={3}
                        placeholder="Descreva o que necessita com maior detalhe (ex: especificações técnicas, prazos pretendidos)..."
                        value={descricao}
                        onChange={(e) => setDescricao(e.target.value)}
                        className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:border-blue-600 resize-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    3. Contacto do Solicitante
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Seu Nome Completo *
                      </label>
                      <div className="relative">
                        <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          required
                          placeholder="Ex: Manuel Antunes"
                          value={nome}
                          onChange={(e) => setNome(e.target.value)}
                          className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Telefone / WhatsApp *
                      </label>
                      <div className="relative">
                        <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          required
                          placeholder="Ex: 923 000 000"
                          value={telefone}
                          onChange={(e) => setTelefone(e.target.value)}
                          className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        E-mail (Opcional)
                      </label>
                      <div className="relative">
                        <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="email"
                          placeholder="cliente@exemplo.co.ao"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-xs font-bold flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-4 bg-blue-600 hover:bg-blue-700 active:scale-98 text-white rounded-2xl font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <Clock className="animate-spin" size={18} />
                  ) : (
                    <Send size={18} />
                  )}
                  <span>Enviar Pedido ao Ama Tec 365</span>
                </button>
              </form>
            )}
          </div>
        )}

        {/* TAB 2: COMPRAR EQUIPAMENTO */}
        {activeTab === "equipamento" && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-8">
            <EquipmentPurchaseForm
              onBack={() => setActiveTab("servicos")}
              onSuccess={() => {
                // Return to main after success
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
