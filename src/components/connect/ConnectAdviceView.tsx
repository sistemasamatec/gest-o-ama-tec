import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  HelpCircle,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  MessageCircle,
  Send,
  Sparkles,
  User,
  Phone,
  Tag,
  DollarSign,
  Briefcase,
  Layers,
  Edit3,
  X,
  Check,
  AlertCircle,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  Building
} from "lucide-react";
import { db, auth } from "../../firebase";
import {
  collection,
  query,
  onSnapshot,
  doc,
  updateDoc,
  serverTimestamp,
  orderBy
} from "firebase/firestore";
import { ConnectAdviceRequest, ConnectAdviceStatus, AppUser } from "../../types";
import { WHATSAPP_SERVICOS_DISPLAY } from "../../config/whatsapp";
import { safeOpen } from "../../lib/utils";

interface ConnectAdviceViewProps {
  currentUserData?: AppUser | null;
}

export function ConnectAdviceView({ currentUserData }: ConnectAdviceViewProps) {
  const [requests, setRequests] = useState<ConnectAdviceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"todos" | ConnectAdviceStatus>("todos");
  const [searchTerm, setSearchTerm] = useState("");

  // Modal de edição / resposta do staff
  const [selectedRequest, setSelectedRequest] = useState<ConnectAdviceRequest | null>(null);
  const [responseText, setResponseText] = useState("");
  const [newStatus, setNewStatus] = useState<ConnectAdviceStatus>("respondido");
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    const q = query(
      collection(db, "connect_advice_requests"),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: ConnectAdviceRequest[] = [];
        snapshot.forEach((docSnap) => {
          items.push({ id: docSnap.id, ...docSnap.data() } as ConnectAdviceRequest);
        });
        setRequests(items);
        setLoading(false);
      },
      (error) => {
        console.error("Erro ao carregar pedidos de opinião (staff):", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const openResponseModal = (req: ConnectAdviceRequest) => {
    setSelectedRequest(req);
    setResponseText(req.staffResponse || "");
    setNewStatus(req.status === "pendente" ? "respondido" : req.status);
    setSaveSuccess(false);
    setSaveError("");
  };

  const handleSaveResponse = async () => {
    if (!selectedRequest) return;
    if (!responseText.trim() && newStatus === "respondido") {
      setSaveError("Por favor escreva o parecer técnico antes de marcar como respondido.");
      return;
    }

    setSaving(true);
    setSaveError("");
    try {
      const staffName = currentUserData?.name || auth.currentUser?.email || "Equipa Técnica Ama Tec 365";
      const staffId = auth.currentUser?.uid || "staff";

      const docRef = doc(db, "connect_advice_requests", selectedRequest.id);
      await updateDoc(docRef, {
        staffResponse: responseText.trim(),
        status: newStatus,
        staffId: staffId,
        staffName: staffName,
        respondedAt: serverTimestamp(),
      });

      setSaveSuccess(true);
      setTimeout(() => {
        setSelectedRequest(null);
        setSaveSuccess(false);
      }, 1000);
    } catch (err: any) {
      console.error("Erro ao salvar parecer técnico:", err);
      setSaveError(err?.message || "Erro ao salvar parecer. Verifique as permissões de staff.");
    } finally {
      setSaving(false);
    }
  };

  const handleSendResponseWhatsApp = (req: ConnectAdviceRequest, customResponse?: string) => {
    const rawPhone = req.clientPhone || "";
    const cleanPhone = rawPhone.replace(/\D/g, "");
    if (!cleanPhone) {
      toast.error("Número de telefone do cliente não disponível.");
      return;
    }

    const phoneForUrl = cleanPhone.startsWith("244") ? cleanPhone : `244${cleanPhone}`;
    const textToSend = customResponse || req.staffResponse || responseText;

    const message = `Olá *${req.clientName || "Estimado(a) Cliente"}*! 👋\n\nA equipa técnica da *Ama Tec 365* analisou o seu pedido de opinião sobre o equipamento:\n\n💻 *Equipamento em Avaliação:* ${req.equipmentOfInterest}\n🎯 *Uso Pretendido:* ${req.intendedUse}\n\n📋 *PARECER TÉCNICO & RECOMENDAÇÃO DA AMA TEC:*\n${textToSend}\n\nSe precisar de mais detalhes ou esclarecimentos adicionais, estamos à sua inteira disposição!\n\n_AmaTec 365 — Soluções Tecnológicas & Consultoria de Engenharia_`;

    const url = `https://wa.me/${phoneForUrl}?text=${encodeURIComponent(message)}`;
    safeOpen(url, "_blank");
  };

  // Contadores
  const countPendente = requests.filter((r) => r.status === "pendente").length;
  const countRespondido = requests.filter((r) => r.status === "respondido").length;
  const countFechado = requests.filter((r) => r.status === "fechado").length;

  const filteredRequests = requests.filter((req) => {
    if (filterStatus !== "todos" && req.status !== filterStatus) return false;
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      const matchEq = req.equipmentOfInterest?.toLowerCase().includes(term);
      const matchUse = req.intendedUse?.toLowerCase().includes(term);
      const matchName = req.clientName?.toLowerCase().includes(term);
      const matchPhone = req.clientPhone?.toLowerCase().includes(term);
      const matchBrand = req.preferredBrand?.toLowerCase().includes(term);
      return matchEq || matchUse || matchName || matchPhone || matchBrand;
    }
    return true;
  });

  return (
    <div id="connect-advice-view" className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-gradient-to-r from-amber-900/90 via-orange-900/80 to-slate-900 border border-amber-500/30 text-white shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
            <HelpCircle size={15} />
            <span>Ama Tec Connect • Consultoria & Pré-Compra</span>
          </div>
          <h2 className="text-xl font-black tracking-tight">
            Pedidos de Opinião Técnica de Clientes 💡
          </h2>
          <p className="text-xs text-amber-100/80 max-w-2xl leading-relaxed">
            Avaliações e consultorias submetidas por clientes no Portal. Este canal serve para aconselhamento técnico de equipamentos externos (não são cotações de venda da Ama Tec).
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-4 py-2 rounded-2xl bg-amber-500/20 border border-amber-400/30 text-amber-200 text-xs font-bold flex items-center gap-2">
            <Clock size={16} />
            <span>{countPendente} Pendente(s)</span>
          </div>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total de Pedidos
            </span>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {requests.length}
            </h3>
          </div>
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            <HelpCircle size={22} />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
              Pendentes de Parecer
            </span>
            <h3 className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
              {countPendente}
            </h3>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
            <Clock size={22} />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              Pareceres Respondidos
            </span>
            <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {countRespondido}
            </h3>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 size={22} />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar">
          <button
            onClick={() => setFilterStatus("todos")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              filterStatus === "todos"
                ? "bg-amber-500 text-white shadow-xs"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            Todos ({requests.length})
          </button>

          <button
            onClick={() => setFilterStatus("pendente")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              filterStatus === "pendente"
                ? "bg-amber-500 text-white shadow-xs"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            Pendentes ({countPendente})
          </button>

          <button
            onClick={() => setFilterStatus("respondido")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              filterStatus === "respondido"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            Respondidos ({countRespondido})
          </button>

          <button
            onClick={() => setFilterStatus("fechado")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              filterStatus === "fechado"
                ? "bg-slate-700 text-white shadow-xs"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            Fechados ({countFechado})
          </button>
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Pesquisar por equipamento, cliente..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium dark:text-white outline-none focus:border-amber-500 transition-all placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* Requests List */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
          <Clock className="animate-spin" size={18} />
          <span>A carregar pedidos de opinião...</span>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-2">
          <HelpCircle className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto" />
          <h4 className="font-bold text-sm text-slate-700 dark:text-slate-300">
            Nenhum pedido de opinião encontrado
          </h4>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {searchTerm
              ? "Não foram encontrados registos correspondentes à pesquisa."
              : "Ainda não existem pedidos de consultoria submetidos nesta categoria."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRequests.map((req) => {
            const formattedDate = req.createdAt?.toDate
              ? req.createdAt.toDate().toLocaleDateString("pt-PT", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "Recente";

            return (
              <div
                key={req.id}
                className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-md transition-all space-y-4"
              >
                {/* Header: Title and Status */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider bg-amber-50 dark:bg-amber-950/60 px-2.5 py-0.5 rounded-md border border-amber-200/50 dark:border-amber-800/50">
                        Consultoria Técnica
                      </span>
                      <span className="text-[11px] text-slate-400">
                        • {formattedDate}
                      </span>
                    </div>

                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      {req.equipmentOfInterest}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {req.status === "pendente" && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        <Clock size={13} />
                        Pendente de Parecer
                      </span>
                    )}
                    {req.status === "respondido" && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        <CheckCircle2 size={13} />
                        Respondido
                      </span>
                    )}
                    {req.status === "fechado" && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        Fechado
                      </span>
                    )}
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-2 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                      <Briefcase size={12} className="text-amber-500" />
                      <span>Uso Pretendido pelo Cliente</span>
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                      {req.intendedUse}
                    </p>
                  </div>

                  <div className="space-y-2 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                      <User size={12} className="text-amber-500" />
                      <span>Dados do Solicitante</span>
                    </div>
                    <div className="space-y-1 text-slate-700 dark:text-slate-300">
                      <p><strong>Nome:</strong> {req.clientName || "Não especificado"}</p>
                      <p><strong>Contacto:</strong> {req.clientPhone || "Não especificado"}</p>
                      {req.budget && <p><strong>Orçamento:</strong> {req.budget.toLocaleString("pt-PT")} Kz</p>}
                      {req.preferredBrand && <p><strong>Marca de Preferência:</strong> {req.preferredBrand}</p>}
                    </div>
                  </div>
                </div>

                {/* Parecer Técnico Emitido (se houver) */}
                {req.staffResponse && (
                  <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 space-y-2">
                    <div className="flex items-center justify-between text-xs font-black text-amber-900 dark:text-amber-300 uppercase tracking-tight">
                      <div className="flex items-center gap-2">
                        <Sparkles size={14} className="text-amber-500" />
                        <span>Parecer Técnico Ama Tec Registado</span>
                        {req.staffName && (
                          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                            (por {req.staffName})
                          </span>
                        )}
                      </div>
                      {req.clientPhone && (
                        <button
                          onClick={() => handleSendResponseWhatsApp(req)}
                          className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition-all flex items-center gap-1.5 shadow-xs"
                        >
                          <MessageCircle size={13} />
                          <span>Reenviar WhatsApp</span>
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {req.staffResponse}
                    </p>
                  </div>
                )}

                {/* Actions Footer */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {req.clientPhone && (
                    <button
                      onClick={() => handleSendResponseWhatsApp(req)}
                      className="px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-bold text-xs transition-all flex items-center gap-1.5"
                    >
                      <MessageCircle size={14} />
                      <span>Abrir WhatsApp do Cliente</span>
                    </button>
                  )}

                  <button
                    onClick={() => openResponseModal(req)}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5"
                  >
                    <Edit3 size={14} />
                    <span>{req.staffResponse ? "Editar Parecer" : "Emitir Parecer Técnico"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Resposta / Parecer do Staff */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="space-y-1">
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                  Consultoria Ama Tec 365
                </span>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  Emitir Parecer Técnico de Compra
                </h3>
              </div>
              <button
                onClick={() => setSelectedRequest(null)}
                className="p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
              >
                <X size={20} />
              </button>
            </div>

            {/* Resumo do Pedido do Cliente */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Equipamento:</span>
                <strong className="text-slate-900 dark:text-white">{selectedRequest.equipmentOfInterest}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Uso Pretendido:</span>
                <span className="text-slate-700 dark:text-slate-300 font-medium">{selectedRequest.intendedUse}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Cliente:</span>
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  {selectedRequest.clientName} ({selectedRequest.clientPhone})
                </span>
              </div>
              {selectedRequest.budget && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Orçamento:</span>
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {selectedRequest.budget.toLocaleString("pt-PT")} Kz
                  </span>
                </div>
              )}
            </div>

            {/* Sugestões Rápidas de Modelos de Resposta */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Modelos Rápidos de Resposta (Clique para Inserir):
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setResponseText(
                      `✅ EQUIPAMENTO RECOMENDADO!\n\nApós análise técnica da nossa equipa, o modelo cumpre perfeitamente os requisitos para ${selectedRequest.intendedUse}.\n\n• Prós: Excelente desempenho do processador, boa refrigeração e fiabilidade.\n• Ponto de Atenção: Verifique a saúde da bateria e garantia do vendedor.\n\nPode avançar com a compra com confiança!`
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold transition-all"
                >
                  + Recomendado
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setResponseText(
                      `⚠️ ATENÇÃO ÀS ESPECIFICAÇÕES!\n\nO equipamento em causa tem limitações para ${selectedRequest.intendedUse}.\n\n• Limitações Identificadas: Pouca memória RAM (recomendamos mínimo de 16GB) e armazenamento que pode esgotar rapidamente.\n• Recomendação: Se comprar, considere um upgrade imediato de RAM ou procure um modelo com processador mais recente.`
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[11px] font-bold transition-all"
                >
                  + Com Ressalvas / Upgrades
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setResponseText(
                      `❌ NÃO RECOMENDAMOS PARA ESTA FINALIDADE.\n\nPara as tarefas que pretende realizar (${selectedRequest.intendedUse}), este equipamento sofrerá com sobreaquecimento e lentidão significativa.\n\n• Alternativa Sugerida: Recomendamos focar em processadores da geração seguinte ou linhas profissionais que oferecem melhor durabilidade e facilidade de reparação futura em Angola.`
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-[11px] font-bold transition-all"
                >
                  + Não Recomendado
                </button>
              </div>
            </div>

            {/* Campo do Parecer Técnico */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-500" />
                <span>Parecer Técnico & Recomendações da Ama Tec *</span>
              </label>
              <textarea
                rows={6}
                value={responseText}
                onChange={(e) => setResponseText(e.target.value)}
                placeholder="Escreva aqui a avaliação técnica detalhada, prós, contras, componentes a verificar e a recomendação final ao cliente..."
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-medium dark:text-white outline-none focus:border-amber-500 transition-all placeholder:text-slate-400 custom-scrollbar leading-relaxed"
              />
            </div>

            {/* Seletor de Estado */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Estado do Pedido:
              </label>
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setNewStatus("pendente")}
                  className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                    newStatus === "pendente"
                      ? "bg-amber-500 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                  }`}
                >
                  Pendente
                </button>

                <button
                  type="button"
                  onClick={() => setNewStatus("respondido")}
                  className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                    newStatus === "respondido"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                  }`}
                >
                  Respondido
                </button>

                <button
                  type="button"
                  onClick={() => setNewStatus("fechado")}
                  className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                    newStatus === "fechado"
                      ? "bg-slate-700 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                  }`}
                >
                  Fechado
                </button>
              </div>
            </div>

            {saveError && (
              <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl flex items-center gap-3 text-red-600 dark:text-red-400 text-xs">
                <AlertCircle size={18} className="shrink-0" />
                <span className="font-semibold">{saveError}</span>
              </div>
            )}

            {saveSuccess && (
              <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center gap-3 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
                <CheckCircle2 size={18} className="shrink-0" />
                <span>Parecer gravado com sucesso!</span>
              </div>
            )}

            {/* Modal Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              {selectedRequest.clientPhone && (
                <button
                  type="button"
                  onClick={() => handleSendResponseWhatsApp(selectedRequest, responseText)}
                  disabled={!responseText.trim()}
                  className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-2"
                >
                  <MessageCircle size={16} />
                  <span>Enviar Parecer via WhatsApp</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveResponse}
                disabled={saving}
                className="px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-black text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving ? <Clock className="animate-spin" size={16} /> : <Check size={16} />}
                <span>Gravar Parecer</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
