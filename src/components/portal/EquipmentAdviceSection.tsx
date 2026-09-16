import React, { useState, useEffect } from "react";
import {
  HelpCircle,
  Send,
  MessageCircle,
  CheckCircle2,
  Clock,
  Sparkles,
  AlertCircle,
  Lightbulb,
  ArrowRight,
  ShieldCheck,
  Check,
  ChevronRight,
  User,
  Phone,
  Tag,
  DollarSign,
  Briefcase,
  Layers,
  Info
} from "lucide-react";
import { db, auth } from "../../firebase";
import {
  collection,
  addDoc,
  query,
  where,
  onSnapshot,
  orderBy,
  serverTimestamp
} from "firebase/firestore";
import { ConnectAdviceRequest, ConnectAdviceStatus } from "../../types";
import {
  WHATSAPP_SERVICOS,
  WHATSAPP_SERVICOS_DISPLAY,
  getWhatsAppServicosLink
} from "../../config/whatsapp";
import { safeOpen } from "../../lib/utils";

interface EquipmentAdviceSectionProps {
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  onSuccessBack?: () => void;
  onBack?: () => void;
}

export function EquipmentAdviceSection({
  clientId,
  clientName: initialName = "",
  clientPhone: initialPhone = "",
  onSuccessBack,
  onBack,
}: EquipmentAdviceSectionProps) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [equipmentOfInterest, setEquipmentOfInterest] = useState("");
  const [intendedUse, setIntendedUse] = useState("");
  const [budget, setBudget] = useState("");
  const [preferredBrand, setPreferredBrand] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submittedData, setSubmittedData] = useState<{
    id: string;
    equipment: string;
    intendedUse: string;
    budget: string;
    brand: string;
  } | null>(null);

  // Histórico de pedidos de opinião para o cliente autenticado / contacto
  const [myRequests, setMyRequests] = useState<ConnectAdviceRequest[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (initialName && !name) setName(initialName);
    if (initialPhone && !phone) setPhone(initialPhone);
  }, [initialName, initialPhone]);

  // Carregar pedidos anteriores se tiver clientId ou telefone
  useEffect(() => {
    const activeClientId = clientId || auth.currentUser?.uid;
    if (!activeClientId && !phone) {
      setMyRequests([]);
      return;
    }

    setLoadingHistory(true);
    let q;
    if (activeClientId) {
      q = query(
        collection(db, "connect_advice_requests"),
        where("clientId", "==", activeClientId)
      );
    } else {
      q = query(
        collection(db, "connect_advice_requests"),
        where("clientPhone", "==", phone.trim())
      );
    }

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: ConnectAdviceRequest[] = [];
        snapshot.forEach((docSnap) => {
          items.push({ id: docSnap.id, ...docSnap.data() } as ConnectAdviceRequest);
        });
        // Ordenar por data decrescente
        items.sort((a, b) => {
          const tA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
          const tB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
          return tB - tA;
        });
        setMyRequests(items);
        setLoadingHistory(false);
      },
      (err) => {
        console.warn("Erro ao escutar pedidos de opinião do cliente:", err);
        setLoadingHistory(false);
      }
    );

    return () => unsubscribe();
  }, [clientId, phone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Por favor, indique o seu nome.");
      return;
    }

    if (!phone.trim()) {
      setError("Por favor, indique o seu número de telemóvel / WhatsApp.");
      return;
    }

    if (!equipmentOfInterest.trim()) {
      setError("Indique qual equipamento está a pensar comprar.");
      return;
    }

    if (!intendedUse.trim()) {
      setError("Descreva para que finalidade ou tarefas vai utilizar o equipamento.");
      return;
    }

    setLoading(true);
    try {
      const activeClientId = clientId || auth.currentUser?.uid || null;
      const budgetNum = budget.replace(/\D/g, "") ? Number(budget.replace(/\D/g, "")) : null;

      const newDocRef = await addDoc(collection(db, "connect_advice_requests"), {
        companyId: "amatec",
        clientId: activeClientId,
        clientName: name.trim(),
        clientPhone: phone.trim(),
        equipmentOfInterest: equipmentOfInterest.trim(),
        intendedUse: intendedUse.trim(),
        budget: budgetNum,
        preferredBrand: preferredBrand.trim() || null,
        status: "pendente" as ConnectAdviceStatus,
        staffResponse: null,
        staffId: null,
        staffName: null,
        createdAt: serverTimestamp(),
        respondedAt: null,
      });

      setSubmittedData({
        id: newDocRef.id,
        equipment: equipmentOfInterest.trim(),
        intendedUse: intendedUse.trim(),
        budget: budget.trim(),
        brand: preferredBrand.trim(),
      });

      // Limpar campos de entrada
      setEquipmentOfInterest("");
      setIntendedUse("");
      setBudget("");
      setPreferredBrand("");
    } catch (err: any) {
      console.error("Erro ao enviar pedido de opinião:", err);
      setError(err?.message || "Ocorreu um erro ao submeter o seu pedido. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendWhatsAppNotification = () => {
    if (!submittedData) return;
    const msg = `Olá equipa técnica da Ama Tec 365! 👋\n\nSubmeti um pedido de *Opinião Técnica de Compra* no Portal do Cliente:\n\n*Equipamento que pondero comprar:* ${submittedData.equipment}\n*Finalidade / Uso pretendido:* ${submittedData.intendedUse}${submittedData.budget ? `\n*Orçamento aproximado:* ${submittedData.budget} Kz` : ""}${submittedData.brand ? `\n*Marca de preferência:* ${submittedData.brand}` : ""}\n*Cliente:* ${name.trim()} (${phone.trim()})\n\nGostaria de obter o vosso parecer técnico e recomendações antes de decidir. Obrigado!`;

    const url = getWhatsAppServicosLink(msg);
    safeOpen(url, "_blank");
  };

  return (
    <div id="equipment-advice-section" className="space-y-8 max-w-4xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 dark:from-amber-950 dark:via-orange-950 dark:to-slate-900 p-6 sm:p-8 text-white shadow-lg border border-amber-500/30">
        <div className="absolute top-0 right-0 transform translate-x-8 -translate-y-8 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-amber-100 text-xs font-bold backdrop-blur-xs border border-white/30">
            <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
            <span>Consultoria Técnica Especializada & Independente</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Peça a Nossa Opinião 💡
          </h1>

          <p className="text-sm text-amber-50 dark:text-slate-200 max-w-2xl leading-relaxed">
            Está a pensar comprar um computador, telefone, impressora ou equipamento eletrónico noutra loja ou particular e quer ter a certeza antes de investir?
            <br />
            <strong>A nossa equipa técnica analisa as especificações, custo-benefício e durabilidade para si sem compromisso.</strong>
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-amber-100 dark:text-amber-200">
            <span className="flex items-center gap-1.5 bg-black/20 px-3 py-1 rounded-full border border-white/10">
              <Check className="w-3.5 h-3.5 text-amber-300" /> Parecer Técnico Honesto
            </span>
            <span className="flex items-center gap-1.5 bg-black/20 px-3 py-1 rounded-full border border-white/10">
              <Check className="w-3.5 h-3.5 text-amber-300" /> Sem Compromisso de Compra
            </span>
            <span className="flex items-center gap-1.5 bg-black/20 px-3 py-1 rounded-full border border-white/10">
              <Check className="w-3.5 h-3.5 text-amber-300" /> Resposta Direta no Portal & WhatsApp
            </span>
          </div>
        </div>
      </div>

      {/* Sucesso após envio */}
      {submittedData && (
        <div className="p-6 rounded-3xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 space-y-4 shadow-sm animate-in fade-in zoom-in duration-300">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-md">
              <CheckCircle2 size={28} />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black text-emerald-950 dark:text-white">
                Pedido de Opinião Submetido com Sucesso!
              </h3>
              <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                A nossa equipa técnica especializada vai analisar as características do <strong>{submittedData.equipment}</strong> e responderá com uma recomendação detalhada.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900/80 p-4 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 space-y-2 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Equipamento em Avaliação:</span>
              <strong className="text-slate-900 dark:text-white">{submittedData.equipment}</strong>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Uso Pretendido:</span>
              <span className="text-slate-700 dark:text-slate-300 font-medium">{submittedData.intendedUse}</span>
            </div>
            {submittedData.budget && (
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Orçamento Previsto:</span>
                <span className="text-slate-700 dark:text-slate-300 font-medium">{submittedData.budget} Kz</span>
              </div>
            )}
            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Canal de Atendimento Técnico:</span>
              <span className="font-bold text-amber-600 dark:text-amber-400">{WHATSAPP_SERVICOS_DISPLAY}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <button
              onClick={handleSendWhatsAppNotification}
              className="flex-1 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2"
            >
              <MessageCircle size={16} />
              <span>Notificar Equipa Técnica via WhatsApp ({WHATSAPP_SERVICOS_DISPLAY})</span>
            </button>

            <button
              onClick={() => setSubmittedData(null)}
              className="px-5 py-3 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs transition-all"
            >
              Fazer Outra Consulta
            </button>
          </div>
        </div>
      )}

      {/* Formulário Principal de Pedido de Opinião */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
            <HelpCircle className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
              Formulário de Consultoria Técnica
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Preencha os detalhes do equipamento que pretende adquirir.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Identificação do Cliente */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <User size={14} className="text-amber-500" />
                <span>O Seu Nome Completo *</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Manuel António"
                required
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium dark:text-white outline-none focus:border-amber-500 transition-all placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Phone size={14} className="text-amber-500" />
                <span>Telemóvel / WhatsApp para Resposta *</span>
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ex: 923 000 000"
                required
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium dark:text-white outline-none focus:border-amber-500 transition-all placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Equipamento de Interesse */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Tag size={14} className="text-amber-500" />
              <span>Que equipamento estás a pensar comprar? *</span>
            </label>
            <input
              type="text"
              value={equipmentOfInterest}
              onChange={(e) => setEquipmentOfInterest(e.target.value)}
              placeholder="Ex: MacBook Pro M2 16GB, Dell Latitude 5420 i7 11th Gen, Epson L3250, HP Victus 15 RTX..."
              required
              className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium dark:text-white outline-none focus:border-amber-500 transition-all placeholder:text-slate-400"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Pode indicar o modelo exato, anúncio que viu, ou especificações que lhe foram propostas.
            </p>
          </div>

          {/* Para que vai usar */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Briefcase size={14} className="text-amber-500" />
              <span>Para que vais usar o equipamento? *</span>
            </label>
            <textarea
              rows={3}
              value={intendedUse}
              onChange={(e) => setIntendedUse(e.target.value)}
              placeholder="Ex: Vou usar para softwares de arquitetura (AutoCAD, Revit), edição de imagem, tarefas de escritório pesadas, estudo e videoconferências diárias..."
              required
              className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium dark:text-white outline-none focus:border-amber-500 transition-all placeholder:text-slate-400 custom-scrollbar"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Quanto mais detalhado for o uso pretendido, mais preciso será o parecer técnico sobre processador, RAM, placa de vídeo e refrigeração.
            </p>
          </div>

          {/* Orçamento e Marca de Preferência */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <DollarSign size={14} className="text-amber-500" />
                <span>Orçamento aproximado (opcional)</span>
              </label>
              <input
                type="text"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="Ex: 350.000 Kz"
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium dark:text-white outline-none focus:border-amber-500 transition-all placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Layers size={14} className="text-amber-500" />
                <span>Marca de preferência (opcional)</span>
              </label>
              <input
                type="text"
                value={preferredBrand}
                onChange={(e) => setPreferredBrand(e.target.value)}
                placeholder="Ex: Dell, Apple, HP, Lenovo, Asus..."
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium dark:text-white outline-none focus:border-amber-500 transition-all placeholder:text-slate-400"
              />
            </div>
          </div>

          {error && (
            <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl flex items-center gap-3 text-red-600 dark:text-red-400 text-xs">
              <AlertCircle size={18} className="shrink-0" />
              <span className="font-semibold">{error}</span>
            </div>
          )}

          {/* Disclaimer de Serviço Técnico e Não Venda */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 flex items-start gap-3 text-slate-600 dark:text-slate-300 text-xs">
            <Info size={18} className="text-amber-500 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Nota de Consultoria:</strong> Este serviço é uma orientação técnica preventiva. A AmaTec 365 não comercializa diretamente o equipamento que indicar neste formulário, mas sim oferece uma opinião qualificada de engenharia para evitar compras inadequadas.
            </p>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-black text-sm uppercase tracking-wider rounded-2xl shadow-lg shadow-amber-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Clock className="animate-spin" size={18} />
                <span>A submeter pedido de opinião...</span>
              </>
            ) : (
              <>
                <Send size={18} />
                <span>Pedir Opinião da AmaTec</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Histórico de Consultorias do Cliente */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-500" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Minhas Consultorias & Pareceres Técnicos
            </h3>
          </div>
          <span className="text-xs font-bold text-slate-400">
            {myRequests.length} pedido(s)
          </span>
        </div>

        {loadingHistory ? (
          <div className="p-8 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
            <Clock className="animate-spin" size={16} />
            <span>A carregar histórico de consultorias...</span>
          </div>
        ) : myRequests.length === 0 ? (
          <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs space-y-1">
            <p>Ainda não tem pedidos de opinião registados.</p>
            <p className="text-[11px]">Quando submeter um pedido, o parecer técnico da equipa AmaTec aparecerá aqui.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {myRequests.map((req) => (
              <div
                key={req.id}
                className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                      Equipamento
                    </span>
                    <h4 className="font-black text-sm text-slate-900 dark:text-white">
                      {req.equipmentOfInterest}
                    </h4>
                  </div>

                  <div>
                    {req.status === "pendente" && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        <Clock size={12} />
                        Em Análise Técnica
                      </span>
                    )}
                    {req.status === "respondido" && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        <CheckCircle2 size={12} />
                        Parecer Emitido
                      </span>
                    )}
                    {req.status === "fechado" && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        Concluído
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <p><strong>Uso Pretendido:</strong> {req.intendedUse}</p>
                  {req.budget && <p><strong>Orçamento:</strong> {req.budget.toLocaleString("pt-PT")} Kz</p>}
                  {req.preferredBrand && <p><strong>Marca:</strong> {req.preferredBrand}</p>}
                </div>

                {/* Resposta do Staff (Parecer Técnico) */}
                {req.staffResponse ? (
                  <div className="mt-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-black text-amber-900 dark:text-amber-300 uppercase tracking-tight">
                      <Sparkles size={14} className="text-amber-500" />
                      <span>Parecer Técnico AmaTec 365</span>
                      {req.staffName && (
                        <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                          (por {req.staffName})
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {req.staffResponse}
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 italic">
                    A nossa equipa técnica está a analisar este equipamento. Receberá o parecer em breve.
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
