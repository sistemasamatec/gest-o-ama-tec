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
  Clock,
  Truck,
  BarChart3,
  UserCog,
  LogOut,
  Settings,
  Calendar,
  Target,
  ShoppingCart,
  ChevronLeft,
  Heart,
  Boxes,
  Palmtree,
  Compass,
  Handshake,
  FileCheck,
  Search,
  ChevronDown,
  X,
  Plus,
  Building2,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { Logo } from "./Logo";
import { usePermission } from "../hooks/usePermission";
import { PWAInstallButton } from "./PWAInstallButton";
import type { Branch } from "../types";
import {
  MODULE_SUBMENUS,
  buildBranchSummaries,
  doesTabMatchSearch,
  normalizeSidebarSearch,
} from "../lib/sidebarHelpers";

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
    roles: ["admin", "gerente", "vendedor"],
  },
  {
    id: "pos",
    icon: <ShoppingCart size={20} />,
    label: "POS / Ponto de Venda",
    section: "KATUKESA",
    roles: ["admin", "gerente", "vendedor", "caixa"],
  },
  {
    id: "analytics",
    icon: <BarChart3 size={20} />,
    label: "Análise",
    section: "KATUKESA",
    roles: ["admin", "gerente", "vendedor", "financeiro"],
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
    roles: ["admin", "gerente"],
  },
  // BUKULU (Gestão)
  {
    id: "finance",
    icon: <Wallet size={20} />,
    label: "Financeiro",
    section: "BUKULU",
    roles: ["admin", "gerente", "financeiro"],
  },
  {
    id: "procurement",
    icon: <Truck size={20} />,
    label: "Compras",
    section: "BUKULU",
    roles: ["admin", "gerente", "vendedor", "financeiro"],
  },
  {
    id: "hr",
    icon: <Users size={20} />,
    label: "RH Estratégico",
    section: "BUKULU",
    roles: ["admin", "gerente", "rh"],
  },
  {
    id: "occupational_health",
    icon: <Heart size={20} />,
    label: "Saúde Ocupacional",
    section: "BUKULU",
    roles: ["admin", "gerente", "tecnico", "rh"],
  },
  {
    id: "employee_portal",
    icon: <UserCheck size={20} />,
    label: "Portal Colaborador",
    section: "BUKULU",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh", "caixa", "atendente"],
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
    roles: ["admin"],
  },

  // AMA TEC (Operacional)
  {
    id: "connect",
    icon: <Handshake size={20} />,
    label: "Ama Tec 365",
    section: "AMA TEC",
    roles: ["admin", "gerente", "vendedor"],
  },
  {
    id: "portal_management",
    icon: <Globe size={20} />,
    label: "Portal do Cliente",
    section: "AMA TEC",
    roles: ["admin", "gerente", "vendedor"],
  },
  {
    id: "schedules",
    icon: <Calendar size={20} />,
    label: "Agendamentos",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "caixa", "atendente", "gestor"],
  },
  {
    id: "bookings",
    icon: <Globe size={20} />,
    label: "Pedidos do Site",
    section: "AMA TEC",
    roles: ["admin", "gerente", "vendedor", "caixa", "atendente", "gestor"],
  },
  {
    id: "os",
    icon: <ClipboardList size={20} />,
    label: "Ordens de Serviço",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "caixa", "atendente", "gestor"],
  },
  {
    id: "equipment",
    icon: <Smartphone size={20} />,
    label: "Equipamentos",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "caixa", "gestor"],
  },
  {
    id: "maintenance",
    icon: <ShieldCheck size={20} />,
    label: "Manutenção & Contratos",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "gestor"],
  },
  {
    id: "clients",
    icon: <Users size={20} />,
    label: "Clientes",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "caixa", "atendente", "gestor"],
  },
  {
    id: "stock",
    icon: <Package size={20} />,
    label: "Stock Comercial / Peças",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "caixa"],
  },
  {
    id: "internal_inventory",
    icon: <Boxes size={20} />,
    label: "Inventário & Património",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "caixa"],
  },
  {
    id: "official_documents",
    icon: <FileText size={20} />,
    label: "Documentos Oficiais",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "rh"],
  },
];

export const SECTION_ORDER = ["KATUKESA", "BUKULU", "AMA TEC"];
export const SECTIONS_DATA: Record<string, { subtitle: string }> = {
  KATUKESA: { subtitle: "Sistema / Núcleo" },
  BUKULU: { subtitle: "Gestão / Administração" },
  "AMA TEC": { subtitle: "Operação / Serviços" },
};

export interface SidebarPendingCounts {
  schedules?: number;
  finance?: number;
  hr?: number;
  bookings?: number;
}

export interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: any) => void;
  setViewState: (view: any) => void;
  darkMode: boolean;
  currentUserData: any;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  isDesktop: boolean;
  pendingSchedulesCount?: number;
  pendingCounts?: SidebarPendingCounts;
  branches?: Branch[];
  activeBranchId?: string | null;
  onSelectBranch?: (branchId: string | null) => void;
  orders?: Array<{ branchId?: string }>;
  transactions?: Array<{ branchId?: string }>;
  activeFinanceSubTab?: string;
  activeSettingsSubTab?: string;
  onNavigateSubTab?: (moduleId: string, subTab: string) => void;
  onQuickAction?: (action: "new_os" | "new_schedule" | "settings") => void;
}

export function Sidebar({
  activeTab,
  setActiveTab,
  setViewState,
  darkMode,
  currentUserData,
  sidebarOpen,
  setSidebarOpen,
  isDesktop,
  pendingSchedulesCount = 0,
  pendingCounts,
  branches = [],
  activeBranchId,
  onSelectBranch,
  orders = [],
  transactions = [],
  activeFinanceSubTab,
  activeSettingsSubTab,
  onNavigateSubTab,
  onQuickAction,
}: SidebarProps) {
  const { can, role } = usePermission();
  const [isHovered, setIsHovered] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [collapsedSections, setCollapsedSections] = React.useState<Record<string, boolean>>({});
  const [expandedSubmenus, setExpandedSubmenus] = React.useState<Record<string, boolean>>({});
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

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
        "employee_portal",
        "my_leaves",
        "internal_documents",
        "official_documents",
        "occupational_health",
      ];
      if (!allowed.includes(tab.id)) return false;
    }

    if (tab.id === "finance") return can("manage_finance");
    if (tab.id === "hr") return effectiveRole === "admin" || effectiveRole === "gerente" || effectiveRole === "rh";
    if (tab.id === "settings") return effectiveRole === "admin" || effectiveRole === "gerente";
    if (tab.id === "users") return can("manage_team");

    return tab.roles.includes(effectiveRole);
  });

  const normalizedQuery = normalizeSidebarSearch(searchTerm);
  const filteredTabs = normalizedQuery
    ? tabs.filter((tab) =>
        doesTabMatchSearch(tab, SECTIONS_DATA[tab.section]?.subtitle || "", normalizedQuery),
      )
    : tabs;

  const branchSummaries = React.useMemo(
    () => buildBranchSummaries(branches, orders, transactions),
    [branches, orders, transactions],
  );

  const filteredBranches = React.useMemo(() => {
    if (!normalizedQuery) return branchSummaries;
    return branchSummaries.filter(
      (b) =>
        normalizeSidebarSearch(b.name).includes(normalizedQuery) ||
        normalizeSidebarSearch(b.code).includes(normalizedQuery),
    );
  }, [branchSummaries, normalizedQuery]);

  const isExpanded = isDesktop ? (sidebarOpen || isHovered) : sidebarOpen;
  const sidebarWidth = isDesktop ? (isExpanded ? 268 : 74) : (sidebarOpen ? 272 : 0);
  const sidebarX = isDesktop ? 0 : (sidebarOpen ? 0 : -320);
  const sidebarOpacity = isDesktop ? 1 : (sidebarOpen ? 1 : 0);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!sidebarOpen) {
          setSidebarOpen(true);
        }
        window.setTimeout(() => {
          searchInputRef.current?.focus();
        }, 120);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen, setSidebarOpen]);

  // Automatically expand submenu of active tab if it has one
  React.useEffect(() => {
    if (activeTab === "finance" || activeTab === "invoices" || activeTab === "payroll") {
      setExpandedSubmenus((prev) => ({ ...prev, finance: true }));
    } else if (activeTab === "hr" || activeTab === "employees" || activeTab === "attendance") {
      setExpandedSubmenus((prev) => ({ ...prev, hr: true }));
    } else if (activeTab === "settings" || activeTab === "notifications" || activeTab === "sync" || activeTab === "audit") {
      setExpandedSubmenus((prev) => ({ ...prev, settings: true }));
    }
  }, [activeTab]);

  const handleOpenSearch = () => {
    if (!sidebarOpen) {
      setSidebarOpen(true);
    }
    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 120);
  };

  const toggleSection = (sectionName: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [sectionName]: !prev[sectionName],
    }));
  };

  const toggleSubmenu = (tabId: string) => {
    setExpandedSubmenus((prev) => ({
      ...prev,
      [tabId]: !prev[tabId],
    }));
  };

  const getBadgeCountForTab = (tabId: string): number => {
    if (tabId === "schedules") return Number(pendingCounts?.schedules ?? pendingSchedulesCount) || 0;
    if (tabId === "finance") return Number(pendingCounts?.finance) || 0;
    if (tabId === "hr") return Number(pendingCounts?.hr) || 0;
    if (tabId === "bookings") return Number(pendingCounts?.bookings) || 0;
    return 0;
  };

  const displayName =
    currentUserData?.name ||
    currentUserData?.displayName ||
    currentUserData?.email?.split("@")[0] ||
    "Utilizador";
  const displayEmail = currentUserData?.email || "";
  const initials =
    displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part: string) => part[0]?.toUpperCase() || "")
      .join("") || "AT";

  const canManageBranches = effectiveRole === "admin" || effectiveRole === "gerente";
  const canQuickSchedule = effectiveRole !== "tecnico";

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
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Glassy Floating Sidebar Container */}
      <motion.aside
        initial={false}
        animate={{
          x: sidebarX,
          width: sidebarWidth,
          opacity: sidebarOpacity,
        }}
        onMouseEnter={() => isDesktop && setIsHovered(true)}
        onMouseLeave={() => isDesktop && setIsHovered(false)}
        transition={{ type: "spring", stiffness: 360, damping: 34 }}
        className={`fixed lg:static inset-y-0 left-0 z-50 flex flex-col overflow-hidden backdrop-blur-2xl transition-colors duration-300 max-h-[100dvh] lg:my-2.5 lg:ml-2.5 lg:h-[calc(100dvh-1.25rem)] rounded-r-[26px] lg:rounded-[26px] border ${
          darkMode
            ? "bg-[#111827]/78 border-white/12 text-slate-100 shadow-[0_20px_50px_rgba(2,6,23,0.65),inset_0_1px_0_rgba(255,255,255,0.12)]"
            : "bg-white/82 border-slate-200/80 text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.85)]"
        }`}
      >
        {/* Subtle Glass Specular Gradient Backdrop */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${
            darkMode
              ? "bg-[radial-gradient(120%_65%_at_15%_0%,rgba(59,130,246,0.14),transparent_60%),radial-gradient(100%_60%_at_90%_100%,rgba(14,165,233,0.10),transparent_60%)]"
              : "bg-[radial-gradient(120%_65%_at_15%_0%,rgba(59,130,246,0.08),transparent_55%),radial-gradient(100%_60%_at_90%_100%,rgba(148,163,184,0.08),transparent_60%)]"
          }`}
        />

        <div className="relative z-10 flex flex-col h-full w-full">
          {/* Header Zone */}
          <div
            className={`px-3.5 pt-3.5 pb-3 mobile-landscape-compact flex items-center border-b transition-all duration-300 ${
              darkMode ? "border-white/10" : "border-slate-200/70"
            } ${!isExpanded && isDesktop ? "flex-col justify-center gap-2.5" : "justify-between gap-2"}`}
          >
            <div className={`flex items-center min-w-0 ${!isExpanded && isDesktop ? "justify-center" : "gap-2.5"}`}>
              <Logo size="small" className="shrink-0 shadow-sm shadow-cyan-500/15" />
              {(isExpanded || !isDesktop) && (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "auto" }}
                  exit={{ opacity: 0, width: 0 }}
                  className="overflow-hidden whitespace-nowrap min-w-0"
                >
                  <h1
                    className={`text-xs font-black uppercase tracking-tight truncate ${
                      darkMode ? "text-white" : "text-slate-900"
                    }`}
                  >
                    Ama Tec 365
                  </h1>
                  <p className="text-[9px] font-bold text-brand-accent uppercase tracking-wider truncate">
                    Gestão Profissional
                  </p>
                </motion.div>
              )}
            </div>

            {isDesktop ? (
              <button
                type="button"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                aria-label={sidebarOpen ? "Recolher barra lateral" : "Fixar barra lateral"}
                title={sidebarOpen ? "Recolher barra" : "Fixar barra"}
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  darkMode
                    ? "bg-white/10 hover:bg-white/18 border-white/15 text-slate-200"
                    : "bg-white/90 hover:bg-white border-slate-200/90 text-slate-600 shadow-xs"
                }`}
              >
                <ChevronLeft
                  size={15}
                  className={`transition-transform duration-300 ${!sidebarOpen ? "rotate-180" : ""}`}
                />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Fechar menu"
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border ${
                  darkMode
                    ? "bg-white/10 hover:bg-white/18 border-white/15 text-slate-200"
                    : "bg-white/90 hover:bg-white border-slate-200 text-slate-600"
                }`}
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Search Quick-Jump Control */}
          <div className="px-3 pt-2.5 pb-1.5">
            {isExpanded || !isDesktop ? (
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border transition-colors ${
                  darkMode
                    ? "bg-white/[0.06] border-white/10 focus-within:border-brand-accent/60 focus-within:bg-white/[0.09]"
                    : "bg-slate-900/[0.04] border-slate-200/80 focus-within:border-brand-accent/60 focus-within:bg-white/95"
                }`}
              >
                <Search
                  size={14}
                  className={`shrink-0 ${darkMode ? "text-slate-400" : "text-slate-500"}`}
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar módulo..."
                  aria-label="Buscar módulo no menu"
                  className={`w-full bg-transparent text-xs font-medium border-none focus:border-transparent focus:ring-0 focus:outline-none p-0 ${
                    darkMode
                      ? "text-white placeholder:text-slate-400"
                      : "text-slate-900 placeholder:text-slate-500"
                  }`}
                />
                {searchTerm ? (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    aria-label="Limpar pesquisa"
                    className={`p-0.5 rounded-md transition-colors ${
                      darkMode ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    <X size={13} />
                  </button>
                ) : (
                  <kbd
                    className={`hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono rounded border shrink-0 ${
                      darkMode
                        ? "bg-white/8 border-white/12 text-slate-400"
                        : "bg-white/80 border-slate-200 text-slate-500"
                    }`}
                  >
                    ⌘K
                  </kbd>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleOpenSearch}
                title="Buscar módulo (Ctrl+K)"
                aria-label="Buscar módulo"
                className={`w-full h-10 rounded-xl flex items-center justify-center border transition-all ${
                  darkMode
                    ? "bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-slate-300"
                    : "bg-slate-900/[0.04] hover:bg-white border-slate-200/80 text-slate-600"
                }`}
              >
                <Search size={17} />
              </button>
            )}
          </div>

          {/* Navigation Sections */}
          <nav className="flex-1 px-2.5 space-y-4 overflow-y-auto py-2 custom-scrollbar">
            {filteredTabs.length === 0 && filteredBranches.length === 0 ? (
              <div className="px-3 py-6 text-center">
                <p className={`text-xs font-medium ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
                  Nenhum módulo encontrado para “{searchTerm}”.
                </p>
              </div>
            ) : (
              <>
                {SECTION_ORDER.map((sectionName) => {
                  const sectionTabs = filteredTabs.filter((t) => t.section === sectionName);
                  if (sectionTabs.length === 0) return null;

                  const isSectionCollapsed = !normalizedQuery && Boolean(collapsedSections[sectionName]);

                  return (
                    <div key={sectionName} className="space-y-1">
                      {isExpanded || !isDesktop ? (
                        <button
                          type="button"
                          onClick={() => toggleSection(sectionName)}
                          className={`w-full flex items-center justify-between px-2.5 py-1 rounded-lg transition-colors text-left ${
                            darkMode ? "hover:bg-white/[0.04]" : "hover:bg-slate-900/[0.03]"
                          }`}
                        >
                          <div className="min-w-0">
                            <p
                              className={`text-[10px] font-black tracking-widest uppercase ${
                                darkMode ? "text-slate-400" : "text-slate-500"
                              }`}
                            >
                              {sectionName}
                            </p>
                            <p
                              className={`text-[9px] font-semibold truncate ${
                                darkMode ? "text-slate-500" : "text-slate-400"
                              }`}
                            >
                              {SECTIONS_DATA[sectionName].subtitle}
                            </p>
                          </div>
                          <ChevronDown
                            size={14}
                            className={`shrink-0 transition-transform duration-200 ${
                              darkMode ? "text-slate-500" : "text-slate-400"
                            } ${isSectionCollapsed ? "-rotate-90" : ""}`}
                          />
                        </button>
                      ) : (
                        <div
                          className={`my-2.5 border-t mx-2 ${
                            darkMode ? "border-white/10" : "border-slate-200/80"
                          }`}
                        />
                      )}

                      {!isSectionCollapsed &&
                        sectionTabs.map((tab) => {
                          const isTabActive =
                            activeTab === tab.id ||
                            (tab.id === "finance" && (activeTab === "invoices" || activeTab === "payroll")) ||
                            (tab.id === "hr" && (activeTab === "employees" || activeTab === "attendance")) ||
                            (tab.id === "settings" && (activeTab === "notifications" || activeTab === "sync" || activeTab === "audit"));

                          const pendingCount = getBadgeCountForTab(tab.id);
                          const showPendingCount = pendingCount > 0;
                          const subItems = MODULE_SUBMENUS[tab.id];
                          const hasSubmenu = Boolean(subItems && subItems.length > 0 && onNavigateSubTab);
                          const isSubmenuOpen =
                            hasSubmenu &&
                            (isExpanded || !isDesktop) &&
                            (Boolean(expandedSubmenus[tab.id]) || Boolean(normalizedQuery));

                          return (
                            <div key={tab.id} className="space-y-0.5">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveTab(tab.id);
                                    setViewState({ type: "list" });
                                    if (window.innerWidth < 1024) setSidebarOpen(false);
                                  }}
                                  className={`flex-1 min-w-0 min-h-[40px] flex items-center rounded-xl transition-all duration-200 group relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                                    isTabActive
                                      ? darkMode
                                        ? "bg-white/[0.16] text-white border border-white/22 shadow-[0_8px_20px_rgba(2,6,23,0.35),inset_0_1px_0_rgba(255,255,255,0.22)]"
                                        : "bg-white text-slate-900 border border-slate-200/90 shadow-[0_6px_18px_rgba(15,23,42,0.08)]"
                                      : darkMode
                                        ? "text-slate-300 border border-transparent hover:bg-white/[0.07] hover:text-white"
                                        : "text-slate-600 border border-transparent hover:bg-slate-900/[0.045] hover:text-slate-900"
                                  } ${!isExpanded && isDesktop ? "justify-center px-0 gap-0" : "px-3 py-2 gap-3"}`}
                                  title={!isExpanded && isDesktop ? tab.label : undefined}
                                >
                                  <span
                                    className={`shrink-0 transition-transform duration-200 ${
                                      isTabActive
                                        ? darkMode
                                          ? "text-sky-300 scale-105"
                                          : "text-brand-600 scale-105"
                                        : "group-hover:scale-105"
                                    }`}
                                  >
                                    {tab.icon}
                                  </span>

                                  {(isExpanded || !isDesktop) && (
                                    <span
                                      className={`text-xs tracking-wide whitespace-nowrap truncate flex-1 text-left ${
                                        isTabActive ? "font-bold" : "font-semibold"
                                      }`}
                                    >
                                      {tab.label}
                                    </span>
                                  )}

                                  {showPendingCount && (
                                    <span
                                      className={`tabular-nums font-bold leading-none shrink-0 ${
                                        !isExpanded && isDesktop
                                          ? "absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full text-[9px] bg-brand-600 text-white"
                                          : darkMode
                                            ? "text-[11px] text-sky-300 bg-sky-500/20 px-1.5 py-0.5 rounded-md"
                                            : "text-[11px] text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded-md"
                                      }`}
                                    >
                                      {pendingCount}
                                    </span>
                                  )}
                                </button>

                                {hasSubmenu && (isExpanded || !isDesktop) && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleSubmenu(tab.id);
                                    }}
                                    aria-label={`Alternar submenu ${tab.label}`}
                                    aria-expanded={isSubmenuOpen}
                                    className={`w-7 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                      darkMode
                                        ? "text-slate-400 hover:text-white hover:bg-white/10"
                                        : "text-slate-400 hover:text-slate-700 hover:bg-slate-900/5"
                                    }`}
                                  >
                                    <ChevronDown
                                      size={14}
                                      className={`transition-transform duration-200 ${
                                        isSubmenuOpen ? "rotate-0" : "-rotate-90"
                                      }`}
                                    />
                                  </button>
                                )}
                              </div>

                              {/* Accordion Submenu */}
                              <AnimatePresence initial={false}>
                                {isSubmenuOpen && subItems && (
                                  <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    transition={{ duration: 0.16 }}
                                    className="overflow-hidden pl-6 pr-1 space-y-0.5 py-0.5"
                                  >
                                    {subItems
                                      .filter(
                                        (sub) =>
                                          !normalizedQuery ||
                                          normalizeSidebarSearch(sub.label).includes(normalizedQuery) ||
                                          normalizeSidebarSearch(tab.label).includes(normalizedQuery),
                                      )
                                      .map((sub) => {
                                        const isSubActive =
                                          isTabActive &&
                                          ((tab.id === "finance" &&
                                            ((activeTab === "invoices" && sub.subTab === "invoices") ||
                                              (activeTab === "payroll" && sub.subTab === "payroll") ||
                                              (activeFinanceSubTab && activeFinanceSubTab === sub.subTab))) ||
                                            (tab.id === "settings" && activeSettingsSubTab === sub.subTab));

                                        return (
                                          <button
                                            key={sub.id}
                                            type="button"
                                            onClick={() => {
                                              onNavigateSubTab?.(tab.id, sub.subTab);
                                              if (window.innerWidth < 1024) setSidebarOpen(false);
                                            }}
                                            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] transition-colors text-left truncate ${
                                              isSubActive
                                                ? darkMode
                                                  ? "bg-brand-accent/20 text-sky-300 font-bold"
                                                  : "bg-brand-50 text-brand-700 font-bold"
                                                : darkMode
                                                  ? "text-slate-400 hover:text-slate-200 hover:bg-white/[0.05] font-medium"
                                                  : "text-slate-500 hover:text-slate-900 hover:bg-slate-900/[0.04] font-medium"
                                            }`}
                                          >
                                            <span
                                              className={`w-1 h-1 rounded-full shrink-0 ${
                                                isSubActive
                                                  ? "bg-brand-accent"
                                                  : darkMode
                                                    ? "bg-slate-600"
                                                    : "bg-slate-300"
                                              }`}
                                            />
                                            <span className="truncate">{sub.label}</span>
                                          </button>
                                        );
                                      })}
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          );
                        })}
                    </div>
                  );
                })}

                {/* Secondary Section: Projetos / Centros de Custo (Filiais ERP reais) */}
                {(branchSummaries.length > 0 || canManageBranches) && (isExpanded || !isDesktop) && (
                  <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between px-2.5 py-1">
                      <div className="min-w-0">
                        <p
                          className={`text-[10px] font-black tracking-widest uppercase ${
                            darkMode ? "text-slate-400" : "text-slate-500"
                          }`}
                        >
                          Centros de Custo
                        </p>
                        <p
                          className={`text-[9px] font-semibold truncate ${
                            darkMode ? "text-slate-500" : "text-slate-400"
                          }`}
                        >
                          Filiais & Unidades Ativas
                        </p>
                      </div>

                      {canManageBranches && (
                        <button
                          type="button"
                          onClick={() => {
                            onNavigateSubTab?.("settings", "geral");
                            if (!onNavigateSubTab) {
                              setActiveTab("settings");
                              setViewState({ type: "list" });
                            }
                            if (window.innerWidth < 1024) setSidebarOpen(false);
                          }}
                          title="Gerir ou adicionar filial / centro de custo"
                          aria-label="Adicionar centro de custo"
                          className={`w-6 h-6 rounded-lg flex items-center justify-center border transition-colors shrink-0 ${
                            darkMode
                              ? "bg-white/[0.06] hover:bg-white/[0.14] border-white/12 text-slate-300"
                              : "bg-slate-900/[0.04] hover:bg-white border-slate-200/80 text-slate-600"
                          }`}
                        >
                          <Plus size={13} />
                        </button>
                      )}
                    </div>

                    {onSelectBranch && branchSummaries.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onSelectBranch(null)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] transition-colors ${
                          !activeBranchId
                            ? darkMode
                              ? "bg-brand-accent/20 text-sky-300 font-bold"
                              : "bg-brand-50 text-brand-700 font-bold"
                            : darkMode
                              ? "text-slate-400 hover:text-white hover:bg-white/[0.05] font-medium"
                              : "text-slate-600 hover:text-slate-900 hover:bg-slate-900/[0.04] font-medium"
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Building2 size={13} className="shrink-0" />
                          <span className="truncate">Todas as Unidades</span>
                        </span>
                        <span className="tabular-nums text-[10px] opacity-80">
                          {branchSummaries.length}
                        </span>
                      </button>
                    )}

                    <div className="space-y-0.5">
                      {filteredBranches.map((branch) => {
                        const isSelected = activeBranchId === branch.id;
                        return (
                          <button
                            key={branch.id}
                            type="button"
                            onClick={() => {
                              if (onSelectBranch) {
                                onSelectBranch(isSelected ? null : branch.id);
                              }
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11px] transition-colors ${
                              isSelected
                                ? darkMode
                                  ? "bg-white/[0.12] text-white font-bold border border-white/15"
                                  : "bg-white text-slate-900 font-bold border border-slate-200/80 shadow-xs"
                                : darkMode
                                  ? "text-slate-300 hover:bg-white/[0.05] font-medium"
                                  : "text-slate-600 hover:bg-slate-900/[0.04] font-medium"
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  branch.isMain ? "bg-brand-accent" : "bg-emerald-500"
                                }`}
                              />
                              <span className="truncate">{branch.name}</span>
                            </span>
                            <span
                              className={`tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                darkMode
                                  ? "bg-white/8 text-slate-300"
                                  : "bg-slate-900/[0.05] text-slate-600"
                              }`}
                            >
                              {branch.recordCount}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </nav>

          {/* Footer: Discrete Status Card, Quick Shortcuts, User Identity & Logout */}
          <div
            className={`p-3 border-t space-y-2 ${
              darkMode ? "border-white/10" : "border-slate-200/70"
            }`}
          >
            {/* Status / Quick Shortcuts Card (Expanded mode) */}
            {(isExpanded || !isDesktop) && (
              <div
                className={`rounded-xl px-2.5 py-2 border transition-colors ${
                  darkMode
                    ? "bg-white/[0.04] border-white/10"
                    : "bg-slate-900/[0.025] border-slate-200/70"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ShieldCheck size={13} className="text-emerald-500 shrink-0" />
                    <span
                      className={`text-[10px] font-bold truncate ${
                        darkMode ? "text-slate-200" : "text-slate-700"
                      }`}
                    >
                      AGT · Isenção 0% IVA
                    </span>
                  </div>
                  <span
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 ${
                      darkMode ? "bg-brand-accent/20 text-sky-300" : "bg-brand-50 text-brand-700"
                    }`}
                  >
                    365
                  </span>
                </div>

                {onQuickAction && (
                  <div className="mt-2 flex items-center gap-1.5">
                    {canQuickSchedule && (
                      <button
                        type="button"
                        onClick={() => {
                          onQuickAction("new_schedule");
                          if (window.innerWidth < 1024) setSidebarOpen(false);
                        }}
                        className={`flex-1 py-1 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                          darkMode
                            ? "bg-brand-accent/20 hover:bg-brand-accent/30 text-sky-200"
                            : "bg-brand-50 hover:bg-brand-100 text-brand-700"
                        }`}
                        title="Novo Agendamento"
                      >
                        <Calendar size={11} />
                        <span>Agendar</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onQuickAction("new_os");
                        if (window.innerWidth < 1024) setSidebarOpen(false);
                      }}
                      className={`flex-1 py-1 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                        darkMode
                          ? "bg-white/10 hover:bg-white/16 text-slate-200"
                          : "bg-white hover:bg-slate-100 text-slate-700 border border-slate-200/80"
                      }`}
                      title="Nova Ordem de Serviço"
                    >
                      <Sparkles size={11} />
                      <span>Nova OS</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <div
              className={`flex items-center rounded-xl transition-all ${
                darkMode
                  ? "bg-white/[0.05] border border-white/10"
                  : "bg-slate-900/[0.035] border border-slate-200/70"
              } ${!isExpanded && isDesktop ? "justify-center p-1.5" : "gap-2.5 px-2.5 py-2"}`}
              title={!isExpanded && isDesktop ? `${displayName} (${effectiveRole})` : undefined}
            >
              {currentUserData?.photoURL ? (
                <img
                  src={currentUserData.photoURL}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/25"
                />
              ) : (
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                    darkMode
                      ? "bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-sm"
                      : "bg-gradient-to-br from-brand-600 to-slate-900 text-white shadow-sm"
                  }`}
                >
                  {initials}
                </div>
              )}

              {(isExpanded || !isDesktop) && (
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-bold truncate ${
                      darkMode ? "text-white" : "text-slate-900"
                    }`}
                  >
                    {displayName}
                  </p>
                  <p
                    className={`text-[10px] truncate ${
                      darkMode ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    {effectiveRole.toUpperCase()}
                    {displayEmail ? ` · ${displayEmail}` : ""}
                  </p>
                </div>
              )}

              {(isExpanded || !isDesktop) && canManageBranches && onQuickAction && (
                <button
                  type="button"
                  onClick={() => {
                    onQuickAction("settings");
                    if (window.innerWidth < 1024) setSidebarOpen(false);
                  }}
                  title="Definições rápidas"
                  aria-label="Abrir definições"
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    darkMode
                      ? "text-slate-400 hover:text-white hover:bg-white/10"
                      : "text-slate-500 hover:text-slate-900 hover:bg-white"
                  }`}
                >
                  <Settings size={14} />
                </button>
              )}
            </div>

            <PWAInstallButton collapsed={!isExpanded && isDesktop} darkMode={darkMode} />

            <button
              type="button"
              onClick={() => {
                localStorage.removeItem("mock_user");
                signOut(auth).catch(() => {});
                window.location.reload();
              }}
              className={`w-full min-h-[40px] flex items-center rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
                darkMode
                  ? "text-red-300 hover:bg-red-500/15 hover:text-red-200"
                  : "text-red-600 hover:bg-red-50"
              } ${!isExpanded && isDesktop ? "justify-center px-0 gap-0" : "px-3 py-2 gap-3"}`}
              title={!isExpanded && isDesktop ? "Sair do Sistema" : undefined}
            >
              <LogOut size={18} className="shrink-0" />
              {(isExpanded || !isDesktop) && (
                <span className="text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                  Sair do Sistema
                </span>
              )}
            </button>
          </div>
        </div>
      </motion.aside>
    </>
  );
}
