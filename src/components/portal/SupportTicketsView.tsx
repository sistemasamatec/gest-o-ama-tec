import React, { useState, useEffect } from "react";
import { MessageSquare, Plus, Send, Clock, CheckCircle2, AlertCircle, ArrowLeft, Loader2, Tag, ShieldAlert } from "lucide-react";
import { db, auth } from "../../firebase";
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, runTransaction } from "firebase/firestore";
import { toast } from "sonner";
import { SupportTicket, SupportTicketCategory } from "../../types";

interface SupportTicketsViewProps {
  clientId: string;
  clientName?: string;
  onBack: () => void;
}

const CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  problema_reparacao: "Problema com Reparação",
  garantia: "Acionar Garantia",
  reclamacao: "Reclamação",
  duvida_orcamento: "Dúvida sobre Orçamento",
  duvida_pagamento: "Dúvida sobre Pagamento",
  sugestao: "Sugestão",
  duvida: "Dúvida Geral",
  suporte: "Suporte Técnico",
};

export function SupportTicketsView({ clientId, clientName = "Cliente", onBack }: SupportTicketsViewProps) {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);

  // New Ticket Modal state
  const [showNewModal, setShowNewModal] = useState(false);
  const [category, setCategory] = useState<SupportTicketCategory>("duvida_orcamento");
  const [descricao, setDescricao] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  // Chat message state
  const [newMessageText, setNewMessageText] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);

  useEffect(() => {
    if (!clientId) return;

    // Read client's support tickets
    const q = query(collection(db, "support_tickets"), where("clientId", "==", clientId));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: SupportTicket[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as SupportTicket);
        });
        // Sort descending by updatedAt
        list.sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());
        setTickets(list);
        
        // Update selected ticket reference if currently viewing one
        if (selectedTicket) {
          const updated = list.find((t) => t.id === selectedTicket.id);
          if (updated) setSelectedTicket(updated);
        }
        setLoading(false);
      },
      (err) => {
        console.warn("[SupportTicketsView] Error loading support tickets:", err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [clientId, selectedTicket?.id]);

  // Generate atomic sequential ticket number SUP-2026/000X
  const generateTicketNumber = async (): Promise<string> => {
    const counterRef = doc(db, "counters", "support_tickets_2026");
    let seq = 1;
    try {
      await runTransaction(db, async (transaction) => {
        const counterDoc = await transaction.get(counterRef);
        if (!counterDoc.exists()) {
          transaction.set(counterRef, { lastSeq: 1 });
          seq = 1;
        } else {
          seq = (counterDoc.data().lastSeq || 0) + 1;
          transaction.update(counterRef, { lastSeq: seq });
        }
      });
    } catch (txErr) {
      console.warn("[SupportTicketsView] Counter transaction error, using timestamp fallback:", txErr);
      seq = Math.floor(Date.now() % 10000);
    }
    const padded = String(seq).padStart(4, "0");
    return `SUP-2026/${padded}`;
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!descricao.trim()) {
      setError("Por favor descreva a sua dúvida ou motivo do contacto.");
      return;
    }

    setCreating(true);
    setError("");

    try {
      const ticketNumber = await generateTicketNumber();
      const now = new Date().toISOString();

      const newTicketPayload: Omit<SupportTicket, "id"> & { companyId: string } = {
        companyId: "amatec",
        ticketNumber,
        clientId,
        category,
        status: "aberto",
        descricao: descricao.trim(),
        messages: [
          {
            autor: clientName,
            texto: descricao.trim(),
            data: now,
            isStaff: false,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      const docRef = await addDoc(collection(db, "support_tickets"), newTicketPayload);

      // Staff notification
      try {
        await addDoc(collection(db, "notifications"), {
          companyId: "amatec",
          title: `Novo Ticket de Suporte (${ticketNumber})`,
          message: `${clientName} abriu ticket [${CATEGORY_LABELS[category]}]: ${descricao.slice(0, 80)}...`,
          type: "support_ticket",
          targetRoles: ["admin", "gerente", "tecnico"],
          targetId: docRef.id,
          read: false,
          createdAt: now,
        });
      } catch (_) {}

      setShowNewModal(false);
      setDescricao("");
    } catch (err: any) {
      console.error("[SupportTicketsView] Error creating ticket:", err);
      setError("Erro ao criar ticket: " + (err.message || "Tente novamente."));
    } finally {
      setCreating(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !newMessageText.trim()) return;

    setSendingMsg(true);

    try {
      const now = new Date().toISOString();
      const newMsg = {
        autor: clientName,
        texto: newMessageText.trim(),
        data: now,
        isStaff: false,
      };

      const updatedMessages = [...(selectedTicket.messages || []), newMsg];

      // Update support_tickets doc (matches rule: affectedKeys hasOnly ['messages', 'updatedAt'])
      await updateDoc(doc(db, "support_tickets", selectedTicket.id), {
        messages: updatedMessages,
        updatedAt: now,
      });

      setNewMessageText("");
    } catch (err: any) {
      console.error("[SupportTicketsView] Error adding message:", err);
      toast.error("Não foi possível enviar a mensagem: " + (err.message || "Erro de permissão"));
    } finally {
      setSendingMsg(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "aberto":
        return <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">Aberto</span>;
      case "em_resposta":
      case "em_analise":
        return <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">Em Análise</span>;
      case "resolvido":
        return <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">Resolvido</span>;
      case "fechado":
      case "encerrado":
        return <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400">Encerrado</span>;
      default:
        return <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400">{status}</span>;
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
              Ajuda, Suporte & Reclamações
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Canal direto para esclarecimento de dúvidas e pedidos de apoio.
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowNewModal(true)}
          className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow transition-all flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Novo Ticket
        </button>
      </div>

      {/* Main View: List or Selected Detail */}
      {selectedTicket ? (
        <div className="space-y-4">
          <button
            onClick={() => setSelectedTicket(null)}
            className="text-xs text-cyan-600 dark:text-cyan-400 font-semibold hover:underline flex items-center gap-1 mb-2"
          >
            <ArrowLeft className="w-4 h-4" /> Voltar à Lista de Tickets
          </button>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-mono font-bold text-cyan-600 dark:text-cyan-400">
                {selectedTicket.ticketNumber}
              </span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {CATEGORY_LABELS[selectedTicket.category]}
              </h3>
            </div>
            <div>{getStatusBadge(selectedTicket.status)}</div>
          </div>

          {/* Thread messages */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/50 dark:bg-slate-950/40 min-h-[250px] max-h-[450px] overflow-y-auto space-y-3">
            {selectedTicket.messages?.map((msg, i) => (
              <div
                key={i}
                className={`flex flex-col max-w-[85%] ${
                  msg.isStaff ? "mr-auto items-start" : "ml-auto items-end"
                }`}
              >
                <span className="text-[10px] text-slate-400 font-semibold mb-1 px-1">
                  {msg.autor} {msg.isStaff ? "(Suporte Ama Tec)" : "(Você)"} •{" "}
                  {new Date(msg.data).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}
                </span>
                <div
                  className={`p-3 rounded-2xl text-xs leading-relaxed ${
                    msg.isStaff
                      ? "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-tl-none shadow-xs"
                      : "bg-cyan-600 text-white rounded-tr-none shadow-xs"
                  }`}
                >
                  {msg.texto}
                </div>
              </div>
            ))}
          </div>

          {/* Message input */}
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              type="text"
              placeholder="Escreva a sua resposta..."
              value={newMessageText}
              onChange={(e) => setNewMessageText(e.target.value)}
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sendingMsg || !newMessageText.trim()}
              className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              {sendingMsg ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </form>
        </div>
      ) : (
        <div>
          {loading ? (
            <div className="py-12 text-center text-slate-400 text-xs flex justify-center items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> A carregar tickets...
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
              <MessageSquare className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Não possui nenhum ticket de suporte aberto.
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Clique no botão "Novo Ticket" acima para solicitar ajuda ou esclarecimentos.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTicket(t)}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex-1 min-w-[200px]">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-bold text-cyan-600 dark:text-cyan-400">
                        {t.ticketNumber}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        • {CATEGORY_LABELS[t.category]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-800 dark:text-slate-200 line-clamp-1 font-medium">
                      {t.descricao}
                    </p>
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      Última atualização: {new Date(t.updatedAt).toLocaleString("pt-PT")}
                    </span>
                  </div>
                  <div>{getStatusBadge(t.status)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* New Ticket Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
              Abrir Novo Ticket de Suporte
            </h3>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleCreateTicket} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Categoria da Solicitação
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                >
                  <option value="duvida_orcamento">Dúvida sobre Orçamento</option>
                  <option value="problema_reparacao">Problema com Reparação</option>
                  <option value="garantia">Acionar Garantia</option>
                  <option value="reclamacao">Reclamação</option>
                  <option value="duvida_pagamento">Dúvida sobre Pagamento</option>
                  <option value="sugestao">Sugestão</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Descrição pormenorizada <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={4}
                  placeholder="Escreva aqui a sua questão ou problema para podermos ajudar..."
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow flex items-center gap-2 disabled:opacity-50"
                >
                  {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Criar Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
