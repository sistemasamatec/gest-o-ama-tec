import React, { useState, useEffect } from "react";
import {
  Save,
  Building2,
  Hash,
  MapPin,
  Phone,
  Mail,
  CreditCard,
  Landmark,
  ShieldCheck,
  Upload,
  X,
  AlertOctagon,
  Trash2,
  Bell,
  RefreshCw,
  FileSpreadsheet,
  History,
  Database,
  Globe,
  Sliders,
  Palette,
  User,
} from "lucide-react";
import { motion } from "motion/react";
import { CompanyInfo } from "../types";
import { OFFICIAL_COMPANY_INFO, mergeWithOfficialCompanyInfo } from "../config/company";
import { db, auth } from "../firebase";
import {
  doc,
  getDoc,
  setDoc,
  query,
  collection,
  where,
  getDocs,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import {
  handleFirestoreError,
  OperationType,
  cleanForFirestore,
} from "../firebaseUtils";
import { useAuth } from "../contexts/AuthContext";
import { useAudit } from "../hooks/useAudit";
import { BranchSettings } from "./BranchSettings";
import { SyncPanel } from "./SyncPanel";
import { NotificationsView } from "./NotificationsView";
import { AuditLogView } from "./AuditLogView";
import { BackupManager } from "./BackupManager";
import { WebIntegrationSettings } from "./WebIntegrationSettings";
import { SaftExportPanel } from "./SaftExportPanel";
import { AgtSubmissionsPanel } from "./AgtSubmissionsPanel";
import { SystemThemeSettings } from "./SystemThemeSettings";

interface SettingsViewProps {
  darkMode: boolean;
  onSetDarkMode?: (dark: boolean) => void;
  showToast: (message: string, type?: "success" | "error") => void;
  notificationConfigs?: any[]; // Array of NotificationConfig
  onUpdateNotification?: (config: any) => void;
  onDeleteNotification?: (id: string) => void;
  onAddNotification?: () => void;
  auditLogs?: any[]; // Array of AuditLog
  initialTab?: "geral" | "theme" | "notifications" | "sync" | "audit" | "negotiation" | "backup" | "web" | "saft";
  onRestoreLog?: (log: any) => void;
  loading?: boolean;
}

export function SettingsSkeleton() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-8 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-2">
          <div className="h-7 w-48 bg-slate-200 dark:bg-slate-700 rounded-xl" />
          <div className="h-4 w-80 bg-slate-100 dark:bg-slate-700/60 rounded-md" />
        </div>
        <div className="h-11 w-44 bg-slate-200 dark:bg-slate-700 rounded-2xl shrink-0" />
      </div>

      {/* Tabs Bar Skeleton */}
      <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl w-fit overflow-x-auto max-w-full">
        {[1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div key={i} className="h-9 w-28 bg-slate-200 dark:bg-slate-800 rounded-xl shrink-0" />
        ))}
      </div>

      {/* Main Settings 2-Column Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Left Card Skeleton */}
        <div className="p-6 rounded-3xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-6 shadow-sm">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800" />
            <div className="h-4 w-40 bg-slate-200 dark:bg-slate-700 rounded" />
          </div>

          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-3 w-28 bg-slate-100 dark:bg-slate-700/60 rounded" />
                <div className="h-11 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl" />
              </div>
            ))}
          </div>
        </div>

        {/* Right Card Skeleton */}
        <div className="p-6 rounded-3xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-6 shadow-sm">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800" />
            <div className="h-4 w-44 bg-slate-200 dark:bg-slate-700 rounded" />
          </div>

          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-3 w-28 bg-slate-100 dark:bg-slate-700/60 rounded" />
                <div className="h-11 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export const DefinicoesSkeleton = SettingsSkeleton;

export const SettingsView: React.FC<SettingsViewProps> = ({
  darkMode,
  onSetDarkMode,
  showToast,
  notificationConfigs = [],
  onUpdateNotification,
  onDeleteNotification,
  onAddNotification,
  auditLogs = [],
  initialTab = "geral",
  onRestoreLog,
  loading: externalLoading,
}) => {
  const { currentUserData, companyInfo: contextCompanyInfo } = useAuth();
  const { logAction } = useAudit();
  // Super admin = flag no perfil OU conta mestre com email verificado (igual ao firestore.rules)
  const authEmail = (auth.currentUser?.email || "").toLowerCase();
  const isMasterAdmin =
    authEmail === "josuefranciscojaime@gmail.com" && auth.currentUser?.emailVerified === true;
  const isSuperAdmin = currentUserData?.isSuperAdmin === true || isMasterAdmin;
  const [wipeConfirmText, setWipeConfirmText] = useState("");
  const [activeTab, setActiveTab] = useState<"geral" | "theme" | "notifications" | "sync" | "audit" | "negotiation" | "backup" | "web" | "saft">(initialTab as any);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab as any);
    }
  }, [initialTab]);
  const [loading, setLoading] = useState(true);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasLoadedContext, setHasLoadedContext] = useState(false);
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo>(OFFICIAL_COMPANY_INFO);
  const [error, setError] = useState<any>(null);
  const [confirmWipe, setConfirmWipe] = useState<{
    collections: string[];
    successMsg: string;
  } | null>(null);

  // Fallback to transition smoothly from skeleton
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        if (contextCompanyInfo) {
          if (!hasLoadedContext) {
            setCompanyInfo(mergeWithOfficialCompanyInfo(contextCompanyInfo));
            setHasLoadedContext(true);
          }
        } else {
          const docRef = doc(db, "companies", "amatec");
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setCompanyInfo(mergeWithOfficialCompanyInfo(docSnap.data() as CompanyInfo));
            setHasLoadedContext(true);
          }
        }
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.GET, "settings/company");
        } catch (e) {
          setError(e);
        }
      } finally {
        setLoading(false);
        setIsInitialLoading(false);
      }
    };
    fetchSettings();
  }, [contextCompanyInfo, hasLoadedContext]);

  const handleSave = async () => {
    setSaving(true);
    try {
      // Clean companyInfo to remove undefined values
      const cleanCompanyInfo = {
        ...cleanForFirestore({
          ...companyInfo,
          responsibleName: (companyInfo.responsibleName || "").trim().slice(0, 120),
        }),
        companyId: "amatec",
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, "companies", "amatec"), cleanCompanyInfo, {
        merge: true,
      });
      showToast("Definições guardadas com sucesso!");
    } catch (error) {
      showToast("Erro ao guardar definições", "error");
      try {
        handleFirestoreError(error, OperationType.WRITE, "settings/company");
      } catch (e) {
        setError(e);
      }
    } finally {
      setSaving(false);
    }
  };

  const performWipe = async () => {
    if (!confirmWipe) return;
    if (!isSuperAdmin || wipeConfirmText !== "APAGAR") return;

    // Faturas (imutabilidade fiscal) e trilha de auditoria nunca são apagadas
    const PROTECTED = ["invoices", "auditLogs", "audit_logs"];
    const toWipe = confirmWipe.collections.filter((c) => !PROTECTED.includes(c));

    setSaving(true);
    try {
      showToast("A apagar dados...");
      await logAction(
        "WIPE_DATA",
        "finance",
        `Super admin apagou as coleções: ${toWipe.join(", ")}`,
      );
      for (const colName of toWipe) {
        let q = collection(db, colName) as any;

        const snapshot = await getDocs(q);
        const batch = snapshot.docs.map((d) =>
          deleteDoc(doc(db, colName, d.id)),
        );
        await Promise.all(batch);
      }
      showToast(confirmWipe.successMsg, "success");
      setConfirmWipe(null);
      setWipeConfirmText("");
    } catch (error) {
      console.error(error);
      showToast("Erro ao apagar dados. Tente novamente.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleWipeFinancialData = () =>
    setConfirmWipe({
      collections: [
        "transactions",
        "payrolls",
        "technicalReports",
        "purchaseOrders",
        "onlinePurchases",
      ],
      successMsg: "Dados financeiros apagados com sucesso!",
    });

  const handleWipeOperationalData = () =>
    setConfirmWipe({
      collections: ["serviceOrders", "clients", "equipment"],
      successMsg:
        "Dados operacionais (OS, Clientes, Equipamentos) apagados com sucesso!",
    });

  const handleWipeStockData = () =>
    setConfirmWipe({
      collections: ["stock", "suppliers"],
      successMsg: "Dados de stock e fornecedores apagados com sucesso!",
    });

  const handleWipeHRData = () =>
    setConfirmWipe({
      collections: [
        "employees",
        "attendance",
        "leaveRequests",
        "performanceReviews",
        "candidates",
      ],
      successMsg: "Dados de Recursos Humanos apagados com sucesso!",
    });

  const handleWipeAllData = () =>
    setConfirmWipe({
      collections: [
        "serviceOrders",
        "clients",
        "equipment",
        "stock",
        "transactions",
        "technicalReports",
        "employees",
        "attendance",
        "online_purchases",
        "suppliers",
        "purchaseOrders",
        "leaveRequests",
        "performanceReviews",
        "candidates",
        "notification_configs",
        "serviceSchedules",
      ],
      successMsg: "Todos os dados do sistema foram apagados com sucesso!",
    });

  if (error) throw error;

  const isLoading = externalLoading !== undefined ? externalLoading : (loading || isInitialLoading);

  if (isLoading) {
    return <SettingsSkeleton />;
  }

  const settingsCategories = [
    {
      group: "Empresa & Perfil",
      items: [
        { id: "geral", label: "Identidade & Geral", desc: "Empresa, NIF, filiais e IVA", icon: Building2 },
        { id: "theme", label: "Tema do Sistema", desc: "Fundo de login e aparência", icon: Palette },
        { id: "negotiation", label: "Negociação", desc: "Regras de descontos e portal", icon: Sliders },
      ],
    },
    {
      group: "Alertas & Fiscal",
      items: [
        { id: "notifications", label: "Notificações", desc: "Canais e regras automáticas", icon: Bell },
        { id: "saft", label: "SAF-T AGT", desc: "Exportação fiscal e submissões", icon: FileSpreadsheet },
        { id: "audit", label: "Segurança & Auditoria", desc: "Registo de ações e restauro", icon: History },
      ],
    },
    {
      group: "Integrações & Dados",
      items: [
        { id: "sync", label: "Sincronização", desc: "Estado de cache e rede", icon: RefreshCw },
        { id: "backup", label: "Backup & BD", desc: "Cópias de segurança", icon: Database },
        { id: "web", label: "Integração Web", desc: "API site e sincronia externa", icon: Globe },
      ],
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2
            className={`text-2xl font-black uppercase tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}
          >
            Configurações
          </h2>
          <p className="text-slate-500 text-sm font-bold">
            Gerencie as definições do sistema, notificações, sincronização e auditoria.
          </p>
        </div>
        
        {["geral", "negotiation", "web"].includes(activeTab) && (
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-3 bg-brand-primary text-white rounded-2xl font-bold text-sm shadow-lg shadow-brand-primary/25 hover:bg-brand-accent transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save size={18} />
            )}
            <span>{saving ? "A Guardar..." : "Guardar Alterações"}</span>
          </button>
        )}
      </div>

      {/* Two-Column Desktop Settings Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation Column */}
        <aside className="lg:col-span-3 lg:sticky lg:top-4 glass-card rounded-2xl p-3 space-y-4">
          {/* Active Profile Summary */}
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10">
            <div className="w-9 h-9 rounded-full bg-brand-primary text-white flex items-center justify-center font-black text-xs shrink-0">
              {(currentUserData?.name || authEmail || "AT").slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {currentUserData?.name || "Administrador"}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {authEmail || "Sessão ativa"}
              </p>
            </div>
          </div>

          <div className="flex lg:flex-col gap-3 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
            {settingsCategories.map((cat) => (
              <div key={cat.group} className="space-y-1 shrink-0 lg:shrink">
                <p className="hidden lg:block px-2.5 text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">
                  {cat.group}
                </p>
                <div className="flex lg:flex-col gap-1">
                  {cat.items.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id as any)}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all whitespace-nowrap lg:whitespace-normal cursor-pointer ${
                          isActive
                            ? "bg-brand-primary text-white dark:bg-brand-accent shadow-sm"
                            : "text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06]"
                        }`}
                      >
                        <Icon size={16} className="shrink-0" />
                        <div className="min-w-0">
                          <span className="block text-xs font-bold leading-tight">
                            {tab.label}
                          </span>
                          <span
                            className={`hidden lg:block text-[10px] truncate mt-0.5 ${
                              isActive ? "text-white/80" : "text-slate-400 dark:text-slate-500"
                            }`}
                          >
                            {tab.desc}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Right Editing Panel */}
        <div className="lg:col-span-9 min-w-0 space-y-6">
      {activeTab === "geral" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Company Identity */}
        <div
          className={`p-6 rounded-3xl border ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"} space-y-6 shadow-sm`}
        >
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="p-2 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 rounded-xl">
              <Building2 size={20} />
            </div>
            <h3
              className={`font-black uppercase text-xs tracking-widest ${darkMode ? "text-white" : "text-slate-900"}`}
            >
              Identidade da Empresa
            </h3>
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Nome da Empresa
              </label>
              <input
                type="text"
                value={companyInfo.name}
                onChange={(e) =>
                  setCompanyInfo({ ...companyInfo, name: e.target.value })
                }
                className={`w-full px-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold text-sm`}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Nome do Responsável
              </label>
              <div className="relative">
                <User
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />
                <input
                  type="text"
                  maxLength={120}
                  placeholder="Ex: João Manuel"
                  value={companyInfo.responsibleName || ""}
                  onChange={(e) =>
                    setCompanyInfo({
                      ...companyInfo,
                      responsibleName: e.target.value,
                    })
                  }
                  className={`w-full pl-12 pr-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold text-sm`}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                NIF
              </label>
              <div className="relative">
                <Hash
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />
                <input
                  type="text"
                  value={companyInfo.nif}
                  onChange={(e) =>
                    setCompanyInfo({ ...companyInfo, nif: e.target.value })
                  }
                  className={`w-full pl-12 pr-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold text-sm`}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Endereço Fiscal
              </label>
              <div className="relative">
                <MapPin
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />
                <input
                  type="text"
                  value={companyInfo.address}
                  onChange={(e) =>
                    setCompanyInfo({ ...companyInfo, address: e.target.value })
                  }
                  className={`w-full pl-12 pr-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold text-sm`}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Logótipo da Empresa
              </label>
              <div className="flex gap-4 items-center">
                <div className="flex-1">
                  <div className="relative">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          if (file.size > 1024 * 1024) {
                            // 1MB limit for Firestore
                            showToast(
                              "A imagem deve ter menos de 1MB",
                              "error",
                            );
                            return;
                          }
                          const reader = new FileReader();
                          reader.onloadend = () => {
                            setCompanyInfo({
                              ...companyInfo,
                              logoUrl: reader.result as string,
                            });
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                      className="hidden"
                      id="logo-upload"
                    />
                    <label
                      htmlFor="logo-upload"
                      className={`cursor-pointer flex items-center justify-center w-full px-4 py-3 rounded-xl border border-dashed ${darkMode ? "bg-slate-800/50 border-slate-600 text-slate-300 hover:bg-slate-800" : "bg-slate-50 border-slate-300 text-slate-600 hover:bg-slate-100"} transition-all font-bold text-sm`}
                    >
                      <Upload size={16} className="mr-2" />
                      Carregar Logótipo
                    </label>
                  </div>
                </div>
                {companyInfo.logoUrl && (
                  <div className="w-16 h-16 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white flex items-center justify-center p-1 relative group">
                    <img
                      src={companyInfo.logoUrl}
                      alt="Logo Preview"
                      className="max-w-full max-h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                    <button
                      onClick={() =>
                        setCompanyInfo({ ...companyInfo, logoUrl: "" })
                      }
                      className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X size={16} className="text-white" />
                    </button>
                  </div>
                )}
              </div>
              <p className="text-[10px] text-slate-400 mt-1 ml-1">
                Tamanho máximo: 1MB. Formatos: PNG, JPG, JPEG, WEBP.
              </p>
            </div>
          </div>
        </div>

        <BranchSettings darkMode={darkMode} showToast={showToast} />

        {/* Contact Info */}
        <div
          className={`p-6 rounded-3xl border ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"} space-y-6 shadow-sm`}
        >
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="p-2 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-xl">
              <Phone size={20} />
            </div>
            <h3
              className={`font-black uppercase text-xs tracking-widest ${darkMode ? "text-white" : "text-slate-900"}`}
            >
              Contactos
            </h3>
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Telefone Principal
              </label>
              <div className="relative">
                <Phone
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />
                <input
                  type="text"
                  value={companyInfo.phone}
                  onChange={(e) =>
                    setCompanyInfo({ ...companyInfo, phone: e.target.value })
                  }
                  className={`w-full pl-12 pr-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold text-sm`}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Telefone Secundário / Alternativo
              </label>
              <div className="relative">
                <Phone
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />
                <input
                  type="text"
                  value={companyInfo.phoneSecondary || ""}
                  onChange={(e) =>
                    setCompanyInfo({ ...companyInfo, phoneSecondary: e.target.value })
                  }
                  placeholder="Ex: 951158866"
                  className={`w-full pl-12 pr-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold text-sm`}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Email
              </label>
              <div className="relative">
                <Mail
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />
                <input
                  type="email"
                  value={companyInfo.email}
                  onChange={(e) =>
                    setCompanyInfo({ ...companyInfo, email: e.target.value })
                  }
                  className={`w-full pl-12 pr-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold text-sm`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Banking Info */}
        <div
          className={`p-6 rounded-3xl border ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"} space-y-6 shadow-sm md:col-span-2`}
        >
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="p-2 bg-amber-100 dark:bg-amber-900/30 text-amber-600 rounded-xl">
              <Landmark size={20} />
            </div>
            <h3
              className={`font-black uppercase text-xs tracking-widest ${darkMode ? "text-white" : "text-slate-900"}`}
            >
              Dados Bancários (Para Faturas)
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Banco
              </label>
              <div className="relative">
                <Landmark
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />
                <input
                  type="text"
                  value={companyInfo.bankName || companyInfo.bank || ""}
                  onChange={(e) =>
                    setCompanyInfo({ ...companyInfo, bankName: e.target.value, bank: e.target.value })
                  }
                  className={`w-full pl-12 pr-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold text-sm`}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Número de Conta
              </label>
              <div className="relative">
                <Hash
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />
                <input
                  type="text"
                  value={companyInfo.accountNumber || ""}
                  onChange={(e) =>
                    setCompanyInfo({ ...companyInfo, accountNumber: e.target.value })
                  }
                  placeholder="Ex: 0040 0000 41151227101 38"
                  className={`w-full pl-12 pr-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold text-sm`}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                IBAN
              </label>
              <div className="relative">
                <CreditCard
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />
                <input
                  type="text"
                  value={companyInfo.iban}
                  onChange={(e) =>
                    setCompanyInfo({ ...companyInfo, iban: e.target.value })
                  }
                  className={`w-full pl-12 pr-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold text-sm`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* AGT Compliance */}
        <div
          className={`p-6 rounded-3xl border ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"} space-y-6 shadow-sm md:col-span-2`}
        >
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-xl">
              <ShieldCheck size={20} />
            </div>
            <h3
              className={`font-black uppercase text-xs tracking-widest ${darkMode ? "text-white" : "text-slate-900"}`}
            >
              Conformidade AGT
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Regime de Tributação (IVA)
              </label>
              <select
                value={companyInfo.taxRegime || "exclusao"}
                onChange={(e) =>
                  setCompanyInfo({
                    ...companyInfo,
                    taxRegime: e.target.value as any,
                  })
                }
                className={`w-full px-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold text-sm appearance-none`}
              >
                <option value="geral">Regime Geral (14%)</option>
                <option value="simplificado">Regime Simplificado (7%)</option>
                <option value="exclusao">
                  Regime de Exclusão / Não Sujeito (0%)
                </option>
              </select>
            </div>

            {(companyInfo.taxRegime || "exclusao") !== "geral" && (
              <>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                    Código de Isenção por Defeito
                  </label>
                  <select
                    value={companyInfo.defaultExemptionCode || "M02"}
                    onChange={(e) =>
                      setCompanyInfo({ ...companyInfo, defaultExemptionCode: e.target.value })
                    }
                    className={`w-full px-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold text-sm appearance-none`}
                  >
                    <option value="M02">M02 - Transmissão de bens e serviços não sujeita</option>
                    <option value="M10">M10 - Isenção Artigo 12.º n.º 1 alínea a) do CIVA</option>
                    <option value="M00">M00 - Isento nos termos do artigo 9.º do CIVA</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                    Motivo de Isenção por Defeito
                  </label>
                  <input
                    type="text"
                    value={companyInfo.defaultExemptionReason || ""}
                    placeholder="Regime de Não Sujeição"
                    onChange={(e) =>
                      setCompanyInfo({ ...companyInfo, defaultExemptionReason: e.target.value })
                    }
                    className={`w-full px-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold text-sm`}
                  />
                </div>
              </>
            )}
            <p className="md:col-span-2 text-[10px] text-slate-400 font-bold ml-1">
              A mudança de regime aplica-se só a documentos novos. Documentos já emitidos mantêm a sua taxa. Confirma a mudança com a AGT antes de alterar.
            </p>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                Taxa de Imposto Industrial confirmada pelo contabilista (%)
              </label>
              <input
                type="number" min="0" max="100" step="0.01"
                value={companyInfo.industrialTaxRate ?? ""}
                onChange={(e) => setCompanyInfo({
                  ...companyInfo,
                  industrialTaxRate: e.target.value === "" ? undefined : Math.min(100, Math.max(0, parseFloat(e.target.value))),
                })}
                className={`w-full px-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-brand-primary outline-none transition-all font-bold text-sm`}
                placeholder="Definir após validação contabilística"
              />
              <p className="text-[10px] text-slate-400 pl-1">Independente do regime de IVA. Sem taxa confirmada, o ERP não estima o Imposto Industrial nem permite encerrar o exercício.</p>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                Provisão Fiscal Automática (%)
              </label>
              <input
                type="number"
                value={companyInfo.taxProvisionPercentage || 0}
                onChange={(e) =>
                  setCompanyInfo({
                    ...companyInfo,
                    taxProvisionPercentage: parseFloat(e.target.value),
                  })
                }
                className={`w-full px-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-brand-primary outline-none transition-all font-bold text-sm`}
                placeholder="Ex: 5"
              />
              <p className="text-[10px] text-slate-400 pl-1">Reserva esta percentagem da receita para impostos.</p>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                Percentagem Ideal de Despesas (%)
              </label>
              <input
                type="number"
                value={companyInfo.targetExpensePercentage || 0}
                onChange={(e) =>
                  setCompanyInfo({
                    ...companyInfo,
                    targetExpensePercentage: parseFloat(e.target.value),
                  })
                }
                className={`w-full px-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-brand-primary outline-none transition-all font-bold text-sm`}
                placeholder="Ex: 40"
              />
              <p className="text-[10px] text-slate-400 pl-1">Define um alvo máximo saudável para as suas despesas operacionais.</p>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                Limite de Aprovação Automática de Despesas (Kz)
              </label>
              <input
                type="number"
                value={companyInfo.expenseApprovalThreshold || 0}
                onChange={(e) =>
                  setCompanyInfo({
                    ...companyInfo,
                    expenseApprovalThreshold: parseFloat(e.target.value),
                  })
                }
                className={`w-full px-4 py-3 rounded-xl border ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"} focus:ring-2 focus:ring-brand-primary outline-none transition-all font-bold text-sm`}
                placeholder="Ex: 50000"
              />
              <p className="text-[10px] text-slate-400 pl-1">Despesas acima deste valor exigem aprovação.</p>
            </div>
          </div>

          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border border-blue-100 dark:border-blue-800/50">
            <p className="text-xs text-blue-700 dark:text-blue-300 font-bold">
              O sistema utiliza algoritmos de assinatura digital para faturas e
              gera ficheiros SAFT-AO em conformidade com as normas da AGT.
              Certifique-se de que o NIF e o endereço estão correctos para
              evitar problemas na submissão do SAFT.
            </p>
          </div>
        </div>
        {/* Danger Zone — apenas super admin */}
        {isSuperAdmin && (
        <div
          className={`p-6 rounded-3xl border ${darkMode ? "bg-red-950/20 border-red-900/50" : "bg-red-50/50 border-red-100"} space-y-6 shadow-sm md:col-span-2 relative`}
        >
          <div className="flex items-center gap-3 pb-4 border-b border-red-100 dark:border-red-900/50">
            <div className="p-2 bg-red-100 dark:bg-red-900/30 text-red-600 rounded-xl">
              <AlertOctagon size={20} />
            </div>
            <h3
              className={`font-black uppercase text-xs tracking-widest ${darkMode ? "text-red-400" : "text-red-700"}`}
            >
              Zona de Perigo (Ações Irreversíveis)
            </h3>
          </div>

          {confirmWipe && (
            <div className="absolute inset-0 z-10 flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm rounded-3xl pointer-events-none"></div>
              <div className="relative bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-xl max-w-sm w-full border border-red-200 dark:border-red-900/50 z-20">
                <h4 className="text-lg font-black text-slate-900 dark:text-white mb-2">
                  Tem a certeza absoluta?
                </h4>
                <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">
                  Esta ação irá apagar os dados correspondentes e não pode ser
                  desfeita. Todos os registos nestas abas voltarão a zero.
                  As faturas emitidas e o registo de auditoria nunca são apagados.
                </p>
                <label className="block text-xs font-bold text-slate-500 mb-1">
                  Escreva APAGAR para confirmar
                </label>
                <input
                  type="text"
                  value={wipeConfirmText}
                  onChange={(e) => setWipeConfirmText(e.target.value)}
                  autoComplete="off"
                  className="w-full mb-4 px-3 py-2 rounded-xl border border-red-200 dark:border-red-900/50 bg-white dark:bg-slate-900 text-sm font-bold"
                />
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setConfirmWipe(null);
                      setWipeConfirmText("");
                    }}
                    disabled={saving}
                    className="flex-1 px-4 py-2 bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600 rounded-xl font-bold transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={performWipe}
                    disabled={saving || wipeConfirmText !== "APAGAR"}
                    className="flex-1 px-4 py-2 bg-red-600 text-white hover:bg-red-700 rounded-xl font-bold transition-colors disabled:opacity-50"
                  >
                    {saving ? "A apagar..." : "Sim, Apagar"}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-red-100 dark:border-red-900/50">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Repor Dados Financeiros
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Apaga transações, ordens de compra e salários (as faturas emitidas são preservadas).
                </p>
              </div>
              <button
                onClick={handleWipeFinancialData}
                disabled={saving}
                className="w-full sm:w-auto min-w-[200px] justify-center px-4 py-2 bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400 dark:hover:bg-red-900/50 rounded-xl font-bold text-xs uppercase tracking-widest transition-colors flex items-center gap-2"
              >
                <Trash2 size={16} />
                Limpar Finanças
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-red-100 dark:border-red-900/50">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Repor Dados Operacionais
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Apaga ordens de serviço (OS), clientes e equipamentos.
                </p>
              </div>
              <button
                onClick={handleWipeOperationalData}
                disabled={saving}
                className="w-full sm:w-auto min-w-[200px] justify-center px-4 py-2 bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400 dark:hover:bg-red-900/50 rounded-xl font-bold text-xs uppercase tracking-widest transition-colors flex items-center gap-2"
              >
                <Trash2 size={16} />
                Limpar Operações
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-red-100 dark:border-red-900/50">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Repor Stock e Fornecedores
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Apaga catálogo de produtos, quantidades e fornecedores.
                </p>
              </div>
              <button
                onClick={handleWipeStockData}
                disabled={saving}
                className="w-full sm:w-auto min-w-[200px] justify-center px-4 py-2 bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400 dark:hover:bg-red-900/50 rounded-xl font-bold text-xs uppercase tracking-widest transition-colors flex items-center gap-2"
              >
                <Trash2 size={16} />
                Limpar Stock
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-red-100 dark:border-red-900/50">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Repor Recursos Humanos
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Apaga colaboradores, assiduidade, férias e avaliações.
                </p>
              </div>
              <button
                onClick={handleWipeHRData}
                disabled={saving}
                className="w-full sm:w-auto min-w-[200px] justify-center px-4 py-2 bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400 dark:hover:bg-red-900/50 rounded-xl font-bold text-xs uppercase tracking-widest transition-colors flex items-center gap-2"
              >
                <Trash2 size={16} />
                Limpar RH
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-red-50 dark:bg-red-900/10 rounded-2xl border-2 border-red-200 dark:border-red-900/50 mt-4">
              <div>
                <p className="text-sm font-black text-red-700 dark:text-red-400">
                  Limpar Todos os Dados
                </p>
                <p className="text-xs text-red-600/80 dark:text-red-400/80 mt-1">
                  Apaga os dados operacionais, financeiros, de stock e de RH
                  (mantém contas de utilizadores, faturas emitidas e registo
                  de auditoria). Esta ação é destrutiva e irreversível.
                </p>
              </div>
              <button
                onClick={handleWipeAllData}
                disabled={saving}
                className="w-full sm:w-auto min-w-[200px] justify-center px-4 py-2 bg-red-600 text-white hover:bg-red-700 rounded-xl font-bold text-xs uppercase tracking-widest transition-colors flex items-center gap-2"
              >
                <Trash2 size={16} />
                Limpar Tudo
              </button>
            </div>
          </div>
        </div>
        )}
        </div>
      )}

      {activeTab === "negotiation" && (
        <div className="space-y-8 animate-in fade-in zoom-in-95 duration-300">
          <div className={`p-8 rounded-3xl border ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"} shadow-sm`}>
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-brand-50 dark:bg-brand-500/10 rounded-xl">
                <CreditCard className="text-brand-500" size={24} />
              </div>
              <div>
                <h3 className={`text-lg font-black uppercase tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
                  Negociação de Orçamento
                </h3>
                <p className="text-sm font-medium text-slate-500">
                  Configure os limites, aprovações automáticas e fluxo de negociação de propostas entre o cliente e a empresa.
                </p>
              </div>
            </div>

            <div className="space-y-8">
              {/* Enable / Disable Toggle */}
              <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white">Permitir Negociação no Portal do Cliente</h4>
                  <p className="text-xs text-slate-500">Se ativo, os clientes poderão fazer uma contraproposta ao receber um orçamento.</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={companyInfo.negotiationSettings?.enabled || false}
                    onChange={(e) =>
                      setCompanyInfo({
                        ...companyInfo,
                        negotiationSettings: {
                          ...companyInfo.negotiationSettings,
                          enabled: e.target.checked,
                        },
                      })
                    }
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white text-brand-500 after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-brand-500"></div>
                </label>
              </div>

              {companyInfo.negotiationSettings?.enabled && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Desconto Máximo Permitido (%)
                    </label>
                    <input
                      type="number"
                      value={companyInfo.negotiationSettings?.maxDiscountPercentage || ""}
                      onChange={(e) =>
                        setCompanyInfo({
                          ...companyInfo,
                          negotiationSettings: {
                            ...companyInfo.negotiationSettings,
                            maxDiscountPercentage: Number(e.target.value),
                          },
                        })
                      }
                      className={`w-full p-3 rounded-xl border text-sm font-bold shadow-sm focus:ring-2 focus:ring-brand-500 outline-none transition-all ${
                        darkMode
                          ? "bg-slate-800 border-slate-700 text-white"
                          : "bg-white border-slate-200 text-slate-900"
                      }`}
                      placeholder="Ex: 15"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      O sistema rejeitará qualquer proposta com desconto superior a este valor.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Aprovação Automática (Nível 1) - Até (%)
                    </label>
                    <input
                      type="number"
                      value={companyInfo.negotiationSettings?.autoApproveLevel1 || ""}
                      onChange={(e) =>
                        setCompanyInfo({
                          ...companyInfo,
                          negotiationSettings: {
                            ...companyInfo.negotiationSettings,
                            autoApproveLevel1: Number(e.target.value),
                          },
                        })
                      }
                      className={`w-full p-3 rounded-xl border text-sm font-bold shadow-sm focus:ring-2 focus:ring-brand-500 outline-none transition-all ${
                        darkMode
                          ? "bg-slate-800 border-slate-700 text-white"
                          : "bg-white border-slate-200 text-slate-900"
                      }`}
                      placeholder="Ex: 5"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Propostas com desconto até esta % serão automaticamente aceites pelo sistema.
                    </p>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Requerer Aprovação Superior (Nível 2) - Acima de (%)
                    </label>
                    <input
                      type="number"
                      value={companyInfo.negotiationSettings?.requireManagerLevel2 || ""}
                      onChange={(e) =>
                        setCompanyInfo({
                          ...companyInfo,
                          negotiationSettings: {
                            ...companyInfo.negotiationSettings,
                            requireManagerLevel2: Number(e.target.value),
                          },
                        })
                      }
                      className={`w-full p-3 rounded-xl border text-sm font-bold shadow-sm focus:ring-2 focus:ring-brand-500 outline-none transition-all ${
                        darkMode
                          ? "bg-slate-800 border-slate-700 text-white"
                          : "bg-white border-slate-200 text-slate-900"
                      }`}
                      placeholder="Ex: 10"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Propostas com desconto superior a esta % necessitarão da aprovação da direção (em vez de aprovação normal de gestor de oficina).
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "notifications" && (
        <NotificationsView
          configs={notificationConfigs}
          onUpdate={onUpdateNotification!}
          onDelete={onDeleteNotification!}
          onAdd={onAddNotification!}
        />
      )}

      {activeTab === "sync" && (
        <SyncPanel />
      )}

      {activeTab === "saft" && (
        <div className="space-y-6">
          <SaftExportPanel />
          <AgtSubmissionsPanel />
        </div>
      )}

      {activeTab === "audit" && (
        <AuditLogView logs={auditLogs} onRestore={onRestoreLog} />
      )}

      {activeTab === "backup" && (
        <BackupManager darkMode={darkMode} showToast={showToast} />
      )}

      {activeTab === "theme" && (
        <SystemThemeSettings
          darkMode={darkMode}
          onSetDarkMode={onSetDarkMode}
          showToast={showToast}
        />
      )}

      {activeTab === "web" && (
        <WebIntegrationSettings
          companyInfo={companyInfo}
          setCompanyInfo={setCompanyInfo}
          darkMode={darkMode}
          showToast={showToast}
        />
      )}
        </div>
      </div>
    </div>
  );
};
