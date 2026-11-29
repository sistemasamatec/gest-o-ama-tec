import React, { useState, useEffect } from "react";
import {
  Globe,
  Wrench,
  ShoppingBag,
  MessageSquare,
  Sparkles,
  Search,
  Filter,
  User,
  Phone,
  Mail,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  ChevronRight,
  Eye,
  Send,
  UserCheck,
  Tag,
  MapPin,
  Image as ImageIcon,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  TrendingUp,
  Layers
} from "lucide-react";
import { collection, onSnapshot, doc, updateDoc, query, orderBy } from "firebase/firestore";
import { db } from "../firebase";
import { toast } from "sonner";
import { ClientRequest, SupportTicket, ClientRequestStatus, SupportTicketStatus, Employee } from "../types";
import { TechnicianReviewsAdmin } from "./reviews/TechnicianReviewsAdmin";
import { Star } from "lucide-react";

interface PortalManagementViewProps {
  currentUserData?: any;
  employees?: Employee[];
}

export function PortalManagementView({ currentUserData, employees = [] }: PortalManagementViewProps) {
  const role = (currentUserData?.role || currentUserData?.perfil || currentUserData?.funcao || "admin").toLowerCase();

  const canAccessSubmenu = (tab: "servicos" | "compras" | "reclamacoes" | "oportunidades" | "avaliacoes") => {
    if (role === "admin" || role === "gerente") return true;
    if (tab === "avaliacoes") return false;
    if (tab === "servicos" || tab === "reclamacoes") {
      return role === "tecnico" || role === "rh";
    }
    if (tab === "compras") {
      return role === "vendedor" || role === "financeiro";
    }
    if (tab === "oportunidades") {
      return role === "vendedor";
    }
    return false;
  };

  const [activeTab, setActiveTab] = useState<"servicos" | "compras" | "reclamacoes" | "oportunidades" | "avaliacoes">(() => {
    if (canAccessSubmenu("servicos")) return "servicos";
    if (canAccessSubmenu("compras")) return "compras";
    if (canAccessSubmenu("reclamacoes")) return "reclamacoes";
    if (canAccessSubmenu("oportunidades")) return "oportunidades";
    return "servicos";
  });

  useEffect(() => {
    if (!canAccessSubmenu(activeTab)) {
      const allowed = (["servicos", "compras", "reclamacoes", "oportunidades"] as const).find((t) => canAccessSubmenu(t));
      if (allowed) {
        setActiveTab(allowed);
      }
    }
  }, [role]);
  const [requests, setRequests] = useState<ClientRequest[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  
  // Selected details modal
  const [selectedRequest, setSelectedRequest] = useState<ClientRequest | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);

  // Forms inside details modal
  const [updateStatus, setUpdateStatus] = useState<string>("");
  const [assignedStaff, setAssignedStaff] = useState<string>("");
  const [ticketReply, setTicketReply] = useState<string>("");
  const [updating, setUpdating] = useState(false);
  const [enlargedImage, setEnlargedImage] = useState<string | null>(null);

  // Realtime Firestore listeners
  useEffect(() => {
    setLoading(true);

    const unsubRequests = onSnapshot(
      collection(db, "client_requests"),
      (snapshot) => {
        const list: ClientRequest[] = [];
        snapshot.forEach((d) => {
          list.push({ id: d.id, ...d.data() } as ClientRequest);
        });
        // Sort descending by createdAt
        list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
        setRequests(list);
        setLoading(false);
      },
      (err) => {
        console.error("Error fetching client_requests:", err);
        setLoading(false);
      }
    );

    const unsubTickets = onSnapshot(
      collection(db, "support_tickets"),
      (snapshot) => {
        const list: SupportTicket[] = [];
        snapshot.forEach((d) => {
          list.push({ id: d.id, ...d.data() } as SupportTicket);
        });
        list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
        setTickets(list);
      },
      (err) => {
        console.error("Error fetching support_tickets:", err);
      }
    );

    return () => {
      unsubRequests();
      unsubTickets();
    };
  }, []);

  // Update request status & responsible staff
  const handleUpdateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;
    setUpdating(true);

    try {
      const newStatus = (updateStatus || selectedRequest.status) as ClientRequestStatus;
      const staffName = assignedStaff || "Equipa Ama Tec";
      
      const newHistoryItem = {
        data: new Date().toISOString(),
        estadoAnterior: selectedRequest.status,
        estadoNovo: newStatus,
        responsavel: currentUserData?.name || staffName,
      };

      const updatedHistory = [...(selectedRequest.history || []), newHistoryItem];

      await updateDoc(doc(db, "client_requests", selectedRequest.id), {
        status: newStatus,
        history: updatedHistory,
        updatedAt: new Date().toISOString(),
      });

      setSelectedRequest({
        ...selectedRequest,
        status: newStatus,
        history: updatedHistory,
      });

      toast.success("Pedido atualizado com sucesso!");
    } catch (err: any) {
      console.error("Erro ao atualizar pedido:", err);
      toast.error("Falha ao atualizar pedido: " + err.message);
    } finally {
      setUpdating(false);
    }
  };

  // Reply to support ticket
  const handleReplyTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !ticketReply.trim()) return;
    setUpdating(true);

    try {
      const senderName = currentUserData?.name || "Suporte Ama Tec";
      const newMsg = {
        id: `msg_${Date.now()}`,
        autor: senderName,
        senderId: currentUserData?.id || "staff",
        senderName: senderName,
        senderRole: "staff" as const,
        texto: ticketReply.trim(),
        content: ticketReply.trim(),
        data: new Date().toISOString(),
        timestamp: new Date().toISOString(),
        isStaff: true,
      };

      const newStatus = (updateStatus || selectedTicket.status) as SupportTicketStatus;
      const updatedMessages = [...(selectedTicket.messages || []), newMsg];

      await updateDoc(doc(db, "support_tickets", selectedTicket.id), {
        messages: updatedMessages,
        status: newStatus,
        updatedAt: new Date().toISOString(),
      });

      setSelectedTicket({
        ...selectedTicket,
        messages: updatedMessages,
        status: newStatus,
      });

      setTicketReply("");
      toast.success("Resposta enviada com sucesso!");
    } catch (err: any) {
      console.error("Erro ao responder ao ticket:", err);
      toast.error("Falha ao responder ao ticket: " + err.message);
    } finally {
      setUpdating(false);
    }
  };

  // Filters logic
  const serviceRequests = requests.filter((r) => r.type === "servico");
  const purchaseRequests = requests.filter((r) => r.type === "compra");
  const opportunities = requests.filter(
    (r) => r.type === "compra" && (r.origin === "site_publico" || !r.clientId)
  );

  const getFilteredItems = () => {
    const term = searchTerm.toLowerCase().trim();
    if (activeTab === "servicos") {
      return serviceRequests.filter((r) => {
        const matchesStatus = statusFilter === "todos" || r.status === statusFilter;
        const matchesSearch =
          !term ||
          r.contactInfo.nome.toLowerCase().includes(term) ||
          r.contactInfo.telefone.includes(term) ||
          (r.dadosServico?.equipamento?.categoria || "").toLowerCase().includes(term) ||
          (r.dadosServico?.equipamento?.tipo || "").toLowerCase().includes(term);
        return matchesStatus && matchesSearch;
      });
    }

    if (activeTab === "compras") {
      return purchaseRequests.filter((r) => {
        const matchesStatus = statusFilter === "todos" || r.status === statusFilter;
        const matchesSearch =
          !term ||
          r.contactInfo.nome.toLowerCase().includes(term) ||
          r.contactInfo.telefone.includes(term) ||
          (r.dadosCompra?.produtoDesejado || "").toLowerCase().includes(term);
        return matchesStatus && matchesSearch;
      });
    }

    if (activeTab === "oportunidades") {
      return opportunities.filter((r) => {
        const matchesStatus = statusFilter === "todos" || r.status === statusFilter;
        const matchesSearch =
          !term ||
          r.contactInfo.nome.toLowerCase().includes(term) ||
          r.contactInfo.telefone.includes(term) ||
          (r.dadosCompra?.produtoDesejado || "").toLowerCase().includes(term);
        return matchesStatus && matchesSearch;
      });
    }

    if (activeTab === "reclamacoes") {
      return tickets.filter((t) => {
        const matchesStatus = statusFilter === "todos" || t.status === statusFilter;
        const matchesSearch =
          !term ||
          (t.clientName || "").toLowerCase().includes(term) ||
          (t.clientPhone || "").includes(term) ||
          (t.ticketNumber || t.number || "").toLowerCase().includes(term) ||
          (t.subject || t.descricao || "").toLowerCase().includes(term);
        return matchesStatus && matchesSearch;
      });
    }

    return [];
  };

  const filteredItems = getFilteredItems();

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "novo":
      case "aberto":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            <Clock className="w-3 h-3" /> Novo / Aberto
          </span>
        );
      case "em_analise":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            <AlertCircle className="w-3 h-3" /> Em Análise
          </span>
        );
      case "em_andamento":
      case "em_tratamento":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
            <RefreshCw className="w-3 h-3 animate-spin" /> Em Tratamento
          </span>
        );
      case "concluido":
      case "resolvido":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3 h-3" /> Concluído
          </span>
        );
      case "cancelado":
      case "encerrado":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            <XCircle className="w-3 h-3" /> Encerrado
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 shadow-md border border-slate-800">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-semibold mb-2">
              <Globe className="w-3.5 h-3.5" /> Gestão do Portal do Cliente 2.0
            </div>
            <h2 className="text-2xl font-black tracking-tight">
              Central de Pedidos & Suporte Ama Tec
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Acompanhe e gira os pedidos de assistência técnica, orçamentos de compra e tickets de clientes em tempo real.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-slate-800/80 px-4 py-2 rounded-xl border border-slate-700 text-center">
              <span className="block text-[10px] uppercase font-bold text-slate-400">Pedidos de Serviço</span>
              <span className="text-lg font-black text-cyan-400">{serviceRequests.length}</span>
            </div>
            <div className="bg-slate-800/80 px-4 py-2 rounded-xl border border-slate-700 text-center">
              <span className="block text-[10px] uppercase font-bold text-slate-400">Oportunidades</span>
              <span className="text-lg font-black text-amber-400">{opportunities.length}</span>
            </div>
            <div className="bg-slate-800/80 px-4 py-2 rounded-xl border border-slate-700 text-center">
              <span className="block text-[10px] uppercase font-bold text-slate-400">Reclamações</span>
              <span className="text-lg font-black text-rose-400">{tickets.length}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Submenu Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {canAccessSubmenu("servicos") && (
            <button
              onClick={() => {
                setActiveTab("servicos");
                setStatusFilter("todos");
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === "servicos"
                  ? "bg-cyan-600 text-white shadow-md shadow-cyan-600/20"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <Wrench className="w-4 h-4" />
              <span>Pedidos de Serviço ({serviceRequests.length})</span>
            </button>
          )}

          {canAccessSubmenu("compras") && (
            <button
              onClick={() => {
                setActiveTab("compras");
                setStatusFilter("todos");
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === "compras"
                  ? "bg-cyan-600 text-white shadow-md shadow-cyan-600/20"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Pedidos de Compra ({purchaseRequests.length})</span>
            </button>
          )}

          {canAccessSubmenu("reclamacoes") && (
            <button
              onClick={() => {
                setActiveTab("reclamacoes");
                setStatusFilter("todos");
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === "reclamacoes"
                  ? "bg-cyan-600 text-white shadow-md shadow-cyan-600/20"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>Reclamações & Tickets ({tickets.length})</span>
            </button>
          )}

          {canAccessSubmenu("oportunidades") && (
            <button
              onClick={() => {
                setActiveTab("oportunidades");
                setStatusFilter("todos");
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === "oportunidades"
                  ? "bg-amber-500 text-white shadow-md shadow-amber-500/20"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              <span>Oportunidades / Leads ({opportunities.length})</span>
            </button>
          )}

          {canAccessSubmenu("avaliacoes") && (
            <button
              onClick={() => setActiveTab("avaliacoes")}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === "avaliacoes"
                  ? "bg-amber-500 text-white shadow-md shadow-amber-500/20"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <Star className="w-4 h-4" />
              <span>Avaliações de Técnicos</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === "avaliacoes" ? (
        <TechnicianReviewsAdmin employees={employees} />
      ) : (
      <>
      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Pesquisar por cliente, telefone, equipamento, número..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
          >
            <option value="todos">Todos os Estados</option>
            {activeTab === "reclamacoes" ? (
              <>
                <option value="aberto">Aberto</option>
                <option value="em_analise">Em Análise</option>
                <option value="em_tratamento">Em Tratamento</option>
                <option value="resolvido">Resolvido</option>
                <option value="encerrado">Encerrado</option>
              </>
            ) : (
              <>
                <option value="novo">Novo</option>
                <option value="em_analise">Em Análise</option>
                <option value="em_andamento">Em Andamento</option>
                <option value="concluido">Concluído</option>
                <option value="cancelado">Cancelado</option>
              </>
            )}
          </select>
        </div>
      </div>

      {/* Content Table / Cards List */}
      {loading ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <RefreshCw className="w-8 h-8 animate-spin text-cyan-500 mx-auto mb-2" />
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            A carregar pedidos do portal...
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <Layers className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">
            Nenhum registo encontrado
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Não existem dados para a vista selecionada ou filtro aplicado.
          </p>
        </div>
      ) : activeTab === "reclamacoes" ? (
        /* Support Tickets Table */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Ticket / Nº</th>
                  <th className="px-4 py-3">Cliente / Contacto</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                {(filteredItems as SupportTicket[]).map((ticket) => (
                  <tr key={ticket.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-cyan-600 dark:text-cyan-400">
                      {ticket.ticketNumber || ticket.number || ticket.id.substring(0, 8)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold">{ticket.clientName || "Cliente"}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {ticket.clientPhone || "Sem telefone"}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium">
                        {ticket.category || "Geral"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                      {ticket.createdAt ? new Date(ticket.createdAt).toLocaleDateString("pt-PT") : "-"}
                    </td>
                    <td className="px-4 py-3">{getStatusBadge(ticket.status)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => {
                          setSelectedTicket(ticket);
                          setUpdateStatus(ticket.status);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-cyan-600 dark:hover:bg-cyan-500 text-white font-semibold transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" /> Abrir Thread
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Client Requests Table (Services, Purchases, Opportunities) */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Origem</th>
                  <th className="px-4 py-3">Cliente / Contacto</th>
                  <th className="px-4 py-3">Detalhe do Pedido</th>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Histórico / Responsável</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                {(filteredItems as ClientRequest[]).map((req) => {
                  const lastHistory = req.history && req.history.length > 0 ? req.history[req.history.length - 1] : null;
                  const isVisitor = !req.clientId;

                  return (
                    <tr key={req.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-4 py-3">
                        {req.origin === "site_publico" || isVisitor ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            <Globe className="w-3 h-3" /> Visitante / Site
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">
                            <ShieldCheck className="w-3 h-3" /> Portal Cliente
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span>{req.contactInfo.nome}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3" /> {req.contactInfo.telefone}
                        </div>
                        {req.contactInfo.email && (
                          <div className="text-[10px] text-slate-400 flex items-center gap-1">
                            <Mail className="w-2.5 h-2.5" /> {req.contactInfo.email}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {req.type === "servico" ? (
                          <div>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {req.dadosServico?.equipamento?.categoria}
                            </span>
                            {req.dadosServico?.equipamento?.tipo && (
                              <span className="text-[11px] text-slate-500 block">
                                Tipo: {req.dadosServico.equipamento.tipo}
                              </span>
                            )}
                            <span className="text-[11px] text-slate-500 block">
                              Marca: {req.dadosServico?.equipamento?.marca} | Mod: {req.dadosServico?.equipamento?.modelo}
                            </span>
                            {req.dadosServico?.fotos && req.dadosServico.fotos.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-[10px] text-cyan-600 font-semibold mt-0.5">
                                <ImageIcon className="w-3 h-3" /> {req.dadosServico.fotos.length} foto(s) anexada(s)
                              </span>
                            )}
                          </div>
                        ) : (
                          <div>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {req.dadosCompra?.produtoDesejado}
                            </span>
                            {req.dadosCompra?.orcamentoEstimado && (
                              <span className="text-[11px] text-amber-600 font-semibold block">
                                Orçamento: {req.dadosCompra.orcamentoEstimado} Kz
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {req.createdAt ? new Date(req.createdAt).toLocaleDateString("pt-PT") : "-"}
                      </td>
                      <td className="px-4 py-3">{getStatusBadge(req.status)}</td>
                      <td className="px-4 py-3 text-[11px]">
                        {lastHistory ? (
                          <div>
                            <span className="font-semibold block">{lastHistory.responsavel}</span>
                            <span className="text-slate-400 text-[10px]">
                              {new Date(lastHistory.data).toLocaleDateString("pt-PT")}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Sem responsável</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => {
                            setSelectedRequest(req);
                            setUpdateStatus(req.status);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-cyan-600 dark:hover:bg-cyan-500 text-white font-semibold transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" /> Detalhes
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL 1: Details Drawer for Client Request (Service / Purchase / Opportunity) */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-cyan-50 dark:bg-cyan-950 text-cyan-600 dark:text-cyan-400">
                  {selectedRequest.type === "servico" ? <Wrench className="w-6 h-6" /> : <ShoppingBag className="w-6 h-6" />}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {selectedRequest.type === "servico" ? "Pedido de Assistência Técnica" : "Pedido de Compra de Equipamento"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    ID: {selectedRequest.id} | Origem: {selectedRequest.origin || "Portal"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedRequest(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            {/* Contact Info Card */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-2">
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Dados do Cliente / Contacto
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px]">Nome</span>
                  <span className="font-bold text-slate-900 dark:text-white">{selectedRequest.contactInfo.nome}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Telefone</span>
                  <span className="font-bold text-slate-900 dark:text-white">{selectedRequest.contactInfo.telefone}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Email</span>
                  <span className="font-bold text-slate-900 dark:text-white">{selectedRequest.contactInfo.email || "Não informado"}</span>
                </div>
              </div>
            </div>

            {/* Service Details */}
            {selectedRequest.type === "servico" && selectedRequest.dadosServico && (
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Detalhes do Equipamento & Avaria
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Categoria</span>
                    <span className="font-bold">{selectedRequest.dadosServico.equipamento.categoria}</span>
                  </div>
                  {selectedRequest.dadosServico.equipamento.tipo && (
                    <div>
                      <span className="text-slate-400 block text-[10px]">Equipamento Específico</span>
                      <span className="font-bold">{selectedRequest.dadosServico.equipamento.tipo}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-slate-400 block text-[10px]">Marca</span>
                    <span className="font-bold">{selectedRequest.dadosServico.equipamento.marca}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Modelo</span>
                    <span className="font-bold">{selectedRequest.dadosServico.equipamento.modelo}</span>
                  </div>
                  {selectedRequest.dadosServico.equipamento.numeroSerie && (
                    <div>
                      <span className="text-slate-400 block text-[10px]">Nº de Série</span>
                      <span className="font-bold font-mono">{selectedRequest.dadosServico.equipamento.numeroSerie}</span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Descrição do Problema
                  </label>
                  <p className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                    {selectedRequest.dadosServico.descricaoProblema}
                  </p>
                </div>

                {/* Uploaded Photos Storage links */}
                {selectedRequest.dadosServico.fotos && selectedRequest.dadosServico.fotos.length > 0 && (
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-2">
                      Fotos Anexadas ({selectedRequest.dadosServico.fotos.length})
                    </label>
                    <div className="flex flex-wrap gap-3">
                      {selectedRequest.dadosServico.fotos.map((fotoUrl, idx) => (
                        <div
                          key={idx}
                          onClick={() => setEnlargedImage(fotoUrl)}
                          className="group relative w-24 h-24 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 cursor-pointer shadow-sm hover:scale-105 transition-all"
                        >
                          <img src={fotoUrl} alt={`Anexo ${idx + 1}`} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <Eye className="w-5 h-5 text-white" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Purchase Details */}
            {selectedRequest.type === "compra" && selectedRequest.dadosCompra && (
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Especificações da Compra
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="col-span-2">
                    <span className="text-slate-400 block text-[10px]">Produto Desejado</span>
                    <span className="font-bold text-sm text-cyan-600 dark:text-cyan-400">{selectedRequest.dadosCompra.produtoDesejado}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Orçamento Estimado</span>
                    <span className="font-bold text-amber-600">{selectedRequest.dadosCompra.orcamentoEstimado || selectedRequest.dadosCompra.orcamento || "Sob Consulta"} Kz</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Marca Preferida</span>
                    <span className="font-bold">{selectedRequest.dadosCompra.marcaPreferida || selectedRequest.dadosCompra.marca || "Qualquer"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Condição</span>
                    <span className="font-bold capitalize">{selectedRequest.dadosCompra.novoOuUsado || "Indiferente"}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Update Status and Responsible Form */}
            <form onSubmit={handleUpdateRequest} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-4">
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-cyan-500" /> Atualizar Estado & Responsável
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Novo Estado
                  </label>
                  <select
                    value={updateStatus}
                    onChange={(e) => setUpdateStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white font-semibold"
                  >
                    <option value="novo">Novo</option>
                    <option value="em_analise">Em Análise</option>
                    <option value="em_andamento">Em Andamento</option>
                    <option value="concluido">Concluído</option>
                    <option value="cancelado">Cancelado</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Técnico / Atribuído a
                  </label>
                  <select
                    value={assignedStaff}
                    onChange={(e) => setAssignedStaff(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white font-semibold"
                  >
                    <option value="">-- Selecionar Colaborador --</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.name}>
                        {emp.name} ({emp.function || emp.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-semibold"
                >
                  Fechar
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-sm transition-colors"
                >
                  {updating ? "A guardar..." : "Guardar Alterações"}
                </button>
              </div>
            </form>

            {/* History Audit Stream */}
            {selectedRequest.history && selectedRequest.history.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                  Histórico de Alterações
                </h4>
                <div className="space-y-2">
                  {selectedRequest.history.map((h, i) => (
                    <div key={i} className="flex items-center justify-between text-[11px] p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="font-bold">{h.responsavel}</span> alterou o estado de{" "}
                        <span className="text-amber-600 font-semibold">{h.estadoAnterior}</span> para{" "}
                        <span className="text-emerald-600 font-semibold">{h.estadoNovo}</span>
                      </div>
                      <span className="text-slate-400 text-[10px]">
                        {new Date(h.data).toLocaleString("pt-PT")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 2: Support Ticket Reply & Details Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-cyan-50 dark:bg-cyan-950 text-cyan-600 dark:text-cyan-400">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Ticket de Suporte #{selectedTicket.ticketNumber || selectedTicket.number}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Cliente: {selectedTicket.clientName} | Telefone: {selectedTicket.clientPhone || "Sem telefone"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedTicket(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            {/* Ticket Thread */}
            <div className="space-y-3 max-h-60 overflow-y-auto p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
              {selectedTicket.messages && selectedTicket.messages.length > 0 ? (
                selectedTicket.messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-2xl text-xs space-y-1 ${
                      m.isStaff
                        ? "bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-900/50 ml-6"
                        : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mr-6"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {m.autor || m.senderName || (m.isStaff ? "Equipa Ama Tec" : "Cliente")}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {m.data || m.timestamp ? new Date(m.data || m.timestamp!).toLocaleString("pt-PT") : ""}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      {m.texto || m.content}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500 italic text-center">Nenhuma mensagem na conversa.</p>
              )}
            </div>

            {/* Reply Form */}
            <form onSubmit={handleReplyTicket} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Responder ao Cliente
                </label>
                <textarea
                  rows={3}
                  value={ticketReply}
                  onChange={(e) => setTicketReply(e.target.value)}
                  placeholder="Escreva a resposta para o cliente..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                  required
                />
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Estado do Ticket:</span>
                  <select
                    value={updateStatus}
                    onChange={(e) => setUpdateStatus(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                  >
                    <option value="aberto">Aberto</option>
                    <option value="em_analise">Em Análise</option>
                    <option value="em_tratamento">Em Tratamento</option>
                    <option value="resolvido">Resolvido</option>
                    <option value="encerrado">Encerrado</option>
                  </select>
                </div>

                <div className="flex gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedTicket(null)}
                    className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={updating}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-sm transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{updating ? "A enviar..." : "Enviar Resposta"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      </>
      )}

      {/* Lightbox for enlarged uploaded image */}
      {enlargedImage && (
        <div
          onClick={() => setEnlargedImage(null)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 cursor-pointer"
        >
          <img src={enlargedImage} alt="Anexo Ampliado" className="max-w-full max-h-[90vh] rounded-2xl object-contain shadow-2xl" />
        </div>
      )}
    </div>
  );
}
