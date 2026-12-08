import { safeOpen, calculatePayroll, formatNotificationMessage, safeStringDate, exportPayrollToExcel } from './lib/utils';
import { createIdempotentTransaction, getAccountIdForPaymentMethod, updateFinancialAccountBalance, DEFAULT_ACCOUNTS, calculateAccountBalances } from './lib/financialAccounts';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { useAppStore } from "./store";
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  Package,
  Wallet,
  Plus,
  Bell,
  Menu,
  Search,
  ChevronRight,
  TrendingUp,
  AlertTriangle,
  Smartphone,
  MapPin,
  Phone,
  CheckCircle2,
  CheckCircle,
  XCircle,
  AlertCircle,
  Moon,
  Sun,
  Clock,
  Wrench,
  DollarSign,
  X,
  MessageCircle,
  ArrowLeft,
  History,
  Save,
  Trash2,
  Hash,
  Mail,
  CreditCard,
  Cloud,
  CloudOff,
  ArrowUpDown,
  Filter,
  LogOut,
  Printer,
  TrendingDown,
  User,
  UserCog,
  Lock,
  Download,
  Send,
  Eye,
  FileText,
  Camera,
  Image as ImageIcon,
  BarChart3,
  PieChart as PieChartIcon,
  LineChart as LineChartIcon,
  Globe,
  ShoppingCart,
  Edit2,
  Truck,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import { motion, AnimatePresence } from "motion/react";
import * as XLSX from "xlsx";
import { Dashboard, DashboardSkeleton } from "./components/Dashboard";
import { MyOSOfToday } from "./components/MyOSOfToday";
import { CRMView } from "./components/CRMView";
import { LeadModal } from "./components/LeadModal";
import { LeadDetailModal } from "./components/LeadDetailModal";
import { lazyWithRetry } from "./lib/lazyWithRetry";
import { ClientsList } from "./components/ClientsList";
import { EquipmentList } from "./components/EquipmentList";
import { EquipmentDetail } from "./components/EquipmentDetail";
import { OSList } from "./components/OSList";
const AuditLogView = lazyWithRetry(() => import("./components/AuditLogView"), "AuditLogView");
const ProcurementView = lazyWithRetry(() => import("./components/ProcurementView"), "ProcurementView");
const AnalyticsView = lazyWithRetry(() => import("./components/AnalyticsView"), "AnalyticsView");
const NotificationsView = lazyWithRetry(() => import("./components/NotificationsView"), "NotificationsView");
const SchedulesView = lazyWithRetry(() => import("./components/SchedulesView"), "SchedulesView");
const MyLeavesView = lazyWithRetry(() => import("./components/MyLeavesView"), "MyLeavesView");
import { Sidebar, ALL_TABS } from "./components/Sidebar";
import { Header } from "./ui/Header";
import { OfflineQueue } from "./lib/agt/offlineQueue";
import { SyncPanel } from "./components/SyncPanel";
import { PayrollPreviewModal } from "./components/PayrollPreviewModal";
import { DocumentPreviewModal } from "./components/DocumentPreviewModal";
import { StockList } from "./components/StockList";
import { StockHistoryModal } from "./components/StockHistoryModal";
import { StockAdjustModal } from "./components/StockAdjustModal";
const AttendanceView = lazyWithRetry(() => import("./components/AttendanceView"), "AttendanceView");
const GeoTimeTrackingView = lazyWithRetry(() => import("./components/GeoTimeTrackingView"), "GeoTimeTrackingView");
const MarketZoneIntelligenceView = lazyWithRetry(() => import("./components/MarketZoneIntelligenceView"), "MarketZoneIntelligenceView");
const FinanceView = lazyWithRetry(() => import("./components/FinanceView"), "FinanceView");
import { AiDiagnosticModal } from "./components/AiDiagnosticModal";
import { AiFinanceModal } from "./components/AiFinanceModal";
import { AiManagerModal } from "./components/AiManagerModal";
import { AiHRModal } from "./components/AiHRModal";
import { Logo } from "./components/Logo";
import { UsersList } from "./components/UsersList";
import { LoginView } from "./components/LoginView";
import { ClientWelcomeHub } from "./components/ClientWelcomeHub";
import { ClientPortalView } from "./components/ClientPortalView";
import { PartnerPortalView } from "./components/connect/PartnerPortalView";
const PortalManagementView = lazyWithRetry(() => import("./components/PortalManagementView"), "PortalManagementView");
const ConnectView = lazyWithRetry(() => import("./components/connect/ConnectView"), "ConnectView");
import { PublicConnectPage } from "./components/connect/PublicConnectPage";
import { PublicMarketplacePage } from "./components/connect/PublicMarketplacePage";
import { PublicBookingPage } from "./components/portal/PublicBookingPage";
import { PurchaseModal } from "./components/PurchaseModal";
import { InviteView } from "./components/InviteView";
import { ScrapToPartsModal } from "./components/ScrapToPartsModal";
import { TechnicalReportModal } from "./components/TechnicalReportModal";
import { InvoiceGenerationModal } from "./components/InvoiceGenerationModal";
import { AddForm } from "./components/AddForm";
const OfficialDocumentsView = lazyWithRetry(() => import("./components/OfficialDocumentsView"), "OfficialDocumentsView");
const InternalInventoryView = lazyWithRetry(() => import("./components/InternalInventoryView"), "InternalInventoryView");
const InternalDocumentsView = lazyWithRetry(() => import("./components/InternalDocumentsView"), "InternalDocumentsView");
import {
  handleDownloadInvoicePDF,
  handleDownloadTechnicalReportPDF,
  handleDownloadPayrollPDF,
  handleDownloadDREPDF,
  handleDownloadInventoryPDF,
  handleDownloadServiceOrderPDF,
  drawAmaTecLogo,
  formatCurrencyToWords,
  formatInvoiceId,
  shareOrSendDocumentWithPDF,
} from "./lib/pdfUtils";
import {
  getInvoiceNextSequence,
  generateInvoiceSecurityData,
  getCompanyPrefix,
  reserveNextInvoiceNumberInTransaction,
} from "./lib/agtUtils";
import { OSDetail } from "./components/OSDetail";
import { ClientDetail } from "./components/ClientDetail";
import { DirectInvoiceModal } from "./components/DirectInvoiceModal";
import { CreditDebitNoteModal } from "./components/CreditDebitNoteModal";
import { ConvertProformaModal } from "./components/ConvertProformaModal";
import { convertProformaToFinalInvoice } from "./lib/proformaConversion";
import { PwaUpdateToast } from "./components/PwaUpdateToast";
import { OfflineIndicator } from "./components/OfflineIndicator";
const SettingsView = lazyWithRetry(() => import("./components/SettingsView"), "SettingsView");
const BookingsView = lazyWithRetry(() => import("./components/BookingsView"), "BookingsView");
import { useAudit } from "./hooks/useAudit";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { useAuth, googleSignIn, getAccessToken } from "./contexts/AuthContext";
import { createCalendarEvent } from "./lib/googleCalendar";
import { usePermission } from "./hooks/usePermission";
import { useSystemTheme } from "./lib/systemTheme";
import { SystemThemeBackdrop } from "./components/SystemThemeBackdrop";
import { AnimatedFooterDock, type FooterDockItem } from "./components/AnimatedFooterDock";
const POSView = lazyWithRetry(() => import("./components/POSView"), "POSView");
const HRView = lazyWithRetry(() => import("./components/HRView"), "HRView");
const OccupationalHealthView = lazyWithRetry(() => import("./components/OccupationalHealthView"), "OccupationalHealthView");
const EmployeeDetailView = lazyWithRetry(() => import("./components/hr/EmployeeDetailView"), "EmployeeDetailView");
const EmployeePortalView = lazyWithRetry(() => import("./components/hr/EmployeePortalView"), "EmployeePortalView");
import { EmployeeForm } from "./components/EmployeeForm";
import { MaintenanceContractsView } from "./components/MaintenanceContractsView";
import {
  calculatePayrollDetailed,
  gatherEmployeeMonthInputs,
} from "./lib/payrollEngine";
import {
  isEmployeeActiveStatus,
  GeoAttendanceLogLike,
  calculateObjectiveEmployeeKPIs,
} from "./lib/hrManagement";
import { DEFAULT_HR_SETTINGS } from "./constants/payrollRules";
import {
  Client,
  Equipment,
  ServiceOrder,
  StockItem,
  Transaction,
  OSStatus,
  TechnicalReport,
  Invoice,
  InvoiceItem,
  InvoiceType,
  InvoiceCategory,
  DashboardWidget,
  AppUser,
  UserRole,
  Employee,
  Payroll,
  Attendance,
  OnlinePurchase,
  Supplier,
  PurchaseOrder,
  AuditLog,
  NotificationConfig,
  Tab,
  MaintenanceContract,
  PreventiveMaintenanceTask,
  ViewState,
  CompanyInfo,
  LeaveRequest,
  PerformanceReview,
  Candidate,
  ServiceSchedule,
  Lead,
  Booking,
  PaymentMethod,
  ScheduleOrigin,
  ScheduleServiceTypeConfig,
  TechnicianWorkBlock,
  StockRequisition,
  ExpenseBudget,
  FinancialAccount,
  CashReconciliationSession,
  CommissionRule,
  CommissionEntry,
  Department,
  JobRole,
  WorkSchedule,
  EmployeeContract,
  HRTraining,
  HRDisciplinaryRecord,
  PayrollAdvance,
  HRSettings,
  JobPosting,
  JobApplication,
  InterviewRecord,
  TechnicalTestTemplate,
  TechnicalAssessment,
  InternshipRecord,
  RecruitmentCampaign,
  SocialPublication,
  RecruitmentNotificationTemplate,
  RecruitmentCommunication,
} from "./types";
import { ScheduleFormModal } from "./components/schedules/ScheduleFormModal";
import { convertScheduleToOSUnified } from "./services/schedulingService";
import { OFFICIAL_COMPANY_INFO, mergeWithOfficialCompanyInfo } from "./config/company";
import { auth, db, firebaseConfig } from "./firebase";
import {
  handleFirestoreError,
  OperationType,
  cleanForFirestore,
} from "./firebaseUtils";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  User as FirebaseUser,
} from "firebase/auth";
import {
  syncAddDoc as addDoc,
  syncUpdateDoc as updateDoc,
  syncDeleteDoc as deleteDoc,
  syncSetDoc as setDoc,
  syncWriteBatch as writeBatch,
} from "./lib/syncOperations";
import {
  collection,
  onSnapshot,
  doc,
  query,
  orderBy,
  where,
  limit,
  serverTimestamp,
  Timestamp,
  getDoc,
  getDocs,
  disableNetwork,
  enableNetwork,
  deleteField,
  runTransaction,
} from "firebase/firestore";

// Offline persistence and sync handles data operations directly.

const sendWhatsAppNotification = (
  to: string,
  message: string,
  type: string,
) => {
  try {
    const cleanPhone = String(to).replace(/\D/g, "");
    const formattedPhone = cleanPhone.startsWith("244")
      ? cleanPhone
      : `244${cleanPhone}`;
      
    const url = type === "whatsapp" 
      ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`
      : `sms:${cleanPhone}?body=${encodeURIComponent(message)}`;
      
    const a = document.createElement("a");
    a.href = url;
    a.target = type === "whatsapp" ? "_blank" : "_self";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch (error) {
    console.error("Error preparing notification:", error);
  }
};

// App Component (exportPayrollToExcel imported from ./lib/utils)

const exportAttendanceToExcel = (
  attendance: Attendance[],
  employees: Employee[],
) => {
  const data = attendance.map((a) => {
    const emp = employees.find((e) => e.id === a.employeeId);
    return {
      Data: a.date,
      Funcionário: a.employeeName,
      Cargo: emp?.role || "",
      Status:
        a.status === "present"
          ? "Presente"
          : a.status === "absent"
            ? "Falta"
            : a.status === "late"
              ? "Atraso"
              : "Meio Dia",
      "Data de Registo": new Date(a.createdAt).toLocaleString(),
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Assiduidade");
  XLSX.writeFile(
    workbook,
    `Assiduidade_${new Date().toISOString().split("T")[0]}.xlsx`,
  );
};

function App() {
  const [cutoffSettings, setCutoffSettings] = useState<{ cutOffDate: string, balances: Record<string, number> } | undefined>(undefined);
  const [isDesktop, setIsDesktop] = useState(
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true,
  );
  const [sidebarOpen, setSidebarOpen] = useState(
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true,
  );
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);
  const [isTabMenuOpen, setIsTabMenuOpen] = useState(false);

  const [currentRoute, setCurrentRoute] = useState<{
    hash: string;
    path: string;
  }>(() => ({
    hash: typeof window !== "undefined" ? window.location.hash : "",
    path: typeof window !== "undefined" ? window.location.pathname : "/",
  }));

  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentRoute({
        hash: typeof window !== "undefined" ? window.location.hash : "",
        path: typeof window !== "undefined" ? window.location.pathname : "/",
      });
    };

    window.addEventListener("hashchange", handleLocationChange);
    window.addEventListener("popstate", handleLocationChange);

    return () => {
      window.removeEventListener("hashchange", handleLocationChange);
      window.removeEventListener("popstate", handleLocationChange);
    };
  }, []);

  useEffect(() => {
    const handleResize = () => {
      const desktop = window.innerWidth >= 1024;
      setIsDesktop(desktop);
      if (!desktop) {
        setSidebarOpen(false);
      } else {
        setSidebarOpen(true);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [stockHistoryModalItem, setStockHistoryModalItem] = useState<StockItem | null>(null);
  const [stockAdjustModalItem, setStockAdjustModalItem] = useState<StockItem | null>(null);
  const [scrapToPartsModal, setScrapToPartsModal] = useState<StockItem | null>(
    null,
  );
  const [selectedPayrollForPreview, setSelectedPayrollForPreview] =
    useState<Payroll | null>(null);
  const [selectedDocForPreview, setSelectedDocForPreview] = useState<{
    invoice?: Invoice;
    serviceOrder?: ServiceOrder;
    client?: Client;
  } | null>(null);
  const [aiDiagnosisOS, setAiDiagnosisOS] = useState<ServiceOrder | null>(null);
  const [aiFinanceModalOpen, setAiFinanceModalOpen] = useState(false);
  const [aiManagerModalOpen, setAiManagerModalOpen] = useState(false);
  const [aiHRModalOpen, setAiHRModalOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    id: string;
    show: boolean;
    customCollection?: string;
  } | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "warning" | "info";
  } | null>(null);
  const [error, setError] = useState<any>(null);
  const systemTheme = useSystemTheme();
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("darkMode") === "true";
  });

  useEffect(() => {
    localStorage.setItem("darkMode", darkMode.toString());
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [darkMode]);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const showToast = (
    message: string,
    type: "success" | "error" | "warning" | "info" = "success",
  ) => {
    setToast({ message, type });
  };
  const [activeTab, setActiveTab] = useState<Tab>(() => {
    const saved = localStorage.getItem("activeTab");
    return (saved as Tab) || "dashboard";
  });

  const [pendingInvoicesCount, setPendingInvoicesCount] = useState<number>(0);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== "undefined" ? navigator.onLine : true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    const queue = new OfflineQueue();
    const updatePendingCount = async () => {
      try {
        await queue.init();
        const items = await queue.getPendingContingency();
        setPendingInvoicesCount(Array.isArray(items) ? items.length : 0);
      } catch (err) {
        console.error("Erro ao atualizar contagem de faturas offline:", err);
      }
    };

    updatePendingCount();
    const interval = setInterval(updatePendingCount, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    localStorage.setItem("activeTab", activeTab);
  }, [activeTab]);
  const [pinnedTabs, setPinnedTabs] = useState<Tab[]>([
    "dashboard",
    "clients",
    "os",
    "finance",
    "equipment",
  ]);
  const [viewState, setViewState] = useState<ViewState>({ type: "list" });

  const {
    activeBranchId,
    setActiveBranchId,
    branches,
    setBranches,
    branchesLoaded,
    setBranchesLoaded,
    leads: allLeads,
    setLeads,
    stockTransfers,
    setStockTransfers,
    clients: allClients,
    setClients,
    serviceSchedules: allServiceSchedules,
    setServiceSchedules,
    stock: allStock,
    setStock,
    stockMovements: allStockMovements,
    setStockMovements,
    inventoryItems,
    setInventoryItems,
    toolAssignments,
    setToolAssignments,
    inventoryMovements,
    setInventoryMovements,
    itemMaintenances,
    setItemMaintenances,
    physicalInventorySessions,
    setPhysicalInventorySessions,
    orders: allOrders,
    setOrders,
    transactions: allTransactions,
    setTransactions,
    equipment: allEquipment,
    setEquipment,
    invoices: allInvoices,
    setInvoices,
    reports: allReports,
    setReports,
    employees: allEmployees,
    setEmployees,
    payrolls: allPayrolls,
    setPayrolls,
    attendance: allAttendance,
    setAttendance,
    onlinePurchases: allOnlinePurchases,
    setOnlinePurchases,
    users,
    setUsers,
    suppliers: allSuppliers,
    setSuppliers,
    purchaseOrders: allPurchaseOrders,
    setPurchaseOrders,
    auditLogs,
    setAuditLogs,
    leaveRequests,
    setLeaveRequests,
    performanceReviews,
    setPerformanceReviews,
    candidates,
    setCandidates,
    notificationConfigs,
    setNotificationConfigs,
    posShifts,
    setPosShifts,
    officialDocuments: allOfficialDocuments,
    setOfficialDocuments,
    bookings,
    setBookings,
  } = useAppStore();

  const [dbNotifications, setDbNotifications] = useState<any[]>([]);
  const mainBranchId = useMemo(
    () => {
      if (branches.length === 0) return null;
      const main = branches.find((b) => b.isMain);
      if (main) return main.id;
      return [...branches].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      )[0].id;
    },
    [branches],
  );

  // Restore saved activeBranchId from localStorage on startup
  useEffect(() => {
    const savedBranchId = localStorage.getItem("amatec_active_branch_id");
    if (savedBranchId) {
      setActiveBranchId(savedBranchId);
    }
  }, [setActiveBranchId]);

  // Validate activeBranchId when branches are loaded from Firestore
  useEffect(() => {
    if (!branchesLoaded) return;
    if (activeBranchId && activeBranchId !== "all") {
      const branchExists = branches.some((b) => b.id === activeBranchId);
      if (!branchExists) {
        localStorage.removeItem("amatec_active_branch_id");
        setActiveBranchId(null);
      }
    }
  }, [branchesLoaded, branches, activeBranchId, setActiveBranchId]);

  const isDocInActiveBranch = (
    doc: any,
    branchIdToUse: string | null,
    mainId: string | null,
  ) => {
    if (!branchIdToUse || branchIdToUse === "all") return true;
    if (doc.branchId === branchIdToUse) return true;
    if (!doc.branchId && (branchIdToUse === mainId || !mainId)) return true;
    return false;
  };

  const leads = useMemo(
    () =>
      (Array.isArray(allLeads) ? allLeads : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allLeads, activeBranchId, mainBranchId],
  );
  const clients = useMemo(
    () =>
      (Array.isArray(allClients) ? allClients : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allClients, activeBranchId, mainBranchId],
  );
  const stock = useMemo(
    () =>
      (Array.isArray(allStock) ? allStock : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allStock, activeBranchId, mainBranchId],
  );
  
  const stockMovements = useMemo(
    () => (Array.isArray(allStockMovements) ? allStockMovements : []).filter((d) => isDocInActiveBranch(d, activeBranchId, mainBranchId)),
    [allStockMovements, activeBranchId, mainBranchId]
  );
  const orders = useMemo(
    () =>
      (Array.isArray(allOrders) ? allOrders : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allOrders, activeBranchId, mainBranchId],
  );
  const transactions = useMemo(
    () =>
      (Array.isArray(allTransactions) ? allTransactions : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allTransactions, activeBranchId, mainBranchId],
  );
  const equipment = useMemo(
    () =>
      (Array.isArray(allEquipment) ? allEquipment : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allEquipment, activeBranchId, mainBranchId],
  );
  const invoices = useMemo(
    () =>
      (Array.isArray(allInvoices) ? allInvoices : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allInvoices, activeBranchId, mainBranchId],
  );
  const reports = useMemo(
    () =>
      (Array.isArray(allReports) ? allReports : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allReports, activeBranchId, mainBranchId],
  );
  const employees = useMemo(
    () =>
      (Array.isArray(allEmployees) ? allEmployees : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allEmployees, activeBranchId, mainBranchId],
  );
  const payrolls = useMemo(
    () =>
      (Array.isArray(allPayrolls) ? allPayrolls : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allPayrolls, activeBranchId, mainBranchId],
  );
  const attendance = useMemo(
    () =>
      (Array.isArray(allAttendance) ? allAttendance : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allAttendance, activeBranchId, mainBranchId],
  );
  const onlinePurchases = useMemo(
    () =>
      (Array.isArray(allOnlinePurchases) ? allOnlinePurchases : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allOnlinePurchases, activeBranchId, mainBranchId],
  );
  const suppliers = useMemo(
    () =>
      (Array.isArray(allSuppliers) ? allSuppliers : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allSuppliers, activeBranchId, mainBranchId],
  );
  const purchaseOrders = useMemo(
    () =>
      (Array.isArray(allPurchaseOrders) ? allPurchaseOrders : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allPurchaseOrders, activeBranchId, mainBranchId],
  );
  const serviceSchedules = useMemo(
    () =>
      (Array.isArray(allServiceSchedules) ? allServiceSchedules : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allServiceSchedules, activeBranchId, mainBranchId],
  );

  const officialDocuments = useMemo(
    () =>
      (Array.isArray(allOfficialDocuments) ? allOfficialDocuments : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allOfficialDocuments, activeBranchId, mainBranchId],
  );

  const filteredBookings = useMemo(
    () =>
      (Array.isArray(bookings) ? bookings : []).filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [bookings, activeBranchId, mainBranchId],
  );

  const currentBranchId =
    activeBranchId && activeBranchId !== "all"
      ? activeBranchId
      : mainBranchId || null;

  const [allMaintenanceContracts, setAllMaintenanceContracts] = useState<MaintenanceContract[]>([]);
  const [allPreventiveTasks, setAllPreventiveTasks] = useState<PreventiveMaintenanceTask[]>([]);
  const maintenanceContracts = useMemo(
    () =>
      allMaintenanceContracts.filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allMaintenanceContracts, activeBranchId, mainBranchId],
  );
  const preventiveTasks = useMemo(
    () =>
      allPreventiveTasks.filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allPreventiveTasks, activeBranchId, mainBranchId],
  );

  const [allStockRequisitions, setAllStockRequisitions] = useState<StockRequisition[]>([]);
  const stockRequisitions = useMemo(
    () =>
      allStockRequisitions.filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allStockRequisitions, activeBranchId, mainBranchId],
  );

  const [allExpenseBudgets, setAllExpenseBudgets] = useState<ExpenseBudget[]>([]);
  const expenseBudgets = useMemo(
    () =>
      allExpenseBudgets.filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allExpenseBudgets, activeBranchId, mainBranchId],
  );

  const [allFinancialAccounts, setAllFinancialAccounts] = useState<FinancialAccount[]>([]);
  const financialAccounts = useMemo(
    () =>
      allFinancialAccounts.filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allFinancialAccounts, activeBranchId, mainBranchId],
  );

  const [allCashReconciliations, setAllCashReconciliations] = useState<CashReconciliationSession[]>([]);
  const cashReconciliations = useMemo(
    () =>
      allCashReconciliations.filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allCashReconciliations, activeBranchId, mainBranchId],
  );

  const [allCommissionRules, setAllCommissionRules] = useState<CommissionRule[]>([]);
  const commissionRules = useMemo(
    () =>
      allCommissionRules.filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allCommissionRules, activeBranchId, mainBranchId],
  );

  const [allCommissionEntries, setAllCommissionEntries] = useState<CommissionEntry[]>([]);
  const commissionEntries = useMemo(
    () =>
      allCommissionEntries.filter((d) =>
        isDocInActiveBranch(d, activeBranchId, mainBranchId),
      ),
    [allCommissionEntries, activeBranchId, mainBranchId],
  );

  const [hrSettings, setHrSettings] = useState<HRSettings>(DEFAULT_HR_SETTINGS);
  const [allDepartments, setAllDepartments] = useState<Department[]>([]);
  const departments = useMemo(
    () => allDepartments.filter((d) => isDocInActiveBranch(d, activeBranchId, mainBranchId)),
    [allDepartments, activeBranchId, mainBranchId],
  );
  const [allJobRoles, setAllJobRoles] = useState<JobRole[]>([]);
  const jobRoles = useMemo(
    () => allJobRoles.filter((d) => isDocInActiveBranch(d, activeBranchId, mainBranchId)),
    [allJobRoles, activeBranchId, mainBranchId],
  );
  const [allWorkSchedules, setAllWorkSchedules] = useState<WorkSchedule[]>([]);
  const workSchedules = useMemo(
    () => allWorkSchedules.filter((d) => isDocInActiveBranch(d, activeBranchId, mainBranchId)),
    [allWorkSchedules, activeBranchId, mainBranchId],
  );
  const [allEmployeeContracts, setAllEmployeeContracts] = useState<EmployeeContract[]>([]);
  const employeeContracts = useMemo(
    () => allEmployeeContracts.filter((d) => isDocInActiveBranch(d, activeBranchId, mainBranchId)),
    [allEmployeeContracts, activeBranchId, mainBranchId],
  );
  const [allHrTrainings, setAllHrTrainings] = useState<HRTraining[]>([]);
  const hrTrainings = useMemo(
    () => allHrTrainings.filter((d) => isDocInActiveBranch(d, activeBranchId, mainBranchId)),
    [allHrTrainings, activeBranchId, mainBranchId],
  );
  const [allHrDisciplinaryRecords, setAllHrDisciplinaryRecords] = useState<HRDisciplinaryRecord[]>([]);
  const hrDisciplinaryRecords = useMemo(
    () => allHrDisciplinaryRecords.filter((d) => isDocInActiveBranch(d, activeBranchId, mainBranchId)),
    [allHrDisciplinaryRecords, activeBranchId, mainBranchId],
  );
  const [allPayrollAdvances, setAllPayrollAdvances] = useState<PayrollAdvance[]>([]);
  const payrollAdvances = useMemo(
    () => allPayrollAdvances.filter((d) => isDocInActiveBranch(d, activeBranchId, mainBranchId)),
    [allPayrollAdvances, activeBranchId, mainBranchId],
  );
  const [allJobPostings, setAllJobPostings] = useState<JobPosting[]>([]);
  const jobPostings = useMemo(
    () => allJobPostings.filter((d) => isDocInActiveBranch(d, activeBranchId, mainBranchId)),
    [allJobPostings, activeBranchId, mainBranchId],
  );
  const [allJobApplications, setAllJobApplications] = useState<JobApplication[]>([]);
  const jobApplications = useMemo(
    () => allJobApplications.filter((d) => isDocInActiveBranch(d, activeBranchId, mainBranchId)),
    [allJobApplications, activeBranchId, mainBranchId],
  );
  const [allInterviews, setAllInterviews] = useState<InterviewRecord[]>([]);
  const interviews = useMemo(
    () => allInterviews.filter((d) => isDocInActiveBranch(d, activeBranchId, mainBranchId)),
    [allInterviews, activeBranchId, mainBranchId],
  );
  const [allInternships, setAllInternships] = useState<InternshipRecord[]>([]);
  const internships = useMemo(
    () => allInternships.filter((d) => isDocInActiveBranch(d, activeBranchId, mainBranchId)),
    [allInternships, activeBranchId, mainBranchId],
  );
  const [technicalTestTemplates, setTechnicalTestTemplates] = useState<TechnicalTestTemplate[]>([]);
  const [technicalAssessments, setTechnicalAssessments] = useState<TechnicalAssessment[]>([]);
  const [recruitmentCampaigns, setRecruitmentCampaigns] = useState<RecruitmentCampaign[]>([]);
  const [socialPublications, setSocialPublications] = useState<SocialPublication[]>([]);
  const [recruitmentNotificationTemplates, setRecruitmentNotificationTemplates] = useState<RecruitmentNotificationTemplate[]>([]);
  const [recruitmentCommunications, setRecruitmentCommunications] = useState<RecruitmentCommunication[]>([]);
  const [geoLogs, setGeoLogs] = useState<GeoAttendanceLogLike[]>([]);
  const [staffDirectory, setStaffDirectory] = useState<Employee[]>([]);
  const mergedDirectoryEmployees = useMemo(() => {
    const map = new Map<string, Employee>();
    staffDirectory.forEach((s) => map.set(s.id, s));
    employees.forEach((e) => map.set(e.id, e));
    return Array.from(map.values());
  }, [staffDirectory, employees]);

  const [workBlocks, setWorkBlocks] = useState<TechnicianWorkBlock[]>([]);
  const [serviceTypeConfigs, setServiceTypeConfigs] = useState<ScheduleServiceTypeConfig[]>([]);
  const [globalScheduleModal, setGlobalScheduleModal] = useState<{
    open: boolean;
    origin: ScheduleOrigin;
    client?: Client | null;
    order?: ServiceOrder | null;
  }>({ open: false, origin: "agendamentos" });
  const [financeSubTabOverride, setFinanceSubTabOverride] = useState<{
    subTab: "executivo" | "rentabilidade" | "tesouraria" | "transactions" | "invoices" | "reports" | "payroll";
    hubView?: "resumo" | "metas" | "contas" | "relatorios" | "configuracoes";
  } | null>(null);
  const [settingsSubTabOverride, setSettingsSubTabOverride] = useState<string | null>(null);

  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showDirectInvoiceModal, setShowDirectInvoiceModal] = useState(false);
  const [showCreditDebitModal, setShowCreditDebitModal] = useState(false);
  const [convertingProforma, setConvertingProforma] = useState<Invoice | null>(null);
  const [showLeadModal, setShowLeadModal] = useState(false);
  const [viewLeadModal, setViewLeadModal] = useState<Lead | null>(null);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [selectedInvoiceForNote, setSelectedInvoiceForNote] =
    useState<Invoice | null>(null);
  const [noteType, setNoteType] = useState<
    "Nota de Crédito" | "Nota de Débito"
  >("Nota de Crédito");
  const [showReportModal, setShowReportModal] = useState(false);
  const [selectedOSForInvoice, setSelectedOSForInvoice] = useState<{
    order: ServiceOrder;
    client: Client;
    defaultType?: InvoiceType;
  } | null>(null);
  const [selectedOSForReport, setSelectedOSForReport] = useState<{
    order: ServiceOrder;
    client: Client;
  } | null>(null);
  const {
    user,
    currentUserData,
    companyInfo: contextCompanyInfo,
    authLoading,
    isClientPortalSession,
    authError,
    clearAuthError,
  } = useAuth();

  const { can, role } = usePermission();

  const ownEmployeeId = useMemo(() => {
    const uid = currentUserData?.uid || user?.uid;
    if (!uid) return "";
    return allEmployees.find((e) => e.userId === uid)?.id || "";
  }, [allEmployees, currentUserData?.uid, user?.uid]);

  const [resolvedExternalOrder, setResolvedExternalOrder] = useState<ServiceOrder | null>(null);
  const [resolvedExternalClient, setResolvedExternalClient] = useState<Client | null>(null);
  const [resolvingExternalOrder, setResolvingExternalOrder] = useState(false);

  useEffect(() => {
    const targetTab = (viewState as any).tab || activeTab;
    if (
      !user ||
      isClientPortalSession ||
      targetTab !== "os" ||
      (viewState.type !== "detail" && viewState.type !== "edit") ||
      !viewState.id
    ) {
      setResolvedExternalOrder(null);
      setResolvedExternalClient(null);
      setResolvingExternalOrder(false);
      return;
    }

    const targetId = String(viewState.id).trim();
    const inMemoryOrder =
      orders.find((o) => o.id === targetId || o.osNumber === targetId) ||
      allOrders.find((o) => o.id === targetId || o.osNumber === targetId) ||
      null;

    if (inMemoryOrder) {
      setResolvedExternalOrder(inMemoryOrder);
      const inMemoryClient =
        clients.find((c) => c.id === inMemoryOrder.clientId) ||
        allClients.find((c) => c.id === inMemoryOrder.clientId) ||
        null;
      if (inMemoryClient || !inMemoryOrder.clientId) {
        setResolvedExternalClient(inMemoryClient);
        setResolvingExternalOrder(false);
        return;
      }
    }

    let cancelled = false;
    setResolvingExternalOrder(true);

    const resolveOnDemand = async () => {
      try {
        let fetchedOrder = inMemoryOrder;
        if (!fetchedOrder) {
          if (!targetId.includes("/")) {
            const osSnap = await getDoc(doc(db, "serviceOrders", targetId));
            if (osSnap.exists()) {
              const data = osSnap.data();
              fetchedOrder = {
                id: osSnap.id,
                ...data,
                createdAt:
                  data.createdAt instanceof Timestamp
                    ? data.createdAt.toDate().toISOString()
                    : data.createdAt,
                updatedAt:
                  data.updatedAt instanceof Timestamp
                    ? data.updatedAt.toDate().toISOString()
                    : data.updatedAt,
              } as ServiceOrder;
            }
          }
          if (!fetchedOrder) {
            const qSnap = await getDocs(
              query(collection(db, "serviceOrders"), where("osNumber", "==", targetId), limit(1)),
            );
            if (!qSnap.empty) {
              const d = qSnap.docs[0];
              const data = d.data();
              fetchedOrder = {
                id: d.id,
                ...data,
                createdAt:
                  data.createdAt instanceof Timestamp
                    ? data.createdAt.toDate().toISOString()
                    : data.createdAt,
                updatedAt:
                  data.updatedAt instanceof Timestamp
                    ? data.updatedAt.toDate().toISOString()
                    : data.updatedAt,
              } as ServiceOrder;
            }
          }
        }

        let fetchedClient: Client | null = null;
        if (fetchedOrder?.clientId) {
          fetchedClient =
            clients.find((c) => c.id === fetchedOrder!.clientId) ||
            allClients.find((c) => c.id === fetchedOrder!.clientId) ||
            null;
          if (!fetchedClient) {
            try {
              const clientSnap = await getDoc(doc(db, "clients", fetchedOrder.clientId));
              if (clientSnap.exists()) {
                fetchedClient = { id: clientSnap.id, ...clientSnap.data() } as Client;
              }
            } catch (e) {
              console.warn("Could not fetch linked client on demand:", e);
            }
          }
        }

        if (!cancelled) {
          setResolvedExternalOrder(fetchedOrder || null);
          setResolvedExternalClient(fetchedClient || null);
        }
      } catch (err) {
        console.warn("Error resolving OS on demand:", err);
        if (!cancelled) {
          setResolvedExternalOrder(inMemoryOrder);
        }
      } finally {
        if (!cancelled) {
          setResolvingExternalOrder(false);
        }
      }
    };

    void resolveOnDemand();
    return () => {
      cancelled = true;
    };
  }, [user, isClientPortalSession, activeTab, viewState, orders, allOrders, clients, allClients]);

  const [companyInfo, setCompanyInfo] = useState<CompanyInfo>(
    contextCompanyInfo
      ? mergeWithOfficialCompanyInfo(contextCompanyInfo)
      : OFFICIAL_COMPANY_INFO
  );

  useEffect(() => {
    if (contextCompanyInfo) {
      setCompanyInfo(mergeWithOfficialCompanyInfo(contextCompanyInfo));
    }
  }, [contextCompanyInfo]);

  const { logAction } = useAudit();

  const bankBalance = useMemo(() => {
    const balances = calculateAccountBalances(DEFAULT_ACCOUNTS, transactions, cutoffSettings);
    return DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (balances[acc.id]?.balance || 0), 0);
  }, [transactions, cutoffSettings]);
  const [dashboardWidgets, setDashboardWidgets] = useState<DashboardWidget[]>(
    () => {
      try {
        const saved = localStorage.getItem("dashboardWidgets");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (!parsed.includes('annual_chart')) parsed.push('annual_chart');
          return parsed;
        }
        return ["motivational", "stats", "chart", "annual_chart", "alerts"];
      } catch (e) {
        console.error("Error parsing dashboardWidgets from localStorage", e);
        return ["motivational", "stats", "chart", "annual_chart", "alerts"];
      }
    },
  );

  useEffect(() => {
    localStorage.setItem("dashboardWidgets", JSON.stringify(dashboardWidgets));
  }, [dashboardWidgets]);

  const [quotaExceeded, setQuotaExceeded] = useState(() => {
    return localStorage.getItem("quotaExceededMode") === "true";
  });

  useEffect(() => {
    if (quotaExceeded) {
      console.warn("Initializing in offline-only mode due to detected quota exceeded.");
      disableNetwork(db).catch((e) => console.error("Error disabling network", e));
    }
  }, [quotaExceeded]);

  const handleAsyncError = (err: any, type: OperationType, path: string) => {
    try {
      handleFirestoreError(err, type, path);
    } catch (e: any) {
      console.error("Async Error:", e.message || e);
    }

    const errMsg = err?.message || String(err || "");
    const errCode = err?.code || "";
    if (
      errMsg.includes("Quota limit exceeded") ||
      errMsg.includes("Quota exceeded") ||
      errMsg.includes("quota-exceeded") ||
      errMsg.includes("RESOURCE_EXHAUSTED") ||
      errCode === "resource-exhausted"
    ) {
      if (!quotaExceeded) {
        console.warn("Quota exceeded detected. Switching to offline-only mode.");
        setQuotaExceeded(true);
        localStorage.setItem("quotaExceededMode", "true");
        disableNetwork(db).catch((e) => console.error("Error disabling network in App", e));
      }
    } else {
      if (type !== OperationType.LIST) {
        if (typeof showToast !== "undefined") {
          showToast("Erro de permissão ou sincronização", "error");
        }
      }
    }
  };

  useEffect(() => {
    if (!user) return;
    if (!currentUserData) return;

    const role = (currentUserData.role || "").trim().toLowerCase();

    const canReadLeads = ["admin", "gerente", "gestor", "vendedor", "atendente"].includes(role);
    const canReadClients = ["admin", "gerente", "gestor", "vendedor", "atendente", "financeiro", "tecnico", "caixa"].includes(role);
    const canReadStockAndEquipment = ["admin", "gerente", "gestor", "tecnico", "vendedor", "caixa"].includes(role);
    const canReadOrdersAndSchedules = ["admin", "gerente", "gestor", "tecnico", "vendedor", "atendente", "caixa"].includes(role);
    const canReadHR = ["admin", "gerente", "gestor", "rh"].includes(role);
    const canReadFinance = ["admin", "gerente", "financeiro"].includes(role);
    const canReadAdminGerente = ["admin", "gerente", "gestor"].includes(role);
    const canReadAudit = ["admin"].includes(role);

    const unsubs: (() => void)[] = [];

    // 1. Branches: authenticated staff (Global)
    unsubs.push(
      onSnapshot(
        query(collection(db, "branches"), orderBy("createdAt", "desc")),
        (snapshot) => {
          setBranches(
            snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as any),
          );
          setBranchesLoaded(true);
        },
        (error) => {
          setBranchesLoaded(true);
          handleAsyncError(error, OperationType.LIST, "branches");
        },
      )
    );

    // 2. Employees: HR & Finance read full docs; non-HR reads own record + sanitized staff_directory
    const currentUid = currentUserData?.uid || user.uid || currentUserData?.id || "";
    if (canReadHR || canReadFinance) {
      unsubs.push(
        onSnapshot(
          query(collection(db, "employees"), limit(200)),
          (snapshot) => {
            setEmployees(
              snapshot.docs.map(
                (doc) => ({ id: doc.id, ...doc.data() }) as Employee,
              ),
            );
          },
          (error) => handleAsyncError(error, OperationType.LIST, "employees"),
        )
      );
    } else if (user) {
      if (currentUid) {
        unsubs.push(
          onSnapshot(
            query(collection(db, "employees"), where("userId", "==", currentUid)),
            (snapshot) => {
              setEmployees(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as Employee,
                ),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "employees"),
          )
        );
      } else {
        setEmployees([]);
      }
      if (canReadOrdersAndSchedules || activeTab === "internal_documents" || activeTab === "employee_portal") {
        unsubs.push(
          onSnapshot(
            query(collection(db, "staff_directory"), limit(200)),
            (snapshot) => {
              setStaffDirectory(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as Employee,
                ),
              );
            },
            () => setStaffDirectory([]),
          )
        );
      }
    } else {
      setEmployees([]);
      setStaffDirectory([]);
    }

    // 3. User notifications: authenticated user (Global)
    if (user) {
      unsubs.push(
        onSnapshot(
          query(collection(db, "notifications"), orderBy("createdAt", "desc"), limit(100)),
          (snapshot) => {
            setDbNotifications(
              snapshot.docs.map((doc) => {
                const d = doc.data() || {};
                return {
                  id: doc.id,
                  ...d,
                  createdAt:
                    d.createdAt instanceof Timestamp
                      ? d.createdAt.toDate().toISOString()
                      : d.createdAt,
                };
              })
            );
          },
          (error) => handleAsyncError(error, OperationType.LIST, "notifications"),
        )
      );
    } else {
      setDbNotifications([]);
    }

    // 4. CRM & Clients (Global for all authorized staff to enable client search across all modules)
    if (canReadClients) {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, "clients"),
            orderBy("createdAt", "desc"),
            limit(500),
          ),
          (snapshot) => {
            setClients(
              snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Client),
            );
          },
          (error) => handleAsyncError(error, OperationType.LIST, "clients"),
        )
      );
    } else {
      setClients([]);
    }

    if (canReadLeads && ["clients", "crm", "leads", "dashboard"].includes(activeTab)) {
      unsubs.push(
        onSnapshot(
          query(collection(db, "leads"), orderBy("createdAt", "desc"), limit(100)),
          (snapshot) => {
            setLeads(
              snapshot.docs.map(
                (doc) => ({ id: doc.id, ...doc.data() }) as any,
              ),
            );
          },
          (error) => handleAsyncError(error, OperationType.LIST, "leads"),
        )
      );
    } else {
      setLeads([]);
    }

    // 5. Orders, Schedules, Bookings, Equipment, Reports (Gated by activeTab)
    if (["dashboard", "os", "kanban", "schedules", "bookings", "equipment", "maintenance", "stock", "reports", "invoices", "finance", "clients", "pos", "analytics", "zone_intelligence", "my_leaves", "official_documents", "hr", "attendance", "geo_attendance", "employee_portal"].includes(activeTab)) {
      if (canReadOrdersAndSchedules || canReadFinance || canReadHR) {
        unsubs.push(
          onSnapshot(
            query(
              collection(db, "serviceOrders"),
              orderBy("createdAt", "desc"),
              limit(100),
            ),
            (snapshot) => {
              setOrders(
                snapshot.docs.map((doc) => {
                  const data = doc.data();
                  return {
                    id: doc.id,
                    ...data,
                    createdAt:
                      data.createdAt instanceof Timestamp
                        ? data.createdAt.toDate().toISOString()
                        : data.createdAt,
                    updatedAt:
                      data.updatedAt instanceof Timestamp
                        ? data.updatedAt.toDate().toISOString()
                        : data.updatedAt,
                  } as ServiceOrder;
                }),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "serviceOrders"),
          )
        );

        unsubs.push(
          onSnapshot(
            query(
              collection(db, "serviceSchedules"),
              orderBy("createdAt", "desc"),
              limit(150),
            ),
            (snapshot) => {
              setServiceSchedules(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as ServiceSchedule,
                ),
              );
            },
            (error) =>
              handleAsyncError(error, OperationType.LIST, "serviceSchedules"),
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "schedule_blocks"), limit(200)),
            (snapshot) => {
              setWorkBlocks(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as TechnicianWorkBlock,
                ),
              );
            },
            (error) =>
              handleAsyncError(error, OperationType.LIST, "schedule_blocks"),
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "schedule_service_types"), limit(50)),
            (snapshot) => {
              setServiceTypeConfigs(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as ScheduleServiceTypeConfig,
                ),
              );
            },
            (error) =>
              handleAsyncError(error, OperationType.LIST, "schedule_service_types"),
          )
        );
      } else {
        setOrders([]);
        setServiceSchedules([]);
        setWorkBlocks([]);
        setServiceTypeConfigs([]);
      }

      if (canReadStockAndEquipment || (activeTab === "dashboard" && canReadFinance)) {
        unsubs.push(
          onSnapshot(
            query(collection(db, "equipment"), limit(100)),
            (snapshot) => {
              setEquipment(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as Equipment,
                ),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "equipment"),
          )
        );

        unsubs.push(
          onSnapshot(
            query(
              collection(db, "technicalReports"),
              orderBy("createdAt", "desc"),
              limit(100),
            ),
            (snapshot) => {
              setReports(
                snapshot.docs.map((doc) => {
                  const data = doc.data();
                  return {
                    id: doc.id,
                    ...data,
                    date:
                      data.date instanceof Timestamp
                        ? data.date.toDate().toISOString().split("T")[0]
                        : data.date,
                  } as TechnicalReport;
                }),
              );
            },
            (error) =>
              handleAsyncError(error, OperationType.LIST, "technicalReports"),
          )
        );
        unsubs.push(
          onSnapshot(
            query(collection(db, "maintenance_contracts"), limit(100)),
            (snapshot) => {
              setAllMaintenanceContracts(
                snapshot.docs.map(
                  (d) => ({ id: d.id, ...d.data() }) as MaintenanceContract,
                ),
              );
            },
            (error) =>
              handleAsyncError(error, OperationType.LIST, "maintenance_contracts"),
          ),
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "preventive_maintenance_tasks"), limit(200)),
            (snapshot) => {
              setAllPreventiveTasks(
                snapshot.docs.map(
                  (d) => ({ id: d.id, ...d.data() }) as PreventiveMaintenanceTask,
                ),
              );
            },
            (error) =>
              handleAsyncError(error, OperationType.LIST, "preventive_maintenance_tasks"),
          ),
        );
      } else {
        setEquipment([]);
        setReports([]);
        setAllMaintenanceContracts([]);
        setAllPreventiveTasks([]);
      }

      if (canReadOrdersAndSchedules || canReadAdminGerente) {
        unsubs.push(
          onSnapshot(
            query(collection(db, "bookings"), orderBy("createdAt", "desc"), limit(100)),
            (snapshot) => {
              setBookings(
                snapshot.docs.map((doc) => {
                  const data = doc.data();
                  return {
                    id: doc.id,
                    ...data,
                    createdAt:
                      data.createdAt instanceof Timestamp
                        ? data.createdAt.toDate().toISOString()
                        : data.createdAt,
                    updatedAt:
                      data.updatedAt instanceof Timestamp
                        ? data.updatedAt.toDate().toISOString()
                        : data.updatedAt,
                  } as Booking;
                }),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "bookings"),
          )
        );
      } else {
        setBookings([]);
      }
    }

    // 6. Stock, Movements, Internal Inventory (Gated by activeTab)
    if (["dashboard", "stock", "inventory", "ferramentas", "internal_inventory", "pos", "os", "hr", "analytics", "finance"].includes(activeTab)) {
      if (canReadStockAndEquipment || canReadFinance || canReadHR) {
        unsubs.push(
          onSnapshot(
            query(collection(db, "stock"), limit(100)),
            (snapshot) => {
              setStock(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as StockItem,
                ),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "stock"),
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "stock_movements"), orderBy("createdAt", "desc"), limit(200)),
            (snapshot) => {
              setStockMovements(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as any,
                ),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "stock_movements"),
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "stock_transfers"), orderBy("createdAt", "desc"), limit(200)),
            (snapshot) => {
              setStockTransfers(
                snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as any),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "stock_transfers"),
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "inventory_items"), orderBy("createdAt", "desc"), limit(200)),
            (snapshot) => {
              setInventoryItems(
                snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as any)
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "inventory_items")
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "tool_assignments"), orderBy("createdAt", "desc"), limit(100)),
            (snapshot) => {
              setToolAssignments(
                snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as any)
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "tool_assignments")
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "inventory_movements"), orderBy("createdAt", "desc"), limit(100)),
            (snapshot) => {
              setInventoryMovements(
                snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as any)
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "inventory_movements")
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "item_maintenances"), orderBy("createdAt", "desc"), limit(100)),
            (snapshot) => {
              setItemMaintenances(
                snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as any)
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "item_maintenances")
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "physical_inventory_sessions"), orderBy("createdAt", "desc"), limit(50)),
            (snapshot) => {
              setPhysicalInventorySessions(
                snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as any)
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "physical_inventory_sessions")
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "stock_requisitions"), orderBy("createdAt", "desc"), limit(150)),
            (snapshot) => {
              setAllStockRequisitions(
                snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as StockRequisition)
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "stock_requisitions")
          )
        );
      } else {
        setStock([]);
        setStockMovements([]);
        setStockTransfers([]);
        setAllStockRequisitions([]);
      }
    }

    // 7. Finance, Invoices, POS Shifts, Purchases, Suppliers (Gated by activeTab)
    if (["dashboard", "finance", "invoices", "payroll", "analytics", "pos", "online_purchases", "suppliers", "procurement", "hr"].includes(activeTab)) {
      if (canReadFinance || (activeTab === "hr" && canReadHR)) {
        unsubs.push(
          onSnapshot(
            query(
              collection(db, "transactions"),
              orderBy("date", "desc"),
              limit(100),
            ),
            (snapshot) => {
              const freshRecent = snapshot.docs.map((doc) => {
                const data = doc.data();
                return {
                  id: doc.id,
                  ...data,
                  date:
                    data.date instanceof Timestamp
                      ? data.date.toDate().toISOString().split("T")[0]
                      : data.date,
                } as Transaction;
              });
              // Camada 1: Mantém a janela recente de 100 em tempo real, preservando transações históricas carregadas sob demanda
              const currentTxs = useAppStore.getState().transactions || [];
              const freshIds = new Set(freshRecent.map((t) => t.id));
              const historicalExtra = currentTxs.filter((t) => !freshIds.has(t.id));
              const combined = [...freshRecent, ...historicalExtra];
              setTransactions(combined.sort((a, b) => (b.date || "").localeCompare(a.date || "")));
            },
            (error) => handleAsyncError(error, OperationType.LIST, "transactions"),
          )
        );

        unsubs.push(
          onSnapshot(
            query(
              collection(db, "invoices"),
              orderBy("createdAt", "desc"),
              limit(100),
            ),
            (snapshot) => {
              setInvoices(
                snapshot.docs.map((doc) => {
                  const data = doc.data();
                  return {
                    id: doc.id,
                    ...data,
                    date:
                      data.date instanceof Timestamp
                        ? data.date.toDate().toISOString().split("T")[0]
                        : data.date,
                    dueDate:
                      data.dueDate instanceof Timestamp
                        ? data.dueDate.toDate().toISOString().split("T")[0]
                        : data.dueDate,
                  } as Invoice;
                }),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "invoices"),
          )
        );

        unsubs.push(
          onSnapshot(
            query(
              collection(db, "onlinePurchases"),
              orderBy("createdAt", "desc"),
              limit(100),
            ),
            (snapshot) => {
              setOnlinePurchases(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as OnlinePurchase,
                ),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "onlinePurchases"),
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "expense_budgets"), limit(100)),
            (snapshot) => {
              setAllExpenseBudgets(
                snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as ExpenseBudget),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "expense_budgets"),
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "financial_accounts"), limit(50)),
            (snapshot) => {
              setAllFinancialAccounts(
                snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as FinancialAccount),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "financial_accounts"),
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "cash_reconciliations"), orderBy("createdAt", "desc"), limit(50)),
            (snapshot) => {
              setAllCashReconciliations(
                snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as CashReconciliationSession),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "cash_reconciliations"),
          )
        );
      } else {
        setTransactions([]);
        setOnlinePurchases([]);
        setAllExpenseBudgets([]);
        setAllFinancialAccounts([]);
        setAllCashReconciliations([]);
        if (activeTab === "pos" && ["caixa", "vendedor"].includes(role)) {
          unsubs.push(
            onSnapshot(
              query(
                collection(db, "invoices"),
                orderBy("createdAt", "desc"),
                limit(100),
              ),
              (snapshot) => {
                setInvoices(
                  snapshot.docs.map((doc) => {
                    const data = doc.data();
                    return {
                      id: doc.id,
                      ...data,
                      date:
                        data.date instanceof Timestamp
                          ? data.date.toDate().toISOString().split("T")[0]
                          : data.date,
                      dueDate:
                        data.dueDate instanceof Timestamp
                          ? data.dueDate.toDate().toISOString().split("T")[0]
                          : data.dueDate,
                    } as Invoice;
                  }),
                );
              },
              (error) => handleAsyncError(error, OperationType.LIST, "invoices"),
            )
          );
        } else {
          setInvoices([]);
        }
      }

      if (canReadFinance || canReadOrdersAndSchedules || canReadAdminGerente) {
        unsubs.push(
          onSnapshot(
            query(collection(db, "pos_shifts"), orderBy("createdAt", "desc"), limit(200)),
            (snapshot) => {
              setPosShifts(
                snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as any),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "pos_shifts"),
          )
        );
      } else {
        setPosShifts([]);
      }

      if (canReadStockAndEquipment || canReadFinance || canReadAdminGerente) {
        unsubs.push(
          onSnapshot(
            query(collection(db, "suppliers"), limit(100)),
            (snapshot) => {
              setSuppliers(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as Supplier,
                ),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "suppliers"),
          )
        );

        unsubs.push(
          onSnapshot(
            query(
              collection(db, "purchaseOrders"),
              orderBy("date", "desc"),
              limit(100),
            ),
            (snapshot) => {
              setPurchaseOrders(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as PurchaseOrder,
                ),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "purchaseOrders"),
          )
        );
      } else {
        setSuppliers([]);
        setPurchaseOrders([]);
      }
    }

    // 8. Human Resources & Scheduling Availability (Gated by activeTab)
    if (["hr", "rh", "team", "employees", "payroll", "attendance", "geo_attendance", "leave", "my_leaves", "recruitment", "analytics", "finance", "occupational_health", "schedules", "dashboard", "employee_portal"].includes(activeTab)) {
      unsubs.push(
        onSnapshot(
          doc(db, "hr_settings", "default"),
          (snap) => {
            if (snap.exists()) {
              setHrSettings({ ...DEFAULT_HR_SETTINGS, ...(snap.data() as Partial<HRSettings>) });
            }
          },
          () => {},
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, "departments"), limit(100)),
          (snapshot) => {
            setAllDepartments(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Department));
          },
          () => setAllDepartments([]),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, "job_roles"), limit(150)),
          (snapshot) => {
            setAllJobRoles(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as JobRole));
          },
          () => setAllJobRoles([]),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, "work_schedules"), limit(100)),
          (snapshot) => {
            setAllWorkSchedules(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as WorkSchedule));
          },
          () => setAllWorkSchedules([]),
        ),
      );

      if (canReadHR || (["dashboard", "analytics", "finance"].includes(activeTab) && canReadFinance)) {
        unsubs.push(
          onSnapshot(
            query(collection(db, "payrolls"), orderBy("month", "desc"), limit(200)),
            (snapshot) => {
              setPayrolls(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as Payroll,
                ),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "payrolls"),
          )
        );
      }

      if (canReadHR) {
        unsubs.push(
          onSnapshot(
            query(collection(db, "attendance"), orderBy("date", "desc"), limit(300)),
            (snapshot) => {
              setAttendance(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as Attendance,
                ),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "attendance"),
          )
        );
        unsubs.push(
          onSnapshot(
            query(collection(db, "employee_contracts"), limit(200)),
            (snapshot) => {
              setAllEmployeeContracts(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as EmployeeContract));
            },
            (error) => handleAsyncError(error, OperationType.LIST, "employee_contracts"),
          )
        );
        unsubs.push(
          onSnapshot(
            query(collection(db, "hr_trainings"), limit(200)),
            (snapshot) => {
              setAllHrTrainings(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as HRTraining));
            },
            (error) => handleAsyncError(error, OperationType.LIST, "hr_trainings"),
          )
        );
        unsubs.push(
          onSnapshot(
            query(collection(db, "hr_disciplinary_records"), limit(200)),
            (snapshot) => {
              setAllHrDisciplinaryRecords(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as HRDisciplinaryRecord));
            },
            (error) => handleAsyncError(error, OperationType.LIST, "hr_disciplinary_records"),
          )
        );
        unsubs.push(
          onSnapshot(
            query(collection(db, "payroll_advances"), limit(200)),
            (snapshot) => {
              setAllPayrollAdvances(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as PayrollAdvance));
            },
            (error) => handleAsyncError(error, OperationType.LIST, "payroll_advances"),
          )
        );
        unsubs.push(
          onSnapshot(
            query(collection(db, "geo_attendance"), orderBy("timestamp", "desc"), limit(300)),
            (snapshot) => {
              setGeoLogs(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as GeoAttendanceLogLike));
            },
            () => setGeoLogs([]),
          )
        );
      }

      if (canReadHR || (activeTab === "schedules" && (can("create_schedule") || role === "rh"))) {
        const normalizeLeaveDoc = (docSnap: any): LeaveRequest => {
          const d = docSnap.data() || {};
          return {
            id: docSnap.id,
            ...d,
            createdAt:
              d.createdAt instanceof Timestamp
                ? d.createdAt.toDate().toISOString()
                : typeof d.createdAt === "string"
                  ? d.createdAt
                  : "",
            updatedAt:
              d.updatedAt instanceof Timestamp
                ? d.updatedAt.toDate().toISOString()
                : d.updatedAt,
          } as LeaveRequest;
        };

        const sortLeaveDocs = (items: LeaveRequest[]) => {
          const getTs = (r: LeaveRequest) =>
            new Date((r as any).updatedAt || r.createdAt || 0).getTime() || 0;
          return [...items].sort((a, b) => {
            const aPending = a.status === "pending" ? 0 : 1;
            const bPending = b.status === "pending" ? 0 : 1;
            if (aPending !== bPending) return aPending - bPending;
            return getTs(b) - getTs(a);
          });
        };

        unsubs.push(
          onSnapshot(
            query(collection(db, "leaveRequests"), limit(250)),
            (snapshot) => {
              const normalized = snapshot.docs.map(normalizeLeaveDoc);
              setLeaveRequests(sortLeaveDocs(normalized));
            },
            (error) => handleAsyncError(error, OperationType.LIST, "leaveRequests"),
          )
        );

        if (canReadHR) {
          unsubs.push(
            onSnapshot(
              query(collection(db, "performanceReviews"), limit(100)),
              (snapshot) => {
                setPerformanceReviews(
                  snapshot.docs.map(
                    (doc) => ({ id: doc.id, ...doc.data() }) as PerformanceReview,
                  ),
                );
              },
              (error) =>
                handleAsyncError(error, OperationType.LIST, "performanceReviews"),
            )
          );

          unsubs.push(
            onSnapshot(
              query(collection(db, "candidates"), limit(250)),
              (snapshot) => {
                setCandidates(
                  snapshot.docs.map(
                    (doc) => ({ id: doc.id, ...doc.data() }) as Candidate,
                  ),
                );
              },
              (error) => handleAsyncError(error, OperationType.LIST, "candidates"),
            )
          );

          if (["hr", "rh", "recruitment"].includes(activeTab)) {
            unsubs.push(
              onSnapshot(
                query(collection(db, "job_postings"), limit(150)),
                (snapshot) => {
                  setAllJobPostings(
                    snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as JobPosting),
                  );
                },
                (error) => handleAsyncError(error, OperationType.LIST, "job_postings"),
              ),
            );
            unsubs.push(
              onSnapshot(
                query(collection(db, "job_applications"), limit(300)),
                (snapshot) => {
                  setAllJobApplications(
                    snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as JobApplication),
                  );
                },
                (error) => handleAsyncError(error, OperationType.LIST, "job_applications"),
              ),
            );
            unsubs.push(
              onSnapshot(
                query(collection(db, "interviews"), limit(200)),
                (snapshot) => {
                  setAllInterviews(
                    snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as InterviewRecord),
                  );
                },
                (error) => handleAsyncError(error, OperationType.LIST, "interviews"),
              ),
            );
            unsubs.push(
              onSnapshot(
                query(collection(db, "technical_test_templates"), limit(50)),
                (snapshot) => {
                  setTechnicalTestTemplates(
                    snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as TechnicalTestTemplate),
                  );
                },
                () => setTechnicalTestTemplates([]),
              ),
            );
            unsubs.push(
              onSnapshot(
                query(collection(db, "technical_assessments"), limit(200)),
                (snapshot) => {
                  setTechnicalAssessments(
                    snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as TechnicalAssessment),
                  );
                },
                (error) => handleAsyncError(error, OperationType.LIST, "technical_assessments"),
              ),
            );
            unsubs.push(
              onSnapshot(
                query(collection(db, "internships"), limit(150)),
                (snapshot) => {
                  setAllInternships(
                    snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as InternshipRecord),
                  );
                },
                (error) => handleAsyncError(error, OperationType.LIST, "internships"),
              ),
            );
            unsubs.push(
              onSnapshot(
                query(collection(db, "recruitment_campaigns"), limit(150)),
                (snapshot) => {
                  setRecruitmentCampaigns(
                    snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as RecruitmentCampaign),
                  );
                },
                () => setRecruitmentCampaigns([]),
              ),
            );
            unsubs.push(
              onSnapshot(
                query(collection(db, "social_publications"), limit(150)),
                (snapshot) => {
                  setSocialPublications(
                    snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as SocialPublication),
                  );
                },
                () => setSocialPublications([]),
              ),
            );
            unsubs.push(
              onSnapshot(
                query(collection(db, "recruitment_notification_templates"), limit(50)),
                (snapshot) => {
                  setRecruitmentNotificationTemplates(
                    snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as RecruitmentNotificationTemplate),
                  );
                },
                () => setRecruitmentNotificationTemplates([]),
              ),
            );
            unsubs.push(
              onSnapshot(
                query(collection(db, "recruitment_communications"), orderBy("createdAt", "desc"), limit(150)),
                (snapshot) => {
                  setRecruitmentCommunications(
                    snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as RecruitmentCommunication),
                  );
                },
                () => setRecruitmentCommunications([]),
              ),
            );
          }
        }
      } else if (user) {
        const portalTargetId = ownEmployeeId || currentUid;
        if (currentUid) {
          unsubs.push(
            onSnapshot(
              query(collection(db, "leaveRequests"), where("employeeId", "==", currentUid)),
              (snapshot) => {
                const normalized = snapshot.docs.map((docSnap) => {
                  const d: Record<string, any> = docSnap.data() || {};
                  return {
                    id: docSnap.id,
                    ...d,
                    createdAt:
                      d.createdAt instanceof Timestamp
                        ? d.createdAt.toDate().toISOString()
                        : typeof d.createdAt === "string"
                          ? d.createdAt
                          : "",
                    updatedAt:
                      d.updatedAt instanceof Timestamp
                        ? d.updatedAt.toDate().toISOString()
                        : d.updatedAt,
                  } as unknown as LeaveRequest;
                });
                normalized.sort(
                  (a, b) =>
                    (new Date(b.createdAt || 0).getTime() || 0) -
                    (new Date(a.createdAt || 0).getTime() || 0),
                );
                setLeaveRequests(normalized);
              },
              (error) => handleAsyncError(error, OperationType.LIST, "leaveRequests"),
            )
          );
          unsubs.push(
            onSnapshot(
              query(collection(db, "geo_attendance"), where("userId", "==", currentUid), limit(100)),
              (snapshot) => {
                setGeoLogs(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as GeoAttendanceLogLike));
              },
              () => setGeoLogs([]),
            )
          );
        }
        if (activeTab === "employee_portal" && currentUid) {
          unsubs.push(
            onSnapshot(
              query(collection(db, "payrolls"), where("employeeUserId", "==", currentUid)),
              (snapshot) => {
                setPayrolls(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Payroll));
              },
              () => setPayrolls([]),
            )
          );
          unsubs.push(
            onSnapshot(
              query(collection(db, "attendance"), where("employeeUserId", "==", currentUid)),
              (snapshot) => {
                setAttendance(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Attendance));
              },
              () => setAttendance([]),
            )
          );
          unsubs.push(
            onSnapshot(
              query(collection(db, "hr_trainings"), where("employeeUserId", "==", currentUid)),
              (snapshot) => {
                setAllHrTrainings(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as HRTraining));
              },
              () => setAllHrTrainings([]),
            )
          );
          unsubs.push(
            onSnapshot(
              query(collection(db, "hr_disciplinary_records"), where("employeeUserId", "==", currentUid)),
              (snapshot) => {
                setAllHrDisciplinaryRecords(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as HRDisciplinaryRecord));
              },
              () => setAllHrDisciplinaryRecords([]),
            )
          );
          unsubs.push(
            onSnapshot(
              query(collection(db, "performanceReviews"), where("employeeUserId", "==", currentUid)),
              (snapshot) => {
                setPerformanceReviews(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as PerformanceReview));
              },
              () => setPerformanceReviews([]),
            )
          );
          unsubs.push(
            onSnapshot(
              query(collection(db, "employee_contracts"), where("employeeUserId", "==", currentUid)),
              (snapshot) => {
                setAllEmployeeContracts(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as EmployeeContract));
              },
              () => setAllEmployeeContracts([]),
            )
          );
        }
      } else {
        setPayrolls([]);
        setAttendance([]);
        setLeaveRequests([]);
        setPerformanceReviews([]);
        setCandidates([]);
        setAllEmployeeContracts([]);
        setAllHrTrainings([]);
        setAllHrDisciplinaryRecords([]);
        setAllPayrollAdvances([]);
        setAllJobPostings([]);
        setAllJobApplications([]);
        setAllInterviews([]);
        setAllInternships([]);
        setTechnicalTestTemplates([]);
        setTechnicalAssessments([]);
        setRecruitmentCampaigns([]);
        setSocialPublications([]);
        setRecruitmentNotificationTemplates([]);
        setRecruitmentCommunications([]);
        setGeoLogs([]);
      }
    }

    // 8b. Technician Commissions & Rules (HR, Finance, Analytics, Dashboard, Employee Portal)
    if (["hr", "rh", "payroll", "analytics", "finance", "dashboard", "employee_portal"].includes(activeTab)) {
      if (canReadHR || canReadFinance || role === "tecnico") {
        unsubs.push(
          onSnapshot(
            query(collection(db, "commission_rules"), limit(100)),
            (snapshot) => {
              setAllCommissionRules(
                snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as CommissionRule),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "commission_rules"),
          )
        );
        unsubs.push(
          onSnapshot(
            query(collection(db, "commission_entries"), limit(300)),
            (snapshot) => {
              setAllCommissionEntries(
                snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as CommissionEntry),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "commission_entries"),
          )
        );
      } else if (activeTab === "employee_portal" && currentUid) {
        unsubs.push(
          onSnapshot(
            query(collection(db, "commission_rules"), limit(100)),
            (snapshot) => {
              setAllCommissionRules(
                snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as CommissionRule),
              );
            },
            () => setAllCommissionRules([]),
          )
        );
        unsubs.push(
          onSnapshot(
            query(collection(db, "commission_entries"), where("employeeUserId", "==", currentUid), limit(100)),
            (snapshot) => {
              setAllCommissionEntries(
                snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as CommissionEntry),
              );
            },
            () => setAllCommissionEntries([]),
          )
        );
      } else {
        setAllCommissionRules([]);
        setAllCommissionEntries([]);
      }
    }

    // 9. Admin, Audit, Notification Configs, Official Documents (Gated by activeTab)
    if (["audit", "notifications", "official_documents", "official_docs", "settings", "sync", "admin", "internal_documents"].includes(activeTab)) {
      if (canReadAudit) {
        unsubs.push(
          onSnapshot(
            query(
              collection(db, "audit_logs"),
              orderBy("timestamp", "desc"),
              limit(50),
            ),
            (snapshot) => {
              setAuditLogs(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as AuditLog,
                ),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "audit_logs"),
          )
        );
      } else {
        setAuditLogs([]);
      }

      if (canReadAdminGerente) {
        unsubs.push(
          onSnapshot(
            query(collection(db, "notification_configs"), limit(50)),
            (snapshot) => {
              setNotificationConfigs(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as NotificationConfig,
                ),
              );
            },
            (error) =>
              handleAsyncError(error, OperationType.LIST, "notification_configs"),
          )
        );
      } else {
        setNotificationConfigs([]);
      }

      if (canReadOrdersAndSchedules || canReadAdminGerente || canReadHR || canReadFinance) {
        unsubs.push(
          onSnapshot(
            query(collection(db, "official_documents"), orderBy("createdAt", "desc"), limit(100)),
            (snapshot) => {
              setOfficialDocuments(
                snapshot.docs.map(
                  (doc) => ({ id: doc.id, ...doc.data() }) as any,
                ),
              );
            },
            (error) => handleAsyncError(error, OperationType.LIST, "official_documents"),
          )
        );
      } else {
        setOfficialDocuments([]);
      }
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [user?.uid, currentUserData?.id, currentUserData?.role, activeTab, ownEmployeeId]);

  useEffect(() => {
    if (!user || role !== "admin") {
      setUsers([]);
      return;
    }

    const unsubUsers = onSnapshot(
      query(collection(db, "users"), orderBy("createdAt", "desc")),
      (snapshot) => {
        setUsers(
          snapshot.docs.map(
            (doc) => ({ id: doc.id, ...doc.data() }) as AppUser,
          ),
        );
      },
      (error) => handleAsyncError(error, OperationType.LIST, "users"),
    );

    return () => unsubUsers();
  }, [user?.uid, role]);

  
  // Fetch Cutoff Settings globally
  useEffect(() => {
    if (!user?.uid) return;
    const companyId = currentUserData?.companyId || companyInfo?.companyId || "amatec";
    const docRef = doc(db, "treasury_settings", `${companyId}_main_cutoff`);
    const unsubscribe = onSnapshot(docRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.cutOffDate && data.balances) {
          setCutoffSettings({
            cutOffDate: data.cutOffDate,
            balances: data.balances
          });
        } else {
          setCutoffSettings(undefined);
        }
      } else {
        setCutoffSettings(undefined);
      }
    }, (error) => {
      console.warn("Erro ao ler treasury_settings globalmente:", error);
    });
    
    return () => unsubscribe();
  }, [user?.uid, currentUserData?.companyId, companyInfo?.companyId]);

  // Reconciliação automática de pró-formas desativada para prevenir esgotamento de quota de leituras do Firestore.
  // Pode ser executada manualmente no painel Financeiro > Auditoria, se necessário.

  const stats = useMemo(() => {
    const inProgress = orders.filter((o) => o.status !== "entrega").length;
    const completed = orders.filter((o) => o.status === "entrega").length;
    const now = new Date();
    const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    // Last month calculation
    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthStr = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, "0")}`;

    const currentMonthTxs = transactions.filter(t => t.date && typeof t.date === "string" && t.date.startsWith(monthStr));
    const currentMonthBalances = calculateAccountBalances(DEFAULT_ACCOUNTS, currentMonthTxs, cutoffSettings);
    const monthlyRevenue = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (currentMonthBalances[acc.id]?.totalIncome || 0), 0);
    const monthlyExpenses = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (currentMonthBalances[acc.id]?.totalExpense || 0), 0);

    const lastMonthTxs = transactions.filter(t => t.date && typeof t.date === "string" && t.date.startsWith(lastMonthStr));
    const lastMonthBalances = calculateAccountBalances(DEFAULT_ACCOUNTS, lastMonthTxs, cutoffSettings);
    const lastMonthRevenue = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (lastMonthBalances[acc.id]?.totalIncome || 0), 0);
    const lastMonthExpenses = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (lastMonthBalances[acc.id]?.totalExpense || 0), 0);

    const fullBalances = calculateAccountBalances(DEFAULT_ACCOUNTS, transactions, cutoffSettings);
    const totalRevenue = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (fullBalances[acc.id]?.totalIncome || 0), 0);
    const totalExpenses = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (fullBalances[acc.id]?.totalExpense || 0), 0);

    const lowStock = stock.filter((s) => s.quantity <= s.minQuantity).length;
    
    const overdueMaintenance = equipment.filter((e) => e.preventiveMaintenanceEnabled && e.nextMaintenanceDate && new Date() > new Date(e.nextMaintenanceDate)).length;


    const pendingServices = orders.filter(
      (o) => o.status === "entrada" || o.status === "diagnostico",
    ).length;

    const technicianStats = orders
      .filter(
        (o) =>
          o.status === "entrega" &&
          o.updatedAt &&
          typeof o.updatedAt === "string" &&
          o.updatedAt.startsWith(monthStr),
      )
      .reduce(
        (acc: Record<string, { count: number; revenue: number }>, curr) => {
          const tech = curr.technician || "Sem Técnico";
          if (!acc[tech]) acc[tech] = { count: 0, revenue: 0 };
          acc[tech].count += 1;
          acc[tech].revenue += curr.priceCharged || 0;
          return acc;
        },
        {},
      );

    const topTechnician = Object.entries(technicianStats).sort(
      (a: any, b: any) => b[1].count - a[1].count
    )[0];

    const ordersCountByClient: Record<string, number> = {};
    for (let i = 0; i < orders.length; i++) {
      const cId = orders[i].clientId;
      if (cId) {
        ordersCountByClient[cId] = (ordersCountByClient[cId] || 0) + 1;
      }
    }

    const recurringClients = clients.filter(c => (ordersCountByClient[c.id] || 0) > 1).length;

    return {
      inProgress,
      completed,
      monthlyRevenue,
      monthlyExpenses,
      lastMonthRevenue,
      lastMonthExpenses,
      lowStock,
      overdueMaintenance,
      totalClients: clients.length,
      totalRevenue,
      totalExpenses,
      pendingServices,
      technicianStats,
      topTechnician: topTechnician ? `${topTechnician[0]} (${topTechnician[1].count})` : 'Nenhum',
      recurringClients,
    };
  }, [orders, transactions, stock, clients, cutoffSettings]);

  const handleAddClick = () => {
    setViewState({ type: "add" });
  };

  // Expose PDF functions to window for components
  useEffect(() => {
    (window as any).handleDownloadDREPDF = handleDownloadDREPDF;
    (window as any).handleDownloadInventoryPDF = handleDownloadInventoryPDF;
  }, []);

  const handleBack = () => {
    setViewState({ type: "list" });
  };

  const navigateTo = (tab: Tab, view: ViewState) => {
    setActiveTab(tab);
    setViewState(view);
  };

  const syncStaffDirectoryEntry = async (empId: string, empData: Partial<Employee>) => {
    try {
      await setDoc(
        doc(db, "staff_directory", empId),
        cleanForFirestore({
          id: empId,
          name: empData.name || "",
          role: empData.role || empData.function || "",
          function: empData.function || empData.role || "",
          department: empData.department || "",
          specialty: empData.specialty || "",
          specialties: empData.specialties || [],
          phone: empData.phone || "",
          email: empData.email || "",
          status: empData.status || "active",
          branchId: empData.branchId || currentBranchId || "",
          userId: empData.userId || "",
          photoUrl: empData.photoUrl || "",
          workScheduleId: empData.workScheduleId || "",
          companyId: empData.companyId || currentUserData?.companyId || "amatec",
          updatedAt: serverTimestamp(),
        }),
        { merge: true },
      );
    } catch (e) {
      console.warn("Non-blocking notice syncing staff_directory:", e);
    }
  };

  const handleBulkCreatePayrolls = async () => {
    try {
      const monthStr = new Date().toISOString().substring(0, 7);
      const employeesToProcess = employees.filter((e) =>
        isEmployeeActiveStatus(e.status),
      );
      let created = 0;

      const batch = writeBatch(db);
      for (const emp of employeesToProcess) {
        const existing = payrolls.find(
          (p) => p.employeeId === emp.id && p.month === monthStr,
        );
        if (existing) continue;

        const completedOSs = orders.filter(
          (os) =>
            (os.technician === emp.name ||
              os.secondaryTechnician === emp.name) &&
            (os.status === "concluido" || os.status === "entrega") &&
            safeStringDate(os.createdAt).startsWith(monthStr),
        );

        const laborRevenue = completedOSs.reduce((acc, os) => {
          const partsCost = (os.partsUsed || []).reduce(
            (sum: number, p: any) => sum + (p.price || 0) * (p.quantity || 1),
            0,
          );
          const manualLabor = (os.priceCharged || os.total || 0) - partsCost;
          const isSplit = !!os.technician && !!os.secondaryTechnician;
          const share = isSplit ? 0.5 : 1;
          return acc + Math.max(0, manualLabor * share);
        }, 0);

        const fallbackCommission = emp.commissionRate
          ? Math.round(laborRevenue * (emp.commissionRate / 100) * 100) / 100
          : 0;

        const gathered = gatherEmployeeMonthInputs({
          employee: emp,
          monthStr,
          attendance,
          commissionEntries,
          advances: payrollAdvances,
          fallbackRevenue: laborRevenue,
          fallbackCommission,
        });

        const calc = calculatePayrollDetailed(
          {
            employee: emp,
            revenueGenerated: gathered.revenueGenerated,
            absences: gathered.absences,
            lateMinutes: gathered.lateMinutes,
            overtimeHours: gathered.overtimeHours,
            isPunctual: gathered.isPunctual,
            isParticipative: gathered.isParticipative,
            reportQuality: 3,
            commissionAmount: gathered.commissionAmount,
            advanceDeduction: gathered.advanceDeduction,
          },
          hrSettings,
        );

        const docRef = doc(collection(db, "payrolls"));
        batch.set(docRef, {
          month: monthStr,
          employeeId: emp.id,
          employeeUserId: emp.userId || "",
          employeeName: emp.name,
          employeeNif: emp.nif || "",
          baseSalary: emp.baseSalary || 0,
          foodSubsidy: emp.foodSubsidy || 0,
          transportSubsidy: emp.transportSubsidy || 0,
          otherSubsidies: emp.otherSubsidies || emp.allowances || 0,
          commissionAmount: calc.commissionAmount,
          commissionEntryIds: gathered.commissionEntryIds,
          advanceDeduction: calc.advanceDeduction,
          advanceIds: gathered.advanceIds,
          overtimeHours: gathered.overtimeHours,
          overtimeAmount: calc.overtimeAmount,
          absenceDeduction: calc.absenceDeduction,
          lateDeduction: calc.lateDeduction,
          revenueGenerated: gathered.revenueGenerated,
          absences: gathered.absences,
          isPunctual: gathered.isPunctual,
          isParticipative: gathered.isParticipative,
          reportQuality: 3,
          bonusPercentage: calc.bonusPercentage,
          grossSalary: calc.grossSalary,
          inssEmployee: calc.inssEmployee,
          taxableSalary: calc.taxableSalary,
          irt: calc.irt,
          netSalary: calc.netSalary,
          inssEmployer: calc.inssEmployer,
          otherDiscounts: calc.otherDiscounts,
          calculationBreakdown: calc.breakdown,
          status: "rascunho",
          branchId: emp.branchId || currentBranchId || "",
          companyId: emp.companyId || currentUserData?.companyId || "amatec",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        created++;
      }

      if (created > 0) {
        await batch.commit();
        showToast(
          `${created} fichas de salário criadas para o mês ${monthStr}!`,
        );
      } else {
        showToast(
          `Todas as fichas do mês ${monthStr} já foram geradas.`,
          "error",
        );
      }
    } catch (err) {
      handleAsyncError(err, OperationType.CREATE, "payrolls");
      showToast("Erro ao processar todos.", "error");
    }
  };

  const handlePayPayroll = async (payroll: Payroll) => {
    try {
      if (payroll.transactionId) {
        showToast("Este processamento já foi pago.", "error");
        return;
      }

      const pm = "Transferência bancária";
      const targetAccountId = getAccountIdForPaymentMethod(pm);
      const amountAbs = Math.abs(Number(payroll.netSalary) || 0);
      const newTransaction: any = {
        type: "expense",
        branchId: currentBranchId,
        companyId: currentUserData?.companyId || "amatec",
        amount: -amountAbs,
        date: new Date().toISOString().split("T")[0],
        category: "Salários",
        description: `Pagamento Salário ${payroll.employeeName} - ${payroll.month}`,
        paymentMethod: pm,
        accountId: targetAccountId,
        isBankTransfer: true,
        status: "completed",
        sourceType: "payroll",
        sourceId: payroll.id,
        userId: auth.currentUser?.uid || "system",
        userName:
          auth.currentUser?.displayName || auth.currentUser?.email || "Sistema",
      };

      const txResult = await createIdempotentTransaction(db, newTransaction);
      if (txResult.created) {
        await updateFinancialAccountBalance(db, targetAccountId, -amountAbs);
      }

      await updateDoc(doc(db, "payrolls", payroll.id), {
        transactionId: txResult.transactionId,
        status: "paid",
        paidAt: serverTimestamp(),
      });

      showToast("Pagamento de salário registado com sucesso (despesa criada)!");
    } catch (err) {
      handleAsyncError(err, OperationType.UPDATE, `payrolls/${payroll.id}`);
      showToast("Erro ao dar baixa no salário.", "error");
    }
  };

  const handleAddMultipleClients = async (newClients: Client[]) => {
    try {
      const batch = writeBatch(db);
      newClients.forEach((client) => {
        const docRef = doc(collection(db, "clients"));
        const rawPhone = client.phone || client.whatsapp || "";
        const cleanDigits = String(rawPhone).replace(/\D/g, "");
        batch.set(docRef, {
          ...client,
          ...(cleanDigits ? { phoneNormalized: cleanDigits } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      showToast(`${newClients.length} clientes importados com sucesso!`);
    } catch (error) {
      console.error("Error importing clients:", error);
      showToast("Erro ao importar clientes.", "error");
    }
  };

  const handlePurchase = async (data: any) => {
    try {
      // Find existing stock item or generate a new ID
      const existingItem = stock.find(
        (s) =>
          s.name.toLowerCase() === data.name.toLowerCase() &&
          s.brand.toLowerCase() === data.brand.toLowerCase() &&
          s.itemType === data.itemType,
      );
      
      const stockItemId = existingItem ? existingItem.id : doc(collection(db, "stock")).id;

      // 1. Create the expense transaction
      const pm = data.paymentMethod || "Dinheiro em espécie";
      const targetAccountId = getAccountIdForPaymentMethod(pm);
      
      const purchaseTransaction: any = {
        type: "expense",
        amount: -Math.abs(data.totalCost),
        description: `Compra: ${data.name} (${data.quantity} unid.) ${data.supplierName ? "- " + data.supplierName : "(Mercado Informal)"}`,
        date: new Date().toISOString().split("T")[0],
        category: "Compras de Stock",
        branchId: currentBranchId,
        paymentMethod: pm,
        accountId: targetAccountId,
        sourceType: "auto_stock_purchase",
        sourceId: stockItemId,
        status: "completed",
      };
      
      const result = await createIdempotentTransaction(db, purchaseTransaction);
      if (result.created) {
        await updateFinancialAccountBalance(db, targetAccountId, -Math.abs(data.totalCost));
      }

      // 2. Add or Update Stock Item
      if (existingItem) {
        await setDoc(
          doc(db, "stock", stockItemId),
          {
            quantity: existingItem.quantity + Number(data.quantity),
            purchasePrice: data.purchasePrice,
            sellingPrice: data.sellingPrice,
            resalePrice: data.resalePrice,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      } else {
        const newItem: any = {
          name: data.name,
          brand: data.brand,
          type: data.type,
          quantity: Number(data.quantity),
          minQuantity: data.minQuantity || 2,
          purchasePrice: data.purchasePrice,
          sellingPrice: data.sellingPrice,
          resalePrice: data.resalePrice,
          itemType: data.itemType,
          supplierName: data.supplierName,
          supplierNif: data.supplierNif,
          branchId: currentBranchId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, "stock", stockItemId), newItem);
      }

      showToast("Compra registada com sucesso!");
      handleBack();
    } catch (error) {
      console.error("Error recording purchase:", error);
      showToast("Erro ao registar compra", "error");
    }
  };

  const handleAdjustStock = async (itemId: string, newQuantity: number, reason: string) => {
    try {
      const item = stock.find((s) => s.id === itemId);
      if (!item) return;

      const previousQuantity = item.quantity;
      const docRef = doc(db, "stock", itemId);
      await updateDoc(docRef, { quantity: newQuantity, updatedAt: serverTimestamp() });

      const movementData: any = {
        itemId,
        itemName: item.name,
        type: 'adjustment',
        quantity: Math.abs(newQuantity - previousQuantity),
        previousQuantity,
        newQuantity,
        reason,
        createdAt: serverTimestamp(),
        createdBy: currentUserData?.name || "Sistema",
        branchId: currentBranchId,
      };

      await addDoc(collection(db, "stock_movements"), movementData);

      logAction(
        "update",
        "stock",
        `Ajuste de stock: ${item.name} (${previousQuantity} -> ${newQuantity})`,
        item,
        { ...item, quantity: newQuantity },
        currentUserData?.name,
      );

      showToast("Stock ajustado com sucesso!");
    } catch (e) {
      console.error(e);
      showToast("Erro ao ajustar stock", "error");
      throw e;
    }
  };

  const handleScrapToParts = async (scrapItem: StockItem, parts: any[]) => {
    try {
      const batch = writeBatch(db);

      // 1. Reduce scrap quantity
      if (scrapItem.quantity > 1) {
        batch.set(
          doc(db, "stock", scrapItem.id),
          {
            quantity: scrapItem.quantity - 1,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      } else {
        batch.delete(doc(db, "stock", scrapItem.id));
      }

      // 2. Add parts to stock
      parts.forEach((part) => {
        const existingPart = stock.find(
          (s) =>
            s.name.toLowerCase() === part.name.toLowerCase() &&
            s.brand.toLowerCase() === scrapItem.brand.toLowerCase() &&
            s.itemType === "part",
        );

        if (existingPart) {
          batch.set(
            doc(db, "stock", existingPart.id),
            {
              quantity: existingPart.quantity + Number(part.quantity),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );
        } else {
          const newDocRef = doc(collection(db, "stock"));
          batch.set(newDocRef, {
            name: part.name,
            brand: scrapItem.brand,
            type: part.type || "Peça Usada",
            quantity: Number(part.quantity),
            minQuantity: 1,
            purchasePrice: 0, // Cannibalized parts have 0 direct cost
            sellingPrice: part.sellingPrice || 0,
            resalePrice: part.resalePrice || 0,
            itemType: "part",
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });

      await batch.commit();
      showToast("Equipamento desmontado e peças adicionadas ao stock!");
    } catch (error) {
      console.error("Error cannibalizing scrap:", error);
      showToast("Erro ao desmontar equipamento", "error");
    }
  };

  const handlePOSCheckout = async (invoiceData: any, cartItems: any[]): Promise<boolean> => {
    try {
      if (!cartItems || cartItems.length === 0) {
        showToast("Carrinho vazio.", "error");
        return false;
      }

      // 1. Validate stock IDs and available stock BEFORE writing invoice/transaction
      const resolvedStockUpdates: Array<{ stockRef: any; newQuantity: number }> = [];
      for (const item of cartItems) {
        const stockId = item.stockItemId || item.id;
        if (!stockId) {
          throw new Error(`Artigo sem identificador de stock: ${item.name || item.description || "desconhecido"}`);
        }
        const stockRef = doc(db, "stock", stockId);
        const stockSnap = await getDoc(stockRef);
        if (!stockSnap.exists()) {
          throw new Error(`Artigo "${item.name || item.description || stockId}" não encontrado no stock.`);
        }
        const currentQty = Number(stockSnap.data().quantity || 0);
        const requestedQty = Number(item.cartQuantity || item.quantity || 0);
        if (requestedQty <= 0 || currentQty < requestedQty) {
          throw new Error(`Stock insuficiente para "${item.name || item.description || stockId}" (disponível: ${currentQty}).`);
        }
        resolvedStockUpdates.push({
          stockRef,
          newQuantity: currentQty - requestedQty,
        });
      }

      // 2. Compute safe sequential invoice number (FR)
      const year = new Date().getFullYear();
      const invoiceTypeStr = "Fatura Recibo";
      let seqSourceInvoices = invoices;
      if (!seqSourceInvoices || seqSourceInvoices.length === 0) {
        const invSnap = await getDocs(collection(db, "invoices"));
        seqSourceInvoices = invSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as any);
      }

      const { invoiceNo } = getInvoiceNextSequence(
        seqSourceInvoices,
        invoiceTypeStr,
        year,
        currentUserData?.companyName || companyInfo?.name,
      );
      const seriesPrefix = invoiceNo.split("/")[0];

      const previousInvoice = [...seqSourceInvoices]
        .reverse()
        .find((i) => (i.invoiceNumber || i.invoiceNo || "").startsWith(seriesPrefix));
      const previousHash = previousInvoice?.hash || "";

      const dateStr = new Date().toISOString().split("T")[0];
      const systemEntryDate = new Date().toISOString();
      const totalAmount = Number(invoiceData.totalAmount ?? invoiceData.total ?? 0);

      const securityData = await generateInvoiceSecurityData(
        dateStr,
        systemEntryDate,
        invoiceNo,
        totalAmount,
        previousHash,
      );

      const newInvoice = {
        ...invoiceData,
        companyId: companyInfo?.companyId || currentUserData?.companyId || "amatec",
        type: invoiceTypeStr,
        invoiceType: invoiceTypeStr,
        invoiceNumber: invoiceNo,
        invoiceNo: invoiceNo,
        numeroSerie: seriesPrefix,
        hashAnterior: previousHash,
        date: systemEntryDate,
        systemEntryDate,
        dueDate: systemEntryDate,
        status: "pago",
        taxRate: 0,
        taxAmount: 0,
        total: totalAmount,
        totalAmount,
        netTotal: totalAmount,
        hash: securityData.hash,
        hashControl: securityData.hashControl,
        softwareCertificateNo: securityData.softwareCertificateNo,
        assinaturaDigital: securityData.assinaturaDigital,
        companyName: companyInfo?.name || "",
        companyNif: companyInfo?.nif || "",
        companyAddress: companyInfo?.address || "",
        companyPhone: companyInfo?.phone || "",
        companyEmail: companyInfo?.email || "",
        companyIban: companyInfo?.iban || "",
        companyBankName: companyInfo?.bankName || "",
        branchId: currentBranchId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const invoiceRef = await addDoc(collection(db, "invoices"), newInvoice);

      // 3. Reduce stock immediately
      const batch = writeBatch(db);
      for (const upd of resolvedStockUpdates) {
        batch.update(upd.stockRef, {
          quantity: upd.newQuantity,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();

      // 4. Add to transactions with Idempotency & Account Routing
      const posPaymentId = `pay_pos_${invoiceRef.id}`;
      const targetAccountId = getAccountIdForPaymentMethod(invoiceData.paymentMethod);

      await createIdempotentTransaction(db, {
        type: "income",
        category: "Vendas (POS)",
        description: `Venda Direta ${invoiceNo} - ${invoiceData.clientName}`,
        amount: totalAmount,
        date: dateStr,
        status: "completed",
        paymentMethod: invoiceData.paymentMethod,
        clientId: invoiceData.clientId,
        invoiceId: invoiceRef.id,
        invoiceIdSource: "checkout",
        paymentId: posPaymentId,
        saleId: invoiceRef.id,
        accountId: targetAccountId,
        branchId: currentBranchId,
      });

      showToast(`Venda ${invoiceNo} registada com sucesso!`, "success");
      return true;
    } catch (error: any) {
      console.error("Erro ao registrar venda:", error);
      showToast(error?.message || "Erro ao registrar venda.", "error");
      return false;
    }
  };

  const handleOSCheckout = async (invoiceData: any, osId: string): Promise<boolean> => {
    try {
      if (!osId) {
        showToast("Ordem de Serviço inválida.", "error");
        return false;
      }

      // 1. Verify Service Order exists in "serviceOrders" before creating invoice (supports doc ID or osNumber)
      let osRef = !osId.includes("/") ? doc(db, "serviceOrders", osId) : null;
      let osSnap = osRef ? await getDoc(osRef) : null;
      if (!osSnap || !osSnap.exists()) {
        const byNumberSnap = await getDocs(
          query(collection(db, "serviceOrders"), where("osNumber", "==", osId), limit(1)),
        );
        if (!byNumberSnap.empty) {
          osSnap = byNumberSnap.docs[0];
          osRef = osSnap.ref;
        }
      }
      if (!osRef || !osSnap || !osSnap.exists()) {
        throw new Error("Ordem de serviço não encontrada.");
      }
      const resolvedOsId = osRef.id;

      // 2. Compute safe sequential invoice number (FR)
      const year = new Date().getFullYear();
      const invoiceTypeStr = "Fatura Recibo";
      let seqSourceInvoices = invoices;
      if (!seqSourceInvoices || seqSourceInvoices.length === 0) {
        const invSnap = await getDocs(collection(db, "invoices"));
        seqSourceInvoices = invSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as any);
      }

      const { invoiceNo } = getInvoiceNextSequence(
        seqSourceInvoices,
        invoiceTypeStr,
        year,
        currentUserData?.companyName || companyInfo?.name,
      );
      const seriesPrefix = invoiceNo.split("/")[0];

      const previousInvoice = [...seqSourceInvoices]
        .reverse()
        .find((i) => (i.invoiceNumber || i.invoiceNo || "").startsWith(seriesPrefix));
      const previousHash = previousInvoice?.hash || "";

      const dateStr = new Date().toISOString().split("T")[0];
      const systemEntryDate = new Date().toISOString();
      const totalAmount = Number(invoiceData.totalAmount ?? invoiceData.total ?? 0);

      const securityData = await generateInvoiceSecurityData(
        dateStr,
        systemEntryDate,
        invoiceNo,
        totalAmount,
        previousHash,
      );

      const newInvoice = {
        ...invoiceData,
        companyId: companyInfo?.companyId || currentUserData?.companyId || "amatec",
        orderId: resolvedOsId,
        type: invoiceTypeStr,
        invoiceType: invoiceTypeStr,
        invoiceNumber: invoiceNo,
        invoiceNo: invoiceNo,
        numeroSerie: seriesPrefix,
        hashAnterior: previousHash,
        date: systemEntryDate,
        systemEntryDate,
        dueDate: systemEntryDate,
        status: "pago",
        taxRate: 0,
        taxAmount: 0,
        total: totalAmount,
        totalAmount,
        netTotal: totalAmount,
        hash: securityData.hash,
        hashControl: securityData.hashControl,
        softwareCertificateNo: securityData.softwareCertificateNo,
        assinaturaDigital: securityData.assinaturaDigital,
        companyName: companyInfo?.name || "",
        companyNif: companyInfo?.nif || "",
        companyAddress: companyInfo?.address || "",
        companyPhone: companyInfo?.phone || "",
        companyEmail: companyInfo?.email || "",
        companyIban: companyInfo?.iban || "",
        companyBankName: companyInfo?.bankName || "",
        branchId: currentBranchId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const invoiceRef = await addDoc(collection(db, "invoices"), newInvoice);

      // 3. Mark OS as paid & delivered in "serviceOrders"
      await updateDoc(osRef, {
        status: "entrega",
        paymentStatus: "paid",
        paymentMethod: invoiceData.paymentMethod,
        paymentAmount: totalAmount,
        paymentDate: dateStr,
        updatedAt: serverTimestamp(),
      });

      // 4. Add Transaction with Idempotency & Account Routing
      const osPaymentId = `pay_os_${resolvedOsId}_${invoiceRef.id}`;
      const targetAccountId = getAccountIdForPaymentMethod(invoiceData.paymentMethod);

      await createIdempotentTransaction(db, {
        type: "income",
        category: "Serviços (POS)",
        description: `Cobrança OS #${osSnap.data().osNumber || resolvedOsId} (${invoiceNo}) - ${invoiceData.clientName}`,
        amount: totalAmount,
        date: dateStr,
        status: "completed",
        paymentMethod: invoiceData.paymentMethod,
        clientId: invoiceData.clientId,
        invoiceId: invoiceRef.id,
        invoiceIdSource: "checkout",
        paymentId: osPaymentId,
        saleId: resolvedOsId,
        accountId: targetAccountId,
        branchId: currentBranchId,
      });

      showToast(`OS cobrada com sucesso (${invoiceNo})!`, "success");
      return true;
    } catch (error: any) {
      console.error("Erro ao cobrar OS:", error);
      showToast(error?.message || "Erro ao cobrar OS.", "error");
      return false;
    }
  };

  const handleOpenShift = async (shiftData: any) => {
    try {
      await addDoc(collection(db, "pos_shifts"), {
        ...shiftData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      showToast("Caixa aberto com sucesso!", "success");
    } catch(err) {
      console.error(err);
      showToast("Erro ao abrir caixa", "error");
    }
  };

  const handleCloseShift = async (shiftId: string, closingData: any) => {
    try {
      await updateDoc(doc(db, "pos_shifts", shiftId), {
        ...closingData,
        updatedAt: serverTimestamp()
      });
      showToast("Caixa fechado com sucesso!", "success");
    } catch(err) {
      console.error(err);
      showToast("Erro ao fechar caixa", "error");
    }
  };

  const handleMergeTransactions = (newTxs: Transaction[]) => {
    if (!newTxs || newTxs.length === 0) return;
    const currentTxs = useAppStore.getState().transactions || [];
    const map = new Map<string, Transaction>();
    currentTxs.forEach((t) => map.set(t.id, t));
    newTxs.forEach((t) => map.set(t.id, t));
    const merged = Array.from(map.values()).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    setTransactions(merged);
  };

  const handleSave = async (data: any, shouldGoBack = true) => {
    const currentTab = (viewState as any).tab || activeTab;
    let collectionName = currentTab as string;
    if (currentTab === "os") collectionName = "serviceOrders";
    if (currentTab === "finance") collectionName = "transactions";
    if (currentTab === "invoices") collectionName = "invoices";
    if (currentTab === "payroll") collectionName = "payrolls";
    if (currentTab === "users") collectionName = "users";
    if (currentTab === "employees") collectionName = "employees";
    if (currentTab === "attendance") collectionName = "attendance";
    if (currentTab === "online_purchases") collectionName = "onlinePurchases";
    if (currentTab === "procurement") collectionName = "purchaseOrders";
    if (currentTab === "suppliers") collectionName = "suppliers";
    if (currentTab === "notifications") collectionName = "notification_configs";
    if (currentTab === "hr") {
      if (data.hrType === "leave") collectionName = "leaveRequests";
      else if (data.hrType === "performance")
        collectionName = "performanceReviews";
      else if (data.hrType === "recruitment") collectionName = "candidates";
    }

    if (collectionName === "dashboard") return;

    if (currentUserData?.role === "tecnico") {
      if (
        ["stock", "stock_movements", "stock_transfers", "inventory_items"].includes(
          collectionName,
        )
      ) {
        showToast(
          "O perfil Técnico possui apenas permissões de leitura no Stock e Património.",
          "error",
        );
        return;
      }
    }

    try {
      if (collectionName === "clients" || collectionName === "suppliers" || collectionName === "employees") {
        if (data.nif) {
          const checkDuplicates = (list: any[]) => list.some(item => item.nif === data.nif);
          let isDuplicate = false;
          if (collectionName === "clients") isDuplicate = checkDuplicates(clients);
          else if (collectionName === "suppliers") isDuplicate = checkDuplicates(suppliers);
          else if (collectionName === "employees") isDuplicate = checkDuplicates(employees);
          
          if (isDuplicate) {
            showToast(`O NIF ${data.nif} já está registado. Não são permitidos duplicados.`, "error");
            return;
          }
        }
      }

      let wasPendingExpense = false;
      let expenseMessage = "";

      if (currentTab === "users") {
        let finalUid = data.uid;
        if (!finalUid && data.password && data.email) {
          // Utilizar REST API para não deslogar o admin
          const signUpUrl = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${firebaseConfig.apiKey}`;
          const authRes = await fetch(signUpUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: data.email,
              password: data.password,
              returnSecureToken: true,
            }),
          });
          const authData = await authRes.json();
          if (!authRes.ok) {
            const errorMsg = authData.error?.message;
            if (errorMsg === "EMAIL_EXISTS") {
              showToast(
                'Este email já existe na plataforma. Para dar acesso a este funcionário, deve usar a funcionalidade de "Convidar Utilizador" pelo botão com ícone de email.',
                "error",
              );
              return; // Stop saving a temp user that won't be able to login
            } else {
              throw new Error(
                errorMsg || "Erro ao criar conta no Firebase Auth",
              );
            }
          } else {
            finalUid = authData.localId;
            showToast("Login do utilizador gerado com sucesso!", "success");
          }
        } else if (!finalUid) {
          finalUid = `temp_${Date.now()}`; // utilizador sem login
        }

        const {
          id: _id,
          createdAt: _createdAt,
          uid: _uid,
          password: _password,
          ...saveData
        } = data;

        const docData = {
          ...cleanForFirestore(saveData),
          uid: finalUid,
          companyId: (saveData as any)?.companyId || currentUserData?.companyId || "amatec",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await setDoc(doc(db, "users", finalUid), docData);
        await logAction(
          "create",
          "users",
          `Criado utilizador ${data.name}`,
          null,
          data,
        );
      } else {
        // Strip immutable fields to avoid security rule violations
        const { id: _id, createdAt: _createdAt, uid: _uid, ...saveData } = data;

        // Clean docData globally using recursion to strip undefined, preventing Firestore crash
        const docData: any = {
          ...cleanForFirestore(saveData),
          companyId: currentUserData?.companyId || "amatec",
          branchId: currentBranchId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        if (collectionName === "clients") {
          const rawPhone = data.phone || data.whatsapp || data.telefone || "";
          const cleanDigits = String(rawPhone).replace(/\D/g, "");
          if (cleanDigits) {
            docData.phoneNormalized = cleanDigits;
          }
        }

        // If it's a payroll, calculate its values before saving
        if (collectionName === "payrolls") {
          const emp = employees.find((e) => e.id === data.employeeId);
          if (emp) {
            const mergedEmp = {
              ...emp,
              baseSalary: Number(data.baseSalary) || emp.baseSalary || 0,
              foodSubsidy: Number(data.foodSubsidy) || emp.foodSubsidy || 0,
              transportSubsidy: Number(data.transportSubsidy) || emp.transportSubsidy || 0,
              otherSubsidies: Number(data.otherSubsidies) || emp.otherSubsidies || emp.allowances || 0,
            };
            const calculated = calculatePayroll(
              mergedEmp,
              Number(data.revenueGenerated) || 0,
              Number(data.absences) || 0,
              data.isPunctual === true,
              data.isParticipative === true,
              Number(data.reportQuality) || 0,
              Number(data.commissionAmount) || 0,
              Number(data.otherDiscounts) || 0,
              {
                overtimeHours: Number(data.overtimeHours) || 0,
                lateMinutes: Number(data.lateMinutes) || 0,
                advanceDeduction: Number(data.advanceDeduction) || 0,
                settings: hrSettings,
              },
            );

            Object.assign(docData, {
              ...calculated,
              employeeName: emp.name,
              employeeUserId: emp.userId || "",
              employeeNif: emp.nif || "",
              baseSalary: mergedEmp.baseSalary,
              foodSubsidy: mergedEmp.foodSubsidy,
              transportSubsidy: mergedEmp.transportSubsidy,
              otherSubsidies: mergedEmp.otherSubsidies,
              commissionAmount: Number(data.commissionAmount) || 0,
              revenueGenerated: Number(data.revenueGenerated) || 0,
              absences: Number(data.absences) || 0,
              isPunctual: data.isPunctual === true,
              isParticipative: data.isParticipative === true,
              reportQuality: Number(data.reportQuality) || 0,
              otherDiscounts: Number(data.otherDiscounts) || 0,
              status: docData.status || "rascunho",
            });
          }
        }

        if (collectionName === "performanceReviews" && data.employeeId) {
          const emp = employees.find((e) => e.id === data.employeeId);
          if (emp) {
            docData.employeeName = emp.name;
            docData.employeeUserId = emp.userId || "";
            if (!docData.objectiveMetrics) {
              const kpi = calculateObjectiveEmployeeKPIs({
                employee: emp,
                orders,
                serviceSchedules,
                attendance,
                performanceReviews,
                trainings: hrTrainings,
                disciplinaryRecords: hrDisciplinaryRecords,
                commissionEntries,
                period: typeof data.period === "string" && /^\d{4}-\d{2}/.test(data.period) ? data.period.slice(0, 7) : "all",
              });
              docData.objectiveMetrics = {
                osCompleted: kpi.osCompleted,
                firstTimeFixRatePct: kpi.firstTimeFixRatePct,
                avgClientRating: kpi.avgClientRating ?? undefined,
                punctualityRatePct: kpi.punctualityRatePct ?? undefined,
                attendanceRatePct: kpi.attendanceRatePct ?? undefined,
                completedTrainingsCount: kpi.completedTrainingsCount,
              };
            }
          }
        }

        // If it's a parts sale transaction, reduce stock
        if (
          collectionName === "transactions" &&
          data.category === "Venda de Peças" &&
          data.stockItemId
        ) {
          const stockItem = stock.find((s) => s.id === data.stockItemId);
          if (stockItem && stockItem.quantity > 0) {
            try {
              await setDoc(
                doc(db, "stock", stockItem.id),
                {
                  quantity: stockItem.quantity - 1,
                  updatedAt: serverTimestamp(),
                },
                { merge: true },
              );
            } catch (e) {
              handleAsyncError(
                e,
                OperationType.UPDATE,
                `stock/${stockItem.id}`,
              );
            }
          }
        }

        if (collectionName === "invoices") {
          const year = new Date().getFullYear();
          const invoiceTypeStr =
            data.type || data.invoiceType || "Fatura final";
          const { invoiceNo: invNumber } = getInvoiceNextSequence(
            invoices,
            invoiceTypeStr,
            year,
            currentUserData?.companyName || companyInfo?.name,
          );
          const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : null;
          const response = await fetch("/api/invoices/sign", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
            },
            body: JSON.stringify({
              totalAmount: data.totalAmount,
              invoiceNumber: invNumber,
            }),
          });
          if (response.ok) {
            const result = await response.json();
            docData.invoiceNumber = invNumber;
            docData.hash = result.hash;
            docData.atcud = result.atcud;
          } else {
            docData.invoiceNumber = invNumber; // fallback if server unreachable in dev
          }
          // Toda a fatura nasce com estado: Fatura Recibo = paga; restantes = pendente
          if (!docData.status) {
            docData.status = /recibo/i.test(String(invoiceTypeStr)) ? "pago" : "pendente";
          }
        }

        if (collectionName === "equipment") {
          const client = clients.find((c) => c.id === data.clientId);
          if (client) {
            docData.clientName = data.clientName || client.name;
            docData.clientPhone = data.clientPhone || client.phone || client.whatsapp || "";
            docData.clientNif = data.clientNif || client.nif || "";
          }
        }

        if (collectionName === "invoices") {
          const client = clients.find((c) => c.id === data.clientId);
          if (client) {
            docData.clientName = data.clientName || client.name;
            docData.clientNif = data.clientNif || client.nif || "";
            docData.clientAddress = data.clientAddress || client.address || "";
            docData.clientPhone = data.clientPhone || client.phone || client.whatsapp || "";
          }
        }

        if (collectionName === "serviceOrders") {
          const compName =
            currentUserData?.companyName || companyInfo?.name || "";
          const compPrefix = compName ? `${getCompanyPrefix(compName)}` : "";
          const year = new Date().getFullYear();
          const seqPrefix = compPrefix
            ? `OS-${compPrefix}${year}/`
            : `OS-${year}/`;

          const matchingOrders = orders.filter((o) =>
            (o.osNumber || "").startsWith(seqPrefix),
          );
          const sequences = matchingOrders.map((o) => {
            const parts = (o.osNumber || "").split("/");
            return parts.length > 1 ? parseInt(parts[1], 10) || 0 : 0;
          });
          const nextOsSequence =
            sequences.length > 0 ? Math.max(...sequences) + 1 : 1;

          docData.osNumber = `${seqPrefix}${nextOsSequence.toString().padStart(4, "0")}`;

          // Denormalize clientPhone
          const client = clients.find((c) => c.id === data.clientId);
          if (client) {
            docData.clientPhone = data.clientPhone || client.phone || client.whatsapp || "";
          } else if (data.clientPhone) {
            docData.clientPhone = data.clientPhone;
          }
        }

        if (collectionName === "transactions") {
          if (docData.type === "expense") {
            const threshold = Number(companyInfo?.expenseApprovalThreshold || 0);
            const expenseAmount = Number(docData.amount || 0);
            if (threshold > 0 && expenseAmount > threshold) {
              docData.status = "pending";
              wasPendingExpense = true;
              expenseMessage = `Despesa superior a ${threshold}Kz requer aprovação administrativa.`;
            } else {
              docData.status = "approved"; // Automatically approved if below threshold
            }
          } else {
            docData.status = "completed";
          }
          if (!docData.paymentMethod) {
            docData.paymentMethod = "Dinheiro em espécie";
          }
          if (!docData.accountId) {
            docData.accountId = getAccountIdForPaymentMethod(docData.paymentMethod);
          }
        }

        const docRef = await addDoc(collection(db, collectionName), docData);

        if (collectionName === "employees") {
          await syncStaffDirectoryEntry(docRef.id, docData);
        }

        if (collectionName === "performanceReviews" && data.employeeId && Number(data.rating) > 0) {
          setDoc(
            doc(db, "employees", data.employeeId),
            { performanceRating: Number(data.rating), updatedAt: serverTimestamp() },
            { merge: true },
          ).catch(() => {});
        }

        if (collectionName === "transactions") {
          // Camada 3: Inclusão imediata otimista da transação recém-criada (mesmo com data retroativa)
          const newTx: Transaction = {
            id: docRef.id,
            ...docData,
            date:
              docData.date instanceof Timestamp
                ? docData.date.toDate().toISOString().split("T")[0]
                : (docData.date || new Date().toISOString().split("T")[0]),
          } as Transaction;

          const currentTxs = useAppStore.getState().transactions || [];
          const exists = currentTxs.some((t) => t.id === newTx.id);
          if (!exists) {
            const updated = [newTx, ...currentTxs].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
            setTransactions(updated);
          }

          const targetAccountId = docData.accountId || getAccountIdForPaymentMethod(docData.paymentMethod);
          if (targetAccountId && docData.status !== "pending") {
            const isExpense = docData.type === "expense" || docData.type === "despesa";
            const delta = isExpense ? -Math.abs(Number(docData.amount) || 0) : Math.abs(Number(docData.amount) || 0);
            try {
              await updateFinancialAccountBalance(db, targetAccountId, delta);
            } catch (err) {
              console.warn("Could not update financial account balance:", err);
            }
          }
        }

        // If it's an online purchase, create an expense transaction immediately (since online purchases are usually paid upfront)
        if (collectionName === "onlinePurchases") {
          const pm = "Transferência bancária";
          const targetAccountId = getAccountIdForPaymentMethod(pm);
          const transactionData: any = {
            type: "expense",
            amount: -Math.abs(data.amount),
            description: `Compra Diversa - ${data.description} (${data.storeName})`,
            date: data.date || new Date().toISOString().split("T")[0],
            category: "Compras Diversas",
            paymentMethod: pm,
            accountId: targetAccountId,
            marketType: data.marketType || "online",
            branchId: currentBranchId,
            sourceType: "auto_online_purchase",
            sourceId: docRef.id,
            status: "completed",
          };
          const result = await createIdempotentTransaction(db, transactionData);
          if (result.created) {
            await updateFinancialAccountBalance(db, targetAccountId, -Math.abs(data.amount));
          }
        }

        if (collectionName === "clients" && data.scheduleService) {
          try {
            const compName = currentUserData?.companyName || companyInfo?.name || "";
            const compPrefix = compName ? `${getCompanyPrefix(compName)}` : "";
            const year = new Date().getFullYear();
            const seqPrefix = compPrefix ? `OS-${compPrefix}${year}/` : `OS-${year}/`;

            const matchingOrders = orders.filter((o) => (o.osNumber || "").startsWith(seqPrefix));
            const matchingSchedules = allServiceSchedules.filter((s) => (s.osNumber || "").startsWith(seqPrefix));
            
            const sequences1 = matchingOrders.map((o) => {
              const parts = (o.osNumber || "").split("/");
              return parts.length > 1 ? parseInt(parts[1], 10) || 0 : 0;
            });
            const sequences2 = matchingSchedules.map((s) => {
              const parts = (s.osNumber || "").split("/");
              return parts.length > 1 ? parseInt(parts[1], 10) || 0 : 0;
            });
            
            const allSequences = [...sequences1, ...sequences2];
            const nextOsSequence = allSequences.length > 0 ? Math.max(...allSequences) + 1 : 1;
            const osNumber = `${seqPrefix}${nextOsSequence.toString().padStart(4, "0")}`;
            const secureToken = Math.random().toString(36).substring(2, 10);
            
            const scheduleData: any = {
              osNumber,
              secureToken,
              accessCode: Math.floor(1000 + Math.random() * 9000).toString(),
              clientId: docRef.id,
              clientName: data.name,
              clientPhone: data.phone || data.whatsapp || "",
              scheduledDate: data.scheduledDate
                ? new Date(data.scheduledDate).toISOString()
                : new Date().toISOString(),
              device: data.scheduledDevice || "Não especificado",
              defect: data.scheduledDefect || "Não especificado",
              observations: data.scheduledObservations || "",
              team: data.scheduledTeam || [],
              status: "pending",
              branchId: currentBranchId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            const scheduleDocRef = await addDoc(collection(db, "serviceSchedules"), scheduleData);
            
            // Sincronização automática com o Google Calendar
            try {
              const token = await getAccessToken();
              if (!token) {
                throw new Error("Não foi encontrado o token de acesso Google. Por favor, autentique-se.");
              }
              const scheduleObj = {
                ...scheduleData,
                id: scheduleDocRef.id
              };
              await createCalendarEvent(scheduleObj);
              showToast("Agendamento sincronizado com o Google Calendar automaticamente!", "success");
            } catch (error: any) {
              console.error("[Google Calendar Sync] Error during automatic synchronization:", error);
              const is401Error = error.message?.includes("Status 401") || 
                                 error.message?.includes("invalid authentication credentials") || 
                                 error.message?.includes("expired") || 
                                 error.message?.includes("401");
              if (is401Error) {
                localStorage.removeItem("google_access_token");
                showToast("Sessão do Google Calendar expirou. Por favor, reautentique-se no menu Agendamentos.", "warning");
              } else {
                showToast(`Falha na sincronização automática do Google Calendar: ${error.message || error}`, "warning");
              }
            }
            
            // Send whatsapp message:
            const statusUrl = `\nAceda ao portal abaixo para confirmar os seus dados e acompanhar o processo:\n${window.location.origin}/portal-cliente/${osNumber}`;
            const message = `Olá ${data.name},\nO seu agendamento foi criado com sucesso.\nData: ${data.scheduledDate || new Date().toLocaleDateString()}\nEquipamento: ${data.scheduledDevice || "Não especificado"}${statusUrl}`;
            sendWhatsAppNotification(data.phone || data.whatsapp || "", message, "whatsapp");
          } catch (e) {
            console.error("Error creating scheduled service:", e);
          }
        }

        // If it's an OS, trigger notification
        if (collectionName === "serviceOrders") {
          const client = clients.find((c) => c.id === data.clientId);
          if (client && (client.phone || client.whatsapp)) {
            const config = notificationConfigs.find(
              (c) =>
                c.type === "whatsapp" &&
                c.trigger === "os_created" &&
                c.enabled,
            );
            const osNumber = docData.osNumber || docRef.id;
            const portalUrl = `${window.location.origin}/portal-cliente/${osNumber}`;
            const statusUrl = `\n\nAceda ao portal abaixo para confirmar os seus dados e acompanhar o processo:\n${portalUrl}`;

            if (config && config.template) {
              let message = formatNotificationMessage(config.template, {
                clientName: client.name,
                osId: osNumber,
                osStatus: docData.status || "Em Aberto",
                equipamento: docData.equipmentType || docData.device || "",
                portalUrl,
              });
              if (!message.includes(portalUrl) && !message.includes("/portal-cliente/")) {
                message += statusUrl;
              }
              sendWhatsAppNotification(
                client.phone || client.whatsapp,
                message,
                "whatsapp",
              );
            } else {
              const defaultMsg = `Olá ${client.name}, a sua Ordem de Serviço ${osNumber} foi criada com sucesso.${statusUrl}`;
              sendWhatsAppNotification(
                client.phone || client.whatsapp,
                defaultMsg,
                "whatsapp",
              );
            }
          }
        }

        if (collectionName === "invoices") {
          const client = clients.find((c) => c.id === data.clientId);
          if (client && (client.phone || client.whatsapp)) {
            const config = notificationConfigs.find(
              (c) =>
                c.type === "whatsapp" &&
                c.trigger === "invoice_created" &&
                c.enabled,
            );
            if (config && config.template) {
              const message = formatNotificationMessage(config.template, {
                clientName: client.name,
                faturaId: docData.invoiceNumber || docRef.id,
                amount: docData.netTotal || docData.total || 0,
                portalUrl: `${window.location.origin}/portal-cliente`,
              });
              sendWhatsAppNotification(client.phone || client.whatsapp, message, "whatsapp");
            }
          }
        }

        await logAction(
          "create",
          currentTab as any,
          `Criado registo em ${currentTab}: ${data.name || data.id || docRef.id}`,
          null,
          { ...docData, id: docRef.id },
          currentUserData?.name,
        );
      }
      
      if (wasPendingExpense) {
        showToast(expenseMessage, "warning");
        const managers = users.filter((u) => u.role === "admin" || u.role === "gerente");
        const managerToNotify = managers.find((m) => m.phone);
        if (managerToNotify && managerToNotify.phone) {
          const amountValue = Number(data.amount || 0);
          const expenseMsg = `Kz ${amountValue.toLocaleString()} - ${data.description}`;
          const msg = `⚠️ *Aprovação Necessária*\nO utilizador ${currentUserData?.name || 'Sistema'} registou uma nova despesa que excede o limite automático:\n\n${expenseMsg}\n\nPor favor, acesse o sistema para aprovar ou rejeitar.`;
          sendWhatsAppNotification(managerToNotify.phone.toString(), msg, "whatsapp");
        }
      } else {
        showToast("Salvo com sucesso");
      }
      
      if (shouldGoBack) handleBack();
    } catch (error) {
      if (error instanceof Error && error.message === "EMAIL_EXISTS") {
        throw error;
      }
      showToast("Erro ao guardar", "error");
      handleAsyncError(error, OperationType.CREATE, collectionName);
      throw error;
    }
  };

  const handleUpdate = async (id: string, data: any, shouldGoBack = true, customCollection?: string) => {
    const currentTab = (viewState as any).tab || activeTab;
    let collectionName = customCollection || (currentTab as string);
    if (!customCollection) {
      if (currentTab === "os") collectionName = "serviceOrders";
      if (currentTab === "finance") collectionName = "transactions";
      if (currentTab === "invoices") collectionName = "invoices";
      if (currentTab === "payroll") collectionName = "payrolls";
      if (currentTab === "users") collectionName = "users";
      if (currentTab === "employees") collectionName = "employees";
      if (currentTab === "attendance") collectionName = "attendance";
      if (currentTab === "online_purchases") collectionName = "onlinePurchases";
      if (currentTab === "procurement") collectionName = "purchaseOrders";
      if (currentTab === "suppliers") collectionName = "suppliers";
      if (currentTab === "notifications") collectionName = "notification_configs";
      if (currentTab === "hr") {
        const hrType = data.hrType || (viewState as any).initialData?.hrType;
        if (hrType === "leave") collectionName = "leaveRequests";
        else if (hrType === "performance") collectionName = "performanceReviews";
        else if (hrType === "recruitment") collectionName = "candidates";
      }
    }

    if (currentUserData?.role === "tecnico") {
      if (
        ["stock", "stock_movements", "stock_transfers", "inventory_items"].includes(
          collectionName,
        )
      ) {
        showToast(
          "O perfil Técnico possui apenas permissões de leitura no Stock e Património.",
          "error",
        );
        return;
      }
    }

    try {
      if (collectionName === "clients" || collectionName === "suppliers" || collectionName === "employees") {
        if (data.nif) {
          const checkDuplicates = (list: any[]) => list.some(item => item.nif === data.nif && item.id !== id);
          let isDuplicate = false;
          if (collectionName === "clients") isDuplicate = checkDuplicates(clients);
          else if (collectionName === "suppliers") isDuplicate = checkDuplicates(suppliers);
          else if (collectionName === "employees") isDuplicate = checkDuplicates(employees);
          
          if (isDuplicate) {
            showToast(`O NIF ${data.nif} já está registado noutro registo. Não são permitidos duplicados.`, "error");
            return;
          }
        }
      }

      // Get old value for audit logging
      let oldData = null;
      if (collectionName === "serviceOrders") oldData = orders.find((o) => o.id === id);
      else if (collectionName === "clients")
        oldData = clients.find((c) => c.id === id);
      else if (collectionName === "equipment")
        oldData = equipment.find((e) => e.id === id);
      else if (collectionName === "stock") oldData = stock.find((s) => s.id === id);
      else if (collectionName === "transactions")
        oldData = transactions.find((t) => t.id === id);
      else if (collectionName === "invoices")
        oldData = invoices.find((i) => i.id === id);
      else if (collectionName === "onlinePurchases")
        oldData = onlinePurchases.find((p) => p.id === id);
      else if (collectionName === "users")
        oldData = users.find((u) => u.uid === id);
      else if (collectionName === "employees")
        oldData = employees.find((e) => e.id === id);
      else if (collectionName === "purchaseOrders")
        oldData = purchaseOrders.find((o) => o.id === id);
      else if (collectionName === "suppliers")
        oldData = suppliers.find((s) => s.id === id);

      // If it's a purchase order and status is changing to 'received', update stock
      if (collectionName === "purchaseOrders" && data.status === "received") {
        const order = purchaseOrders.find((o) => o.id === id);
        if (order && order.status !== "received") {
          // 1. Update stock quantities
          for (const item of order.items) {
            if (item.stockItemId) {
              const stockItem = stock.find((s) => s.id === item.stockItemId);
              if (stockItem) {
                await setDoc(
                  doc(db, "stock", stockItem.id),
                  {
                    quantity: stockItem.quantity + item.quantity,
                    purchasePrice: item.unitPrice, // Update purchase price to latest
                    updatedAt: serverTimestamp(),
                  },
                  { merge: true },
                );
              }
            }
          }

          // 2. Create expense transaction
          const pm = "Transferência bancária";
          const targetAccountId = getAccountIdForPaymentMethod(pm);
          const transactionData: any = {
            type: "expense",
            amount: -Math.abs(order.totalAmount),
            description: `Compra de Material - Ordem ${id} (${order.supplierName})`,
            date: new Date().toISOString().split("T")[0],
            category: "Peças para Stock",
            paymentMethod: pm,
            accountId: targetAccountId,
            marketType: order.marketType || "formal",
            branchId: currentBranchId,
            sourceType: "auto_purchase_order",
            sourceId: id,
            status: "completed",
          };
          const result = await createIdempotentTransaction(db, transactionData);
          if (result.created) {
            await updateFinancialAccountBalance(db, targetAccountId, -Math.abs(order.totalAmount));
          }

          data.receivedAt = new Date().toISOString();
        }
      }

      // If it's a payroll, recalculate its values before saving
      if (collectionName === "payrolls") {
        const payroll = payrolls.find((p) => p.id === id);
        const emp = employees.find(
          (e) => e.id === (data.employeeId || payroll?.employeeId),
        );
        if (emp && payroll) {
          const mergedEmp = {
            ...emp,
            baseSalary: Number(data.baseSalary ?? payroll.baseSalary) || emp.baseSalary || 0,
            foodSubsidy: Number(data.foodSubsidy ?? payroll.foodSubsidy) || emp.foodSubsidy || 0,
            transportSubsidy: Number(data.transportSubsidy ?? payroll.transportSubsidy) || emp.transportSubsidy || 0,
            otherSubsidies: Number(data.otherSubsidies ?? payroll.otherSubsidies) || emp.otherSubsidies || emp.allowances || 0,
          };
          const calculated = calculatePayroll(
            mergedEmp,
            Number(data.revenueGenerated ?? payroll.revenueGenerated) || 0,
            Number(data.absences ?? payroll.absences) || 0,
            (data.isPunctual ?? payroll.isPunctual) === true,
            (data.isParticipative ?? payroll.isParticipative) === true,
            Number(data.reportQuality ?? payroll.reportQuality) || 0,
            Number(data.commissionAmount ?? payroll.commissionAmount) || 0,
            Number(data.otherDiscounts ?? payroll.otherDiscounts) || 0,
          );

          Object.assign(data, {
            ...calculated,
            employeeName: emp.name,
            baseSalary: mergedEmp.baseSalary,
            foodSubsidy: mergedEmp.foodSubsidy,
            transportSubsidy: mergedEmp.transportSubsidy,
            otherSubsidies: mergedEmp.otherSubsidies,
            commissionAmount:
              Number(data.commissionAmount ?? payroll.commissionAmount) || 0,
            revenueGenerated:
              Number(data.revenueGenerated ?? payroll.revenueGenerated) || 0,
            absences: Number(data.absences ?? payroll.absences) || 0,
            isPunctual: (data.isPunctual ?? payroll.isPunctual) === true,
            isParticipative:
              (data.isParticipative ?? payroll.isParticipative) === true,
            reportQuality:
              Number(data.reportQuality ?? payroll.reportQuality) || 0,
            otherDiscounts:
              Number(data.otherDiscounts ?? payroll.otherDiscounts) || 0,
          });

          // Also update transaction if it exists
          if (payroll.transactionId) {
            try {
              await setDoc(
                doc(db, "transactions", payroll.transactionId),
                {
                  amount: data.netSalary,
                  description: `Pagamento Salário - ${data.employeeName} (${data.month || payroll.month})`,
                  updatedAt: serverTimestamp(),
                },
                { merge: true },
              );
            } catch (e) {
              handleAsyncError(
                e,
                OperationType.UPDATE,
                `transactions/${payroll.transactionId}`,
              );
            }
          }
        }
      }

      // If it's an invoice and status is changing
      if (collectionName === "invoices" && data.status) {
        const oldInvoice = invoices.find((inv) => inv.id === id);
        if (oldInvoice && oldInvoice.status !== data.status) {
          const invoiceShortId = id.slice(-6).toUpperCase();
          const existingTransaction = transactions.find(
            (t) => t.invoiceId === id || (t.category === "Fatura" && t.description.includes(`Fatura ${invoiceShortId}`))
          );

          if (data.status === "pago") {
            const pm = data.paymentMethod || oldInvoice.paymentMethod || "Transferência bancária";
            const targetAccountId = getAccountIdForPaymentMethod(pm);
            const transactionData: any = {
              type: "income",
              amount: data.netTotal || data.totalAmount || oldInvoice.netTotal || oldInvoice.totalAmount || 0,
              description: `Pagamento Fatura ${invoiceShortId} - ${data.clientName || oldInvoice.clientName}`,
              date: new Date().toISOString().split("T")[0],
              category: "Fatura",
              paymentMethod: pm,
              accountId: targetAccountId,
              branchId: currentBranchId,
              invoiceId: id,
              invoiceIdSource: "checkout",
              paymentId: `pay_inv_${id}`,
              sourceType: "invoice_payment",
              sourceId: id,
            };
            const result = await createIdempotentTransaction(db, transactionData);
            
            if (result.created) {
              logAction(
                "PAYMENT_RECEIVED",
                "finance",
                `Pagamento recebido para a Fatura ${invoiceShortId} (${result.transactionId.includes("_r") ? "Repagamento" : "Original"})`,
                null,
                transactionData,
                currentUserData?.name || user?.displayName || user?.email
              ).catch(() => {});
            }
          } else if (data.status === "cancelado" || data.status === "anulado" || data.status === "pendente") {
            if (existingTransaction) {
              // AUD-005: Eliminação física (deleteDoc) estritamente proibida em transações financeiras.
              // Execução atómica de estorno contabilístico formal via writeBatch, com auditoria isolada e toast de erro.
              let reversalSuccessful = false;
              const reversalDocRef = doc(collection(db, "transactions"));
              const originalTxDocRef = doc(db, "transactions", existingTransaction.id);
              const reversalAmount = Number(existingTransaction.amount || 0);
              const pm = existingTransaction.paymentMethod || "Transferência bancária";
              const targetAccountId = existingTransaction.accountId || getAccountIdForPaymentMethod(pm);
              const nowIso = new Date().toISOString();
              const userName = currentUserData?.name || user?.displayName || user?.email || "Sistema";

              const reversalData = {
                id: reversalDocRef.id,
                type: "expense",
                amount: reversalAmount,
                description: `[ESTORNO] Anulação da Fatura ${invoiceShortId} - ${data.clientName || oldInvoice.clientName}`,
                date: nowIso.split("T")[0],
                category: "Estorno",
                paymentMethod: pm,
                accountId: targetAccountId,
                branchId: currentBranchId || existingTransaction.branchId || "default",
                invoiceId: id,
                invoiceNumber: invoiceShortId,
                isReversal: true,
                originalTransactionId: existingTransaction.id,
                createdBy: userName,
                createdByUid: user?.uid || "",
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              };

              try {
                const batch = writeBatch(db);
                
                // 1. Movimento compensatório de estorno (saída)
                batch.set(reversalDocRef, reversalData);

                // 2. Transação original marcada como estornada
                batch.update(originalTxDocRef, {
                  status: "estornado",
                  reversedAt: serverTimestamp(),
                  reversalTransactionId: reversalDocRef.id,
                  reversalReason: `Fatura ${invoiceShortId} alterada para status ${data.status}`,
                  updatedAt: serverTimestamp(),
                });

                await batch.commit();
                reversalSuccessful = true;
              } catch (e) {
                console.error("Erro crítico ao processar estorno da transação de fatura anulada:", e);
                showToast?.("Aviso Crítico: Ocorreu uma falha ao gerar o estorno financeiro da fatura anulada. Verifique a tesouraria.", "error");
                
                // Log de falha isolado (não interfere com o fluxo de erro)
                logAction(
                  "REVERSAL_FAILED",
                  "finance",
                  `Falha ao processar estorno da fatura ${invoiceShortId}: ${e instanceof Error ? e.message : String(e)}`,
                  existingTransaction,
                  null,
                  userName
                ).catch(() => {});
              }

              // 3. Registo de auditoria em caso de sucesso (isolado de falsos alarmes)
              if (reversalSuccessful) {
                logAction(
                  "REVERSAL_TRANSACTION",
                  "finance",
                  `Estorno financeiro da fatura ${invoiceShortId} no valor de ${reversalAmount.toLocaleString("pt-AO", { style: "currency", currency: "AOA" })}`,
                  existingTransaction,
                  reversalData,
                  userName
                ).catch((logErr) => {
                  console.warn("Aviso não-bloqueante: Falha ao registar log de auditoria do estorno:", logErr);
                });
              }
            }
          }
        }
      }

      // If it's an OS and status is changing, trigger notification
      if (
        collectionName === "serviceOrders" &&
        data.status &&
        oldData &&
        oldData.status !== data.status
      ) {
        const client = clients.find((c) => c.id === oldData.clientId);
        if (client && (client.phone || client.whatsapp)) {
          const config = notificationConfigs.find(
            (c) =>
              c.type === "whatsapp" &&
              c.trigger === "os_status_change" &&
              c.enabled,
          );
          const osNumber = oldData.osNumber || oldData.id;
          const portalUrl = `${window.location.origin}/portal-cliente/${osNumber}`;
          if (config && config.template) {
            let message = formatNotificationMessage(config.template, {
              clientName: client.name,
              osId: osNumber,
              osStatus: data.status,
              equipamento: oldData.equipmentType || oldData.device || "",
              portalUrl,
            });
            if (!message.includes(portalUrl) && !message.includes("/portal-cliente/")) {
              message += `\n\nAcompanhe no portal: ${portalUrl}`;
            }
            sendWhatsAppNotification(client.phone || client.whatsapp, message, "whatsapp");
          } else {
            const defaultMsg = `Olá ${client.name}, o estado da sua reparação ${osNumber} foi alterado para ${data.status}.\n\nAcompanhe no portal: ${portalUrl}`;
            sendWhatsAppNotification(client.phone || client.whatsapp, defaultMsg, "whatsapp");
          }
        }
      }

      if (
        collectionName === "invoices" &&
        data.status === "paid" &&
        oldData &&
        oldData.status !== "paid"
      ) {
        const client = clients.find((c) => c.id === oldData.clientId);
        if (client && (client.phone || client.whatsapp)) {
          const config = notificationConfigs.find(
            (c) =>
              c.type === "whatsapp" &&
              c.trigger === "payment_received" &&
              c.enabled,
          );
          if (config && config.template) {
            const message = formatNotificationMessage(config.template, {
              clientName: client.name,
              faturaId: oldData.invoiceNumber || oldData.id,
              amount: oldData.netTotal || oldData.total || 0,
            });
            sendWhatsAppNotification(client.phone || client.whatsapp, message, "whatsapp");
          }
        }
      }

      if (collectionName === "clients" && data.scheduleService) {
        try {
            const compName = currentUserData?.companyName || companyInfo?.name || "";
            const compPrefix = compName ? `${getCompanyPrefix(compName)}` : "";
            const year = new Date().getFullYear();
            const seqPrefix = compPrefix ? `OS-${compPrefix}${year}/` : `OS-${year}/`;

            const matchingOrders = orders.filter((o) => (o.osNumber || "").startsWith(seqPrefix));
            const matchingSchedules = allServiceSchedules.filter((s) => (s.osNumber || "").startsWith(seqPrefix));
            
            const sequences1 = matchingOrders.map((o) => {
              const parts = (o.osNumber || "").split("/");
              return parts.length > 1 ? parseInt(parts[1], 10) || 0 : 0;
            });
            const sequences2 = matchingSchedules.map((s) => {
              const parts = (s.osNumber || "").split("/");
              return parts.length > 1 ? parseInt(parts[1], 10) || 0 : 0;
            });
            
            const allSequences = [...sequences1, ...sequences2];
            const nextOsSequence = allSequences.length > 0 ? Math.max(...allSequences) + 1 : 1;
            const osNumber = `${seqPrefix}${nextOsSequence.toString().padStart(4, "0")}`;
            const secureToken = Math.random().toString(36).substring(2, 10);
            
          const scheduleData: any = {
            osNumber,
            secureToken,
            accessCode: Math.floor(1000 + Math.random() * 9000).toString(),
            clientId: id,
            clientName: data.name,
            clientPhone: data.phone || data.whatsapp || "",
            scheduledDate: data.scheduledDate
              ? new Date(data.scheduledDate).toISOString()
              : new Date().toISOString(),
            device: data.scheduledDevice || "Não especificado",
            defect: data.scheduledDefect || "Não especificado",
            observations: data.scheduledObservations || "",
            team: data.scheduledTeam || [],
            status: "pending",
            branchId: currentBranchId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          const scheduleDocRef = await addDoc(collection(db, "serviceSchedules"), scheduleData);
          
          // Sincronização automática com o Google Calendar
          try {
            const token = await getAccessToken();
            if (!token) {
              throw new Error("Não foi encontrado o token de acesso Google. Por favor, autentique-se.");
            }
            const scheduleObj = {
              ...scheduleData,
              id: scheduleDocRef.id
            };
            await createCalendarEvent(scheduleObj);
            showToast("Agendamento sincronizado com o Google Calendar automaticamente!", "success");
          } catch (error: any) {
            console.error("[Google Calendar Sync] Error during automatic synchronization:", error);
            const is401Error = error.message?.includes("Status 401") || 
                               error.message?.includes("invalid authentication credentials") || 
                               error.message?.includes("expired") || 
                               error.message?.includes("401");
            if (is401Error) {
              localStorage.removeItem("google_access_token");
              showToast("Sessão do Google Calendar expirou. Por favor, reautentique-se no menu Agendamentos.", "warning");
            } else {
              showToast(`Falha na sincronização automática do Google Calendar: ${error.message || error}`, "warning");
            }
          }
          
          // Send whatsapp message:
          const statusUrl = `\nAceda ao portal abaixo para confirmar os seus dados e acompanhar o processo:\n${window.location.origin}/portal-cliente/${osNumber}`;
          const message = `Olá ${data.name},\nO seu agendamento foi criado com sucesso.\nData: ${data.scheduledDate || new Date().toLocaleDateString()}\nEquipamento: ${data.scheduledDevice || "Não especificado"}${statusUrl}`;
          sendWhatsAppNotification(data.phone || data.whatsapp || "", message, "whatsapp");
        } catch (e) {
          console.error("Error scheduling service on update:", e);
        }
      }

      // Strip immutable fields to avoid security rule violations
      const {
        id: _id,
        createdAt: _createdAt,
        uid: _uid,
        scheduleService,
        scheduledDate,
        scheduledDevice,
        scheduledDefect,
        scheduledObservations,
        ...updateDataRaw
      } = data;

      // Clean updateData globally to strip undefined, preventing Firestore crash
      const cleanUpdateData = cleanForFirestore(updateDataRaw);

      if (collectionName === "clients") {
        const rawPhone = data.phone || data.whatsapp || data.telefone || "";
        const cleanDigits = String(rawPhone).replace(/\D/g, "");
        if (cleanDigits) {
          cleanUpdateData.phoneNormalized = cleanDigits;
        }
      }

      if (collectionName === "transactions" && oldData) {
        // Bloquear envio de campos não autorizados na edição (protege a whitelist das regras do Firestore)
        const allowedTxUpdates: Record<string, any> = { updatedAt: serverTimestamp() };
        const allowedKeys = [
          'status', 'reconciledAt', 'reconciledBy', 'notes', 
          'reversalTransactionId', 'reversalReason', 'reversedAt', 'reversedBy', 'reversed', 
          'invoiceId', 'refInvoiceId', 'convertedFromProformaId', 'convertedAt', 'convertedBy',
          'attachment', 'attachmentName'
        ];
        
        allowedKeys.forEach(k => {
           if (cleanUpdateData[k] !== undefined) {
             allowedTxUpdates[k] = cleanUpdateData[k];
           }
        });
        
        // Tratamento especial para apagar FKs de faturas caso enviadas vazias
        if (cleanUpdateData.invoiceId === "" || cleanUpdateData.invoiceId === null) allowedTxUpdates.invoiceId = deleteField();
        if (cleanUpdateData.invoiceIdSource === "" || cleanUpdateData.invoiceIdSource === null) allowedTxUpdates.invoiceIdSource = deleteField();
        
        await updateDoc(doc(db, collectionName, id), allowedTxUpdates);
      } else if (collectionName === "invoices") {
        // Bloquear envio de campos não autorizados na edição de faturas (protege a whitelist das regras do Firestore e a imutabilidade fiscal - Decreto 312/18)
        const allowedInvoiceUpdates: Record<string, any> = {
          updatedAt: serverTimestamp(),
        };

        const allowedKeys = [
          'status', 'paymentStatus', 'paidAmount', 'settledAt',
          'paymentMethod', 'notes', 'paidDate', 'syncStatus',
          'hash', 'hashControl', 'signature', 'systemEntryDate',
          'convertedInvoiceId', 'convertedInvoiceNumber', 'cancellationNoteId',
          'cancellationNumber', 'locked', 'isLockedForAudit', 'convertedAt',
          'convertedBy', 'agtSubmissionStatus', 'agtSubmittedAt', 'agtSubmissionError',
          'cancellationReason', 'cancelledAt', 'cancelledBy', 'cancelledByUid'
        ];

        allowedKeys.forEach((k) => {
          if (cleanUpdateData[k] !== undefined) {
            allowedInvoiceUpdates[k] = cleanUpdateData[k];
          }
        });

        // Autocomplete inteligente para status e liquidação
        if (data.status === "pago") {
          if (allowedInvoiceUpdates.paidAmount === undefined) {
            allowedInvoiceUpdates.paidAmount = data.netTotal || data.totalAmount || oldData?.netTotal || oldData?.totalAmount || 0;
          }
          if (allowedInvoiceUpdates.settledAt === undefined) {
            allowedInvoiceUpdates.settledAt = serverTimestamp();
          }
          if (allowedInvoiceUpdates.paymentStatus === undefined) {
            allowedInvoiceUpdates.paymentStatus = "pago";
          }
        } else if (data.status === "pendente") {
          if (allowedInvoiceUpdates.paidAmount === undefined) {
            allowedInvoiceUpdates.paidAmount = 0;
          }
          if (allowedInvoiceUpdates.settledAt === undefined) {
            allowedInvoiceUpdates.settledAt = null;
          }
          if (allowedInvoiceUpdates.paymentStatus === undefined) {
            allowedInvoiceUpdates.paymentStatus = "pendente";
          }
        } else if (data.status === "cancelado" || data.status === "anulado") {
          if (allowedInvoiceUpdates.cancelledAt === undefined) {
            allowedInvoiceUpdates.cancelledAt = new Date().toISOString();
          }
          if (allowedInvoiceUpdates.cancelledBy === undefined) {
            allowedInvoiceUpdates.cancelledBy = currentUserData?.name || user?.displayName || "Utilizador";
          }
          if (allowedInvoiceUpdates.cancelledByUid === undefined) {
            allowedInvoiceUpdates.cancelledByUid = currentUserData?.uid || user?.uid || "";
          }
        }

        await updateDoc(doc(db, collectionName, id), allowedInvoiceUpdates);
      } else {
        await setDoc(
          doc(db, collectionName, id),
          {
            ...cleanUpdateData,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
        if (collectionName === "employees") {
          await syncStaffDirectoryEntry(id, { ...(oldData || {}), ...cleanUpdateData });
        }
      }

      let auditDetails = `Atualizado registo em ${currentTab}`;
      if (
        currentTab === "stock" &&
        data.sellingPrice !== undefined &&
        oldData?.sellingPrice !== data.sellingPrice
      ) {
        auditDetails = `Alteração de preço: ${oldData.sellingPrice} -> ${data.sellingPrice} (${oldData.name})`;
      } else if (
        currentTab === "os" &&
        data.status !== undefined &&
        oldData?.status !== data.status
      ) {
        auditDetails = `Alteração de estado OS: ${oldData.status} -> ${data.status} (OS ${id})`;
      } else if (
        currentTab === "os" &&
        data.budgetStatus !== undefined &&
        oldData?.budgetStatus !== data.budgetStatus
      ) {
        auditDetails = `Aprovação de orçamento: ${oldData.budgetStatus || "N/A"} -> ${data.budgetStatus} (OS ${id})`;
      } else if (
        currentTab === "users" &&
        (oldData?.role !== data.role || oldData?.companyId !== data.companyId)
      ) {
        const roleChange = oldData?.role !== data.role ? `Papel: ${oldData?.role || 'N/A'} -> ${data.role} ` : '';
        const companyChange = oldData?.companyId !== data.companyId ? `Tenant: ${oldData?.companyId || 'N/A'} -> ${data.companyId}` : '';
        auditDetails = `Alteração administrativa de utilizador (${oldData?.name || oldData?.email || id}): ${roleChange}${companyChange}`;
      }

      await logAction(
        "update",
        currentTab as any,
        auditDetails,
        oldData,
        data,
        currentUserData?.name,
      );
      showToast("Salvo com sucesso");
      if (shouldGoBack) handleBack();
    } catch (error) {
      showToast("Erro ao guardar", "error");
      handleAsyncError(error, OperationType.UPDATE, `${collectionName}/${id}`);
      throw error;
    }
  };

  const handleCompleteBookingAndGenerateInvoice = async (booking: Booking) => {
    try {
      const year = new Date().getFullYear();
      const invoiceTypeStr: InvoiceType = "Fatura Recibo";

      const { invoiceNo, sequence } = getInvoiceNextSequence(
        invoices,
        invoiceTypeStr,
        year,
        currentUserData?.companyName || companyInfo?.name,
      );

      // Get previous hash of the SAME series
      const previousInvoice = [...invoices]
        .reverse()
        .find((i) =>
          (i.invoiceNumber || "").startsWith(invoiceNo.split("/")[0]),
        );
      const previousHash = previousInvoice?.hash || "";

      const systemEntryDate = new Date().toISOString();
      const priceVal = booking.price || 0;

      const securityData = await generateInvoiceSecurityData(
        new Date().toISOString().split("T")[0],
        systemEntryDate,
        invoiceNo,
        priceVal,
        previousHash,
      );

      const item: InvoiceItem = {
        description: `Serviço de ${booking.serviceType || "Reparação"} - ${booking.description || ""}`,
        quantity: 1,
        unitPrice: priceVal,
        total: priceVal,
        taxRate: 0,
        exemptionReason: "Isento nos termos do artigo 9.º do CIVA",
        exemptionCode: "M10"
      };

      const invoiceData = {
        ...securityData,
        hashAnterior: previousHash,
        numeroSerie: invoiceNo.split("/")[0],
        invoiceNumber: invoiceNo,
        invoiceNo: invoiceNo,
        branchId: currentBranchId || booking.branchId || null,
        clientId: "consumidor-final",
        clientName: booking.clientName || "Consumidor Final",
        date: new Date().toISOString(),
        dueDate: new Date().toISOString(),
        systemEntryDate,
        status: "pago" as const,
        paymentMethod: "Transferência bancária" as PaymentMethod,
        subtotal: priceVal,
        taxAmount: 0,
        discountAmount: 0,
        retentionAmount: 0,
        stampTaxAmount: 0,
        totalAmount: priceVal,
        netTotal: priceVal,
        items: [item],
        companyName: companyInfo?.name || "",
        companyNif: companyInfo?.nif || "",
        companyAddress: companyInfo?.address || "",
        companyPhone: companyInfo?.phone || "",
        companyEmail: companyInfo?.email || "",
        companyIban: companyInfo?.iban || "",
        companyBankName: companyInfo?.bankName || "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        invoiceType: invoiceTypeStr,
        observations: `Fatura gerada automaticamente a partir do Pedido do Site #${booking.id}`,
      };

      const invoiceRef = await addDoc(collection(db, "invoices"), invoiceData);

      await createIdempotentTransaction(db, {
        type: "income",
        category: "Serviços",
        description: `Fatura ${invoiceNo} - Pedido ${booking.clientName}`,
        amount: priceVal,
        date: new Date().toISOString().split("T")[0],
        status: "completed",
        paymentMethod: "Transferência bancária",
        clientId: "consumidor-final",
        invoiceId: invoiceRef.id,
        invoiceIdSource: "checkout",
        paymentId: `pay_booking_${booking.id}_${invoiceRef.id}`,
        saleId: booking.id,
        accountId: "conta_empresarial",
        branchId: currentBranchId,
      });

      await addDoc(collection(db, "audit_logs"), {
        userId: user?.uid || "system",
        userName: currentUserData?.name || "Sistema",
        action: "GENERATE_INVOICE_AUTOMATIC",
        module: "bookings",
        details: `Fatura ${invoiceNo} gerada automaticamente para o pedido concluído de ${booking.clientName}`,
        timestamp: new Date().toISOString()
      });

    } catch (err: any) {
      console.error("Error generating invoice for booking", err);
      showToast("Erro ao gerar fatura automática: " + err.message, "error");
    }
  };

  const handleAddBooking = async (bookingData: Partial<Booking>) => {
    try {
      const data = {
        ...bookingData,
        branchId: currentBranchId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await addDoc(collection(db, "bookings"), data);
      showToast("Pedido de agendamento criado com sucesso!", "success");
    } catch (error: any) {
      console.error("Error adding booking:", error);
      showToast("Erro ao criar agendamento: " + error.message, "error");
    }
  };

  const handleUpdateBookingStatus = async (id: string, status: Booking['status']) => {
    try {
      const docRef = doc(db, "bookings", id);
      await updateDoc(docRef, {
        status,
        updatedAt: serverTimestamp(),
      });
      showToast(`Estado do pedido atualizado para '${status}'!`, "success");

      if (status === "concluído" || status === "completed") {
        const booking = bookings.find((b) => b.id === id);
        if (booking) {
          await handleCompleteBookingAndGenerateInvoice(booking);
        }
      }
    } catch (error: any) {
      console.error("Error updating booking status:", error);
      showToast("Erro ao atualizar estado: " + error.message, "error");
    }
  };

  const handleEvolveBookingToSchedule = async (
    booking: Booking,
    targetClientId?: string,
    scheduledDate?: string,
    technicianId?: string
  ) => {
    try {
      let resolvedClientId = targetClientId || booking.clientId;
      if (!resolvedClientId) {
        const cleanPhone = (booking.clientPhone || booking.clientWhatsapp || "").replace(/\D/g, "");
        const matched = clients.find((c) => {
          const cPhone = (c.phone || c.whatsapp || "").replace(/\D/g, "");
          return (cleanPhone && cPhone && (cleanPhone.endsWith(cPhone.slice(-6)) || cPhone.endsWith(cleanPhone.slice(-6)))) ||
                 (booking.clientEmail && c.email && c.email.toLowerCase() === booking.clientEmail.toLowerCase());
        });
        if (matched) {
          resolvedClientId = matched.id;
        } else {
          const newClientRef = await addDoc(collection(db, "clients"), {
            name: booking.clientName || "Cliente",
            phone: booking.clientPhone || "",
            whatsapp: booking.clientWhatsapp || booking.clientPhone || "",
            email: booking.clientEmail || "",
            clientType: "singular",
            companyId: currentUserData?.companyId || "amatec",
            branchId: currentBranchId || null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          resolvedClientId = newClientRef.id;
        }
      }

      const token = auth.currentUser ? await auth.currentUser.getIdToken() : "";
      const res = await fetch("/api/bookings/evolve-to-schedule", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          bookingId: booking.id,
          clientId: resolvedClientId,
          scheduledDate: scheduledDate || booking.scheduledDate || new Date().toISOString(),
          technicianId: technicianId || undefined,
          serviceType: booking.serviceType,
          observations: booking.description,
          branchId: currentBranchId || booking.branchId || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao converter pedido em agendamento.");
      }

      showToast(
        data.alreadyExisted
          ? "O pedido já se encontrava associado ao agendamento!"
          : "Pedido convertido em agendamento com sucesso!",
        "success"
      );
      return data;
    } catch (err: any) {
      console.error("Erro na evolução de booking:", err);
      showToast(err.message || "Erro ao evoluir pedido para agendamento.", "error");
      throw err;
    }
  };

  const handleDeleteBooking = async (id: string) => {
    try {
      await deleteDoc(doc(db, "bookings", id));
      showToast("Pedido de agendamento apagado!", "success");
    } catch (error: any) {
      console.error("Error deleting booking:", error);
      showToast("Erro ao apagar agendamento: " + error.message, "error");
    }
  };

  const handleEditBooking = async (booking: Booking) => {
    try {
      const { id } = booking;
      const docRef = doc(db, "bookings", id);
      const allowedUpdates: Record<string, any> = {
        updatedAt: serverTimestamp(),
      };
      const editableFields = [
        "status",
        "notes",
        "price",
        "scheduledDate",
        "preferredTime",
        "assignedTo",
        "description",
        "serviceType",
        "clientName",
        "clientEmail",
        "clientPhone",
        "clientWhatsapp",
        "source",
      ] as const;
      for (const field of editableFields) {
        if ((booking as any)[field] !== undefined) {
          allowedUpdates[field] = (booking as any)[field];
        }
      }
      await updateDoc(docRef, allowedUpdates);
      showToast("Pedido de agendamento atualizado com sucesso!", "success");
    } catch (error: any) {
      console.error("Error editing booking:", error);
      showToast("Erro ao atualizar agendamento: " + error.message, "error");
    }
  };

  const handleConvertScheduleToOS = async (schedule: ServiceSchedule) => {
    try {
      if (schedule.serviceOrderId) {
        setToast({
          message: "Este agendamento já tem uma Ordem de Serviço associada. A abrir OS...",
          type: "info",
        });
        setActiveTab("os");
        setViewState({ type: "detail", id: schedule.serviceOrderId });
        return;
      }

      const result = await convertScheduleToOSUnified(schedule, {
        uid: currentUserData?.uid || user?.uid || "system",
        name: currentUserData?.name || user?.displayName || user?.email || "Operador",
        email: currentUserData?.email || user?.email || undefined,
        role: (currentUserData?.role || "atendente") as UserRole,
        companyId: currentUserData?.companyId || "amatec",
        branchId: currentBranchId || null,
      });

      setToast({
        message: result.alreadyExisted
          ? "Agendamento já estava associado a uma Ordem de Serviço."
          : "Agendamento convertido em Ordem de Serviço!",
        type: "success",
      });
      setActiveTab("os");
      setViewState({ type: "detail", id: result.serviceOrderId });
    } catch (error: any) {
      console.error("Error converting schedule to OS:", error);
      setToast({ message: error?.message || "Erro ao converter agendamento.", type: "error" });
    }
  };

  const handleDelete = async (id: string, customCollection?: string) => {
    setDeleteConfirm({ id, show: true, customCollection });
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    const { id, customCollection } = deleteConfirm;
    const currentTab = (viewState as any).tab || activeTab;
    let collectionName = customCollection || (currentTab as string);
    if (!customCollection) {
      if (currentTab === "os") collectionName = "serviceOrders";
      if (currentTab === "finance") collectionName = "transactions";
      if (currentTab === "invoices") collectionName = "invoices";
      if (currentTab === "payroll") collectionName = "payrolls";
      if (currentTab === "employees") collectionName = "employees";
      if (currentTab === "attendance") collectionName = "attendance";
      if (currentTab === "online_purchases") collectionName = "onlinePurchases";
      if (currentTab === "procurement") collectionName = "purchaseOrders";
      if (currentTab === "suppliers") collectionName = "suppliers";
      if (currentTab === "notifications")
        collectionName = "notification_configs";
    }

    // Bloqueio absoluto e incondicional de eliminação física de faturas / documentos fiscais
    if (collectionName === "invoices") {
      showToast(
        "Documentos fiscais emitidos não podem ser eliminados fisicamente por exigência do Decreto 312/18 e AGT. Utilize a opção Anular.",
        "error",
      );
      setDeleteConfirm(null);
      return;
    }

    if (currentUserData?.role === "tecnico") {
      if (
        ["stock", "stock_movements", "stock_transfers", "inventory_items"].includes(
          collectionName,
        )
      ) {
        showToast(
          "O perfil Técnico possui apenas permissões de leitura no Stock e Património.",
          "error",
        );
        setDeleteConfirm(null);
        return;
      }
    }

    try {
      // Get old data for audit logging
      let oldData = null;
      if (customCollection === "candidates")
        oldData = candidates.find((c) => c.id === id);
      else if (customCollection === "performanceReviews")
        oldData = performanceReviews.find((r) => r.id === id);
      else if (customCollection === "leaveRequests")
        oldData = leaveRequests.find((r) => r.id === id);
      else if (currentTab === "os") oldData = orders.find((o) => o.id === id);
      else if (currentTab === "clients")
        oldData = clients.find((c) => c.id === id);
      else if (currentTab === "equipment")
        oldData = equipment.find((e) => e.id === id);
      else if (currentTab === "stock") oldData = stock.find((s) => s.id === id);
      else if (currentTab === "finance")
        oldData = transactions.find((t) => t.id === id);
      else if (currentTab === "invoices")
        oldData = invoices.find((i) => i.id === id);
      else if (currentTab === "online_purchases")
        oldData = onlinePurchases.find((p) => p.id === id);
      else if (currentTab === "users")
        oldData = users.find((u) => u.uid === id);
      else if (currentTab === "employees")
        oldData = employees.find((e) => e.id === id);
      else if (currentTab === "procurement")
        oldData = purchaseOrders.find((o) => o.id === id);
      else if (currentTab === "suppliers")
        oldData = suppliers.find((s) => s.id === id);

      if (collectionName === "payrolls") {
        const payroll = payrolls.find((p) => p.id === id);
        if (payroll) {
          if (payroll.transactionId) {
            try {
              const tx = transactions.find(t => t.id === payroll.transactionId);
              if (tx && tx.status !== "cancelled" && (tx.status as string) !== "estornado" && (tx.status as string) !== "anulado") {
                const batch = writeBatch(db);
                const reversalDocRef = doc(collection(db, "transactions"));
                const originalTxDocRef = doc(db, "transactions", tx.id);
                
                batch.set(reversalDocRef, {
                  companyId: currentUserData?.companyId || "amatec",
                  type: tx.type === "expense" ? "income" : "expense",
                  amount: tx.amount,
                  description: `[ESTORNO] Pagamento Salário - ${payroll.employeeName}`,
                  date: new Date().toISOString().split("T")[0],
                  category: "Estorno",
                  paymentMethod: tx.paymentMethod || "Transferência bancária",
                  accountId: tx.accountId || null,
                  branchId: tx.branchId || currentBranchId,
                  isReversal: true,
                  originalTransactionId: tx.id,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                
                batch.update(originalTxDocRef, {
                  status: "estornado",
                  reversedAt: serverTimestamp(),
                  reversalTransactionId: reversalDocRef.id,
                  reversalReason: `Remoção do processamento de salário`,
                  updatedAt: serverTimestamp(),
                });
                
                await batch.commit();
                
                await logAction(
                  "REVERSAL_TRANSACTION",
                  "finance",
                  `Estorno gerado para remoção de processamento (TX: ${tx.id})`,
                  tx,
                  null,
                  currentUserData?.name,
                );
              }
            } catch (e) {
              handleAsyncError(e, OperationType.UPDATE, `transactions/${payroll.transactionId}`);
            }
          }
          if (payroll.feeTransactionId) {
            try {
              const tx = transactions.find(t => t.id === payroll.feeTransactionId);
              if (tx && tx.status !== "cancelled" && (tx.status as string) !== "estornado" && (tx.status as string) !== "anulado") {
                const batch = writeBatch(db);
                const reversalDocRef = doc(collection(db, "transactions"));
                const originalTxDocRef = doc(db, "transactions", tx.id);
                
                batch.set(reversalDocRef, {
                  companyId: currentUserData?.companyId || "amatec",
                  type: tx.type === "expense" ? "income" : "expense",
                  amount: tx.amount,
                  description: `[ESTORNO] Taxa bancária Salário - ${payroll.employeeName}`,
                  date: new Date().toISOString().split("T")[0],
                  category: "Estorno",
                  paymentMethod: tx.paymentMethod || "Transferência bancária",
                  accountId: tx.accountId || null,
                  branchId: tx.branchId || currentBranchId,
                  isReversal: true,
                  originalTransactionId: tx.id,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                
                batch.update(originalTxDocRef, {
                  status: "estornado",
                  reversedAt: serverTimestamp(),
                  reversalTransactionId: reversalDocRef.id,
                  reversalReason: `Remoção do processamento de salário (Taxa)`,
                  updatedAt: serverTimestamp(),
                });
                
                await batch.commit();
                
                await logAction(
                  "REVERSAL_TRANSACTION",
                  "finance",
                  `Estorno de taxa bancária gerado para remoção de processamento (TX: ${tx.id})`,
                  tx,
                  null,
                  currentUserData?.name,
                );
              }
            } catch (e) {
              handleAsyncError(e, OperationType.UPDATE, `transactions/${payroll.feeTransactionId}`);
            }
          }
        }
      }

      if (collectionName === "transactions") {
        const tx = transactions.find((t) => t.id === id);
        
        if (!tx) {
          showToast("Transação não encontrada.", "error");
          handleBack();
          return;
        }

        if (
          tx.status !== "cancelled" &&
          (tx.status as string) !== "estornado" &&
          (tx.status as string) !== "anulado" &&
          !(tx as any).isReversal
        ) {
          if (tx.status === "pending") {
            // Anulação lógica (transação nunca afetou o saldo agregado)
            await updateDoc(doc(db, "transactions", tx.id), {
              status: "cancelled",
              updatedAt: serverTimestamp()
            });
            await logAction(
              "REVERSAL_TRANSACTION",
              "finance",
              `Transação pendente anulada sem estorno (TX: ${tx.id})`,
              tx,
              null,
              currentUserData?.name,
            );
            showToast("Transação pendente cancelada com sucesso!");
          } else {
            // Estorno contabilístico
            const batch = writeBatch(db);
            const reversalDocRef = doc(collection(db, "transactions"));
            const originalTxDocRef = doc(db, "transactions", tx.id);
            
            batch.set(reversalDocRef, {
              companyId: currentUserData?.companyId || "amatec",
              type: tx.type === "expense" ? "income" : "expense",
              amount: tx.amount,
              description: `[ESTORNO] ${(tx.originalDescription || tx.description).replace(/^(\[ESTORNO\]\s*)+/gi, '')}`,
              date: new Date().toISOString().split("T")[0],
              category: "Estorno",
              paymentMethod: tx.paymentMethod || "Transferência bancária",
              accountId: tx.accountId || null,
              branchId: tx.branchId || currentBranchId,
              isReversal: true,
              originalTransactionId: tx.id,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            
            batch.update(originalTxDocRef, {
              status: "estornado",
              reversedAt: serverTimestamp(),
              reversalTransactionId: reversalDocRef.id,
              reversalReason: `Anulação manual da transação`,
              updatedAt: serverTimestamp(),
            });
            
            await batch.commit();
            
            await logAction(
              "REVERSAL_TRANSACTION",
              "finance",
              `Estorno financeiro gerado por anulação manual (TX: ${tx.id})`,
              tx,
              null,
              currentUserData?.name,
            );
            showToast("Transação estornada com sucesso!");
          }
        } else {
          showToast("Esta transação já se encontra anulada ou estornada.", "error");
        }
        
        handleBack();
        return; // <--- Bloqueia de forma estanque a queda para o deleteDoc físico
      }

      await deleteDoc(doc(db, collectionName, id));
      if (collectionName === "employees") {
        deleteDoc(doc(db, "staff_directory", id)).catch(() => {});
      }
      await logAction(
        "delete",
        currentTab as any,
        `Eliminado registo em ${currentTab}: ${oldData?.name || oldData?.id || id}`,
        oldData,
        null,
        currentUserData?.name,
      );
      showToast("Registo eliminado com sucesso!");
      handleBack();
    } catch (error) {
      showToast("Erro ao eliminar registo", "error");
      handleAsyncError(error, OperationType.DELETE, `${collectionName}/${id}`);
    } finally {
      setDeleteConfirm(null);
    }
  };

  const handleUpdateLeave = async (
    id: string,
    status: "approved" | "rejected",
  ) => {
    try {
      await updateDoc(doc(db, "leaveRequests", id), {
        status,
        updatedAt: serverTimestamp(),
      });
      showToast(
        `Pedido de ausência ${status === "approved" ? "aprovado" : "rejeitado"} com sucesso!`,
      );
      logAction("UPDATE_LEAVE", "rh", `Pedido ${id} marcado como ${status}`);
    } catch (error) {
      handleAsyncError(error, OperationType.UPDATE, `leaveRequests/${id}`);
    }
  };

  const handlePrintInvoice = (invoice: any, client: Client | undefined) => {
    handleDownloadInvoicePDF(invoice, client, companyInfo, "print").catch(
      console.error,
    );
  };

  const handleSendInvoice = async (
    invoice: any,
    client: Client | undefined,
  ) => {
    if (!client?.whatsapp && !client?.phone) {
      showToast("Cliente sem número de WhatsApp/Telefone", "error");
      return;
    }

    const invoiceNo = (invoice?.invoiceNumber || invoice?.invoiceNo || `FAT-${(invoice?.id || "").slice(-6).toUpperCase()}`);
    const totalFormatted = (invoice?.totalAmount || invoice?.netTotal || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2 });
    const message = `*Fatura Emitida - Ama Tec*\n\nOlá ${client.name || 'Cliente'},\nSegue a sua fatura *${invoiceNo}* no valor de *${totalFormatted} Kz*.\n\nQualquer dúvida estamos à disposição!`;

    try {
      showToast("A preparar documento PDF para envio...", "info");
      const blob = await handleDownloadInvoicePDF(invoice, client, companyInfo, 'blob');
      if (blob) {
        const sanitizedNum = invoiceNo.replace(/[\/\\?%*:|"<>]/g, '_');
        await shareOrSendDocumentWithPDF({
          title: `Fatura ${invoiceNo}`,
          filename: `${sanitizedNum}.pdf`,
          message,
          phone: client.whatsapp || client.phone,
          pdfBlob: blob,
        });
        showToast("Documento descarregado e conversa de WhatsApp do cliente aberta!", "success");
      } else {
        const phone = client.whatsapp || client.phone;
        const cleanPhone = phone.replace(/\D/g, "");
        const formattedPhone = cleanPhone.startsWith("244") ? cleanPhone : `244${cleanPhone}`;
        const whatsappUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
        safeOpen(whatsappUrl, "_blank");
      }
    } catch (err) {
      console.error("Erro ao enviar fatura:", err);
      showToast("Erro ao processar envio do documento.", "error");
    }
  };

  const handlePrint = (order: ServiceOrder, client: Client) => {
    // Instead of opening a new window, we generate a PDF and save it
    // The user can then print the PDF
    handleDownloadTechnicalReportPDF(
      {
        id: order.id,
        orderId: order.id,
        date: order.createdAt,
        technician: order.technician,
        attendant: "Admin",
        solution: order.technicalDiagnosis || "Sem diagnóstico",
        cause: "N/A",
        technicalDiagnosis: order.technicalDiagnosis || "Sem diagnóstico",
        equipmentType: order.equipmentType,
        reportedDefect: order.reportedDefect,
        partsPurchased:
          order.partsUsed?.map((p) => ({
            name: p.partId,
            supplier: "Stock",
            cost: p.price,
          })) || [],
      } as TechnicalReport,
      companyInfo,
      "download",
    ).catch(console.error);
  };

  const handleDownloadTechnicalReportFromOS = (
    order: ServiceOrder,
    client: Client,
  ) => {
    setSelectedOSForReport({ order, client });
    setShowReportModal(true);
  };

  const handleDownloadInvoiceFromOS = (
    order: ServiceOrder,
    client: Client,
    defaultType: InvoiceType = "Fatura Recibo",
  ) => {
    setSelectedOSForInvoice({ order, client, defaultType });
    setShowInvoiceModal(true);
  };

  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("dismissed_notification_ids");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const activeIds: string[] = [];
    const isManagerOrAdmin = currentUserData?.role === "admin" || currentUserData?.role === "gerente";
    if (isManagerOrAdmin) {
      transactions.filter((t) => t.type === "expense" && t.status === "pending").forEach(exp => activeIds.push(exp.id));
      stock.filter(s => s.quantity <= s.minQuantity).forEach(item => activeIds.push(`stock-${item.id}`));
      equipment.filter(e => e.preventiveMaintenanceEnabled && e.nextMaintenanceDate && new Date() > new Date(e.nextMaintenanceDate)).forEach(eq => activeIds.push(`maint-${eq.id}`));
    }
    setDismissedNotificationIds(prev => {
      const next = prev.filter(id => activeIds.includes(id));
      if (next.length !== prev.length) {
        localStorage.setItem("dismissed_notification_ids", JSON.stringify(next));
      }
      return next;
    });
  }, [transactions, stock, equipment, currentUserData]);

  const isManagerOrAdmin = currentUserData?.role === "admin" || currentUserData?.role === "gerente";
  const pendingExpenses = useMemo(() => 
    transactions.filter((t) => t.type === "expense" && t.status === "pending"), 
  [transactions]);
  const notificationsItems = useMemo(() => {
    const notifs: any[] = [];
    if (isManagerOrAdmin) {
      pendingExpenses.forEach(exp => {
        notifs.push({
           id: exp.id,
           title: "Despesa Pendente de Aprovação",
           description: `${exp.description} - Kz ${(exp.amount || 0).toLocaleString()}`,
           type: 'expense_pending',
           time: exp.date
        });
      });
      
      const lowStockItems = stock.filter(s => s.quantity <= s.minQuantity);
      lowStockItems.forEach(item => {
        notifs.push({
           id: `stock-${item.id}`,
           title: "Aviso: Stock Crítico",
           description: `${item.name} (${item.quantity} restantes)`,
           type: 'low_stock',
           time: new Date().toISOString(),
           stockItemId: item.id,
           itemName: item.name,
           minQuantity: item.minQuantity,
           quantity: item.quantity,
           purchasePrice: item.purchasePrice,
        });
      });
      
      const overdueMaintenance = equipment.filter(e => e.preventiveMaintenanceEnabled && e.nextMaintenanceDate && new Date() > new Date(e.nextMaintenanceDate));
      overdueMaintenance.forEach(eq => {
        notifs.push({
           id: `maint-${eq.id}`,
           title: "Manutenção em Atraso",
           description: `${eq.brand} ${eq.model} - Cliente: ${clients.find(c => c.id === eq.clientId)?.name || 'N/A'}`,
           type: 'maintenance',
           time: eq.nextMaintenanceDate || new Date().toISOString()
        });
      });
    }

    const currentRole = currentUserData?.role || 'tecnico';
    const currentUid = currentUserData?.uid || user?.uid || currentUserData?.id;

    dbNotifications.forEach((n) => {
      // 1. If it's a leave request created by the current user, do not notify the author in the management bell
      const isMyOwnLeaveRequest = n.type === 'leave_request' && (n.employeeId === currentUid || n.createdBy === currentUid);
      if (isMyOwnLeaveRequest) {
        return;
      }

      // 2. Target user matching (specific recipient)
      const hasTargetUser = Boolean(n.targetUserId);
      const matchesTargetUser = hasTargetUser && n.targetUserId === currentUid;

      // 3. Target roles matching (group recipient)
      const hasTargetRoles = Array.isArray(n.targetRoles) && n.targetRoles.length > 0;
      const matchesRole = hasTargetRoles && n.targetRoles.includes(currentRole);

      // Determine delivery
      let shouldDeliver = false;
      if (hasTargetUser) {
        shouldDeliver = matchesTargetUser;
      } else if (hasTargetRoles) {
        shouldDeliver = matchesRole;
      } else {
        // Fallback for legacy notifications without target
        shouldDeliver = Boolean((n.employeeId && n.employeeId === currentUid) || (n.userId && n.userId === currentUid));
      }

      if (shouldDeliver) {
        notifs.push({
          id: n.id,
          title: n.title || "Notificação",
          description: n.description || "",
          type: n.type || "system",
          time: n.createdAt || new Date().toISOString(),
          read: n.read || false,
          leaveRequestId: n.leaveRequestId,
          targetUserId: n.targetUserId,
          targetRoles: n.targetRoles,
          osId: n.osId,
          osNumber: n.osNumber,
        });
      }
    });

    return notifs
      .filter((n) => !dismissedNotificationIds.includes(n.id))
      .sort((a,b) => new Date(b.time).getTime() - new Date(a.time).getTime());
  }, [transactions, stock, equipment, clients, isManagerOrAdmin, pendingExpenses, dismissedNotificationIds, dbNotifications, currentUserData?.role, currentUserData?.id, user?.uid]);

  const handleDismissNotification = (id: string) => {
    setDismissedNotificationIds((prev) => {
      const next = [...prev, id];
      localStorage.setItem("dismissed_notification_ids", JSON.stringify(next));
      return next;
    });
  };

  const handleClearAllNotifications = () => {
    const allIds = notificationsItems.map((n) => n.id);
    setDismissedNotificationIds((prev) => {
      const next = Array.from(new Set([...prev, ...allIds]));
      localStorage.setItem("dismissed_notification_ids", JSON.stringify(next));
      return next;
    });
    showToast("Todas as notificações foram descartadas.");
  };

  if (error) throw error;

  if (authLoading) {
    return (
      <div className={`glass-workspace min-h-screen p-4 sm:p-6 ${darkMode ? "dark" : ""}`}>
        <div className="max-w-[1720px] mx-auto">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  if (authError) {
    const isMissingState =
      authError.toLowerCase().includes("missing initial state") ||
      authError.toLowerCase().includes("sessionstorage") ||
      authError.toLowerCase().includes("storage-partitioned");

    if (isMissingState) {
      // Auto-recuperação imediata para erros transitórios de redirecionamento em browsers particionados
      setTimeout(() => {
        try {
          if (typeof window !== "undefined" && window.sessionStorage) {
            window.sessionStorage.clear();
          }
        } catch (_) {}
        clearAuthError();
      }, 0);
      return null;
    }

    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 text-center">
        <div className="text-red-500 mb-4">
          <svg className="w-16 h-16 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">Aviso de Acesso</h2>
        <p className="text-slate-600 dark:text-slate-300 max-w-md mb-6">{authError}</p>
        <div className="flex flex-col sm:flex-row gap-3">
          <button 
            onClick={() => {
              clearAuthError();
            }}
            className="px-5 py-2.5 bg-brand-primary dark:bg-brand-accent text-white rounded-lg font-medium hover:bg-brand-primary/90 dark:hover:bg-brand-accent/90 transition-colors shadow-xs"
          >
            Continuar para o Acesso / Login
          </button>
          <button 
            onClick={() => {
              localStorage.removeItem("quotaExceededMode");
              window.location.reload();
            }}
            className="px-5 py-2.5 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 rounded-lg font-medium transition-colors"
          >
            Tentar Novamente
          </button>
          <button 
            onClick={async () => {
              try {
                localStorage.removeItem("quotaExceededMode");
                await signOut(auth);
              } catch (e) {
                console.error("Sign out error", e);
              }
              window.location.reload();
            }}
            className="px-5 py-2.5 bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg font-medium transition-colors"
          >
            Sair da Conta
          </button>
        </div>
      </div>
    );
  }

  const isInviteRoute =
    currentRoute.path.startsWith("/invite/") ||
    currentRoute.hash.startsWith("#/invite/");

  if (isInviteRoute) {
    return <InviteView />;
  }

  const isPublicBookingRoute =
    currentRoute.path.startsWith("/agendar") ||
    currentRoute.path.startsWith("/agendamento") ||
    currentRoute.hash.startsWith("#/agendar") ||
    currentRoute.hash.startsWith("#/agendamento");

  if (isPublicBookingRoute) {
    return (
      <PublicBookingPage
        darkMode={darkMode}
        onBackToApp={() => {
          if (window.location.hash) {
            window.location.hash = "";
          } else {
            window.location.href = "/";
          }
        }}
      />
    );
  }

  const isMarketplaceRoute =
    currentRoute.path.startsWith("/mercado") ||
    currentRoute.path.startsWith("/marketplace") ||
    currentRoute.hash.startsWith("#/mercado") ||
    currentRoute.hash.startsWith("#/marketplace");

  if (isMarketplaceRoute) {
    return (
      <PublicMarketplacePage
        darkMode={darkMode}
        onBack={() => {
          if (window.location.hash) {
            window.location.hash = "";
          } else {
            window.location.href = "/";
          }
        }}
      />
    );
  }

  const isConnectPublicRoute =
    currentRoute.path.startsWith("/connect-public") ||
    currentRoute.path.startsWith("/connect-servicos") ||
    currentRoute.hash.startsWith("#/connect-public") ||
    currentRoute.hash.startsWith("#/connect-servicos");

  if (isConnectPublicRoute) {
    return (
      <PublicConnectPage
        darkMode={darkMode}
        onBack={() => {
          if (window.location.hash) {
            window.location.hash = "";
          } else {
            window.location.href = "/";
          }
        }}
      />
    );
  }

  const isPartnerPortalRoute =
    currentRoute.path.startsWith("/parceiro") ||
    currentRoute.path.startsWith("/portal-parceiro") ||
    currentRoute.hash.startsWith("#/parceiro") ||
    currentRoute.hash.startsWith("#/portal-parceiro");

  if (isPartnerPortalRoute) {
    return (
      <PartnerPortalView
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        onBack={() => {
          if (window.location.hash) {
            window.location.hash = "";
          } else {
            window.location.href = "/";
          }
        }}
      />
    );
  }

  const isPortalRoute =
    currentRoute.path.startsWith("/portal-cliente") ||
    currentRoute.path.startsWith("/portal") ||
    currentRoute.hash.startsWith("#/portal-cliente") ||
    currentRoute.hash.startsWith("#/portal");

  if (isPortalRoute) {
    return (
      <ClientPortalView
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        onBack={() => {
          if (window.location.pathname.startsWith("/portal")) {
            window.history.pushState({}, "", "/");
          }
          if (window.location.hash) {
            window.location.hash = "";
          }
          setCurrentRoute({ hash: "", path: "/" });
        }}
      />
    );
  }

  const isStaffRoute =
    currentRoute.path.startsWith("/staff") ||
    currentRoute.path.startsWith("/admin-login") ||
    currentRoute.hash.startsWith("#/staff") ||
    currentRoute.hash.startsWith("#/admin-login");

  if (!user || isClientPortalSession) {
    if (isStaffRoute) {
      return (
        <LoginView
          onBackToClientHub={() => {
            if (window.location.hash) {
              window.location.hash = "";
            } else {
              window.location.href = "/";
            }
          }}
        />
      );
    }

    return (
      <ClientWelcomeHub
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
      />
    );
  }

  if (!currentUserData) {
    return (
      <div className={`glass-workspace min-h-screen p-4 sm:p-6 ${darkMode ? "dark" : ""}`}>
        <div className="max-w-[1720px] mx-auto">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  const handleDashboardNavigate = (tab: Tab, subTab?: string) => {
    if (tab === "finance" && subTab) {
      setFinanceSubTabOverride({ subTab: subTab as any });
      setActiveTab("finance");
      setViewState({ type: "list" });
      return;
    }
    if (tab === "hr" && subTab) {
      setActiveTab("hr");
      setViewState({
        type: "list",
        initialData: { hrSubTab: subTab, hrSubTabKey: Date.now() },
      });
      return;
    }
    setActiveTab(tab);
    setViewState({ type: "list" });
  };

  const renderTabContent = (tabName: Tab) => {
    switch (tabName) {
      case "dashboard":
        if (role === "tecnico") {
          return (
            <MyOSOfToday
              orders={orders}
              clients={clients}
              currentUserData={currentUserData}
              onDetail={(id) => {
                setActiveTab("os");
                setViewState({ type: "detail", id });
              }}
              darkMode={darkMode}
            />
          );
        }
        return (
          <Dashboard
            equipment={equipment}
            clients={clients}
            companyInfo={companyInfo}
            userName={currentUserData?.name}
            stats={stats}
            stock={stock}
            widgets={dashboardWidgets}
            onUpdateWidgets={setDashboardWidgets}
            bankBalance={bankBalance}
            cutoffSettings={cutoffSettings}
            invoices={invoices}
            orders={orders}
            employees={employees}
            transactions={transactions}
            stockMovements={stockMovements}
            stockRequisitions={stockRequisitions}
            maintenanceContracts={maintenanceContracts}
            preventiveTasks={preventiveTasks}
            purchaseOrders={purchaseOrders}
            payrolls={payrolls}
            financialAccounts={financialAccounts}
            cashReconciliations={cashReconciliations}
            expenseBudgets={expenseBudgets}
            commissionEntries={commissionEntries}
            onNavigateTab={handleDashboardNavigate}
            onAddIncome={() => {
              setActiveTab("finance");
              setViewState({
                type: "add",
                initialData: {
                  type: "income",
                  paymentMethod: "Dinheiro em espécie",
                  accountId: "conta_gestao_operacional",
                  date: new Date().toISOString().split("T")[0],
                },
              });
            }}
            onAddExpense={() => {
              setActiveTab("finance");
              setViewState({
                type: "add",
                initialData: {
                  type: "expense",
                  expenseType: "outros",
                  paymentMethod: "Dinheiro em espécie",
                  accountId: "conta_gestao_operacional",
                  date: new Date().toISOString().split("T")[0],
                },
              });
            }}
            onAddInvoice={() => {
              setActiveTab("invoices");
              setViewState({ type: "add" });
            }}
            onAiInsights={() => {
              setAiManagerModalOpen(true);
            }}
          />
        );
      case "crm":
        return (
          <CRMView
            leads={leads}
            onAdd={() => {
              setSelectedLead(null);
              setShowLeadModal(true);
            }}
            onEdit={(id) => {
              setSelectedLead(leads.find((l) => l.id === id) || null);
              setShowLeadModal(true);
            }}
            onDelete={(id) => handleDelete(id, "leads")}
            onUpdateStage={(id, stage) => handleUpdate(id, { stage }, false, "leads")}
            onViewLead={(lead) => setViewLeadModal(lead)}
          />
        );
      case "clients":
        return (
          <ClientsList
            clients={clients}
            onDetail={(id) => setViewState({ type: "detail", id })}
            onImport={role === "tecnico" ? undefined : handleAddMultipleClients}
            onEdit={role === "tecnico" ? undefined : (id) => setViewState({ type: "edit", id })}
            onDelete={role === "tecnico" ? undefined : handleDelete}
            onScheduleService={role === "tecnico" ? undefined : (id) => {
              const foundClient = clients.find((c) => c.id === id);
              if (foundClient) {
                setGlobalScheduleModal({ open: true, origin: "clientes", client: foundClient, order: null });
              }
            }}
            onAdd={role === "tecnico" ? undefined : () => setViewState({ type: "add" })}
          />
        );
      case "equipment":
        return (
          <EquipmentList
            equipment={equipment}
            onDetail={(id) => setViewState({ type: "detail", id })}
            onEdit={(id) => setViewState({ type: "edit", id })}
            onDelete={handleDelete}
            onAdd={() => setViewState({ type: "add" })}
          />
        );
      case "maintenance":
        return (
          <MaintenanceContractsView
            contracts={maintenanceContracts}
            tasks={preventiveTasks}
            clients={clients}
            equipment={equipment}
            employees={employees}
            orders={orders}
            canManageContracts={["admin", "gerente", "gestor"].includes(role || "")}
            currentUserUid={currentUserData?.uid || user?.uid}
            currentUserName={currentUserData?.name || user?.displayName || "Gestor"}
            branchId={currentBranchId}
            onNavigate={navigateTo}
          />
        );
      case "os":
        return (
          <OSList
            orders={orders}
            clients={clients}
            onDetail={(id) => setViewState({ type: "detail", id })}
            onEdit={(id) => setViewState({ type: "edit", id })}
            onDelete={handleDelete}
            onNavigate={navigateTo}
            onDownloadPDF={(order, client) =>
              handleDownloadServiceOrderPDF(order, client, companyInfo, 'download', currentUserData?.role === "tecnico").catch(
                console.error,
              )
            }
            onViewPDF={(order, client) => {
              setSelectedDocForPreview({ serviceOrder: order, client });
            }}
            onDownloadTechnicalReport={handleDownloadTechnicalReportFromOS}
            onAiDiagnosis={(order) => {
              setAiDiagnosisOS(order);
            }}
            onAdd={() => setViewState({ type: "add" })}
          />
        );
      case "portal_management":
        return (
          <PortalManagementView
            currentUserData={currentUserData}
            employees={employees}
          />
        );
      case "connect":
        return (
          <ConnectView
            currentUserData={currentUserData}
            darkMode={darkMode}
          />
        );
      case "internal_inventory":
        return (
          <InternalInventoryView
            inventoryItems={inventoryItems}
            toolAssignments={toolAssignments}
            inventoryMovements={inventoryMovements}
            itemMaintenances={itemMaintenances}
            physicalInventorySessions={physicalInventorySessions}
            employees={employees}
            users={users}
            companyInfo={companyInfo}
            currentUser={currentUserData}
            onSaveItem={async (itemData) => {
              if (currentUserData?.role === 'tecnico') {
                showToast("O perfil Técnico possui apenas permissão de leitura no catálogo de Património.", "error");
                return;
              }
              const docRef = await addDoc(collection(db, "inventory_items"), {
                ...itemData,
                branchId: activeBranchId || mainBranchId || null,
                createdAt: new Date().toISOString(),
              });
              await logAction("create", "stock", `Criado item no inventário interno: ${itemData.name}`, null, itemData, currentUserData?.name);
            }}
            onUpdateItem={async (id, updates) => {
              if (currentUserData?.role === 'tecnico') {
                const allowedKeys = ['state', 'currentResponsibleId', 'currentResponsibleName', 'currentResponsibleType', 'updatedAt', 'lastMaintenanceDate'];
                const isStateOrResponsibilityUpdate = Object.keys(updates).every(key => allowedKeys.includes(key));
                if (!isStateOrResponsibilityUpdate) {
                  showToast("O perfil Técnico não tem permissão para alterar dados cadastrais do Património.", "error");
                  return;
                }
              }
              await updateDoc(doc(db, "inventory_items", id), {
                ...updates,
                updatedAt: new Date().toISOString(),
              });
              await logAction("update", "stock", `Atualizado item de inventário: ${id}`, null, updates, currentUserData?.name);
            }}
            onDeleteItem={async (id) => {
              if (currentUserData?.role === 'tecnico') {
                showToast("O perfil Técnico não tem permissão para eliminar itens do Património.", "error");
                return;
              }
              await deleteDoc(doc(db, "inventory_items", id));
              await logAction("delete", "stock", `Eliminado item de inventário: ${id}`, null, null, currentUserData?.name);
            }}
            onAssignTool={async (assignment) => {
              await addDoc(collection(db, "tool_assignments"), {
                ...assignment,
                branchId: activeBranchId || mainBranchId || null,
                createdAt: new Date().toISOString(),
              });
              await logAction("create", "stock", `Atribuído item ${assignment.itemName} a ${assignment.assignedToName}`, null, assignment, currentUserData?.name);
            }}
            onReturnTool={async (assignmentId, returnData) => {
              await updateDoc(doc(db, "tool_assignments", assignmentId), {
                ...returnData,
                updatedAt: new Date().toISOString(),
              });
              await logAction("update", "stock", `Devolvido item atribuição ${assignmentId}`, null, returnData, currentUserData?.name);
            }}
            onRecordMovement={async (movement) => {
              await addDoc(collection(db, "inventory_movements"), {
                ...movement,
                branchId: activeBranchId || mainBranchId || null,
                createdAt: new Date().toISOString(),
              });
              await logAction("create", "stock", `Movimentação interna: ${movement.type} - ${movement.itemName}`, null, movement, currentUserData?.name);
            }}
            onRecordMaintenance={async (maintenance) => {
              await addDoc(collection(db, "item_maintenances"), {
                ...maintenance,
                branchId: activeBranchId || mainBranchId || null,
                createdAt: new Date().toISOString(),
              });
              await logAction("create", "stock", `Manutenção registada: ${maintenance.itemName}`, null, maintenance, currentUserData?.name);
            }}
            onSavePhysicalSession={async (session) => {
              await addDoc(collection(db, "physical_inventory_sessions"), {
                ...session,
                branchId: activeBranchId || mainBranchId || null,
                createdAt: new Date().toISOString(),
              });
              await logAction("create", "stock", `Sessão de auditoria de inventário: ${session.title}`, null, session, currentUserData?.name);
            }}
            onDownloadPDFReport={(type, data) => {
              showToast("A gerar relatório PDF do inventário...", "info");
              handleDownloadInventoryPDF(data || inventoryItems, companyInfo).catch((err) => {
                console.error(err);
                showToast("Erro ao gerar PDF", "error");
              });
            }}
            showToast={showToast}
          />
        );
      case "stock":
        return (
          <StockList
            stock={stock}
            stockMovements={stockMovements}
            orders={orders}
            equipment={equipment}
            physicalInventorySessions={physicalInventorySessions}
            stockRequisitions={stockRequisitions}
            onEdit={(id) => setViewState({ type: "edit", id })}
            onDelete={handleDelete}
            onPurchase={() => setPurchaseModalOpen(true)}
            onScrapToParts={(item) => setScrapToPartsModal(item)}
            onAdjust={(item) => setStockAdjustModalItem(item)}
            onHistory={(item) => setStockHistoryModalItem(item)}
            onDownloadPDF={(stock) =>
              handleDownloadInventoryPDF(stock, companyInfo)
            }
            onSell={(item) => {
              setActiveTab("finance");
              setViewState({
                type: "add",
                initialData: {
                  type: "income",
                  description: `Venda de Peça: ${item.name}`,
                  amount: item.sellingPrice,
                  category: "Venda de Peças",
                  date: new Date().toISOString().split("T")[0],
                  stockItemId: item.id,
                },
              });
            }}
            onAdd={() => setViewState({ type: "add" })}
          />
        );

      case "official_documents":
        return <OfficialDocumentsView />;

      case "internal_documents":
        return (
          <InternalDocumentsView
            currentUserData={currentUserData || (user ? { uid: user.uid, email: user.email || '', role: 'tecnico' } as any : null)}
            users={users}
            employees={["admin", "gerente", "gestor", "rh"].includes(role) ? employees : mergedDirectoryEmployees}
          />
        );

      case "finance":
      case "invoices":
      case "payroll":
        return (
          <FinanceView
            cutoffSettings={cutoffSettings}
            transactions={transactions}
            onMergeTransactions={handleMergeTransactions}
            invoices={invoices}
            stats={stats}
            clients={clients}
            orders={orders}
            stock={stock}
            employees={employees}
            purchaseOrders={purchaseOrders}
            maintenanceContracts={maintenanceContracts}
            financialAccounts={financialAccounts}
            cashReconciliations={cashReconciliations}
            expenseBudgets={expenseBudgets}
            onSelectOrder={(orderId) => {
              setActiveTab("os");
              setViewState({ type: "detail", id: orderId });
            }}
            bankBalance={bankBalance}
            initialSubTab={
              tabName === "invoices"
                ? "invoices"
                : tabName === "payroll"
                  ? "payroll"
                  : financeSubTabOverride?.subTab || "transactions"
            }
            initialHubView={financeSubTabOverride?.hubView || "resumo"}
            onOpenSettings={() => {
              setSettingsSubTabOverride("geral");
              setActiveTab("settings");
              setViewState({ type: "list" });
            }}
            currentUserRole={currentUserData?.role}
            currentUser={currentUserData || user}
            branchId={currentBranchId}
            onEdit={(id) => setViewState({ type: "edit", id })}
            onDelete={handleDelete}
            onUpdateTransaction={(id, updates) => handleUpdate(id, updates, false, "transactions")}
            onAddInvoice={() => {
              setActiveTab("invoices");
              setViewState({ type: "add" });
            }}
            onAddDirectInvoice={() => {
              setActiveTab("invoices");
              setShowDirectInvoiceModal(true);
            }}
            onEditInvoice={(id) => {
              setActiveTab("invoices");
              setViewState({ type: "edit", id });
            }}
            onDeleteInvoice={(id, reason) => {
              setActiveTab("invoices");
              if (reason !== undefined) {
                const targetInv = invoices.find((i) => i.id === id);
                const currentUid = currentUserData?.uid || user?.uid || (currentUserData as any)?.id || "";
                const currentName = currentUserData?.name || user?.displayName || "Utilizador";

                handleUpdate(id, {
                  status: "anulado",
                  cancellationReason: reason || "Anulação Manual",
                  cancelledAt: new Date().toISOString(),
                  cancelledBy: currentName,
                  cancelledByUid: currentUid,
                }, true, "invoices");

                logAction(
                  "annul",
                  "invoices",
                  `Fatura anulada: ${targetInv?.invoiceNo || id}. Motivo: ${reason || "Anulação Manual"}`,
                  targetInv,
                  { ...targetInv, status: "anulado", cancellationReason: reason, cancelledAt: new Date().toISOString(), cancelledBy: currentName, cancelledByUid: currentUid },
                  currentName
                );
                showToast("Fatura anulada com sucesso!");
              } else {
                showToast("Documentos fiscais emitidos não podem ser eliminados fisicamente. Utilize a opção Anular.", "warning");
              }
            }}
            onPrintInvoice={handlePrintInvoice}
            onSendInvoice={handleSendInvoice}
            onDownloadPDF={(inv, client) => {
              showToast("A transferir PDF...", "info");
              handleDownloadInvoicePDF(inv, client, companyInfo).catch(
                (err) => {
                  console.error(err);
                  showToast("Erro ao gerar PDF", "error");
                }
              );
            }}
            onViewPDF={(inv, client) => {
              setSelectedDocForPreview({ invoice: inv, client });
            }}
            onAddCreditNote={(inv) => {
              setSelectedInvoiceForNote(inv);
              setNoteType("Nota de Crédito");
              setShowCreditDebitModal(true);
            }}
            onAddDebitNote={(inv) => {
              setSelectedInvoiceForNote(inv);
              setNoteType("Nota de Débito");
              setShowCreditDebitModal(true);
            }}
            onConvertProforma={(inv) => {
              setConvertingProforma(inv);
            }}
            payrolls={payrolls}
            onPrintPayroll={(payroll) =>
              handleDownloadPayrollPDF(payroll, companyInfo)
            }
            onPreviewPayroll={setSelectedPayrollForPreview}
            onDeletePayroll={(id) => {
              setActiveTab("payroll");
              handleDelete(id);
            }}
            onEditPayroll={(id) => {
              setActiveTab("payroll");
              setViewState({ type: id ? "edit" : "add", id });
            }}
            exportPayrollToExcel={exportPayrollToExcel}
            onBulkCreatePayroll={handleBulkCreatePayrolls}
            onPayPayroll={handlePayPayroll}
            companyInfo={companyInfo}
            onAddIncome={() => {
              setActiveTab("finance");
              setViewState({
                type: "add",
                initialData: {
                  type: "income",
                  paymentMethod: "Dinheiro em espécie",
                  accountId: "conta_gestao_operacional",
                  date: new Date().toISOString().split("T")[0],
                },
              });
            }}
            onAddExpense={() => {
              setActiveTab("finance");
              setViewState({
                type: "add",
                initialData: {
                  type: "expense",
                  expenseType: "outros",
                  paymentMethod: "Dinheiro em espécie",
                  accountId: "conta_gestao_operacional",
                  date: new Date().toISOString().split("T")[0],
                },
              });
            }}
            onAiAnalysis={() => {
              setAiFinanceModalOpen(true);
            }}
          />
        );
      case "users":
        if (role !== "admin")
          return (
            <Dashboard
              equipment={equipment}
              clients={clients}
              companyInfo={companyInfo}
              userName={currentUserData?.name}
              stats={stats}
              stock={stock}
              widgets={dashboardWidgets}
              onUpdateWidgets={setDashboardWidgets}
              bankBalance={bankBalance}
              cutoffSettings={cutoffSettings}
              transactions={transactions}
              invoices={invoices}
              orders={orders}
              employees={employees}
              stockMovements={stockMovements}
              stockRequisitions={stockRequisitions}
              maintenanceContracts={maintenanceContracts}
              preventiveTasks={preventiveTasks}
              purchaseOrders={purchaseOrders}
              payrolls={payrolls}
              financialAccounts={financialAccounts}
              cashReconciliations={cashReconciliations}
              expenseBudgets={expenseBudgets}
              commissionEntries={commissionEntries}
              onNavigateTab={handleDashboardNavigate}
            />
          );
        return (
          <UsersList
            users={users}
            onEdit={(id) => setViewState({ type: "edit", id })}
            onAdd={() =>
              setViewState({
                type: "add",
                initialData: { role: "tecnico", status: "active" },
              })
            }
            onDelete={handleDelete}
          />
        );
      case "attendance":
        return (
          <AttendanceView
            employees={employees}
            attendance={attendance}
            serviceOrders={orders}
            serviceSchedules={serviceSchedules}
            geoLogs={geoLogs}
            leaveRequests={leaveRequests}
            workSchedules={workSchedules}
            onSave={(data) => {
              if (data.id) {
                handleUpdate(data.id, data);
              } else {
                handleSave(data);
              }
            }}
            onBack={() => setActiveTab("hr")}
            onExport={() => exportAttendanceToExcel(attendance, employees)}
          />
        );
      case "geo_attendance":
        return (
          <GeoTimeTrackingView
            currentUserData={currentUserData}
            darkMode={darkMode}
            serviceOrders={orders}
            serviceSchedules={serviceSchedules}
          />
        );
      case "zone_intelligence":
        return (
          <MarketZoneIntelligenceView
            currentUserData={currentUserData}
            darkMode={darkMode}
            serviceOrders={orders}
            clients={clients}
          />
        );
      case "procurement":
        return (
          <ProcurementView
            suppliers={suppliers}
            purchaseOrders={purchaseOrders}
            stock={stock}
            onlinePurchases={onlinePurchases}
            onAddSupplier={() =>
              setViewState({ type: "add", tab: "suppliers" })
            }
            onEditSupplier={(id) =>
              setViewState({ type: "edit", id, tab: "suppliers" })
            }
            onDeleteSupplier={(id) => handleDelete(id, "suppliers")}
            onAddOrder={() => setViewState({ type: "add", tab: "procurement" })}
            onUpdateOrderStatus={(id, status) => handleUpdate(id, { status })}
            onAddOnlinePurchase={() => setViewState({ type: "add", tab: "online_purchases" })}
            onEditOnlinePurchase={(id) => setViewState({ type: "edit", id, tab: "online_purchases" })}
            onDeleteOnlinePurchase={(id) => handleDelete(id, "online_purchases")}
          />
        );
      case "analytics":
        return (
          <AnalyticsView
            transactions={transactions}
            orders={orders}
            stock={stock}
            employees={employees}
            invoices={invoices}
            purchaseOrders={purchaseOrders}
            payrolls={payrolls}
            onDownloadDRE={(dre, cashFlow, tech) =>
              handleDownloadDREPDF(dre, cashFlow, tech, companyInfo)
            }
          />
        );
      case "hr":
        return (
          <HRView
            employees={employees}
            leaveRequests={leaveRequests}
            performanceReviews={performanceReviews}
            candidates={candidates}
            payrolls={payrolls}
            attendance={attendance}
            geoLogs={geoLogs}
            departments={departments}
            jobRoles={jobRoles}
            workSchedules={workSchedules}
            contracts={employeeContracts}
            trainings={hrTrainings}
            disciplinaryRecords={hrDisciplinaryRecords}
            advances={payrollAdvances}
            hrSettings={hrSettings}
            notifications={dbNotifications}
            companyInfo={companyInfo}
            orders={orders}
            stock={stock}
            invoices={invoices}
            transactions={transactions}
            serviceSchedules={serviceSchedules}
            toolAssignments={toolAssignments}
            commissionRules={commissionRules}
            commissionEntries={commissionEntries}
            branchId={currentBranchId}
            users={users}
            jobPostings={jobPostings}
            jobApplications={jobApplications}
            interviews={interviews}
            technicalTestTemplates={technicalTestTemplates}
            technicalAssessments={technicalAssessments}
            internships={internships}
            recruitmentCampaigns={recruitmentCampaigns}
            socialPublications={socialPublications}
            recruitmentNotificationTemplates={recruitmentNotificationTemplates}
            recruitmentCommunications={recruitmentCommunications}
            initialSubTab={
              viewState.type === "list"
                ? (viewState.initialData?.hrSubTab as any)
                : undefined
            }
            initialSubTabKey={
              viewState.type === "list"
                ? viewState.initialData?.hrSubTabKey
                : undefined
            }
            onUpdateLeave={handleUpdateLeave}
            onAddLeave={() =>
              setViewState({
                type: "add",
                tab: "hr",
                initialData: { hrType: "leave" },
              })
            }
            onEditLeave={(id) =>
              setViewState({
                type: "edit",
                id,
                tab: "hr",
                initialData: { hrType: "leave" },
              })
            }
            onDeleteLeave={(id) => handleDelete(id, "leaveRequests")}
            onAddReview={() =>
              setViewState({
                type: "add",
                tab: "hr",
                initialData: { hrType: "performance" },
              })
            }
            onEditReview={(id) =>
              setViewState({
                type: "edit",
                id,
                tab: "hr",
                initialData: { hrType: "performance" },
              })
            }
            onDeleteReview={(id) => handleDelete(id, "performanceReviews")}
            onAddCandidate={() =>
              setViewState({
                type: "add",
                tab: "hr",
                initialData: { hrType: "recruitment" },
              })
            }
            onEditCandidate={(id) =>
              setViewState({
                type: "edit",
                id,
                tab: "hr",
                initialData: { hrType: "recruitment" },
              })
            }
            onDeleteCandidate={(id) => handleDelete(id, "candidates")}
            onEmployeeDetail={(id) =>
              setViewState({ type: "detail", id, tab: "employees" })
            }
            onAddEmployee={() => {
              setViewState({ type: "add", tab: "employees" });
            }}
            onEditEmployee={(id) => {
              setViewState({ type: "edit", id, tab: "employees" });
            }}
            onDeleteEmployee={(id) => handleDelete(id, "employees")}
            onAttendance={() => {
              setActiveTab("attendance");
              setViewState({ type: "list" });
            }}
            onGeneratePayroll={(id) => {
              setActiveTab("payroll");
              setViewState({ type: "add", initialData: { employeeId: id } });
            }}
            onPreviewPayroll={setSelectedPayrollForPreview}
            onDownloadPayrollPDF={(p) => handleDownloadPayrollPDF(p, companyInfo)}
            onAiAnalysis={() => setAiHRModalOpen(true)}
            onImportEmployees={async (employeesList) => {
              try {
                for (const emp of employeesList) {
                  const cleanEmp = {
                    ...emp,
                    createdAt: new Date().toISOString(),
                    status: emp.status || "active",
                    branchId: currentBranchId || "",
                  };
                  const createdRef = await addDoc(collection(db, "employees"), cleanEmp);
                  await syncStaffDirectoryEntry(createdRef.id, cleanEmp);
                }
                showToast("Colaboradores importados com sucesso!", "success");
              } catch (error) {
                console.error("Error importing employees:", error);
                showToast("Erro ao importar colaboradores.", "error");
              }
            }}
            showToast={showToast}
          />
        );
      case "employee_portal":
        return (
          <EmployeePortalView
            currentUserData={currentUserData || user}
            employees={employees}
            payrolls={payrolls}
            attendance={attendance}
            leaveRequests={leaveRequests}
            performanceReviews={performanceReviews}
            trainings={hrTrainings}
            disciplinaryRecords={hrDisciplinaryRecords}
            commissionEntries={commissionEntries}
            workSchedules={workSchedules}
            serviceSchedules={serviceSchedules}
            serviceOrders={orders}
            hrSettings={hrSettings}
            onPreviewPayroll={setSelectedPayrollForPreview}
            onDownloadPayrollPDF={(p) => handleDownloadPayrollPDF(p, companyInfo)}
            onNavigateTab={(t) => {
              setActiveTab(t);
              setViewState({ type: "list" });
            }}
            showToast={showToast}
          />
        );
      case "my_leaves":
        return (
          <MyLeavesView
            leaveRequests={leaveRequests}
            schedules={serviceSchedules}
            serviceOrders={orders}
            showToast={showToast}
          />
        );
      case "occupational_health":
        return <OccupationalHealthView employees={employees} />;
      case "schedules":
        return (
          <SchedulesView
            schedules={serviceSchedules}
            employees={["admin", "gerente", "gestor", "rh"].includes(role) ? employees : mergedDirectoryEmployees}
            clients={clients}
            leaveRequests={leaveRequests}
            workBlocks={workBlocks}
            serviceOrders={orders}
            serviceTypeConfigs={serviceTypeConfigs}
            notifications={dbNotifications}
            currentUser={currentUserData}
            onConvertToOS={handleConvertScheduleToOS}
            onCancel={(id) => handleUpdate(id, { status: "cancelled" }, false, "serviceSchedules")}
            onUpdateSchedule={(id, updates) => handleUpdate(id, updates, false, "serviceSchedules")}
            onOpenOS={(osId) => {
              setActiveTab("os");
              setViewState({ type: "detail", id: osId });
            }}
            showToast={showToast}
          />
        );
      case "bookings":
        return (
          <BookingsView
            bookings={filteredBookings}
            schedules={serviceSchedules}
            darkMode={darkMode}
            onAdd={handleAddBooking}
            onUpdateStatus={handleUpdateBookingStatus}
            onDelete={handleDeleteBooking}
            onEdit={handleEditBooking}
            onEvolveToSchedule={handleEvolveBookingToSchedule}
            onNavigateToSchedules={() => setActiveTab("schedules")}
          />
        );
      case "pos":
        return (
          <POSView
            stock={stock}
            clients={clients}
            orders={orders}
            companyInfo={companyInfo}
            currentUser={currentUserData}
            posShifts={posShifts}
            onCheckout={handlePOSCheckout}
            onCheckoutOS={handleOSCheckout}
            onOpenShift={handleOpenShift}
            onCloseShift={handleCloseShift}
          />
        );
      case "audit":
      case "sync":
      case "notifications":
      case "settings":
        return (
          <SettingsView 
            darkMode={darkMode}
            onSetDarkMode={setDarkMode}
            showToast={showToast} 
            notificationConfigs={notificationConfigs}
            onUpdateNotification={(config) => handleUpdate(config.id, config, false, "notification_configs")}
            onDeleteNotification={(id) => handleDelete(id, "notification_configs")}
            onAddNotification={() => setViewState({ type: "add", tab: "notifications" })}
            auditLogs={auditLogs}
            onRestoreLog={handleRestoreLog}
            initialTab={
              (activeTab === "audit" ? "audit" :
              activeTab === "sync" ? "sync" :
              activeTab === "notifications" ? "notifications" :
              settingsSubTabOverride || "geral") as any
            }
          />
        );
      default:
        return (
          <Dashboard
            equipment={equipment}
            clients={clients}
            companyInfo={companyInfo}
            userName={currentUserData?.name}
            stats={stats}
            stock={stock}
            widgets={dashboardWidgets}
            onUpdateWidgets={setDashboardWidgets}
            bankBalance={bankBalance}
            cutoffSettings={cutoffSettings}
            transactions={transactions}
            invoices={invoices}
            orders={orders}
            employees={employees}
            stockMovements={stockMovements}
            stockRequisitions={stockRequisitions}
            maintenanceContracts={maintenanceContracts}
            preventiveTasks={preventiveTasks}
            purchaseOrders={purchaseOrders}
            payrolls={payrolls}
            financialAccounts={financialAccounts}
            cashReconciliations={cashReconciliations}
            expenseBudgets={expenseBudgets}
            commissionEntries={commissionEntries}
            onNavigateTab={handleDashboardNavigate}
          />
        );
    }
  };

  const handleRestoreLog = async (log: any) => {
    try {
      if (!log.oldValue || !log.oldValue.id) {
         showToast("Dados do documento em falta para restauro.", "error");
         return;
      }
      const collectionName = log.details.split(" ")[0] || log.module; // We can parse the collection name logically from where it's stored. 
      // Our `log.module` usually has the tab, which map roughly to collections, but `handleDelete` doesn't pass the collection name directly in `module`.
      // Actually `handleDelete` uses `collectionName` as the module parameter!
      // `await logAction("delete", collectionName as any, ...)` <- Ah, it DOES!
      
      const targetCollection = log.module;
      
      const docRef = doc(db, targetCollection, log.oldValue.id);
      await setDoc(docRef, { ...log.oldValue, updatedAt: serverTimestamp() });
      logAction("restore", targetCollection, `Registo restaurado da Lixeira: ${log.oldValue.name || log.oldValue.id}`, null, null, currentUserData?.name);
      
      showToast("Registo restaurado com sucesso!");
    } catch (e) {
      console.error(e);
      showToast("Erro ao restaurar o registo. Verifique se a coleção está correta.", "error");
    }
  };

  const renderContent = () => {
    if (viewState.type === "add" || viewState.type === "edit") {
      const currentTab = (viewState as any).tab || activeTab;
      const initialData =
        viewState.type === "edit"
          ? currentTab === "clients"
            ? clients.find((c) => c.id === viewState.id)
            : currentTab === "equipment"
              ? equipment.find((e) => e.id === viewState.id)
              : currentTab === "os"
                ? orders.find((o) => o.id === viewState.id || o.osNumber === viewState.id) ||
                  allOrders.find((o) => o.id === viewState.id || o.osNumber === viewState.id) ||
                  (resolvedExternalOrder &&
                  (resolvedExternalOrder.id === viewState.id || resolvedExternalOrder.osNumber === viewState.id)
                    ? resolvedExternalOrder
                    : null)
                : currentTab === "stock"
                  ? stock.find((s) => s.id === viewState.id)
                  : currentTab === "finance"
                    ? transactions.find((t) => t.id === viewState.id)
                    : currentTab === "invoices"
                      ? invoices.find((i) => i.id === viewState.id)
                      : currentTab === "online_purchases"
                        ? onlinePurchases.find((p) => p.id === viewState.id)
                        : currentTab === "employees"
                          ? employees.find((e) => e.id === viewState.id)
                          : currentTab === "suppliers"
                            ? suppliers.find((s) => s.id === viewState.id)
                            : currentTab === "procurement"
                              ? purchaseOrders.find(
                                  (o) => o.id === viewState.id,
                                )
                              : currentTab === "notifications"
                                ? notificationConfigs.find(
                                    (c) => c.id === viewState.id,
                                  )
                                : currentTab === "users"
                                  ? users.find((u) => u.uid === viewState.id)
                                  : currentTab === "hr"
                                    ? (() => {
                                        const hrType = (viewState as any).initialData?.hrType;
                                        if (hrType === "leave") {
                                          const found = leaveRequests.find((r) => r.id === viewState.id);
                                          return found ? { ...found, hrType: "leave" } : null;
                                        }
                                        if (hrType === "performance") {
                                          const found = performanceReviews.find((r) => r.id === viewState.id);
                                          return found ? { ...found, hrType: "performance" } : null;
                                        }
                                        if (hrType === "recruitment") {
                                          const found = candidates.find((c) => c.id === viewState.id);
                                          return found ? { ...found, hrType: "recruitment" } : null;
                                        }
                                        return null;
                                      })()
                                    : null
          : viewState.type === "add"
            ? viewState.initialData
            : null;

      if (currentTab === "employees") {
        return (
          <EmployeeForm
            employee={initialData as Employee}
            employees={employees}
            users={users}
            departments={departments}
            jobRoles={jobRoles}
            workSchedules={workSchedules}
            onSave={async (data, shouldGoBack = true) => {
              if (viewState.type === "edit") {
                await handleUpdate(viewState.id, data, shouldGoBack);
              } else {
                await handleSave(data, shouldGoBack);
              }
            }}
            onCancel={handleBack}
            onEditAfterCreate={(id) => setViewState({ type: "edit", id, tab: "employees" })}
          />
        );
      }

      return (
        <AddForm
          tab={currentTab}
          onBack={handleBack}
          onSave={
            viewState.type === "edit"
              ? (data) => handleUpdate((initialData as any)?.id || viewState.id, data)
              : handleSave
          }
          initialData={initialData}
          isEdit={viewState.type === "edit"}
        />
      );
    }

    if (viewState.type === "detail") {
      if (activeTab === "os") {
        const order =
          orders.find((o) => o.id === viewState.id || o.osNumber === viewState.id) ||
          allOrders.find((o) => o.id === viewState.id || o.osNumber === viewState.id) ||
          (resolvedExternalOrder &&
          (resolvedExternalOrder.id === viewState.id || resolvedExternalOrder.osNumber === viewState.id)
            ? resolvedExternalOrder
            : undefined);
        const client = order
          ? clients.find((c) => c.id === order.clientId) ||
            allClients.find((c) => c.id === order.clientId) ||
            (resolvedExternalClient && resolvedExternalClient.id === order.clientId
              ? resolvedExternalClient
              : undefined) ||
            ({
              id: order.clientId || `fallback_${order.id}`,
              name: order.clientName || "Cliente",
              phone: (order as any).clientPhone || "",
              whatsapp: (order as any).clientPhone || "",
              email: "",
              nif: "",
              province: "",
              neighborhood: "",
              address: "",
              clientType: "singular",
              companyId: order.companyId || "amatec",
              createdAt: order.createdAt || new Date().toISOString(),
            } as Client)
          : undefined;
        if (order && client)
          return (
            <OSDetail
              order={order}
              client={client}
              stock={stock}
              invoices={invoices}
              transactions={transactions}
              stockRequisitions={stockRequisitions}
              onBack={handleBack}
              onNavigate={navigateTo}
              onUpdate={(data) => handleUpdate(order.id, data)}
              onDelete={() => handleDelete(order.id)}
              onPrint={() => handlePrint(order, client)}
              onEdit={() => setViewState({ type: "edit", id: order.id })}
              onDownloadTechnicalReport={handleDownloadTechnicalReportFromOS}
              onDownloadInvoice={handleDownloadInvoiceFromOS}
              onDownloadProForma={(order, client) =>
                handleDownloadInvoiceFromOS(order, client, "Pro forma")
              }
              onDownloadPDF={(order, client) =>
                handleDownloadServiceOrderPDF(order, client, companyInfo, 'download', currentUserData?.role === "tecnico").catch(
                  console.error,
                )
              }
              onViewPDF={(order, client) => {
                setSelectedDocForPreview({ serviceOrder: order, client });
              }}
              onAiDiagnosis={(ord) => setAiDiagnosisOS(ord)}
              linkedSchedules={serviceSchedules.filter(
                (s) => s.serviceOrderId === order.id || (order.osNumber && s.osNumber === order.osNumber),
              )}
              onScheduleVisit={
                role === "tecnico"
                  ? undefined
                  : (ord) => {
                      setGlobalScheduleModal({
                        open: true,
                        origin: "ordem_servico",
                        client: clients.find((c) => c.id === ord.clientId) || null,
                        order: ord,
                      });
                    }
              }
            />
          );
        if (resolvingExternalOrder) {
          return (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-10 text-center border border-slate-100 dark:border-slate-800 shadow-sm">
              <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                A carregar Ordem de Serviço...
              </p>
            </div>
          );
        }
        return (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-10 text-center border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
            <p className="text-base font-bold text-slate-800 dark:text-white">
              Ordem de Serviço não encontrada.
            </p>
            <button
              onClick={handleBack}
              className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-colors"
            >
              Voltar às Ordens de Serviço
            </button>
          </div>
        );
      }
      if (activeTab === "clients") {
        const client = clients.find((c) => c.id === viewState.id);
        if (client)
          return (
            <ClientDetail
              client={client}
              orders={orders.filter((o) => o.clientId === client.id)}
              schedules={serviceSchedules.filter((s) => s.clientId === client.id)}
              equipment={equipment.filter((e) => e.clientId === client.id)}
              transactions={transactions.filter(
                (t) => t.clientId === client.id,
              )}
              onBack={handleBack}
              onNavigate={navigateTo}
              onUpdate={role === "tecnico" ? undefined : (data) => handleUpdate(client.id, data)}
              onDelete={role === "tecnico" ? undefined : () => handleDelete(client.id)}
              onEdit={role === "tecnico" ? undefined : () => setViewState({ type: "edit", id: client.id })}
              onScheduleService={
                role === "tecnico"
                  ? undefined
                  : (c) => {
                      setGlobalScheduleModal({
                        open: true,
                        origin: "clientes",
                        client: c,
                        order: null,
                      });
                    }
              }
            />
          );
      }
      if (activeTab === "equipment") {
        const equip = equipment.find((e) => e.id === viewState.id);
        const client = clients.find((c) => c.id === equip?.clientId);
        if (equip)
          return (
            <EquipmentDetail
              equipment={equip}
              client={client}
              orders={orders.filter((o) => o.equipmentId === equip.id)}
              reports={reports.filter(
                (r) =>
                  r.orderId &&
                  orders.find((o) => o.id === r.orderId)?.equipmentId ===
                    equip.id,
              )}
              maintenanceContracts={maintenanceContracts.filter((c) =>
                (c.equipmentIds || []).includes(equip.id),
              )}
              onBack={handleBack}
              onNavigate={navigateTo}
              onUpdate={(data) => handleUpdate(equip.id, data)}
              onDelete={() => handleDelete(equip.id)}
              onEdit={() => setViewState({ type: "edit", id: equip.id })}
            />
          );
      }
      if (activeTab === "employees" || (viewState as any).tab === "employees") {
        const emp = employees.find((e) => e.id === viewState.id);
        if (emp)
          return (
            <EmployeeDetailView
              employee={emp}
              employees={employees}
              users={users}
              departments={departments}
              jobRoles={jobRoles}
              workSchedules={workSchedules}
              contracts={employeeContracts}
              payrolls={payrolls}
              advances={payrollAdvances}
              attendance={attendance}
              leaveRequests={leaveRequests}
              performanceReviews={performanceReviews}
              trainings={hrTrainings}
              disciplinaryRecords={hrDisciplinaryRecords}
              commissionEntries={commissionEntries}
              orders={orders}
              serviceSchedules={serviceSchedules}
              hrSettings={hrSettings}
              onBack={handleBack}
              onEdit={(id) => setViewState({ type: "edit", id, tab: "employees" })}
              onGeneratePayroll={(id) => {
                setActiveTab("payroll");
                setViewState({ type: "add", initialData: { employeeId: id } });
              }}
              onPreviewPayroll={setSelectedPayrollForPreview}
              onDownloadPayrollPDF={(p) => handleDownloadPayrollPDF(p, companyInfo)}
              onOpenAttendance={() => {
                setActiveTab("attendance");
                setViewState({ type: "list" });
              }}
              onOpenOccupationalHealth={() => {
                setActiveTab("occupational_health");
                setViewState({ type: "list" });
              }}
              onOpenHRSubTab={(subTab) => {
                setActiveTab("hr");
                setViewState({
                  type: "list",
                  initialData: { hrSubTab: subTab, hrSubTabKey: Date.now() },
                });
              }}
              onUpdateStatus={async (id, updates) => {
                await handleUpdate(id, updates, false, "employees");
              }}
            />
          );
      }
    }

    return renderTabContent(activeTab);
  };

  return (
    <div
      className={`glass-workspace flex h-[100dvh] min-h-[360px] w-full font-sans overflow-hidden relative transition-colors duration-500 ${darkMode ? "dark text-white" : "text-slate-900"}`}
    >
      {systemTheme.applyToWorkspace && (
        <SystemThemeBackdrop theme={systemTheme} darkMode={darkMode} variant="workspace" />
      )}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        setViewState={setViewState}
        darkMode={darkMode}
        currentUserData={currentUserData}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isDesktop={isDesktop}
        pendingSchedulesCount={
          serviceSchedules.filter((s) => s.status === "pending").length
        }
        pendingCounts={{
          schedules: serviceSchedules.filter((s) => s.status === "pending").length,
          finance: transactions.filter((t) => t.status === "pending").length,
          hr: leaveRequests.filter((l) => l.status === "pending").length,
          bookings: filteredBookings.filter((b: any) => b.status === "pending" || b.status === "novo").length,
        }}
        branches={branches}
        activeBranchId={activeBranchId}
        onSelectBranch={(id: string | null) => setActiveBranchId(id || "all")}
        orders={allOrders}
        transactions={allTransactions}
        activeFinanceSubTab={
          financeSubTabOverride?.subTab === "executivo"
            ? financeSubTabOverride.hubView && financeSubTabOverride.hubView !== "resumo"
              ? `executivo:${financeSubTabOverride.hubView}`
              : "executivo"
            : financeSubTabOverride?.subTab
        }
        activeSettingsSubTab={settingsSubTabOverride || "geral"}
        onNavigateSubTab={(moduleId: string, subTab: string) => {
          if (moduleId === "finance") {
            if (subTab === "invoices" || subTab === "payroll") {
              setFinanceSubTabOverride(null);
              setActiveTab(subTab as Tab);
              setViewState({ type: "list" });
              return;
            }
            if (subTab === "executivo") {
              setFinanceSubTabOverride({ subTab: "executivo", hubView: "resumo" });
            } else if (subTab.startsWith("executivo:")) {
              const hv = subTab.split(":")[1] as any;
              setFinanceSubTabOverride({ subTab: "executivo", hubView: hv });
            } else {
              setFinanceSubTabOverride({ subTab: subTab as any });
            }
            setActiveTab("finance");
            setViewState({ type: "list" });
          } else if (moduleId === "hr") {
            setActiveTab("hr");
            setViewState({
              type: "list",
              initialData: { hrSubTab: subTab, hrSubTabKey: Date.now() },
            });
          } else if (moduleId === "settings") {
            setSettingsSubTabOverride(subTab);
            setActiveTab("settings");
            setViewState({ type: "list" });
          }
        }}
        onQuickAction={(action: "new_os" | "new_schedule" | "settings") => {
          if (action === "new_os") {
            setActiveTab("os");
            setViewState({ type: "add" });
          } else if (action === "new_schedule") {
            setGlobalScheduleModal({ open: true, origin: "agendamentos" });
          } else if (action === "settings") {
            setSettingsSubTabOverride("geral");
            setActiveTab("settings");
            setViewState({ type: "list" });
          }
        }}
      />

      <div className="relative z-10 flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          setViewState={setViewState}
          darkMode={darkMode}
          setDarkMode={setDarkMode}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          isOnline={isOnline}
          pendingInvoicesCount={pendingInvoicesCount}
          currentUserData={currentUserData}
          branches={branches}
          activeBranchId={activeBranchId}
          setActiveBranchId={setActiveBranchId}
          showNotificationsDropdown={showNotificationsDropdown}
          setShowNotificationsDropdown={setShowNotificationsDropdown}
          notificationsItems={notificationsItems}
          handleUpdate={handleUpdate}
          showToast={showToast}
          onDismissNotification={handleDismissNotification}
          onClearAllNotifications={handleClearAllNotifications}
        />

        {/* Main Content */}
        <main className="erp-workspace-main flex-1 min-w-0 overflow-y-auto overflow-x-hidden bg-transparent">
          <div
            className={`max-w-[1720px] mx-auto w-full p-3 sm:p-5 lg:p-6 pb-40 md:pb-32 ${
              systemTheme.showDesktopFooterDock ? "lg:pb-28" : "lg:pb-8"
            }`}
          >
            {quotaExceeded && (
              <div className="mb-6 p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 dark:bg-amber-500/5 backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-slate-800 dark:text-slate-200">
                <div className="flex gap-3 items-start">
                  <div className="shrink-0 w-10 h-10 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <AlertTriangle size={20} />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm">Modo Offline Ativo (Quota Excedida)</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xl">
                      Atingiu o limite diário de acessos gratuitos ao servidor Firebase. O aplicativo mudou automaticamente para o **Modo Offline Local** para garantir que continua a trabalhar. Todos os seus dados e alterações estão protegidos localmente e sincronizarão quando o limite for reposto.
                    </p>
                  </div>
                </div>
                <button
                  onClick={async () => {
                    try {
                      await enableNetwork(db);
                      localStorage.removeItem("quotaExceededMode");
                      setQuotaExceeded(false);
                      showToast("Ligação ao servidor restabelecida!", "success");
                    } catch (e: any) {
                      console.error("Error enabling network", e);
                      showToast("Não foi possível ligar ao servidor. Quota ainda excedida.", "error");
                    }
                  }}
                  className="shrink-0 px-4 py-2 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-md shadow-amber-600/20"
                >
                  Tentar Sincronizar
                </button>
              </div>
            )}
            <AnimatePresence initial={false}>
              <motion.div
                key={`${activeTab}-${viewState.type}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
              >
                <React.Suspense fallback={<DashboardSkeleton />}>
                  {renderContent()}
                </React.Suspense>
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {/* Animated Footer Dock (Customizable & System Theme Effect) */}
        {(() => {
          const effectiveMobileRole = (role || "tecnico").trim().toLowerCase();
          const dockItems: FooterDockItem[] = pinnedTabs
            .map((tabId) => {
              const tabInfo = ALL_TABS.find((t) => t.id === tabId);
              if (!tabInfo) return null;
              if (effectiveMobileRole === "tecnico") {
                const allowed = ["dashboard", "geo_attendance", "os", "schedules", "equipment", "stock", "internal_inventory", "clients", "my_leaves", "internal_documents", "official_documents", "occupational_health"];
                if (!allowed.includes(tabId)) return null;
              }
              if (tabId === "finance" && !can("manage_finance")) return null;
              if (tabId === "hr" && !(effectiveMobileRole === "admin" || effectiveMobileRole === "gerente" || effectiveMobileRole === "rh")) return null;
              if (tabId === "settings" && !(effectiveMobileRole === "admin" || effectiveMobileRole === "gerente")) return null;
              if (tabId === "users" && !can("manage_team")) return null;
              if (!tabInfo.roles.includes(effectiveMobileRole)) return null;

              return {
                id: tabId,
                label: tabInfo.label,
                icon: tabInfo.icon,
                onClick: () => {
                  setActiveTab(tabId as Tab);
                  setViewState({ type: "list" });
                },
              } as FooterDockItem;
            })
            .filter((item): item is FooterDockItem => item !== null);

          dockItems.push({
            id: "__menu__",
            label: "Menu",
            icon: <Menu size={20} />,
            onClick: () => setSidebarOpen(true),
          });

          return (
            <nav
              aria-label="Navegação rápida do rodapé"
              className={`${
                systemTheme.showDesktopFooterDock ? "fixed" : "lg:hidden fixed"
              } bottom-0 left-0 right-0 z-40 pointer-events-none pb-[calc(0.5rem+env(safe-area-inset-bottom,8px))]`}
            >
              <div className="pointer-events-auto">
                <AnimatedFooterDock
                  items={dockItems}
                  activeId={dockItems.some((item) => item.id === activeTab) ? activeTab : "__menu__"}
                  effect={systemTheme.footerEffect || "liquid-glass"}
                  accentColor={systemTheme.accentColor}
                  darkMode={darkMode}
                  layoutScope="erp-footer-dock"
                />
              </div>
            </nav>
          );
        })()}
      </div>

      {/* Payroll Preview Modal */}
      <AnimatePresence>
        {selectedPayrollForPreview && (
          <PayrollPreviewModal
            payroll={selectedPayrollForPreview}
            darkMode={darkMode}
            onClose={() => setSelectedPayrollForPreview(null)}
            onPrint={(p) => handleDownloadPayrollPDF(p, companyInfo)}
            onDelete={(id) => {
              handleDelete(id, "payrolls");
              setSelectedPayrollForPreview(null);
            }}
          />
        )}
      </AnimatePresence>
      {/* Purchase Modal */}
      <AnimatePresence>
        {purchaseModalOpen && (
          <PurchaseModal
            darkMode={darkMode}
            onClose={() => setPurchaseModalOpen(false)}
            onSave={handlePurchase}
          />
        )}
      </AnimatePresence>

      {/* Scrap to Parts Modal */}
      <AnimatePresence>
        {scrapToPartsModal && (
          <ScrapToPartsModal
            scrapItem={scrapToPartsModal}
            darkMode={darkMode}
            onClose={() => setScrapToPartsModal(null)}
            onSave={handleScrapToParts}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {stockAdjustModalItem && (
          <StockAdjustModal
            item={stockAdjustModalItem}
            onClose={() => setStockAdjustModalItem(null)}
            onSave={handleAdjustStock}
          />
        )}
      </AnimatePresence>
      
      <AnimatePresence>
        {stockHistoryModalItem && (
          <StockHistoryModal
            itemId={stockHistoryModalItem.id}
            itemName={stockHistoryModalItem.name}
            movements={stockMovements}
            onClose={() => setStockHistoryModalItem(null)}
          />
        )}
      </AnimatePresence>

      {/* Document Preview Modal */}
      <AnimatePresence>
        {selectedDocForPreview && (
          <DocumentPreviewModal
            invoice={selectedDocForPreview.invoice}
            serviceOrder={selectedDocForPreview.serviceOrder}
            client={selectedDocForPreview.client}
            companyInfo={companyInfo}
            darkMode={darkMode}
            onClose={() => setSelectedDocForPreview(null)}
            onDownload={() => {
              if (selectedDocForPreview.invoice) {
                handleDownloadInvoicePDF(
                  selectedDocForPreview.invoice,
                  selectedDocForPreview.client,
                  companyInfo
                ).catch(console.error);
              } else if (selectedDocForPreview.serviceOrder) {
                handleDownloadServiceOrderPDF(
                  selectedDocForPreview.serviceOrder,
                  selectedDocForPreview.client,
                  companyInfo,
                  'download',
                  currentUserData?.role === "tecnico"
                ).catch(console.error);
              }
            }}
            onPrint={() => {
              if (selectedDocForPreview.invoice) {
                handleDownloadInvoicePDF(
                  selectedDocForPreview.invoice,
                  selectedDocForPreview.client,
                  companyInfo,
                  "print"
                ).catch(console.error);
              } else if (selectedDocForPreview.serviceOrder) {
                handleDownloadServiceOrderPDF(
                  selectedDocForPreview.serviceOrder,
                  selectedDocForPreview.client,
                  companyInfo,
                  "print",
                  currentUserData?.role === "tecnico"
                ).catch(console.error);
              }
            }}
          />
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirm?.show && (
          <div key="delete-modal" className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteConfirm(null)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className={`relative w-full max-w-xs p-6 rounded-3xl shadow-2xl border transition-colors duration-300 ${darkMode ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100"}`}
            >
              <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertTriangle size={24} />
              </div>
              <h3
                className={`text-lg font-bold text-center mb-2 transition-colors ${darkMode ? "text-white" : "text-slate-900"}`}
              >
                Confirmar Eliminação
              </h3>
              <p
                className={`text-sm text-center mb-6 transition-colors ${darkMode ? "text-slate-400" : "text-slate-500"}`}
              >
                Tem certeza que deseja eliminar este registo? Esta ação não pode
                ser desfeita.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className={`flex-1 py-3 rounded-2xl font-bold text-sm transition-colors ${darkMode ? "bg-slate-700 text-slate-300 hover:bg-slate-600" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-bold text-sm transition-all shadow-lg shadow-red-200 dark:shadow-none"
                >
                  Eliminar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {toast &&
        typeof document !== "undefined" &&
        createPortal(
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            role="alert"
            aria-live="assertive"
            className={`fixed bottom-6 left-1/2 -translate-x-1/2 px-5 py-3 rounded-2xl shadow-2xl z-[99999] max-w-[calc(100vw-2rem)] flex items-center gap-3 pointer-events-auto border border-white/15 ${
              toast.type === "success"
                ? "bg-emerald-600 text-white"
                : toast.type === "warning"
                  ? "bg-amber-500 text-white"
                  : toast.type === "info"
                    ? "bg-blue-600 text-white"
                    : "bg-red-600 text-white"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle size={18} className="shrink-0" />
            ) : (
              <AlertCircle size={18} className="shrink-0" />
            )}
            <span className="text-sm font-medium leading-snug break-words">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Fechar aviso"
              className="shrink-0 p-1 rounded-lg hover:bg-black/20 transition-colors"
            >
              <X size={14} />
            </button>
          </motion.div>,
          document.body,
        )}

      {showDirectInvoiceModal && (
        <DirectInvoiceModal
          onClose={() => setShowDirectInvoiceModal(false)}
          companyInfo={companyInfo}
          onConfirm={async (invoice) => {
            try {
              const year = new Date().getFullYear();
              const invoiceTypeStr =
                invoice.type || invoice.invoiceType || "Fatura final";
              const { invoiceNo, sequence } = getInvoiceNextSequence(
                invoices,
                invoiceTypeStr,
                year,
                currentUserData?.companyName || companyInfo?.name,
              );

              // Get previous hash of the SAME series
              const previousInvoice = [...invoices]
                .reverse()
                .find((i) =>
                  (i.invoiceNumber || "").startsWith(invoiceNo.split("/")[0]),
                );
              const previousHash = previousInvoice?.hash || "";

              const securityData = await generateInvoiceSecurityData(
                invoice.date.split("T")[0],
                invoice.systemEntryDate || new Date().toISOString(),
                invoiceNo,
                invoice.totalAmount || invoice.netTotal || 0,
                previousHash,
              );

              const invoiceData = {
                ...invoice,
                ...securityData,
                companyId: companyInfo?.companyId || currentUserData?.companyId || "amatec",
                hashAnterior: previousHash,
                numeroSerie: invoiceNo.split("/")[0],
                invoiceNumber: invoiceNo,
                invoiceNo: invoiceNo,
                branchId: currentBranchId,
                companyName: companyInfo?.name || "",
                companyNif: companyInfo?.nif || "",
                companyAddress: companyInfo?.address || "",
                companyPhone: companyInfo?.phone || "",
                companyEmail: companyInfo?.email || "",
                companyIban: companyInfo?.iban || "",
                companyBankName: companyInfo?.bankName || "",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              };

              const docRef = await addDoc(
                collection(db, "invoices"),
                invoiceData,
              );
              
              if (invoiceData.status === "pago") {
                const invoiceShortId = docRef.id.slice(-6).toUpperCase();
                const pm = invoiceData.paymentMethod || "Transferência bancária";
                const targetAccountId = getAccountIdForPaymentMethod(pm);
                const transactionData: any = {
                  type: "income",
                  amount: invoiceData.netTotal || invoiceData.totalAmount || 0,
                  description: `Pagamento Fatura ${invoiceShortId} - ${invoiceData.clientName}`,
                  date: new Date().toISOString().split("T")[0],
                  category: "Fatura",
                  paymentMethod: pm,
                  accountId: targetAccountId,
                  invoiceId: docRef.id,
                  invoiceIdSource: "checkout",
                  paymentId: `pay_dir_inv_${docRef.id}`,
                  sourceType: "direct_invoice",
                  sourceId: docRef.id,
                  branchId: currentBranchId,
                };
                const result = await createIdempotentTransaction(db, transactionData);
                
                if (result.created) {
                  logAction(
                    "PAYMENT_RECEIVED",
                    "finance",
                    `Pagamento imediato recebido para a Fatura ${invoiceNo}`,
                    null,
                    transactionData,
                    currentUserData?.name || user?.displayName || user?.email
                  ).catch(() => {});
                }
              }
              
              await logAction(
                "CREATE_INVOICE",
                "invoices",
                `Emissão de fatura ${invoiceNo}`,
                null,
                invoiceData,
              );

              setShowDirectInvoiceModal(false);
              showToast("Fatura direta emitida com sucesso!", "success");
              return {
                invoiceId: docRef.id,
                invoiceNumber: invoiceNo,
                ...securityData,
              };
            } catch (error) {
              showToast("Erro ao emitir fatura direta", "error");
              handleAsyncError(error, OperationType.CREATE, "invoices");
              throw error;
            }
          }}
        />
      )}

      {showInvoiceModal && selectedOSForInvoice && (
        <InvoiceGenerationModal
          order={selectedOSForInvoice.order}
          client={selectedOSForInvoice.client}
          companyInfo={companyInfo}
          defaultType={selectedOSForInvoice.defaultType}
          onClose={() => setShowInvoiceModal(false)}
          onConfirm={async (invoice) => {
            try {
              const invoiceTypeStr =
                invoice.type || invoice.invoiceType || "Fatura final";
              const year = new Date().getFullYear();
              const companyName = currentUserData?.companyName || companyInfo?.name || "Ama Tec";
              const companyId = companyInfo?.companyId || currentUserData?.companyId || "amatec";

              const osDocRef = doc(db, "serviceOrders", selectedOSForInvoice.order.id);
              const newInvoiceDocRef = doc(collection(db, "invoices"));
              const transactionDocRef = doc(collection(db, "transactions"));

              const result = await runTransaction(db, async (t) => {
                // 1. LEITURA 1: Verificar atómicamente se a OS já foi faturada
                const osSnap = await t.get(osDocRef);
                if (!osSnap.exists()) {
                  throw new Error("Ordem de Serviço não encontrada.");
                }
                const osData = osSnap.data();
                if (osData.invoiced === true || osData.invoiceId) {
                  throw new Error(`Esta Ordem de Serviço já se encontra faturada (Fatura: ${osData.invoiceNumber || osData.invoiceId}).`);
                }

                // 2. LEITURA 2: Reservar sequência e obter lastHash oficial do Firestore
                const { sequence, invoiceNumber, prefix, seriesId, counterDocRef, previousHash } =
                  await reserveNextInvoiceNumberInTransaction(t, db, {
                    companyId,
                    companyName,
                    invoiceType: invoiceTypeStr,
                    year,
                  });

                // 3. COMPUTAR ASSINATURA FISCAL AGT
                const invoiceDateStr = (invoice.date || new Date().toISOString()).split("T")[0];
                const systemEntryDate = invoice.systemEntryDate || new Date().toISOString();
                const grossTotal = Number(invoice.totalAmount || invoice.netTotal || 0);

                const securityData = await generateInvoiceSecurityData(
                  invoiceDateStr,
                  systemEntryDate,
                  invoiceNumber,
                  grossTotal,
                  previousHash,
                );

                const invoiceData = {
                  ...invoice,
                  id: newInvoiceDocRef.id,
                  invoiceNo: invoiceNumber,
                  invoiceNumber: invoiceNumber,
                  sequenceNumber: sequence,
                  series: `${prefix} ${year}`,
                  seriesId,
                  serviceOrderId: selectedOSForInvoice.order.id,
                  osId: selectedOSForInvoice.order.id,
                  companyId,
                  branchId: currentBranchId || "",
                  companyName: companyInfo?.name || "",
                  companyNif: companyInfo?.nif || "",
                  companyAddress: companyInfo?.address || "",
                  companyPhone: companyInfo?.phone || "",
                  companyEmail: companyInfo?.email || "",
                  companyIban: companyInfo?.iban || "",
                  companyBankName: companyInfo?.bankName || "",
                  ...securityData,
                  hashAnterior: previousHash,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                  createdBy: currentUserData?.name || user?.displayName || "Utilizador",
                  createdByUid: currentUserData?.uid || user?.uid || "",
                };

                // 4. ESCRITA 1: Atualizar contador de série e último hash
                t.set(
                  counterDocRef,
                  {
                    companyId,
                    seriesId,
                    prefix,
                    year,
                    currentSequence: sequence,
                    lastHash: securityData.hash,
                    lastInvoiceNumber: invoiceNumber,
                    updatedAt: new Date().toISOString(),
                  },
                  { merge: true }
                );

                // 5. ESCRITA 2: Gravar documento da fatura
                t.set(newInvoiceDocRef, invoiceData);

                // 6. ESCRITA 3: Trancar Ordem de Serviço
                t.update(osDocRef, {
                  invoiced: true,
                  invoiceId: newInvoiceDocRef.id,
                  invoiceNumber: invoiceNumber,
                  invoicedAt: new Date().toISOString(),
                });

                // 7. ESCRITA 4 (PASSO 6 DO PLANO): Se nascer paga, registar transação financeira
                if (invoiceData.status === "pago" || invoiceData.paymentStatus === "pago") {
                  const pm = invoiceData.paymentMethod || "Transferência bancária";
                  const targetAccountId = getAccountIdForPaymentMethod(pm);
                  const transactionData = {
                    id: transactionDocRef.id,
                    type: "income",
                    category: "Serviços",
                    amount: grossTotal,
                    description: `Pagamento Fatura ${invoiceNumber} - OS #${selectedOSForInvoice.order.id.slice(-6)}`,
                    date: invoiceDateStr,
                    status: "completed",
                    paymentMethod: pm,
                    clientId: invoiceData.clientId || selectedOSForInvoice.client?.id || "",
                    invoiceId: newInvoiceDocRef.id,
                    invoiceNumber: invoiceNumber,
                    refInvoiceId: newInvoiceDocRef.id,
                    serviceOrderId: selectedOSForInvoice.order.id,
                    osId: selectedOSForInvoice.order.id,
                    accountId: targetAccountId,
                    branchId: currentBranchId || "",
                    createdAt: new Date().toISOString(),
                  };
                  t.set(transactionDocRef, transactionData);
                }

                return { invoiceData, invoiceNumber, securityData };
              });

              await logAction(
                "CREATE_INVOICE",
                "invoices",
                `Emissão de fatura ${result.invoiceNumber} a partir de OS #${selectedOSForInvoice.order.id}`,
                null,
                result.invoiceData,
                currentUserData?.name
              );

              setShowInvoiceModal(false);
              showToast("Fatura gerada com sucesso!");
              return {
                invoiceId: newInvoiceDocRef.id,
                invoiceNumber: result.invoiceNumber,
                ...result.securityData,
              };
            } catch (error) {
              console.error("Erro ao emitir fatura de OS:", error);
              showToast(error instanceof Error ? error.message : "Erro ao emitir fatura de OS", "error");
              handleAsyncError(error, OperationType.CREATE, "invoices");
              throw error;
            }
          }}
        />
      )}

      {aiDiagnosisOS && (
        <AiDiagnosticModal
          order={aiDiagnosisOS}
          onClose={() => setAiDiagnosisOS(null)}
          onApplyDiagnosis={async (diagnosisText) => {
            try {
              await handleUpdate(aiDiagnosisOS.id, { technicalDiagnosis: diagnosisText });
              showToast("Diagnóstico IA aplicado com sucesso à Ordem de Serviço!", "success");
            } catch (err) {
              console.error("Erro ao aplicar diagnóstico à OS:", err);
              showToast("Falha ao salvar diagnóstico na OS", "error");
            }
          }}
        />
      )}

      {aiFinanceModalOpen && (
        <AiFinanceModal
          transactions={transactions}
          invoices={invoices}
          stats={stats}
          onClose={() => setAiFinanceModalOpen(false)}
        />
      )}

      {aiManagerModalOpen && (
        <AiManagerModal
          bankBalance={bankBalance}
          stats={stats}
          onClose={() => setAiManagerModalOpen(false)}
        />
      )}

      {aiHRModalOpen && (
        <AiHRModal
          employees={employees}
          performanceReviews={performanceReviews}
          leaveRequests={leaveRequests}
          attendance={attendance}
          payrolls={payrolls}
          trainings={hrTrainings}
          disciplinaryRecords={hrDisciplinaryRecords}
          onClose={() => setAiHRModalOpen(false)}
        />
      )}

      {showReportModal && selectedOSForReport && (
        <TechnicalReportModal
          order={selectedOSForReport.order}
          client={selectedOSForReport.client}
          onClose={() => setShowReportModal(false)}
          onConfirm={(report) => {
            setReports([...reports, report]);
            handleDownloadTechnicalReportPDF(report, companyInfo).catch(
              console.error,
            );
            setShowReportModal(false);
          }}
        />
      )}

      {showCreditDebitModal && selectedInvoiceForNote && (
        <CreditDebitNoteModal
          invoice={selectedInvoiceForNote}
          type={noteType}
          onClose={() => setShowCreditDebitModal(false)}
          onConfirm={async (note) => {
            try {
              const year = new Date().getFullYear();
              const invoiceTypeStr =
                note.type || note.invoiceType || "Nota de Crédito";
              const { invoiceNo, sequence } = getInvoiceNextSequence(
                invoices,
                invoiceTypeStr,
                year,
                currentUserData?.companyName || companyInfo?.name,
              );

              // Get previous hash of the SAME series
              const previousInvoice = [...invoices]
                .reverse()
                .find((i) =>
                  (i.invoiceNumber || "").startsWith(invoiceNo.split("/")[0]),
                );
              const previousHash = previousInvoice?.hash || "";

              const securityData = await generateInvoiceSecurityData(
                note.date.split("T")[0],
                note.systemEntryDate || new Date().toISOString(),
                invoiceNo,
                note.totalAmount || note.netTotal || 0,
                previousHash,
              );

              const { id: _dropNoteId, ...notePayload } = note as any;
              const finalNote = {
                ...notePayload,
                ...securityData,
                type: invoiceTypeStr,
                invoiceType: invoiceTypeStr,
                companyId: companyInfo?.companyId || currentUserData?.companyId || "amatec",
                hashAnterior: previousHash,
                numeroSerie: invoiceNo.split("/")[0],
                invoiceNumber: invoiceNo,
                invoiceNo: invoiceNo,
                branchId: currentBranchId,
                companyName: companyInfo?.name || "",
                companyNif: companyInfo?.nif || "",
                companyAddress: companyInfo?.address || "",
                companyPhone: companyInfo?.phone || "",
                companyEmail: companyInfo?.email || "",
                companyIban: companyInfo?.iban || "",
                companyBankName: companyInfo?.bankName || "",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              };

              await addDoc(collection(db, "invoices"), finalNote);
              await logAction(
                "CREATE_NOTE",
                "invoices",
                `Emissão de ${invoiceNo}`,
                null,
                finalNote,
              );

              showToast(`${noteType} emitida com sucesso!`);
              handleDownloadInvoicePDF(
                finalNote,
                clients.find((c) => c.id === note.clientId),
                companyInfo,
              ).catch(console.error);
              setShowCreditDebitModal(false);
            } catch (error) {
              showToast(`Erro ao emitir ${noteType}`, "error");
              handleAsyncError(error, OperationType.CREATE, "invoices");
              throw error;
            }
          }}
        />
      )}

      {convertingProforma && (
        <ConvertProformaModal
          proforma={convertingProforma}
          companyInfo={companyInfo}
          onClose={() => setConvertingProforma(null)}
          onConfirm={async (customReason) => {
            try {
              const res = await convertProformaToFinalInvoice({
                db,
                proformaId: convertingProforma.id,
                invoices,
                user: currentUserData || user,
                companyInfo,
                currentBranchId,
                customReason,
              });

              showToast(
                `Fatura Final ${res.invoiceNumber} emitida com sucesso! (Substituição da Pro Forma)`,
                "success"
              );

              await logAction(
                "CONVERT_PROFORMA",
                "invoices",
                `Pró-Forma ${convertingProforma.invoiceNumber || convertingProforma.id} convertida na Fatura Final ${res.invoiceNumber}`,
                convertingProforma,
                res.finalInvoice,
                currentUserData?.name || user?.displayName || user?.email
              ).catch(() => {});

              setConvertingProforma(null);

              // Descarregar automaticamente o PDF da nova fatura final emitida
              handleDownloadInvoicePDF(
                res.finalInvoice,
                clients.find((c) => c.id === convertingProforma.clientId),
                companyInfo
              ).catch(console.error);
            } catch (err: any) {
              console.error(err);
              showToast(err.message || "Erro ao converter Pro Forma", "error");
              throw err;
            }
          }}
        />
      )}

      {showLeadModal && (
        <LeadModal
          lead={selectedLead}
          darkMode={darkMode}
          onClose={() => setShowLeadModal(false)}
          onSave={async (leadData) => {
            if (selectedLead) {
              await handleUpdate(selectedLead.id, leadData, false, "leads");
            } else {
              const viewStateTabOld = (viewState as any).tab;
              setViewState({ type: "list", tab: "leads" } as any);
              await handleSave({ ...leadData }, false);
              setViewState({ type: "list", tab: viewStateTabOld } as any);
            }
            setShowLeadModal(false);
          }}
        />
      )}

      {viewLeadModal && (
        <LeadDetailModal
          lead={viewLeadModal}
          onClose={() => setViewLeadModal(null)}
          onUpdate={async (data) => {
            await handleUpdate(viewLeadModal.id, data, false, "leads");
            setViewLeadModal({ ...viewLeadModal, ...data });
          }}
          currentUserName={currentUserData?.name || "Sistema"}
        />
      )}

      {globalScheduleModal.open && (
        <ScheduleFormModal
          isOpen={globalScheduleModal.open}
          onClose={() => setGlobalScheduleModal({ open: false, origin: "agendamentos", client: null, order: null })}
          origin={globalScheduleModal.origin}
          operator={{
            uid: currentUserData?.uid || user?.uid || "system",
            name: currentUserData?.name || user?.displayName || user?.email || "Operador",
            email: currentUserData?.email || user?.email || undefined,
            role: (currentUserData?.role || "atendente") as UserRole,
            companyId: currentUserData?.companyId || "amatec",
            branchId: currentBranchId || null,
          }}
          clients={allClients}
          employees={employees}
          schedules={allServiceSchedules}
          leaveRequests={leaveRequests}
          workBlocks={workBlocks}
          serviceOrders={orders}
          serviceTypeConfigs={serviceTypeConfigs}
          initialClient={globalScheduleModal.client}
          initialOrder={globalScheduleModal.order}
          onSaved={(saved) => {
            showToast(`Agendamento ${saved.scheduleNumber || ""} criado com sucesso!`, "success");
            setGlobalScheduleModal({ open: false, origin: "agendamentos", client: null, order: null });
          }}
          showToast={showToast}
        />
      )}

      {/* PWA Update & Offline Banners */}
      <OfflineIndicator />
      <PwaUpdateToast />
    </div>
  );
}

export default App;
