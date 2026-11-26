import React from "react";
import {
  LayoutDashboard,
  Users,
  Smartphone,
  ClipboardList,
  Package,
  Globe,
  Wallet,
  FileText,
  User,
  Clock,
  DollarSign,
  Truck,
  BarChart3,
  Bell,
  History,
  UserCog,
  Wrench,
  LogOut,
  Settings,
  Shield,
  Calendar,
  Target,
  RefreshCw,
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  Heart,
  Boxes,
  Palmtree,
  Compass,
  Handshake,
  FileCheck,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { Logo } from "./Logo";
import { usePermission } from "../hooks/usePermission";

export const ALL_TABS = [
  // KATUKESA (Geral)
  {
    id: "dashboard",
    icon: <LayoutDashboard size={20} />,
    label: "Início",
    section: "KATUKESA",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh", "caixa"],
  },
  {
    id: "geo_attendance",
    icon: <Clock size={20} />,
    label: "Ponto Geo",
    section: "KATUKESA",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh", "caixa"],
  },
  {
    id: "crm",
    icon: <Target size={20} />,
    label: "CRM / Vendas",
    section: "KATUKESA",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh"],
  },
  {
    id: "pos",
    icon: <ShoppingCart size={20} />,
    label: "POS / Ponto de Venda",
    section: "KATUKESA",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh", "caixa"],
  },
  {
    id: "analytics",
    icon: <BarChart3 size={20} />,
    label: "Análise",
    section: "KATUKESA",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh"],
  },
  {
    id: "zone_intelligence",
    icon: <Compass size={20} />,
    label: "Inteligência de Mercado",
    section: "KATUKESA",
    roles: ["admin", "gerente", "marketing"],
  },
  {
    id: "settings",
    icon: <Settings size={20} />,
    label: "Definições",
    section: "KATUKESA",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh"],
  },
  // BUKULU (Gestão)
  {
    id: "finance",
    icon: <Wallet size={20} />,
    label: "Financeiro",
    section: "BUKULU",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh"],
  },
  {
    id: "procurement",
    icon: <Truck size={20} />,
    label: "Compras",
    section: "BUKULU",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh"],
  },
  {
    id: "hr",
    icon: <Users size={20} />,
    label: "RH Estratégico",
    section: "BUKULU",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh"],
  },
  {
    id: "occupational_health",
    icon: <Heart size={20} />,
    label: "Saúde Ocupacional",
    section: "BUKULU",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh"],
  },
  {
    id: "my_leaves",
    icon: <Palmtree size={20} />,
    label: "Minhas Ausências",
    section: "BUKULU",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh", "caixa"],
  },
  {
    id: "internal_documents",
    icon: <FileCheck size={20} />,
    label: "Normas Internas",
    section: "BUKULU",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh", "caixa"],
  },
  {
    id: "users",
    icon: <UserCog size={20} />,
    label: "Utilizadores",
    section: "BUKULU",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh"],
  },

  // AMA TEC (Operacional)
  {
    id: "connect",
    icon: <Handshake size={20} />,
    label: "AmaTec 365",
    section: "AMA TEC",
    roles: ["admin", "gerente", "vendedor"],
  },
  {
    id: "portal_management",
    icon: <Globe size={20} />,
    label: "Portal do Cliente",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh"],
  },
  {
    id: "schedules",
    icon: <Calendar size={20} />,
    label: "Agendamentos",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh", "caixa"],
  },
  {
    id: "bookings",
    icon: <Globe size={20} />,
    label: "Pedidos do Site",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh", "caixa"],
  },
  {
    id: "os",
    icon: <ClipboardList size={20} />,
    label: "Ordens de Serviço",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh", "caixa"],
  },
  {
    id: "equipment",
    icon: <Smartphone size={20} />,
    label: "Equipamentos",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh"],
  },
  {
    id: "clients",
    icon: <Users size={20} />,
    label: "Clientes",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh", "caixa"],
  },
  {
    id: "stock",
    icon: <Package size={20} />,
    label: "Stock Comercial / Peças",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh", "caixa"],
  },
  {
    id: "internal_inventory",
    icon: <Boxes size={20} />,
    label: "Inventário & Património",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh", "caixa"],
  },
  {
    id: "official_documents",
    icon: <FileText size={20} />,
    label: "Documentos Oficiais",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh", "caixa"],
  },
];

export const SECTION_ORDER = ["KATUKESA", "BUKULU", "AMA TEC"];
export const SECTIONS_DATA: Record<string, { subtitle: string }> = {
  KATUKESA: { subtitle: "Sistema / Núcleo" },
  BUKULU: { subtitle: "Gestão / Administração" },
  "AMA TEC": { subtitle: "Operação / Serviços" },
};

export function Sidebar({
  activeTab,
  setActiveTab,
  setViewState,
  darkMode,
  currentUserData,
  sidebarOpen,
  setSidebarOpen,
  isDesktop,
  pendingSchedulesCount,
}: any) {
  const { can, role } = usePermission();
  const [isHovered, setIsHovered] = React.useState(false);

  const effectiveRole = (role || "tecnico").trim().toLowerCase();

  const tabs = ALL_TABS.filter((tab) => {
    if (effectiveRole === "tecnico") {
      const allowed = [
        "dashboard",
        "geo_attendance",
        "os",
        "schedules",
        "equipment",
        "stock",
        "internal_inventory",
        "clients",
        "my_leaves",
        "internal_documents",
        "official_documents",
        "occupational_health"
      ];
      if (!allowed.includes(tab.id)) return false;
    }

    if (tab.id === "finance") return can("manage_finance");
    if (tab.id === "hr") return effectiveRole === "admin" || effectiveRole === "gerente" || effectiveRole === "rh";
    if (tab.id === "settings") return effectiveRole === "admin" || effectiveRole === "gerente";
    if (tab.id === "users") return can("manage_team");

    return tab.roles.includes(effectiveRole);
  });

  const isExpanded = isDesktop ? (sidebarOpen || isHovered) : sidebarOpen;

  const sidebarWidth = isDesktop ? (isExpanded ? 260 : 68) : (sidebarOpen ? 260 : 0);
  const sidebarX = isDesktop ? 0 : (sidebarOpen ? 0 : -300);
  const sidebarOpacity = isDesktop ? 1 : (sidebarOpen ? 1 : 0);

  return (
    <>
      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {!isDesktop && sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar Container */}
      <motion.aside
        initial={false}
        animate={{
          x: sidebarX,
          width: sidebarWidth,
          opacity: sidebarOpacity,
        }}
        onMouseEnter={() => isDesktop && setIsHovered(true)}
        onMouseLeave={() => isDesktop && setIsHovered(false)}
        transition={{ type: "spring", stiffness: 350, damping: 33 }}
        className={`fixed lg:static inset-y-0 left-0 z-50 border-r flex flex-col overflow-hidden max-h-[100dvh] ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"}`}
      >
        <div className="flex flex-col h-full w-full">
          <div className={`p-4 mobile-landscape-compact flex items-center border-b mb-2 transition-all duration-300 ${!isExpanded && isDesktop ? "justify-center gap-0" : "gap-3"}`}>
            <Logo size="small" className="shadow-sm shadow-cyan-500/10" />
            {(isExpanded || !isDesktop) && (
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                className="overflow-hidden whitespace-nowrap"
              >
                <h1
                  className={`text-xs font-black uppercase tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}
                >
                  Ama Tec
                </h1>
                <p className="text-[8px] font-bold text-brand-accent uppercase">
                  Gestão Profissional
                </p>
              </motion.div>
            )}
          </div>

          <nav className="flex-1 px-4 space-y-6 overflow-y-auto pb-4 mt-2 custom-scrollbar">
            {SECTION_ORDER.map((sectionName) => {
              const sectionTabs = tabs.filter((t) => t.section === sectionName);
              if (sectionTabs.length === 0) return null;

              return (
                <div key={sectionName} className="space-y-1">
                  {(isExpanded || !isDesktop) ? (
                    <div className="mb-2 px-2 animate-in fade-in duration-200">
                      <p
                        className={`text-[10px] font-black tracking-widest uppercase ${darkMode ? "text-slate-500" : "text-slate-400"}`}
                      >
                        {sectionName}
                      </p>
                      <p
                        className={`text-[8px] font-bold uppercase tracking-wider ${darkMode ? "text-slate-600" : "text-slate-400"}`}
                      >
                        {SECTIONS_DATA[sectionName].subtitle}
                      </p>
                    </div>
                  ) : (
                    <div className="my-4 border-t border-slate-100 dark:border-slate-800/40 mx-2" />
                  )}
                  {sectionTabs.map((tab) => {
                    const isTabActive = 
                      activeTab === tab.id || 
                      (tab.id === "finance" && (activeTab === "invoices" || activeTab === "payroll")) ||
                      (tab.id === "hr" && (activeTab === "employees" || activeTab === "attendance")) ||
                      (tab.id === "settings" && (activeTab === "notifications" || activeTab === "sync" || activeTab === "audit"));
                      
                    return (
                      <button
                        key={tab.id}
                        onClick={() => {
                          setActiveTab(tab.id);
                          setViewState({ type: "list" });
                          if (window.innerWidth < 1024) setSidebarOpen(false);
                        }}
                        className={`w-full flex items-center px-4 py-3 rounded-xl transition-all group relative ${
                          isTabActive
                            ? "bg-brand-gradient text-white shadow-lg shadow-brand-accent/20"
                            : darkMode
                              ? "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                              : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                        } ${!isExpanded && isDesktop ? "justify-center px-0 gap-0" : "gap-3"}`}
                        title={!isExpanded && isDesktop ? tab.label : undefined}
                      >
                        <span
                          className={`transition-transform duration-300 ${isTabActive ? "scale-110" : "group-hover:scale-110"}`}
                        >
                          {tab.icon}
                        </span>
                        {(isExpanded || !isDesktop) && (
                          <span className="text-xs font-bold uppercase tracking-wider whitespace-nowrap animate-in fade-in duration-200">
                            {tab.label}
                          </span>
                        )}
                        {isTabActive && (isExpanded || !isDesktop) && (
                          <motion.div
                            layoutId="sidebar-active"
                            className="ml-auto w-1.5 h-1.5 bg-white rounded-full"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-100 dark:border-slate-800/50 space-y-2">
            <button
              onClick={() => {
                localStorage.removeItem("mock_user");
                signOut(auth).catch(() => {});
                window.location.reload();
              }}
              className={`w-full flex items-center px-4 py-3 rounded-xl transition-all ${darkMode ? "text-red-400 hover:bg-red-900/20" : "text-red-600 hover:bg-red-50"} ${!isExpanded && isDesktop ? "justify-center px-0 gap-0" : "gap-3"}`}
              title={!isExpanded && isDesktop ? "Sair do Sistema" : undefined}
            >
              <LogOut size={20} />
              {(isExpanded || !isDesktop) && (
                <span className="text-xs font-bold uppercase tracking-wider">
                  Sair do Sistema
                </span>
              )}
            </button>

            {isDesktop && (
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className={`w-full flex items-center px-4 py-2.5 rounded-xl transition-all text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/30 ${!isExpanded ? "justify-center px-0 gap-0" : "gap-3"}`}
                title={sidebarOpen ? "Ocultar Barra" : "Fixar Barra"}
              >
                <ChevronLeft size={18} className={`transition-transform duration-300 ${!isExpanded ? "rotate-180" : ""}`} />
                {isExpanded && (
                  <span className="text-[10px] font-black uppercase tracking-widest text-left whitespace-nowrap animate-in fade-in duration-200">
                    {sidebarOpen ? "Ocultar Barra" : "Fixar Barra"}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </motion.aside>
    </>
  );
}
