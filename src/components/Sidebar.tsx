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
  Search,
  ChevronDown,
  X,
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
    roles: ["admin", "gerente", "tecnico", "vendedor", "caixa"],
  },
  {
    id: "bookings",
    icon: <Globe size={20} />,
    label: "Pedidos do Site",
    section: "AMA TEC",
    roles: ["admin", "gerente", "vendedor", "caixa"],
  },
  {
    id: "os",
    icon: <ClipboardList size={20} />,
    label: "Ordens de Serviço",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "caixa"],
  },
  {
    id: "equipment",
    icon: <Smartphone size={20} />,
    label: "Equipamentos",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "caixa"],
  },
  {
    id: "clients",
    icon: <Users size={20} />,
    label: "Clientes",
    section: "AMA TEC",
    roles: ["admin", "gerente", "tecnico", "vendedor", "financeiro", "caixa"],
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

const normalizeSearchText = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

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
  const [searchTerm, setSearchTerm] = React.useState("");
  const [collapsedSections, setCollapsedSections] = React.useState<Record<string, boolean>>({});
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

  const normalizedQuery = normalizeSearchText(searchTerm);
  const filteredTabs = normalizedQuery
    ? tabs.filter((tab) => {
        const labelMatch = normalizeSearchText(tab.label).includes(normalizedQuery);
        const sectionMatch = normalizeSearchText(tab.section).includes(normalizedQuery);
        const subtitleMatch = normalizeSearchText(SECTIONS_DATA[tab.section]?.subtitle || "").includes(normalizedQuery);
        return labelMatch || sectionMatch || subtitleMatch;
      })
    : tabs;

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

  const displayName =
    currentUserData?.name ||
    currentUserData?.displayName ||
    currentUserData?.email?.split("@")[0] ||
    "Utilizador";
  const displayEmail = currentUserData?.email || "";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part: string) => part[0]?.toUpperCase() || "")
    .join("") || "AT";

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
                    Ama Tec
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
                  placeholder="Pesquisar módulo..."
                  aria-label="Pesquisar módulo no menu"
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
                title="Pesquisar módulo (Ctrl+K)"
                aria-label="Pesquisar módulo"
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
            {filteredTabs.length === 0 ? (
              <div className="px-3 py-6 text-center">
                <p className={`text-xs font-medium ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
                  Nenhum módulo encontrado para “{searchTerm}”.
                </p>
              </div>
            ) : (
              SECTION_ORDER.map((sectionName) => {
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

                        const showPendingCount = tab.id === "schedules" && Number(pendingSchedulesCount) > 0;

                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setActiveTab(tab.id);
                              setViewState({ type: "list" });
                              if (window.innerWidth < 1024) setSidebarOpen(false);
                            }}
                            className={`w-full min-h-[42px] flex items-center rounded-xl transition-all duration-200 group relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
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
                                      ? "text-[11px] text-sky-300 bg-sky-500/20 px-2 py-0.5 rounded-md"
                                      : "text-[11px] text-brand-700 bg-brand-50 px-2 py-0.5 rounded-md"
                                }`}
                              >
                                {pendingSchedulesCount}
                              </span>
                            )}
                          </button>
                        );
                      })}
                  </div>
                );
              })
            )}
          </nav>

          {/* Footer: Real User Identity & Logout */}
          <div
            className={`p-3 border-t space-y-2 ${
              darkMode ? "border-white/10" : "border-slate-200/70"
            }`}
          >
            <div
              className={`flex items-center rounded-xl transition-all ${
                darkMode ? "bg-white/[0.05] border border-white/10" : "bg-slate-900/[0.035] border border-slate-200/70"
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
            </div>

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
