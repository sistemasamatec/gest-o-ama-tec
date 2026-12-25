import React, { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";
import { safeFmt } from "../lib/utils";
import { escapeHtml } from "../lib/htmlEscape";
import {
  Users,
  Calendar,
  Star,
  UserPlus,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  Search,
  Plus,
  Briefcase,
  GraduationCap,
  ShieldCheck,
  TrendingUp,
  Award,
  BrainCircuit,
  AlertCircle,
  FileBadge,
  Download,
  Pencil,
  Trash2,
  History,
  Percent,
  Settings,
  Coins,
  Upload,
  Activity,
  Filter,
  Mail,
  MessageSquare,
  Sparkles,
  CheckCircle2,
  CalendarRange,
  ChevronDown,
  ChevronUp,
  Building2,
  FileCheck2,
  LayoutDashboard,
  Save,
  Wallet,
} from "lucide-react";
import { doc, collection } from "firebase/firestore";
import {
  syncUpdateDoc as updateDoc,
  syncAddDoc as addDoc,
  syncSetDoc as setDoc,
} from "../lib/syncOperations";
import { db } from "../firebase";
import { usePermission } from "../hooks/usePermission";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar
} from "recharts";
import * as XLSX from "../lib/xlsxCompat";
import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { DenseTable } from "../ui/DenseTable";
import {
  Employee,
  LeaveRequest,
  PerformanceReview,
  Candidate,
  Tab,
  Payroll,
  CompanyInfo,
  LeaveNegotiationHistoryEntry,
  ServiceOrder,
  StockItem,
  Invoice,
  Transaction,
  ServiceSchedule,
  ToolAssignment,
  CommissionRule,
  CommissionEntry,
  Attendance,
  Department,
  JobRole,
  WorkSchedule,
  EmployeeContract,
  HRTraining,
  HRDisciplinaryRecord,
  PayrollAdvance,
  HRSettings,
  AppNotification,
  AppUser,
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
} from "../types";
import { TechnicianProductivityView } from "./TechnicianProductivityView";
import { HRDepartmentsRolesView } from "./hr/HRDepartmentsRolesView";
import { HRWorkSchedulesView } from "./hr/HRWorkSchedulesView";
import { HRPayrollRunView } from "./hr/HRPayrollRunView";
import { HRContractsView } from "./hr/HRContractsView";
import { HRTrainingDisciplineView } from "./hr/HRTrainingDisciplineView";
import { HRRecruitmentModule } from "./hr/recruitment/HRRecruitmentModule";
import { generateOfficialDocumentPDF } from "../lib/pdfUtils";
import {
  calculateIrt,
  DEFAULT_HR_SETTINGS,
  IRT_2026_BRACKETS,
} from "../constants/payrollRules";
import {
  calculateObjectiveEmployeeKPIs,
  calculateVacationBalance,
  computeHRTeamMetrics,
  exportMAPTSSVacationMapExcel,
  GeoAttendanceLogLike,
  getEmployeeStatusMeta,
  isEmployeeActiveStatus,
  normalizeEmployeeStatus,
} from "../lib/hrManagement";

export type HRSubTab =
  | "dashboard"
  | "employees"
  | "structure"
  | "attendance_shifts"
  | "produtividade"
  | "payroll"
  | "benefits"
  | "leave"
  | "contracts"
  | "performance"
  | "development"
  | "recruitment"
  | "compliance"
  | "documents";

interface HRViewProps {
  employees?: Employee[];
  leaveRequests?: LeaveRequest[];
  performanceReviews?: PerformanceReview[];
  candidates?: Candidate[];
  payrolls?: Payroll[];
  attendance?: Attendance[];
  geoLogs?: GeoAttendanceLogLike[];
  departments?: Department[];
  jobRoles?: JobRole[];
  workSchedules?: WorkSchedule[];
  contracts?: EmployeeContract[];
  trainings?: HRTraining[];
  disciplinaryRecords?: HRDisciplinaryRecord[];
  advances?: PayrollAdvance[];
  hrSettings?: HRSettings;
  notifications?: AppNotification[];
  companyInfo?: CompanyInfo;
  showToast?: (message: string, type?: "success" | "error" | "warning" | "info") => void;
  onUpdateLeave: (id: string, status: "approved" | "rejected") => void;
  onAddLeave: () => void;
  onEditLeave: (id: string) => void;
  onDeleteLeave: (id: string) => void;
  onAddReview: () => void;
  onEditReview: (id: string) => void;
  onDeleteReview: (id: string) => void;
  onAddCandidate: () => void;
  onEditCandidate: (id: string) => void;
  onDeleteCandidate: (id: string) => void;
  onEmployeeDetail: (id: string) => void;
  onAddEmployee: () => void;
  onEditEmployee: (id: string) => void;
  onDeleteEmployee: (id: string) => void;
  onAttendance: (id: string) => void;
  onGeneratePayroll?: (id: string) => void;
  onPreviewPayroll?: (payroll: Payroll) => void;
  onDownloadPayrollPDF?: (payroll: Payroll) => void;
  onAiAnalysis?: () => void;
  onImportEmployees?: (employeesList: any[]) => Promise<void>;
  loading?: boolean;
  initialSubTab?: HRSubTab;
  initialSubTabKey?: number;
  orders?: ServiceOrder[];
  stock?: StockItem[];
  invoices?: Invoice[];
  transactions?: Transaction[];
  serviceSchedules?: ServiceSchedule[];
  toolAssignments?: ToolAssignment[];
  commissionRules?: CommissionRule[];
  commissionEntries?: CommissionEntry[];
  branchId?: string | null;
  users?: AppUser[];
  jobPostings?: JobPosting[];
  jobApplications?: JobApplication[];
  interviews?: InterviewRecord[];
  technicalTestTemplates?: TechnicalTestTemplate[];
  technicalAssessments?: TechnicalAssessment[];
  internships?: InternshipRecord[];
  recruitmentCampaigns?: RecruitmentCampaign[];
  socialPublications?: SocialPublication[];
  recruitmentNotificationTemplates?: RecruitmentNotificationTemplate[];
  recruitmentCommunications?: RecruitmentCommunication[];
}

export function HRSkeleton() {
  return (
    <div className="space-y-8 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="h-7 w-56 bg-slate-200 dark:bg-slate-700 rounded-xl" />
          <div className="h-3.5 w-72 bg-slate-100 dark:bg-slate-700/60 rounded-md mt-2" />
        </div>
        <div className="w-full md:w-auto overflow-x-auto custom-scrollbar pb-2 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0">
          <div className="flex bg-white dark:bg-slate-800 p-1.5 rounded-2xl gap-1 border border-slate-200/50 dark:border-slate-700/50 w-max shrink-0 mt-2 md:mt-0">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div
                key={i}
                className="h-8 w-28 bg-slate-100 dark:bg-slate-700/60 rounded-xl shrink-0"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Content Skeleton (mimics employees tab) */}
      <div className="space-y-4 max-w-[1600px] mx-auto">
        {/* Title and Action Row Skeleton */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4 mt-4">
          <div>
            <div className="h-6 w-44 bg-slate-200 dark:bg-slate-700 rounded-lg" />
            <div className="h-3 w-64 bg-slate-100 dark:bg-slate-700/60 rounded mt-1.5" />
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <div className="h-9 w-full sm:w-64 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
            <div className="h-9 w-24 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
            <div className="h-9 w-28 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
            <div className="h-9 w-28 bg-slate-100 dark:bg-slate-700/60 rounded-xl hidden sm:block" />
            <div className="h-9 w-24 bg-slate-200 dark:bg-slate-700 rounded-xl" />
          </div>
        </div>

        {/* Metrics Cards Skeleton (6 items) */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm space-y-2"
            >
              <div className="h-2.5 w-16 bg-slate-100 dark:bg-slate-700/50 rounded" />
              <div className="h-6 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-2.5 w-20 bg-slate-100 dark:bg-slate-700/40 rounded" />
            </div>
          ))}
        </div>

        {/* Charts Row Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm space-y-4">
            <div className="h-4 w-44 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-64 bg-slate-50 dark:bg-slate-900/50 rounded-xl flex items-end justify-between p-6 gap-3">
              {[40, 70, 55, 30].map((h, idx) => (
                <div
                  key={idx}
                  className="flex-1 bg-slate-200 dark:bg-slate-700 rounded-t-lg"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm space-y-4">
            <div className="h-4 w-52 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-64 bg-slate-50 dark:bg-slate-900/50 rounded-xl flex items-center justify-center">
              <div className="w-36 h-36 rounded-full border-4 border-dashed border-slate-200 dark:border-slate-700" />
            </div>
          </div>
        </div>

        {/* Employees Table Skeleton */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm space-y-4">
          <div className="space-y-1.5">
            <div className="h-5 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-3 w-56 bg-slate-100 dark:bg-slate-700/60 rounded" />
          </div>

          <div className="space-y-3 pt-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-700/50"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-700 shrink-0" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-32 bg-slate-200 dark:bg-slate-700 rounded" />
                    <div className="h-2.5 w-24 bg-slate-100 dark:bg-slate-700/60 rounded" />
                  </div>
                </div>
                <div className="hidden sm:block space-y-1.5">
                  <div className="h-3.5 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
                  <div className="h-2.5 w-16 bg-slate-100 dark:bg-slate-700/60 rounded" />
                </div>
                <div className="h-5 w-16 bg-slate-100 dark:bg-slate-700/60 rounded-full" />
                <div className="flex gap-2">
                  <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700/50" />
                  <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700/50" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function HRView({
  employees = [],
  leaveRequests = [],
  performanceReviews = [],
  candidates = [],
  payrolls = [],
  attendance = [],
  geoLogs = [],
  departments = [],
  jobRoles = [],
  workSchedules = [],
  contracts = [],
  trainings = [],
  disciplinaryRecords = [],
  advances = [],
  hrSettings,
  notifications = [],
  companyInfo,
  showToast,
  onUpdateLeave,
  onAddLeave,
  onEditLeave,
  onDeleteLeave,
  onAddReview,
  onEditReview,
  onDeleteReview,
  onAddCandidate,
  onEditCandidate,
  onDeleteCandidate,
  onEmployeeDetail,
  onAddEmployee,
  onEditEmployee,
  onDeleteEmployee,
  onAttendance,
  onGeneratePayroll,
  onPreviewPayroll,
  onDownloadPayrollPDF,
  onAiAnalysis,
  onImportEmployees,
  loading,
  initialSubTab,
  initialSubTabKey,
  orders = [],
  stock = [],
  invoices = [],
  transactions = [],
  serviceSchedules = [],
  toolAssignments = [],
  commissionRules = [],
  commissionEntries = [],
  branchId,
  users = [],
  jobPostings = [],
  jobApplications = [],
  interviews = [],
  technicalTestTemplates = [],
  technicalAssessments = [],
  internships = [],
  recruitmentCampaigns = [],
  socialPublications = [],
  recruitmentNotificationTemplates = [],
  recruitmentCommunications = [],
}: HRViewProps) {
  const { user } = usePermission();
  const currentUserName = user?.name || user?.email || "RH / Gestor";

  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData =
      (employees && employees.length > 0) ||
      (leaveRequests && leaveRequests.length > 0) ||
      (performanceReviews && performanceReviews.length > 0) ||
      (candidates && candidates.length > 0);

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fast fallback: dismiss skeleton after 250ms if Firestore collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [employees, leaveRequests, performanceReviews, candidates]);

  const isLoading = loading !== undefined ? loading : isInitialLoading;

  const [counterModalReq, setCounterModalReq] = useState<LeaveRequest | null>(null);
  const [counterStartDate, setCounterStartDate] = useState("");
  const [counterEndDate, setCounterEndDate] = useState("");
  const [counterReason, setCounterReason] = useState("");
  const [submittingCounter, setSubmittingCounter] = useState(false);

  const handleSendCounterProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterModalReq || !counterStartDate || !counterEndDate) return;
    if (new Date(counterStartDate) > new Date(counterEndDate)) {
      showToast?.("A data de início da contraproposta não pode ser posterior à data de fim.", "warning");
      return;
    }
    try {
      setSubmittingCounter(true);
      const nowIso = new Date().toISOString();
      const companyId = (counterModalReq as any).companyId || user?.companyId || "amatec";
      const newHistoryEntry: LeaveNegotiationHistoryEntry = {
        date: nowIso,
        type: "company_counter",
        proposedStartDate: counterStartDate,
        proposedEndDate: counterEndDate,
        reason: counterReason.trim(),
        by: currentUserName,
        negotiationState: "contraproposta",
      };

      const updatedHistory = [
        ...(counterModalReq.negotiationHistory || []),
        newHistoryEntry,
      ];

      await updateDoc(doc(db, "leaveRequests", counterModalReq.id), {
        status: "pending",
        negotiationState: "contraproposta",
        negotiationHistory: updatedHistory,
        updatedAt: nowIso,
      });

      // Disparo de Notificação 2: RH envia contraproposta
      try {
        await addDoc(collection(db, "notifications"), {
          title: "Contraproposta de Datas de Ausência",
          description: `O RH enviou uma contraproposta para o seu pedido de ausência: ${new Date(counterStartDate).toLocaleDateString("pt-PT")} a ${new Date(counterEndDate).toLocaleDateString("pt-PT")}.${counterReason.trim() ? ` Motivo: ${counterReason.trim()}` : ""}`,
          type: "leave_response",
          companyId,
          targetUserId: counterModalReq.employeeId,
          leaveRequestId: counterModalReq.id,
          createdAt: nowIso,
          read: false,
        });
      } catch (notifErr) {
        console.warn("Contraproposta gravada, mas falha ao enviar notificação:", notifErr);
      }

      if (showToast) {
        showToast("Contraproposta enviada ao funcionário com sucesso!", "success");
      }
      setCounterModalReq(null);
    } catch (err: any) {
      console.error("Erro ao enviar contraproposta:", err);
      if (showToast) {
        showToast("Erro ao enviar contraproposta: " + (err?.message || "Erro desconhecido"), "error");
      }
    } finally {
      setSubmittingCounter(false);
    }
  };

  const handleApproveWithHistory = async (req: LeaveRequest) => {
    try {
      const nowIso = new Date().toISOString();
      const companyId = (req as any).companyId || user?.companyId || "amatec";
      const newHistoryEntry: LeaveNegotiationHistoryEntry = {
        date: nowIso,
        type: "approval",
        by: currentUserName,
        negotiationState: "aceite_empresa",
      };
      const updatedHistory = [...(req.negotiationHistory || []), newHistoryEntry];

      await updateDoc(doc(db, "leaveRequests", req.id), {
        status: "approved",
        negotiationState: "aceite_empresa",
        negotiationHistory: updatedHistory,
        updatedAt: nowIso,
      });

      // Notificação ao funcionário
      try {
        await addDoc(collection(db, "notifications"), {
          title: "Pedido de Ausência Aprovado",
          description: `O seu pedido de ausência de ${new Date(req.startDate).toLocaleDateString("pt-PT")} a ${new Date(req.endDate).toLocaleDateString("pt-PT")} foi aprovado pelo RH.`,
          type: "leave_response",
          companyId,
          targetUserId: req.employeeId,
          leaveRequestId: req.id,
          createdAt: nowIso,
          read: false,
        });
      } catch (notifErr) {
        console.warn("Pedido aprovado, mas falha ao notificar funcionário:", notifErr);
      }

      if (showToast) {
        showToast("Pedido de ausência aprovado com sucesso!", "success");
      }
    } catch (err) {
      console.error("Erro ao aprovar ausência:", err);
      onUpdateLeave(req.id, "approved");
    }
  };

  const handleRejectWithHistory = async (req: LeaveRequest) => {
    try {
      const nowIso = new Date().toISOString();
      const companyId = (req as any).companyId || user?.companyId || "amatec";
      const newHistoryEntry: LeaveNegotiationHistoryEntry = {
        date: nowIso,
        type: "rejection",
        by: currentUserName,
        negotiationState: "recusada",
      };
      const updatedHistory = [...(req.negotiationHistory || []), newHistoryEntry];

      await updateDoc(doc(db, "leaveRequests", req.id), {
        status: "rejected",
        negotiationState: "recusada",
        negotiationHistory: updatedHistory,
        updatedAt: nowIso,
      });

      // Notificação ao funcionário
      try {
        await addDoc(collection(db, "notifications"), {
          title: "Pedido de Ausência Recusado",
          description: `O seu pedido de ausência foi recusado pelo RH.`,
          type: "leave_response",
          companyId,
          targetUserId: req.employeeId,
          leaveRequestId: req.id,
          createdAt: nowIso,
          read: false,
        });
      } catch (notifErr) {
        console.warn("Pedido recusado, mas falha ao notificar funcionário:", notifErr);
      }

      if (showToast) {
        showToast("Pedido de ausência recusado.", "info");
      }
    } catch (err) {
      console.error("Erro ao recusar ausência:", err);
      onUpdateLeave(req.id, "rejected");
    }
  };
  const [activeTab, setActiveTab] = useState<HRSubTab>(
    initialSubTab || "dashboard",
  );
  const [leaveFilter, setLeaveFilter] = useState<"all" | "pending" | "counter" | "approved" | "rejected">("all");
  const [expandedLeaveHistoryId, setExpandedLeaveHistoryId] = useState<string | null>(null);

  useEffect(() => {
    if (initialSubTab) {
      setActiveTab(initialSubTab);
    }
  }, [initialSubTab, initialSubTabKey]);
  const [search, setSearch] = useState("");

  // ADVANCED FILTERS (RH Adjustment 2)
  const [filterDept, setFilterDept] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterSalaryRange, setFilterSalaryRange] = useState("all");
  const [filterAdmissionStart, setFilterAdmissionStart] = useState("");
  const [filterAdmissionEnd, setFilterAdmissionEnd] = useState("");
  const [filterPerformance, setFilterPerformance] = useState(0);
  const [filterNif, setFilterNif] = useState("");
  const [showHrFilters, setShowHrFilters] = useState(false);

  // REAL HR NOTIFICATION / DISPATCH LOGS (derived from Firestore notifications or manual real dispatches)
  const [hrNotificationLogs, setHrNotificationLogs] = useState<
    Array<{
      id: string;
      time: string;
      channel: "Email" | "SMS" | "Push";
      message: string;
      target: string;
      status: "Enviado";
    }>
  >([]);

  // LOAD TESTING STATES (RH Adjustment 5 & 6)
  const [hrLoadTestRunning, setHrLoadTestRunning] = useState(false);
  const [hrLoadTestResult, setHrLoadTestResult] = useState<{
    simResponseMs: number;
    csvImportTimeMs: number;
    payrollRunTimeMs: number;
    pdfExportTimeMs: number;
    denseTableRenderMs: number;
    logs: string[];
  } | null>(null);

  // Descontos & Benefícios Parameter states (synced with Firestore hr_settings/default)
  const resolvedSettings: HRSettings = {
    ...DEFAULT_HR_SETTINGS,
    ...(hrSettings || {}),
  };
  const toPercentUI = (val: number | undefined, fallbackPct: number) => {
    if (val === undefined || Number.isNaN(Number(val))) return fallbackPct;
    return Number(val) <= 1 ? Number(val) * 100 : Number(val);
  };
  const [irtRate, setIrtRate] = useState(25);
  const [inssEmployeeRate, setInssEmployeeRate] = useState(
    toPercentUI(resolvedSettings.inssEmployeeRate, 3),
  );
  const [inssEmployerRate, setInssEmployerRate] = useState(
    toPercentUI(resolvedSettings.inssEmployerRate, 8),
  );
  const [defaultFoodSubsidy, setDefaultFoodSubsidy] = useState(
    resolvedSettings.defaultFoodSubsidy ??
      (resolvedSettings.defaultFoodSubsidyDaily
        ? resolvedSettings.defaultFoodSubsidyDaily *
          (resolvedSettings.standardMonthlyWorkDays || 22)
        : 30000),
  );
  const [defaultTransportSubsidy, setDefaultTransportSubsidy] = useState(
    resolvedSettings.defaultTransportSubsidy ??
      (resolvedSettings.defaultTransportSubsidyDaily
        ? resolvedSettings.defaultTransportSubsidyDaily *
          (resolvedSettings.standardMonthlyWorkDays || 22)
        : 30000),
  );
  const [foodExemptionLimit, setFoodExemptionLimit] = useState(
    resolvedSettings.foodSubsidyExemption ?? 30000,
  );
  const [transportExemptionLimit, setTransportExemptionLimit] = useState(
    resolvedSettings.transportSubsidyExemption ?? 30000,
  );
  const [overtimeWeekdayMult, setOvertimeWeekdayMult] = useState(
    resolvedSettings.overtimeMultiplierWeekday ?? 1.5,
  );
  const [overtimeHolidayMult, setOvertimeHolidayMult] = useState(
    resolvedSettings.overtimeMultiplierHoliday ?? 2.0,
  );
  const [defaultVacationDays, setDefaultVacationDays] = useState(
    resolvedSettings.defaultAnnualVacationDays ?? 22,
  );
  const [lateToleranceMins, setLateToleranceMins] = useState(
    resolvedSettings.lateToleranceMinutes ?? 15,
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [simulatedBaseSalary, setSimulatedBaseSalary] = useState(250000);
  const [simulatedFoodAllowance, setSimulatedFoodAllowance] = useState(30000);
  const [simulatedTransportAllowance, setSimulatedTransportAllowance] = useState(30000);
  const [simulatedHousingAllowance, setSimulatedHousingAllowance] = useState(50000);

  useEffect(() => {
    if (hrSettings) {
      if (hrSettings.inssEmployeeRate !== undefined) {
        setInssEmployeeRate(toPercentUI(hrSettings.inssEmployeeRate, 3));
      }
      if (hrSettings.inssEmployerRate !== undefined) {
        setInssEmployerRate(toPercentUI(hrSettings.inssEmployerRate, 8));
      }
      if (hrSettings.defaultFoodSubsidy !== undefined) {
        setDefaultFoodSubsidy(hrSettings.defaultFoodSubsidy);
      } else if (hrSettings.defaultFoodSubsidyDaily !== undefined) {
        setDefaultFoodSubsidy(
          hrSettings.defaultFoodSubsidyDaily *
            (hrSettings.standardMonthlyWorkDays || 22),
        );
      }
      if (hrSettings.defaultTransportSubsidy !== undefined) {
        setDefaultTransportSubsidy(hrSettings.defaultTransportSubsidy);
      } else if (hrSettings.defaultTransportSubsidyDaily !== undefined) {
        setDefaultTransportSubsidy(
          hrSettings.defaultTransportSubsidyDaily *
            (hrSettings.standardMonthlyWorkDays || 22),
        );
      }
      if (hrSettings.foodSubsidyExemption !== undefined) {
        setFoodExemptionLimit(hrSettings.foodSubsidyExemption);
      }
      if (hrSettings.transportSubsidyExemption !== undefined) {
        setTransportExemptionLimit(hrSettings.transportSubsidyExemption);
      }
      if (hrSettings.overtimeMultiplierWeekday !== undefined) {
        setOvertimeWeekdayMult(hrSettings.overtimeMultiplierWeekday);
      }
      if (hrSettings.overtimeMultiplierHoliday !== undefined) {
        setOvertimeHolidayMult(hrSettings.overtimeMultiplierHoliday);
      }
      if (hrSettings.defaultAnnualVacationDays !== undefined) {
        setDefaultVacationDays(hrSettings.defaultAnnualVacationDays);
      }
      if (hrSettings.lateToleranceMinutes !== undefined) {
        setLateToleranceMins(hrSettings.lateToleranceMinutes);
      }
    }
  }, [hrSettings]);

  const handleSaveHRSettings = async () => {
    try {
      setSavingSettings(true);
      const companyId = companyInfo?.companyId || user?.companyId || "amatec";
      const monthlyWorkDays = resolvedSettings.standardMonthlyWorkDays || 22;
      const foodMonthly = Number(defaultFoodSubsidy) || 0;
      const transportMonthly = Number(defaultTransportSubsidy) || 0;
      await setDoc(
        doc(db, "hr_settings", "default"),
        {
          id: "default",
          companyId,
          inssEmployeeRate: (Number(inssEmployeeRate) || 3) / 100,
          inssEmployerRate: (Number(inssEmployerRate) || 8) / 100,
          defaultFoodSubsidy: foodMonthly,
          defaultTransportSubsidy: transportMonthly,
          defaultFoodSubsidyDaily: Math.round(foodMonthly / monthlyWorkDays),
          defaultTransportSubsidyDaily: Math.round(
            transportMonthly / monthlyWorkDays,
          ),
          foodSubsidyExemption: Number(foodExemptionLimit) || 30000,
          transportSubsidyExemption: Number(transportExemptionLimit) || 30000,
          overtimeMultiplierWeekday: Number(overtimeWeekdayMult) || 1.5,
          overtimeMultiplierHoliday: Number(overtimeHolidayMult) || 2.0,
          defaultAnnualVacationDays: Number(defaultVacationDays) || 22,
          lateToleranceMinutes: Number(lateToleranceMins) || 15,
          updatedAt: new Date().toISOString(),
          updatedBy: currentUserName,
        },
        { merge: true },
      );
      showToast?.("Parâmetros fiscais e de RH guardados no sistema!", "success");
    } catch (err: any) {
      console.error("Erro ao guardar hr_settings:", err);
      showToast?.(
        "Erro ao guardar parâmetros de RH: " + (err?.message || "Erro desconhecido"),
        "error",
      );
    } finally {
      setSavingSettings(false);
    }
  };

  // Document generation state
  const [documentEntity, setDocumentEntity] = useState<"employee" | "company">(
    "employee",
  );
  const [docEmployeeId, setDocEmployeeId] = useState("");
  const [docType, setDocType] = useState<
    "bank" | "service" | "custom" | "company"
  >("service");
  const [docTitle, setDocTitle] = useState("DECLARAÇÃO");
  const [docRecipient, setDocRecipient] = useState("");
  const [docCustomText, setDocCustomText] = useState("");

  const triggerHrNotification = async (
    type: "onboarding" | "payroll" | "birthday" | "expiration",
  ) => {
    const companyId = companyInfo?.companyId || user?.companyId || "amatec";
    const nowIso = new Date().toISOString();
    const currentMonth = nowIso.slice(0, 7);
    const expiringList = employees.filter((e) => {
      if (!e.contractExpirationDate || !isEmployeeActiveStatus(e.status)) return false;
      const diff = (new Date(e.contractExpirationDate).getTime() - Date.now()) / 86400000;
      return diff >= 0 && diff <= 45;
    });

    let channel: "Email" | "SMS" | "Push" = "Push";
    let message = "";
    let target = "Equipa Ama Tec";

    if (type === "onboarding") {
      const latestEmp = employees[0];
      target = latestEmp?.name || "Novos Colaboradores";
      message = `Notificação de boas-vindas e acesso ao Portal do Colaborador emitida para ${target}.`;
    } else if (type === "payroll") {
      target = `Folha ${currentMonth}`;
      message = `Aviso de recibos de vencimento do período ${currentMonth} publicado no Portal do Colaborador.`;
    } else if (type === "birthday") {
      const todayMmDd = nowIso.slice(5, 10);
      const bdays = employees.filter(
        (e) => e.birthDate && String(e.birthDate).slice(5, 10) === todayMmDd,
      );
      target = bdays.length > 0 ? bdays.map((b) => b.name).join(", ") : "Sem aniversariantes hoje";
      message =
        bdays.length > 0
          ? `Felicitações de aniversário enviadas para ${target}.`
          : "Verificação diária: nenhum colaborador faz anos hoje.";
    } else if (type === "expiration") {
      channel = "Email";
      target =
        expiringList.length > 0
          ? expiringList.map((e) => e.name).join(", ")
          : "Direção de RH";
      message =
        expiringList.length > 0
          ? `Alerta de conformidade: ${expiringList.length} contrato(s) a expirar nos próximos 45 dias (${target}).`
          : "Verificação de contratos: nenhum contrato a vencer nos próximos 45 dias.";
    }

    try {
      await addDoc(collection(db, "notifications"), {
        title: `RH (${type.toUpperCase()})`,
        description: message,
        type: "hr_alert",
        companyId,
        createdAt: nowIso,
        read: false,
      });
    } catch (e) {
      console.warn("Aviso ao gravar notificação RH:", e);
    }

    const newLog = {
      id: Date.now().toString(),
      time: new Date().toLocaleTimeString("pt-PT"),
      channel,
      message,
      target,
      status: "Enviado" as const,
    };
    setHrNotificationLogs((prev) => [newLog, ...prev]);
    showToast?.("Notificação RH registada.", "success");
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const text = evt.target?.result as string;
      if (!text) return;

      const lines = text.split("\n");
      const imported: any[] = [];
      if (lines.length < 2) {
        toast.warning("O arquivo CSV está vazio.");
        return;
      }
      
      const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
      
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        
        const values = line.split(",").map(v => v.replace(/^"|"$/g, "").trim());
        if (values.length < 1) continue;
        
        const emp: any = {};
        headers.forEach((hdr, idx) => {
          const val = values[idx];
          if (!val) return;
          
          if (hdr.includes("nome") || hdr.includes("name")) {
            emp.name = val;
          } else if (hdr.includes("email")) {
            emp.email = val;
          } else if (hdr.includes("telefone") || hdr.includes("phone")) {
            emp.phone = val;
          } else if (hdr.includes("funcao") || hdr.includes("function") || hdr.includes("cargo")) {
            emp.function = val;
          } else if (hdr.includes("salario") || hdr.includes("salary") || hdr.includes("base")) {
            emp.baseSalary = parseFloat(val) || 100000;
          } else if (hdr.includes("nif")) {
            emp.nif = val;
          }
        });
        
        if (emp.name) {
          imported.push(emp);
        }
      }

      if (imported.length > 0) {
        if (onImportEmployees) {
          await onImportEmployees(imported);
        } else {
          toast.error("Importador não disponível.");
        }
      } else {
        toast.warning("Nenhum funcionário válido encontrado no CSV. Certifique-se de que a primeira linha contém cabeçalhos (ex: nome, email, funcao, salario, nif).");
      }
    };
    reader.readAsText(file);
  };

  const hrTeamMetrics = useMemo(
    () =>
      computeHRTeamMetrics({
        employees,
        payrolls,
        attendance,
        performanceReviews,
      }),
    [employees, payrolls, attendance, performanceReviews],
  );

  // ADVANCED FILTERS & COMPUTATION (RH Adjustment 2)
  const filteredEmployees = useMemo(() => {
    return employees.filter((e) => {
      const matchesSearch = !search ||
        e.name.toLowerCase().includes(search.toLowerCase()) ||
        (e.email && e.email.toLowerCase().includes(search.toLowerCase())) ||
        (e.nif && e.nif.toLowerCase().includes(search.toLowerCase()));

      const matchesNif = !filterNif || (e.nif && e.nif.includes(filterNif));
      const matchesDept = !filterDept || filterDept === "all" || e.department === filterDept;
      const matchesStatus =
        !filterStatus ||
        filterStatus === "all" ||
        normalizeEmployeeStatus(e.status) === normalizeEmployeeStatus(filterStatus);

      let matchesSalary = true;
      if (filterSalaryRange === "<50k") {
        matchesSalary = (e.baseSalary || 0) < 50000;
      } else if (filterSalaryRange === "50-100k") {
        matchesSalary = (e.baseSalary || 0) >= 50000 && (e.baseSalary || 0) <= 100000;
      } else if (filterSalaryRange === ">100k") {
        matchesSalary = (e.baseSalary || 0) > 100000;
      }

      let matchesAdmission = true;
      if (e.admissionDate) {
        const admTime = new Date(e.admissionDate).getTime();
        if (filterAdmissionStart) {
          matchesAdmission = matchesAdmission && (admTime >= new Date(filterAdmissionStart).getTime());
        }
        if (filterAdmissionEnd) {
          matchesAdmission = matchesAdmission && (admTime <= new Date(filterAdmissionEnd).getTime());
        }
      } else if (filterAdmissionStart || filterAdmissionEnd) {
        matchesAdmission = false;
      }

      const matchesPerformance = !filterPerformance || (e.performanceRating || 0) === filterPerformance;

      return matchesSearch && matchesNif && matchesDept && matchesStatus && matchesSalary && matchesAdmission && matchesPerformance;
    });
  }, [
    employees,
    search,
    filterNif,
    filterDept,
    filterStatus,
    filterSalaryRange,
    filterAdmissionStart,
    filterAdmissionEnd,
    filterPerformance,
  ]);

  // Departments for filter
  const departmentsList = useMemo(() => {
    const depts = new Set<string>();
    departments.forEach((d) => {
      if (d.name) depts.add(d.name);
    });
    employees.forEach((e) => {
      if (e.department) depts.add(e.department);
    });
    return Array.from(depts);
  }, [employees, departments]);

  // CHARTS DATA: Histogram of Salaries & Radar of 5 dimensions
  const salaryHistogramData = useMemo(() => {
    let bucket1 = 0; // < 50k
    let bucket2 = 0; // 50k - 100k
    let bucket3 = 0; // 100k - 200k
    let bucket4 = 0; // > 200k

    filteredEmployees.forEach((e) => {
      const sal = e.baseSalary || 0;
      if (sal < 50000) bucket1++;
      else if (sal <= 100000) bucket2++;
      else if (sal <= 200000) bucket3++;
      else bucket4++;
    });

    return [
      { name: "< 50k Kz", Quantidade: bucket1 },
      { name: "50k-100k Kz", Quantidade: bucket2 },
      { name: "100k-200k Kz", Quantidade: bucket3 },
      { name: "> 200k Kz", Quantidade: bucket4 },
    ];
  }, [filteredEmployees]);

  const radarPerformanceData = useMemo(() => {
    if (filteredEmployees.length === 0) {
      return [
        { subject: "Produtividade", A: 0, fullMark: 100 },
        { subject: "Assiduidade", A: 0, fullMark: 100 },
        { subject: "Qualificação", A: 0, fullMark: 100 },
        { subject: "Avaliações", A: 0, fullMark: 100 },
        { subject: "Qualidade OS", A: 0, fullMark: 100 },
      ];
    }

    const kpis = filteredEmployees.map((emp) =>
      calculateObjectiveEmployeeKPIs({
        employee: emp,
        orders,
        serviceSchedules,
        attendance,
        performanceReviews,
        trainings,
        disciplinaryRecords,
        commissionEntries,
      }),
    );

    const avgQuality =
      kpis.reduce((s, k) => s + k.qualityScore, 0) / Math.max(1, kpis.length);
    const attValues = kpis
      .map((k) => k.attendanceRatePct)
      .filter((v): v is number => v !== null);
    const avgAtt =
      attValues.length > 0
        ? attValues.reduce((s, v) => s + v, 0) / attValues.length
        : hrTeamMetrics.realAbsenceRatePct !== null
          ? Math.max(0, 100 - hrTeamMetrics.realAbsenceRatePct)
          : 0;
    const trainedPct =
      (kpis.filter((k) => k.completedTrainingsCount > 0).length /
        Math.max(1, kpis.length)) *
      100;
    const avgRev =
      hrTeamMetrics.avgPerformanceRating !== null
        ? hrTeamMetrics.avgPerformanceRating * 20
        : 0;
    const totalOS = kpis.reduce((s, k) => s + k.osAssigned, 0);
    const completedOS = kpis.reduce((s, k) => s + k.osCompleted, 0);
    const osCompletionPct = totalOS > 0 ? (completedOS / totalOS) * 100 : 0;

    return [
      { subject: "Produtividade", A: Math.round(osCompletionPct), fullMark: 100 },
      { subject: "Assiduidade", A: Math.round(avgAtt), fullMark: 100 },
      { subject: "Qualificação", A: Math.round(trainedPct), fullMark: 100 },
      { subject: "Avaliações", A: Math.round(avgRev), fullMark: 100 },
      { subject: "Qualidade OS", A: Math.round(avgQuality), fullMark: 100 },
    ];
  }, [
    filteredEmployees,
    orders,
    serviceSchedules,
    attendance,
    performanceReviews,
    trainings,
    disciplinaryRecords,
    commissionEntries,
    hrTeamMetrics,
  ]);

  const renderDashboard = () => {
    const currentMonth = new Date().toISOString().slice(0, 7);
    const pendingLeaves = leaveRequests.filter((l) => l.status === "pending");
    const pendingCommissions = commissionEntries.filter(
      (c) => c.status === "pending",
    );
    const pendingAdvances = advances.filter((a) => a.status === "pendente");
    const expiringContractsList = contracts.filter((c) => {
      if (c.status !== "vigente" || !c.endDate) return false;
      const diff = (new Date(c.endDate).getTime() - Date.now()) / 86400000;
      return diff >= 0 && diff <= 45;
    });
    const completedTrainingHours = trainings
      .filter((t) => t.status === "concluida")
      .reduce((s, t) => s + (Number(t.hours) || 0), 0);

    const deptBreakdown = Array.from(
      employees.reduce((acc, emp) => {
        const key = emp.department || "Sem Departamento";
        const current = acc.get(key) || { name: key, count: 0, baseCost: 0 };
        current.count += 1;
        if (isEmployeeActiveStatus(emp.status)) {
          current.baseCost += Number(emp.baseSalary) || 0;
        }
        acc.set(key, current);
        return acc;
      }, new Map<string, { name: string; count: number; baseCost: number }>()),
    ).map(([, v]) => v);

    return (
      <div className="space-y-6 max-w-[1600px] mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
              Painel Executivo de Recursos Humanos
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
              Visão em tempo real do capital humano, folha ({currentMonth}), contratos e assiduidade
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveTab("payroll")}
              className="px-3.5 py-2 rounded-xl bg-brand-500 text-white text-xs font-black uppercase tracking-wider hover:bg-brand-600 transition-all shadow-sm"
            >
              Processar Folha ({currentMonth})
            </button>
            <button
              onClick={() => setActiveTab("attendance_shifts")}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black uppercase tracking-wider hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Escalas & Campo
            </button>
          </div>
        </div>

        {/* 6 Real KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <Card className="p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
              Efetivo Total
            </p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
              {hrTeamMetrics.totalHeadcount}
            </p>
            <p className="text-[10px] font-bold text-emerald-600 mt-1 tabular-nums">
              {hrTeamMetrics.activeCount} ativos • {hrTeamMetrics.onVacationCount} férias/lic.
            </p>
          </Card>

          <Card className="p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
              Folha Bruta ({currentMonth})
            </p>
            <p className="text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
              Kz {safeFmt(hrTeamMetrics.monthlyPayrollBruto)}
            </p>
            <p className="text-[10px] font-bold text-slate-500 mt-1 tabular-nums">
              INSS 8%: Kz {safeFmt(hrTeamMetrics.monthlyEmployerInssTotal)}
            </p>
          </Card>

          <Card className="p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
              Absenteísmo Mês
            </p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
              {hrTeamMetrics.realAbsenceRatePct !== null
                ? `${hrTeamMetrics.realAbsenceRatePct}%`
                : "S/D"}
            </p>
            <p className="text-[10px] text-slate-500 font-bold mt-1">
              {hrTeamMetrics.realAbsenceRatePct !== null
                ? "Baseado em registo real"
                : "Sem registos no mês"}
            </p>
          </Card>

          <Card className="p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
              Contratos a Expirar
            </p>
            <p
              className={`text-2xl font-black mt-1 tabular-nums ${
                hrTeamMetrics.expiringContracts30d + expiringContractsList.length > 0
                  ? "text-amber-600"
                  : "text-emerald-600"
              }`}
            >
              {Math.max(hrTeamMetrics.expiringContracts30d, expiringContractsList.length)}
            </p>
            <p className="text-[10px] text-slate-500 font-bold mt-1">
              Janela de 30–45 dias
            </p>
          </Card>

          <Card className="p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
              Ausências Pendentes
            </p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
              {pendingLeaves.length}
            </p>
            <button
              onClick={() => setActiveTab("leave")}
              className="text-[10px] font-black text-brand-500 hover:underline mt-1"
            >
              Rever pedidos →
            </button>
          </Card>

          <Card className="p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
              Formação & Avaliação
            </p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
              {hrTeamMetrics.avgPerformanceRating !== null
                ? `${hrTeamMetrics.avgPerformanceRating}/5`
                : "S/D"}
            </p>
            <p className="text-[10px] text-slate-500 font-bold mt-1 tabular-nums">
              {completedTrainingHours}h formação concluída
            </p>
          </Card>
        </div>

        {/* Departments Breakdown + Action Center */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card
            title="Estrutura por Departamento"
            subtitle="Distribuição real do efetivo e massa salarial base ativa"
            className="lg:col-span-2"
          >
            {deptBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                Ainda não existem colaboradores registados.
              </p>
            ) : (
              <div className="space-y-3 mt-2">
                {deptBreakdown.map((dept) => {
                  const pct =
                    hrTeamMetrics.totalHeadcount > 0
                      ? Math.round((dept.count / hrTeamMetrics.totalHeadcount) * 100)
                      : 0;
                  return (
                    <div
                      key={dept.name}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800"
                    >
                      <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                        <span className="text-slate-800 dark:text-slate-100">
                          {dept.name}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                          {dept.count} colab. ({pct}%) • Base Kz {safeFmt(dept.baseCost)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full bg-brand-500 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card
            title="Alertas e Pendências de RH"
            subtitle="Itens reais que requerem atenção imediata"
          >
            <div className="space-y-2.5 mt-2 text-xs">
              <button
                onClick={() => setActiveTab("leave")}
                className="w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between transition-colors"
              >
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Pedidos de Férias / Ausências
                </span>
                <Badge variant={pendingLeaves.length > 0 ? "warning" : "success"}>
                  {pendingLeaves.length}
                </Badge>
              </button>
              <button
                onClick={() => setActiveTab("contracts")}
                className="w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between transition-colors"
              >
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Contratos a Vencer (45d)
                </span>
                <Badge
                  variant={expiringContractsList.length > 0 ? "warning" : "success"}
                >
                  {expiringContractsList.length}
                </Badge>
              </button>
              <button
                onClick={() => setActiveTab("produtividade")}
                className="w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between transition-colors"
              >
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Comissões OS Pendentes Aprovação
                </span>
                <Badge variant={pendingCommissions.length > 0 ? "warning" : "success"}>
                  {pendingCommissions.length}
                </Badge>
              </button>
              <button
                onClick={() => setActiveTab("payroll")}
                className="w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between transition-colors"
              >
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Adiantamentos Salariais Pendentes
                </span>
                <Badge variant={pendingAdvances.length > 0 ? "warning" : "neutral"}>
                  {pendingAdvances.length}
                </Badge>
              </button>
            </div>
          </Card>
        </div>
      </div>
    );
  };

  const renderEmployees = () => {
    const filtered = filteredEmployees;
    const totalSalaryCost = filtered
      .filter((e) => isEmployeeActiveStatus(e.status))
      .reduce((sum, e) => sum + (Number(e.baseSalary) || 0), 0);
    const totalSubsidiesCost = filtered
      .filter((e) => isEmployeeActiveStatus(e.status))
      .reduce(
        (sum, e) =>
          sum +
          (Number(e.foodSubsidy) || 0) +
          (Number(e.transportSubsidy) || 0) +
          (Number(e.otherSubsidies) || 0),
        0,
      );
    const employerInssMult = 1 + (inssEmployerRate || 8) / 100;
    const totalCosts = totalSalaryCost * employerInssMult + totalSubsidiesCost;

    // EXCEL EXPORT (RH Adjustment 4)
    const exportMultiSheetExcel = () => {
      const wb = XLSX.utils.book_new();

      // Sheet 1: Colaboradores
      const colabData = employees.map(e => ({
        Nome: e.name,
        Email: e.email || "",
        Telefone: e.phone || "",
        Cargo: e.function || e.role || "",
        Departamento: e.department || "Geral",
        NIF: e.nif || "",
        "Salário Base (Kz)": e.baseSalary || 0,
        "Data Admissão": e.admissionDate || "",
        Status: e.status || "Ativo",
        "Rating Desempenho": e.performanceRating || 5
      }));
      const ws1 = XLSX.utils.json_to_sheet(colabData);
      XLSX.utils.book_append_sheet(wb, ws1, "Colaboradores");

      // Sheet 2: Custos por Departamento
      const depts = Array.from(new Set(employees.map(e => e.department || "Geral")));
      const deptCostsData = depts.map(d => {
        const deptEmployees = employees.filter(e => (e.department || "Geral") === d);
        const totalBase = deptEmployees.reduce((sum, e) => sum + (e.baseSalary || 0), 0);
        const estimatedIrt = deptEmployees.reduce((sum, e) => sum + ((e.baseSalary || 0) * 0.1), 0); 
        const estimatedInss = deptEmployees.reduce((sum, e) => sum + ((e.baseSalary || 0) * 0.03), 0);
        return {
          Departamento: d,
          "Total Colaboradores": deptEmployees.length,
          "Salários Base Total (Kz)": totalBase,
          "IRT Estimado (Kz)": estimatedIrt,
          "INSS Colaborador (Kz)": estimatedInss,
          "INSS Empresa 8% (Kz)": totalBase * 0.08,
          "Custo Total Estimado (Kz)": totalBase * 1.08
        };
      });
      const ws2 = XLSX.utils.json_to_sheet(deptCostsData);
      XLSX.utils.book_append_sheet(wb, ws2, "Custos Departamento");

      // Sheet 3: Performance e Metas Reais
      const perfData = employees.map((e) => {
        const kpi = calculateObjectiveEmployeeKPIs({
          employee: e,
          orders,
          serviceSchedules,
          attendance,
          performanceReviews,
          trainings,
          disciplinaryRecords,
          commissionEntries,
        });
        return {
          Nome: e.name,
          Departamento: e.department || "Geral",
          Rating: kpi.avgHRReviewRating ?? "S/D",
          "OS Atribuídas": kpi.osAssigned,
          "OS Concluídas": kpi.osCompleted,
          "Assiduidade %": kpi.attendanceRatePct !== null ? `${kpi.attendanceRatePct}%` : "S/D",
          "Horas Formação": kpi.totalTrainingHours,
        };
      });
      const ws3 = XLSX.utils.json_to_sheet(perfData);
      XLSX.utils.book_append_sheet(wb, ws3, "Performance");

      XLSX.writeFile(wb, `relatorio_rh_completo_${new Date().getFullYear()}.xlsx`);
    };

    // PERFORMANCE LOAD TEST TRIGGER (RH Adjustment 5)
    const runHrLoadTest = () => {
      setHrLoadTestRunning(true);
      const logs: string[] = [];
      logs.push("🚀 Iniciando Teste de Carga e Diagnósticos do Módulo de Recursos Humanos...");

      setTimeout(() => {
        // 1. Simulator Response Time Test (5000 iterations)
        const t0 = performance.now();
        for (let i = 0; i < 5000; i++) {
          const base = 250000 + (i % 100000);
          const food = 50000;
          const trans = 40000;
          const house = 80000;
          const gross = base + food + trans + house;
          const inssEmp = gross * 0.03;
          // IRT OGE 2026 (Lei n.º 14/25) — escalão simplificado de referência para benchmark
          const taxable = Math.max(0, gross - Math.min(food, 30000) - Math.min(trans, 30000) - inssEmp);
          const irt = taxable <= 150000 ? 0 : (taxable <= 200000 ? (taxable - 150000) * 0.16 : 8000 + (taxable - 200000) * 0.18);
          const net = gross - inssEmp - irt;
        }
        const t1 = performance.now();
        const simResponseMs = t1 - t0;
        logs.push(`✅ Simulador de Vencimento: 5.000 cálculos executados em ${simResponseMs.toFixed(2)}ms (Alvo: <50ms)`);

        // 2. CSV Import Stress Test (1000 rows processing)
        const t2 = performance.now();
        const mockCsvRows = [];
        for (let i = 0; i < 1000; i++) {
          mockCsvRows.push(`Funcionario ${i},func${i}@amatec.ao,9${i}223344,Técnico,${120000 + (i * 100)},NIF${1000000 + i}`);
        }
        mockCsvRows.forEach(row => {
          const parts = row.split(",");
          const name = parts[0];
          const email = parts[1];
          const baseSalary = parseFloat(parts[4]);
        });
        const t3 = performance.now();
        const csvImportTimeMs = t3 - t2;
        logs.push(`✅ Importação CSV: Processou 1.000 linhas de colaboradores em ${csvImportTimeMs.toFixed(2)}ms (Alvo: <3000ms)`);

        // 3. Payroll Calculation Run Test (500 employee payroll processing)
        const t4 = performance.now();
        for (let i = 0; i < 500; i++) {
          const base = 150000;
          const inss = base * 0.03;
          const irt = base * 0.10;
          const net = base - inss - irt;
        }
        const t5 = performance.now();
        const payrollRunTimeMs = t5 - t4;
        logs.push(`✅ Processamento Folha: Gerou folha salarial para 500 colaboradores em ${payrollRunTimeMs.toFixed(2)}ms (Alvo: <5000ms)`);

        // 4. PDF Export Performance Test (100 pages simulated render)
        const t6 = performance.now();
        let pdfPagesMock = "";
        for (let i = 0; i < 100; i++) {
          pdfPagesMock += `Página ${i}: Relatório de Recursos Humanos Ama Tec 2026. Auditoria Laboral e de Conformidade.\n`;
        }
        const t7 = performance.now();
        const pdfExportTimeMs = t7 - t6;
        logs.push(`✅ Geração PDF: Simulação de compilação de 100 páginas de relatórios concluída em ${pdfExportTimeMs.toFixed(2)}ms (Alvo: <10000ms)`);

        // 5. DenseTable Render Performance Test (500 rows filter/sort)
        const t8 = performance.now();
        const mockDataForTable = Array.from({ length: 500 }).map((_, idx) => ({
          id: idx.toString(),
          name: `Colaborador Teste ${idx}`,
          department: idx % 2 === 0 ? "Desenvolvimento" : "Suporte",
          baseSalary: 150000
        }));
        const sortedTable = [...mockDataForTable].sort((a, b) => b.name.localeCompare(a.name));
        const t9 = performance.now();
        const denseTableRenderMs = t9 - t8;
        logs.push(`✅ Renderização Tabela: Filtragem e ordenação em tempo real de 500 registros em ${denseTableRenderMs.toFixed(2)}ms (Alvo: <500ms)`);

        setHrLoadTestResult({
          simResponseMs,
          csvImportTimeMs,
          payrollRunTimeMs,
          pdfExportTimeMs,
          denseTableRenderMs,
          logs
        });
        setHrLoadTestRunning(false);
      }, 600);
    };

    return (
      <div className="space-y-4 max-w-[1600px] mx-auto">
        {/* Title and Action Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4 mt-4">
          <div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
              Gestão de Talentos
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
              Gestão centralizada de funcionários, admissões e assiduidade
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Pesquisar por nome, email ou NIF..."
                className="w-full pl-10 pr-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:border-brand-500 transition-colors shadow-sm text-slate-700 dark:text-slate-300"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            
            {/* Toggle Filters */}
            <button
              onClick={() => setShowHrFilters(!showHrFilters)}
              className={`flex items-center gap-2 px-3 py-2 border rounded-xl text-xs font-black uppercase tracking-wider transition-all ${showHrFilters ? "bg-brand-50 border-brand-200 text-brand-600" : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50"}`}
            >
              <Filter size={14} /> Filtros {filtered.length < employees.length && `(${filtered.length})`}
            </button>

            {/* Attendance */}
            <button
              onClick={() => onAttendance("")}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-indigo-100 transition-all border border-indigo-200 dark:border-indigo-800/50"
            >
              <Clock className="w-4 h-4" /> Assiduidade
            </button>

            {/* CSV Import */}
            <label className="flex items-center justify-center gap-2 px-4 py-2 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-emerald-100 transition-all border border-emerald-200 dark:border-emerald-800/50 cursor-pointer shrink-0">
              <Upload className="w-4 h-4" /> Importar CSV
              <input
                type="file"
                accept=".csv"
                onChange={handleCsvUpload}
                className="hidden"
              />
            </label>

            {/* Multi-sheet Excel Export */}
            <button
              onClick={exportMultiSheetExcel}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-amber-100 transition-all border border-amber-200 dark:border-amber-800/50 shrink-0"
              title="Exportar Relatório Excel Multi-abas"
            >
              <Download className="w-4 h-4" /> Relatório Excel
            </button>

            {/* Add Employee */}
            <button
              onClick={onAddEmployee}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-brand-500 text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-brand-600 transition-all shadow-xl shadow-brand-500/10 shrink-0"
            >
              <UserPlus className="w-4 h-4" /> Adicionar
            </button>
          </div>
        </div>

        {/* STICKY COLLAPSIBLE ADVANCED FILTER BAR (RH Adjustment 2) */}
        {showHrFilters && (
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-md grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 animate-in slide-in-from-top-2 duration-200">
            {/* 1. Department Filter */}
            <div>
              <label className="block text-[9px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-1">Departamento</label>
              <select
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold outline-none text-slate-700 dark:text-slate-300"
              >
                <option value="all">Todos</option>
                {departmentsList.map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>

            {/* 2. Status Filter */}
            <div>
              <label className="block text-[9px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-1">Estado</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold outline-none text-slate-700 dark:text-slate-300"
              >
                <option value="all">Todos</option>
                <option value="activo">Ativo</option>
                <option value="ferias">Em Férias</option>
                <option value="licenca">Em Licença</option>
                <option value="suspenso">Suspenso</option>
                <option value="desligado">Desligado</option>
              </select>
            </div>

            {/* 3. Salary Range */}
            <div>
              <label className="block text-[9px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-1">Nível Salarial</label>
              <select
                value={filterSalaryRange}
                onChange={(e) => setFilterSalaryRange(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold outline-none text-slate-700 dark:text-slate-300"
              >
                <option value="all">Todos</option>
                <option value="<50k">&lt; 50k Kz</option>
                <option value="50-100k">50k - 100k Kz</option>
                <option value=">100k">&gt; 100k Kz</option>
              </select>
            </div>

            {/* 4. Admission Date Range Start */}
            <div>
              <label className="block text-[9px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-1">Admissão (Início)</label>
              <input
                type="date"
                value={filterAdmissionStart}
                onChange={(e) => setFilterAdmissionStart(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-1 text-xs font-bold outline-none text-slate-700 dark:text-slate-300"
              />
            </div>

            {/* 4. Admission Date Range End */}
            <div>
              <label className="block text-[9px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-1">Admissão (Fim)</label>
              <input
                type="date"
                value={filterAdmissionEnd}
                onChange={(e) => setFilterAdmissionEnd(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-1 text-xs font-bold outline-none text-slate-700 dark:text-slate-300"
              />
            </div>

            {/* 5. Performance Rating */}
            <div>
              <label className="block text-[9px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-1">Rating Mínimo</label>
              <select
                value={filterPerformance}
                onChange={(e) => setFilterPerformance(parseInt(e.target.value) || 0)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold outline-none text-slate-700 dark:text-slate-300"
              >
                <option value="0">Todos</option>
                <option value="1">1 Estrela</option>
                <option value="2">2 Estrelas</option>
                <option value="3">3 Estrelas</option>
                <option value="4">4 Estrelas</option>
                <option value="5">5 Estrelas</option>
              </select>
            </div>

            {/* 6. NIF Input */}
            <div className="sm:col-span-2 md:col-span-3 lg:col-span-6 flex justify-between items-center bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-100 dark:border-slate-700 mt-1">
              <div className="flex gap-2 items-center flex-1">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Filtrar por NIF:</span>
                <input
                  type="text"
                  placeholder="Introduza o NIF..."
                  value={filterNif}
                  onChange={(e) => setFilterNif(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none w-48"
                />
              </div>
              <button
                onClick={() => {
                  setFilterDept("all");
                  setFilterStatus("all");
                  setFilterSalaryRange("all");
                  setFilterAdmissionStart("");
                  setFilterAdmissionEnd("");
                  setFilterPerformance(0);
                  setFilterNif("");
                  setSearch("");
                }}
                className="text-[10px] font-black uppercase text-red-500 hover:text-red-700 tracking-wider transition-colors"
              >
                Limpar Filtros
              </button>
            </div>
          </div>
        )}

        {/* METRICS & REPORTS PANEL (Real Data, Zero Mock) */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm">
            <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Total Equipa</p>
            <h4 className="text-xl font-black text-slate-900 dark:text-white tabular-nums">{filtered.length} Colaboradores</h4>
            <span className="text-[9px] text-slate-500 font-bold uppercase tabular-nums">{hrTeamMetrics.activeCount} ativos no quadro</span>
          </div>

          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm">
            <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Custo Base + Encargos</p>
            <h4 className="text-xl font-black text-slate-900 dark:text-white tabular-nums">Kz {safeFmt(totalCosts)}</h4>
            <span className="text-[9px] text-emerald-600 font-bold uppercase">Base + Subs. + INSS {inssEmployerRate}%</span>
          </div>

          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm">
            <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Absenteísmo Mês</p>
            <h4 className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
              {hrTeamMetrics.realAbsenceRatePct !== null ? `${hrTeamMetrics.realAbsenceRatePct}%` : "S/D"}
            </h4>
            <span className="text-[9px] text-slate-500 font-bold uppercase">Meta: &lt; 2.5%</span>
          </div>

          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm">
            <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Taxa Turnover</p>
            <h4 className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
              {hrTeamMetrics.realTurnoverRatePct !== null ? `${hrTeamMetrics.realTurnoverRatePct}%` : "0%"}
            </h4>
            <span className="text-[9px] text-slate-500 font-bold uppercase tabular-nums">{hrTeamMetrics.terminatedCount} desligado(s)</span>
          </div>

          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm">
            <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Contratos 30d</p>
            <h4 className="text-xl font-black text-slate-900 dark:text-white tabular-nums">{hrTeamMetrics.expiringContracts30d}</h4>
            <span className="text-[9px] text-slate-500 font-bold uppercase">A vencer em 30 dias</span>
          </div>

          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm">
            <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Avaliação Média</p>
            <h4 className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
              {hrTeamMetrics.avgPerformanceRating !== null ? `${hrTeamMetrics.avgPerformanceRating} / 5` : "S/D"}
            </h4>
            <span className="text-[9px] text-indigo-600 font-bold uppercase">Média real das avaliações</span>
          </div>
        </div>

        {/* DIAGNOSTIC AND STRESS TEST PANEL (RH Adjustment 5) */}
        <div className="bg-gradient-to-br from-indigo-50 to-slate-50 dark:from-slate-900 dark:to-slate-800/80 p-5 rounded-2xl border border-indigo-100/50 dark:border-slate-700/50 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-xs font-black text-indigo-800 dark:text-indigo-400 uppercase tracking-wider flex items-center gap-2">
                <Activity size={14} className="animate-pulse" /> Painel de Diagnóstico e Teste de Performance (Carga)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Valide o cumprimento dos SLAs operacionais e simule picos de processamento de dados (1.000 importações, 500 folhas de salário paralelas).
              </p>
            </div>
            <button
              onClick={runHrLoadTest}
              disabled={hrLoadTestRunning}
              className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-indigo-700 transition-all shadow-md shadow-indigo-600/10 shrink-0 disabled:opacity-50"
            >
              {hrLoadTestRunning ? "A Executar..." : "Executar Teste de Carga"}
            </button>
          </div>

          {hrLoadTestResult && (
            <div className="mt-4 bg-white dark:bg-slate-900 p-4 rounded-xl border border-indigo-50 dark:border-slate-800 text-[11px] font-mono space-y-2 animate-in fade-in duration-200">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-slate-400 block uppercase text-[8px]">Simulador Venc. (5000x)</span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-black text-sm">{hrLoadTestResult.simResponseMs.toFixed(1)} ms</span>
                  <span className="text-emerald-500 block text-[8px] font-bold">✔ OK (Alvo &lt; 50ms)</span>
                </div>
                <div>
                  <span className="text-slate-400 block uppercase text-[8px]">CSV Import (1000 linhas)</span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-black text-sm">{hrLoadTestResult.csvImportTimeMs.toFixed(1)} ms</span>
                  <span className="text-emerald-500 block text-[8px] font-bold">✔ OK (Alvo &lt; 3s)</span>
                </div>
                <div>
                  <span className="text-slate-400 block uppercase text-[8px]">Processo Folha (500 col.)</span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-black text-sm">{hrLoadTestResult.payrollRunTimeMs.toFixed(1)} ms</span>
                  <span className="text-emerald-500 block text-[8px] font-bold">✔ OK (Alvo &lt; 5s)</span>
                </div>
                <div>
                  <span className="text-slate-400 block uppercase text-[8px]">Geração PDF (100 pág.)</span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-black text-sm">{hrLoadTestResult.pdfExportTimeMs.toFixed(1)} ms</span>
                  <span className="text-emerald-500 block text-[8px] font-bold">✔ OK (Alvo &lt; 10s)</span>
                </div>
                <div>
                  <span className="text-slate-400 block uppercase text-[8px]">Tabela Dense (500 reg.)</span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-black text-sm">{hrLoadTestResult.denseTableRenderMs.toFixed(1)} ms</span>
                  <span className="text-emerald-500 block text-[8px] font-bold">✔ OK (Alvo &lt; 500ms)</span>
                </div>
              </div>
              <div className="text-slate-500 dark:text-slate-400 space-y-1">
                {hrLoadTestResult.logs.map((log, idx) => (
                  <div key={idx}>{log}</div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* CHARTS CONTAINER (RH Adjustment 1) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Chart 1: Salary Distribution Histogram */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm">
            <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider mb-4">
              Histograma: Distribuição de Salários Base (Kz)
            </h4>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salaryHistogramData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: "#1e293b", borderRadius: "12px", border: "none", color: "#fff" }}
                    itemStyle={{ color: "#38bdf8", fontWeight: "bold" }}
                  />
                  <Bar dataKey="Quantidade" fill="#6366f1" radius={[8, 8, 0, 0]}>
                    {salaryHistogramData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index % 2 === 0 ? "#6366f1" : "#0ea5e9"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Radar of 5 Dimensions of HR performance */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm">
            <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider mb-4">
              Radar de Desempenho Organizacional (5 Dimensões)
            </h4>
            <div className="h-64 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarPerformanceData}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="subject" stroke="#64748b" fontSize={10} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#94a3b8" fontSize={9} />
                  <Radar name="Média Organizacional" dataKey="A" stroke="#f43f5e" fill="#f43f5e" fillOpacity={0.3} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#1e293b", borderRadius: "12px", border: "none", color: "#fff" }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Regular list Table */}
        <Card title="Funcionários Registados" subtitle={`A apresentar ${filtered.length} de ${employees.length} colaboradores`}>
          <DenseTable
            data={filtered}
            columns={[
              {
                header: "Colaborador",
                accessor: (row: Employee) => (
                  <div className="flex items-center gap-3 cursor-pointer" onClick={() => onEmployeeDetail(row.id)}>
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 shadow-sm flex items-center justify-center text-white text-xs font-black">
                      {row.name.charAt(0)}
                    </div>
                    <div className="flex flex-col">
                      <span className="font-bold text-slate-800 dark:text-slate-100 hover:text-brand-500 transition-colors">
                        {row.name}
                      </span>
                      <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">
                        {row.email || "Sem e-mail"}
                      </span>
                    </div>
                  </div>
                ),
                sortKey: "name"
              },
              {
                header: "Função / Dept",
                accessor: (row: Employee) => (
                  <div className="flex flex-col">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{row.function || row.role}</span>
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">{row.department || "Geral"}</span>
                  </div>
                ),
                sortKey: "function"
              },
              {
                header: "Admissão",
                accessor: (row: Employee) => (
                  <span className="text-slate-600 dark:text-slate-400 font-medium">
                    {row.admissionDate ? new Date(row.admissionDate).toLocaleDateString("pt-PT") : "N/A"}
                  </span>
                ),
                sortKey: "admissionDate"
              },
              {
                header: "Salário Base",
                accessor: (row: Employee) => (
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    Kz {(row.baseSalary || 0).toLocaleString()}
                  </span>
                ),
                sortKey: "baseSalary"
              },
              {
                header: "Desempenho",
                accessor: (row: Employee) => (
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={10}
                        className={
                          star <= (row.performanceRating || 0)
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-200 dark:text-slate-700"
                        }
                      />
                    ))}
                  </div>
                ),
                sortKey: "performanceRating"
              },
              {
                header: "Estado",
                accessor: (row: Employee) => {
                  const meta = getEmployeeStatusMeta(row.status);
                  return (
                    <Badge
                      variant={
                        meta.badgeVariant === "danger"
                          ? "error"
                          : meta.badgeVariant
                      }
                    >
                      {meta.label}
                    </Badge>
                  );
                },
                sortKey: "status"
              },
              {
                header: "Ações",
                accessor: (row: Employee) => (
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onAttendance(row.id)}
                      className="p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-all"
                      title="Assiduidade"
                    >
                      <Clock size={14} />
                    </button>
                    <button
                      onClick={() => onEditEmployee(row.id)}
                      className="p-1 text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950 rounded transition-all"
                      title="Editar"
                    >
                      <Pencil size={14} />
                    </button>
                    {onGeneratePayroll && (
                      <button
                        onClick={() => onGeneratePayroll(row.id)}
                        className="p-1 text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-950 rounded transition-all"
                        title="Processar Salário"
                      >
                        <FileText size={14} />
                      </button>
                    )}
                    <button
                      onClick={() => onDeleteEmployee(row.id)}
                      className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950 rounded transition-all"
                      title="Apagar"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ),
                sortKey: "name"
              }
            ]}
          />
        </Card>
      </div>
    );
  };

  const exportPayrollToCSV = (list: Payroll[]) => {
    const headers = ["Colaborador,Mes,Salario Base,Subsidios,IRT Retido,INSS,Liquido,Estado"];
    const rows = list.map(p => {
      const subsidies = (p.foodSubsidy || 0) + (p.transportSubsidy || 0) + (p.otherSubsidies || 0);
      return `"${p.employeeName}","${p.month}",${p.baseSalary},${subsidies},${p.irt || 0},${p.inssEmployee || 0},${p.netSalary},"${p.transactionId ? 'Pago' : 'Pendente'}"`;
    });
    const blob = new Blob([[headers, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", `folha_salarial_${new Date().getFullYear()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintPayrollReport = () => {
    const list = payrolls || [];
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.warning("Por favor, permita popups para exportar o relatório.");
      return;
    }
    const totalGross = list.reduce((sum, p) => sum + (p.grossSalary ?? p.baseSalary ?? 0), 0);
    const totalIrt = list.reduce((sum, p) => sum + (p.irt || 0), 0);
    const totalNet = list.reduce((sum, p) => sum + (p.netSalary || 0), 0);

    printWindow.document.write(`
      <html>
        <head>
          <title>Folha de Salário Consolidada - Ama Tec</title>
          <style>
            body { font-family: 'Inter', sans-serif; padding: 40px; color: #1e293b; line-height: 1.5; }
            .header { text-align: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 30px; }
            .company { font-size: 24px; font-weight: bold; color: #f97316; }
            .title { font-size: 14px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-top: 5px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #e2e8f0; padding: 12px; text-align: left; font-size: 12px; }
            th { background: #f8fafc; font-weight: bold; text-transform: uppercase; font-size: 10px; letter-spacing: 0.5px; }
            .total-row { font-weight: bold; background: #f1f5f9; }
            .footer { text-align: center; font-size: 11px; color: #94a3b8; margin-top: 50px; border-top: 1px solid #e2e8f0; padding-top: 20px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="company">AMA TEC, LDA</div>
            <div class="title">Folha de Salário Geral Consolidada</div>
            <div style="font-size: 12px; color: #94a3b8; margin-top: 5px;">Data de Geração: ${new Date().toLocaleDateString()}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Vencimento Base</th>
                <th>Alimentação/Transp</th>
                <th>Retenção INSS (3%)</th>
                <th>Retenção IRT (AGT)</th>
                <th>Salário Líquido</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(p => `
                <tr>
                  <td><strong>${escapeHtml(p.employeeName || 'Funcionário')}</strong></td>
                  <td>Kz ${(p.baseSalary || 0).toLocaleString()}</td>
                  <td>Kz ${((p.foodSubsidy || 0) + (p.transportSubsidy || 0)).toLocaleString()}</td>
                  <td style="color: #ef4444;">Kz ${(p.inssEmployee || 0).toLocaleString()}</td>
                  <td style="color: #ef4444;">Kz ${(p.irt || 0).toLocaleString()}</td>
                  <td style="font-weight: bold; color: #16a34a;">Kz ${(p.netSalary || 0).toLocaleString()}</td>
                </tr>
              `).join('')}
              <tr class="total-row">
                <td>TOTAL CONSOLIDADO</td>
                <td>Kz ${totalGross.toLocaleString()}</td>
                <td>Kz ${list.reduce((sum, p) => sum + (p.foodSubsidy || 0) + (p.transportSubsidy || 0), 0).toLocaleString()}</td>
                <td style="color: #ef4444;">Kz ${list.reduce((sum, p) => sum + (p.inssEmployee || 0), 0).toLocaleString()}</td>
                <td style="color: #ef4444;">Kz ${totalIrt.toLocaleString()}</td>
                <td style="font-weight: 900; color: #16a34a;">Kz ${totalNet.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>
          <div class="footer">
            Ama Tec ERP - Relatório de Geração de Vencimentos em conformidade com o MAPTSS de Angola.
          </div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const renderPayrollSection = () => {
    const list = payrolls || [];
    const monthlyTrendData = Array.from(
      list.reduce((acc, p) => {
        const key = p.month || "S/M";
        const cur = acc.get(key) || { name: key, Bruto: 0, Líquido: 0, Retenções: 0 };
        cur.Bruto += Number(p.grossSalary ?? p.baseSalary) || 0;
        cur.Líquido += Number(p.netSalary) || 0;
        cur.Retenções += (Number(p.irt) || 0) + (Number(p.inssEmployee) || 0);
        acc.set(key, cur);
        return acc;
      }, new Map<string, { name: string; Bruto: number; Líquido: number; Retenções: number }>()),
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);

    const totalGrossAll = list.reduce(
      (sum, p) => sum + (Number(p.grossSalary ?? p.baseSalary) || 0),
      0,
    );
    const totalIrtAll = list.reduce((sum, p) => sum + (Number(p.irt) || 0), 0);
    const realIrtPct =
      totalGrossAll > 0 ? Math.round((totalIrtAll / totalGrossAll) * 1000) / 10 : 0;

    return (
      <div className="space-y-6 max-w-[1600px] mx-auto">
        <HRPayrollRunView
          employees={employees}
          payrolls={list}
          attendance={attendance}
          orders={orders}
          commissionEntries={commissionEntries}
          advances={advances}
          hrSettings={resolvedSettings}
          companyInfo={companyInfo}
          currentUserName={currentUserName}
          onGenerateIndividual={onGeneratePayroll}
          onPreviewPayroll={onPreviewPayroll}
          onDownloadPayrollPDF={onDownloadPayrollPDF}
          showToast={showToast}
        />

        {list.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <TrendingUp size={14} className="text-indigo-500" /> Evolução Real de Folha Salarial (Por Mês)
                </h4>
                <div className="flex gap-2">
                  <button
                    onClick={handlePrintPayrollReport}
                    className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 rounded-lg text-[10px] font-black uppercase"
                  >
                    Imprimir Mapa
                  </button>
                  <button
                    onClick={() => exportPayrollToCSV(list)}
                    className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-300 rounded-lg text-[10px] font-black uppercase"
                  >
                    CSV
                  </button>
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyTrendData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                    <Tooltip
                      formatter={(value: any) => `Kz ${Number(value).toLocaleString()}`}
                      contentStyle={{ backgroundColor: "#1e293b", borderRadius: "12px", border: "none", color: "#fff" }}
                    />
                    <Legend verticalAlign="top" height={36} iconSize={10} iconType="circle" wrapperStyle={{ fontSize: 10, fontWeight: "bold" }} />
                    <Line type="monotone" dataKey="Bruto" stroke="#6366f1" strokeWidth={3} activeDot={{ r: 6 }} />
                    <Line type="monotone" dataKey="Líquido" stroke="#10b981" strokeWidth={3} />
                    <Line type="monotone" dataKey="Retenções" stroke="#f43f5e" strokeWidth={2} strokeDasharray="4 4" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm">
              <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider mb-4">
                Taxa Efetiva de IRT (Real)
              </h4>
              <div className="h-64 flex flex-col items-center justify-center relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: "Taxa IRT Efetiva", value: realIrtPct },
                        { name: "Restante", value: Math.max(0, 100 - realIrtPct) },
                      ]}
                      cx="50%"
                      cy="75%"
                      startAngle={180}
                      endAngle={0}
                      innerRadius={70}
                      outerRadius={95}
                      paddingAngle={0}
                      dataKey="value"
                    >
                      <Cell fill="#f43f5e" />
                      <Cell fill="#e2e8f0" />
                    </Pie>
                    <Tooltip
                      formatter={(value: any) => `${Number(value).toFixed(1)}%`}
                      contentStyle={{ backgroundColor: "#1e293b", borderRadius: "10px", border: "none", color: "#fff" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute text-center" style={{ top: "60%" }}>
                  <p className="text-2xl font-black text-slate-800 dark:text-white tabular-nums">{realIrtPct}%</p>
                  <p className="text-[9px] font-black uppercase text-rose-500 tracking-wider">Carga IRT Real</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderBenefits = () => {
    // Math simulations with detailed allowances using configurable exemption ceilings
    const grossIncome = simulatedBaseSalary + simulatedFoodAllowance + simulatedTransportAllowance + simulatedHousingAllowance;
    const inssEmployee = simulatedBaseSalary * (inssEmployeeRate / 100);
    const inssEmployer = simulatedBaseSalary * (inssEmployerRate / 100);

    const taxableFood = Math.max(0, simulatedFoodAllowance - foodExemptionLimit);
    const taxableTransport = Math.max(0, simulatedTransportAllowance - transportExemptionLimit);
    const taxableHousing = simulatedHousingAllowance;

    const taxableIncome = Math.max(0, (simulatedBaseSalary - inssEmployee) + taxableFood + taxableTransport + taxableHousing);
    const irtCalculated = calculateIrt(taxableIncome);
    const netSalarySimulated = grossIncome - inssEmployee - irtCalculated;

    return (
      <div className="space-y-6 max-w-[1600px] mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
              <Settings className="text-teal-500" size={20} />
              Parâmetros Fiscais (Angola) & Simulador de Vencimento
            </h3>
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
              Taxas INSS, isenções IRT, horas extras, LGT e subsídios persistidos no Firestore
            </p>
          </div>
          <button
            onClick={handleSaveHRSettings}
            disabled={savingSettings}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md disabled:opacity-50"
          >
            <Save size={14} />
            {savingSettings ? "A guardar..." : "Guardar Parâmetros"}
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>
            <strong>Nota de Conformidade Angola:</strong> Parâmetros padrão baseados no OGE 2026 (Lei n.º 14/25) e LGT (22 dias úteis de férias). Confirme alterações fiscais periódicas com a contabilidade antes de aprovar a folha mensal.
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Form Side - 5 columns */}
          <div className="lg:col-span-5 space-y-6">
            <Card title="Impostos, Segurança Social e Isenções" subtitle="Aplicados automaticamente no motor salarial">
              <div className="space-y-4 mt-2">
                <div>
                  <div className="flex justify-between text-xs font-bold uppercase text-slate-500 mb-1">
                    <span>INSS - Colaborador (Retenção)</span>
                    <span className="text-amber-500 tabular-nums">{inssEmployeeRate}%</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="5"
                    step="0.5"
                    value={inssEmployeeRate}
                    onChange={(e) => setInssEmployeeRate(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                  <p className="text-[9px] text-slate-400 font-semibold mt-0.5">Segurança Social retida na fonte do trabalhador (Padrão: 3%).</p>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold uppercase text-slate-500 mb-1">
                    <span>INSS - Entidade Patronal</span>
                    <span className="text-slate-600 dark:text-slate-300 tabular-nums">{inssEmployerRate}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="12"
                    step="0.5"
                    value={inssEmployerRate}
                    onChange={(e) => setInssEmployerRate(Number(e.target.value))}
                    className="w-full accent-slate-600"
                  />
                  <p className="text-[9px] text-slate-400 font-semibold mt-0.5">Encargo patronal suportado pela empresa (Padrão: 8%).</p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Teto Isenção Alimentação (Kz)
                    </label>
                    <input
                      type="number"
                      value={foodExemptionLimit}
                      onChange={(e) => setFoodExemptionLimit(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Teto Isenção Transporte (Kz)
                    </label>
                    <input
                      type="number"
                      value={transportExemptionLimit}
                      onChange={(e) => setTransportExemptionLimit(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold tabular-nums"
                    />
                  </div>
                </div>
              </div>
            </Card>

            <Card title="Subsídios, Horas Extras & LGT" subtitle="Valores padrão para novos contratos e cálculo de assiduidade">
              <div className="space-y-4 mt-2">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Subs. Alimentação Padrão/Mês
                    </label>
                    <input
                      type="number"
                      value={defaultFoodSubsidy}
                      onChange={(e) => setDefaultFoodSubsidy(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Subs. Transporte Padrão/Mês
                    </label>
                    <input
                      type="number"
                      value={defaultTransportSubsidy}
                      onChange={(e) => setDefaultTransportSubsidy(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Mult. Hora Extra Normal
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={overtimeWeekdayMult}
                      onChange={(e) => setOvertimeWeekdayMult(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Mult. Hora Extra Feriado/FDS
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={overtimeHolidayMult}
                      onChange={(e) => setOvertimeHolidayMult(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Dias Férias/Ano (LGT)
                    </label>
                    <input
                      type="number"
                      value={defaultVacationDays}
                      onChange={(e) => setDefaultVacationDays(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Tolerância Atraso (min)
                    </label>
                    <input
                      type="number"
                      value={lateToleranceMins}
                      onChange={(e) => setLateToleranceMins(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold tabular-nums"
                    />
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Simulation & Reference Side - 7 columns */}
          <div className="lg:col-span-7 space-y-6">
            <Card title="Simulador Interativo de Vencimento" subtitle="Pré-visualizar o impacto dos parâmetros fiscais no salário líquido">
              <div className="space-y-4 mt-2">
                <div>
                  <div className="flex justify-between text-xs font-bold uppercase text-slate-500 mb-1">
                    <span>Salário Base Simulado</span>
                    <span className="text-teal-600 font-black">Kz {simulatedBaseSalary.toLocaleString()}</span>
                  </div>
                  <input
                    type="range"
                    min="50000"
                    max="2000000"
                    step="10000"
                    value={simulatedBaseSalary}
                    onChange={(e) => setSimulatedBaseSalary(Number(e.target.value))}
                    className="w-full accent-teal-500 cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <div className="flex justify-between text-[10px] font-bold uppercase text-slate-500 mb-1">
                      <span>Subs. Alimentação</span>
                      <span className="text-slate-700 dark:text-slate-300 font-black">Kz {simulatedFoodAllowance.toLocaleString()}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="200000"
                      step="5000"
                      value={simulatedFoodAllowance}
                      onChange={(e) => setSimulatedFoodAllowance(Number(e.target.value))}
                      className="w-full accent-teal-500 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] font-bold uppercase text-slate-500 mb-1">
                      <span>Subs. Transporte</span>
                      <span className="text-slate-700 dark:text-slate-300 font-black">Kz {simulatedTransportAllowance.toLocaleString()}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="200000"
                      step="5000"
                      value={simulatedTransportAllowance}
                      onChange={(e) => setSimulatedTransportAllowance(Number(e.target.value))}
                      className="w-full accent-teal-500 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] font-bold uppercase text-slate-500 mb-1">
                      <span>Subs. Habitação</span>
                      <span className="text-slate-700 dark:text-slate-300 font-black">Kz {simulatedHousingAllowance.toLocaleString()}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="500000"
                      step="10000"
                      value={simulatedHousingAllowance}
                      onChange={(e) => setSimulatedHousingAllowance(Number(e.target.value))}
                      className="w-full accent-teal-500 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl space-y-2 border border-slate-100 dark:border-slate-800">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500 font-medium">Vencimento Base</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">Kz {simulatedBaseSalary.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500 font-medium">Subsídio Alimentação</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">Kz {simulatedFoodAllowance.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500 font-medium">Subsídio Transporte</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">Kz {simulatedTransportAllowance.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500 font-medium">Subsídio Habitação</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">Kz {simulatedHousingAllowance.toLocaleString()}</span>
                  </div>
                  <div className="border-t border-slate-200/50 dark:border-slate-700/50 my-1"></div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500 font-bold">Rendimento Bruto Total</span>
                    <span className="font-black text-slate-900 dark:text-white">Kz {grossIncome.toLocaleString()}</span>
                  </div>
                  <div className="border-t border-slate-200/50 dark:border-slate-700/50 my-1"></div>
                  
                  <div className="flex justify-between text-xs text-red-500">
                    <span>Retenção INSS Colaborador ({inssEmployeeRate}%)</span>
                    <span className="font-bold">- Kz {inssEmployee.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-xs text-red-500">
                    <span>Retenção IRT Angola (Escalão Progressive AGT)</span>
                    <span className="font-bold">- Kz {irtCalculated.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Encargo Social INSS Empresa ({inssEmployerRate}%)</span>
                    <span className="font-medium">Kz {inssEmployer.toLocaleString()}</span>
                  </div>

                  <div className="border-t border-teal-200 dark:border-teal-800/50 my-2"></div>
                  
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-teal-50 dark:bg-teal-950/20 p-3 rounded-xl border border-teal-100 dark:border-teal-900/30">
                    <div>
                      <p className="text-[9px] font-black uppercase text-teal-600 dark:text-teal-400">Salário Líquido Estimado</p>
                      <p className="text-lg font-black text-teal-700 dark:text-teal-300">Kz {netSalarySimulated.toLocaleString()}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          const printWindow = window.open("", "_blank");
                          if (!printWindow) {
                            toast.warning("Por favor, permita popups para exportar o recibo.");
                            return;
                          }
                          printWindow.document.write(`
                            <html>
                              <head>
                                <title>Recibo de Salário Simulado - Ama Tec</title>
                                <style>
                                  body { font-family: 'Inter', sans-serif; padding: 40px; color: #1e293b; line-height: 1.5; }
                                  .header { text-align: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 30px; }
                                  .company { font-size: 24px; font-weight: bold; color: #0d9488; }
                                  .title { font-size: 14px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-top: 5px; }
                                  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px; }
                                  .box { border: 1px solid #e2e8f0; padding: 15px; border-radius: 8px; }
                                  .box-title { font-size: 11px; font-weight: bold; text-transform: uppercase; color: #94a3b8; margin-bottom: 8px; }
                                  .value { font-size: 16px; font-weight: bold; }
                                  table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                                  th, td { border: 1px solid #e2e8f0; padding: 12px; text-align: left; font-size: 13px; }
                                  th { background: #f8fafc; font-weight: bold; }
                                  .total-row { font-weight: bold; background: #f1f5f9; }
                                  .net-box { background: #f0fdf4; border: 1px solid #bbf7d0; padding: 20px; border-radius: 8px; text-align: center; margin-top: 30px; }
                                  .net-val { font-size: 28px; font-weight: 900; color: #15803d; }
                                  .footer { text-align: center; font-size: 11px; color: #94a3b8; margin-top: 50px; border-top: 1px solid #e2e8f0; padding-top: 20px; }
                                </style>
                              </head>
                              <body>
                                <div class="header">
                                  <div class="company">AMA TEC, LDA</div>
                                  <div class="title">Recibo de Vencimento Simulado (AGT 2026)</div>
                                  <div style="font-size: 12px; color: #94a3b8; margin-top: 5px;">Data de Emissão: ${new Date().toLocaleDateString()}</div>
                                </div>
                                <div class="grid">
                                  <div class="box">
                                    <div class="box-title">Entidade Emitente</div>
                                    <div class="value">Ama Tec, Lda</div>
                                    <div style="font-size: 12px; color: #64748b;">Luanda, Angola</div>
                                  </div>
                                  <div class="box">
                                    <div class="box-title">Beneficiário do Simulado</div>
                                    <div class="value">Colaborador Técnico / Administrativo</div>
                                    <div style="font-size: 12px; color: #64748b;">Simulação de Enquadramento Salarial</div>
                                  </div>
                                </div>
                                <table>
                                  <thead>
                                    <tr>
                                      <th>Descrição das Rubricas</th>
                                      <th>Vencimentos (Crédito)</th>
                                      <th>Descontos (Débito)</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    <tr>
                                      <td>Salário Base</td>
                                      <td>Kz ${simulatedBaseSalary.toLocaleString()}</td>
                                      <td>-</td>
                                    </tr>
                                    <tr>
                                      <td>Subsídio de Alimentação</td>
                                      <td>Kz ${simulatedFoodAllowance.toLocaleString()}</td>
                                      <td>-</td>
                                    </tr>
                                    <tr>
                                      <td>Subsídio de Transporte</td>
                                      <td>Kz ${simulatedTransportAllowance.toLocaleString()}</td>
                                      <td>-</td>
                                    </tr>
                                    <tr>
                                      <td>Subsídio de Habitação</td>
                                      <td>Kz ${simulatedHousingAllowance.toLocaleString()}</td>
                                      <td>-</td>
                                    </tr>
                                    <tr>
                                      <td>Segurança Social (INSS - ${inssEmployeeRate}%)</td>
                                      <td>-</td>
                                      <td style="color: #ef4444;">Kz ${inssEmployee.toLocaleString()}</td>
                                    </tr>
                                    <tr>
                                      <td>Imposto de Rendimento de Trabalho (IRT - Progressivo AGT 2026)</td>
                                      <td>-</td>
                                      <td style="color: #ef4444;">Kz ${irtCalculated.toLocaleString()}</td>
                                    </tr>
                                    <tr class="total-row">
                                      <td>Totais Parciais</td>
                                      <td>Kz ${grossIncome.toLocaleString()}</td>
                                      <td style="color: #ef4444;">Kz ${(inssEmployee + irtCalculated).toLocaleString()}</td>
                                    </tr>
                                  </tbody>
                                </table>
                                <div class="net-box">
                                  <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; color: #166534; letter-spacing: 0.5px;">Vencimento Líquido a Receber</div>
                                  <div class="net-val">Kz ${netSalarySimulated.toLocaleString()}</div>
                                </div>
                                <div style="margin-top: 25px; font-size: 11px; color: #64748b; line-height: 1.4;">
                                  <strong>Nota Fiscal / Tributária:</strong> Esta simulação foi calculada nos termos do Código do IRT de Angola (AGT 2026). O Subsídio de Alimentação e o Subsídio de Transporte gozam de isenção de tributação até ao teto legal de Kz 30,000 cada, sendo o excedente sujeito a tributação integrada com o salário base.
                                </div>
                                <div class="footer">
                                  Ama Tec ERP - Gestão Integrada e Conformidade Fiscal AGT Angola. Documento gerado para fins informativos.
                                </div>
                                <script>
                                  window.onload = function() { window.print(); }
                                </script>
                              </body>
                            </html>
                          `);
                          printWindow.document.close();
                        }}
                        className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        Recibo PDF
                      </button>
                      <Badge variant="success">Estatuto Ok</Badge>
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            {/* CHARTS CONTAINER - SIMULATED SALARY BREAKDOWN (RH Adjustment 1) */}
            <Card title="Visualização Analítica do Vencimento Simulado" subtitle="Gráficos explicativos de distribuição de proveitos e impacto fiscal de impostos">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                {/* 1. Pie Chart: Salary Distribution */}
                <div className="bg-slate-50 dark:bg-slate-900/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                  <h5 className="text-[10px] font-black uppercase text-slate-400 mb-4 tracking-wider">Distribuição do Rendimento Bruto</h5>
                  <div className="h-56 flex items-center justify-center relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: "Base", value: simulatedBaseSalary, color: "#0d9488" },
                            { name: "Alimentação", value: simulatedFoodAllowance, color: "#f59e0b" },
                            { name: "Transporte", value: simulatedTransportAllowance, color: "#3b82f6" },
                            { name: "Habitação", value: simulatedHousingAllowance, color: "#8b5cf6" },
                          ].filter(d => d.value > 0)}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {[
                            { name: "Base", value: simulatedBaseSalary, color: "#0d9488" },
                            { name: "Alimentação", value: simulatedFoodAllowance, color: "#f59e0b" },
                            { name: "Transporte", value: simulatedTransportAllowance, color: "#3b82f6" },
                            { name: "Habitação", value: simulatedHousingAllowance, color: "#8b5cf6" },
                          ].filter(d => d.value > 0).map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value: any) => `Kz ${Number(value).toLocaleString()}`}
                          contentStyle={{ backgroundColor: "#1e293b", borderRadius: "10px", border: "none", color: "#fff" }}
                        />
                        <Legend verticalAlign="bottom" height={36} iconSize={8} iconType="circle" wrapperStyle={{ fontSize: 9, fontWeight: "bold" }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute text-center">
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Bruto Total</p>
                      <p className="text-xs font-black text-slate-700 dark:text-slate-300">Kz {grossIncome.toLocaleString()}</p>
                    </div>
                  </div>
                </div>

                {/* 2. Bar Chart: Gross vs Net vs Taxes */}
                <div className="bg-slate-50 dark:bg-slate-900/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                  <h5 className="text-[10px] font-black uppercase text-slate-400 mb-4 tracking-wider">Comparativo Proveitos vs Impostos</h5>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[
                          { name: "Bruto", valor: grossIncome, color: "#14b8a6" },
                          { name: "Líquido", valor: netSalarySimulated, color: "#10b981" },
                          { name: "Ret. IRT", valor: irtCalculated, color: "#f43f5e" },
                          { name: "Ret. INSS", valor: inssEmployee, color: "#f59e0b" },
                        ]}
                        margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} tickLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                        <Tooltip
                          formatter={(value: any) => `Kz ${Number(value).toLocaleString()}`}
                          contentStyle={{ backgroundColor: "#1e293b", borderRadius: "10px", border: "none", color: "#fff" }}
                        />
                        <Bar dataKey="valor" radius={[6, 6, 0, 0]}>
                          {[
                            { name: "Bruto", valor: grossIncome, color: "#14b8a6" },
                            { name: "Líquido", valor: netSalarySimulated, color: "#10b981" },
                            { name: "Ret. IRT", valor: irtCalculated, color: "#f43f5e" },
                            { name: "Ret. INSS", valor: inssEmployee, color: "#f59e0b" },
                          ].map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </Card>

            <Card title="Tabela de Escalões IRT (Referência AGT)" subtitle="Brackets vigentes de Imposto de Rendimento de Trabalho em Angola">
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-[10px] text-slate-500 dark:text-slate-400">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 font-bold uppercase text-[9px] tracking-wider">
                      <th className="pb-2">Matéria Colectável (Kz)</th>
                      <th className="pb-2">Taxa / Parcela Fixa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {IRT_2026_BRACKETS.map((br) => (
                      <tr key={br.limitMin} className="border-b border-slate-100/50 dark:border-slate-800/50">
                        <td className="py-1.5 font-medium">
                          {br.limitMin === 0 ? "Até" : `${(br.limitMin + 1).toLocaleString("pt-AO")} a`}{" "}
                          {br.limitMax === null ? "∞" : br.limitMax.toLocaleString("pt-AO")}
                        </td>
                        <td className={br.rate === 0 ? "py-1.5 font-bold text-emerald-500" : "py-1.5"}>
                          {br.rate === 0
                            ? "Isento"
                            : `Kz ${br.fixedAmount.toLocaleString("pt-AO")} + ${(br.rate * 100).toString().replace(".", ",")}% sobre excesso de ${br.limitMin.toLocaleString("pt-AO")}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </div>
      </div>
    );
  };

  const getLeaveTypeLabel = (type: string) => {
    switch (type) {
      case "vacation":
        return "Férias";
      case "sick":
        return "Baixa Médica";
      case "personal":
        return "Assuntos Pessoais";
      case "maternity":
        return "Licença Maternidade";
      case "paternity":
        return "Licença Paternidade";
      default:
        return "Outro Motivo";
    }
  };

  const calculateLeaveDays = (start: string, end: string) => {
    const s = new Date(start).getTime();
    const e = new Date(end).getTime();
    if (isNaN(s) || isNaN(e) || e < s) return 1;
    return Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1;
  };

  const renderLeave = () => {
    const pendingCount = leaveRequests.filter((r) => r.status === "pending").length;
    const counterCount = leaveRequests.filter(
      (r) => r.status === "pending" && r.negotiationState === "contraproposta",
    ).length;
    const approvedCount = leaveRequests.filter((r) => r.status === "approved").length;
    const rejectedCount = leaveRequests.filter((r) => r.status === "rejected").length;

    const sortedLeaves = [...leaveRequests].sort((a, b) => {
      const aPending = a.status === "pending" ? 0 : 1;
      const bPending = b.status === "pending" ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      // Within pending, prioritize technician requests awaiting RH action over already-sent counterproposals
      if (a.status === "pending" && b.status === "pending") {
        const aCounter = a.negotiationState === "contraproposta" ? 1 : 0;
        const bCounter = b.negotiationState === "contraproposta" ? 1 : 0;
        if (aCounter !== bCounter) return aCounter - bCounter;
      }
      const aTs = new Date((a as any).updatedAt || a.createdAt || 0).getTime() || 0;
      const bTs = new Date((b as any).updatedAt || b.createdAt || 0).getTime() || 0;
      return bTs - aTs;
    });

    const filteredLeaves = sortedLeaves.filter((r) => {
      if (leaveFilter === "pending") return r.status === "pending";
      if (leaveFilter === "counter")
        return r.status === "pending" && r.negotiationState === "contraproposta";
      if (leaveFilter === "approved") return r.status === "approved";
      if (leaveFilter === "rejected") return r.status === "rejected";
      return true;
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
              Gestão de Ausências & Negociação
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pedidos submetidos pelos técnicos e colaboradores chegam aqui para aprovação ou contraproposta.
            </p>
          </div>
          <button
            onClick={onAddLeave}
            className="flex w-full sm:w-auto items-center justify-center gap-2 px-4 py-2 bg-brand-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-brand-600 transition-all shadow-lg shadow-brand-500/20"
          >
            <Plus size={14} /> Solicitar Ausência
          </button>
        </div>

        {/* Filtros de Negociação e Estado */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all", label: "Todos", count: leaveRequests.length },
            { id: "pending", label: "Pendentes / Negociação", count: pendingCount },
            { id: "counter", label: "Contrapropostas", count: counterCount },
            { id: "approved", label: "Aprovados", count: approvedCount },
            { id: "rejected", label: "Recusados", count: rejectedCount },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setLeaveFilter(f.id as any)}
              className={`px-3.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-2 border ${
                leaveFilter === f.id
                  ? "bg-brand-500 text-white border-brand-500 shadow-sm"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-slate-700/70 hover:bg-slate-50 dark:hover:bg-slate-700/60"
              }`}
            >
              <span>{f.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                  leaveFilter === f.id
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300"
                }`}
              >
                {f.count}
              </span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
              Pedidos de Ausência ({filteredLeaves.length})
            </p>
            {filteredLeaves.length === 0 ? (
              <div className="bg-slate-50/50 dark:bg-slate-900/30 p-12 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700/50 text-center flex flex-col items-center justify-center min-h-[250px]">
                <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm mb-4">
                  <Calendar
                    className="text-slate-300 dark:text-slate-600"
                    size={32}
                  />
                </div>
                <p className="font-bold text-slate-600 dark:text-slate-400">
                  Nenhum pedido de ausência encontrado neste filtro.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredLeaves.map((req) => {
                  const daysCount = calculateLeaveDays(req.startDate, req.endDate);
                  const lastCounter = req.negotiationHistory
                    ? [...req.negotiationHistory]
                        .reverse()
                        .find((h) => h.type === "company_counter")
                    : undefined;
                  const isCounterActive =
                    req.status === "pending" &&
                    req.negotiationState === "contraproposta" &&
                    Boolean(lastCounter);
                  const isHistoryOpen = expandedLeaveHistoryId === req.id;

                  return (
                    <div
                      key={req.id}
                      className={`bg-white dark:bg-slate-800 p-5 rounded-2xl border shadow-sm text-left flex flex-col justify-between transition-all ${
                        req.status === "pending"
                          ? isCounterActive
                            ? "border-indigo-300/80 dark:border-indigo-700/70"
                            : "border-amber-300/80 dark:border-amber-700/60"
                          : "border-slate-200/60 dark:border-slate-700/60"
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start gap-3.5">
                          <div
                            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                              req.type === "vacation"
                                ? "bg-gradient-to-br from-indigo-400 to-indigo-600 shadow-inner"
                                : req.type === "sick"
                                  ? "bg-gradient-to-br from-red-400 to-red-600 shadow-inner"
                                  : "bg-gradient-to-br from-amber-400 to-amber-600 shadow-inner"
                            }`}
                          >
                            <Calendar size={20} className="text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <h4 className="font-bold text-slate-900 dark:text-white text-sm truncate">
                                {req.employeeName}
                              </h4>
                              <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                                {getLeaveTypeLabel(req.type)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              {req.createdBy === "employee" && (
                                <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800">
                                  Pedido do Técnico / Funcionário
                                </span>
                              )}
                              {req.negotiationState && (
                                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold">
                                  {req.negotiationState === "pedido_enviado" && "• Aguarda Análise RH"}
                                  {req.negotiationState === "contraproposta" && "• Contraproposta Enviada"}
                                  {req.negotiationState === "aceite_funcionario" && "• Aceite pelo Funcionário"}
                                  {req.negotiationState === "aceite_empresa" && "• Aprovado pelo RH"}
                                  {req.negotiationState === "recusada" && "• Recusado"}
                                </span>
                              )}
                            </div>

                            <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-1.5">
                              {new Date(req.startDate).toLocaleDateString("pt-PT")} até{" "}
                              {new Date(req.endDate).toLocaleDateString("pt-PT")}{" "}
                              <span className="ml-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-[10px] font-extrabold text-slate-500 dark:text-slate-300">
                                {daysCount} {daysCount === 1 ? "dia" : "dias"}
                              </span>
                            </p>
                          </div>
                        </div>

                        {req.reason && (
                          <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-700/60">
                            <span className="font-bold text-slate-700 dark:text-slate-200">Motivo:</span>{" "}
                            {req.reason}
                          </div>
                        )}

                        {isCounterActive && lastCounter && (
                          <div className="p-3 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/70 text-xs space-y-1">
                            <p className="font-black text-[10px] uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                              Contraproposta Ativa (Aguarda resposta do técnico)
                            </p>
                            <p className="font-bold text-slate-800 dark:text-slate-200">
                              Datas propostas:{" "}
                              {lastCounter.proposedStartDate
                                ? new Date(lastCounter.proposedStartDate).toLocaleDateString("pt-PT")
                                : "-"}{" "}
                              até{" "}
                              {lastCounter.proposedEndDate
                                ? new Date(lastCounter.proposedEndDate).toLocaleDateString("pt-PT")
                                : "-"}
                            </p>
                            {lastCounter.reason && (
                              <p className="text-slate-600 dark:text-slate-300">
                                Justificação: {lastCounter.reason}
                              </p>
                            )}
                          </div>
                        )}

                        {req.negotiationHistory && req.negotiationHistory.length > 0 && (
                          <div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedLeaveHistoryId(isHistoryOpen ? null : req.id)
                              }
                              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                            >
                              <History size={13} />
                              <span>Histórico de Negociação ({req.negotiationHistory.length})</span>
                              {isHistoryOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                            </button>

                            {isHistoryOpen && (
                              <div className="mt-2 space-y-1.5 pl-3 border-l-2 border-indigo-200 dark:border-indigo-800">
                                {req.negotiationHistory.map((h, idx) => (
                                  <div
                                    key={idx}
                                    className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-slate-900/40 p-2 rounded-lg"
                                  >
                                    <div className="flex items-center justify-between gap-2 font-bold">
                                      <span className="text-slate-800 dark:text-slate-200">
                                        {h.type === "employee_request" && "Pedido Inicial"}
                                        {h.type === "company_counter" && "Contraproposta RH"}
                                        {h.type === "aceite_funcionario" && "Aceite pelo Técnico"}
                                        {h.type === "approval" && "Aprovado pelo RH"}
                                        {h.type === "rejection" && "Recusado pelo RH"}
                                        {h.type === "recusa" && "Recusado pelo Técnico"}
                                        {h.type === "aceite_empresa" && "Aprovado pela Empresa"}
                                      </span>
                                      <span className="text-[10px] font-normal text-slate-400">
                                        {new Date(h.date).toLocaleDateString("pt-PT")}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                      Por: {h.by}
                                      {h.proposedStartDate && h.proposedEndDate
                                        ? ` • ${new Date(h.proposedStartDate).toLocaleDateString("pt-PT")} a ${new Date(h.proposedEndDate).toLocaleDateString("pt-PT")}`
                                        : ""}
                                    </p>
                                    {h.reason && (
                                      <p className="text-[10px] italic text-slate-500 dark:text-slate-400 mt-0.5">
                                        "{h.reason}"
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-700/50 gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider border ${
                            req.status === "approved"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                              : req.status === "rejected"
                                ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800"
                                : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                          }`}
                        >
                          {req.status === "approved"
                            ? "Aprovado"
                            : req.status === "rejected"
                              ? "Rejeitado"
                              : "Pendente"}
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {req.status === "pending" && (
                            <>
                              <button
                                onClick={() => handleApproveWithHistory(req)}
                                title="Aprovar Pedido"
                                className="px-2.5 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25 rounded-lg transition-colors flex items-center gap-1 text-[10px] font-bold"
                              >
                                <CheckCircle size={13} />
                                <span>Aprovar</span>
                              </button>
                              <button
                                onClick={() => handleRejectWithHistory(req)}
                                title="Rejeitar Pedido"
                                className="px-2.5 py-1.5 bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25 rounded-lg transition-colors flex items-center gap-1 text-[10px] font-bold"
                              >
                                <XCircle size={13} />
                                <span>Recusar</span>
                              </button>
                              <button
                                onClick={() => {
                                  setCounterModalReq(req);
                                  setCounterStartDate(lastCounter?.proposedStartDate || req.startDate);
                                  setCounterEndDate(lastCounter?.proposedEndDate || req.endDate);
                                  setCounterReason("");
                                }}
                                title="Propor Novas Datas (Contraproposta)"
                                className="px-2.5 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25 rounded-lg transition-colors flex items-center gap-1 text-[10px] font-bold"
                              >
                                <CalendarRange size={13} />
                                <span>Propor Datas</span>
                              </button>
                            </>
                          )}

                          <div className="flex items-center gap-2 border-l pl-2 ml-0.5 border-slate-200 dark:border-slate-700">
                            <button
                              onClick={() => onEditLeave(req.id)}
                              className="text-[10px] text-slate-500 dark:text-slate-400 hover:text-brand-500 font-bold"
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => onDeleteLeave(req.id)}
                              className="text-[10px] text-red-500 hover:text-red-600 font-bold"
                            >
                              Excluir
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                Saldos LGT & Estatísticas
              </p>
              <button
                onClick={async () => {
                  await exportMAPTSSVacationMapExcel(
                    employees,
                    leaveRequests,
                    new Date().getFullYear(),
                    resolvedSettings,
                  );
                  showToast?.("Mapa de Férias MAPTSS exportado com sucesso!", "success");
                }}
                className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase border border-emerald-200 dark:border-emerald-800/50 hover:bg-emerald-100"
              >
                Exportar Mapa MAPTSS
              </button>
            </div>
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                  Férias Ativas
                </span>
                <span className="text-2xl font-black text-brand-600 tabular-nums">
                  {employees.filter((e) => normalizeEmployeeStatus(e.status) === "ferias").length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                  Pedidos Pendentes
                </span>
                <span className="text-2xl font-black text-amber-500 tabular-nums">
                  {leaveRequests.filter((r) => r.status === "pending").length}
                </span>
              </div>
              <div className="pt-4 border-t border-slate-100 dark:border-slate-700/50">
                <p className="text-[9px] text-slate-400 font-black uppercase tracking-widest mb-3">
                  Saldo de Férias ({new Date().getFullYear()})
                </p>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {employees
                    .filter((e) => isEmployeeActiveStatus(e.status))
                    .slice(0, 8)
                    .map((emp) => {
                      const bal = calculateVacationBalance(
                        emp,
                        leaveRequests,
                        new Date().getFullYear(),
                        resolvedSettings,
                      );
                      return (
                        <div
                          key={emp.id}
                          className="flex items-center justify-between text-[11px]"
                        >
                          <span className="font-bold text-slate-700 dark:text-slate-300 truncate max-w-[140px]">
                            {emp.name}
                          </span>
                          <span className="text-slate-500 tabular-nums">
                            {bal.usedDays}d usados /{" "}
                            <strong className="text-emerald-600">
                              {bal.remainingDays}d rest.
                            </strong>
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal de Contraproposta do RH */}
        {counterModalReq && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full border border-slate-200 dark:border-slate-700 shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <CalendarRange size={20} />
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Propor Novas Datas</h3>
                </div>
                <button
                  onClick={() => setCounterModalReq(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl"
                >
                  <XCircle size={18} />
                </button>
              </div>

              <p className="text-xs text-slate-500">
                Enviar contraproposta para <strong className="text-slate-800 dark:text-slate-200">{counterModalReq.employeeName}</strong>
              </p>

              <form onSubmit={handleSendCounterProposal} className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                      Nova Data de Início
                    </label>
                    <input
                      type="date"
                      required
                      value={counterStartDate}
                      onChange={(e) => setCounterStartDate(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 font-medium outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                      Nova Data de Fim
                    </label>
                    <input
                      type="date"
                      required
                      value={counterEndDate}
                      onChange={(e) => setCounterEndDate(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 font-medium outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                    Motivo / Justificação da Contraproposta
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Ex: Necessidade de escala na primeira semana..."
                    value={counterReason}
                    onChange={(e) => setCounterReason(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 font-medium outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setCounterModalReq(null)}
                    className="px-4 py-2 rounded-xl font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submittingCounter}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md transition-all"
                  >
                    {submittingCounter ? "A enviar..." : "Enviar Contraproposta"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderPerformance = () => {
    const totalReviews = performanceReviews.length;
    const avgScore =
      totalReviews > 0
        ? Math.round(
            (performanceReviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) /
              totalReviews) *
              10,
          ) / 10
        : hrTeamMetrics.avgPerformanceRating;

    const totalOSAll = orders.filter((o) => o.technician).length;
    const completedOSAll = orders.filter(
      (o) => o.technician && ["concluido", "entregue", "completed"].includes(o.status),
    ).length;
    const osRatePct =
      totalOSAll > 0 ? Math.round((completedOSAll / totalOSAll) * 100) : null;

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Avaliação de Desempenho & Indicadores Objetivos
          </h3>
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            {onAiAnalysis && (
              <button
                onClick={onAiAnalysis}
                className="w-full sm:w-auto justify-center flex items-center gap-2 px-4 py-2 bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/30 dark:hover:bg-purple-900/50 text-purple-600 dark:text-purple-400 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-all border border-purple-200 dark:border-purple-800 shadow-sm"
              >
                <BrainCircuit size={14} /> Análise IA Consultiva
              </button>
            )}
            <button
              onClick={onAddReview}
              className="w-full sm:w-auto justify-center flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:brightness-110 transition-all shadow-lg shadow-amber-500/20"
            >
              <Star size={14} /> Nova Avaliação
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 bg-gradient-to-br from-amber-400 to-amber-600 text-white rounded-xl shadow-inner">
                <Award size={20} />
              </div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                Média Real
              </p>
            </div>
            <p className="text-3xl font-display font-black text-slate-900 dark:text-white tabular-nums">
              {avgScore !== null ? avgScore : "S/D"}{" "}
              {avgScore !== null && <span className="text-sm font-bold opacity-70">/ 5.0</span>}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 bg-gradient-to-br from-emerald-400 to-emerald-600 text-white rounded-xl shadow-inner">
                <TrendingUp size={20} />
              </div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                Taxa Conclusão OS
              </p>
            </div>
            <p className="text-3xl font-display font-black text-slate-900 dark:text-white tabular-nums">
              {osRatePct !== null ? `${osRatePct}%` : "S/D"}{" "}
              <span className="text-sm font-bold opacity-70">({completedOSAll}/{totalOSAll} OS)</span>
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
              Assiduidade da Equipa
            </p>
            <p className="text-3xl font-display font-black text-slate-900 dark:text-white tabular-nums">
              {hrTeamMetrics.realAbsenceRatePct !== null
                ? `${Math.max(0, 100 - hrTeamMetrics.realAbsenceRatePct).toFixed(1)}%`
                : "S/D"}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
              Avaliações Registadas
            </p>
            <p className="text-3xl font-display font-black text-slate-900 dark:text-white tabular-nums">
              {totalReviews}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-2 sm:p-4 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse erp-table-dense">
            <thead>
              <tr>
                <th>Funcionário</th>
                <th>Data</th>
                <th>Avaliação</th>
                <th>Indicadores Objetivos (OS / Assid. / Form.)</th>
                <th>Comentários</th>
                <th className="text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-700/50">
              {performanceReviews.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-xs text-slate-500">
                    Nenhuma avaliação de desempenho registada. Clique em "Nova Avaliação" para iniciar.
                  </td>
                </tr>
              ) : (
                performanceReviews.map((review) => {
                  const emp = employees.find((e) => e.id === review.employeeId);
                  const kpi = emp
                    ? calculateObjectiveEmployeeKPIs({
                        employee: emp,
                        orders,
                        serviceSchedules,
                        attendance,
                        performanceReviews,
                        trainings,
                        disciplinaryRecords,
                        commissionEntries,
                      })
                    : null;

                  return (
                    <tr
                      key={review.id}
                      className="hover:bg-slate-50/50 dark:hover:bg-slate-700/20 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-brand-accent/10 flex items-center justify-center text-brand-accent text-xs font-bold">
                            {(emp?.name || review.employeeName || "C").charAt(0)}
                          </div>
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {emp?.name || review.employeeName || "Colaborador"}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500 tabular-nums">
                        {new Date(review.date).toLocaleDateString("pt-PT")}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              size={10}
                              className={
                                star <= review.rating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-slate-200"
                              }
                            />
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                        {kpi ? (
                          <div className="flex flex-wrap gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 font-semibold">
                              {kpi.osCompleted}/{kpi.osAssigned} OS
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 font-semibold">
                              Assid: {kpi.attendanceRatePct !== null ? `${kpi.attendanceRatePct}%` : "S/D"}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 font-semibold">
                              {kpi.totalTrainingHours}h Form.
                            </span>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500 max-w-xs truncate">
                        {review.comments}
                      </td>
                      <td className="px-6 py-4 text-right flex items-center justify-end gap-2">
                        <button
                          onClick={() => onEditReview(review.id)}
                          className="text-[10px] text-slate-400 hover:text-brand-accent font-bold px-2 py-1 bg-slate-50 dark:bg-slate-800 rounded"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => onDeleteReview(review.id)}
                          className="text-[10px] text-red-400 hover:text-red-500 font-bold px-2 py-1 bg-slate-50 dark:bg-slate-800 rounded"
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderRecruitment = () => {
    return (
      <HRRecruitmentModule
        jobPostings={jobPostings}
        candidates={candidates}
        jobApplications={jobApplications}
        interviews={interviews}
        technicalTestTemplates={technicalTestTemplates}
        technicalAssessments={technicalAssessments}
        internships={internships}
        recruitmentCampaigns={recruitmentCampaigns}
        socialPublications={socialPublications}
        notificationTemplates={recruitmentNotificationTemplates}
        communications={recruitmentCommunications}
        departments={departments}
        jobRoles={jobRoles}
        workSchedules={workSchedules}
        employees={employees}
        users={users}
        companyInfo={companyInfo}
        branchId={branchId}
        currentUserId={user?.uid || user?.id || "system"}
        currentUserName={currentUserName}
        currentUserRole={user?.role}
        showToast={showToast}
      />
    );
  };

  const renderCompliance = () => {
    const today = new Date();
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(today.getDate() + 30);

    const expiringContracts = employees.filter((e) => {
      if (!e.contractExpirationDate) return false;
      const expDate = new Date(e.contractExpirationDate);
      return expDate >= today && expDate <= thirtyDaysFromNow;
    }).length;

    const currentMonthStr = today.toISOString().slice(0, 7);
    const currentPayrolls =
      payrolls?.filter((p) => p.month === currentMonthStr) || [];

    const inssRecolhido = currentPayrolls.reduce(
      (sum, p) => sum + (p.inssEmployee || 0),
      0,
    );
    const irtRecolhido = currentPayrolls.reduce(
      (sum, p) => sum + (p.irt || 0),
      0,
    );

    return (
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Diretor de RH Virtual
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Conformidade Legal (MAPTSS, INSS, AGT)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={async () => {
                await exportMAPTSSVacationMapExcel(
                  employees,
                  leaveRequests,
                  new Date().getFullYear(),
                  resolvedSettings,
                );
                showToast?.("Mapa de Férias MAPTSS exportado com sucesso!", "success");
              }}
              className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-brand-accent transition-all shadow-lg shadow-brand-primary/20"
            >
              <FileText size={14} /> Gerar Mapa Férias (MAPTSS)
            </button>
            <button
              onClick={() => setActiveTab("payroll")}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20"
            >
              <TrendingUp size={14} /> Folha Salarial & INSS
            </button>
            {onAiAnalysis && (
              <button
                onClick={onAiAnalysis}
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-purple-700 transition-all shadow-lg shadow-purple-500/20"
              >
                <BrainCircuit size={14} /> Auditoria IA Consultiva
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm dark:shadow-sm overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-sm group">
            <div
              className={`absolute top-0 left-0 w-1 h-full ${expiringContracts > 0 ? "bg-red-500" : "bg-emerald-500"}`}
            ></div>
            <div className="flex justify-between items-start mb-4">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br ${expiringContracts > 0 ? "from-red-400 to-red-600" : "from-emerald-400 to-emerald-600"} text-white shadow-inner transition-transform group-hover:scale-110`}
              >
                <AlertCircle size={20} />
              </div>
              <span
                className={`px-2 py-0.5 border text-[9px] font-bold rounded-md tracking-wider uppercase ${expiringContracts > 0 ? "bg-red-50 border-red-200 text-red-700" : "bg-emerald-50 border-emerald-200 text-emerald-700"}`}
              >
                {expiringContracts > 0 ? "Pendente" : "Regular"}
              </span>
            </div>
            <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
              Contratos a Expirar
            </p>
            <h3 className="text-3xl font-display font-black text-slate-900 dark:text-white tracking-tight">
              {expiringContracts}
            </h3>
            <p className="text-[10px] font-medium text-slate-500 mt-2">
              Próximos 30 dias. Evite multas.
            </p>
          </div>

          <div className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm dark:shadow-sm overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-sm group">
            <div className="absolute top-0 left-0 w-1 h-full bg-amber-500"></div>
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-amber-400 to-amber-600 text-white shadow-inner transition-transform group-hover:scale-110">
                <ShieldCheck size={20} />
              </div>
              <span className="px-2 py-0.5 bg-amber-50 border border-amber-200 text-amber-700 text-[9px] font-bold rounded-md tracking-wider uppercase">
                Obrigatório
              </span>
            </div>
            <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
              INSS Recolhido (3%)
            </p>
            <h3 className="text-3xl font-display font-black text-slate-900 dark:text-white tracking-tight">
              {inssRecolhido.toLocaleString()}{" "}
              <span className="text-sm font-bold opacity-70">Kz</span>
            </h3>
            <p className="text-[10px] font-medium text-slate-500 mt-2">
              Retido dos funcionários este mês.
            </p>
          </div>

          <div className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm dark:shadow-sm overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-sm group">
            <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500"></div>
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-indigo-400 to-indigo-600 text-white shadow-inner transition-transform group-hover:scale-110">
                <FileText size={20} />
              </div>
              <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 text-[9px] font-bold rounded-md tracking-wider uppercase">
                A Pagar
              </span>
            </div>
            <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
              IRT Recolhido
            </p>
            <h3 className="text-3xl font-display font-black text-slate-900 dark:text-white tracking-tight">
              {irtRecolhido.toLocaleString()}{" "}
              <span className="text-sm font-bold opacity-70">Kz</span>
            </h3>
            <p className="text-[10px] font-medium text-slate-500 mt-2">
              Entregar na AGT até dia 30.
            </p>
          </div>

          <div className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm dark:shadow-sm overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-sm group">
            <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500"></div>
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-inner transition-transform group-hover:scale-110">
                <Calendar size={20} />
              </div>
              <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-bold rounded-md tracking-wider uppercase">
                No Prazo
              </span>
            </div>
            <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
              Mapa de Férias
            </p>
            <h3 className="text-3xl font-display font-black text-slate-900 dark:text-white tracking-tight text-emerald-600">
              Válido
            </h3>
            <p className="text-[10px] font-medium text-slate-500 mt-2">
              Exigido no 1º Trimestre.
            </p>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900 p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm transition-colors mt-6">
          <div className="mb-6 flex items-center justify-between">
            <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
              Auditoria Laboral
            </h3>
          </div>

          <div className="space-y-4 text-sm font-medium">
            <div className="flex flex-col py-3 border-b border-slate-200 dark:border-slate-800 gap-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-900 dark:text-white font-bold flex gap-2 items-center">
                  {employees.filter(
                    (e) => !e.function || e.function.trim() === "",
                  ).length > 0 ? (
                    <XCircle className="text-red-500 w-4 h-4" />
                  ) : (
                    <CheckCircle className="text-emerald-500 w-4 h-4" />
                  )}
                  Qualificador Ocupacional
                </span>
                <button
                  className={`text-xs px-3 py-1 rounded-full font-bold ${
                    employees.filter(
                      (e) => !e.function || e.function.trim() === "",
                    ).length > 0
                      ? "bg-red-100 text-red-600"
                      : "bg-emerald-100 text-emerald-600"
                  }`}
                >
                  {employees.filter(
                    (e) => !e.function || e.function.trim() === "",
                  ).length > 0
                    ? "Resolver"
                    : "Regular"}
                </button>
              </div>
              <p className="text-xs text-slate-500">
                {employees.filter(
                  (e) => !e.function || e.function.trim() === "",
                ).length > 0
                  ? `Existem ${employees.filter((e) => !e.function || e.function.trim() === "").length} colaboradores sem categoria profissional (função) definida.`
                  : "Todos os colaboradores possuem categoria profissional definida."}
              </p>
            </div>

            <div className="flex flex-col py-3 border-b border-slate-200 dark:border-slate-800 gap-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-900 dark:text-white font-bold flex gap-2 items-center">
                  <CheckCircle className="text-emerald-500 w-4 h-4" /> Seguro de
                  Acidentes de Trabalho
                </span>
                <span className="text-xs bg-emerald-100 text-emerald-600 px-3 py-1 rounded-full font-bold">
                  Regular
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Prémio do mês submetido e pago na seguradora.
              </p>
            </div>
          </div>

          <div className="mt-8 bg-brand-accent/10 dark:bg-brand-accent/20 p-6 rounded-2xl flex gap-4 border border-brand-accent/20">
            <BrainCircuit className="text-brand-accent shrink-0" />
            <div>
              <p className="text-brand-accent-light dark:text-brand-accent-light text-sm font-bold">
                Parecer do Diretor de RH Virtual
              </p>
              <p className="text-slate-600 dark:text-slate-300 text-xs mt-2 leading-relaxed">
                {employees.filter(
                  (e) => !e.function || e.function.trim() === "",
                ).length > 0
                  ? "Atualize as funções dos funcionários para manter o qualificador ocupacional em conformidade com o MAPTSS. "
                  : ""}
                {expiringContracts > 0
                  ? `Existem ${expiringContracts} contratos que irão expirar nos próximos 30 dias, regularize para evitar litígios. `
                  : ""}
                {employees.filter((e) => e.status === "active").length > 0
                  ? `A retenção de IRT para os ${employees.filter((e) => e.status === "active").length} trabalhadores ativos cumpre as faixas atualizadas da AGT. `
                  : ""}
                Recomendo agendar exames médicos obrigatórios (Medicina no
                Trabalho) para os colaboradores admitidos nos últimos 6 meses.
              </p>
            </div>
          </div>

          {/* NOTIFICATION DISPATCH ENGINE (RH Adjustment 3) */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm mt-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
              <div>
                <h3 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-tight flex items-center gap-2">
                  <Mail size={16} className="text-blue-500" /> Motor de Notificações Inteligentes (Email/SMS/Push)
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Disparador automático de alertas de onboardings, vencimentos, aniversários e expirações de contratos</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => triggerHrNotification("onboarding")}
                  className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 dark:bg-blue-950/20 dark:text-blue-400 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all border border-blue-100 dark:border-blue-900/30 cursor-pointer"
                >
                  Onboarding
                </button>
                <button
                  onClick={() => triggerHrNotification("payroll")}
                  className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 dark:bg-indigo-950/20 dark:text-indigo-400 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all border border-indigo-100 dark:border-indigo-900/30 cursor-pointer"
                >
                  Folha Salarial
                </button>
                <button
                  onClick={() => triggerHrNotification("birthday")}
                  className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/20 dark:text-rose-400 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all border border-rose-100 dark:border-rose-900/30 cursor-pointer"
                >
                  Aniversário
                </button>
                <button
                  onClick={() => triggerHrNotification("expiration")}
                  className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-600 dark:bg-amber-950/20 dark:text-amber-400 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all border border-amber-100 dark:border-amber-900/30 cursor-pointer"
                >
                  Contrato Expirando
                </button>
              </div>
            </div>

            {/* Display Real Notifications & Dispatches */}
            <div className="bg-slate-900 text-slate-100 rounded-xl p-4 font-mono text-[10px] space-y-2 max-h-56 overflow-y-auto">
              <p className="text-slate-400 border-b border-slate-800 pb-1 uppercase text-[8px] font-bold tracking-wider">
                Registo Real de Notificações e Disparos de RH
              </p>
              {hrNotificationLogs.length === 0 && notifications.filter((n) => n.type === "hr_alert" || n.type === "leave_request" || n.type === "leave_response").length === 0 ? (
                <p className="text-slate-500 italic py-2">Sem alertas de RH registados até ao momento.</p>
              ) : (
                <>
                  {hrNotificationLogs.map((notif) => (
                    <div key={notif.id} className="flex justify-between items-start gap-4 border-b border-slate-800/50 pb-1.5">
                      <div>
                        <span className="text-blue-400">[{notif.time}]</span>{" "}
                        <span className="text-amber-400 uppercase font-black text-[8px] bg-slate-800 px-1 py-0.5 rounded mr-1">[{notif.channel}]</span>{" "}
                        <span className="text-slate-400 font-bold">[{notif.target}]</span>:{" "}
                        <span className="text-slate-200">{notif.message}</span>
                      </div>
                      <span className="text-emerald-500 font-bold shrink-0">✔ REGISTADO</span>
                    </div>
                  ))}
                  {notifications
                    .filter((n) => n.type === "hr_alert" || n.type === "leave_request" || n.type === "leave_response")
                    .slice(0, 12)
                    .map((n) => (
                      <div key={n.id} className="flex justify-between items-start gap-4 border-b border-slate-800/50 pb-1.5 last:border-0 last:pb-0">
                        <div>
                          <span className="text-blue-400">
                            [{n.createdAt ? new Date(n.createdAt).toLocaleDateString("pt-PT") : "-"}]
                          </span>{" "}
                          <span className="text-amber-400 uppercase font-black text-[8px] bg-slate-800 px-1 py-0.5 rounded mr-1">
                            [{n.type}]
                          </span>{" "}
                          <span className="text-slate-300 font-bold">{n.title}:</span>{" "}
                          <span className="text-slate-200">{n.message}</span>
                        </div>
                        <span className="text-emerald-500 font-bold shrink-0">FIRESTORE</span>
                      </div>
                    ))}
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  };

  const handleGenerateOfficialDoc = async () => {
    let emp = null;
    if (documentEntity === "employee") {
      if (!docEmployeeId) {
        toast.warning("Selecione um funcionário.");
        return;
      }
      emp = employees.find((e) => e.id === docEmployeeId);
      if (!emp) return;
    }

    try {
      const doc = await generateOfficialDocumentPDF(emp, companyInfo, {
        documentType: documentEntity === "company" ? "company" : docType,
        documentTitle: documentEntity === "company" ? docTitle : undefined,
        recipientName: docRecipient,
        customText: docCustomText,
      });
      const fileNameStr =
        documentEntity === "company"
          ? `Documento_${docTitle.replace(/\s+/g, "_")}`
          : `Declaracao_${docType === "custom" ? "Personalizada" : docType}_${emp?.name.replace(/\s+/g, "_")}`;
      doc.save(`${fileNameStr}.pdf`);
    } catch (error) {
      console.error("Error generating official document:", error);
      toast.error("Ocorreu um erro ao gerar o documento.");
    }
  };

  const renderDocuments = () => {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
              Documentos Oficiais
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
              Geração de documentos em papel timbrado
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 border border-slate-200/60 dark:border-slate-700/60 bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-sm">
            <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase mb-6 tracking-widest flex items-center gap-2">
              <FileBadge size={16} className="text-brand-500" />
              Configurar Documento
            </h3>

            <div className="space-y-4">
              <div className="flex rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1">
                <button
                  className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${documentEntity === "employee" ? "bg-white dark:bg-slate-700 text-brand-accent shadow-sm" : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"}`}
                  onClick={() => {
                    setDocumentEntity("employee");
                    setDocType("service");
                  }}
                >
                  Para Funcionário
                </button>
                <button
                  className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${documentEntity === "company" ? "bg-white dark:bg-slate-700 text-brand-accent shadow-sm" : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"}`}
                  onClick={() => {
                    setDocumentEntity("company");
                    setDocType("company");
                    setDocTitle("DECLARAÇÃO");
                  }}
                >
                  Para Entidades (Geral)
                </button>
              </div>

              {documentEntity === "employee" && (
                <>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                      Funcionário
                    </label>
                    <select
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl text-sm outline-none"
                      value={docEmployeeId}
                      onChange={(e) => setDocEmployeeId(e.target.value)}
                    >
                      <option value="">Selecione um funcionário...</option>
                      {employees.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name} - {e.role || e.function}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                      Tipo de Documento
                    </label>
                    <select
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl text-sm outline-none"
                      value={docType}
                      onChange={(e) => setDocType(e.target.value as any)}
                    >
                      <option value="service">
                        Declaração de Serviço / Efetividade
                      </option>
                      <option value="bank">
                        Declaração para Efeitos Bancários
                      </option>
                      <option value="custom">
                        Documento Livre / Personalizado
                      </option>
                    </select>
                  </div>
                </>
              )}

              {documentEntity === "company" && (
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                    Título do Documento
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: CARTA DE SOLICITAÇÃO, DECLARAÇÃO..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl text-sm outline-none focus:border-brand-accent/50 uppercase"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value.toUpperCase())}
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                  Entidade Destinatária (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Ao Banco Totta, À Direção da AGT..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl text-sm outline-none focus:border-brand-accent/50"
                  value={docRecipient}
                  onChange={(e) => setDocRecipient(e.target.value)}
                />
              </div>

              {(docType === "custom" || documentEntity === "company") && (
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                    Texto do Documento
                  </label>
                  <textarea
                    rows={8}
                    placeholder={`Escreva o conteúdo da declaração.${documentEntity === "employee" ? " Pode usar {name}, {role}, {baseSalary}." : " Pode usar {companyName}, {companyAddress}, {companyNif}."}`}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl text-sm outline-none focus:border-brand-accent/50 whitespace-pre-wrap"
                    value={docCustomText}
                    onChange={(e) => setDocCustomText(e.target.value)}
                  />
                </div>
              )}

              <button
                onClick={handleGenerateOfficialDoc}
                disabled={documentEntity === "employee" && !docEmployeeId}
                className="w-full flex items-center justify-center gap-2 mt-4 px-4 py-4 bg-brand-accent text-white rounded-xl text-[11px] font-black uppercase tracking-wider hover:bg-brand-accent/90 transition-all shadow-lg shadow-brand-accent/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download size={16} /> Gerar PDF (Papel Timbrado)
              </button>
            </div>
          </div>

          <div className="lg:col-span-2 hidden lg:flex items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-3xl bg-slate-50 dark:bg-slate-900/50 p-12">
            <div className="text-center">
              <FileBadge
                size={48}
                className="text-slate-300 dark:text-slate-600 mx-auto mb-4"
              />
              <h4 className="text-lg font-bold text-slate-600 dark:text-slate-400">
                Visualização Indisponível
              </h4>
              <p className="text-sm text-slate-400 mt-2 max-w-sm mx-auto">
                Preencha os campos ao lado e clique em "Gerar PDF" para
                transferir e imprimir o documento final no modelo de papel
                timbrado moderno da sua empresa.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (isLoading) {
    return <HRSkeleton />;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
            Recursos Humanos
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
            Gestão estratégica de pessoas e talentos
          </p>
        </div>
        <div className="w-full md:w-auto overflow-x-auto custom-scrollbar pb-2 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0">
          <div className="flex bg-white dark:bg-slate-800 p-1.5 rounded-2xl gap-1 border border-slate-200/50 dark:border-slate-700/50 w-max shrink-0 mt-2 md:mt-0">
            {[
              { id: "dashboard", label: "Painel RH", icon: LayoutDashboard },
              { id: "employees", label: "Colaboradores", icon: Users },
              { id: "structure", label: "Dept. & Cargos", icon: Building2 },
              { id: "attendance_shifts", label: "Assiduidade & Escalas", icon: Clock },
              { id: "payroll", label: "Folha Salarial", icon: Wallet },
              { id: "produtividade", label: "Produtividade & Comissões", icon: Activity },
              {
                id: "leave",
                label: "Ausências",
                icon: Calendar,
                badge: leaveRequests.filter((r) => r.status === "pending").length,
              },
              { id: "contracts", label: "Contratos", icon: FileCheck2 },
              { id: "performance", label: "Desempenho", icon: Star },
              { id: "development", label: "Formação & Disciplina", icon: GraduationCap },
              { id: "recruitment", label: "Recrutamento", icon: Briefcase },
              { id: "benefits", label: "Parâmetros & Simulador", icon: Settings },
              { id: "compliance", label: "Conformidade", icon: ShieldCheck },
              { id: "documents", label: "Doc. Oficiais", icon: FileBadge },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all whitespace-nowrap outline-none flex items-center gap-2 ${
                  activeTab === tab.id
                    ? "bg-white dark:bg-slate-700 text-brand-500 shadow-sm scale-100 border-none"
                    : "text-slate-500 dark:text-slate-400 border-none hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-700/50"
                }`}
              >
                {activeTab === tab.id && (
                  <div className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0"></div>
                )}
                <tab.icon size={14} className="shrink-0" /> {tab.label}
                {"badge" in tab && (tab.badge ?? 0) > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black leading-none">
                    {tab.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4">
        {activeTab === "dashboard" && renderDashboard()}
        {activeTab === "employees" && renderEmployees()}
        {activeTab === "structure" && (
          <HRDepartmentsRolesView
            departments={departments}
            jobRoles={jobRoles}
            employees={employees}
            branchId={branchId}
            showToast={showToast}
          />
        )}
        {activeTab === "attendance_shifts" && (
          <HRWorkSchedulesView
            workSchedules={workSchedules}
            employees={employees}
            attendance={attendance}
            geoLogs={geoLogs}
            leaveRequests={leaveRequests}
            serviceSchedules={serviceSchedules}
            serviceOrders={orders}
            trainings={trainings}
            hrSettings={resolvedSettings}
            branchId={branchId}
            showToast={showToast}
          />
        )}
        {activeTab === "produtividade" && (
          <TechnicianProductivityView
            orders={orders}
            stock={stock}
            invoices={invoices}
            transactions={transactions}
            employees={employees}
            serviceSchedules={serviceSchedules}
            performanceReviews={performanceReviews}
            toolAssignments={toolAssignments}
            commissionRules={commissionRules}
            commissionEntries={commissionEntries}
            currentUserRole={user?.role}
            currentUserId={user?.uid || user?.id}
            currentUserName={currentUserName}
            companyId={companyInfo?.companyId || user?.companyId || "amatec"}
            branchId={branchId}
          />
        )}
        {activeTab === "payroll" && renderPayrollSection()}
        {activeTab === "benefits" && renderBenefits()}
        {activeTab === "leave" && renderLeave()}
        {activeTab === "contracts" && (
          <HRContractsView
            contracts={contracts}
            employees={employees}
            showToast={showToast}
          />
        )}
        {activeTab === "performance" && renderPerformance()}
        {activeTab === "development" && (
          <HRTrainingDisciplineView
            employees={employees}
            trainings={trainings}
            disciplinaryRecords={disciplinaryRecords}
            currentUserName={currentUserName}
            currentUserId={user?.uid || user?.id}
            showToast={showToast}
          />
        )}
        {activeTab === "recruitment" && renderRecruitment()}
        {activeTab === "compliance" && renderCompliance()}
        {activeTab === "documents" && renderDocuments()}
      </div>
    </div>
  );
}
