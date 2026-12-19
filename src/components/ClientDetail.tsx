import React, { useState, useEffect, useMemo } from "react";
import {
  ArrowLeft,
  Save,
  Trash2,
  Smartphone,
  History,
  ChevronRight,
  MessageCircle,
  Phone,
  MapPin,
  Wallet,
  TrendingUp,
  Plus,
  Loader2,
  Calendar,
  CalendarPlus,
  Clock,
  Undo2,
} from "lucide-react";
import {
  Client,
  ServiceOrder,
  ServiceSchedule,
  Equipment,
  Tab,
  ViewState,
  Transaction,
} from "../types";
import { usePermission } from "../hooks/usePermission";
import { db } from "../firebase";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import {
  extractLuandaDateAndTime,
  getScheduleStatusMeta,
} from "../lib/schedulingUtils";
import {
  isValidTransaction,
  isTransactionReversal,
  isTransactionCancelledOrReversed,
  getReversedOriginalTransactionIds,
} from "../lib/financialAccounts";

interface ClientDetailProps {
  client: Client;
  orders: ServiceOrder[];
  schedules?: ServiceSchedule[];
  equipment: Equipment[];
  transactions?: Transaction[];
  onBack: () => void;
  onNavigate: (tab: Tab, view: ViewState) => void;
  onUpdate?: (data: any) => void;
  onDelete?: () => void;
  onEdit?: () => void;
  onScheduleService?: (client: Client) => void;
}

export function ClientDetail({
  client,
  orders,
  schedules = [],
  equipment: propEquipment,
  transactions = [],
  onBack,
  onNavigate,
  onUpdate,
  onDelete,
  onEdit,
  onScheduleService,
}: ClientDetailProps) {
  const { role } = usePermission();
  const [activeSubTab, setActiveSubTab] = useState<"dados" | "equipamentos" | "historico" | "financeiro">("dados");
  const [clientEquipments, setClientEquipments] = useState<Equipment[]>([]);
  const [loadingEquips, setLoadingEquips] = useState(true);
  const reversedOriginalIds = useMemo(
    () => getReversedOriginalTransactionIds(transactions),
    [transactions],
  );

  // Real-time Firestore query for the client's equipment
  useEffect(() => {
    setLoadingEquips(true);

    // To be extremely robust and compatible with legacy documents, we query by both:
    // 1. "clientId"
    // 2. "clienteId"
    // and merge the results in-memory. This guarantees 100% data coverage without indexing issues.
    const q1 = query(
      collection(db, "equipment"),
      where("clientId", "==", client.id)
    );
    const q2 = query(
      collection(db, "equipment"),
      where("clienteId", "==", client.id)
    );

    let equips1: Equipment[] = [];
    let equips2: Equipment[] = [];

    const updateCombined = () => {
      const mergedMap = new Map<string, Equipment>();
      [...equips1, ...equips2].forEach((e) => {
        mergedMap.set(e.id, e);
      });
      const merged = Array.from(mergedMap.values());

      // Sort by entry date (newest first)
      merged.sort((a, b) => {
        const dateA = a.createdAt || a.dataEntrada || 0;
        const dateB = b.createdAt || b.dataEntrada || 0;

        const timeA = dateA instanceof Date 
          ? dateA.getTime() 
          : typeof dateA === "string" 
            ? new Date(dateA).getTime() 
            : (dateA?.seconds ? dateA.seconds * 1000 : 0);

        const timeB = dateB instanceof Date 
          ? dateB.getTime() 
          : typeof dateB === "string" 
            ? new Date(dateB).getTime() 
            : (dateB?.seconds ? dateB.seconds * 1000 : 0);

        return timeB - timeA;
      });

      setClientEquipments(merged);
      setLoadingEquips(false);
    };

    const unsub1 = onSnapshot(q1, (snap) => {
      equips1 = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Equipment);
      updateCombined();
    }, (err) => {
      console.error("Error fetching clientId equipment:", err);
      setLoadingEquips(false);
    });

    const unsub2 = onSnapshot(q2, (snap) => {
      equips2 = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Equipment);
      updateCombined();
    }, (err) => {
      console.error("Error fetching clienteId equipment:", err);
      setLoadingEquips(false);
    });

    return () => {
      unsub1();
      unsub2();
    };
  }, [client.id]);

  // Handle contact button click logic
  const handleWhatsApp = () => {
    const rawPhone = (client.whatsapp || client.phone || "").replace(/[^\d]/g, "");
    if (rawPhone) {
      window.open(`https://wa.me/${rawPhone}`, "_blank", "noopener,noreferrer");
    }
  };

  const handleCall = () => {
    const rawPhone = (client.phone || "").replace(/[^\d]/g, "");
    if (rawPhone) {
      window.location.href = `tel:${rawPhone}`;
    }
  };

  const handleMaps = () => {
    if (client.address) {
      window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(client.address)}`, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 bg-white dark:bg-slate-800 rounded-lg border border-slate-100 dark:border-slate-700 text-slate-600 dark:text-slate-400 transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white transition-colors">
            Perfil do Cliente
          </h2>
        </div>
        {(onEdit || onDelete) && (
          <div className="flex gap-2">
            {onEdit && (
              <button
                onClick={onEdit}
                className="p-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg border border-indigo-100 dark:border-indigo-900/40 transition-colors"
              >
                <Save size={18} />
              </button>
            )}
            {onDelete && (
              <button
                onClick={onDelete}
                className="p-2 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg border border-red-100 dark:border-red-900/40 transition-colors"
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Profile Info Card */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4 text-center transition-colors">
        <div className="w-20 h-20 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full flex items-center justify-center text-3xl font-black mx-auto transition-colors">
          {client.name.charAt(0)}
        </div>
        <div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white transition-colors">
            {client.name}
          </h3>
          {client.responsibleName && (
            <p className="text-slate-600 dark:text-slate-300 text-xs font-medium mt-0.5 transition-colors">
              Responsável: {client.responsibleName}
            </p>
          )}
          <p className="text-slate-500 dark:text-slate-400 text-xs transition-colors">
            {client.email}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-center gap-3 pt-2">
          <button
            onClick={handleWhatsApp}
            disabled={!client.whatsapp && !client.phone}
            className="p-3 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-2xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="WhatsApp"
          >
            <MessageCircle size={20} />
          </button>
          <button
            onClick={handleCall}
            disabled={!client.phone}
            className="p-3 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-2xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Ligar"
          >
            <Phone size={20} />
          </button>
          <button
            onClick={handleMaps}
            disabled={!client.address}
            className="p-3 bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-2xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Ver no Mapa"
          >
            <MapPin size={20} />
          </button>
          {onScheduleService && (
            <button
              onClick={() => onScheduleService(client)}
              className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-2xl transition-colors shadow-sm"
              title="Agendar Serviço Técnico"
            >
              <CalendarPlus size={18} />
              <span>Novo Agendamento</span>
            </button>
          )}
        </div>
      </div>

      {/* Subtab Navigation */}
      <div className="flex border-b border-slate-100 dark:border-slate-700/50 overflow-x-auto gap-2 scrollbar-none">
        {[
          { id: "dados", label: "Dados" },
          { id: "equipamentos", label: "Equipamentos" },
          { id: "historico", label: "Histórico de Serviços" },
          ...(role !== "tecnico" ? [{ id: "financeiro", label: "Financeiro" }] : []),
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id as any)}
            className={`px-4 py-2.5 text-sm font-bold border-b-2 whitespace-nowrap transition-all ${
              activeSubTab === tab.id
                ? "border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400"
                : "border-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Contents */}
      <div className="space-y-4">
        {/* TAB 1: DADOS */}
        {activeSubTab === "dados" && (
          <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4 text-left transition-colors">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
                  Tipo
                </p>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300 capitalize transition-colors">
                  {client.clientType}
                </p>
              </div>
              {client.responsibleName && (
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
                    Responsável
                  </p>
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors">
                    {client.responsibleName}
                  </p>
                </div>
              )}
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
                  Província
                </p>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors">
                  {client.province || "N/A"}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
                  Bairro
                </p>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors">
                  {client.neighborhood || "N/A"}
                </p>
              </div>
              {client.nif && (
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
                    NIF
                  </p>
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors">
                    {client.nif}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-1 text-left pt-4 border-t border-slate-50 dark:border-slate-700 transition-colors">
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
                Endereço
              </p>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors">
                {client.address || "N/A"}
              </p>
            </div>

            {client.notes && (
              <div className="space-y-1 text-left pt-4 border-t border-slate-50 dark:border-slate-700 transition-colors">
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
                  Notas
                </p>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors italic whitespace-pre-wrap">
                  {client.notes}
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: EQUIPAMENTOS */}
        {activeSubTab === "equipamentos" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2">
              <h3 className="font-bold text-slate-900 dark:text-white transition-colors">
                Equipamentos do Cliente
              </h3>
              <button
                onClick={() =>
                  onNavigate("equipment", {
                    type: "add",
                    tab: "equipment",
                    initialData: { clientId: client.id, lockClient: true },
                  })
                }
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 font-bold text-[10px] uppercase tracking-wider rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
              >
                <Plus size={14} />
                Novo Equipamento
              </button>
            </div>

            {loadingEquips ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 size={24} className="animate-spin text-indigo-600 dark:text-indigo-400" />
                <span className="ml-2 text-sm text-slate-500 dark:text-slate-400">Carregando equipamentos...</span>
              </div>
            ) : clientEquipments.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {clientEquipments.map((e) => {
                  // Find the latest service order associated with this equipment
                  const equipmentOrders = orders.filter((o) => o.equipmentId === e.id);
                  const latestOrder = equipmentOrders.sort(
                    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
                  )[0];

                  const osStatus = latestOrder ? latestOrder.status : null;
                  const osNumber = latestOrder ? latestOrder.osNumber || latestOrder.id : null;
                  
                  // Entry date: latest OS date, equipment creation, or dataEntrada
                  const dateValue = latestOrder ? latestOrder.createdAt : (e.createdAt || e.dataEntrada);
                  let entryDate = "N/A";
                  if (dateValue) {
                    const jsDate = dateValue instanceof Date
                      ? dateValue
                      : typeof dateValue === "string"
                        ? new Date(dateValue)
                        : (dateValue?.seconds ? new Date(dateValue.seconds * 1000) : null);
                    if (jsDate && !isNaN(jsDate.getTime())) {
                      entryDate = jsDate.toLocaleDateString();
                    }
                  }

                  return (
                    <div
                      key={e.id}
                      onClick={() => onNavigate("equipment", { type: "detail", id: e.id })}
                      className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between h-full hover:shadow-md transition-all cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 bg-slate-50 dark:bg-slate-900/50 rounded-xl flex items-center justify-center text-slate-400 dark:text-slate-500 transition-colors flex-shrink-0">
                            <Smartphone size={20} />
                          </div>
                          <div className="text-left">
                            <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-[9px] font-bold rounded uppercase">
                              {e.type || "N/A"}
                            </span>
                            <h4 className="font-bold text-slate-900 dark:text-white text-base mt-1 truncate max-w-[180px] sm:max-w-[240px]" title={`${e.brand} ${e.model}`}>
                              {e.brand} {e.model}
                            </h4>
                            <p className="text-slate-400 dark:text-slate-500 text-[10px] mt-0.5">
                              S/N: {e.serialNumber || "Sem Número de Série"}
                            </p>
                          </div>
                        </div>

                        {osStatus && (
                          <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                            osStatus === "concluido" || osStatus === "entregue"
                              ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                              : osStatus === "aberto" || osStatus === "orcamento"
                                ? "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400"
                                : "bg-slate-50 text-slate-500 dark:bg-slate-900/50 dark:text-slate-400"
                          }`}>
                            {osStatus}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-slate-50 dark:border-slate-700/50 text-[10px] text-slate-400 dark:text-slate-500">
                        <div>
                          <p className="font-medium">Data de Entrada:</p>
                          <p className="font-bold text-slate-600 dark:text-slate-300">{entryDate}</p>
                        </div>

                        {latestOrder && (
                          <button
                            onClick={(eClick) => {
                              eClick.stopPropagation();
                              onNavigate("os", { type: "detail", id: latestOrder.id });
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:hover:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 font-bold text-[9px] uppercase tracking-widest rounded-lg transition-all"
                          >
                            Abrir OS ({osNumber})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-10 px-4 bg-slate-50 dark:bg-slate-900/20 rounded-3xl border border-dashed border-slate-200 dark:border-slate-700 transition-colors">
                <Smartphone className="mx-auto text-slate-300 dark:text-slate-600 mb-3" size={36} />
                <p className="text-slate-500 dark:text-slate-400 text-sm font-bold transition-colors">
                  Nenhum equipamento registado ainda para este cliente.
                </p>
                <p className="text-slate-400 dark:text-slate-500 text-xs mt-1 transition-colors">
                  Registe o primeiro equipamento clicando no botão acima.
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: HISTORICO */}
        {activeSubTab === "historico" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 dark:text-white transition-colors">
                Histórico de Serviços & Agendamentos
              </h3>
              <button
                onClick={() => {
                  if (onScheduleService) {
                    onScheduleService(client);
                  } else {
                    onNavigate("os", {
                      type: "add",
                      tab: "os",
                      initialData: { clientId: client.id, status: "aberto" },
                    });
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 font-bold text-[10px] uppercase tracking-wider rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
              >
                <Plus size={14} />
                Agendar Serviço
              </button>
            </div>

            {schedules.length > 0 && (
              <div className="space-y-2 pb-2">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Agendamentos ({schedules.length})
                </p>
                {schedules.map((sched) => {
                  const meta = getScheduleStatusMeta(sched.status);
                  const { datePart, timePart } = extractLuandaDateAndTime(sched.scheduledDate);
                  return (
                    <div
                      key={sched.id}
                      onClick={() => onNavigate("schedules", { type: "list" })}
                      className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-indigo-100 dark:border-indigo-900/40 shadow-sm flex justify-between items-center hover:shadow-md transition-all cursor-pointer"
                    >
                      <div className="text-left min-w-0">
                        <div className="flex items-center gap-2">
                          <Calendar size={13} className="text-indigo-500 shrink-0" />
                          <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                            {sched.scheduleNumber || sched.osNumber || sched.id}
                          </p>
                        </div>
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate max-w-[240px] sm:max-w-[420px] mt-0.5">
                          {sched.device || sched.desiredService || sched.defect}
                        </p>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <Clock size={10} />
                          {datePart} às {timePart}
                          {sched.technicianName ? ` • ${sched.technicianName}` : ""}
                        </p>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-3">
              {orders.length > 0 ? (
                orders.map((order) => (
                  <div
                    key={order.id}
                    onClick={() =>
                      onNavigate("os", { type: "detail", id: order.id })
                    }
                    className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex justify-between items-center hover:shadow-md active:bg-slate-50 dark:active:bg-slate-700 transition-all cursor-pointer"
                  >
                    <div className="text-left">
                      <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 transition-colors">
                        {order.osNumber || order.id}
                      </p>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors truncate max-w-[200px] sm:max-w-[400px]">
                        {order.reportedDefect || "N/A"}
                      </p>
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 transition-colors mt-0.5">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase transition-colors ${
                        order.status === "concluido" || order.status === "entregue"
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                          : order.status === "aberto" || order.status === "orcamento"
                            ? "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400"
                            : "bg-slate-50 text-slate-500 dark:bg-slate-900/50 dark:text-slate-400"
                      }`}>
                        {order.status}
                      </span>
                      <ChevronRight
                        size={14}
                        className="text-slate-300 dark:text-slate-600"
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-slate-400 dark:text-slate-500 text-sm py-8 italic transition-colors">
                  Nenhum serviço registado para este cliente.
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: FINANCEIRO */}
        {activeSubTab === "financeiro" && role !== "tecnico" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 dark:text-white transition-colors">
                Histórico Financeiro
              </h3>
              <p className="text-brand-accent font-black text-sm">
                Total: Kz{" "}
                {transactions
                  .filter((t) => isValidTransaction(t, reversedOriginalIds) && (t.type === "income" || t.type === "receita"))
                  .reduce((sum, t) => sum + (t.amount || 0), 0)
                  .toLocaleString()}
              </p>
            </div>

            <div className="space-y-3">
              {transactions.length > 0 ? (
                transactions.map((t) => {
                  const isReversal = isTransactionReversal(t);
                  const isCancelledOrReversed = isTransactionCancelledOrReversed(t, reversedOriginalIds);
                  const isInactive = isReversal || isCancelledOrReversed;
                  const isIncome = t.type === "income" || t.type === "receita";
                  return (
                  <div
                    key={t.id}
                    className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between transition-colors ${
                      isInactive
                        ? "bg-slate-50/90 dark:bg-slate-800/50 border-dashed border-slate-200 dark:border-slate-700 opacity-75"
                        : "bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center gap-3 text-left">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                          isReversal
                            ? "bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400"
                            : isCancelledOrReversed
                              ? "bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400"
                              : isIncome
                                ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400"
                                : "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400"
                        }`}
                      >
                        {isInactive ? (
                          <Undo2 size={18} />
                        ) : isIncome ? (
                          <TrendingUp size={18} />
                        ) : (
                          <TrendingUp size={18} className="rotate-180" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-bold text-slate-900 dark:text-white text-sm transition-colors">
                            {t.description}
                          </p>
                          {isInactive && (
                            <span
                              className={`px-1.5 py-0.5 text-[9px] font-bold uppercase rounded-md border ${
                                isReversal
                                  ? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                                  : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600"
                              }`}
                            >
                              {isReversal ? "Estorno" : "Estornada"}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-400 dark:text-slate-500 text-[10px] transition-colors">
                          {new Date(t.date).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <p
                      className={`font-black uppercase tracking-tight text-sm ${
                        isInactive
                          ? "text-slate-400 dark:text-slate-500 line-through"
                          : isIncome
                            ? "text-emerald-600"
                            : "text-red-600"
                      }`}
                    >
                      {isIncome ? "+" : "-"} {t.amount?.toLocaleString()}{" "}
                      Kz
                    </p>
                  </div>
                  );
                })
              ) : (
                <p className="text-center text-slate-400 dark:text-slate-500 text-sm py-8 italic transition-colors">
                  Nenhum registo financeiro encontrado.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
