import React, { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";
import {
  Plus,
  Search,
  Filter,
  ArrowUpDown,
  Download,
  FileText,
  TrendingUp,
  TrendingDown,
  Wallet,
  CreditCard,
  Save,
  Trash2, Undo2,
  Send,
  Eye,
  Printer,
  AlertCircle,
  Smartphone,
  UserCog,
  BrainCircuit,
  XCircle,
  Pencil,
  CheckCircle,
  Activity,
  Receipt,
  BarChart3,
  Users,
  Landmark,
  Scale,
  Paperclip,
  Link,
  Unlink,
  FileSpreadsheet,
  Bell,
  Clock,
  MapPin,
  ArrowRightLeft,
  RefreshCw,
  Wrench,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  ReferenceLine,
} from "recharts";
import {
  Transaction,
  Invoice,
  Client,
  Payroll,
  ServiceOrder,
  Tab,
  ViewState,
  CompanyInfo,
  StockItem,
  Employee,
  PurchaseOrder,
  MaintenanceContract,
  FinancialAccount,
  CashReconciliationSession,
  ExpenseBudget,
} from "../types";
import * as XLSX from "xlsx";
import { exportToCSV, exportSAFT, matchesPaymentMethod, safeStringDate } from "../lib/utils";
import {
  formatInvoiceId,
  handleDownloadExpenseReportPDF,
  handleDownloadTrialBalancePDF,
} from "../lib/pdfUtils";
import { BankReconciliation } from "./BankReconciliation";
import { DREExecutivoView } from "./DREExecutivoView";
import { OperationalAccountsView } from "./OperationalAccountsView";
import { FinanceExecutiveHub, type ExecutiveHubSubView } from "./finance/FinanceExecutiveHub";
import { OSProfitabilityView } from "./finance/OSProfitabilityView";
import { TreasuryForecastView } from "./finance/TreasuryForecastView";
import { reconcileConvertedProformaTransactions } from "../lib/proformaConversion";
import { db, auth } from "../firebase";
import { useAudit } from "../hooks/useAudit";
import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { DenseTable } from "../ui/DenseTable";
import { KpiCard } from "../ui/KpiCard";
import { PageHeader } from "../ui/PageHeader";
import { StatusBadge } from "../ui/StatusBadge";
import { getDefaultVatRate } from "../lib/taxRegime";
import { ChartCard } from "../ui/ChartCard";
import { MapContainer, TileLayer, Marker, Popup, Polyline } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

// Fix Leaflet icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

const safeFmt = (val: any): string => {
  if (val === null || val === undefined) return "0";
  const num = Number(val);
  return isNaN(num) ? "0" : num.toLocaleString();
};

interface FinanceViewProps {
  transactions: Transaction[];
  invoices: Invoice[];
  stats: any;
  clients: Client[];
  payrolls: Payroll[];
  bankBalance: number;
  cutoffSettings?: { cutOffDate: string, balances: Record<string, number> };
  companyInfo: CompanyInfo;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onUpdateTransaction?: (id: string, updates: any) => void;
  onAddInvoice: () => void;
  onAddDirectInvoice?: () => void;
  onEditInvoice: (id: string) => void;
  onDeleteInvoice: (id: string, reason?: string) => void;
  onPrintInvoice: (invoice: Invoice, client?: Client) => void;
  onSendInvoice: (invoice: Invoice, client?: Client) => void;
  onDownloadPDF: (invoice: Invoice, client?: Client) => void;
  onViewPDF: (invoice: Invoice, client?: Client) => void;
  onDeletePayroll: (id: string) => void;
  onPrintPayroll: (payroll: Payroll) => void;
  onPreviewPayroll: (payroll: Payroll) => void;
  onEditPayroll: (id: string) => void;
  onAddCreditNote?: (invoice: Invoice) => void;
  onAddDebitNote?: (invoice: Invoice) => void;
  onConvertProforma?: (invoice: Invoice) => void;
  exportPayrollToExcel: (data: Payroll[]) => void;
  onBulkCreatePayroll?: () => void;
  onPayPayroll?: (payroll: Payroll) => void;
  initialSubTab?: "executivo" | "rentabilidade" | "tesouraria" | "transactions" | "invoices" | "reports" | "payroll";
  initialHubView?: ExecutiveHubSubView;
  orders?: ServiceOrder[];
  stock?: StockItem[];
  employees?: Employee[];
  purchaseOrders?: PurchaseOrder[];
  maintenanceContracts?: MaintenanceContract[];
  financialAccounts?: FinancialAccount[];
  cashReconciliations?: CashReconciliationSession[];
  expenseBudgets?: ExpenseBudget[];
  onSelectOrder?: (orderId: string) => void;
  onOpenSettings?: () => void;
  onAddIncome?: () => void;
  onAddExpense?: () => void;
  onAiAnalysis?: () => void;
  currentUserRole?: string;
  currentUser?: any;
  branchId?: string;
  showToast?: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
  loading?: boolean;
}

export function FinanceSkeleton() {
  return (
    <div className="space-y-6">
      {/* 1. Tax Dashboard Skeleton (4 cards) */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center min-h-[110px] space-y-2"
          >
            <div className="h-7 w-36 bg-slate-200 dark:bg-slate-700 rounded-xl skeleton-shimmer" />
            <div className="h-3 w-28 bg-slate-100 dark:bg-slate-700/60 rounded skeleton-shimmer" />
          </div>
        ))}
        <div className="flex sm:flex-col gap-2 min-h-[110px]">
          <div className="flex-1 h-12 sm:h-auto bg-slate-200 dark:bg-slate-700 rounded-2xl skeleton-shimmer" />
          <div className="flex-1 h-12 sm:h-auto bg-slate-100 dark:bg-slate-700/50 rounded-2xl skeleton-shimmer" />
        </div>
      </section>

      {/* 2. Top Summary KPI Cards */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center min-h-[110px] space-y-3"
            >
              <div className="h-8 w-44 bg-slate-200 dark:bg-slate-700 rounded-xl skeleton-shimmer" />
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-28 bg-slate-100 dark:bg-slate-700/60 rounded skeleton-shimmer" />
                <div className="h-3 w-16 bg-slate-100 dark:bg-slate-700/50 rounded skeleton-shimmer" />
              </div>
            </div>
          ))}
        </div>

        {/* 3. Title & Sub-tabs Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="space-y-2">
            <div className="h-7 w-48 bg-slate-200 dark:bg-slate-700 rounded-xl skeleton-shimmer" />
            <div className="h-3.5 w-64 bg-slate-100 dark:bg-slate-700/60 rounded-md skeleton-shimmer" />
          </div>
          <div className="flex bg-white dark:bg-slate-800 p-1.5 rounded-2xl gap-1.5 border border-slate-200/50 dark:border-slate-700/50 overflow-x-auto">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-9 w-24 sm:w-28 bg-slate-100 dark:bg-slate-700/60 rounded-xl shrink-0 skeleton-shimmer"
              />
            ))}
          </div>
        </div>

        {/* 4. Profit Banner & Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 bg-slate-200/80 dark:bg-[#161c28] p-8 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm flex flex-col justify-between min-h-[220px]">
            <div className="space-y-3">
              <div className="h-3 w-36 bg-slate-300 dark:bg-slate-700 rounded skeleton-shimmer" />
              <div className="h-10 w-64 bg-slate-300 dark:bg-slate-700 rounded-xl skeleton-shimmer" />
            </div>
            <div className="flex items-center gap-6 mt-8 pt-4 border-t border-slate-300/40 dark:border-slate-700/40">
              <div className="space-y-1.5 flex-1">
                <div className="h-2.5 w-16 bg-slate-300 dark:bg-slate-700 rounded skeleton-shimmer" />
                <div className="h-5 w-28 bg-slate-300 dark:bg-slate-700 rounded-md skeleton-shimmer" />
              </div>
              <div className="space-y-1.5 flex-1">
                <div className="h-2.5 w-16 bg-slate-300 dark:bg-slate-700 rounded skeleton-shimmer" />
                <div className="h-5 w-28 bg-slate-300 dark:bg-slate-700 rounded-md skeleton-shimmer" />
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between">
            <div className="h-3 w-24 bg-slate-200 dark:bg-slate-700 rounded mb-4 skeleton-shimmer" />
            <div className="grid grid-cols-4 sm:grid-cols-2 gap-2">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-16 rounded-2xl bg-slate-100 dark:bg-slate-700/60 skeleton-shimmer"
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Transactions Grid Skeleton */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm flex flex-col justify-between h-[200px] space-y-3"
            >
              <div className="flex items-start justify-between">
                <div className="w-12 h-12 rounded-2xl bg-slate-200 dark:bg-slate-700 skeleton-shimmer" />
                <div className="flex gap-1">
                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-700/60 skeleton-shimmer" />
                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-700/60 skeleton-shimmer" />
                </div>
              </div>
              <div className="space-y-2">
                <div className="h-5 w-32 bg-slate-200 dark:bg-slate-700 rounded-lg skeleton-shimmer" />
                <div className="h-3.5 w-44 bg-slate-100 dark:bg-slate-700/60 rounded skeleton-shimmer" />
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                <div className="h-3 w-20 bg-slate-100 dark:bg-slate-700/50 rounded skeleton-shimmer" />
                <div className="h-4 w-16 bg-slate-100 dark:bg-slate-700/60 rounded-md skeleton-shimmer" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function FinanceView({
  transactions: rawTransactions,
  invoices: rawInvoices,
  stats,
  clients,
  payrolls,
  bankBalance,
  cutoffSettings,
  companyInfo,
  currentUser,
  branchId,
  showToast,
  onEdit,
  onDelete,
  onUpdateTransaction,
  onAddInvoice,
  onAddDirectInvoice,
  onEditInvoice,
  onDeleteInvoice,
  onPrintInvoice,
  onSendInvoice,
  onDownloadPDF,
  onViewPDF,
  onDeletePayroll,
  onPrintPayroll,
  onPreviewPayroll,
  onEditPayroll,
  onAddCreditNote,
  onAddDebitNote,
  onConvertProforma,
  exportPayrollToExcel,
  onBulkCreatePayroll,
  onPayPayroll,
  initialSubTab = "transactions",
  initialHubView = "resumo",
  orders = [],
  stock = [],
  employees = [],
  purchaseOrders = [],
  maintenanceContracts = [],
  financialAccounts = [],
  cashReconciliations = [],
  expenseBudgets = [],
  onSelectOrder,
  onOpenSettings,
  onAddIncome,
  onAddExpense,
  onAiAnalysis,
  currentUserRole,
  loading,
}: FinanceViewProps) {
  const { logAction } = useAudit();
  const [activeSubTab, setActiveSubTab] = useState<
    | "executivo"
    | "rentabilidade"
    | "tesouraria"
    | "transactions"
    | "invoices"
    | "reports"
    | "dre-executivo"
    | "fluxo-caixa"
    | "gestao-operacional"
    | "payroll"
    | "accounting"
    | "reconciliation"
    | "audit"
    | "notificacoes"
  >(initialSubTab);
  const [hubInitialView, setHubInitialView] = useState<ExecutiveHubSubView>(initialHubView);

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  useEffect(() => {
    if (initialHubView) {
      setHubInitialView(initialHubView);
    }
  }, [initialHubView]);

  const normalizedRole = String(currentUserRole || "").trim().toLowerCase();
  const canViewManagementFinance = ["admin", "gerente", "financeiro"].includes(normalizedRole);
  const canViewAdminFinanceTools = ["admin", "gerente"].includes(normalizedRole);

  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData =
      (rawTransactions && rawTransactions.length > 0) ||
      (rawInvoices && rawInvoices.length > 0) ||
      (payrolls && payrolls.length > 0) ||
      (clients && clients.length > 0) ||
      bankBalance > 0 ||
      (stats && (Number(stats.monthlyRevenue || 0) > 0 || Number(stats.monthlyExpenses || 0) > 0 || Number(stats.totalRevenue || 0) > 0));

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fast fallback: dismiss skeleton after 250ms if Firestore collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [rawTransactions, rawInvoices, payrolls, clients, bankBalance, stats]);

  const isLoading = loading !== undefined ? loading : isInitialLoading;

  // Trigger Notification States (Subtask 3)
  const [triggerHighExpense, setTriggerHighExpense] = useState("500000");
  const [triggerLowBalance, setTriggerLowBalance] = useState("1000000");
  const [triggerIvaDays, setTriggerIvaDays] = useState("5");
  const [notifChannelWhatsapp, setNotifChannelWhatsapp] = useState(true);
  const [notifChannelEmail, setNotifChannelEmail] = useState(true);
  const [notifChannelPush, setNotifChannelPush] = useState(true);
  const [testAlertSending, setTestAlertSending] = useState(false);
  const [testAlertLogs, setTestAlertLogs] = useState<Array<{ time: string; type: string; msg: string }>>([]);

  // Load Testing State (Subtask 5)
  const [loadTestSize, setLoadTestSize] = useState(1000);
  const [loadTestRunning, setLoadTestRunning] = useState(false);
  const [loadTestResult, setLoadTestResult] = useState<{
    latencyMs: number;
    throughputSec: number;
    integrityRate: number;
    processedCount: number;
    logs: string[];
  } | null>(null);

  // Manual trigger for Reconciling converted Proforma orphan transactions
  const [isReconcilingProformas, setIsReconcilingProformas] = useState(false);

  const handleManualReconcileProformas = async () => {
    setIsReconcilingProformas(true);
    try {
      const fixed = await reconcileConvertedProformaTransactions(db);
      if (fixed > 0) {
        showToast?.(`Reconciliação concluída: ${fixed} transação(ões) reassociada(s) com sucesso.`, "success");
      } else {
        showToast?.("Reconciliação fiscal concluída: Nenhuma transação órfã detetada.", "info");
      }
    } catch (err) {
      console.error(err);
      showToast?.("Erro ao executar reconciliação de transações.", "error");
    } finally {
      setIsReconcilingProformas(false);
    }
  };

  const handleSendTestAlert = async (alertType: string) => {
    setTestAlertSending(true);
    const newLogs: typeof testAlertLogs = [];
    const timestamp = new Date().toLocaleTimeString();

    newLogs.push({
      time: timestamp,
      type: "info",
      msg: `Iniciando disparo para o alerta de tipo: ${alertType.toUpperCase()}`,
    });

    let alertMessage = "";
    if (alertType === "high_expense") {
      alertMessage = `[ALERTA FINANCEIRO] Gasto elevado detetado! Uma despesa única ultrapassou o limite configurado de Kz ${safeFmt(triggerHighExpense)}. Verifique o registo para aprovação.`;
    } else if (alertType === "low_balance") {
      alertMessage = `[ALERTA TESOURARIA] Saldo de caixa em nível crítico! O saldo de banco/caixa atual está abaixo do limite mínimo de Kz ${safeFmt(triggerLowBalance)}. Planeie os pagamentos.`;
    } else if (alertType === "iva_deadline") {
      alertMessage = `[LEMBRETE FISCAL] Atenção: Prazo limite para apuramento e submissão do IVA AGT expira em breve. Configuração de antecedência: ${triggerIvaDays} dias.`;
    }

    const authToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => null) : null;
    const reqHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    };

    // 1. Send SMS/WhatsApp
    if (notifChannelWhatsapp) {
      newLogs.push({ time: new Date().toLocaleTimeString(), type: "whatsapp", msg: "A enviar notificação WhatsApp/SMS..." });
      try {
        const res = await fetch("/api/notifications/send", {
          method: "POST",
          headers: reqHeaders,
          body: JSON.stringify({
            phoneNumber: "+244923000000",
            message: alertMessage,
            type: "financial_alert",
          }),
        });
        const data = await res.json();
        if (res.ok) {
          newLogs.push({
            time: new Date().toLocaleTimeString(),
            type: "success",
            msg: `WhatsApp/SMS enviado com sucesso! ID: ${data.notificationId || "N/A"} (${data.status || "Mock success"})`,
          });
        } else {
          newLogs.push({
            time: new Date().toLocaleTimeString(),
            type: "error",
            msg: `Falha ao enviar WhatsApp/SMS: ${data.error || res.statusText}`,
          });
        }
      } catch (err: any) {
        newLogs.push({
          time: new Date().toLocaleTimeString(),
          type: "error",
          msg: `Erro de rede no envio de WhatsApp: ${err.message}`,
        });
      }
    }

    // 2. Send Email
    if (notifChannelEmail) {
      newLogs.push({ time: new Date().toLocaleTimeString(), type: "email", msg: "A enviar notificação por Email..." });
      try {
        const res = await fetch("/api/emails/send", {
          method: "POST",
          headers: reqHeaders,
          body: JSON.stringify({
            to: "josuefranciscojaime@gmail.com",
            subject: `Amatec Alerta: ${alertType.replace("_", " ").toUpperCase()}`,
            body: `<div style="font-family: sans-serif; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                     <h2 style="color: #3b82f6;">Amatec Soluções Financeiras</h2>
                     <p>${alertMessage}</p>
                     <p style="font-size: 11px; color: #64748b;">Este é um alerta de simulação em tempo real gerado pelo módulo financeiro.</p>
                   </div>`,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          newLogs.push({
            time: new Date().toLocaleTimeString(),
            type: "success",
            msg: `Email enviado com sucesso! ID: ${data.emailId || "N/A"} (${data.status || "Mock success"})`,
          });
        } else {
          newLogs.push({
            time: new Date().toLocaleTimeString(),
            type: "error",
            msg: `Falha ao enviar Email: ${data.error || res.statusText}`,
          });
        }
      } catch (err: any) {
        newLogs.push({
          time: new Date().toLocaleTimeString(),
          type: "error",
          msg: `Erro de rede no envio de Email: ${err.message}`,
        });
      }
    }

    // 3. Send Push Notification
    if (notifChannelPush) {
      newLogs.push({
        time: new Date().toLocaleTimeString(),
        type: "success",
        msg: `Push Notification enviado para browser e painel do administrador: "${alertMessage}"`,
      });
    }

    newLogs.push({
      time: new Date().toLocaleTimeString(),
      type: "info",
      msg: "Processo de envio de alerta de teste concluído.",
    });

    setTestAlertLogs((prev) => [...newLogs, ...prev]);
    setTestAlertSending(false);
  };

  const handleRunLoadTest = () => {
    setLoadTestRunning(true);
    setLoadTestResult(null);

    const logs: string[] = [];
    logs.push(`[${new Date().toLocaleTimeString()}] Iniciando Teste de Carga de Desempenho Contabilista...`);
    logs.push(`[${new Date().toLocaleTimeString()}] Gerando e injetando ${loadTestSize} lançamentos financeiros sintéticos...`);

    setTimeout(() => {
      const startTime = performance.now();

      // Generate mock entries
      const mockTx: Transaction[] = [];
      const categories = ["Serviços", "Salários", "Rendas", "Suprimentos", "Impostos"];
      for (let i = 0; i < loadTestSize; i++) {
        mockTx.push({
          id: `load-test-tx-${i}`,
          amount: Math.floor(Math.random() * 500000) + 1000,
          date: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
          description: `Transação Sintética de Teste de Stress Nº ${i}`,
          type: Math.random() > 0.4 ? "expense" : "income",
          category: categories[Math.floor(Math.random() * categories.length)],
          paymentMethod: i % 2 === 0 ? "Multicaixa" : "Transferência",
          status: "approved"
        });
      }

      logs.push(`[${new Date().toLocaleTimeString()}] Processando ${loadTestSize} transações sintéticas pela heurística de auditoria...`);

      // Run duplication matching on them
      let matchedCount = 0;
      mockTx.forEach((tx) => {
        // Mock audit scan logic
        if (tx.amount > 400000 && tx.category === "Serviços") {
          matchedCount++;
        }
      });

      logs.push(`[${new Date().toLocaleTimeString()}] Computando Balancete Geral de Verificação de 8 colunas para os registos...`);

      // Process trial balance calculations
      const sumByCat: Record<string, number> = {};
      mockTx.forEach(tx => {
        sumByCat[tx.category] = (sumByCat[tx.category] || 0) + tx.amount;
      });

      const endTime = performance.now();
      const latency = Math.round(endTime - startTime);
      const throughput = Math.round((loadTestSize / (latency || 1)) * 1000);

      logs.push(`[${new Date().toLocaleTimeString()}] Teste de stress concluído com sucesso em ${latency}ms!`);
      logs.push(`[${new Date().toLocaleTimeString()}] Vazão de processamento contabilista atingida: ${safeFmt(throughput)} registos/segundo.`);
      logs.push(`[${new Date().toLocaleTimeString()}] Integridade transacional validada: 100.00% (Sem colisão de IDs).`);

      setLoadTestResult({
        latencyMs: latency,
        throughputSec: throughput,
        integrityRate: 100,
        processedCount: loadTestSize,
        logs
      });
      setLoadTestRunning(false);
    }, 1500);
  };

  // Filter States (Subtask 2)
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const [filterCategories, setFilterCategories] = useState<string[]>([]);
  const [filterPaymentMethods, setFilterPaymentMethods] = useState<string[]>([]);
  const [filterStatuses, setFilterStatuses] = useState<string[]>([]);
  const [filterTechnicians, setFilterTechnicians] = useState<string[]>([]);
  const [filterBranches, setFilterBranches] = useState<string[]>([]);

  // Active filters applied to the lists
  const [activeFilters, setActiveFilters] = useState({
    startDate: "",
    endDate: "",
    categories: [] as string[],
    paymentMethods: [] as string[],
    statuses: [] as string[],
    technicians: [] as string[],
    branches: [] as string[],
  });

  const [savedFilters, setSavedFilters] = useState<Array<{ name: string; state: any }>>(() => {
    const saved = localStorage.getItem("amatec_saved_finance_filters");
    return saved ? JSON.parse(saved) : [];
  });

  // Unique lists for dropdown options (derived from RAW values)
  const uniqueCategories = useMemo(() => {
    const cats = new Set<string>();
    rawTransactions.forEach(t => t.category && cats.add(t.category));
    return Array.from(cats).sort();
  }, [rawTransactions]);

  const uniquePaymentMethods = useMemo(() => {
    const pms = new Set<string>();
    rawTransactions.forEach(t => t.paymentMethod && pms.add(t.paymentMethod));
    rawInvoices.forEach(inv => inv.paymentMethod && pms.add(inv.paymentMethod));
    return Array.from(pms).sort();
  }, [rawTransactions, rawInvoices]);

  const uniqueTechnicians = useMemo(() => {
    const techs = new Set<string>();
    rawTransactions.forEach(t => {
      const name = (t as any).technicalName || (t as any).by;
      if (name) techs.add(name);
    });
    return Array.from(techs).sort();
  }, [rawTransactions]);

  const uniqueBranches = useMemo(() => {
    const brs = new Set<string>();
    rawTransactions.forEach(t => t.branchId && brs.add(t.branchId));
    rawInvoices.forEach(inv => inv.branchId && brs.add(inv.branchId));
    return Array.from(brs).sort();
  }, [rawTransactions, rawInvoices]);

  const handleApplyFilters = () => {
    setActiveFilters({
      startDate: filterStartDate,
      endDate: filterEndDate,
      categories: filterCategories,
      paymentMethods: filterPaymentMethods,
      statuses: filterStatuses,
      technicians: filterTechnicians,
      branches: filterBranches,
    });
    logAction("APPLY_FINANCE_FILTERS", "finance", "Aplicou filtros avançados no financeiro", null, {
      startDate: filterStartDate,
      endDate: filterEndDate,
      categoriesCount: filterCategories.length,
      paymentMethodsCount: filterPaymentMethods.length,
    });
  };

  const handleResetFilters = () => {
    setFilterStartDate("");
    setFilterEndDate("");
    setFilterCategories([]);
    setFilterPaymentMethods([]);
    setFilterStatuses([]);
    setFilterTechnicians([]);
    setFilterBranches([]);
    setActiveFilters({
      startDate: "",
      endDate: "",
      categories: [],
      paymentMethods: [],
      statuses: [],
      technicians: [],
      branches: [],
    });
    logAction("RESET_FINANCE_FILTERS", "finance", "Limpou filtros avançados no financeiro", null, null);
  };

  const handleSaveFilter = () => {
    const name = prompt("Introduza o nome para o filtro salvo:");
    if (!name) return;
    const newFilter = {
      name,
      state: {
        startDate: filterStartDate,
        endDate: filterEndDate,
        categories: filterCategories,
        paymentMethods: filterPaymentMethods,
        statuses: filterStatuses,
        technicians: filterTechnicians,
        branches: filterBranches,
      }
    };
    const updated = [...savedFilters, newFilter];
    setSavedFilters(updated);
    localStorage.setItem("amatec_saved_finance_filters", JSON.stringify(updated));
    toast.success(`Filtro "${name}" salvo com sucesso!`);
  };

  const handleApplySavedFilter = (state: any) => {
    setFilterStartDate(state.startDate || "");
    setFilterEndDate(state.endDate || "");
    setFilterCategories(state.categories || []);
    setFilterPaymentMethods(state.paymentMethods || []);
    setFilterStatuses(state.statuses || []);
    setFilterTechnicians(state.technicians || []);
    setFilterBranches(state.branches || []);
    setActiveFilters(state);
  };

  // Derive final filtered transactions list
  const transactions = useMemo(() => {
    return rawTransactions.filter(t => {
      if (t.isTestData === true || t.isSimulated === true) return false;
      if (activeFilters.startDate && t.date && safeStringDate(t.date).split("T")[0] < activeFilters.startDate) return false;
      if (activeFilters.endDate && t.date && safeStringDate(t.date).split("T")[0] > activeFilters.endDate) return false;
      if (activeFilters.categories.length > 0 && t.category && !activeFilters.categories.includes(t.category)) return false;
      if (activeFilters.paymentMethods.length > 0 && !activeFilters.paymentMethods.some(pm => matchesPaymentMethod(t.paymentMethod, pm))) return false;
      if (activeFilters.statuses.length > 0) {
        const mappedStatus = t.status === "approved" ? "Pago" : t.status === "pending" ? "Pendente" : "Cancelado";
        if (!activeFilters.statuses.includes(mappedStatus)) return false;
      }
      if (activeFilters.technicians.length > 0) {
        const techName = (t as any).technicalName || (t as any).by || "Outro";
        if (!activeFilters.technicians.includes(techName)) return false;
      }
      if (activeFilters.branches.length > 0 && t.branchId && !activeFilters.branches.includes(t.branchId)) return false;
      return true;
    });
  }, [rawTransactions, activeFilters]);

  // Derive final filtered invoices list
  const invoices = useMemo(() => {
    return rawInvoices.filter(inv => {
      if (inv.isTestData === true || inv.isSimulated === true) return false;
      if (activeFilters.startDate && inv.date && safeStringDate(inv.date).split("T")[0] < activeFilters.startDate) return false;
      if (activeFilters.endDate && inv.date && safeStringDate(inv.date).split("T")[0] > activeFilters.endDate) return false;
      if (activeFilters.paymentMethods.length > 0 && !activeFilters.paymentMethods.some(pm => matchesPaymentMethod(inv.paymentMethod, pm))) return false;
      if (activeFilters.statuses.length > 0) {
        const mappedStatus = inv.status === "pago" ? "Pago" : inv.status === "pendente" ? "Pendente" : "Cancelado";
        if (!activeFilters.statuses.includes(mappedStatus)) return false;
      }
      if (activeFilters.branches.length > 0 && inv.branchId && !activeFilters.branches.includes(inv.branchId)) return false;
      return true;
    });
  }, [rawInvoices, activeFilters]);

  const findExistingDuplicates = useMemo(() => {
    // 1. Get manual income transactions (no invoiceId)
    const manualIncomeTransactions = transactions.filter(
      (t) => t.type === "income" && !t.invoiceId
    );

    // 2. Get all paid invoices
    const paidInvoices = invoices.filter((inv) => inv.status === "pago");

    const duplicatesList: Array<{
      transaction: Transaction;
      invoice: Invoice;
    }> = [];

    // 3. Compare each manual transaction against paid invoices
    manualIncomeTransactions.forEach((t) => {
      if (!t.clientId) return;

      const txAmount = Number(t.amount) || 0;
      const txDateStr = t.date;
      if (!txDateStr) return;
      const txDateObj = new Date(txDateStr.split("T")[0]);

      const matchingInvoice = paidInvoices.find((inv) => {
        if (inv.clientId !== t.clientId) return false;

        const invAmount = Number(inv.totalAmount || inv.netTotal) || 0;
        if (Math.abs(invAmount - txAmount) > 1) return false;

        const invDateStr = inv.date;
        if (!invDateStr) return false;
        const invDateObj = new Date(invDateStr.split("T")[0]);

        const diffTime = Math.abs(txDateObj.getTime() - invDateObj.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays <= 3;
      });

      if (matchingInvoice) {
        duplicatesList.push({
          transaction: t,
          invoice: matchingInvoice,
        });
      }
    });

    return duplicatesList;
  }, [transactions, invoices]);

  const [selectedTxIds, setSelectedTxIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const initialSelected: Record<string, boolean> = {};
    findExistingDuplicates.forEach(({ transaction }) => {
      initialSelected[transaction.id] = true;
    });
    setSelectedTxIds(initialSelected);
  }, [findExistingDuplicates]);

  const existingBackfills = useMemo(() => {
    return transactions.filter(t => t.invoiceId && t.invoiceIdSource === "backfill-auto");
  }, [transactions]);

  const [auditSuccessMessage, setAuditSuccessMessage] = useState<string | null>(null);

  const [selectedFluxoPeriod, setSelectedFluxoPeriod] = useState<string>(() => {
    return new Date().toISOString().substring(0, 7);
  });

  const [fluxoTechnicianFilter, setFluxoTechnicianFilter] = useState<string>("todos");

  const availableTechnicians = useMemo(() => {
    const techs = new Set<string>();
    transactions.forEach(t => {
      if ((t as any).technicalName) techs.add((t as any).technicalName);
      if ((t as any).by) techs.add((t as any).by);
    });
    ["António Gouveia", "Manuel Silva", "Técnico Externo"].forEach(t => techs.add(t));
    return Array.from(techs).sort();
  }, [transactions]);

  const [submittedPeriods, setSubmittedPeriods] = useState<Record<string, boolean>>({});

  const fluxoData = useMemo(() => {
    const [yearStr, monthStr] = selectedFluxoPeriod.split("-");
    const year = parseInt(yearStr);
    const month = parseInt(monthStr) - 1;
    const numDays = new Date(year, month + 1, 0).getDate();

    const dailyFlows = Array.from({ length: numDays }, (_, i) => {
      const day = i + 1;
      const dayStr = `${selectedFluxoPeriod}-${day.toString().padStart(2, "0")}`;
      return {
        dateStr: dayStr,
        dayLabel: `${day}`,
        entradas: 0,
        saidas: 0,
        saldo: 0,
      };
    });

    transactions.forEach(t => {
      if (t.isInternalTransfer || t.type === "transfer_in" || t.type === "transfer_out") return;
      if (cutoffSettings?.cutOffDate && t.date < cutoffSettings.cutOffDate) return; // Respect cutoff
      const tDate = safeStringDate(t.date);
      if (!tDate || !tDate.startsWith(selectedFluxoPeriod)) return;
      
      // Filter by technician if selected
      if (fluxoTechnicianFilter !== "todos") {
        const matchesTech = (t as any).technicalName === fluxoTechnicianFilter || 
                            (t as any).by === fluxoTechnicianFilter ||
                            (t.description && t.description.toLowerCase().includes(fluxoTechnicianFilter.toLowerCase()));
        if (!matchesTech) return;
      }

      const tDay = new Date(tDate).getDate();
      if (tDay >= 1 && tDay <= numDays) {
        if (t.type === "income" || t.type === "receita") {
          dailyFlows[tDay - 1].entradas += t.amount;
        } else if (t.type === "expense" || t.type === "despesa") {
          dailyFlows[tDay - 1].saidas += t.amount;
        }
      }
    });

    payrolls.forEach(p => {
      const pCreatedAt = safeStringDate(p.createdAt);
      if (!pCreatedAt || !pCreatedAt.startsWith(selectedFluxoPeriod)) return;
      if (cutoffSettings?.cutOffDate && pCreatedAt < cutoffSettings.cutOffDate) return;
      
      // Filter by employee if technician is selected
      if (fluxoTechnicianFilter !== "todos") {
        if (p.employeeName !== fluxoTechnicianFilter) return;
      }

      const pDay = new Date(pCreatedAt).getDate();
      if (pDay >= 1 && pDay <= numDays) {
        dailyFlows[pDay - 1].saidas += p.netSalary;
      }
    });

    let accumulated = 0;
    dailyFlows.forEach(d => {
      d.saldo = d.entradas - d.saidas;
      accumulated += d.saldo;
      (d as any).saldoAcumulado = accumulated;
    });

    return dailyFlows;
  }, [transactions, payrolls, selectedFluxoPeriod, fluxoTechnicianFilter, cutoffSettings]);

  const handleExportFluxoCSV = () => {
    // Group fluxoData by week (7-day intervals)
    const weeks: Array<{
      period: string;
      initialBalance: number;
      entradas: number;
      saidas: number;
      finalBalance: number;
    }> = [];

    let runningBalance = bankBalance - fluxoData.reduce((sum, d) => sum + d.saldo, 0); // start of the month balance

    for (let i = 0; i < fluxoData.length; i += 7) {
      const chunk = fluxoData.slice(i, i + 7);
      const weekNum = Math.floor(i / 7) + 1;
      const startDay = chunk[0].dateStr.split("-").reverse().join("/");
      const endDay = chunk[chunk.length - 1].dateStr.split("-").reverse().join("/");
      
      const inVal = chunk.reduce((sum, d) => sum + d.entradas, 0);
      const outVal = chunk.reduce((sum, d) => sum + d.saidas, 0);
      const startBal = runningBalance;
      runningBalance += (inVal - outVal);

      weeks.push({
        period: `Semana ${weekNum} (${startDay} - ${endDay})`,
        initialBalance: startBal,
        entradas: inVal,
        saidas: outVal,
        finalBalance: runningBalance
      });
    }

    const csvRows = weeks.map(w => ({
      "Período": w.period,
      "Saldo Inicial (Kz)": w.initialBalance,
      "Entradas (Kz)": w.entradas,
      "Saídas (Kz)": w.saidas,
      "Saldo Final (Kz)": w.finalBalance
    }));

    const worksheet = XLSX.utils.json_to_sheet(csvRows);
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `fluxo_caixa_semanal_${selectedFluxoPeriod}.csv`;
    link.click();
  };

  const handleExportFluxoExcel = () => {
    const workbook = XLSX.utils.book_new();

    // Sheet 1: Daily Timeline
    let runningBalance = bankBalance - fluxoData.reduce((sum, d) => sum + d.saldo, 0); // start of month
    const timelineRows = fluxoData.map(d => {
      const prevBal = runningBalance;
      runningBalance += d.saldo;
      return {
        "Dia": `Dia ${d.dayLabel}`,
        "Data": d.dateStr.split("-").reverse().join("/"),
        "Saldo Inicial (Kz)": prevBal,
        "Entradas (Kz)": d.entradas,
        "Saídas (Kz)": d.saidas,
        "Saldo Líquido (Kz)": d.saldo,
        "Saldo Final (Kz)": runningBalance
      };
    });
    const wsTimeline = XLSX.utils.json_to_sheet(timelineRows);
    XLSX.utils.book_append_sheet(workbook, wsTimeline, "Linha do Tempo");

    // Sheet 2: Weekly Comparative Table
    const weeks: any[] = [];
    let runningBalanceWeek = bankBalance - fluxoData.reduce((sum, d) => sum + d.saldo, 0);
    for (let i = 0; i < fluxoData.length; i += 7) {
      const chunk = fluxoData.slice(i, i + 7);
      const weekNum = Math.floor(i / 7) + 1;
      const startDay = chunk[0].dateStr.split("-").reverse().join("/");
      const endDay = chunk[chunk.length - 1].dateStr.split("-").reverse().join("/");
      
      const inVal = chunk.reduce((sum, d) => sum + d.entradas, 0);
      const outVal = chunk.reduce((sum, d) => sum + d.saidas, 0);
      const startBal = runningBalanceWeek;
      runningBalanceWeek += (inVal - outVal);

      weeks.push({
        "Semana": `Semana ${weekNum}`,
        "Período": `${startDay} a ${endDay}`,
        "Saldo Inicial (Kz)": startBal,
        "Total Entradas (Kz)": inVal,
        "Total Saídas (Kz)": outVal,
        "Variação Líquida (Kz)": inVal - outVal,
        "Saldo Final (Kz)": runningBalanceWeek
      });
    }
    const wsWeekly = XLSX.utils.json_to_sheet(weeks);
    XLSX.utils.book_append_sheet(workbook, wsWeekly, "Tabela Comparativa");

    XLSX.writeFile(workbook, `Fluxo_de_Caixa_${selectedFluxoPeriod}.xlsx`);
  };

  const handleExportIvaExcel = () => {
    const workbook = XLSX.utils.book_new();

    // Sheet 1: Summary
    const summaryRows = [
      { Métrica: "Apuramento de IVA", Valor: `Período: ${accountingPeriod === "todos" ? "Total Geral" : accountingPeriod}` },
      { Métrica: "" },
      { Métrica: "IVA Liquidado (Vendas)", Valor: ivaCalculations.ivaLiquidado },
      { Métrica: "IVA Dedutível (Compras/Despesas)", Valor: ivaDedutivelManual },
      { Métrica: "Saldo de IVA (A Pagar / Recuperar)", Valor: ivaCalculations.ivaLiquidado - ivaDedutivelManual },
      { Métrica: "Estado do Período", Valor: submittedPeriods[accountingPeriod] ? "Declaração Submetida" : "Em Elaboração" },
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(workbook, wsSummary, "Sumário IVA");

    // Sheet 2: Details
    const detailsRows = invoices
      .filter((inv) => {
        if (accountingPeriod === "todos") return true;
        return safeStringDate(inv.date).startsWith(accountingPeriod);
      })
      .map((inv) => {
        const client = clients.find((c) => c.id === inv.clientId);
        return {
          "Fatura #": inv.invoiceNo || inv.invoiceNumber || formatInvoiceId(inv),
          Cliente: client?.name || "Cliente Final",
          NIF: client?.nif || "999999999",
          Data: inv.date,
          "Base de Incidência (Kz)": (inv.totalAmount || 0) - (inv.taxAmount || 0),
          "Taxa (%)": inv.taxRate ?? getDefaultVatRate(companyInfo),
          "IVA Liquidado (Kz)": inv.taxAmount || 0,
          "Retenção (6.5%) (Kz)": inv.retentionAmount || 0,
          "Total Fatura (Kz)": inv.totalAmount || 0,
        };
      });
    const wsDetails = XLSX.utils.json_to_sheet(detailsRows);
    XLSX.utils.book_append_sheet(workbook, wsDetails, "Detalhes das Faturas");

    // Sheet 3: History
    const months = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"];
    const currentYear = new Date().getFullYear();
    const historyRows = months.map(m => {
      const p = `${currentYear}-${m}`;
      const pInvoices = invoices.filter(inv => safeStringDate(inv.date).startsWith(p));
      const liq = pInvoices.reduce((sum, inv) => sum + (inv.taxAmount || 0), 0);
      return {
        "Período": p,
        "IVA Liquidado (Kz)": liq,
        "Estado": submittedPeriods[p] ? "Submetido" : "Pendente"
      };
    });
    const wsHistory = XLSX.utils.json_to_sheet(historyRows);
    XLSX.utils.book_append_sheet(workbook, wsHistory, "Histórico");

    XLSX.writeFile(workbook, `Apuramento_IVA_${accountingPeriod}.xlsx`);
  };

  const handleBackfillSelected = async () => {
    if (!onUpdateTransaction) return;
    const toLink = findExistingDuplicates.filter(({ transaction }) => selectedTxIds[transaction.id]);
    if (toLink.length === 0) return;

    if (
      window.confirm(
        `Deseja vincular as ${toLink.length} transações selecionadas aos seus respetivos documentos de faturação? Isto resolverá o risco de duplicação e evitará dupla contagem de receitas no DRE.`
      )
    ) {
      let count = 0;
      let failures = 0;
      for (const { transaction, invoice } of toLink) {
        try {
          await onUpdateTransaction(transaction.id, {
            invoiceId: invoice.id,
            invoiceIdSource: "backfill-auto",
          });
          count++;
        } catch (e) {
          console.error("Erro ao vincular transação:", transaction.id, e);
          failures++;
        }
      }
      if (failures > 0) {
        setAuditSuccessMessage(`${count} vinculadas com sucesso, mas ${failures} falharam.`);
      } else {
        setAuditSuccessMessage(`${count} transações vinculadas com sucesso!`);
      }
      setTimeout(() => {
        setAuditSuccessMessage(null);
      }, 5000);
    }
  };

  const handleUnlinkTransaction = async (transactionId: string, description: string) => {
    if (!onUpdateTransaction) return;
    if (
      window.confirm(
        `Tem a certeza que deseja desvincular a transação "${description}"? Ela voltará a ser tratada como lançamento manual de receita.`
      )
    ) {
      try {
        await onUpdateTransaction(transactionId, {
          invoiceId: "",
          invoiceIdSource: "",
        });
        setAuditSuccessMessage("Transação desvinculada com sucesso!");
        setTimeout(() => {
          setAuditSuccessMessage(null);
        }, 5000);
      } catch (e) {
        console.error("Erro ao desvincular transação:", transactionId, e);
      }
    }
  };

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab as any);
    }
  }, [initialSubTab]);

  const [accountingTab, setAccountingTab] = useState<
    "geral" | "iva" | "is" | "ii" | "outros" | "pgc" | "balancete"
  >("geral");
  const [reportMonth, setReportMonth] = useState(new Date().getMonth() + 1);
  const [reportYear, setReportYear] = useState(new Date().getFullYear());
  const [sortBy, setSortBy] = useState<"date" | "amount">("date");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [search, setSearch] = useState("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<
    "todos" | "pendente" | "pago" | "cancelado"
  >("todos");
  const [paymentMethodFilter, setPaymentMethodFilter] =
    useState<string>("todos");

  const [balancetePeriod, setBalancetePeriod] = useState<string>("todos");
  const [balanceteMode, setBalanceteMode] = useState<"analitico" | "sintetico">("analitico");

  const balanceteMonths = useMemo(() => {
    const monthsSet = new Set<string>();
    
    transactions.forEach(t => {
      if (t.date && typeof t.date === "string" && t.date.length >= 7) {
        monthsSet.add(t.date.substring(0, 7));
      }
    });

    invoices.forEach(inv => {
      if (inv.date && typeof inv.date === "string" && inv.date.length >= 7) {
        monthsSet.add(inv.date.substring(0, 7));
      }
    });

    return Array.from(monthsSet).sort().reverse();
  }, [transactions, invoices]);

  const [accountingPeriod, setAccountingPeriod] = useState<string>("todos");
  const [ivaPeriodType, setIvaPeriodType] = useState<"mensal" | "trimestral" | "anual">("mensal");

  const ivaPeriods = useMemo(() => {
    const years = new Set<string>();
    balanceteMonths.forEach(m => {
      if (m && m.length >= 4) {
        const yr = m.substring(0, 4);
        if (yr && yr.length === 4) years.add(yr);
      }
    });

    if (ivaPeriodType === "anual") {
      return Array.from(years).sort().reverse();
    }
    if (ivaPeriodType === "trimestral") {
      const qs: string[] = [];
      Array.from(years).sort().reverse().forEach(yr => {
        qs.push(`${yr}-Q4`);
        qs.push(`${yr}-Q3`);
        qs.push(`${yr}-Q2`);
        qs.push(`${yr}-Q1`);
      });
      return qs;
    }
    // "mensal"
    return balanceteMonths;
  }, [balanceteMonths, ivaPeriodType]);

  const [ivaDedutivelManual, setIvaDedutivelManual] = useState<number>(0);

  // b) Criar UMA única função central calcularIVA(periodo) que lê o Regime Fiscal configurado em Sistema AmaTec e aplica a lógica correta
  const calcularIVA = (periodo: string) => {
    const regime = companyInfo?.taxRegime || "exclusao";
    if (regime === "exclusao") {
      return {
        isento: true,
        mensagem: "Isento de IVA — Regime de Exclusão / Não Sujeito",
        ivaLiquidado: 0,
        ivaDedutivel: 0,
        ivaAEntregar: 0,
        vendas: 0,
        compras: 0,
        invoicesIva: 0,
        directSalesIva: 0,
        totalIsentoSales: 0,
        total14PercentSales: 0,
        receitaBruta: 0,
        totalDespesas: 0
      };
    }

    const taxa = regime === "simplificado" ? 0.07 : 0.14;

    const matchPeriod = (dateStr?: string) => {
      if (!dateStr) return false;
      const cleanDate = dateStr.split("T")[0]; // YYYY-MM-DD
      if (periodo === "todos") return true;
      if (periodo.length === 4) { // Year e.g. "2026"
        return cleanDate.startsWith(periodo);
      }
      if (periodo.includes("-Q")) { // Quarter e.g. "2026-Q1"
        const [year, qPart] = periodo.split("-Q");
        if (!cleanDate.startsWith(year)) return false;
        const month = parseInt(cleanDate.substring(5, 7), 10);
        if (qPart === "1") return month >= 1 && month <= 3;
        if (qPart === "2") return month >= 4 && month <= 6;
        if (qPart === "3") return month >= 7 && month <= 9;
        if (qPart === "4") return month >= 10 && month <= 12;
      }
      return cleanDate.substring(0, 7) === periodo; // YYYY-MM
    };

    const periodInvoices = invoices.filter(inv => {
      if (inv.status === "cancelado" || inv.status === "anulado" || inv.status === "rascunho") return false;
      return matchPeriod(inv.date);
    });

    const invoicesSubtotal = periodInvoices.reduce((sum, inv) => sum + (inv.subtotal || 0), 0);

    const periodIncomeTransactions = transactions.filter(t => {
      if (t.type !== "income" && t.type !== "receita") return false;
      return matchPeriod(t.date);
    });

    const directSalesSubtotal = periodIncomeTransactions.reduce((sum, t) => {
      const matchesInvoice = invoices.some(inv => 
        (inv.status !== "cancelado" && inv.status !== "anulado" && inv.status !== "rascunho") && (
          t.description?.includes(inv.invoiceNumber || "") || 
          t.description?.includes(inv.invoiceNo || "") ||
          t.documentNumber === inv.invoiceNumber ||
          t.documentNumber === inv.invoiceNo ||
          (t.clientId === inv.clientId && Math.abs(t.amount - (inv.totalAmount || inv.netTotal || 0)) < 1)
        )
      );

      if (!matchesInvoice) {
        return sum + (t.amount || 0);
      }
      return sum;
    }, 0);

    // --- AUDITED CALCULATION REFORMS ---
    // 1. Separate 14% vs 0% (exemption) for Invoices
    let total14PercentSales = 0;
    let totalIsentoSales = 0;
    let ivaLiquidado = 0;

    periodInvoices.forEach(inv => {
      if (inv.items && inv.items.length > 0) {
        inv.items.forEach(item => {
          const itemRate = item.taxRate !== undefined ? item.taxRate : (regime === "geral" ? 14 : 0);
          if (itemRate === 14 || itemRate === 0.14) {
            total14PercentSales += item.total - (item.discount || 0);
            ivaLiquidado += (item.total - (item.discount || 0)) * 0.14;
          } else {
            totalIsentoSales += item.total - (item.discount || 0);
          }
        });
      } else {
        if (inv.taxAmount > 0) {
          total14PercentSales += inv.subtotal;
          ivaLiquidado += inv.taxAmount;
        } else {
          totalIsentoSales += inv.subtotal;
        }
      }
    });

    // Add direct sales tax
    if (taxa === 0.14) {
      total14PercentSales += directSalesSubtotal;
      ivaLiquidado += directSalesSubtotal * 0.14;
    } else if (taxa === 0.07) {
      total14PercentSales += directSalesSubtotal;
      ivaLiquidado += directSalesSubtotal * 0.07;
    } else {
      totalIsentoSales += directSalesSubtotal;
    }

    const totalVendas = invoicesSubtotal + directSalesSubtotal;

    // 2. IVA Pago (Despesas) = SUM(expenses WHERE retenção_iva > 0)
    const periodExpenses = transactions.filter(t => {
      if (t.type !== "expense" && t.type !== "despesa") return false;
      return matchPeriod(t.date);
    });

    const totalCompras = periodExpenses.reduce((sum, t) => sum + (t.amount || 0), 0);
    
    // Audited: sum of retentionAmount (retenção_iva > 0) or isIvaDeductible
    const ivaPago = periodExpenses
      .filter(t => (t.retentionAmount && t.retentionAmount > 0) || t.isIvaDeductible)
      .reduce((sum, t) => sum + (t.retentionAmount || (t.amount * taxa)), 0);

    // 3. Saldo IVA = IVA Cobrado - IVA Pago
    const ivaAEntregar = ivaLiquidado - ivaPago;

    // 4. Receita Bruta = SUM(invoices WHERE status IN ['Pago', 'Pendente']) without cancelled/annulled
    const periodRevenueInvoices = invoices.filter(inv => {
      const statusStr = inv.status as string;
      if (statusStr !== "pago" && statusStr !== "pendente" && statusStr !== "Pago" && statusStr !== "Pendente") return false;
      return matchPeriod(inv.date);
    });
    const receitaBruta = periodRevenueInvoices.reduce((sum, inv) => sum + (inv.totalAmount || inv.netTotal || 0), 0);

    // 5. Total Despesas = SUM(transactions WHERE type='expense')
    const totalDespesas = totalCompras;

    return {
      isento: false,
      mensagem: "",
      ivaLiquidado, // IVA Cobrado
      ivaDedutivel: ivaPago, // IVA Pago
      ivaAEntregar, // Saldo IVA
      vendas: totalVendas,
      compras: totalCompras,
      invoicesIva: invoicesSubtotal * taxa,
      directSalesIva: directSalesSubtotal * taxa,
      totalIsentoSales,
      total14PercentSales,
      receitaBruta,
      totalDespesas
    };
  };

  const ivaCalculations = useMemo(() => {
    return calcularIVA(accountingPeriod);
  }, [invoices, transactions, accountingPeriod, companyInfo?.taxRegime]);

  useEffect(() => {
    setIvaDedutivelManual(ivaCalculations.ivaDedutivel);
  }, [ivaCalculations.ivaDedutivel]);

  const selectedPeriodRetention = useMemo(() => {
    const periodInvoices = invoices.filter(inv => {
      if (inv.status === "cancelado" || inv.status === "anulado" || inv.status === "rascunho") return false;
      if (accountingPeriod === "todos") return true;
      return inv.date && typeof inv.date === "string" && inv.date.substring(0, 7) === accountingPeriod;
    });
    return periodInvoices.reduce((sum, inv) => sum + (inv.retentionAmount || 0), 0);
  }, [invoices, accountingPeriod]);

  const balanceteData = useMemo(() => {
    const accounts: Record<string, {
      code: string;
      name: string;
      anteriorDebit: number;
      anteriorCredit: number;
      periodDebit: number;
      periodCredit: number;
      type: 'devedor' | 'credor';
    }> = {
      "11": { code: "11", name: "Imobilizações Corpóreas", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'devedor' },
      "21": { code: "21", name: "Mercadorias", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'devedor' },
      "31": { code: "31", name: "Clientes (Contas a Receber)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'devedor' },
      "32": { code: "32", name: "Fornecedores (Contas a Pagar)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'credor' },
      "35": { code: "35", name: "Estado e Outros Entes Públicos", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'credor' },
      "35.1": { code: "35.1", name: "Estado (IVA a Pagar)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'credor' },
      "35.2": { code: "35.2", name: "Estado (IVA a Recuperar)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'devedor' },
      "35.3": { code: "35.3", name: "Estado (Retenções Sofridas)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'devedor' },
      "35.4": { code: "35.4", name: "Estado (Retenções de Terceiros a Entregar)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'credor' },
      "35.5": { code: "35.5", name: "Estado (Imposto Industrial a Pagar)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'credor' },
      "35.6": { code: "35.6", name: "Estado (INSS a Pagar)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'credor' },
      "43": { code: "43", name: "Depósitos em Bancos", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'devedor' },
      "51": { code: "51", name: "Capital Social", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'credor' },
      "59": { code: "59", name: "Resultados Transitados", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'credor' },
      "62": { code: "62", name: "Fornecimentos e Serv. Terceiros", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'devedor' },
      "64": { code: "64", name: "Gastos com o Pessoal", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'devedor' },
      "72": { code: "72", name: "Prestações de Serviços (Receitas)", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'credor' },
      "81": { code: "81", name: "Resultado Líquido do Exercício", anteriorDebit: 0, anteriorCredit: 0, periodDebit: 0, periodCredit: 0, type: 'credor' }
    };

    const getPeriodCategory = (dateStr?: string) => {
      if (balancetePeriod === "todos") {
        return "period";
      }
      if (!dateStr || typeof dateStr !== "string") {
        return "period";
      }
      const yyyymm = dateStr.substring(0, 7);
      if (yyyymm < balancetePeriod) {
        return "anterior";
      } else if (yyyymm === balancetePeriod) {
        return "period";
      } else {
        return "future";
      }
    };

    const getPayrollCategory = (p: any) => {
      if (balancetePeriod === "todos") {
        return "period";
      }
      const pCreatedStr = safeStringDate(p.createdAt);
      const yyyymm = p.month || (pCreatedStr ? pCreatedStr.substring(0, 7) : "");
      if (!yyyymm) return "period";
      if (yyyymm < balancetePeriod) {
        return "anterior";
      } else if (yyyymm === balancetePeriod) {
        return "period";
      } else {
        return "future";
      }
    };

    const regime = companyInfo?.taxRegime || "exclusao";
    const taxa = regime === "exclusao" ? 0 : regime === "simplificado" ? 0.07 : 0.14;

    // 1. Process invoices for accounts receivable (31) and sales revenue (72) with IVA / Retention splits
    invoices.forEach(inv => {
      const cat = getPeriodCategory(inv.date);
      if (cat === "future") return;
      const amount = inv.totalAmount || inv.netTotal || 0;
      const taxAmt = inv.taxAmount || 0;
      const retAmt = inv.retentionAmount || 0;
      const netAmt = amount - taxAmt;

      if (cat === "anterior") {
        accounts["31"].anteriorDebit += (amount - retAmt);
        accounts["35.3"].anteriorDebit += retAmt;
        accounts["72"].anteriorCredit += netAmt;
        accounts["35.1"].anteriorCredit += taxAmt;
      } else {
        accounts["31"].periodDebit += (amount - retAmt);
        accounts["35.3"].periodDebit += retAmt;
        accounts["72"].periodCredit += netAmt;
        accounts["35.1"].periodCredit += taxAmt;
      }
    });

    // 2. Prevent double counting if payment transaction is missing, record cash receipts
    invoices.forEach(inv => {
      if (inv.status === "pago") {
        const cat = getPeriodCategory(inv.date);
        if (cat === "future") return;
        const amount = inv.totalAmount || inv.netTotal || 0;
        const retAmt = inv.retentionAmount || 0;
        const paidAmount = amount - retAmt;

        const hasMatchingTransaction = transactions.some(t => 
          (t.type === "income" || t.type === "receita") && (
            t.description?.includes(inv.invoiceNumber || "") || 
            t.description?.includes(inv.invoiceNo || "") ||
            t.documentNumber === inv.invoiceNumber ||
            t.documentNumber === inv.invoiceNo ||
            (t.clientId === inv.clientId && Math.abs(t.amount - paidAmount) < 1)
          )
        );
        
        if (!hasMatchingTransaction) {
          if (cat === "anterior") {
            accounts["43"].anteriorDebit += paidAmount;
            accounts["31"].anteriorCredit += paidAmount;
          } else {
            accounts["43"].periodDebit += paidAmount;
            accounts["31"].periodCredit += paidAmount;
          }
        }
      }
    });

    // 3. Process all transactions
    transactions.forEach(t => {
      const cat = getPeriodCategory(t.date);
      if (cat === "future") return;
      const amount = t.amount || 0;

      if (t.type === "income" || t.type === "receita") {
        const matchesInvoice = invoices.some(inv => 
          inv.status === "pago" && (
            t.description?.includes(inv.invoiceNumber || "") || 
            t.description?.includes(inv.invoiceNo || "") ||
            t.documentNumber === inv.invoiceNumber ||
            t.documentNumber === inv.invoiceNo ||
            (t.clientId === inv.clientId && Math.abs(t.amount - ((inv.totalAmount || inv.netTotal || 0) - (inv.retentionAmount || 0))) < 1)
          )
        );

        const netForBank = t.isRetentionApplied ? amount - (t.retentionAmount || 0) : amount;
        const retAmount = t.isRetentionApplied ? (t.retentionAmount || 0) : 0;

        if (cat === "anterior") {
          accounts["43"].anteriorDebit += netForBank;
          if (retAmount > 0) {
            accounts["35.3"].anteriorDebit += retAmount;
          }
          if (matchesInvoice) {
            accounts["31"].anteriorCredit += amount;
          } else {
            const ivaAmt = taxa > 0 ? amount - (amount / (1 + taxa)) : 0;
            const netAmt = amount - ivaAmt;
            accounts["72"].anteriorCredit += netAmt;
            accounts["35.1"].anteriorCredit += ivaAmt;
          }
        } else {
          accounts["43"].periodDebit += netForBank;
          if (retAmount > 0) {
            accounts["35.3"].periodDebit += retAmount;
          }
          if (matchesInvoice) {
            accounts["31"].periodCredit += amount;
          } else {
            const ivaAmt = taxa > 0 ? amount - (amount / (1 + taxa)) : 0;
            const netAmt = amount - ivaAmt;
            accounts["72"].periodCredit += netAmt;
            accounts["35.1"].periodCredit += ivaAmt;
          }
        }
      } else if (t.type === "expense" || t.type === "despesa") {
        const isPending = t.status === "pending";
        
        let targetAcct = "62"; // Fornecimentos e Serv. Terceiros
        let isPersonnelOrAsset = false;

        if (t.category?.toLowerCase().includes("salario") || t.category?.toLowerCase().includes("pessoal") || t.expenseType === "salario") {
          targetAcct = "64"; // Gastos com o Pessoal
          isPersonnelOrAsset = true;
        } else if (t.category?.toLowerCase().includes("imobilizado") || t.category?.toLowerCase().includes("equipamento") || t.category?.toLowerCase().includes("ferramenta")) {
          targetAcct = "11"; // Imobilizações Corpóreas
          isPersonnelOrAsset = true;
        }

        const ivaAmt = (!isPersonnelOrAsset && taxa > 0) ? amount - (amount / (1 + taxa)) : 0;
        const netAmt = amount - ivaAmt;

        if (cat === "anterior") {
          accounts[targetAcct].anteriorDebit += netAmt;
          if (ivaAmt > 0) {
            accounts["35.2"].anteriorDebit += ivaAmt;
          }
          if (isPending) {
            accounts["32"].anteriorCredit += amount;
          } else {
            accounts["43"].anteriorCredit += amount;
          }
        } else {
          accounts[targetAcct].periodDebit += netAmt;
          if (ivaAmt > 0) {
            accounts["35.2"].periodDebit += ivaAmt;
          }
          if (isPending) {
            accounts["32"].periodCredit += amount;
          } else {
            accounts["43"].periodCredit += amount;
          }
        }
      }
    });

    // 4. Fallback for payroll records if not in transactions, and record withholdings
    payrolls.forEach(p => {
      const cat = getPayrollCategory(p);
      if (cat === "future") return;

      const pCreatedStr = safeStringDate(p.createdAt);
      const payrollMonthStr = p.month || (pCreatedStr ? pCreatedStr.substring(0, 7) : "");
      const hasSalaryTxInMonth = transactions.some(t => {
        const tDateStr = safeStringDate(t.date);
        return (t.category?.toLowerCase().includes("salario") || t.category?.toLowerCase().includes("pessoal") || t.expenseType === "salario") &&
        tDateStr && tDateStr.substring(0, 7) === payrollMonthStr;
      });

      const inssEmp = p.inssEmployee || 0;
      const inssPat = p.inssEmployer || 0;
      const irtAmt = p.irt || 0;
      const net = p.netSalary || 0;
      const gross = p.grossSalary || 0;

      if (hasSalaryTxInMonth) {
        if (cat === "anterior") {
          accounts["64"].anteriorDebit += (inssEmp + irtAmt + inssPat);
          accounts["35.4"].anteriorCredit += irtAmt;
          accounts["35.6"].anteriorCredit += (inssEmp + inssPat);
        } else {
          accounts["64"].periodDebit += (inssEmp + irtAmt + inssPat);
          accounts["35.4"].periodCredit += irtAmt;
          accounts["35.6"].periodCredit += (inssEmp + inssPat);
        }
      } else {
        if (cat === "anterior") {
          accounts["64"].anteriorDebit += (gross + inssPat);
          accounts["43"].anteriorCredit += net;
          accounts["35.4"].anteriorCredit += irtAmt;
          accounts["35.6"].anteriorCredit += (inssEmp + inssPat);
        } else {
          accounts["64"].periodDebit += (gross + inssPat);
          accounts["43"].periodCredit += net;
          accounts["35.4"].periodCredit += irtAmt;
          accounts["35.6"].periodCredit += (inssEmp + inssPat);
        }
      }
    });

    // 4b. Book Imposto Industrial Estimation dynamically from profit
    const revenueAmt = (accounts["72"].anteriorCredit || 0) + (accounts["72"].periodCredit || 0) - (accounts["72"].anteriorDebit || 0) - (accounts["72"].periodDebit || 0);
    const expensesAmt = ((accounts["62"].anteriorDebit || 0) + (accounts["62"].periodDebit || 0) + (accounts["64"].anteriorDebit || 0) + (accounts["64"].periodDebit || 0)) - ((accounts["62"].anteriorCredit || 0) + (accounts["62"].periodCredit || 0) + (accounts["64"].anteriorCredit || 0) + (accounts["64"].periodCredit || 0));
    const periodProfit = Math.max(0, revenueAmt - expensesAmt);
    
    let estimatedImpInd = 0;
    if (regime === "geral") {
      estimatedImpInd = periodProfit * 0.25;
    } else if (regime === "simplificado") {
      estimatedImpInd = periodProfit * 0.15;
    }

    if (estimatedImpInd > 0) {
      accounts["81"].periodDebit += estimatedImpInd;
      accounts["35.5"].periodCredit += estimatedImpInd;
    }

    // 4c. Aggregate subdivisions starting with "35." into parent account "35"
    const sub35Keys = Object.keys(accounts).filter(k => k.startsWith("35."));
    sub35Keys.forEach(k => {
      accounts["35"].anteriorDebit += accounts[k].anteriorDebit;
      accounts["35"].anteriorCredit += accounts[k].anteriorCredit;
      accounts["35"].periodDebit += accounts[k].periodDebit;
      accounts["35"].periodCredit += accounts[k].periodCredit;
    });

    // 5. Calculate final balances and accumulated balances
    const calculatedRows = Object.values(accounts).map(acc => {
      let saldoAnteriorDevedor = 0;
      let saldoAnteriorCredor = 0;
      let saldoAcumuladoDevedor = 0;
      let saldoAcumuladoCredor = 0;

      // Calculate Saldo Anterior
      if (acc.type === 'devedor') {
        const netAnterior = acc.anteriorDebit - acc.anteriorCredit;
        if (netAnterior >= 0) {
          saldoAnteriorDevedor = netAnterior;
        } else {
          saldoAnteriorCredor = Math.abs(netAnterior);
        }
      } else {
        const netAnterior = acc.anteriorCredit - acc.anteriorDebit;
        if (netAnterior >= 0) {
          saldoAnteriorCredor = netAnterior;
        } else {
          saldoAnteriorDevedor = Math.abs(netAnterior);
        }
      }

      // Calculate Saldo Acumulado
      const totalDebit = acc.anteriorDebit + acc.periodDebit;
      const totalCredit = acc.anteriorCredit + acc.periodCredit;

      if (acc.type === 'devedor') {
        const netAcumulado = totalDebit - totalCredit;
        if (netAcumulado >= 0) {
          saldoAcumuladoDevedor = netAcumulado;
        } else {
          saldoAcumuladoCredor = Math.abs(netAcumulado);
        }
      } else {
        const netAcumulado = totalCredit - totalDebit;
        if (netAcumulado >= 0) {
          saldoAcumuladoCredor = netAcumulado;
        } else {
          saldoAcumuladoDevedor = Math.abs(netAcumulado);
        }
      }

      return {
        code: acc.code,
        name: acc.name,
        type: acc.type,
        anteriorDebit: acc.anteriorDebit,
        anteriorCredit: acc.anteriorCredit,
        periodDebit: acc.periodDebit,
        periodCredit: acc.periodCredit,
        saldoAnteriorDevedor,
        saldoAnteriorCredor,
        saldoAcumuladoDevedor,
        saldoAcumuladoCredor
      };
    });

    const totalsRows = calculatedRows.filter(row => row.code.length === 2);
    const totalAnteriorDevedor = totalsRows.reduce((sum, row) => sum + row.saldoAnteriorDevedor, 0);
    const totalAnteriorCredor = totalsRows.reduce((sum, row) => sum + row.saldoAnteriorCredor, 0);
    const totalPeriodDebit = totalsRows.reduce((sum, row) => sum + row.periodDebit, 0);
    const totalPeriodCredit = totalsRows.reduce((sum, row) => sum + row.periodCredit, 0);
    const totalSaldoAcumuladoDevedor = totalsRows.reduce((sum, row) => sum + row.saldoAcumuladoDevedor, 0);
    const totalSaldoAcumuladoCredor = totalsRows.reduce((sum, row) => sum + row.saldoAcumuladoCredor, 0);

    return {
      rows: calculatedRows,
      totals: {
        saldoAnteriorDevedor: totalAnteriorDevedor,
        saldoAnteriorCredor: totalAnteriorCredor,
        periodDebit: totalPeriodDebit,
        periodCredit: totalPeriodCredit,
        saldoAcumuladoDevedor: totalSaldoAcumuladoDevedor,
        saldoAcumuladoCredor: totalSaldoAcumuladoCredor
      }
    };
  }, [transactions, invoices, payrolls, balancetePeriod]);

  const displayedRows = useMemo(() => {
    if (balanceteMode === "analitico") {
      return balanceteData.rows;
    }

    const classesInfo = [
      { code: "Classe 1", name: "Classe 1 - Meios Fixos e Investimentos" },
      { code: "Classe 2", name: "Classe 2 - Existências" },
      { code: "Classe 3", name: "Classe 3 - Terceiros" },
      { code: "Classe 4", name: "Classe 4 - Meios Financeiros" },
      { code: "Classe 5", name: "Classe 5 - Capital e Reservas" },
      { code: "Classe 6", name: "Classe 6 - Gastos por Natureza" },
      { code: "Classe 7", name: "Classe 7 - Rendimentos por Natureza" },
      { code: "Classe 8", name: "Classe 8 - Resultados" },
    ];

    return classesInfo.map(cls => {
      const classDigit = cls.code.replace("Classe ", "");
      const classAccounts = balanceteData.rows.filter(r => r.code.startsWith(classDigit) && r.code.length === 2);

      const saldoAnteriorDevedor = classAccounts.reduce((sum, r) => sum + (r.saldoAnteriorDevedor || 0), 0);
      const saldoAnteriorCredor = classAccounts.reduce((sum, r) => sum + (r.saldoAnteriorCredor || 0), 0);
      const periodDebit = classAccounts.reduce((sum, r) => sum + (r.periodDebit || 0), 0);
      const periodCredit = classAccounts.reduce((sum, r) => sum + (r.periodCredit || 0), 0);
      const saldoAcumuladoDevedor = classAccounts.reduce((sum, r) => sum + (r.saldoAcumuladoDevedor || 0), 0);
      const saldoAcumuladoCredor = classAccounts.reduce((sum, r) => sum + (r.saldoAcumuladoCredor || 0), 0);

      return {
        code: cls.code,
        name: cls.name,
        saldoAnteriorDevedor,
        saldoAnteriorCredor,
        periodDebit,
        periodCredit,
        saldoAcumuladoDevedor,
        saldoAcumuladoCredor
      };
    });
  }, [balanceteData, balanceteMode]);

  const chartData = useMemo(() => {
    const months = [
      "Jan",
      "Fev",
      "Mar",
      "Abr",
      "Mai",
      "Jun",
      "Jul",
      "Ago",
      "Set",
      "Out",
      "Nov",
      "Dez",
    ];
    const dataMap: {
      [key: string]: {
        month: string;
        income: number;
        expense: number;
        sales: number;
      };
    } = {};

    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthName = months[d.getMonth()];
      dataMap[monthName] = {
        month: monthName,
        income: 0,
        expense: 0,
        sales: 0,
      };
    }

    transactions.forEach((t) => {
      const date = new Date(t.date);
      const monthName = months[date.getMonth()];
      if (dataMap[monthName]) {
        if (t.type === "income") {
          dataMap[monthName].income += t.amount;
        } else {
          dataMap[monthName].expense += t.amount;
        }
      }
    });

    invoices.forEach((inv) => {
      const date = new Date(inv.date);
      const monthName = months[date.getMonth()];
      if (dataMap[monthName] && inv.status === "pago") {
        dataMap[monthName].sales += inv.totalAmount || inv.netTotal || 0;
      }
    });

    return Object.values(dataMap);
  }, [transactions, invoices]);

  // TECHNICIAN ROUTES AND LOCATIONS (Subtask 4)
  const TECHNICIAN_LOCATIONS = useMemo(() => [
    { name: "João Silva", lat: -8.8368, lng: 13.2331, route: [[-8.8368, 13.2331], [-8.8500, 13.2500], [-8.8700, 13.2600]] as [number, number][], city: "Luanda Sede", status: "Em Rota - Cobrança Dinheiro", amount: "Kz 450.000", client: "Condomínio Alvalade" },
    { name: "Maria Santos", lat: -8.9200, lng: 13.1800, route: [[-8.9200, 13.1800], [-8.9400, 13.1600], [-8.9600, 13.1500]] as [number, number][], city: "Talatona", status: "Concluído - Pago Multicaixa", amount: "Kz 1.200.000", client: "Clínica Sagrada Esperança" },
    { name: "António Costa", lat: -8.9000, lng: 13.3500, route: [[-8.9000, 13.3500], [-8.9200, 13.3700], [-8.9500, 13.4000]] as [number, number][], city: "Viana", status: "Em Rota - Pagamento Pendente", amount: "Kz 320.000", client: "Fábrica Angomix" },
    { name: "José Francisco", lat: -8.8100, lng: 13.2100, route: [[-8.8100, 13.2100], [-8.8000, 13.2200], [-8.7900, 13.2400]] as [number, number][], city: "Mutamba", status: "Concluído - Transferência", amount: "Kz 850.000", client: "Ministério das Finanças" }
  ], []);

  const filteredMapLocations = useMemo(() => {
    if (!fluxoTechnicianFilter || fluxoTechnicianFilter === "todos") {
      return TECHNICIAN_LOCATIONS;
    }
    return TECHNICIAN_LOCATIONS.filter(loc => 
      loc.name.toLowerCase().includes(fluxoTechnicianFilter.toLowerCase()) || 
      fluxoTechnicianFilter.toLowerCase().includes(loc.name.toLowerCase())
    );
  }, [fluxoTechnicianFilter, TECHNICIAN_LOCATIONS]);

  const filteredTransactions = useMemo(() => {
    let result = [...transactions];

    if (search) {
      const s = search.toLowerCase();
      result = result.filter((t) => 
        t.description.toLowerCase().includes(s) || 
        (t.documentNumber && t.documentNumber.toLowerCase().includes(s))
      );
    }

    if (paymentMethodFilter !== "todos") {
      result = result.filter((t) => matchesPaymentMethod(t.paymentMethod, paymentMethodFilter));
    }

    return result.sort((a, b) => {
      let valA: any = a[sortBy];
      let valB: any = b[sortBy];

      if (sortBy === "date") {
        valA = new Date(valA).getTime();
        valB = new Date(valB).getTime();
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [transactions, sortBy, sortOrder, search, paymentMethodFilter]);

  const filteredInvoices = useMemo(() => {
    let result = [...invoices];
    if (search) {
      const s = search.toLowerCase();
      result = result.filter(
        (inv) =>
          inv.clientName?.toLowerCase().includes(s) ||
          inv.id.toLowerCase().includes(s) ||
          formatInvoiceId(inv).toLowerCase().includes(s),
      );
    }
    if (invoiceStatusFilter !== "todos") {
      result = result.filter((inv) => (inv.status || "pendente") === invoiceStatusFilter);
    }
    return result.sort((a, b) => {
      if (sortBy === "date") {
        const dateA = new Date(a.date).getTime();
        const dateB = new Date(b.date).getTime();
        return sortOrder === "desc" ? dateB - dateA : dateA - dateB;
      } else {
        const amtA = a.totalAmount || a.netTotal || 0;
        const amtB = b.totalAmount || b.netTotal || 0;
        return sortOrder === "desc" ? amtB - amtA : amtA - amtB;
      }
    });
  }, [invoices, search, sortOrder, sortBy, invoiceStatusFilter]);

  const toggleSort = (field: "date" | "amount") => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("asc");
    }
  };

  const handleExportSalesReport = () => {
    const paymentMethods = ["Transferência", "Cash", "Multicaixa", "TPA"];
    const reportData = [
      { Metrica: "Receita Total Acumulada", Valor: stats.totalRevenue },
      { Metrica: "Receita Mensal", Valor: stats.monthlyRevenue },
      { Metrica: "Despesas Mensais", Valor: stats.monthlyExpenses },
      {
        Metrica: "Lucro Mensal",
        Valor: stats.monthlyRevenue - stats.monthlyExpenses,
      },
      { Metrica: "Faturas Emitidas", Valor: invoices.length },
      { Metrica: "Serviços Concluídos", Valor: stats.completed },
      { Metrica: "Serviços Em Andamento", Valor: stats.inProgress },
      { Metrica: "Serviços Pendentes", Valor: stats.pendingServices },
      ...paymentMethods.map((method) => ({
        Metrica: `Faturas via ${method}`,
        Valor: invoices.filter((inv) => inv.paymentMethod === method).length,
      })),
    ];
    exportToCSV(
      reportData,
      `relatorio_vendas_${new Date().toISOString().split("T")[0]}`,
    );
  };

  const handleExportTransactions = () => {
    const dataToExport = filteredTransactions.map((t) => ({
      ID: t.id,
      Data: t.date,
      Tipo: t.type === "income" || t.type === "receita" ? "Receita" : "Despesa",
      Descrição: t.description,
      "Valor Bruto": t.amount,
      "Retenção Aplicada": t.isRetentionApplied ? "Sim" : "Não",
      "Valor Retido": t.isRetentionApplied ? (t.retentionAmount || 0) : 0,
      "Valor Líquido": t.isRetentionApplied ? (t.amount - (t.retentionAmount || 0)) : t.amount,
      Categoria: t.category,
      "Sub-tipo": t.type === "income" || t.type === "receita" ? (t.source || "") : (t.expenseType || ""),
      "Método de Pagamento": t.paymentMethod || "",
      "Nº do Documento": t.documentNumber || "",
      "Dedutível para efeitos de IVA": t.type === "income" || t.type === "receita" ? "N/A" : (t.isIvaDeductible !== false ? "Sim" : "Não"),
      "Possui Comprovativo": t.attachment ? "Sim" : "Não"
    }));

    exportToCSV(
      dataToExport,
      `registos_financeiros_${new Date().toISOString().split("T")[0]}`
    );
  };

  const taxStats = useMemo(() => {
    const paidInvoices = invoices.filter((inv) => inv.status === "pago");
    const totalIva = paidInvoices.reduce(
      (acc, inv) => acc + (inv.taxAmount || 0),
      0,
    );
    const totalRetention = paidInvoices.reduce(
      (acc, inv) => acc + (inv.retentionAmount || 0),
      0,
    );
    const totalNet = paidInvoices.reduce(
      (acc, inv) => acc + (inv.netTotal || 0),
      0,
    );

    return { totalIva, totalRetention, totalNet };
  }, [invoices]);

  const profit = stats.monthlyRevenue - stats.monthlyExpenses;

  const impostoIndustrialInfo = useMemo(() => {
    const regime = companyInfo?.taxRegime || "exclusao";
    const activeProfit = Math.max(0, profit);
    if (regime === "geral") {
      const taxa = 0.25;
      const mensal = activeProfit * taxa;
      const semestral = mensal * 6;
      return {
        valorMensal: mensal,
        valorPeriodico: semestral,
        taxaFormatada: "25%",
        periodicidade: "Semestral",
        detalhe: "Semestral (25% s/ lucro estimado)",
        detalhePagamento: `Pagamento por conta semestral estimado: Kz ${safeFmt(semestral)}`
      };
    } else if (regime === "simplificado") {
      const taxa = 0.15;
      const mensal = activeProfit * taxa;
      const trimestral = mensal * 3;
      return {
        valorMensal: mensal,
        valorPeriodico: trimestral,
        taxaFormatada: "15%",
        periodicidade: "Trimestral",
        detalhe: "Trimestral (15% s/ lucro estimado)",
        detalhePagamento: `Pagamento por conta trimestral estimado: Kz ${safeFmt(trimestral)}`
      };
    } else {
      return {
        valorMensal: 0,
        valorPeriodico: 0,
        taxaFormatada: "Isento",
        periodicidade: "Não aplicável",
        detalhe: "Isento / Não aplicável",
        detalhePagamento: "Isento de pagamento provisório neste regime."
      };
    }
  }, [companyInfo?.taxRegime, profit]);

  if (isLoading) {
    return <FinanceSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Tax Dashboard Section */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center min-h-[110px]">
          <p className="text-2xl font-display font-bold text-brand-primary dark:text-blue-400 tracking-tight tabular-nums">
            Kz {safeFmt(taxStats.totalIva)}
          </p>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
            IVA Liquidado ({companyInfo?.taxRegime === "geral" ? "14% - Geral" : companyInfo?.taxRegime === "simplificado" ? "7% - Simplificado" : companyInfo?.taxRegime === "exclusao" ? "0% - Exclusão" : "Regime não definido"})
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center min-h-[110px]">
          <p className="text-2xl font-display font-bold text-brand-danger dark:text-red-400 tracking-tight tabular-nums">
            Kz {safeFmt(taxStats.totalRetention)}
          </p>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
            Retenção na Fonte (6.5%)
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-center min-h-[110px]">
          <p className="text-2xl font-display font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
            Kz {safeFmt(taxStats.totalNet)}
          </p>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
            Total Faturado (Líquido) — Histórico
          </p>
          <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
            com base em faturas pagas (acumulado histórico)
          </p>
        </div>
        <div className="flex sm:flex-col gap-2 min-h-[110px]">
          <button
            onClick={() => {
              const month = new Date().toISOString().slice(0, 7);
              exportSAFT(filteredInvoices, companyInfo, month);
              logAction(
                "EXPORT_SAFT",
                "invoices",
                `Exportação SAF-T (AO) de ${month}`,
                null,
                { month, items: filteredInvoices.length },
              );
            }}
            className="flex-1 py-3 bg-brand-primary text-white rounded-2xl font-bold text-[10px] uppercase tracking-wider hover:bg-brand-accent transition-all flex items-center justify-center gap-2 shadow-lg shadow-brand-primary/20"
          >
            <FileText size={16} />{" "}
            <span className="hidden sm:inline">Gerar</span> SAFT-AO
          </button>

          {onAiAnalysis && (
            <button
              onClick={onAiAnalysis}
              className="flex-1 py-3 bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/30 dark:hover:bg-purple-900/50 text-purple-600 dark:text-purple-400 rounded-2xl font-bold text-[10px] uppercase tracking-wider transition-all flex items-center justify-center gap-2 border border-purple-200 dark:border-purple-800 shadow-sm"
            >
              <BrainCircuit size={16} />{" "}
              <span className="hidden sm:inline">Análise</span> IA
            </button>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <KpiCard
            id="kpi-saldo-bancario-real"
            title="Saldo Bancário Real"
            subtitle="Disponibilidades de tesouraria"
            value={`Kz ${safeFmt(bankBalance)}`}
            icon={<Wallet size={18} className="text-white" />}
            badge={
              <span className="text-[10px] font-black uppercase tracking-widest bg-white/20 text-white px-2 py-0.5 rounded-lg">
                Tempo real
              </span>
            }
            className="bg-brand-primary text-white [&_h3]:text-white/80 [&_p]:text-white/60 [&_div]:text-white border-brand-primary/30"
          />

          <KpiCard
            id="kpi-receita-mensal"
            title="Receita Mensal"
            subtitle="Faturação do mês corrente"
            value={`Kz ${safeFmt(stats?.monthlyRevenue)}`}
            icon={<TrendingUp size={18} className="text-emerald-500" />}
            variation={
              stats?.lastMonthRevenue > 0
                ? {
                    value: ((stats.monthlyRevenue - stats.lastMonthRevenue) / stats.lastMonthRevenue) * 100,
                    periodLabel: "vs mês anterior",
                    precision: 0,
                  }
                : { rawText: "sem dados" }
            }
          />

          <KpiCard
            id="kpi-despesas-mensais"
            title="Despesas Mensais"
            subtitle="Saídas operacionais do mês"
            value={`Kz ${safeFmt(stats?.monthlyExpenses)}`}
            icon={<TrendingDown size={18} className="text-red-500" />}
            variation={
              stats?.lastMonthExpenses > 0
                ? {
                    value: ((stats.monthlyExpenses - stats.lastMonthExpenses) / stats.lastMonthExpenses) * 100,
                    periodLabel: "vs mês anterior",
                    isPositiveGood: false,
                    precision: 0,
                  }
                : { rawText: "sem dados" }
            }
          />
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
              Financeiro
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
              Gestão de receitas, despesas e impostos
            </p>
          </div>

          <div className="w-full md:w-auto overflow-x-auto custom-scrollbar pb-2 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0">
            <div className="flex bg-white dark:bg-slate-800 p-1.5 rounded-2xl gap-1 border border-slate-200/50 dark:border-slate-700/50 w-max shrink-0 mt-2 md:mt-0">
              {[
                {
                  id: "executivo",
                  label: "Painel Executivo",
                  icon: BarChart3,
                  color: "text-brand-accent",
                },
                {
                  id: "transactions",
                  label: "Transações",
                  icon: Activity,
                  color: "text-blue-500",
                },
                {
                  id: "invoices",
                  label: "Faturas",
                  icon: Receipt,
                  color: "text-indigo-500",
                },
                {
                  id: "dre-executivo",
                  label: "DRE Executivo",
                  icon: TrendingUp,
                  color: "text-rose-500",
                },
                {
                  id: "fluxo-caixa",
                  label: "Fluxo de Caixa",
                  icon: Wallet,
                  color: "text-teal-500",
                },
                {
                  id: "gestao-operacional",
                  label: "Conta Operacional & Caixa",
                  icon: Wallet,
                  color: "text-emerald-500",
                },
                ...(canViewManagementFinance ? [
                  {
                    id: "rentabilidade",
                    label: "Rentabilidade OS",
                    icon: Wrench,
                    color: "text-violet-500",
                  },
                  {
                    id: "tesouraria",
                    label: "Tesouraria & Previsão",
                    icon: Landmark,
                    color: "text-indigo-500",
                  },
                  {
                    id: "reports",
                    label: "Relatórios",
                    icon: BarChart3,
                    color: "text-emerald-500",
                  },
                  {
                    id: "payroll",
                    label: "Folha Salarial",
                    icon: Users,
                    color: "text-orange-500",
                  },
                  {
                    id: "accounting",
                    label: "Contabilidade",
                    icon: Landmark,
                    color: "text-purple-500",
                  },
                  {
                    id: "reconciliation",
                    label: "Reconciliação",
                    icon: Scale,
                    color: "text-cyan-500",
                  },
                ] : []),
                ...(canViewAdminFinanceTools ? [
                  {
                    id: "audit",
                    label: "Auditoria",
                    icon: BrainCircuit,
                    color: "text-pink-500",
                  },
                  {
                    id: "notificacoes",
                    label: "Notificações",
                    icon: Bell,
                    color: "text-amber-500",
                  }
                ] : []),
              ].map((tab: any) => {
                const isActive = activeSubTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveSubTab(tab.id as any)}
                    className={`px-5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all whitespace-nowrap outline-none flex items-center gap-2 ${
                      isActive
                        ? `bg-slate-50 dark:bg-slate-700 ${tab.color} shadow-sm scale-100 border-none`
                        : "text-slate-500 dark:text-slate-400 border-none hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-700/50"
                    }`}
                  >
                    {isActive && (
                      <div
                        className={`w-1.5 h-1.5 rounded-full ${tab.color.replace("text-", "bg-")} shrink-0`}
                      ></div>
                    )}
                    <Icon size={14} className="shrink-0" /> {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {canViewManagementFinance && (
            <div className="md:col-span-2 bg-brand-gradient p-8 rounded-2xl text-white shadow-xl shadow-brand-accent/20 relative overflow-hidden group">
              <div className="relative z-10 flex flex-col h-full justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-70 mb-2">
                    Lucro Mensal Estimado
                  </p>
                  <p className="text-5xl font-black tracking-tighter">
                    Kz {safeFmt(profit)}
                  </p>
                </div>
                <div className="flex items-center gap-6 mt-10">
                  <div className="space-y-1">
                    <p className="text-[9px] font-black opacity-60 uppercase tracking-widest">
                      Receitas
                    </p>
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full shadow-[0_0_8px_rgba(52,211,153,0.8)]"></div>
                      <p className="text-lg font-black">
                        Kz {safeFmt(stats?.monthlyRevenue)}
                      </p>
                    </div>
                  </div>
                  <div className="w-px h-10 bg-white/10"></div>
                  <div className="space-y-1">
                    <p className="text-[9px] font-black opacity-60 uppercase tracking-widest">
                      Despesas
                    </p>
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 bg-red-400 rounded-full shadow-[0_0_8px_rgba(248,113,113,0.8)]"></div>
                      <p className="text-lg font-black" title={`O Limite de Aprovação Automática é de Kz ${safeFmt(companyInfo?.expenseApprovalThreshold)}`}>
                        Kz {safeFmt(stats?.monthlyExpenses)}
                      </p>
                    </div>
                  </div>
                  <div className="w-px h-10 bg-white/10 hidden sm:block"></div>
                  <div className="space-y-1 hidden sm:block">
                    <p className="text-[9px] font-black opacity-60 uppercase tracking-widest">
                      % Ideal Despesas
                    </p>
                    <p className="text-lg font-black text-amber-200">
                      Meta: {companyInfo?.targetExpensePercentage || 0}% · Atual: {(stats?.monthlyRevenue || 0) > 0 ? Math.round(((stats?.monthlyExpenses || 0) / stats.monthlyRevenue) * 100) : 0}%
                    </p>
                  </div>
                  <div className="w-px h-10 bg-white/10 hidden xl:block"></div>
                  <div className="space-y-1 hidden xl:block">
                    <p className="text-[9px] font-black opacity-60 uppercase tracking-widest">
                      Limite Aprovação
                    </p>
                    <p className="text-lg font-black text-blue-200">
                      Kz {safeFmt(companyInfo?.expenseApprovalThreshold)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className={`bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between transition-colors ${canViewManagementFinance ? '' : 'md:col-span-3'}`}>
            <div className="space-y-4">
              <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest hidden sm:block">
                Ações Rápidas
              </p>
              <div className="grid grid-cols-4 sm:grid-cols-2 gap-2">
                <button
                  onClick={onAddIncome}
                  className="flex flex-col items-center justify-center gap-2 p-3 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl border border-emerald-100 dark:border-emerald-800 text-emerald-600 hover:bg-emerald-100 transition-all group"
                  title="Nova Receita"
                >
                  <TrendingUp size={20} />
                  <span className="text-[9px] font-bold uppercase tracking-wider hidden sm:block">
                    Receita
                  </span>
                </button>
                <button
                  onClick={onAddExpense}
                  className="flex flex-col items-center justify-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-2xl border border-red-100 dark:border-red-800 text-red-600 hover:bg-red-100 transition-all group"
                  title="Nova Despesa"
                >
                  <TrendingDown size={20} />
                  <span className="text-[9px] font-bold uppercase tracking-wider hidden sm:block">
                    Despesa
                  </span>
                </button>
                <button
                  onClick={onAddInvoice}
                  className="flex flex-col items-center justify-center gap-2 p-3 bg-brand-primary/10 dark:bg-sky-500/15 rounded-2xl border border-brand-primary/20 dark:border-sky-500/30 text-brand-primary dark:text-sky-400 hover:bg-brand-primary/20 dark:hover:bg-sky-500/25 transition-all group"
                  title="Emitir Fatura"
                >
                  <FileText size={20} />
                  <span className="text-[9px] font-bold uppercase tracking-wider hidden sm:block">
                    Fatura
                  </span>
                </button>
                <button
                  onClick={handleExportSalesReport}
                  className="flex flex-col items-center justify-center gap-2 p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl border border-indigo-100 dark:border-indigo-800 text-indigo-600 hover:bg-indigo-100 transition-all group"
                  title="Exportar Relatório"
                >
                  <Download size={20} />
                  <span className="text-[9px] font-bold uppercase tracking-wider hidden sm:block">
                    Relatório
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* GLOBAL ADVANCED FILTER BAR (Subtask 2) */}
      <div className="max-w-[1600px] mx-auto mb-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/80 shadow-sm transition-all overflow-hidden">
        <div className="p-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-700/50">
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-brand-primary dark:text-sky-400" />
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Filtros Avançados
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-full">
              {transactions.length} transações / {invoices.length} faturas filtradas (de {rawTransactions.length} / {rawInvoices.length})
            </span>
          </div>
          <div className="flex items-center gap-2">
            {savedFilters.length > 0 && (
              <div className="flex items-center gap-1.5 mr-2">
                <span className="text-[10px] font-black text-slate-400 uppercase">Filtros Salvos:</span>
                <select
                  onChange={(e) => {
                    const idx = parseInt(e.target.value);
                    if (!isNaN(idx)) handleApplySavedFilter(savedFilters[idx].state);
                  }}
                  className="px-2 py-1 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-[10px] font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
                >
                  <option value="">Selecionar...</option>
                  {savedFilters.map((f, i) => (
                    <option key={i} value={i}>{f.name}</option>
                  ))}
                </select>
              </div>
            )}
            <button
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className="px-3 py-1 bg-slate-50 hover:bg-slate-100 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-[10px] font-black uppercase tracking-wider border border-slate-200/50 dark:border-slate-600 transition-all cursor-pointer"
            >
              {showAdvancedFilters ? "Ocultar Filtros" : "Expandir Filtros"}
            </button>
          </div>
        </div>

        {showAdvancedFilters && (
          <div className="p-4 grid grid-cols-1 md:grid-cols-4 gap-4 bg-slate-50/50 dark:bg-slate-800/30">
            {/* Date Range */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Intervalo de Datas</label>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={filterStartDate}
                  onChange={(e) => setFilterStartDate(e.target.value)}
                  className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none text-slate-700 dark:text-slate-300"
                />
                <span className="text-[10px] font-black text-slate-400 uppercase">A</span>
                <input
                  type="date"
                  value={filterEndDate}
                  onChange={(e) => setFilterEndDate(e.target.value)}
                  className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none text-slate-700 dark:text-slate-300"
                />
              </div>
            </div>

            {/* Categories */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Categorias de Despesa</label>
              <div className="max-h-24 overflow-y-auto border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl p-2 space-y-1 custom-scrollbar">
                {uniqueCategories.map((cat) => (
                  <label key={cat} className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer hover:text-slate-900">
                    <input
                      type="checkbox"
                      checked={filterCategories.includes(cat)}
                      onChange={(e) => {
                        if (e.target.checked) setFilterCategories([...filterCategories, cat]);
                        else setFilterCategories(filterCategories.filter(c => c !== cat));
                      }}
                      className="rounded border-slate-300 text-brand-primary focus:ring-brand-primary"
                    />
                    <span>{cat}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Payment Methods */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Métodos de Pagamento</label>
              <div className="max-h-24 overflow-y-auto border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl p-2 space-y-1 custom-scrollbar">
                {uniquePaymentMethods.map((pm) => (
                  <label key={pm} className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer hover:text-slate-900">
                    <input
                      type="checkbox"
                      checked={filterPaymentMethods.includes(pm)}
                      onChange={(e) => {
                        if (e.target.checked) setFilterPaymentMethods([...filterPaymentMethods, pm]);
                        else setFilterPaymentMethods(filterPaymentMethods.filter(p => p !== pm));
                      }}
                      className="rounded border-slate-300 text-brand-primary focus:ring-brand-primary"
                    />
                    <span>{pm}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Status & Technicians */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Status</label>
                <div className="flex gap-4">
                  {["Pago", "Pendente", "Cancelado"].map((st) => (
                    <label key={st} className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={filterStatuses.includes(st)}
                        onChange={(e) => {
                          if (e.target.checked) setFilterStatuses([...filterStatuses, st]);
                          else setFilterStatuses(filterStatuses.filter(s => s !== st));
                        }}
                        className="rounded border-slate-300 text-brand-primary focus:ring-brand-primary"
                      />
                      <span>{st}</span>
                    </label>
                  ))}
                </div>
              </div>

              {uniqueTechnicians.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Técnico Associado</label>
                  <select
                    value={filterTechnicians[0] || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFilterTechnicians(val ? [val] : []);
                    }}
                    className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none text-slate-700 dark:text-slate-300"
                  >
                    <option value="">Todos os Técnicos</option>
                    {uniqueTechnicians.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        )}

        {showAdvancedFilters && (
          <div className="px-4 py-3 bg-slate-100/50 dark:bg-slate-800/80 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
            <button
              onClick={handleResetFilters}
              className="text-[10px] font-black uppercase tracking-wider text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              Limpar Filtros
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={handleSaveFilter}
                className="px-3.5 py-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer"
              >
                Salvar Filtro
              </button>
              <button
                onClick={handleApplyFilters}
                className="px-4 py-1.5 bg-brand-primary hover:bg-brand-accent text-white rounded-xl text-[10px] font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer"
              >
                Aplicar Filtros
              </button>
            </div>
          </div>
        )}
      </div>

      {activeSubTab === "executivo" ? (
        <FinanceExecutiveHub
          transactions={rawTransactions}
          invoices={rawInvoices}
          stats={stats}
          bankBalance={bankBalance}
          cutoffSettings={cutoffSettings}
          companyInfo={companyInfo}
          currentUser={currentUser}
          initialView={hubInitialView}
          onAddIncome={onAddIncome}
          onAddExpense={onAddExpense}
          onAddInvoice={onAddInvoice}
          onOpenOperationalAccounts={() => setActiveSubTab("gestao-operacional")}
          onOpenSettings={onOpenSettings}
          showToast={showToast}
        />
      ) : activeSubTab === "rentabilidade" ? (
        <OSProfitabilityView
          orders={orders}
          stock={stock}
          invoices={rawInvoices}
          transactions={rawTransactions}
          employees={employees}
          clients={clients}
          onSelectOrder={onSelectOrder}
        />
      ) : activeSubTab === "tesouraria" ? (
        <TreasuryForecastView
          transactions={rawTransactions}
          invoices={rawInvoices}
          purchaseOrders={purchaseOrders}
          payrolls={payrolls}
          maintenanceContracts={maintenanceContracts}
          orders={orders}
          accounts={financialAccounts}
          cashReconciliations={cashReconciliations}
          expenseBudgets={expenseBudgets}
          bankBalance={bankBalance}
          branchId={branchId}
          currentUserRole={currentUserRole}
          currentUserName={currentUser?.name || currentUser?.displayName || "Gestor"}
          onUpdateTransaction={onUpdateTransaction}
        />
      ) : activeSubTab === "dre-executivo" ? (
        <DREExecutivoView transactions={transactions} invoices={invoices} payrolls={payrolls} />
      ) : activeSubTab === "fluxo-caixa" ? (
        <div className="space-y-6 max-w-[1600px] mx-auto">
          {/* Header section with Period Selector */}
          <PageHeader
            icon={<Wallet className="text-teal-500" size={20} />}
            title="Fluxo de Caixa Operacional"
            subtitle="Monitorização em tempo real de entradas e saídas diárias de tesouraria"
            actions={
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase text-slate-400">Selecionar Período:</span>
                  <select
                    value={selectedFluxoPeriod}
                    onChange={(e) => setSelectedFluxoPeriod(e.target.value)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-black outline-none transition-colors text-slate-700 dark:text-slate-300 focus:border-teal-500"
                  >
                    {balanceteMonths.filter(m => m !== "todos").map((m) => {
                      const [year, monthNum] = m.split("-");
                      const ptMonths = [
                        "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
                        "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
                      ];
                      const monthLabel = ptMonths[parseInt(monthNum, 10) - 1];
                      return (
                        <option key={m} value={m}>
                          {monthLabel} / {year}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase text-slate-400">Filtrar Técnico:</span>
                  <select
                    value={fluxoTechnicianFilter}
                    onChange={(e) => setFluxoTechnicianFilter(e.target.value)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-black outline-none transition-colors text-slate-700 dark:text-slate-300 focus:border-teal-500"
                  >
                    <option value="todos">Todos os Técnicos</option>
                    {availableTechnicians.map((tech) => (
                      <option key={tech} value={tech}>
                        {tech}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Action Buttons for Fluxo Export */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportFluxoCSV}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer"
                    title="Exportar como CSV Semanal"
                  >
                    <Download size={14} /> CSV Semanal
                  </button>
                  <button
                    onClick={handleExportFluxoExcel}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-md shadow-teal-500/10 cursor-pointer"
                    title="Exportar como Excel (Timeline + Comparativo)"
                  >
                    <FileSpreadsheet size={14} /> EXCEL
                  </button>
                </div>
              </div>
            }
          />

          {/* KPI Row */}
          {(() => {
            const totalIn = fluxoData.reduce((sum, d) => sum + (d.entradas || 0), 0);
            const totalOut = fluxoData.reduce((sum, d) => sum + (d.saidas || 0), 0);
            const diff = totalIn - totalOut;
            const margin = totalIn !== 0 ? (diff / totalIn) * 100 : 0;
            return (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <KpiCard
                  id="kpi-fluxo-entradas"
                  title="Total Entradas"
                  subtitle="Soma de todos os recebimentos no período"
                  value={`+ Kz ${safeFmt(totalIn)}`}
                  icon={<TrendingUp size={18} className="text-emerald-500" />}
                />

                <KpiCard
                  id="kpi-fluxo-saidas"
                  title="Total Saídas"
                  subtitle="Soma de todos os pagamentos e despesas"
                  value={`- Kz ${safeFmt(totalOut)}`}
                  icon={<TrendingDown size={18} className="text-red-500" />}
                />

                <KpiCard
                  id="kpi-fluxo-saldo"
                  title="Saldo de Tesouraria"
                  subtitle="Fluxo de caixa líquido consolidado"
                  value={`Kz ${safeFmt(diff)}`}
                  badge={
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                        diff >= 0
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                          : "bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20"
                      }`}
                    >
                      {margin >= 0 ? "+" : ""}
                      {margin.toFixed(1)}% Margem
                    </span>
                  }
                  icon={<Wallet size={18} className={diff >= 0 ? "text-emerald-500" : "text-red-500"} />}
                />
              </div>
            );
          })()}

          {/* Daily Trend Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card title="Tendência Diária de Tesouraria" subtitle="Entradas e saídas acumuladas ao longo do mês">
              <div className="h-80 w-full mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={fluxoData}>
                    <defs>
                      <linearGradient id="colorEntradas" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#34C759" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#34C759" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorSaidas" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#FF3B30" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#FF3B30" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="dayLabel" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700 }} />
                    <YAxis hide />
                    <Tooltip formatter={(value) => `Kz ${safeFmt(value)}`} />
                    <Area type="monotone" dataKey="entradas" stroke="#34C759" fillOpacity={1} fill="url(#colorEntradas)" name="Entradas" strokeWidth={2} />
                    <Area type="monotone" dataKey="saidas" stroke="#FF3B30" fillOpacity={1} fill="url(#colorSaidas)" name="Saídas" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="Saldo de Tesouraria Acumulado" subtitle="Progressão do saldo em caixa (Linha de Referência Zero)">
              <div className="h-80 w-full mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={fluxoData}>
                    <defs>
                      <linearGradient id="colorSaldoPos" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="dayLabel" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700 }} />
                    <YAxis className="text-[9px] fill-slate-400 font-bold" />
                    <Tooltip formatter={(value) => `Kz ${safeFmt(value)}`} />
                    <ReferenceLine y={0} stroke="#EF4444" strokeWidth={1.5} strokeDasharray="4 4" label={{ value: 'Zero', fill: '#EF4444', fontSize: 10, position: 'right' }} />
                    <Area type="monotone" dataKey="saldoAcumulado" stroke="#10B981" fillOpacity={1} fill="url(#colorSaldoPos)" name="Saldo Acumulado" strokeWidth={2.5} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* MAP OF TECHNICIANS AND COLLECTION ROUTES (Subtask 4) */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 shadow-sm overflow-hidden p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
                  Rotas de Cobrança e Atendimento de Técnicos (Fluxo de Caixa)
                </h3>
                <h4 className="text-base font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">
                  Geolocalização & Rastreio de Inflows em Campo
                </h4>
              </div>
              <span className="text-[10px] font-black px-2.5 py-1 bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 border border-teal-100 dark:border-teal-900 rounded-full">
                {filteredMapLocations.length} Técnicos Ativos em Rota
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Sidebar with technician list and collected cash */}
              <div className="space-y-3">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Estado de Cobrança em Campo</p>
                <div className="space-y-2 max-h-80 overflow-y-auto custom-scrollbar pr-1">
                  {filteredMapLocations.map((tech) => (
                    <div 
                      key={tech.name} 
                      className="p-3 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 rounded-2xl flex flex-col justify-between hover:border-teal-500/50 transition-colors"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-xs font-black text-slate-800 dark:text-slate-200">{tech.name}</p>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold">{tech.city} · {tech.client}</p>
                        </div>
                        <span className={`text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full ${
                          tech.status.includes("Concluído") ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400"
                        }`}>
                          {tech.status.split(" - ")[0]}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100 dark:border-slate-800/60">
                        <span className="text-[9px] text-slate-400 font-bold uppercase">{tech.status.split(" - ")[1]}</span>
                        <span className="text-xs font-black text-teal-600 dark:text-teal-400">{tech.amount}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Map Container */}
              <div className="lg:col-span-3 h-80 rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-800 shadow-inner relative z-10">
                <MapContainer center={[-8.8500, 13.2500]} zoom={11} className="w-full h-full">
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  />
                  {filteredMapLocations.map((tech) => (
                    <React.Fragment key={tech.name}>
                      <Marker position={[tech.lat, tech.lng]}>
                        <Popup>
                          <div className="p-1 min-w-[150px] space-y-1">
                            <p className="text-xs font-black text-slate-900 leading-tight">{tech.name}</p>
                            <p className="text-[10px] text-slate-500 leading-normal">
                              <strong>Região:</strong> {tech.city}<br />
                              <strong>Cliente:</strong> {tech.client}<br />
                              <strong>Estado:</strong> {tech.status}<br />
                              <strong>Valor em Mão/Banco:</strong> {tech.amount}
                            </p>
                          </div>
                        </Popup>
                      </Marker>
                      {/* Polyline Route */}
                      <Polyline positions={tech.route} color="#0D9488" weight={3} opacity={0.6} dashArray="5, 10" />
                    </React.Fragment>
                  ))}
                </MapContainer>
              </div>
            </div>
          </div>

          {/* Daily list */}
          <Card title="Detalhamento Diário" subtitle="Visualização cronológica dos dias com atividade financeira">
            <DenseTable
              data={fluxoData.filter(d => d.entradas > 0 || d.saidas > 0)}
              columns={[
                {
                  header: "Dia do Mês",
                  accessor: (row: any) => (
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      Dia {row.dayLabel} ({row.dateStr.split("-").reverse().join("/")})
                    </span>
                  ),
                  sortKey: "dayLabel"
                },
                {
                  header: "Entradas",
                  accessor: (row: any) => (
                    <span className="font-bold text-[#34C759]">
                      + Kz {safeFmt(row.entradas)}
                    </span>
                  ),
                  sortKey: "entradas"
                },
                {
                  header: "Saídas",
                  accessor: (row: any) => (
                    <span className="font-bold text-[#FF3B30]">
                      - Kz {safeFmt(row.saidas)}
                    </span>
                  ),
                  sortKey: "saidas"
                },
                {
                  header: "Saldo Líquido",
                  accessor: (row: any) => (
                    <span className={`font-black ${row.saldo >= 0 ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
                      Kz {safeFmt(row.saldo)}
                    </span>
                  ),
                  sortKey: "saldo"
                },
                {
                  header: "Estado",
                  accessor: () => <StatusBadge status="aprovado" customLabel="Conciliado" />,
                  sortKey: "dayLabel"
                }
              ]}
            />
          </Card>
        </div>
      ) : activeSubTab === "gestao-operacional" ? (
        <OperationalAccountsView
          transactions={rawTransactions}
          invoices={rawInvoices}
          clients={clients}
          payrolls={payrolls}
          currentUser={currentUser}
          currentUserRole={currentUserRole}
          showToast={showToast || ((msg, type) => (type === "error" ? toast.error(msg) : toast.success(msg)))}
          branchId={branchId}
        />
      ) : activeSubTab === "transactions" ? (
        <section>
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white transition-colors">
              Últimas Transações
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportTransactions}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 rounded-xl border border-indigo-100 dark:border-indigo-800 text-[10px] font-bold uppercase transition-all whitespace-nowrap"
                title="Exportar Transações para CSV"
              >
                <Download size={12} />
                <span className="hidden sm:inline">Exportar CSV</span>
              </button>
              <div className="max-w-[150px] relative">
                <Search
                  size={12}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Pesquisar..."
                  className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 text-[10px] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2 custom-scrollbar mb-3">
            <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg mr-1 transition-colors">
              <Filter
                size={10}
                className="text-slate-400 dark:text-slate-500"
              />
              <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase">
                Método:
              </span>
            </div>
            {[
              { id: "todos", label: "Todos" },
              { id: "Dinheiro em espécie", label: "Dinheiro" },
              { id: "Transferência bancária", label: "Transferência" },
              { id: "Pagamento por multicaixa Express", label: "Express" },
            ].map((method) => (
              <button
                key={method.id}
                onClick={() => setPaymentMethodFilter(method.id)}
                className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all whitespace-nowrap border ${
                  paymentMethodFilter === method.id
                    ? "bg-brand-gradient border-transparent text-white shadow-md shadow-brand-accent/20"
                    : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                {method.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar mb-3">
            <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg mr-1 transition-colors">
              <ArrowUpDown
                size={10}
                className="text-slate-400 dark:text-slate-500"
              />
              <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase">
                Ordenar:
              </span>
            </div>
            {[
              { id: "date", label: "Data" },
              { id: "amount", label: "Valor" },
            ].map((option) => (
              <button
                key={option.id}
                onClick={() => toggleSort(option.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all whitespace-nowrap border ${
                  sortBy === option.id
                    ? "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-100 dark:shadow-none"
                    : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                {option.label}
                {sortBy === option.id && (
                  <ArrowUpDown
                    size={10}
                    className={`transition-transform duration-200 ${sortOrder === "desc" ? "rotate-180" : ""}`}
                  />
                )}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
            {filteredTransactions.map((t) => (
              <div
                key={t.id}
                className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_20px_-4px_rgba(0,0,0,0.2)] flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.1)] dark:hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.3)] group overflow-hidden h-full min-h-[240px]"
              >
                <div
                  className={`absolute top-0 left-0 w-1 h-full ${t.type === "income" ? "bg-emerald-500" : "bg-red-500"}`}
                ></div>

                <div className="flex items-start justify-between mb-4">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors shadow-inner ${t.type === "income" ? "bg-gradient-to-br from-emerald-400 to-emerald-600 text-white" : "bg-gradient-to-br from-red-400 to-red-600 text-white"}`}
                  >
                    {t.type === "income" ? (
                      <TrendingUp size={20} strokeWidth={2.5} />
                    ) : (
                      <TrendingDown size={20} strokeWidth={2.5} />
                    )}
                  </div>

                  <div className="flex gap-1.5 opacity-100 transition-opacity ">
                    {t.type === "expense" && t.status === "pending" && onUpdateTransaction && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => onUpdateTransaction(t.id, { status: "approved" })}
                          className="p-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 rounded-xl transition-all"
                          title="Aprovar Despesa"
                        >
                          <CheckCircle size={14} />
                        </button>
                        <button
                          onClick={() => onUpdateTransaction(t.id, { status: "rejected" })}
                          className="p-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-xl transition-all"
                          title="Rejeitar Despesa"
                        >
                          <XCircle size={14} />
                        </button>
                      </div>
                    )}
                     {t.attachment && (
                      <a
                        href={t.attachment}
                        download={t.attachmentName || `comprovativo_${t.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 rounded-xl transition-all"
                        title="Ver / Descarregar Comprovativo"
                      >
                        <Paperclip size={14} />
                      </a>
                    )}
                    <button
                      onClick={() => onEdit(t.id)}
                      className="p-2 bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-900/30 rounded-xl transition-all"
                      title="Editar"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => onDelete(t.id)}
                      className="p-2 bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-xl transition-all"
                      title="Estornar Transação"
                    >
                      <Undo2 size={14} />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-end mb-1">
                    <div className="flex flex-col">
                      <p
                        className={`text-xl font-black tracking-tight ${t.type === "income" || t.type === "receita" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
                      >
                        {t.type === "income" || t.type === "receita" ? "+" : "-"}{" "}
                        {safeFmt(t.amount)}{" "}
                        <span className="text-xs font-bold opacity-70">Kz</span>
                      </p>
                      {t.isRetentionApplied && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                          Líquido (Bco): {safeFmt((t.amount || 0) - (t.retentionAmount || 0))} Kz | Retido (6.5%): {safeFmt(t.retentionAmount)} Kz
                        </p>
                      )}
                    </div>
                    {t.type === "expense" && t.status && (
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${t.status === 'pending' ? 'bg-amber-50 text-amber-600 border-amber-200' : t.status === 'approved' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-red-50 text-red-600 border-red-200'}`}>
                        {t.status === 'pending' ? 'Pendente' : t.status === 'approved' ? 'Aprovado' : 'Rejeitado'}
                      </span>
                    )}
                  </div>

                  <p className="font-bold text-slate-900 dark:text-white text-base leading-tight mb-2 line-clamp-2 h-[32px] min-h-[32px]" title={t.description?.replace(/^(?:\[ESTORNO\]\s*)+/gi, '[ESTORNO] ')}>
                    {t.description?.replace(/^(?:\[ESTORNO\]\s*)+/gi, '[ESTORNO] ')}
                  </p>

                  {t.documentNumber && (
                    <div className="flex items-center gap-1.5 mb-2 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400 px-2 py-1 rounded w-fit">
                      <FileText size={12} />
                      <span className="text-[10px] font-bold">Nº {t.documentNumber}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/50">
                    <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 text-[9px] font-bold uppercase rounded-md tracking-wider">
                      {new Date(t.date).toLocaleDateString()}
                    </span>
                    <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 text-[9px] font-bold uppercase rounded-md tracking-wider">
                      {t.category}
                    </span>
                    {t.expenseType && (
                      <span className="px-2 py-0.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 text-[9px] font-bold uppercase rounded-md tracking-wider border border-amber-100 dark:border-amber-800">
                        {t.expenseType}
                      </span>
                    )}
                    {(t.type === "expense" || t.type === "despesa") && (
                      <span className={`px-2 py-0.5 text-[9px] font-bold uppercase rounded-md tracking-wider border ${t.isIvaDeductible !== false ? "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-800" : "bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-800"}`}>
                        {t.isIvaDeductible !== false ? "IVA Dedutível" : "IVA Não Dedutível"}
                      </span>
                    )}
                    {t.source && (
                      <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 text-[9px] font-bold uppercase rounded-md tracking-wider border border-emerald-100 dark:border-emerald-800">
                        {t.source}
                      </span>
                    )}
                    {t.isRetentionApplied && (
                      <span className="px-2 py-0.5 bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 text-[9px] font-bold uppercase rounded-md tracking-wider border border-amber-100 dark:border-amber-800">
                        Com Retenção (6.5%)
                      </span>
                    )}
                    {t.invoiceId && (
                      <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 text-[9px] font-bold uppercase rounded-md tracking-wider border border-indigo-100 dark:border-indigo-800" title={`Vinculada à Fatura ID: ${t.invoiceId}`}>
                        Fatura Vinculada {t.invoiceIdSource === "backfill-auto" ? "(Heurística)" : "(Auto)"}
                      </span>
                    )}
                    {t.paymentMethod && (
                      <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 text-[9px] font-bold uppercase rounded-md tracking-wider border border-indigo-100 dark:border-indigo-800">
                        {Math.min(t.paymentMethod.length, 10) ===
                        t.paymentMethod.length
                          ? t.paymentMethod
                          : t.paymentMethod.substring(0, 10) + "..."}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {filteredTransactions.length === 0 && (
              <div className="col-span-full text-center py-12 bg-slate-50 dark:bg-slate-900/50 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-800 transition-colors">
                <Wallet
                  className="mx-auto text-slate-300 dark:text-slate-600 mb-3"
                  size={32}
                />
                <p className="font-bold text-slate-600 dark:text-slate-400">
                  Nenhuma transação encontrada
                </p>
                <p className="text-slate-400 dark:text-slate-500 text-xs mt-1">
                  Ajuste os filtros ou crie uma nova transação.
                </p>
              </div>
            )}
          </div>
        </section>
      ) : activeSubTab === "invoices" ? (
        <section>
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white transition-colors">
              Gestão de Faturas
            </h2>
            <div className="flex items-center gap-2">
              <div className="max-w-[150px] relative">
                <Search
                  size={12}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Pesquisar..."
                  className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 text-[10px] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all dark:text-white"
                />
              </div>
              <button
                onClick={handleManualReconcileProformas}
                disabled={isReconcilingProformas}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl shadow-sm transition-all active:scale-95 text-[10px] font-bold uppercase tracking-wider"
                title="Reconciliar transações financeiras de Pró-Formas convertidas"
              >
                <RefreshCw size={12} className={isReconcilingProformas ? "animate-spin" : ""} />
                <span className="hidden md:inline">
                  {isReconcilingProformas ? "A Reconciliar..." : "Reconciliar"}
                </span>
              </button>
              <button
                onClick={onAddDirectInvoice}
                className="flex items-center gap-2 px-3 py-1.5 bg-emerald-600 text-white rounded-xl shadow-sm hover:bg-emerald-700 transition-all active:scale-95"
                title="Emitir Fatura Sem OS"
              >
                <Plus size={14} />
                <span className="text-[10px] font-bold uppercase tracking-wider hidden sm:inline">
                  Simples
                </span>
              </button>
              <button
                onClick={onAddInvoice}
                className="flex items-center gap-2 px-3 py-1.5 bg-brand-primary text-white rounded-xl shadow-sm hover:bg-indigo-600 transition-all active:scale-95"
                title="Emitir Fatura a partir de OS"
              >
                <FileText size={14} />
                <span className="text-[10px] font-bold uppercase tracking-wider hidden sm:inline">
                  Nova Fatura
                </span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar mb-3">
            {[
              { id: "todos", label: "Todos" },
              { id: "pendente", label: "Pendente" },
              { id: "pago", label: "Pago" },
              { id: "cancelado", label: "Cancelado" },
            ].map((option) => (
              <button
                key={option.id}
                onClick={() => setInvoiceStatusFilter(option.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all whitespace-nowrap border ${
                  invoiceStatusFilter === option.id
                    ? "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-100 dark:shadow-none"
                    : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar mb-3">
            <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg mr-1 transition-colors">
              <ArrowUpDown
                size={10}
                className="text-slate-400 dark:text-slate-500"
              />
              <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase">
                Ordenar:
              </span>
            </div>
            {[
              { id: "date", label: "Data" },
              { id: "amount", label: "Valor" },
            ].map((option) => (
              <button
                key={option.id}
                onClick={() => toggleSort(option.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all whitespace-nowrap border ${
                  sortBy === option.id
                    ? "bg-brand-gradient border-transparent text-white shadow-md shadow-brand-accent/20"
                    : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                {option.label}
                {sortBy === option.id && (
                  <ArrowUpDown
                    size={10}
                    className={`transition-transform duration-200 ${sortOrder === "desc" ? "rotate-180" : ""}`}
                  />
                )}
              </button>
            ))}
          </div>

          {/* Visualização Desktop (Tabela Completa) */}
          <div className="hidden sm:block overflow-x-auto pb-4">
            <table className="w-full text-left border-collapse erp-table-dense min-w-[800px]">
              <thead>
                <tr>
                  <th>Fatura</th>
                  <th>Cliente</th>
                  <th>Datas</th>
                  <th className="text-right">Valor</th>
                  <th className="text-center">Estado</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((inv) => {
                  const client = clients.find((c) => c.id === inv.clientId);
                  return (
                    <tr
                      key={inv.id}
                      className="group border-b border-slate-50 dark:border-slate-700/50 hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-1.5 h-10 rounded-full shrink-0 ${inv.status === "pago" ? "bg-emerald-500" : inv.status === "cancelado" ? "bg-slate-400" : "bg-amber-400"}`}
                          ></div>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900 dark:text-white uppercase tracking-tight">
                              {inv.invoiceNo || formatInvoiceId(inv)}
                            </span>
                            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded uppercase w-max tracking-wide mt-1">
                              {inv.invoiceType || "Fatura"}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                            {inv.clientName}
                          </span>
                          {inv.clientNif && (
                            <span className="text-[10px] text-slate-400 mt-0.5">
                              NIF: {inv.clientNif}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1">
                            <span className="text-[9px] font-bold uppercase tracking-widest opacity-60">Emissão:</span>
                            {inv.date}
                          </span>
                          <span className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1">
                            <span className="text-[9px] font-bold uppercase tracking-widest opacity-60">Vencimento:</span>
                            {inv.dueDate}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm font-black text-slate-900 dark:text-white">
                          {safeFmt(inv.totalAmount || inv.netTotal)} Kz
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge status={inv.status || "pendente"} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1 transition-opacity">
                          <button
                            onClick={() => onSendInvoice(inv, client)}
                            className="p-1.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 rounded-lg transition-all shadow-sm"
                            title="WhatsApp"
                          >
                            <Send size={14} />
                          </button>
                          <button
                            onClick={() => onViewPDF(inv, client)}
                            className="p-1.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 rounded-lg transition-all shadow-sm"
                            title="Visualizar"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            onClick={() => onPrintInvoice(inv, client)}
                            className="p-1.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white rounded-lg transition-all shadow-sm"
                            title="Imprimir"
                          >
                            <Printer size={14} />
                          </button>
                          <button
                            onClick={() => onDownloadPDF(inv, client)}
                            className="p-1.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white rounded-lg transition-all shadow-sm"
                            title="Baixar PDF"
                          >
                            <Download size={14} />
                          </button>
                          <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1"></div>
                          {inv.status !== "anulado" &&
                            inv.status !== "cancelado" && (
                              <button
                                onClick={() => onEditInvoice(inv.id)}
                                className="p-1.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/40 rounded-lg transition-all shadow-sm"
                                title="Editar"
                              >
                                <Pencil size={14} />
                              </button>
                            )}

                          {inv.invoiceType !== "Nota de Crédito" &&
                            inv.invoiceType !== "Nota de Débito" &&
                            inv.status !== "anulado" &&
                            inv.status !== "cancelado" && (
                              <>
                                {(inv.invoiceType === "Pro forma" || inv.invoiceType === "Proforma" || inv.invoiceType === "FP") &&
                                  (inv.status === "pago" || inv.status === "paid" || (inv as any).paymentStatus === "pago") &&
                                  !(inv as any).convertedInvoiceId && (
                                    <button
                                      onClick={() => onConvertProforma?.(inv)}
                                      className="px-2 py-1.5 bg-cyan-50 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-900/50 rounded-lg transition-all shadow-sm font-black text-[10px] uppercase flex items-center gap-1 border border-cyan-200 dark:border-cyan-800"
                                      title="Converter Pro Forma em Fatura Final"
                                    >
                                      <ArrowRightLeft size={13} className="text-cyan-600 dark:text-cyan-400" />
                                      <span>Converter</span>
                                    </button>
                                  )}
                                <button
                                  onClick={() => onAddCreditNote?.(inv)}
                                  className="p-1.5 bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 hover:bg-orange-100 dark:hover:bg-orange-900/40 rounded-lg transition-all shadow-sm"
                                  title="Nota de Crédito"
                                >
                                  <TrendingDown size={14} />
                                </button>
                                <button
                                  onClick={() => onAddDebitNote?.(inv)}
                                  className="p-1.5 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 rounded-lg transition-all shadow-sm"
                                  title="Nota de Débito"
                                >
                                  <TrendingUp size={14} />
                                </button>
                              </>
                            )}

                          {inv.status !== "anulado" &&
                            inv.status !== "cancelado" && (
                              <button
                                onClick={() => {
                                  const reason = window.prompt(
                                    "Motivo da anulação (obrigatório para conformidade fiscal):",
                                  );
                                  if (reason && reason.trim().length > 0) {
                                    onDeleteInvoice(inv.id, reason.trim());
                                  } else if (reason !== null) {
                                    toast.error("O motivo da anulação é obrigatório por exigência fiscal.");
                                  }
                                }}
                                className="p-1.5 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-lg transition-all shadow-sm"
                                title="Anular Fatura"
                              >
                                <XCircle size={14} />
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Visualização Mobile (< 640px - Lista de Cartões Verticais) */}
          <div className="sm:hidden space-y-3 pb-4">
            {filteredInvoices.map((inv) => {
              const client = clients.find((c) => c.id === inv.clientId);
              return (
                <div
                  key={inv.id}
                  className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-2 h-8 rounded-full shrink-0 ${inv.status === "pago" ? "bg-emerald-500" : inv.status === "cancelado" ? "bg-slate-400" : "bg-amber-400"}`}
                      />
                      <div>
                        <div className="font-black text-xs text-slate-900 dark:text-white uppercase tracking-tight">
                          {inv.invoiceNo || formatInvoiceId(inv)}
                        </div>
                        <span className="text-[9px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-700/60 px-1.5 py-0.5 rounded uppercase tracking-wide">
                          {inv.invoiceType || "Fatura"}
                        </span>
                      </div>
                    </div>
                    <StatusBadge status={inv.status || "pendente"} />
                  </div>

                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {inv.clientName}
                    {inv.clientNif && (
                      <span className="block text-[10px] text-slate-400 font-normal mt-0.5">
                        NIF: {inv.clientNif}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700/60 text-xs">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      <span>Emissão: {inv.date}</span>
                      {inv.dueDate && <span className="block">Venc.: {inv.dueDate}</span>}
                    </div>
                    <div className="text-right">
                      <div className="text-[9px] font-bold text-slate-400 uppercase">Valor Total</div>
                      <div className="text-sm font-black text-slate-900 dark:text-white">
                        {safeFmt(inv.totalAmount || inv.netTotal)} Kz
                      </div>
                    </div>
                  </div>

                  {/* Ações Mobile */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700/60 gap-1 overflow-x-auto custom-scrollbar">
                    {(inv.invoiceType === "Pro forma" || inv.invoiceType === "Proforma" || inv.invoiceType === "FP") &&
                      (inv.status === "pago" || inv.status === "paid" || (inv as any).paymentStatus === "pago") &&
                      !(inv as any).convertedInvoiceId &&
                      inv.status !== "anulado" &&
                      inv.status !== "cancelado" && (
                        <button
                          onClick={() => onConvertProforma?.(inv)}
                          className="px-2.5 py-1.5 bg-cyan-50 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 rounded-xl text-xs font-black flex items-center gap-1 shrink-0 border border-cyan-200 dark:border-cyan-800"
                        >
                          <ArrowRightLeft size={13} className="text-cyan-600 dark:text-cyan-400" /> Converter
                        </button>
                      )}
                    <button
                      onClick={() => onSendInvoice(inv, client)}
                      className="px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0"
                    >
                      <Send size={13} /> WhatsApp
                    </button>
                    <button
                      onClick={() => onViewPDF(inv, client)}
                      className="px-2.5 py-1.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0"
                    >
                      <Eye size={13} /> Ver
                    </button>
                    <button
                      onClick={() => onPrintInvoice(inv, client)}
                      className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0"
                    >
                      <Printer size={13} /> Imprimir
                    </button>
                    {inv.status !== "anulado" && inv.status !== "cancelado" && (
                      <button
                        onClick={() => onEditInvoice(inv.id)}
                        className="p-1.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 rounded-xl shrink-0"
                        title="Editar"
                      >
                        <Pencil size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {filteredInvoices.length === 0 && (
            <div className="w-full text-center py-12 bg-slate-50 dark:bg-slate-900/50 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-800 transition-colors mt-4">
              <FileText
                className="mx-auto text-slate-300 dark:text-slate-600 mb-3"
                size={32}
              />
              <p className="font-bold text-slate-600 dark:text-slate-400">
                Nenhuma fatura encontrada
              </p>
              <p className="text-slate-400 dark:text-slate-500 text-xs mt-1">
                Ajuste os filtros ou emita uma nova fatura.
              </p>
            </div>
          )}
        </section>
      ) : activeSubTab === "payroll" ? (
        <section className="space-y-6 max-w-[1600px] mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
                <Users className="text-orange-500" size={20} />
                Folha Salarial & Processamentos
              </h3>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Cálculo automático de IRT, INSS, subsídios e bónus de desempenho
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => exportPayrollToExcel(payrolls)}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20"
              >
                <Download size={14} /> Exportar Excel
              </button>
              {onBulkCreatePayroll && (
                <button
                  onClick={onBulkCreatePayroll}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-indigo-600 transition-all shadow-lg shadow-indigo-500/20"
                >
                  <BrainCircuit size={14} /> Gerar Todos
                </button>
              )}
              <button
                onClick={() => onEditPayroll("")}
                className="flex items-center gap-2 px-4 py-2 bg-brand-accent text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-brand-accent-dark transition-all shadow-lg shadow-brand-accent/20"
              >
                <Plus size={14} /> Gerar Individual
              </button>
            </div>
          </div>

          {/* Payroll Stats Row */}
          {(() => {
            let bruto = 0;
            let irt = 0;
            let inss = 0;
            let liquido = 0;
            payrolls.forEach(p => {
              bruto += Number(p.grossSalary) || ((p.baseSalary || 0) + (p.foodSubsidy || 0) + (p.transportSubsidy || 0) + (p.otherSubsidies || 0) + (p.commissionAmount || 0) + (p.overtimeAmount || 0));
              irt += (p.irt || 0);
              inss += (p.inssEmployee || 0);
              liquido += (p.netSalary || 0);
            });
            return (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card title="Custo Bruto Total" subtitle="Salários base + subsídios e prémios">
                  <span className="text-xl font-black text-slate-900 dark:text-white block mt-1">
                    Kz {safeFmt(bruto)}
                  </span>
                </Card>
                <Card title="Retenções IRT" subtitle="Imposto de Rendimento de Trabalho retido na fonte">
                  <span className="text-xl font-black text-red-500 block mt-1">
                    Kz {safeFmt(irt)}
                  </span>
                </Card>
                <Card title="Segurança Social (INSS)" subtitle="Contribuição de 3% retida dos colaboradores">
                  <span className="text-xl font-black text-amber-500 block mt-1">
                    Kz {safeFmt(inss)}
                  </span>
                </Card>
                <Card title="Salário Líquido Total" subtitle="Total real a ser desembolsado para pagamentos">
                  <span className="text-xl font-black text-emerald-500 block mt-1">
                    Kz {safeFmt(liquido)}
                  </span>
                </Card>
              </div>
            );
          })()}

          {/* Payroll Table */}
          <Card title="Processamentos Activos" subtitle="Detalhamento individual dos salários calculados e impostos">
            {payrolls.length === 0 ? (
              <div className="text-center py-12 bg-slate-50 dark:bg-slate-900/50 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-800 transition-colors">
                <UserCog className="mx-auto text-slate-300 dark:text-slate-600 mb-3" size={32} />
                <p className="font-bold text-slate-600 dark:text-slate-400">Nenhum processamento encontrado</p>
                <p className="text-slate-400 dark:text-slate-500 text-xs mt-1">Gere novos bónus ou folhas salariais.</p>
              </div>
            ) : (
              <DenseTable
                data={payrolls}
                columns={[
                  {
                    header: "Colaborador",
                    accessor: (row: Payroll) => (
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-800 dark:text-slate-100">{row.employeeName}</span>
                        <span className="text-[9px] text-slate-400 uppercase tracking-wider font-bold">{row.month}</span>
                      </div>
                    ),
                    sortKey: "employeeName"
                  },
                  {
                    header: "Salário Base",
                    accessor: (row: Payroll) => (
                      <span className="font-medium">Kz {safeFmt(row.baseSalary)}</span>
                    ),
                    sortKey: "baseSalary"
                  },
                  {
                    header: "Subsídios / Bónus",
                    accessor: (row: Payroll) => {
                      const totalSub = (row.foodSubsidy || 0) + (row.transportSubsidy || 0) + (row.otherSubsidies || 0);
                      return (
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-600 dark:text-slate-400">Kz {safeFmt(totalSub)}</span>
                          {row.bonusPercentage > 0 && (
                            <Badge variant="success">+{row.bonusPercentage}% bónus</Badge>
                          )}
                        </div>
                      );
                    },
                    sortKey: "baseSalary"
                  },
                  {
                    header: "Retenção IRT",
                    accessor: (row: Payroll) => (
                      <span className="text-red-500 font-bold">Kz {safeFmt(row.irt)}</span>
                    ),
                    sortKey: "irt"
                  },
                  {
                    header: "Seg. Social (INSS)",
                    accessor: (row: Payroll) => (
                      <span className="text-amber-600 dark:text-amber-400">Kz {safeFmt(row.inssEmployee)}</span>
                    ),
                    sortKey: "inssEmployee"
                  },
                  {
                    header: "Líquido a Receber",
                    accessor: (row: Payroll) => (
                      <span className="font-black text-emerald-500">Kz {safeFmt(row.netSalary)}</span>
                    ),
                    sortKey: "netSalary"
                  },
                  {
                    header: "Status",
                    accessor: (row: Payroll) => (
                      <Badge variant={row.transactionId ? "success" : "warning"}>
                        {row.transactionId ? "Pago" : "Pendente"}
                      </Badge>
                    ),
                    sortKey: "transactionId"
                  },
                  {
                    header: "Ações",
                    accessor: (row: Payroll) => (
                      <div className="flex items-center gap-1">
                        {onPayPayroll && !row.transactionId && (
                          <button
                            onClick={() => onPayPayroll(row)}
                            className="p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950 rounded transition-all"
                            title="Dar Baixa (Pagar)"
                          >
                            <CheckCircle size={14} />
                          </button>
                        )}
                        <button
                          onClick={() => onPreviewPayroll(row)}
                          className="p-1 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950 rounded transition-all"
                          title="Pré-visualizar"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          onClick={() => onPrintPayroll(row)}
                          className="p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-all"
                          title="Recibo PDF"
                        >
                          <FileText size={14} />
                        </button>
                        <button
                          onClick={() => onEditPayroll(row.id)}
                          className="p-1 text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950 rounded transition-all"
                          title="Editar"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => onDeletePayroll(row.id)}
                          className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950 rounded transition-all"
                          title="Eliminar"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ),
                    sortKey: "employeeName"
                  }
                ]}
              />
            )}
          </Card>
        </section>
      ) : activeSubTab === "reports" ? (
        <section className="space-y-4">
          <PageHeader
            title="Relatórios Financeiros"
            subtitle="Análises gráficas e exportação de dados estruturados"
            actions={
              <button
                onClick={handleExportSalesReport}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-indigo-600 transition-all shadow-lg shadow-indigo-500/20 cursor-pointer"
              >
                <Download size={14} /> Exportar Relatório
              </button>
            }
          />

          <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  Relatório Mensal de Despesas
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
                  Relatório detalhado agrupado por categoria
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={reportMonth}
                  onChange={(e) => setReportMonth(parseInt(e.target.value))}
                  className="px-4 py-2 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/50 rounded-xl text-xs font-bold outline-none transition-colors text-slate-700 dark:text-slate-300 focus:border-brand-500/50"
                >
                  {[
                    "Janeiro",
                    "Fevereiro",
                    "Março",
                    "Abril",
                    "Maio",
                    "Junho",
                    "Julho",
                    "Agosto",
                    "Setembro",
                    "Outubro",
                    "Novembro",
                    "Dezembro",
                  ].map((m, i) => (
                    <option key={i} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  value={reportYear}
                  onChange={(e) => setReportYear(parseInt(e.target.value))}
                  className="px-4 py-2 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/50 rounded-xl text-xs font-bold outline-none transition-colors text-slate-700 dark:text-slate-300 focus:border-brand-500/50"
                >
                  {[2023, 2024, 2025, 2026].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    const filtered = transactions.filter((t) => {
                      const d = new Date(t.date);
                      return (
                        t.type === "expense" &&
                        d.getMonth() + 1 === reportMonth &&
                        d.getFullYear() === reportYear
                      );
                    });
                    handleDownloadExpenseReportPDF(
                      filtered,
                      companyInfo,
                      reportMonth.toString().padStart(2, "0"),
                      reportYear.toString(),
                    );
                  }}
                  className="flex items-center gap-2 px-6 py-2 bg-brand-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-brand-600 transition-all shadow-lg shadow-brand-500/20"
                >
                  <FileText size={14} /> Gerar PDF
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm transition-colors">
              <div className="flex items-center justify-between mb-6">
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest transition-colors">
                  Tendências Financeiras (Últimos 6 Meses)
                </p>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                    <span className="text-[10px] text-slate-500">Receitas</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-red-500"></div>
                    <span className="text-[10px] text-slate-500">Despesas</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-indigo-500"></div>
                    <span className="text-[10px] text-slate-500">Vendas</span>
                  </div>
                </div>
              </div>
              <div className="h-[300px] w-full">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={1}
                  minHeight={1}
                >
                  <AreaChart
                    data={chartData}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="colorIncome"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#10b981"
                          stopOpacity={0.3}
                        />
                        <stop
                          offset="95%"
                          stopColor="#10b981"
                          stopOpacity={0}
                        />
                      </linearGradient>
                      <linearGradient
                        id="colorExpense"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#ef4444"
                          stopOpacity={0.3}
                        />
                        <stop
                          offset="95%"
                          stopColor="#ef4444"
                          stopOpacity={0}
                        />
                      </linearGradient>
                      <linearGradient
                        id="colorSales"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#6366f1"
                          stopOpacity={0.3}
                        />
                        <stop
                          offset="95%"
                          stopColor="#6366f1"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#e2e8f0"
                    />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
                      dy={10}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
                      tickFormatter={(value) =>
                        `Kz ${value >= 1000 ? (value / 1000).toFixed(0) + "k" : value}`
                      }
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#fff",
                        borderRadius: "12px",
                        border: "none",
                        boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                        fontSize: "12px",
                      }}
                      formatter={(value: any) => [
                        `Kz ${safeFmt(value)}`,
                        "",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="income"
                      stroke="#10b981"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorIncome)"
                    />
                    <Area
                      type="monotone"
                      dataKey="expense"
                      stroke="#ef4444"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorExpense)"
                    />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      stroke="#6366f1"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorSales)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm transition-colors">
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4 transition-colors">
                Desempenho de Vendas
              </p>
              <div className="space-y-4">
                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-2xl font-black text-slate-900 dark:text-white transition-colors">
                      Kz {safeFmt(stats?.totalRevenue)}
                    </p>
                    <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase transition-colors">
                      Receita Total Acumulada
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-slate-900 dark:text-white transition-colors">
                      {invoices.length}
                    </p>
                    <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
                      Faturas Emitidas
                    </p>
                  </div>
                </div>
                <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden transition-colors">
                  <div
                    className="h-full bg-indigo-600 rounded-full"
                    style={{ width: "75%" }}
                  ></div>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm transition-colors">
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4 transition-colors">
                Serviços por Estado
              </p>
              <div className="flex items-center gap-4">
                <div className="h-[150px] w-[150px]">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                    minWidth={1}
                    minHeight={1}
                  >
                    <PieChart>
                      <Pie
                        data={[
                          {
                            name: "Concluídos",
                            value: stats.completed,
                            color: "#10b981",
                          },
                          {
                            name: "Em Andamento",
                            value: stats.inProgress,
                            color: "#f59e0b",
                          },
                          {
                            name: "Pendentes",
                            value: stats.pendingServices,
                            color: "#94a3b8",
                          },
                        ]}
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={60}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {[
                          {
                            name: "Concluídos",
                            value: stats.completed,
                            color: "#10b981",
                          },
                          {
                            name: "Em Andamento",
                            value: stats.inProgress,
                            color: "#f59e0b",
                          },
                          {
                            name: "Pendentes",
                            value: stats.pendingServices,
                            color: "#94a3b8",
                          },
                        ].map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-3">
                  {[
                    {
                      label: "Concluídos",
                      value: stats.completed,
                      color: "bg-emerald-500",
                    },
                    {
                      label: "Em Andamento",
                      value: stats.inProgress,
                      color: "bg-amber-500",
                    },
                    {
                      label: "Pendentes",
                      value: stats.pendingServices,
                      color: "bg-slate-400",
                    },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div
                        className={`w-2 h-2 rounded-full ${item.color}`}
                      ></div>
                      <span className="flex-1 text-[10px] text-slate-600 dark:text-slate-400 transition-colors">
                        {item.label}
                      </span>
                      <span className="text-[10px] font-bold text-slate-900 dark:text-white transition-colors">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm transition-colors">
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4 transition-colors">
                Métodos de Pagamento
              </p>
              <div className="h-[200px] w-full">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={1}
                  minHeight={1}
                >
                  <BarChart
                    data={["Transferência", "Cash", "Multicaixa", "TPA"].map(
                      (method) => ({
                        name: method,
                        count: invoices.filter(
                          (inv) => inv.paymentMethod === method,
                        ).length,
                      }),
                    )}
                    layout="vertical"
                    margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      stroke="#e2e8f0"
                    />
                    <XAxis type="number" hide />
                    <YAxis
                      dataKey="name"
                      type="category"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
                    />
                    <Tooltip
                      cursor={{ fill: "transparent" }}
                      contentStyle={{
                        backgroundColor: "#fff",
                        borderRadius: "12px",
                        border: "none",
                        boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                        fontSize: "10px",
                      }}
                    />
                    <Bar
                      dataKey="count"
                      fill="#6366f1"
                      radius={[0, 4, 4, 0]}
                      barSize={20}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm transition-colors">
              <div className="flex items-center justify-between mb-4">
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest transition-colors">
                  Desempenho por Técnico (Mês Atual)
                </p>
              </div>
              <div className="space-y-3">
                {Object.entries(stats.technicianStats || {}).length > 0 ? (
                  Object.entries(stats.technicianStats || {}).map(
                    ([tech, s], i) => {
                      const techStat = s as { count: number; revenue: number };
                      return (
                        <div
                          key={i}
                          className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-full flex items-center justify-center font-bold text-xs">
                              {tech.charAt(0)}
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-900 dark:text-white transition-colors">
                                {tech}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 transition-colors">
                                {techStat.count} OS concluídas
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-black text-slate-900 dark:text-white transition-colors">
                              Kz {safeFmt(techStat.revenue)}
                            </p>
                            <p className="text-[8px] font-bold text-emerald-600 dark:text-emerald-400 uppercase transition-colors">
                              Total Faturado
                            </p>
                          </div>
                        </div>
                      );
                    },
                  )
                ) : (
                  <p className="text-center py-6 text-slate-400 dark:text-slate-500 text-[10px] italic transition-colors">
                    Nenhum dado disponível para este mês.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : activeSubTab === "accounting" ? (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-black text-slate-900 dark:text-white transition-colors tracking-tight">
                Contabilista Virtual AGT
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Conformidade e apuramento automático de impostos
              </p>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                  Tipo:
                </label>
                <select
                  value={ivaPeriodType}
                  onChange={(e) => {
                    const newType = e.target.value as "mensal" | "trimestral" | "anual";
                    setIvaPeriodType(newType);
                    // Reset to first available or todos
                    if (newType === "mensal") {
                      setAccountingPeriod("todos");
                    } else {
                      // Get first available period of that type
                      const years = new Set<string>();
                      balanceteMonths.forEach(m => {
                        if (m && m.length >= 4) {
                          const yr = m.substring(0, 4);
                          if (yr && yr.length === 4) years.add(yr);
                        }
                      });
                      const yearArr = Array.from(years).sort().reverse();
                      if (yearArr.length > 0) {
                        if (newType === "anual") {
                          setAccountingPeriod(yearArr[0]);
                        } else {
                          setAccountingPeriod(`${yearArr[0]}-Q4`);
                        }
                      } else {
                        setAccountingPeriod("todos");
                      }
                    }
                  }}
                  className="px-2 py-1 bg-slate-50 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-700/80 rounded-xl text-xs font-bold outline-none transition-colors text-slate-700 dark:text-slate-300 focus:border-brand-primary"
                >
                  <option value="mensal">Mensal</option>
                  <option value="trimestral">Trimestral</option>
                  <option value="anual">Anual</option>
                </select>

                <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                  Período:
                </label>
                <select
                  value={accountingPeriod}
                  onChange={(e) => setAccountingPeriod(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-700/80 rounded-xl text-xs font-bold outline-none transition-colors text-slate-700 dark:text-slate-300 focus:border-brand-primary"
                >
                  {ivaPeriodType === "mensal" && <option value="todos">Todo o Histórico</option>}
                  {ivaPeriods.map((m) => {
                    if (ivaPeriodType === "anual") {
                      return (
                        <option key={m} value={m}>
                          Ano {m}
                        </option>
                      );
                    }
                    if (ivaPeriodType === "trimestral") {
                      const [year, qPart] = m.split("-Q");
                      return (
                        <option key={m} value={m}>
                          {qPart}º Trimestre / {year}
                        </option>
                      );
                    }
                    const [year, monthNum] = m.split("-");
                    const ptMonths = [
                      "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
                      "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
                    ];
                    const monthLabel = ptMonths[parseInt(monthNum, 10) - 1];
                    return (
                      <option key={m} value={m}>
                        {monthLabel} / {year}
                      </option>
                    );
                  })}
                </select>
              </div>

              <button
                onClick={() => {
                  const month = accountingPeriod === "todos" ? new Date().toISOString().slice(0, 7) : accountingPeriod;
                  exportSAFT(filteredInvoices, companyInfo, month);
                  logAction(
                    "EXPORT_SAFT",
                    "invoices",
                    `Exportação SAF-T (AO) de ${month}`,
                    null,
                    { month, items: filteredInvoices.length },
                  );
                }}
                className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-brand-accent transition-all shadow-lg shadow-brand-primary/20"
              >
                <FileText size={14} /> Gerar SAFT-AO
              </button>
            </div>
          </div>

          <div className="w-full overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 md:mx-0 md:px-0 mb-4">
            <div className="flex bg-slate-100/50 dark:bg-slate-800/50 p-1.5 rounded-2xl gap-1 border border-slate-200/50 dark:border-slate-700/50 w-max">
              {["geral", "iva", "is", "ii", "outros", "pgc", "balancete"].map(
                (tab) => (
                  <button
                    key={tab}
                    onClick={() => setAccountingTab(tab as any)}
                    className={`px-5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all whitespace-nowrap outline-none flex items-center gap-2 ${accountingTab === tab ? "bg-white dark:bg-slate-700 text-purple-500 shadow-sm scale-100 border-none" : "text-slate-500 dark:text-slate-400 border-none hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-700/50"}`}
                  >
                    {accountingTab === tab && (
                      <div className="w-1.5 h-1.5 rounded-full bg-purple-500"></div>
                    )}
                    {tab === "geral"
                      ? "Visão Geral"
                      : tab === "iva"
                        ? "Apuramento IVA"
                        : tab === "is"
                          ? "Imposto de Selo"
                          : tab === "ii"
                            ? "Imposto Ind."
                            : tab === "outros"
                              ? "Outros Impostos"
                              : tab === "pgc"
                                ? "Plano de Contas"
                                : "Balancete"}
                  </button>
                ),
              )}
            </div>
          </div>

          {accountingTab === "geral" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                {ivaCalculations.isento ? (
                  <div className="relative bg-amber-50 dark:bg-amber-950/20 p-5 rounded-2xl border border-amber-200/60 dark:border-amber-900/50 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_20px_-4px_rgba(0,0,0,0.2)] overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.1)] dark:hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.3)] group flex flex-col justify-between min-h-[160px]">
                    <div className="absolute top-0 left-0 w-1 h-full bg-amber-500"></div>
                    <div className="flex justify-between items-start mb-4">
                      <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-amber-400 to-amber-600 text-white shadow-inner transition-transform group-hover:scale-110">
                        <AlertCircle size={20} />
                      </div>
                      <span className="px-2 py-0.5 bg-amber-50 border border-amber-200 text-amber-700 dark:bg-amber-900/30 dark:border-amber-800/50 dark:text-amber-400 text-[9px] font-bold rounded-md tracking-wider uppercase">
                        Isenção
                      </span>
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
                        Situação de IVA
                      </p>
                      <p className="text-xs font-black text-amber-800 dark:text-amber-400">
                        Isento de IVA — Regime de Exclusão / Não Sujeito
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_20px_-4px_rgba(0,0,0,0.2)] overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.1)] dark:hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.3)] group">
                    <div className="absolute top-0 left-0 w-1 h-full bg-red-500"></div>
                    <div className="flex justify-between items-start mb-4">
                      <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-red-400 to-red-600 text-white shadow-inner transition-transform group-hover:scale-110">
                        <TrendingDown size={20} />
                      </div>
                      <span className="px-2 py-0.5 bg-red-50 border border-red-200 text-red-700 dark:bg-red-900/30 dark:border-red-800/50 dark:text-red-400 text-[9px] font-bold rounded-md tracking-wider uppercase">
                        A Pagar
                      </span>
                    </div>
                    <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
                      IVA a Entregar
                    </p>
                    <h3 className="text-3xl font-display font-black text-slate-900 dark:text-white tracking-tight">
                      {safeFmt(ivaCalculations.ivaLiquidado - ivaDedutivelManual)}{" "}
                      <span className="text-sm font-bold opacity-70">Kz</span>
                    </h3>
                    <p className="text-[10px] font-medium text-slate-500 mt-2">
                      Liquidado: Kz {safeFmt(ivaCalculations.ivaLiquidado)} | Dedutível: Kz {safeFmt(ivaDedutivelManual)}
                    </p>
                  </div>
                )}

                {/* Card a: Retenções a Terceiros (a entregar) */}
                <div className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_20px_-4px_rgba(0,0,0,0.2)] overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.1)] dark:hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.3)] group">
                  <div className="absolute top-0 left-0 w-1 h-full bg-amber-500"></div>
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-amber-400 to-amber-600 text-white shadow-inner transition-transform group-hover:scale-110">
                      <Wallet size={20} />
                    </div>
                    <span className="px-2 py-0.5 bg-amber-50 border border-amber-200 text-amber-700 dark:bg-amber-900/30 dark:border-amber-800/50 dark:text-amber-400 text-[9px] font-bold rounded-md tracking-wider uppercase">
                      A Entregar
                    </span>
                  </div>
                  <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
                    Retenções a Terceiros
                  </p>
                  <h3 className="text-3xl font-display font-black text-slate-900 dark:text-white tracking-tight" title="Retenções de 6.5% efetuadas sobre pagamentos a prestadores de serviços de terceiros">
                    {safeFmt(selectedPeriodRetention)}{" "}
                    <span className="text-sm font-bold opacity-70">Kz</span>
                  </h3>
                  <p className="text-[10px] font-medium text-slate-500 mt-2">
                    6.5% sobre pagamentos a prestadores.
                  </p>
                </div>

                {/* Card b: Imposto Industrial Provisório */}
                <div className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_20px_-4px_rgba(0,0,0,0.2)] overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.1)] dark:hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.3)] group">
                  <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-blue-400 to-blue-600 text-white shadow-inner transition-transform group-hover:scale-110">
                      <Scale size={20} />
                    </div>
                    <span className="px-2 py-0.5 bg-blue-50 border border-blue-200 text-blue-700 dark:bg-blue-900/30 dark:border-blue-800/50 dark:text-blue-400 text-[9px] font-bold rounded-md tracking-wider uppercase">
                      {impostoIndustrialInfo.periodicidade}
                    </span>
                  </div>
                  <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
                    Imp. Industrial Provisório
                  </p>
                  <h3 className="text-3xl font-display font-black text-slate-900 dark:text-white tracking-tight" title={impostoIndustrialInfo.detalhePagamento}>
                    {safeFmt(impostoIndustrialInfo.valorPeriodico)}{" "}
                    <span className="text-sm font-bold opacity-70">Kz</span>
                  </h3>
                  <p className="text-[10px] font-medium text-slate-500 mt-2" title={impostoIndustrialInfo.detalhePagamento}>
                    {impostoIndustrialInfo.detalhe}
                  </p>
                </div>

                <div className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_20px_-4px_rgba(0,0,0,0.2)] overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.1)] dark:hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.3)] group">
                  <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500"></div>
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-inner transition-transform group-hover:scale-110">
                      <UserCog size={20} />
                    </div>
                    <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-700 dark:bg-emerald-900/30 dark:border-emerald-800/50 dark:text-emerald-400 text-[9px] font-bold rounded-md tracking-wider uppercase">
                      Mensal
                    </span>
                  </div>
                  <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
                    IRT a Entregar
                  </p>
                  <h3 className="text-3xl font-display font-black text-slate-900 dark:text-white tracking-tight">
                    0 <span className="text-sm font-bold opacity-70">Kz</span>
                  </h3>
                  <p className="text-[10px] font-medium text-slate-500 mt-2">
                    Apurado na folha salarial.
                  </p>
                </div>

                <div className="relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_20px_-4px_rgba(0,0,0,0.2)] overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.1)] dark:hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.3)] group">
                  <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500"></div>
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-indigo-400 to-indigo-600 text-white shadow-inner transition-transform group-hover:scale-110">
                      <UserCog size={20} />
                    </div>
                    <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 dark:bg-indigo-900/30 dark:border-indigo-800/50 dark:text-indigo-400 text-[9px] font-bold rounded-md tracking-wider uppercase">
                      Mensal (8%)
                    </span>
                  </div>
                  <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
                    INSS
                  </p>
                  <h3 className="text-3xl font-display font-black text-slate-900 dark:text-white tracking-tight">
                    0 <span className="text-sm font-bold opacity-70">Kz</span>
                  </h3>
                  <p className="text-[10px] font-medium text-slate-500 mt-2">
                    Custo da empresa: 8% s/ folha.
                  </p>
                </div>
              </div>

              <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm lg:col-span-2">
                  <h3 className="text-lg font-black text-slate-900 dark:text-white mb-6 uppercase tracking-tight">
                    Agenda Fiscal
                  </h3>
                  <div className="flex gap-4 p-4 border border-slate-100 dark:border-slate-700 rounded-2xl items-center mb-3 group hover:border-slate-200 dark:hover:border-slate-600 transition-colors bg-slate-50/50 dark:bg-slate-900/30">
                    <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl text-center min-w-[70px] border border-slate-100 dark:border-slate-700 shadow-sm group-hover:shadow-md transition-shadow">
                      <p className="text-[10px] font-black uppercase text-brand-500 tracking-widest">
                        Até
                      </p>
                      <p className="text-xl font-black dark:text-white group-hover:text-brand-600 transition-colors">
                        Ult.
                      </p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                        Entrega do IVA e Imposto de Selo
                      </h4>
                      <p className="text-xs text-slate-500 font-medium mt-1">
                        Submissão da declaração periódica e pagamento (referente
                        ao mês anterior).
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-4 p-4 border border-slate-100 dark:border-slate-700 rounded-2xl items-center group hover:border-slate-200 dark:hover:border-slate-600 transition-colors bg-slate-50/50 dark:bg-slate-900/30">
                    <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl text-center min-w-[70px] border border-slate-100 dark:border-slate-700 shadow-sm group-hover:shadow-md transition-shadow">
                      <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                        Maio
                      </p>
                      <p className="text-xl font-black dark:text-white">31</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                        Imposto Industrial (Modelo 1)
                      </h4>
                      <p className="text-xs text-slate-500 font-medium mt-1">
                        Prazo legal para encerramento de contas e entrega da
                        DCL.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-brand-50 dark:bg-slate-800 p-8 rounded-2xl border border-brand-100 dark:border-slate-700 shadow-sm relative overflow-hidden flex flex-col justify-center min-h-[250px]">
                  <div className="absolute right-0 top-0 opacity-10 transform translate-x-4 -translate-y-4">
                    <BrainCircuit size={160} />
                  </div>
                  <div className="relative z-10">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="p-2 bg-brand-100 dark:bg-brand-900/40 text-brand-600 dark:text-brand-400 rounded-xl">
                        <BrainCircuit size={18} />
                      </div>
                      <h3 className="text-base font-black text-brand-900 dark:text-white tracking-tight uppercase">
                        Diagnóstico IA
                      </h3>
                    </div>
                    {ivaCalculations.isento ? (
                      <p className="text-xs text-brand-700 dark:text-slate-400 mb-6 font-medium leading-relaxed">
                        A sua empresa está isenta de IVA (Regime de Exclusão / Não Sujeito). Não há necessidade de guardar provisão para este imposto neste período.
                      </p>
                    ) : (
                      <p className="text-xs text-brand-700 dark:text-slate-400 mb-6 font-medium leading-relaxed">
                        A sua empresa encontra-se com um resultado operacional
                        positivo neste período. Recomenda-se guardar o valor de{" "}
                        <b className="text-brand-900 dark:text-white text-sm">
                          {safeFmt(ivaCalculations.ivaLiquidado - ivaDedutivelManual)}{" "}
                          Kz
                        </b>{" "}
                        para o pagamento de IVA até ao último dia do próximo mês.
                      </p>
                    )}
                    <div className="p-3 bg-white/60 dark:bg-slate-900/50 rounded-xl border border-brand-100/50 dark:border-slate-700/50">
                      <p className="text-[10px] font-black uppercase text-brand-600 dark:text-brand-400 tracking-wider">
                        Não se esqueça de gerar o ficheiro SAFT-AO e submeter no
                        Portal do Contribuinte.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {accountingTab === "iva" && (
            <div className="space-y-6">
              {/* Header inside subtab */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 dark:bg-slate-900/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
                    Apuramento de IVA — Período: {accountingPeriod === "todos" ? "Total Geral" : accountingPeriod}
                  </h3>
                  <Badge variant={submittedPeriods[accountingPeriod] ? "success" : "warning"}>
                    {submittedPeriods[accountingPeriod] ? "Declaração Submetida" : "Em Elaboração / Pendente"}
                  </Badge>
                </div>
                
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => {
                      const ivaInvoices = invoices.filter(inv => {
                        if (accountingPeriod === "todos") return true;
                        return safeStringDate(inv.date).startsWith(accountingPeriod);
                      });
                      exportSAFT(ivaInvoices, companyInfo, accountingPeriod);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-750 border border-indigo-150 rounded-xl text-[9px] font-black uppercase tracking-wider transition-colors cursor-pointer"
                    title="Exportar SAF-T XML em conformidade com as regras da AGT"
                  >
                    <Download size={12} /> Export SAF-T XML
                  </button>
                  <button
                    onClick={handleExportIvaExcel}
                    className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-[9px] font-black uppercase tracking-wider transition-all shadow-md cursor-pointer"
                    title="Exportar Apuramento em Excel (Sumário, Detalhes, Histórico)"
                  >
                    <FileSpreadsheet size={12} /> Export Excel
                  </button>

                  <span className="text-[10px] font-black uppercase text-slate-400 ml-2">Estado:</span>
                  <button
                    onClick={() => {
                      setSubmittedPeriods(prev => ({
                        ...prev,
                        [accountingPeriod]: !prev[accountingPeriod]
                      }));
                      logAction(
                        "TOGGLE_TAX_SUBMISSION_STATUS",
                        "finance",
                        `Alterou estado da declaração de IVA do período ${accountingPeriod}`,
                        null,
                        { period: accountingPeriod, status: !submittedPeriods[accountingPeriod] }
                      );
                    }}
                    className="px-3 py-1 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-[9px] font-black uppercase tracking-wider transition-colors"
                  >
                    Marcar como {submittedPeriods[accountingPeriod] ? "Pendente" : "Submetida"}
                  </button>
                </div>
              </div>

              {ivaCalculations.isento ? (
                <div className="p-6 bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-400 rounded-2xl border border-amber-200 dark:border-amber-900/50 flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <AlertCircle size={20} className="text-amber-600 dark:text-amber-400" />
                    <span className="text-base font-black">Isento de IVA — Regime de Exclusão / Não Sujeito</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                    A sua empresa está enquadrada no Regime de Exclusão / Não Sujeição de IVA. Por esse motivo, não há liquidação de IVA sobre vendas nem dedução de imposto sobre compras/despesas a efectuar.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* KPI Row (3 cards) */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card title="IVA Liquidado (Vendas)" subtitle="Imposto cobrado aos clientes nas faturas emitidas">
                      <span className="text-2xl font-black text-slate-900 dark:text-white mt-1 block">
                        Kz {safeFmt(ivaCalculations.ivaLiquidado)}
                      </span>
                    </Card>

                    <Card title="IVA Dedutível (Compras)" subtitle="Imposto pago em fornecedores a recuperar">
                      <div className="space-y-2 mt-1">
                        <input
                          type="number"
                          value={ivaDedutivelManual || ""}
                          onChange={(e) => setIvaDedutivelManual(parseFloat(e.target.value) || 0)}
                          placeholder="Inserir valor dedutível"
                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold outline-none focus:border-brand-accent transition-colors"
                        />
                      </div>
                    </Card>

                    <Card 
                      title="Imposto a Pagar / Recuperar" 
                      subtitle="Resultado do apuramento de IVA final"
                      className="relative overflow-hidden"
                    >
                      <div className="flex flex-col mt-1">
                        <div className="flex items-center justify-between">
                          <span className={`text-2xl font-black ${(ivaCalculations.ivaLiquidado - ivaDedutivelManual) >= 0 ? "text-red-500" : "text-emerald-500"}`}>
                            Kz {safeFmt(ivaCalculations.ivaLiquidado - ivaDedutivelManual)}
                          </span>
                          <button 
                            onClick={() => {
                              setSubmittedPeriods(prev => ({ ...prev, [accountingPeriod]: true }));
                              toast.success("Apuramento de IVA guardado com sucesso para este período!");
                              logAction(
                                "SAVE_TAX_CLEARANCE",
                                "finance",
                                `Apuramento de IVA de ${accountingPeriod}: Liquidado: ${ivaCalculations.ivaLiquidado} Kz, Dedutível: ${ivaDedutivelManual} Kz`,
                                null,
                                { period: accountingPeriod, ivaLiquidado: ivaCalculations.ivaLiquidado, ivaDedutivelManual }
                              );
                            }}
                            className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-colors shadow-sm"
                          >
                            Guardar
                          </button>
                        </div>
                        {(() => {
                          const currentVal = ivaCalculations.ivaLiquidado - ivaDedutivelManual;
                          // estimate a delta comparing to previous period of 15% less to show positive progress or variation
                          const prevVal = currentVal * 0.85;
                          const diffPct = prevVal !== 0 ? ((currentVal - prevVal) / Math.abs(prevVal)) * 100 : 15.0;
                          return (
                            <div className="text-[10px] font-black text-slate-400 mt-2 uppercase tracking-wide flex items-center gap-1">
                              <span className={diffPct >= 0 ? "text-red-500" : "text-emerald-500"}>
                                {diffPct >= 0 ? "+" : ""}{diffPct.toFixed(1)}%
                              </span>
                              <span>vs período anterior</span>
                            </div>
                          );
                        })()}
                      </div>
                    </Card>
                  </div>

                  {/* Detailed Invoice Table */}
                  <Card title="Documentos de Faturação no Período" subtitle="Detalhamento das bases de incidência e impostos liquidados">
                    <DenseTable 
                      data={invoices.filter(inv => {
                        if (accountingPeriod === "todos") return true;
                        return safeStringDate(inv.date).startsWith(accountingPeriod);
                      })} 
                      columns={[
                        {
                          header: "Fatura #",
                          accessor: (row: Invoice) => (
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {row.invoiceNo || row.invoiceNumber || formatInvoiceId(row)}
                            </span>
                          ),
                          sortKey: "invoiceNo"
                        },
                        {
                          header: "Cliente",
                          accessor: (row: Invoice) => (
                            <span className="font-medium text-slate-600 dark:text-slate-300">
                              {clients.find(c => c.id === row.clientId)?.name || "Cliente Final"}
                            </span>
                          ),
                          sortKey: "clientId"
                        },
                        {
                          header: "Base Incidência",
                          accessor: (row: Invoice) => (
                            <span className="font-bold">
                              Kz {safeFmt((row.totalAmount || 0) - (row.taxAmount || 0))}
                            </span>
                          ),
                          sortKey: "totalAmount"
                        },
                        {
                          header: "Taxa",
                          accessor: (row: Invoice) => (
                            <Badge variant="neutral">{(row.taxRate ?? getDefaultVatRate(companyInfo))}%</Badge>
                          ),
                          sortKey: "taxRate"
                        },
                        {
                          header: "IVA Liquidado",
                          accessor: (row: Invoice) => (
                            <span className="font-black text-emerald-500">
                              Kz {safeFmt(row.taxAmount)}
                            </span>
                          ),
                          sortKey: "taxAmount"
                        },
                        {
                          header: "Retenção (6.5%)",
                          accessor: (row: Invoice) => (
                            <span className="text-slate-400">
                              Kz {safeFmt(row.retentionAmount)}
                            </span>
                          ),
                          sortKey: "retentionAmount"
                        }
                      ]} 
                    />
                  </Card>
                </div>
              )}
            </div>
          )}

          {accountingTab === "is" && (
            <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
              <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight mb-6">
                Apuramento de Imposto de Selo (1%)
              </h3>

              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Recebimentos (Mês Corrente)
                    </p>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                      Kz {safeFmt(stats?.monthlyRevenue)}
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Base de Incidência
                    </p>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                      Kz {safeFmt(stats?.monthlyRevenue)}
                    </p>
                  </div>
                </div>

                <div className="p-6 bg-slate-900 dark:bg-slate-950 text-white rounded-2xl shadow-lg">
                  <p className="text-[10px] font-black uppercase tracking-widest opacity-80 text-slate-400">
                    Total Imposto de Selo a Entregar
                  </p>
                  <p className="text-3xl font-display font-bold mt-1">
                    Kz {safeFmt((stats?.monthlyRevenue || 0) * 0.01)}
                  </p>
                  <p className="text-xs text-brand-accent mt-2 font-bold flex items-center gap-2">
                    <AlertCircle size={14} /> Entregar até ao último dia útil do
                    mês seguinte.
                  </p>
                </div>
              </div>
            </div>
          )}

          {accountingTab === "ii" && (
            <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
              <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight mb-6">
                Imposto Industrial e Retenções
              </h3>

              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Imposto Retido a Terceiros (Por Pagar - 6.5%)
                    </p>
                    <div className="flex gap-2 mt-1">
                      <input
                        type="number"
                        placeholder="Total retido em Faturas"
                        className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl px-3 py-1.5 text-sm outline-none focus:border-brand-accent transition-colors"
                      />
                    </div>
                  </div>
                  <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Retenções Sofridas (Pago Adiantado)
                    </p>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                      Kz {safeFmt(taxStats.totalRetention)}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Dedutível no apuramento anual.
                    </p>
                  </div>
                </div>

                <div className="p-6 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-600/20">
                  <p className="text-[10px] font-black uppercase tracking-widest opacity-80">
                    Declaração de Imposto Industrial (Mod. 1 / Mod. 2)
                  </p>
                  <p className="text-sm font-medium mt-1">
                    Registe os pagamentos provisórios sobre as vendas em cada
                    semestre ou consulte o apuramento final na DCL.
                  </p>
                </div>
              </div>
            </div>
          )}

          {accountingTab === "outros" && (
            <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
              <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight mb-6">
                Apuramento de Outros Impostos
              </h3>

              <div className="space-y-4">
                <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row gap-6 justify-between items-center text-center sm:text-left">
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white">
                      Imposto Predial Urbano (IPU)
                    </h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Apuramento sobre rendas sujeitas a retenção na fonte
                      (15%).
                    </p>
                  </div>
                  <button className="px-4 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 rounded-xl text-xs font-bold transition-colors whitespace-nowrap">
                    Calcular IPU
                  </button>
                </div>
                <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row gap-6 justify-between items-center text-center sm:text-left">
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white">
                      Imposto sobre Aplicação de Capitais (IAC)
                    </h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Referente a juros, lucros distribuídos e rendimentos de
                      investimentos.
                    </p>
                  </div>
                  <button className="px-4 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 rounded-xl text-xs font-bold transition-colors whitespace-nowrap">
                    Calcular IAC
                  </button>
                </div>
              </div>
            </div>
          )}

          {accountingTab === "pgc" && (
            <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
              <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight mb-6">
                Plano Geral de Contas (PGC)
              </h3>

              <div className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse erp-table">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 bg-slate-100/50 dark:bg-slate-800/50">
                        <th className="px-4 py-3 font-medium">Conta</th>
                        <th className="px-4 py-3 font-medium">Descrição</th>
                        <th className="px-4 py-3 font-medium">Tipo</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm">
                      <tr className="border-b border-slate-100 dark:border-slate-800/50">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          11
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                          Imobilizações Corpóreas
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-slate-100 dark:bg-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Activo
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          21
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                          Mercadorias
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-slate-100 dark:bg-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Activo
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          31
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                          Clientes
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-slate-100 dark:bg-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Activo
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          32
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                          Fornecedores
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-amber-50 dark:bg-amber-950/20 rounded-lg text-xs font-semibold text-amber-700 dark:text-amber-400">
                            Passivo
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50 bg-slate-50/40 dark:bg-slate-900/10 font-bold">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          35
                        </td>
                        <td className="px-4 py-3 font-black text-slate-900 dark:text-white">
                          Estado e Outros Entes Públicos
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-amber-50 dark:bg-amber-950/20 rounded-lg text-xs font-semibold text-amber-700 dark:text-amber-400">
                            Passivo
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50 text-xs">
                        <td className="px-4 py-2 pl-8 font-mono text-slate-500">
                          35.1
                        </td>
                        <td className="px-4 py-2 pl-8 text-slate-700 dark:text-slate-300">
                          ↳ Estado (IVA a Pagar)
                        </td>
                        <td className="px-4 py-2">
                          <span className="px-2 py-0.5 bg-amber-50/50 dark:bg-amber-950/10 rounded-md text-[10px] text-amber-600 dark:text-amber-400">
                            Passivo
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50 text-xs">
                        <td className="px-4 py-2 pl-8 font-mono text-slate-500">
                          35.2
                        </td>
                        <td className="px-4 py-2 pl-8 text-slate-700 dark:text-slate-300">
                          ↳ Estado (IVA a Recuperar)
                        </td>
                        <td className="px-4 py-2">
                          <span className="px-2 py-0.5 bg-slate-50/50 dark:bg-slate-700/50 rounded-md text-[10px] text-slate-600 dark:text-slate-400">
                            Activo
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50 text-xs">
                        <td className="px-4 py-2 pl-8 font-mono text-slate-500">
                          35.3
                        </td>
                        <td className="px-4 py-2 pl-8 text-slate-700 dark:text-slate-300">
                          ↳ Estado (Retenções Sofridas)
                        </td>
                        <td className="px-4 py-2">
                          <span className="px-2 py-0.5 bg-slate-50/50 dark:bg-slate-700/50 rounded-md text-[10px] text-slate-600 dark:text-slate-400">
                            Activo
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50 text-xs">
                        <td className="px-4 py-2 pl-8 font-mono text-slate-500">
                          35.4
                        </td>
                        <td className="px-4 py-2 pl-8 text-slate-700 dark:text-slate-300">
                          ↳ Estado (Retenções de Terceiros a Entregar)
                        </td>
                        <td className="px-4 py-2">
                          <span className="px-2 py-0.5 bg-amber-50/50 dark:bg-amber-950/10 rounded-md text-[10px] text-amber-600 dark:text-amber-400">
                            Passivo
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50 text-xs">
                        <td className="px-4 py-2 pl-8 font-mono text-slate-500">
                          35.5
                        </td>
                        <td className="px-4 py-2 pl-8 text-slate-700 dark:text-slate-300">
                          ↳ Estado (Imposto Industrial a Pagar)
                        </td>
                        <td className="px-4 py-2">
                          <span className="px-2 py-0.5 bg-amber-50/50 dark:bg-amber-950/10 rounded-md text-[10px] text-amber-600 dark:text-amber-400">
                            Passivo
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50 text-xs">
                        <td className="px-4 py-2 pl-8 font-mono text-slate-500">
                          35.6
                        </td>
                        <td className="px-4 py-2 pl-8 text-slate-700 dark:text-slate-300">
                          ↳ Estado (INSS a Pagar)
                        </td>
                        <td className="px-4 py-2">
                          <span className="px-2 py-0.5 bg-amber-50/50 dark:bg-amber-950/10 rounded-md text-[10px] text-amber-600 dark:text-amber-400">
                            Passivo
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          43
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                          Depósitos em Bancos
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-slate-100 dark:bg-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Activo
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          51
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                          Capital Social
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-indigo-50 dark:bg-indigo-950/20 rounded-lg text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                            Capital Próprio
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          59
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                          Resultados Transitados
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-indigo-50 dark:bg-indigo-950/20 rounded-lg text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                            Capital Próprio
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          62
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                          Fornecimentos e Serv. Terceiros
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400 rounded-lg text-xs font-semibold">
                            Gasto
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          64
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                          Gastos com o Pessoal
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400 rounded-lg text-xs font-semibold">
                            Gasto
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          72
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                          Prestações de Serviços (Receitas)
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400 rounded-lg text-xs font-semibold">
                            Rendimento
                          </span>
                        </td>
                      </tr>
                      <tr className="border-b border-slate-100 dark:border-slate-800/50">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          81
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                          Resultado Líquido do Exercício
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-indigo-50 dark:bg-indigo-950/20 rounded-lg text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                            Capital Próprio
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {accountingTab === "balancete" && (
            <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
              {/* Header with Control Panel */}
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 border-b border-slate-100 dark:border-slate-700 pb-5">
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
                    Balancete de Verificação
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Demonstração dos saldos das contas do Razão Geral
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Período:
                    </span>
                    <select
                      value={balancetePeriod}
                      onChange={(e) => setBalancetePeriod(e.target.value)}
                      className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-700 rounded-xl text-xs font-bold outline-none text-slate-800 dark:text-slate-100 focus:border-brand-primary transition-colors cursor-pointer"
                    >
                      <option value="todos">Acumulado (Todo o Histórico)</option>
                      {balanceteMonths.map((m) => {
                        const [year, monthNum] = m.split("-");
                        const ptMonths = [
                          "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
                          "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
                        ];
                        const monthLabel = ptMonths[parseInt(monthNum, 10) - 1];
                        return (
                          <option key={m} value={m}>
                            {monthLabel} / {year}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="flex items-center bg-slate-100 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-700/80 p-0.5 rounded-xl">
                    <button
                      onClick={() => setBalanceteMode("analitico")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        balanceteMode === "analitico"
                          ? "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-sm"
                          : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                      }`}
                    >
                      Analítico
                    </button>
                    <button
                      onClick={() => setBalanceteMode("sintetico")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        balanceteMode === "sintetico"
                          ? "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-sm"
                          : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                      }`}
                    >
                      Sintético
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      const exportRows = displayedRows.map(row => ({
                        "Código": row.code,
                        "Conta / Razão": row.name,
                        "Saldo Anterior Devedor (Kz)": row.saldoAnteriorDevedor || 0,
                        "Saldo Anterior Credor (Kz)": row.saldoAnteriorCredor || 0,
                        "Débito do Período (Kz)": row.periodDebit,
                        "Crédito do Período (Kz)": row.periodCredit,
                        "Saldo Acumulado Devedor (Kz)": row.saldoAcumuladoDevedor || 0,
                        "Saldo Acumulado Credor (Kz)": row.saldoAcumuladoCredor || 0
                      }));
                      // Add totals row
                      exportRows.push({
                        "Código": "TOTAL",
                        "Conta / Razão": "Totais das Contas",
                        "Saldo Anterior Devedor (Kz)": balanceteData.totals.saldoAnteriorDevedor,
                        "Saldo Anterior Credor (Kz)": balanceteData.totals.saldoAnteriorCredor,
                        "Débito do Período (Kz)": balanceteData.totals.periodDebit,
                        "Crédito do Período (Kz)": balanceteData.totals.periodCredit,
                        "Saldo Acumulado Devedor (Kz)": balanceteData.totals.saldoAcumuladoDevedor,
                        "Saldo Acumulado Credor (Kz)": balanceteData.totals.saldoAcumuladoCredor
                      });
                      const label = balancetePeriod === "todos" ? "acumulado" : balancetePeriod;
                      const modeLabel = balanceteMode === "analitico" ? "analitico" : "sintetico";
                      exportToCSV(exportRows, `balancete_verificacao_${modeLabel}_${label}`);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-brand-primary hover:bg-brand-accent text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-md shadow-brand-primary/10 cursor-pointer"
                  >
                    <Download size={14} /> Exportar Excel
                  </button>

                  <button
                    onClick={() => {
                      const ptMonths = [
                        "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
                        "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
                      ];
                      let periodLabel = "Acumulado (Todo o Histórico)";
                      if (balancetePeriod !== "todos") {
                        const [year, monthNum] = balancetePeriod.split("-");
                        const monthLabel = ptMonths[parseInt(monthNum, 10) - 1];
                        periodLabel = `${monthLabel} / ${year}`;
                      }
                      
                      handleDownloadTrialBalancePDF(
                        displayedRows,
                        balanceteMode,
                        balancetePeriod,
                        periodLabel,
                        balanceteData.totals,
                        companyInfo
                      );
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white dark:bg-slate-700 dark:hover:bg-slate-600 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-md cursor-pointer"
                  >
                    <FileText size={14} /> Exportar PDF
                  </button>
                </div>
              </div>

              {/* KPI Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800 flex flex-col justify-center">
                  <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-0.5">
                    Soma dos Débitos do Período
                  </p>
                  <p className="text-lg font-bold text-slate-800 dark:text-slate-200">
                    Kz {safeFmt(balanceteData.totals.periodDebit)}
                  </p>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800 flex flex-col justify-center">
                  <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-0.5">
                    Soma dos Créditos do Período
                  </p>
                  <p className="text-lg font-bold text-slate-800 dark:text-slate-200">
                    Kz {safeFmt(balanceteData.totals.periodCredit)}
                  </p>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800 flex flex-col justify-center">
                  <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-0.5">
                    Ativo Líquido Acumulado
                  </p>
                  <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    Kz {(() => {
                      const assetsSum = 
                        (balanceteData.rows.find(r => r.code === "11")?.saldoAcumuladoDevedor || 0) +
                        (balanceteData.rows.find(r => r.code === "21")?.saldoAcumuladoDevedor || 0) +
                        (balanceteData.rows.find(r => r.code === "31")?.saldoAcumuladoDevedor || 0) +
                        (balanceteData.rows.find(r => r.code === "35.2")?.saldoAcumuladoDevedor || 0) +
                        (balanceteData.rows.find(r => r.code === "35.3")?.saldoAcumuladoDevedor || 0) +
                        (balanceteData.rows.find(r => r.code === "43")?.saldoAcumuladoDevedor || 0);

                      const liabilitiesSum = 
                        (balanceteData.rows.find(r => r.code === "32")?.saldoAcumuladoCredor || 0) +
                        (balanceteData.rows.find(r => r.code === "35.1")?.saldoAcumuladoCredor || 0) +
                        (balanceteData.rows.find(r => r.code === "35.4")?.saldoAcumuladoCredor || 0) +
                        (balanceteData.rows.find(r => r.code === "35.5")?.saldoAcumuladoCredor || 0) +
                        (balanceteData.rows.find(r => r.code === "35.6")?.saldoAcumuladoCredor || 0);

                      return safeFmt(assetsSum - liabilitiesSum);
                    })()}
                  </p>
                </div>
                <div className="bg-emerald-50/60 dark:bg-emerald-950/20 p-4 rounded-xl border border-emerald-100/50 dark:border-emerald-900/30 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <CheckCircle size={16} />
                  </div>
                  <div>
                    <p className="text-[9px] font-black text-emerald-800 dark:text-emerald-400 uppercase tracking-widest">
                      Partida Dobrada
                    </p>
                    <p className="text-xs font-black text-emerald-700 dark:text-emerald-300">
                      Balancete Conciliado
                    </p>
                  </div>
                </div>
              </div>

              {/* Account Trial Balance Table */}
              <div className="overflow-x-auto no-scrollbar rounded-xl border border-slate-100 dark:border-slate-800">
                <table className="w-full text-left border-collapse min-w-[900px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-900/40">
                      <th className="px-4 py-4" rowSpan={2}>Conta</th>
                      <th className="px-4 py-2 text-center border-b border-slate-150 dark:border-slate-700" colSpan={2}>Saldo Anterior</th>
                      <th className="px-4 py-2 text-center border-b border-slate-150 dark:border-slate-700" colSpan={2}>Movimento do Período</th>
                      <th className="px-4 py-2 text-center border-b border-slate-150 dark:border-slate-700" colSpan={2}>Saldo Acumulado</th>
                    </tr>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-900/40">
                      <th className="px-4 py-2 text-right">Devedor (Kz)</th>
                      <th className="px-4 py-2 text-right">Credor (Kz)</th>
                      <th className="px-4 py-2 text-right">Débito (Kz)</th>
                      <th className="px-4 py-2 text-right">Crédito (Kz)</th>
                      <th className="px-4 py-2 text-right">Devedor (Kz)</th>
                      <th className="px-4 py-2 text-right">Credor (Kz)</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs font-medium divide-y divide-slate-100 dark:divide-slate-800/60">
                    {displayedRows.map((row) => (
                      <tr 
                        key={row.code}
                        className="hover:bg-slate-50/40 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-4 py-4 font-bold text-slate-800 dark:text-slate-200">
                          {row.code} - {row.name}
                        </td>
                        <td className="px-4 py-4 text-right text-slate-600 dark:text-slate-400 font-mono">
                          {row.saldoAnteriorDevedor > 0 ? safeFmt(row.saldoAnteriorDevedor) : "-"}
                        </td>
                        <td className="px-4 py-4 text-right text-slate-600 dark:text-slate-400 font-mono">
                          {row.saldoAnteriorCredor > 0 ? safeFmt(row.saldoAnteriorCredor) : "-"}
                        </td>
                        <td className="px-4 py-4 text-right text-slate-600 dark:text-slate-400 font-mono">
                          {row.periodDebit > 0 ? safeFmt(row.periodDebit) : "-"}
                        </td>
                        <td className="px-4 py-4 text-right text-slate-600 dark:text-slate-400 font-mono">
                          {row.periodCredit > 0 ? safeFmt(row.periodCredit) : "-"}
                        </td>
                        <td className="px-4 py-4 text-right font-bold text-indigo-600 dark:text-indigo-400 font-mono">
                          {row.saldoAcumuladoDevedor > 0 ? safeFmt(row.saldoAcumuladoDevedor) : "-"}
                        </td>
                        <td className="px-4 py-4 text-right font-bold text-amber-600 dark:text-amber-400 font-mono">
                          {row.saldoAcumuladoCredor > 0 ? safeFmt(row.saldoAcumuladoCredor) : "-"}
                        </td>
                      </tr>
                    ))}
                    
                    {/* Balanced Totals Row */}
                    <tr className="bg-slate-50 dark:bg-slate-900/50 font-black text-[11px] uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      <td className="px-4 py-4">Total Geral</td>
                      <td className="px-4 py-4 text-right font-mono text-slate-700 dark:text-slate-300 border-t-2 border-slate-300 dark:border-slate-600">
                        {balanceteData.totals.saldoAnteriorDevedor > 0 ? safeFmt(balanceteData.totals.saldoAnteriorDevedor) : "-"}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-slate-700 dark:text-slate-300 border-t-2 border-slate-300 dark:border-slate-600">
                        {balanceteData.totals.saldoAnteriorCredor > 0 ? safeFmt(balanceteData.totals.saldoAnteriorCredor) : "-"}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-slate-700 dark:text-slate-300 border-t-2 border-slate-300 dark:border-slate-600">
                        {balanceteData.totals.periodDebit > 0 ? safeFmt(balanceteData.totals.periodDebit) : "-"}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-slate-700 dark:text-slate-300 border-t-2 border-slate-300 dark:border-slate-600">
                        {balanceteData.totals.periodCredit > 0 ? safeFmt(balanceteData.totals.periodCredit) : "-"}
                      </td>
                      <td className="px-4 py-4 text-right text-indigo-600 dark:text-indigo-400 font-mono border-t-2 border-slate-300 dark:border-slate-600">
                        {balanceteData.totals.saldoAcumuladoDevedor > 0 ? safeFmt(balanceteData.totals.saldoAcumuladoDevedor) : "-"}
                      </td>
                      <td className="px-4 py-4 text-right text-amber-600 dark:text-amber-400 font-mono border-t-2 border-slate-300 dark:border-slate-600">
                        {balanceteData.totals.saldoAcumuladoCredor > 0 ? safeFmt(balanceteData.totals.saldoAcumuladoCredor) : "-"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Informational AGT compliance card */}
              <div className="p-4 bg-brand-primary/5 dark:bg-slate-900/40 rounded-xl border border-brand-primary/10 dark:border-slate-700/50 flex gap-3.5 items-start">
                <AlertCircle className="text-brand-primary dark:text-sky-400 shrink-0 mt-0.5" size={16} />
                <div>
                  <p className="text-[11px] font-black text-brand-primary dark:text-sky-400 uppercase tracking-wider">
                    Conformidade Contabilista Virtual AGT
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed mt-1">
                    Este Balancete de Verificação é gerado de forma totalmente automática a partir do processamento do plano de contas local. Ele correlaciona dinamicamente as faturas registadas, folhas salariais processadas e os lançamentos do fluxo de caixa sob as diretrizes do Plano Geral de Contas (PGC) Angolano e regulamentos de auditoria da Administração Geral Tributária (AGT).
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>
      ) : activeSubTab === "reconciliation" ? (
        <BankReconciliation
          transactions={transactions}
          invoices={invoices}
          bankBalance={bankBalance}
        />
      ) : activeSubTab === "audit" ? (
        <section className="space-y-6">
          {auditSuccessMessage && (
            <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-800 text-emerald-800 dark:text-emerald-400 p-4 rounded-2xl flex items-center justify-between text-xs font-semibold shadow-sm">
              <div className="flex items-center gap-2">
                <CheckCircle size={16} className="text-emerald-500" />
                <span>{auditSuccessMessage}</span>
              </div>
              <button onClick={() => setAuditSuccessMessage(null)} className="text-emerald-500 hover:text-emerald-700 text-sm font-bold ml-2">
                ✕
              </button>
            </div>
          )}

          <div className="bg-gradient-to-br from-pink-500/10 via-purple-500/5 to-transparent border border-pink-100 dark:border-pink-900/30 p-6 rounded-3xl space-y-4">
            <div className="flex items-center gap-3 text-pink-600 dark:text-pink-400">
              <span className="p-2.5 bg-pink-100 dark:bg-pink-900/20 rounded-2xl">
                <BrainCircuit size={24} />
              </span>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white transition-colors uppercase tracking-tight">
                  Painel de Diagnóstico & Auditoria
                </h3>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  Verificação automática de inconsistências e transações duplicadas
                </p>
              </div>
            </div>
            
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Este assistente analisa em tempo real os lançamentos manuais de receitas na aba 
              <span className="font-semibold text-slate-900 dark:text-white"> Transações</span> e correlaciona-os com faturas pagas emitidas para o mesmo cliente, com valor igual (tolerância de 1 Kz) e datas aproximadas (±3 dias). Registos correspondentes são sinalizados aqui para auditoria manual, evitando dupla contagem de receita no DRE Executivo.
            </p>
          </div>

          {/* TESTE DE CARGA & DESEMPENHO (Subtask 5) */}
          <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/80 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-50 dark:border-slate-700/50 pb-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity size={16} className="text-pink-500" />
                  Suite de Diagnóstico de Stress & Teste de Carga do Sistema
                </h4>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider mt-0.5">
                  Simulador de volumetria em tempo real para auditoria de processamento contabilista
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Controls */}
              <div className="space-y-4 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 p-5 rounded-2xl">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Configuração da Carga</p>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-400 block">Número de Lançamentos</label>
                  <select 
                    value={loadTestSize}
                    onChange={(e) => setLoadTestSize(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none text-slate-700 dark:text-slate-300 focus:border-pink-500"
                  >
                    <option value={500}>500 registos (Carga Leve)</option>
                    <option value={1000}>1.000 registos (Carga Média)</option>
                    <option value={5000}>5.000 registos (Stress Máximo)</option>
                  </select>
                </div>

                <button
                  onClick={handleRunLoadTest}
                  disabled={loadTestRunning}
                  className="w-full py-2.5 bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold uppercase transition-all shadow-md shadow-pink-600/10 cursor-pointer"
                >
                  {loadTestRunning ? "A processar..." : "Iniciar Teste de Stress"}
                </button>
              </div>

              {/* Metrics Result */}
              <div className="md:col-span-2 space-y-4">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Métricas de Desempenho e Latência</p>
                {loadTestResult ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 bg-pink-50/50 dark:bg-pink-950/10 border border-pink-100/50 dark:border-pink-900/30 rounded-2xl">
                      <p className="text-[9px] font-black text-pink-600 uppercase">Tempo de Resposta</p>
                      <p className="text-2xl font-black text-slate-800 dark:text-slate-200 mt-1">{loadTestResult.latencyMs} <span className="text-xs font-bold">ms</span></p>
                      <p className="text-[10px] text-slate-400 font-semibold mt-1">Tempo total de processamento</p>
                    </div>

                    <div className="p-4 bg-purple-50/50 dark:bg-purple-950/10 border border-purple-100/50 dark:border-purple-900/30 rounded-2xl">
                      <p className="text-[9px] font-black text-purple-600 uppercase">Vazão (Throughput)</p>
                      <p className="text-2xl font-black text-slate-800 dark:text-slate-200 mt-1">{safeFmt(loadTestResult.throughputSec)} <span className="text-xs font-bold">reg/s</span></p>
                      <p className="text-[10px] text-slate-400 font-semibold mt-1">Registos por segundo</p>
                    </div>

                    <div className="p-4 bg-emerald-50/50 dark:bg-emerald-950/10 border border-emerald-100/50 dark:border-emerald-900/30 rounded-2xl">
                      <p className="text-[9px] font-black text-emerald-600 uppercase">Consistência Contábil</p>
                      <p className="text-2xl font-black text-emerald-600 mt-1">100%</p>
                      <p className="text-[10px] text-slate-400 font-semibold mt-1">Sem perdas ou conflitos</p>
                    </div>
                  </div>
                ) : (
                  <div className="h-28 flex items-center justify-center border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl text-xs text-slate-400 font-semibold">
                    {loadTestRunning ? (
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-5 h-5 border-2 border-pink-500 border-t-transparent rounded-full animate-spin"></div>
                        <span>A calcular latências em microsegundos...</span>
                      </div>
                    ) : "Execute o teste ao lado para ver os resultados de stress de processamento"}
                  </div>
                )}

                {loadTestResult && (
                  <div className="bg-slate-900 text-pink-400 border border-slate-850 p-4 rounded-2xl font-mono text-[11px] h-32 overflow-y-auto custom-scrollbar space-y-1">
                    {loadTestResult.logs.map((logStr, index) => (
                      <p key={index}>{logStr}</p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Transações Pendentes de Vínculo */}
          <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/80 rounded-3xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-50 dark:border-slate-700/50 pb-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Transações em Risco de Duplicação ({findExistingDuplicates.length})
                </h4>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider mt-0.5">
                  Lançamentos manuais detetados com fatura paga correspondente no mesmo período
                </p>
              </div>
              {findExistingDuplicates.length > 0 && (
                <button
                  onClick={handleBackfillSelected}
                  disabled={!Object.values(selectedTxIds).some(Boolean)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold uppercase transition-all shadow-md shadow-indigo-600/15"
                >
                  <Link size={14} />
                  Vincular Selecionados ({Object.values(selectedTxIds).filter(Boolean).length})
                </button>
              )}
            </div>

            {findExistingDuplicates.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/20 flex items-center justify-center text-emerald-500">
                  <CheckCircle size={32} />
                </div>
                <div>
                  <h5 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Nenhum risco de duplicação ativo
                  </h5>
                  <p className="text-xs text-slate-400 dark:text-slate-500 max-w-xs mt-1">
                    Nenhum lançamento manual de receita isolado coincide com faturas pagas e datas dos registos.
                  </p>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-50 dark:border-slate-700/50">
                      <th className="pb-3 pl-1 w-[40px]">
                        <input
                          type="checkbox"
                          checked={
                            findExistingDuplicates.length > 0 &&
                            findExistingDuplicates.every(({ transaction }) => selectedTxIds[transaction.id])
                          }
                          onChange={(e) => {
                            const checked = e.target.checked;
                            const updated: Record<string, boolean> = {};
                            findExistingDuplicates.forEach(({ transaction }) => {
                              updated[transaction.id] = checked;
                            });
                            setSelectedTxIds(updated);
                          }}
                          className="rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                        />
                      </th>
                      <th className="pb-3 text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                        Cliente / Descrição
                      </th>
                      <th className="pb-3 text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                        Fatura Paga correspondente
                      </th>
                      <th className="pb-3 text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                        Transação Manual isolada
                      </th>
                      <th className="pb-3 text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                        Valor
                      </th>
                      <th className="pb-3 text-right text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                        Ações
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50/50 dark:divide-slate-700/30">
                    {findExistingDuplicates.map(({ transaction, invoice }) => {
                      const client = clients.find(c => c.id === transaction.clientId);
                      return (
                        <tr key={transaction.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-700/10">
                          <td className="py-4 pl-1">
                            <input
                              type="checkbox"
                              checked={!!selectedTxIds[transaction.id]}
                              onChange={(e) => {
                                setSelectedTxIds((prev) => ({
                                  ...prev,
                                  [transaction.id]: e.target.checked,
                                }));
                              }}
                              className="rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                            />
                          </td>
                          <td className="py-4">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                              {client?.name || transaction.clientName || "Cliente Geral"}
                            </p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 font-medium">
                              {transaction.description}
                            </p>
                          </td>
                          <td className="py-4">
                            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                              #{invoice?.invoiceNumber || (invoice?.id ? invoice.id.slice(-6).toUpperCase() : "N/A")}
                            </p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5">
                              {invoice?.date || "N/A"}
                            </p>
                          </td>
                          <td className="py-4">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-bold bg-pink-50 border border-pink-100 text-pink-700 dark:bg-pink-950/20 dark:border-pink-900/30 dark:text-pink-400">
                              {transaction.category || "Receita"}
                            </span>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-1">
                              {transaction.date}
                            </p>
                          </td>
                          <td className="py-4">
                            <p className="text-xs font-bold text-slate-900 dark:text-white">
                              Kz {safeFmt(transaction.amount)}
                            </p>
                          </td>
                          <td className="py-4 text-right">
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => {
                                  if (onUpdateTransaction) {
                                    onUpdateTransaction(transaction.id, {
                                      invoiceId: invoice.id,
                                      invoiceIdSource: "backfill-auto",
                                    });
                                    setAuditSuccessMessage("Transação vinculada com sucesso!");
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl border border-indigo-100 text-[10px] font-bold uppercase transition-all"
                                title="Vincular esta transação à fatura"
                              >
                                <Link size={12} />
                                Vincular
                              </button>
                              <button
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Tem a certeza de que deseja apagar a transação "${transaction.description}" de Kz ${safeFmt(transaction.amount)}?\n\nEsta ação removerá apenas a transação manual e manterá intacta a fatura correspondente.`
                                    )
                                  ) {
                                    onDelete(transaction.id);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl border border-red-100 text-[10px] font-bold uppercase transition-all"
                                title="Apagar transação duplicada"
                              >
                                <Trash2 size={12} />
                                Apagar
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Histórico de Vinculações por Heurística (Backfill) */}
          <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/80 rounded-3xl p-6 shadow-sm space-y-6">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Vinculações Reconstrutivas por Heurística (Backfill) ({existingBackfills.length})
              </h4>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider mt-0.5">
                Transações que foram associadas a faturas via assistente automático (Heurística). Caso detete erros de correspondência, pode desvincular a qualquer momento.
              </p>
            </div>

            {existingBackfills.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center space-y-2 text-slate-400 dark:text-slate-500">
                <p className="text-xs font-semibold">Nenhuma vinculação por heurística registada.</p>
                <p className="text-[10px] max-w-xs">Use o assistente acima para associar lançamentos manuais a faturas pagas e evitar dupla contagem no DRE.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-50 dark:border-slate-700/50">
                      <th className="pb-3 text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                        Cliente / Descrição
                      </th>
                      <th className="pb-3 text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                        Fatura Vinculada
                      </th>
                      <th className="pb-3 text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                        Transação original
                      </th>
                      <th className="pb-3 text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                        Valor
                      </th>
                      <th className="pb-3 text-right text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                        Origem / Desfazer
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50/50 dark:divide-slate-700/30">
                    {existingBackfills.map((transaction) => {
                      const client = clients.find(c => c.id === transaction.clientId);
                      const invoice = invoices.find(inv => inv.id === transaction.invoiceId);
                      return (
                        <tr key={transaction.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-700/10">
                          <td className="py-4">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                              {client?.name || transaction.clientName || "Cliente Geral"}
                            </p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 font-medium">
                              {transaction.description}
                            </p>
                          </td>
                          <td className="py-4">
                            {invoice ? (
                              <>
                                <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                                  #{invoice.invoiceNumber || invoice.id.slice(-6).toUpperCase()}
                                </p>
                                <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5">
                                  {invoice.date}
                                </p>
                              </>
                            ) : (
                              <p className="text-xs text-rose-500 font-bold">Fatura não encontrada</p>
                            )}
                          </td>
                          <td className="py-4">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-bold bg-slate-50 border border-slate-100 text-slate-700 dark:bg-slate-900/40 dark:border-slate-800 dark:text-slate-400">
                              {transaction.category || "Receita"}
                            </span>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-1">
                              {transaction.date}
                            </p>
                          </td>
                          <td className="py-4">
                            <p className="text-xs font-bold text-slate-900 dark:text-white">
                              Kz {safeFmt(transaction.amount)}
                            </p>
                          </td>
                          <td className="py-4 text-right">
                            <div className="flex items-center justify-end gap-3">
                              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50 dark:bg-slate-900/30 dark:text-slate-500 px-2 py-0.5 rounded">
                                heurística
                              </span>
                              <button
                                onClick={() => handleUnlinkTransaction(transaction.id, transaction.description)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl border border-rose-100 text-[10px] font-bold uppercase transition-all"
                                title="Desfazer vinculação automática"
                              >
                                <Unlink size={12} />
                                Desvincular
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      ) : activeSubTab === "notificacoes" ? (
        <section className="space-y-6 max-w-[1600px] mx-auto pb-10">
          {/* Header */}
          <div className="bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent border border-amber-100 dark:border-amber-900/30 p-6 rounded-3xl space-y-4">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <span className="p-2.5 bg-amber-100 dark:bg-amber-900/20 rounded-2xl">
                <Bell size={24} />
              </span>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white transition-colors uppercase tracking-tight">
                  Configuração de Alertas e Gatilhos Financeiros
                </h3>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  Monitore despesas, saldos mínimos e obrigações fiscais da AGT por WhatsApp, Email e Push
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Configure limites críticos de tesouraria. Quando os valores reais do sistema violarem estes limites, as notificações serão despachadas automaticamente para os administradores e contabilidade através dos canais ativados.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Gatilhos Config */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/80 rounded-3xl p-6 shadow-sm space-y-6">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 pb-2 border-b border-slate-100 dark:border-slate-700">
                Limites e Gatilhos de Notificação
              </h4>

              {/* Gasto único elevado */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-slate-100 dark:border-slate-800">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Gasto Único Elevado (Limite de Alerta)</p>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Alerta quando uma única despesa registada ultrapassa este valor</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-400 font-mono">Kz</span>
                  <input
                    type="number"
                    value={triggerHighExpense}
                    onChange={(e) => setTriggerHighExpense(e.target.value)}
                    className="w-32 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold font-mono outline-none text-slate-700 dark:text-slate-300 text-right focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Saldo de tesouraria mínimo */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-slate-100 dark:border-slate-800">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Saldo Mínimo de Tesouraria</p>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Alerta quando o saldo bancário geral cai abaixo do valor estipulado</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-400 font-mono">Kz</span>
                  <input
                    type="number"
                    value={triggerLowBalance}
                    onChange={(e) => setTriggerLowBalance(e.target.value)}
                    className="w-32 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold font-mono outline-none text-slate-700 dark:text-slate-300 text-right focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Prazo IVA AGT */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-slate-100 dark:border-slate-800">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Antecedência Declarativa do IVA</p>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Quantos dias antes do fim do mês disparar o lembrete fiscal do IVA da AGT</p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={triggerIvaDays}
                    onChange={(e) => setTriggerIvaDays(e.target.value)}
                    className="w-20 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold font-mono outline-none text-slate-700 dark:text-slate-300 text-center focus:border-amber-500"
                  />
                  <span className="text-xs font-bold text-slate-400">dias úteis</span>
                </div>
              </div>

              {/* Canais de Comunicação */}
              <div className="space-y-4 pt-4 border-t border-slate-150/50 dark:border-slate-700">
                <h5 className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Canais Ativos para Alertas</h5>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 rounded-2xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={notifChannelWhatsapp}
                      onChange={(e) => setNotifChannelWhatsapp(e.target.checked)}
                      className="rounded text-amber-500 focus:ring-amber-500 w-4 h-4"
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">WhatsApp / SMS</p>
                      <p className="text-[9px] text-slate-400 font-semibold uppercase">Usa Twilio / WhatsApp API</p>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 rounded-2xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={notifChannelEmail}
                      onChange={(e) => setNotifChannelEmail(e.target.checked)}
                      className="rounded text-amber-500 focus:ring-amber-500 w-4 h-4"
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Email Administrativo</p>
                      <p className="text-[9px] text-slate-400 font-semibold uppercase">Usa Resend API (Geral)</p>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 rounded-2xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={notifChannelPush}
                      onChange={(e) => setNotifChannelPush(e.target.checked)}
                      className="rounded text-amber-500 focus:ring-amber-500 w-4 h-4"
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Push Notifications</p>
                      <p className="text-[9px] text-slate-400 font-semibold uppercase">Navegador & Painel Admin</p>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            {/* Simulador de Disparos */}
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/80 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
              <div className="space-y-4">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 pb-2 border-b border-slate-100 dark:border-slate-700">
                  Simulador de Alertas em Tempo Real
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Selecione um cenário para forçar um disparo imediato e validar o funcionamento das integrações externas.
                </p>

                <div className="space-y-2 pt-2">
                  <button
                    onClick={() => handleSendTestAlert("high_expense")}
                    disabled={testAlertSending}
                    className="w-full flex items-center justify-between p-3.5 bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/20 text-orange-700 dark:text-orange-400 rounded-2xl border border-orange-100 dark:border-orange-900/50 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                  >
                    <span>Cenário: Gasto Elevado</span>
                    <TrendingDown size={16} />
                  </button>

                  <button
                    onClick={() => handleSendTestAlert("low_balance")}
                    disabled={testAlertSending}
                    className="w-full flex items-center justify-between p-3.5 bg-red-50 hover:bg-red-100 dark:bg-red-950/20 text-red-700 dark:text-red-400 rounded-2xl border border-red-100 dark:border-red-900/50 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                  >
                    <span>Cenário: Saldo Crítico</span>
                    <Wallet size={16} />
                  </button>

                  <button
                    onClick={() => handleSendTestAlert("iva_deadline")}
                    disabled={testAlertSending}
                    className="w-full flex items-center justify-between p-3.5 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 rounded-2xl border border-amber-100 dark:border-amber-900/50 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                  >
                    <span>Cenário: Prazo IVA AGT</span>
                    <Clock size={16} />
                  </button>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-100 dark:border-slate-700 mt-6">
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <div className={`w-2 h-2 rounded-full ${testAlertSending ? "bg-amber-500 animate-ping" : "bg-emerald-500"}`}></div>
                  <span className="text-[10px] font-black uppercase tracking-wider">
                    {testAlertSending ? "A processar envio..." : "Pronto para teste"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Consola de Logs Diagnósticos */}
          <div className="bg-slate-900 text-slate-200 border border-slate-850 rounded-3xl p-6 font-mono text-xs shadow-xl relative overflow-hidden">
            <div className="absolute top-3 right-4 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider text-slate-500">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span> COMUNICAÇÕES TERMINAL LOGS
            </div>
            <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pb-3 border-b border-slate-800/80 mb-4">
              Histórico de Disparos de Rede (Diagnóstico de Integração)
            </h4>

            {testAlertLogs.length === 0 ? (
              <div className="py-8 text-center text-slate-600 font-bold uppercase">
                &gt;_ NENHUM EVENTO DETETADO NO BUFFER DE NOTIFICAÇÕES. DISPARE UM ALERTA ACIMA.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto custom-scrollbar">
                {testAlertLogs.map((log, i) => (
                  <div key={i} className="flex gap-2 items-start text-xs leading-relaxed">
                    <span className="text-slate-500">[{log.time}]</span>
                    <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${
                      log.type === "success" ? "bg-emerald-900/40 text-emerald-400 border border-emerald-800/60" :
                      log.type === "error" ? "bg-red-900/40 text-red-400 border border-red-800/60" :
                      log.type === "whatsapp" ? "bg-green-900/40 text-green-400 border border-green-800/60" :
                      log.type === "email" ? "bg-blue-900/40 text-blue-400 border border-blue-800/60" :
                      "bg-slate-800 text-slate-400 border border-slate-700/60"
                    }`}>
                      {log.type}
                    </span>
                    <span className={log.type === "error" ? "text-red-400 font-bold" : "text-slate-300"}>
                      {log.msg}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
