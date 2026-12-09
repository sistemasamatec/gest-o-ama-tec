import React from "react";
import {
  Menu,
  Sun,
  Moon,
  Bell,
  Hash,
  Phone,
  AlertCircle,
  CheckCircle,
  XCircle,
  Plus,
  X,
  FileText,
  Calendar,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: any) => void;
  setViewState: (state: any) => void;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (val: boolean) => void;
  isOnline: boolean;
  pendingInvoicesCount: number;
  currentUserData: any;
  branches: any[];
  activeBranchId: string | null;
  setActiveBranchId: (val: string | null) => void;
  showNotificationsDropdown: boolean;
  setShowNotificationsDropdown: (val: boolean) => void;
  notificationsItems: any[];
  handleUpdate: (id: string, updates: any, flag: boolean, collection: string) => void;
  showToast: (msg: string) => void;
  onDismissNotification?: (id: string) => void;
  onClearAllNotifications?: () => void;
}

export const Header: React.FC<HeaderProps> = React.memo(({
  activeTab,
  setActiveTab,
  setViewState,
  darkMode,
  setDarkMode,
  sidebarOpen,
  setSidebarOpen,
  isOnline,
  pendingInvoicesCount,
  currentUserData,
  branches,
  activeBranchId,
  setActiveBranchId,
  showNotificationsDropdown,
  setShowNotificationsDropdown,
  notificationsItems,
  handleUpdate,
  showToast,
  onDismissNotification,
  onClearAllNotifications,
}) => {
  return (
    <header
      className={`p-3 md:py-2.5 md:px-5 sticky top-0 lg:top-3 z-30 backdrop-blur-md border-b lg:border lg:mx-4 lg:mt-3 lg:rounded-2xl transition-colors duration-200 ${
        darkMode
          ? "bg-[#111827]/86 border-white/12 shadow-[0_14px_34px_rgba(2,6,23,0.48)]"
          : "bg-white/88 border-white/85 shadow-[0_10px_30px_rgba(15,23,42,0.06)]"
      }`}
    >
      <div className="max-w-[1720px] mx-auto w-full flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-xl cursor-pointer hover:scale-105 bg-white/60 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/[0.1] border border-slate-200/60 dark:border-white/10 transition-all duration-300 shrink-0"
          >
            <Menu size={22} />
          </button>
          <div className="hidden sm:block min-w-0">
            <h1
              className={`text-xs sm:text-sm md:text-base lg:text-lg font-black leading-tight uppercase truncate transition-colors ${
                darkMode ? "text-white" : "text-slate-900"
              }`}
            >
              {(() => {
                const titles: Record<string, string> = {
                  dashboard: "Painel de Controlo",
                  geo_attendance: "Ponto Geo",
                  crm: "CRM / Vendas",
                  pos: "POS / Ponto de Venda",
                  analytics: "Análise Executiva",
                  zone_intelligence: "Inteligência de Mercado",
                  settings: "Definições do Sistema",
                  audit: "Auditoria & Registos",
                  sync: "Sincronização AGT",
                  notifications: "Notificações",
                  finance: "Gestão Financeira",
                  invoices: "Faturação AGT",
                  payroll: "Folha Salarial",
                  procurement: "Gestão de Compras",
                  hr: "RH Estratégico",
                  employees: "Gestão de Equipa",
                  attendance: "Assiduidade",
                  occupational_health: "Saúde Ocupacional",
                  my_leaves: "Minhas Ausências",
                  internal_documents: "Normas Internas",
                  users: "Utilizadores",
                  connect: "Ama Tec 365",
                  portal_management: "Portal do Cliente",
                  schedules: "Agendamentos",
                  bookings: "Pedidos do Site (Bookings)",
                  os: "Ordens de Serviço",
                  equipment: "Equipamentos",
                  clients: "Gestão de Clientes",
                  stock: "Stock Comercial / Peças",
                  internal_inventory: "Inventário & Património",
                  official_documents: "Documentos Oficiais",
                };
                return titles[activeTab] || "Sistema Ama Tec";
              })()}
            </h1>
            <p className="text-[10px] font-black text-brand-accent uppercase tracking-wider truncate">
              Amamos a Electrônica e Tecnologia
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {["admin", "gerente"].includes(
            String(currentUserData?.role || "").trim().toLowerCase()
          ) &&
            branches.length > 0 && (
              <div className="hidden sm:flex items-center">
                <select
                  value={activeBranchId || "all"}
                  onChange={(e) =>
                    setActiveBranchId(
                      e.target.value === "all" ? null : e.target.value
                    )
                  }
                  className={`text-xs font-bold p-2.5 rounded-xl border outline-none appearance-none pr-8 cursor-pointer transition-colors backdrop-blur-md ${
                    darkMode
                      ? "bg-white/[0.06] text-slate-100 border-white/12 hover:border-brand-accent focus:border-brand-accent"
                      : "bg-white/70 text-slate-700 border-slate-200/70 hover:border-brand-accent focus:border-brand-accent"
                  }`}
                  style={{
                    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "right 10px center",
                  }}
                >
                  <option value="all" className="bg-white text-slate-900 dark:bg-[#0f172a] dark:text-slate-100">Todas as Filiais</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id} className="bg-white text-slate-900 dark:bg-[#0f172a] dark:text-slate-100">
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

          <div className="hidden lg:flex items-center gap-2 mr-2 text-[10px] md:text-xs font-black text-slate-500 dark:text-slate-300 uppercase tracking-widest tabular-nums">
            <div className="flex items-center gap-1.5 bg-white/65 dark:bg-white/[0.05] px-2.5 py-1.5 rounded-xl border border-slate-200/60 dark:border-white/10 whitespace-nowrap shrink-0">
              <Hash size={13} className="text-brand-accent shrink-0" />
              <span>5001399837</span>
            </div>
            <div className="flex items-center gap-1.5 bg-white/65 dark:bg-white/[0.05] px-2.5 py-1.5 rounded-xl border border-slate-200/60 dark:border-white/10 whitespace-nowrap shrink-0">
              <Phone size={13} className="text-brand-accent shrink-0" />
              <span>930 372 597</span>
            </div>
          </div>

          {/* LED Indicators */}
          <div className="flex items-center gap-2 mr-1">
            {/* Status AGT */}
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border backdrop-blur-md whitespace-nowrap shrink-0 transition-all ${
                isOnline
                  ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                  : "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25"
              }`}
              title={
                isOnline
                  ? "A ligação com a AGT está ativa e estável."
                  : "AGT indisponível. Operando em regime de contingência."
              }
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isOnline ? "bg-emerald-500" : "bg-amber-500"
                } shrink-0`}
              ></span>
              <span className="hidden xs:inline">
                {isOnline ? "AGT ONLINE" : "CONTINGÊNCIA"}
              </span>
              <span className="xs:hidden">
                {isOnline ? "ONLINE" : "OFFLINE"}
              </span>
            </div>

            {/* Faturas Pendentes */}
            {pendingInvoicesCount > 0 && (
              <div
                onClick={() => {
                  setActiveTab("finance");
                  setViewState({ type: "list" });
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border bg-brand-500/12 text-brand-600 dark:text-brand-300 border-brand-500/25 backdrop-blur-md cursor-pointer hover:bg-brand-500/20 whitespace-nowrap shrink-0 transition-all tabular-nums"
                title={`${pendingInvoicesCount} faturas de contingência aguardando sincronização com os servidores da AGT.`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0"></span>
                <span>
                  {pendingInvoicesCount} PENDENTE
                  {pendingInvoicesCount > 1 ? "S" : ""}
                </span>
              </div>
            )}
          </div>

          <button
            onClick={() => setDarkMode(!darkMode)}
            className={`p-2.5 rounded-xl cursor-pointer hover:scale-105 transition-all duration-300 active:scale-95 backdrop-blur-md ${
              darkMode
                ? "bg-white/[0.06] text-yellow-400 border border-white/12 hover:bg-white/[0.12]"
                : "bg-white/70 text-slate-500 border border-slate-200/70 hover:bg-white hover:text-slate-700"
            }`}
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <div className="relative">
            <div
              onClick={() => setShowNotificationsDropdown(!showNotificationsDropdown)}
              className={`relative p-2.5 rounded-xl cursor-pointer hover:scale-105 transition-all duration-300 active:scale-95 backdrop-blur-md ${
                darkMode
                  ? "bg-white/[0.06] text-slate-300 border border-white/12 hover:bg-white/[0.12]"
                  : "bg-white/70 text-slate-500 border border-slate-200/70 hover:bg-white hover:text-slate-700"
              }`}
            >
              <Bell size={18} />
              {notificationsItems.length > 0 && (
                <span
                  className={`absolute top-2 right-2 w-2.5 h-2.5 bg-brand-500 rounded-full border-2 ${
                    darkMode ? "border-[#111827]" : "border-white"
                  }`}
                ></span>
              )}
            </div>

            <AnimatePresence>
              {showNotificationsDropdown && (
                <motion.div
                  key="notifications-dropdown"
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className={`absolute right-0 top-full mt-3 w-80 md:w-96 rounded-2xl shadow-2xl border backdrop-blur-2xl z-50 overflow-hidden ${
                    darkMode
                      ? "bg-[#111827]/92 border-white/15"
                      : "bg-white/92 border-white/90"
                  }`}
                >
                  <div
                    className={`p-4 border-b ${
                      darkMode
                        ? "border-white/10 bg-white/[0.03]"
                        : "border-slate-200/60 bg-white/50"
                    } flex items-center justify-between`}
                  >
                    <h3 className="font-bold text-sm tracking-tight flex items-center gap-2">
                      <Bell size={16} className="text-brand-accent delay-75" />
                      Notificações
                    </h3>
                    <div className="flex items-center gap-3">
                      {onClearAllNotifications && notificationsItems.length > 0 && (
                        <button
                          onClick={onClearAllNotifications}
                          className="text-[10px] font-black uppercase tracking-wider text-slate-400 hover:text-brand-accent transition-colors"
                        >
                          Limpar Todas
                        </button>
                      )}
                      {notificationsItems.length > 0 && (
                        <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-brand-100 text-brand-600 dark:bg-brand-900/50 dark:text-brand-400 tabular-nums">
                          {notificationsItems.length} Novas
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="max-h-[60vh] overflow-y-auto custom-scrollbar">
                    {notificationsItems.length > 0 ? (
                      <div className="p-2 space-y-2">
                        {notificationsItems.map((notif) => (
                          <div
                            key={notif.id}
                            className={`p-3 rounded-xl border ${
                              darkMode ? "bg-white/[0.04] border-white/10" : "bg-white/80 border-slate-200/60"
                            } shadow-xs flex flex-col`}
                          >
                            <div className="flex justify-between items-start gap-2 mb-2">
                              <div className="flex gap-3 items-start">
                                <div
                                  className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                                    notif.type === "expense_pending"
                                      ? "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400"
                                      : notif.type === "low_stock"
                                        ? "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400"
                                        : notif.type === "leave_request" || notif.type === "leave_response"
                                          ? "bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400"
                                          : notif.type === "payment_proof"
                                            ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
                                            : "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                                  }`}
                                >
                                  {notif.type === "leave_request" || notif.type === "leave_response" ? (
                                    <Calendar size={14} />
                                  ) : notif.type === "payment_proof" ? (
                                    <CheckCircle size={14} />
                                  ) : (
                                    <AlertCircle size={14} />
                                  )}
                                </div>
                                <div className="flex-1">
                                  <p className="text-xs font-bold mb-0.5 text-slate-800 dark:text-white">
                                    {notif.title}
                                  </p>
                                  <p className="text-[10px] text-slate-600 dark:text-slate-400 mb-0">
                                    {notif.description}
                                  </p>
                                </div>
                              </div>
                              {onDismissNotification && (
                                <button
                                  onClick={() => onDismissNotification(notif.id)}
                                  className="p-1 text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all shrink-0"
                                  title="Ocultar"
                                >
                                  <X size={12} />
                                </button>
                              )}
                            </div>
                            {notif.type === "expense_pending" && (
                              <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <button
                                  onClick={() => {
                                    handleUpdate(notif.id, { status: "approved" }, false, "transactions");
                                    showToast("Despesa Aprovada!");
                                  }}
                                  className="flex-1 py-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:hover:bg-emerald-900/40 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-1.5"
                                >
                                  <CheckCircle size={12} /> Aprovar
                                </button>
                                <button
                                  onClick={() => {
                                    handleUpdate(notif.id, { status: "rejected" }, false, "transactions");
                                    showToast("Despesa Rejeitada!");
                                  }}
                                  className="flex-1 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-1.5"
                                >
                                  <XCircle size={12} /> Rejeitar
                                </button>
                              </div>
                            )}
                            {notif.type === "low_stock" && (
                              <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <button
                                  onClick={() => {
                                    setActiveTab("procurement");
                                    setViewState({
                                      type: "add",
                                      tab: "procurement",
                                      initialData: {
                                        date: new Date().toISOString().split("T")[0],
                                        marketType: "online",
                                        items: [
                                          {
                                            description: `Reposição de Stock: ${notif.itemName}`,
                                            quantity: Math.max(1, notif.minQuantity * 2 - notif.quantity),
                                            unitPrice: notif.purchasePrice || 0,
                                            total: Math.max(1, notif.minQuantity * 2 - notif.quantity) * (notif.purchasePrice || 0),
                                            stockItemId: notif.stockItemId,
                                          },
                                        ],
                                      },
                                    });
                                    setShowNotificationsDropdown(false);
                                  }}
                                  className="flex-1 py-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-900/20 dark:text-indigo-400 dark:hover:bg-indigo-900/40 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-1.5"
                                >
                                  <Plus size={12} /> Criar Ordem de Compra
                                </button>
                              </div>
                            )}
                            {notif.type === "leave_request" && (
                              <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <button
                                  onClick={() => {
                                    setActiveTab("hr");
                                    setViewState({
                                      type: "list",
                                      tab: "hr",
                                      initialData: { hrSubTab: "leave", hrSubTabKey: Date.now() },
                                    });
                                    setShowNotificationsDropdown(false);
                                  }}
                                  className="flex-1 py-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-900/20 dark:text-indigo-400 dark:hover:bg-indigo-900/40 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-1.5"
                                >
                                  <Calendar size={12} /> Rever Pedido de Ausência (RH)
                                </button>
                              </div>
                            )}
                            {notif.type === "leave_response" && (() => {
                              const isManagementTarget =
                                !notif.targetUserId &&
                                Array.isArray(notif.targetRoles) &&
                                notif.targetRoles.some((r: string) => ["admin", "gerente", "rh"].includes(r));
                              return (
                                <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                  <button
                                    onClick={() => {
                                      if (isManagementTarget) {
                                        setActiveTab("hr");
                                        setViewState({
                                          type: "list",
                                          tab: "hr",
                                          initialData: { hrSubTab: "leave", hrSubTabKey: Date.now() },
                                        });
                                      } else {
                                        setActiveTab("my_leaves");
                                        setViewState({ type: "list" });
                                      }
                                      setShowNotificationsDropdown(false);
                                    }}
                                    className="flex-1 py-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-900/20 dark:text-indigo-400 dark:hover:bg-indigo-900/40 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-1.5"
                                  >
                                    <Calendar size={12} />{" "}
                                    {isManagementTarget
                                      ? "Rever Negociação (RH)"
                                      : "Ver As Minhas Ausências"}
                                  </button>
                                </div>
                              );
                            })()}
                            {(notif.type === "negotiation_proposal" || notif.type === "payment_proof") && notif.osId && (
                              <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <button
                                  onClick={() => {
                                    setActiveTab("os");
                                    setViewState({ type: "detail", id: notif.osId });
                                    setShowNotificationsDropdown(false);
                                  }}
                                  className="flex-1 py-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/40 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-1.5"
                                >
                                  <FileText size={12} /> Abrir OS {notif.osNumber || ''}
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-8 text-center text-slate-400 flex flex-col items-center">
                        <CheckCircle size={32} className="mb-3 opacity-20" />
                        <p className="text-sm font-bold opacity-50">Tudo limpo!</p>
                        <p className="text-[10px] uppercase tracking-widest opacity-40 mt-1">
                          Nenhuma notificação pendente
                        </p>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="h-8 w-px bg-slate-200 dark:bg-slate-800 mx-1 hidden sm:block"></div>

          <div className="flex items-center gap-3 pl-1">
            <div className="hidden sm:block text-right">
              <p className="text-[10px] font-black uppercase leading-none mb-0.5 text-slate-800 dark:text-slate-100">
                {currentUserData?.name || "Utilizador"}
              </p>
              <p className="text-[8px] font-bold text-brand-accent uppercase tracking-tighter">
                {currentUserData?.role || "Acesso"}
              </p>
            </div>
            <div className="w-9 h-9 bg-brand-gradient rounded-xl flex items-center justify-center text-white font-black text-xs shadow-lg shadow-brand-accent/20">
              {(currentUserData?.name || "U").charAt(0).toUpperCase()}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
});
