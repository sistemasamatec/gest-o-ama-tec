import React, { useState, useMemo, useEffect } from "react";
import {
  Wallet,
  ArrowRightLeft,
  DollarSign,
  Plus,
  Minus,
  CheckCircle,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Building,
  FileText,
  Clock,
  ShieldCheck,
  Scale,
  RefreshCw,
  Info,
  Lock,
  Unlock,
  Filter,
  Calendar,
  User,
  Paperclip,
  Upload,
  Download,
  Briefcase,
  Layers,
  ChevronDown,
  X,
  Eye,
  ArrowDownRight,
  ArrowUpRight,
  HelpCircle,
  Building2
} from "lucide-react";
import {
  FinancialAccount,
  Transaction,
  AccountTransfer,
  CashReconciliationSession,
  Invoice,
  Client,
  CostCenter
} from "../types";
import {
  DEFAULT_ACCOUNTS,
  auditFinancialAccountBalances,
  calculateAccountBalances,
  executeInternalAccountTransfer,
  createIdempotentTransaction,
  updateFinancialAccountBalance,
  createCashReconciliationSession,
  recoverCashReconciliationSession,
  getLuandaDateString,
  getAccountIdForPaymentMethod,
  reassignTransactionAccount
} from "../lib/financialAccounts";
import {
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  limit,
  serverTimestamp,
  where,
  doc,
  updateDoc,
  setDoc,
  onSnapshot
} from "firebase/firestore";
import { db, storage } from "../firebase";
import { useAudit } from "../hooks/useAudit";

import { uploadFile } from "../lib/fileStorage";
import { PrivateFileLink } from "./PrivateFileLink";
const getInternalTransferRequestId = (
  userId: string | undefined,
  payload: {
    sourceAccountId: string;
    destinationAccountId: string;
    amount: number;
    reason: string;
    observations: string;
    branchId?: string;
    isTestData: boolean;
  },
): string => {
  const storageKey = `amatec:pending-internal-transfer:${userId || "anonymous"}`;
  const signature = JSON.stringify(payload);
  const createId = () =>
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `trf_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  try {
    const stored = JSON.parse(window.localStorage.getItem(storageKey) || "null");
    if (stored?.id && stored.signature === signature) return stored.id;
    const id = createId();
    window.localStorage.setItem(storageKey, JSON.stringify({ id, signature }));
    return id;
  } catch {
    return createId();
  }
};

const clearInternalTransferRequestId = (userId: string | undefined) => {
  try {
    window.localStorage.removeItem(`amatec:pending-internal-transfer:${userId || "anonymous"}`);
  } catch {
    // O sucesso da transferência não deve depender da disponibilidade do storage local.
  }
};

export const formatCurrency = (val: number | undefined | null): string => {
  const num = Number(val) || 0;
  return num.toLocaleString("pt-AO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " Kz";
};

interface OperationalAccountsViewProps {
  transactions: Transaction[];
  financialAccounts?: FinancialAccount[];
  invoices?: Invoice[];
  clients?: Client[];
  payrolls?: any[];
  currentUser?: any;
  currentUserRole?: string;
  showToast?: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
  branchId?: string;
}

export const COST_CENTERS: CostCenter[] = [
  "Assistência Técnica",
  "Oficina",
  "Administrativo",
  "Comercial",
  "Logística",
  "Stock",
  "RH",
  "Filial",
  "Projeto",
];

export const INCOME_CATEGORIES = [
  {
    name: "Recebimento de Cliente",
    sub: ["Fatura Pronta Pagamento", "Adiantamento de Serviço", "Liquidação de Conta Corrente"],
  },
  {
    name: "Recebimento de OS",
    sub: ["Diagnóstico Pago", "Reparação Concluída", "Mão de Obra Avulsa"],
  },
  {
    name: "Venda de Balcão / POS",
    sub: ["Peças & Acessórios", "Equipamentos Novos", "Equipamentos Recondicionados"],
  },
  {
    name: "Reembolso / Estorno",
    sub: ["Fornecedor", "Taxas Bancárias", "Outros"],
  },
  {
    name: "Outras Entradas",
    sub: ["Aporte de Capital", "Venda de Imobilizado", "Diversos"],
  },
];

export const EXPENSE_CATEGORIES = [
  {
    name: "Material & Peças",
    sub: ["Componentes Eletrónicos", "Ecrãs & Baterias", "Consumíveis de Oficina"],
  },
  {
    name: "Fornecedor",
    sub: ["Pagamento Fatura Fornecedor", "Adiantamento a Fornecedor"],
  },
  {
    name: "Transporte & Logística",
    sub: ["Estafeta / Entregas", "Frete Marítimo/Aéreo", "Desalfandegamento"],
  },
  {
    name: "Combustível",
    sub: ["Gasolina Viatura Oficina", "Gasóleo Gerador"],
  },
  {
    name: "Alimentação & Copa",
    sub: ["Almoço Equipa", "Água e Café"],
  },
  {
    name: "Salários & Adiantamentos",
    sub: ["Salário Mensal", "Adiantamento Quinzenal", "Comissão Técnica"],
  },
  {
    name: "Comunicação & Internet",
    sub: ["Internet Fibra", "Saldo Telefónico Suporte"],
  },
  {
    name: "Energia & Água",
    sub: ["ENDE (Eletricidade)", "EPAL (Água)"],
  },
  {
    name: "Manutenção & Ferramentas",
    sub: ["Estações de Solda", "Multímetros", "Reparação de Ar Condicionado"],
  },
  {
    name: "Despesas Administrativas",
    sub: ["Material de Escritório", "Contabilidade", "Software & Licenças"],
  },
  {
    name: "Impostos & Taxas Legais",
    sub: ["Selo / Emolumentos", "Taxas Municipais"],
  },
  {
    name: "Outras Saídas",
    sub: ["Despesas Imprevistas", "Fundo Maneio"],
  },
];

type TimeFilter =
  | "hoje"
  | "ontem"
  | "esta_semana"
  | "este_mes"
  | "mes_anterior"
  | "ultimos_30_dias"
  | "personalizado";

export function OperationalAccountsView({
  transactions: rawTransactions = [],
  financialAccounts: rawFinancialAccounts = [],
  invoices = [],
  clients = [],
  payrolls = [],
  currentUser,
  currentUserRole,
  showToast = () => {},
  branchId,
}: OperationalAccountsViewProps) {
  const [transfers, setTransfers] = useState<AccountTransfer[]>([]);
  const [reconciliations, setReconciliations] = useState<CashReconciliationSession[]>([]);
  const [recoveringSessionId, setRecoveringSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"movimentos" | "transferencias" | "fechos" | "centros_custo" | "projecao">("movimentos");

  // Purifica dados de teste antes de alimentar as listas locais e os cálculos de conta
  const transactions = useMemo(() => {
    return rawTransactions.filter(t => !t.isTestData && !t.isSimulated);
  }, [rawTransactions]);

  // Usa todas as contas reais recebidas do Firestore; os defaults servem apenas
  // como fallback de arranque enquanto a coleção ainda não foi carregada.
  const availableAccounts = useMemo(
    () => rawFinancialAccounts.length > 0 ? rawFinancialAccounts : DEFAULT_ACCOUNTS,
    [rawFinancialAccounts],
  );
  const activeAccounts = useMemo(
    () => availableAccounts.filter((account) =>
      !["inactive", "inativo", "disabled", "archived", "arquivada"].includes(
        String(account.status || "active").toLowerCase(),
      ),
    ),
    [availableAccounts],
  );

  // Modals
  const [activeModal, setActiveModal] = useState<"income" | "expense" | "transfer" | "reconcile" | null>(null);

  // Time & Scope Filters
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("este_mes");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [selectedCostCenterFilter, setSelectedCostCenterFilter] = useState("all");
  const [selectedAccountFilter, setSelectedAccountFilter] = useState("all");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  // Projection configuration
  const [projectionDays, setProjectionDays] = useState<7 | 15 | 30 | 60 | 90>(30);

  // Treasury Reset State
  const { logAction } = useAudit();
  const [cutoffSettings, setCutoffSettings] = useState<{ cutOffDate: string, balances: Record<string, number> } | undefined>(undefined);
  const [isResetModalOpen, setResetModalOpen] = useState(false);
  const [resetReason, setResetReason] = useState("");

  // Fetch Cutoff Settings
  useEffect(() => {
    if (!currentUser?.companyId) return;
    const docId = `${currentUser.companyId}_main_cutoff`;
    const docRef = doc(db, "treasury_settings", docId);
    
    const unsubscribe = onSnapshot(docRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.cutOffDate && data.balances) {
          setCutoffSettings({
            cutOffDate: data.cutOffDate,
            balances: data.balances
          });
        }
      } else {
        setCutoffSettings(undefined);
      }
    }, (error) => {
      console.warn("Erro ao ler treasury_settings:", error);
    });
    
    return () => unsubscribe();
  }, [currentUser?.companyId]);

  // File Upload State
  const [uploadingAttachment, setUploadingAttachment] = useState(false);

  // Income / Expense Form State
  const [movementForm, setMovementForm] = useState({
    date: new Date().toISOString().split("T")[0],
    amount: "",
    category: "",
    subcategory: "",
    costCenter: "Oficina" as CostCenter,
    description: "",
    paymentMethod: "cash",
    accountId: getAccountIdForPaymentMethod("cash"),
    clientId: "",
    clientName: "",
    supplierName: "",
    serviceOrderId: "",
    reference: "",
    notes: "",
    attachmentUrl: "",
    isTestData: false,
  });

  // State for Account Correction Modal (Admin / Gerente / Financeiro)
  const [correctingTx, setCorrectingTx] = useState<Transaction | null>(null);
  const [newTargetAccountId, setNewTargetAccountId] = useState<string>("conta_empresarial");
  const [correctionReason, setCorrectionReason] = useState<string>("");
  const [isCorrectingLoading, setIsCorrectingLoading] = useState<boolean>(false);

  // Transfer Form State
  const [transferForm, setTransferForm] = useState({
    fromAccountId: "conta_empresarial",
    toAccountId: "conta_gestao_operacional",
    amount: "",
    reason: "",
    observations: "",
    isTestData: false,
  });

  // Reconciliation Form State
  const [reconciliationForm, setReconciliationForm] = useState({
    accountId: "conta_gestao_operacional",
    countedAmount: "",
    notes: "",
    discrepancyReason: "",
  });

  // Corrige seleções antigas quando as contas reais são carregadas ou desativadas.
  useEffect(() => {
    if (activeAccounts.length === 0) return;
    const firstId = activeAccounts[0].id;
    const secondId = activeAccounts.find((account) => account.id !== firstId)?.id || firstId;
    setMovementForm((previous) =>
      activeAccounts.some((account) => account.id === previous.accountId)
        ? previous
        : { ...previous, accountId: firstId },
    );
    setTransferForm((previous) => {
      const sourceAccountId = activeAccounts.some((account) => account.id === previous.fromAccountId)
        ? previous.fromAccountId
        : firstId;
      const destinationAccountId = activeAccounts.some(
        (account) => account.id === previous.toAccountId && account.id !== sourceAccountId,
      )
        ? previous.toAccountId
        : (activeAccounts.find((account) => account.id !== sourceAccountId)?.id || secondId);
      return { ...previous, fromAccountId: sourceAccountId, toAccountId: destinationAccountId };
    });
    setReconciliationForm((previous) =>
      activeAccounts.some((account) => account.id === previous.accountId)
        ? previous
        : { ...previous, accountId: firstId },
    );
    setNewTargetAccountId((previous) =>
      activeAccounts.some((account) => account.id === previous) ? previous : firstId,
    );
  }, [activeAccounts]);

  // RBAC Roles Evaluation
  const userRole = (currentUserRole || currentUser?.role || "").toLowerCase();
  const isMasterAdmin = (currentUser?.email || "").toLowerCase() === "josuefranciscojaime@gmail.com";
  const isSuperAdmin = currentUser?.isSuperAdmin === true || isMasterAdmin || userRole === "super_admin" || userRole === "superadmin";
  const canManageAll = isMasterAdmin || ["admin", "gerente", "financeiro"].includes(userRole);
  const canCashier = canManageAll || ["caixa", "vendedor"].includes(userRole);
  const isReadOnly = !canManageAll && !canCashier;

  // Calculate live dynamic balances across all accounts
  const balances = useMemo(() => {
    return calculateAccountBalances(availableAccounts, transactions, cutoffSettings);
  }, [transactions, cutoffSettings, availableAccounts]);

  const balanceAudit = useMemo(
    () => auditFinancialAccountBalances(availableAccounts, transactions, cutoffSettings),
    [availableAccounts, transactions, cutoffSettings],
  );
  const balanceAuditIssues = balanceAudit.filter((item) => item.status !== "balanced");

  const opBalance = balances["conta_gestao_operacional"]?.balance || 0;
  const busBalance = balances["conta_empresarial"]?.balance || 0;
  const totalBalance = Object.values(balances).reduce(
    (total, accountBalance) => total + Number(accountBalance.balance || 0),
    0,
  );

  // Métricas extraídas da mesma função centralizada, mas filtradas por data!
  const todayBalances = useMemo(() => {
    const todayStr = new Date().toISOString().split("T")[0];
    const todayTxs = transactions.filter(t => t.date === todayStr);
    return calculateAccountBalances(availableAccounts, todayTxs, cutoffSettings);
  }, [transactions, cutoffSettings, availableAccounts]);

  const monthBalances = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];
    const monthTxs = transactions.filter(t => t.date >= startOfMonth && t.date <= todayStr);
    return calculateAccountBalances(availableAccounts, monthTxs, cutoffSettings);
  }, [transactions, cutoffSettings, availableAccounts]);

  // Filtered Transactions
  const filteredTransactions = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split("T")[0];

    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay() || 7;
    startOfWeek.setDate(startOfWeek.getDate() - day + 1);
    const startOfWeekStr = startOfWeek.toISOString().split("T")[0];

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];
    const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split("T")[0];
    const endOfPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split("T")[0];

    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(now.getDate() - 30);
    const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split("T")[0];

    return transactions.filter((t) => {
      // Base Filters
      if (
        t.status === "cancelled" ||
        t.status === "rejected" ||
        t.status === "pending" ||
        (t.status as string) === "estornado" ||
        (t.status as string) === "anulado" ||
        (t as any).isReversal
      ) return false;

      // Cost Center
      if (selectedCostCenterFilter !== "all" && t.costCenter !== selectedCostCenterFilter) {
        return false;
      }

      // Account
      const accId = t.accountId || getAccountIdForPaymentMethod(t.paymentMethod);
      if (selectedAccountFilter !== "all" && accId !== selectedAccountFilter) {
        return false;
      }

      // Category
      if (selectedCategoryFilter !== "all" && t.category !== selectedCategoryFilter) {
        return false;
      }

      // Search term
      if (searchTerm.trim() !== "") {
        const queryLower = searchTerm.toLowerCase();
        const descMatch = (t.description || "").toLowerCase().includes(queryLower);
        const catMatch = (t.category || "").toLowerCase().includes(queryLower);
        const refMatch = (t.reference || t.documentNumber || "").toLowerCase().includes(queryLower);
        const clientMatch = (t.clientName || "").toLowerCase().includes(queryLower);
        const supplierMatch = (t.supplierName || "").toLowerCase().includes(queryLower);
        const osMatch = (t.serviceOrderId || "").toLowerCase().includes(queryLower);
        if (!descMatch && !catMatch && !refMatch && !clientMatch && !supplierMatch && !osMatch) {
          return false;
        }
      }

      const tDate = t.date;
      if (!tDate) return false;

      if (timeFilter === "hoje") return tDate === todayStr;
      if (timeFilter === "ontem") return tDate === yesterdayStr;
      if (timeFilter === "esta_semana") return tDate >= startOfWeekStr && tDate <= todayStr;
      if (timeFilter === "este_mes") return tDate >= startOfMonth && tDate <= todayStr;
      if (timeFilter === "mes_anterior") return tDate >= startOfPrevMonth && tDate <= endOfPrevMonth;
      if (timeFilter === "ultimos_30_dias") return tDate >= thirtyDaysAgoStr && tDate <= todayStr;
      if (timeFilter === "personalizado") {
        if (customStartDate && tDate < customStartDate) return false;
        if (customEndDate && tDate > customEndDate) return false;
        return true;
      }
      return true;
    });
  }, [
    transactions,
    timeFilter,
    customStartDate,
    customEndDate,
    selectedCostCenterFilter,
    selectedAccountFilter,
    selectedCategoryFilter,
    searchTerm,
  ]);

  const filteredBalances = useMemo(() => {
    return calculateAccountBalances(availableAccounts, filteredTransactions, cutoffSettings);
  }, [filteredTransactions, cutoffSettings, availableAccounts]);

  // Fetch Transfer & Reconciliation History from Firestore
  const fetchHistory = async () => {
    setLoading(true);
    try {
      const trfSnap = await getDocs(query(collection(db, "account_transfers"), orderBy("createdAt", "desc"), limit(50)));
      const trfList: AccountTransfer[] = trfSnap.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      })) as AccountTransfer[];
      setTransfers(trfList);

      const recSnap = await getDocs(query(collection(db, "cash_reconciliations"), orderBy("createdAt", "desc"), limit(50)));
      const recList: CashReconciliationSession[] = recSnap.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      })) as CashReconciliationSession[];
      setReconciliations(recList);
    } catch (err) {
      console.warn("Erro ao buscar histórico de tesouraria:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  // Mapa de Retrocompatibilidade para os Cartões UI do Ecrã
  const metrics = useMemo(() => {
    const todayIncome = (todayBalances["conta_gestao_operacional"]?.totalIncome || 0) + (todayBalances["conta_empresarial"]?.totalIncome || 0);
    const todayExpense = (todayBalances["conta_gestao_operacional"]?.totalExpense || 0) + (todayBalances["conta_empresarial"]?.totalExpense || 0);
    
    const monthIncome = (monthBalances["conta_gestao_operacional"]?.totalIncome || 0) + (monthBalances["conta_empresarial"]?.totalIncome || 0);
    const monthExpense = (monthBalances["conta_gestao_operacional"]?.totalExpense || 0) + (monthBalances["conta_empresarial"]?.totalExpense || 0);

    const filteredIncome = (filteredBalances["conta_gestao_operacional"]?.totalIncome || 0) + (filteredBalances["conta_empresarial"]?.totalIncome || 0);
    const filteredExpense = (filteredBalances["conta_gestao_operacional"]?.totalExpense || 0) + (filteredBalances["conta_empresarial"]?.totalExpense || 0);
    const filteredTransfers = (filteredBalances["conta_gestao_operacional"]?.totalTransfersIn || 0) + (filteredBalances["conta_empresarial"]?.totalTransfersIn || 0);

    // 4. Receivables (Faturas emitidas não pagas)
    const pendingReceivables = (invoices || [])
      .filter((inv) => (inv.status as string) === "emitido" || (inv.status as string) === "pendente")
      .reduce((sum, inv) => sum + (Number(inv.netTotal ?? inv.totalAmount) || 0), 0);

    // 5. Payables (Folhas salariais abertas)
    const pendingPayables = (payrolls || [])
      .filter((p) => p.status === "rascunho" || p.status === "aprovado")
      .reduce((sum, p) => sum + (Number(p.totalNetSalary ?? p.total) || 0), 0);

    // 6. Projected Balance (Simplified: Current Balance + Receivables - Payables)
    const projectedBalance = totalBalance + pendingReceivables - pendingPayables;

    return {
      todayIncome,
      todayExpense,
      todayNet: todayIncome - todayExpense,
      monthIncome,
      monthExpense,
      monthNet: monthIncome - monthExpense,
      filteredIncome,
      filteredExpense,
      filteredNet: filteredIncome - filteredExpense,
      filteredTransfers,
      pendingReceivables,
      pendingPayables,
      projectedBalance,
    };
  }, [todayBalances, monthBalances, filteredBalances, invoices, payrolls, projectionDays, totalBalance]);

  // Breakdown by Cost Center
  const costCenterBreakdown = useMemo(() => {
    const map: Record<string, { income: number; expense: number; net: number; count: number }> = {};
    COST_CENTERS.forEach((cc) => {
      map[cc] = { income: 0, expense: 0, net: 0, count: 0 };
    });

    filteredTransactions.forEach((t) => {
      if (t.isInternalTransfer) return;
      const cc = (t.costCenter as string) || "Oficina";
      if (!map[cc]) {
        map[cc] = { income: 0, expense: 0, net: 0, count: 0 };
      }
      const amt = Math.abs(Number(t.amount) || 0);
      if (t.type === "income" || t.type === "receita") {
        map[cc].income += amt;
        map[cc].net += amt;
      } else if (t.type === "expense" || t.type === "despesa") {
        map[cc].expense += amt;
        map[cc].net -= amt;
      }
      map[cc].count += 1;
    });

    return Object.entries(map).map(([name, data]) => ({
      name,
      ...data,
    }));
  }, [filteredTransactions]);

  // Handle Save Movement (Income or Expense)
  const handleSaveMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(movementForm.amount);
    if (isNaN(amt) || amt <= 0) {
      showToast("Introduza um valor válido maior que zero.", "error");
      return;
    }
    if (!movementForm.category) {
      showToast("Selecione uma categoria financeira.", "error");
      return;
    }

    const isIncome = activeModal === "income";
    const now = new Date();
    const dateStr = movementForm.date || now.toISOString().split("T")[0];
    const timeStr = now.toTimeString().split(" ")[0];

    try {
      setLoading(true);

      const targetAccount = movementForm.accountId;

      const newTx: Partial<Transaction> = {
        type: isIncome ? "income" : "expense",
        amount: isIncome ? amt : -amt,
        date: dateStr,
        time: timeStr,
        category: movementForm.category,
        subcategory: movementForm.subcategory || undefined,
        costCenter: movementForm.costCenter,
        description: movementForm.description || `${isIncome ? "Entrada" : "Saída"} - ${movementForm.category}`,
        paymentMethod: movementForm.paymentMethod,
        accountId: targetAccount,
        clientId: movementForm.clientId || undefined,
        clientName: movementForm.clientName || undefined,
        supplierName: movementForm.supplierName || undefined,
        serviceOrderId: movementForm.serviceOrderId || undefined,
        reference: movementForm.reference || undefined,
        notes: movementForm.notes || undefined,
        attachmentUrl: movementForm.attachmentUrl || undefined,
        responsibleUserId: currentUser?.uid || undefined,
        responsibleUserName: currentUser?.displayName || currentUser?.email || "Operador",
        sourceType: "manual",
        status: "completed",
        isInternalTransfer: false,
        branchId: branchId || undefined,
        isTestData: isSuperAdmin && movementForm.isTestData ? true : false,
      };

      const result = await createIdempotentTransaction(db, newTx);

      if (result.created) {
        // Atualiza o saldo atómico da conta financeira correspondente
        const delta = isIncome ? amt : -amt;
        await updateFinancialAccountBalance(db, targetAccount, delta);

        showToast(`${isIncome ? "Entrada" : "Saída"} registada com sucesso na Tesouraria!`, "success");
        setActiveModal(null);
        setMovementForm({
          date: new Date().toISOString().split("T")[0],
          amount: "",
          category: "",
          subcategory: "",
          costCenter: "Oficina",
          description: "",
          paymentMethod: "cash",
          accountId: getAccountIdForPaymentMethod("cash"),
          clientId: "",
          clientName: "",
          supplierName: "",
          serviceOrderId: "",
          reference: "",
          notes: "",
          attachmentUrl: "",
          isTestData: false,
        });
      } else {
        showToast("Movimento já existente ou duplicado.", "info");
      }
    } catch (err: any) {
      console.error("Erro ao registrar movimento:", err);
      showToast(`Erro ao gravar: ${err.message || err}`, "error");
    } finally {
      setLoading(false);
    }
  };

  // Handle Internal Transfer
  const handleExecuteTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(transferForm.amount);
    if (isNaN(amt) || amt <= 0) {
      showToast("Introduza um valor válido maior que zero.", "error");
      return;
    }
    if (transferForm.fromAccountId === transferForm.toAccountId) {
      showToast("A conta de origem e de destino devem ser diferentes.", "error");
      return;
    }
    if (!transferForm.reason.trim()) {
      showToast("Indique o motivo da transferência interna.", "error");
      return;
    }

    const sourceAccountName = availableAccounts.find((account) => account.id === transferForm.fromAccountId)?.name || transferForm.fromAccountId;
    const destAccountName = availableAccounts.find((account) => account.id === transferForm.toAccountId)?.name || transferForm.toAccountId;

    try {
      setLoading(true);
      const idempotencyKey = getInternalTransferRequestId(currentUser?.uid, {
        sourceAccountId: transferForm.fromAccountId,
        destinationAccountId: transferForm.toAccountId,
        amount: amt,
        reason: transferForm.reason.trim(),
        observations: transferForm.observations || "",
        branchId,
        isTestData: isSuperAdmin && transferForm.isTestData ? true : false,
      });
      await executeInternalAccountTransfer(db, {
        idempotencyKey,
        sourceAccountId: transferForm.fromAccountId,
        sourceAccountName,
        destinationAccountId: transferForm.toAccountId,
        destinationAccountName: destAccountName,
        amount: amt,
        reason: transferForm.reason,
        observations: transferForm.observations,
        userId: currentUser?.uid || "admin",
        userName: currentUser?.displayName || currentUser?.email || "Administrador",
        branchId,
        isTestData: isSuperAdmin && transferForm.isTestData ? true : false,
      });

      clearInternalTransferRequestId(currentUser?.uid);
      showToast(`Transferência interna de ${formatCurrency(amt)} concluída sem impacto em impostos/DRE.`, "success");
      setActiveModal(null);
      setTransferForm({
        fromAccountId: "conta_empresarial",
        toAccountId: "conta_gestao_operacional",
        amount: "",
        reason: "",
        observations: "",
        isTestData: false,
      });
      fetchHistory();
    } catch (err: any) {
      console.error("Erro ao transferir fundos:", err);
      showToast(`Erro ao processar transferência: ${err.message || err}`, "error");
    } finally {
      setLoading(false);
    }
  };

  // Handle Daily Cash Close / Reconciliation
  const handleExecuteReconciliation = async (e: React.FormEvent) => {
    e.preventDefault();
    const counted = parseFloat(reconciliationForm.countedAmount);
    if (isNaN(counted) || counted < 0) {
      showToast("Introduza um valor contado válido.", "error");
      return;
    }

    const targetAccount = reconciliationForm.accountId;
    const expected = balances[targetAccount]?.balance || 0;
    const difference = counted - expected;

    if (Math.abs(difference) > 0 && !reconciliationForm.discrepancyReason.trim()) {
      showToast("É obrigatório justificar o motivo da diferença de caixa.", "error");
      return;
    }

    try {
      setLoading(true);
      const now = new Date();
      const dateStr = getLuandaDateString(now);
      const sessionCode = `REC-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

      const sessionPayload: Omit<CashReconciliationSession, "id"> = {
        companyId: currentUser?.companyId || undefined,
        accountId: targetAccount,
        accountName: targetAccount === "conta_gestao_operacional" ? "Conta de Gestão Operacional (Caixa)" : "Conta Empresarial (BAI)",
        sessionCode,
        openingDate: dateStr,
        closingDate: dateStr,
        openedBy: currentUser?.uid || "system",
        openedByName: currentUser?.displayName || currentUser?.email || "Caixa",
        closedBy: currentUser?.uid || "system",
        closedByName: currentUser?.displayName || currentUser?.email || "Caixa",
        openingBalance: balances[targetAccount]?.balance || 0,
        totalCashIncome: balances[targetAccount]?.totalIncome || 0,
        totalCashExpenses: balances[targetAccount]?.totalExpense || 0,
        totalTransfersIn: balances[targetAccount]?.totalTransfersIn || 0,
        totalTransfersOut: balances[targetAccount]?.totalTransfersOut || 0,
        expectedCashBalance: expected,
        countedCashBalance: counted,
        difference,
        differenceReason: reconciliationForm.discrepancyReason || "",
        notes: reconciliationForm.notes || "",
        status: difference === 0 ? "closed" : "adjusted",
        branchId: branchId || null,
        createdAt: new Date().toISOString(),
      };

      await createCashReconciliationSession(db, sessionPayload);

      showToast(
        difference === 0
          ? "Fecho diário concluído com sucesso! Saldo 100% conciliado e movimentos trancados para auditoria."
          : `Fecho de caixa registado com divergência de ${formatCurrency(difference)}. Registado na auditoria.`,
        difference === 0 ? "success" : "warning"
      );

      setActiveModal(null);
      setReconciliationForm({
        accountId: "conta_gestao_operacional",
        countedAmount: "",
        notes: "",
        discrepancyReason: "",
      });
      fetchHistory();
    } catch (err: any) {
      console.error("Erro ao fechar caixa:", err);
      showToast(`Erro ao gravar fecho de caixa: ${err.message || err}`, "error");
    } finally {
      setLoading(false);
    }
  };

  // Handle Attachment Upload to Storage
  const handleFileUpload = async (file: File) => {
    try {
      setUploadingAttachment(true);
      const url = await uploadFile(`receipts/operational_${Date.now()}_${file.name}`, file);
      setMovementForm((prev) => ({ ...prev, attachmentUrl: url }));
      showToast("Comprovativo carregado com sucesso!", "success");
    } catch (err: any) {
      console.error("Erro no upload do comprovativo:", err);
      showToast("Falha ao carregar ficheiro", "error");
    } finally {
      setUploadingAttachment(false);
    }
  };

  // Handle Export CSV
  const handleExportCSV = () => {
    if (filteredTransactions.length === 0) {
      showToast("Nenhum movimento para exportar.", "info");
      return;
    }

    const headers = ["Data", "Hora", "Tipo", "Descricao", "Categoria", "Subcategoria", "Centro de Custo", "Metodo", "Conta", "Valor (Kz)", "Responsavel", "Referencia", "OS"];
    const rows = filteredTransactions.map((t) => [
      t.date || "",
      t.time || "",
      t.isInternalTransfer ? "Transferencia Interna" : t.type === "income" || t.type === "receita" ? "Entrada" : "Saida",
      `"${(t.description || "").replace(/"/g, '""')}"`,
      `"${(t.category || "").replace(/"/g, '""')}"`,
      `"${(t.subcategory || "").replace(/"/g, '""')}"`,
      `"${(t.costCenter || "").replace(/"/g, '""')}"`,
      t.paymentMethod || "",
      t.accountId || "",
      t.amount || 0,
      `"${(t.responsibleUserName || "").replace(/"/g, '""')}"`,
      `"${(t.reference || t.documentNumber || "").replace(/"/g, '""')}"`,
      t.serviceOrderId || "",
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `tesouraria_amatec_${timeFilter}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Relatório CSV descarregado com sucesso!", "success");
  };

  // Reset Treasury Function
  const handleResetTreasury = async (reason: string) => {
    if (!currentUser || !currentUser.companyId) return;

    try {
      // 1. Calcula saldo ANTES do cutoff
      const oldBalances = calculateAccountBalances(availableAccounts, transactions); // Sem passar cutoffSettings
      const auditOldBalanceOp = oldBalances["conta_gestao_operacional"]?.balance || 0;
      const auditOldBalanceBai = oldBalances["conta_empresarial"]?.balance || 0;

      const docId = `${currentUser.companyId}_main_cutoff`;
      const docRef = doc(db, "treasury_settings", docId);

      const cutoffPayload = {
        cutOffDate: new Date().toISOString(),
        balances: {
          conta_gestao_operacional: 0,
          conta_empresarial: 0
        },
        companyId: currentUser.companyId,
        branchId: branchId || "main",
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser.uid,
        reason: reason
      };

      await setDoc(docRef, cutoffPayload);

      // O logAction devidamente corrigido
      if (typeof logAction === "function") {
        await logAction(
          "RESET_TREASURY_BALANCE",
          "finance", // module correto
          `Reset de saldos da tesouraria. Motivo: ${reason}. Saldo anterior — Operacional: ${formatCurrency(auditOldBalanceOp)}, Empresarial: ${formatCurrency(auditOldBalanceBai)}`,
          { balanceOperacional: auditOldBalanceOp, balanceEmpresarial: auditOldBalanceBai }, // oldValue real
          cutoffPayload, // newValue real
          currentUser?.name || currentUser?.displayName || currentUser?.email // nome do user
        );
      }

      if (showToast) showToast("Conta zerada com sucesso. O histórico foi preservado.", "success");
      setResetModalOpen(false);
      setResetReason("");
    } catch (error) {
      console.error("Erro ao zerar contas:", error);
      if (showToast) showToast("Erro ao tentar zerar a tesouraria.", "error");
    }
  };

  return (
    <div className="space-y-6">
      {balanceAuditIssues.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex items-center gap-2 font-bold text-sm">
            <AlertTriangle className="w-4 h-4" />
            Auditoria de saldos — requer verificação
          </div>
          <p className="mt-1 text-xs">
            O saldo materializado de algumas contas não coincide com o livro de movimentos. Nenhum saldo foi corrigido automaticamente.
          </p>
          <div className="mt-2 space-y-1">
            {balanceAuditIssues.map((item) => (
              <div key={item.accountId} className="flex flex-wrap justify-between gap-2 text-xs">
                <span>{item.accountName} — {item.status === "missing_cache" ? "saldo materializado em falta" : "diferença " + formatCurrency(item.difference || 0)}</span>
                <span className="font-mono">Livro: {formatCurrency(item.ledgerBalance)} · Cache: {item.storedBalance === null ? "—" : formatCurrency(item.storedBalance)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* 1. Header do Módulo & Enquadramento Fiscal */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-cyan-50 dark:bg-cyan-950/50 rounded-xl text-cyan-600 dark:text-cyan-400">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                Tesouraria & Conta Operacional
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Gestão de Caixa, Fluxo de Tesouraria e Centros de Custo •{" "}
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  Regime Isenção IVA (0%)
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* 2. Barra de Ações Rápidas */}
        <div className="flex items-center gap-2 flex-wrap">
          {(isMasterAdmin || userRole === "admin") && (
            <button
              onClick={() => setResetModalOpen(true)}
              className="flex items-center gap-2 px-3 py-2 bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900 rounded-xl text-xs font-bold transition-all shadow-sm"
              title="Zerar Saldos (Ponto de Corte)"
            >
              <RefreshCw size={14} />
              <span className="hidden sm:inline">Zerar Contas</span>
            </button>
          )}
          <button
            onClick={() => {
              setMovementForm((prev) => ({
                ...prev,
                date: prev.date || new Date().toISOString().split("T")[0],
                category: INCOME_CATEGORIES[0].name,
              }));
              setActiveModal("income");
            }}
            disabled={isReadOnly}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>+ Entrada</span>
          </button>
          <button
            onClick={() => {
              setMovementForm((prev) => ({
                ...prev,
                date: prev.date || new Date().toISOString().split("T")[0],
                category: EXPENSE_CATEGORIES[0].name,
              }));
              setActiveModal("expense");
            }}
            disabled={isReadOnly}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Minus className="w-4 h-4" />
            <span>− Saída</span>
          </button>
          <button
            onClick={() => setActiveModal("transfer")}
            disabled={!canManageAll}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-bold transition border border-indigo-200 dark:border-indigo-800/50"
            title="Transferência interna entre contas (não gera receita/despesa)"
          >
            <ArrowRightLeft className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>⇄ Transferência</span>
          </button>
          <button
            onClick={() => setActiveModal("reconcile")}
            disabled={!canCashier}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 rounded-xl text-xs font-bold transition shadow-sm"
            title="Fecho Diário e Contagem Física de Caixa"
          >
            <Lock className="w-4 h-4" />
            <span>🔒 Fecho Diário</span>
          </button>
          <button
            onClick={fetchHistory}
            className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-xl transition"
            title="Atualizar dados"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 3. Indicadores de Tesouraria & Saldos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Conta Operacional (Caixa) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
          <div className="flex justify-between items-start mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Conta Operacional (Caixa)
            </span>
            <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
              Disponível
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {formatCurrency(opBalance)}
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span>Hoje:</span>
            <span className="font-semibold text-emerald-600">+{formatCurrency(metrics.todayIncome)}</span>
            <span className="font-semibold text-rose-600">-{formatCurrency(metrics.todayExpense)}</span>
          </div>
        </div>

        {/* Conta Empresarial (Banco BAI) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex justify-between items-start mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Conta Bancária (BAI)
            </span>
            <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-cyan-100 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300">
              Bancário
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {formatCurrency(busBalance)}
          </div>
          <div className="text-xs text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between">
            <span>Total Tesouraria:</span>
            <span className="font-bold text-slate-900 dark:text-white">{formatCurrency(totalBalance)}</span>
          </div>
        </div>

        {/* Contas a Receber vs Pagar */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Compromissos a Curto Prazo
          </span>
          <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold">
              <ArrowDownRight className="w-3.5 h-3.5" /> A Receber:
            </span>
            <span className="text-xs font-bold text-slate-900 dark:text-white font-mono">
              {formatCurrency(metrics.pendingReceivables)}
            </span>
          </div>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1 font-semibold">
              <ArrowUpRight className="w-3.5 h-3.5" /> A Pagar:
            </span>
            <span className="text-xs font-bold text-slate-900 dark:text-white font-mono">
              {formatCurrency(metrics.pendingPayables)}
            </span>
          </div>
        </div>

        {/* Saldo Projetado */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white p-5 rounded-2xl border border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Saldo Projetado
            </span>
          </div>
          <div className={`text-2xl font-black font-mono ${metrics.projectedBalance >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
            {formatCurrency(metrics.projectedBalance)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Saldo Atual + Faturas a Receber − Salários a Pagar
          </p>
        </div>
      </div>

      {/* 4. Navegação por Abas Internas */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab("movimentos")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeTab === "movimentos"
              ? "bg-cyan-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Extrato de Movimentos ({filteredTransactions.length})</span>
        </button>
        <button
          onClick={() => setActiveTab("transferencias")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeTab === "transferencias"
              ? "bg-cyan-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <ArrowRightLeft className="w-4 h-4" />
          <span>Transferências Internas ({transfers.length})</span>
        </button>
        <button
          onClick={() => setActiveTab("fechos")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeTab === "fechos"
              ? "bg-cyan-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <Lock className="w-4 h-4" />
          <span>Fechos de Caixa ({reconciliations.length})</span>
        </button>
        <button
          onClick={() => setActiveTab("centros_custo")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeTab === "centros_custo"
              ? "bg-cyan-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Centros de Custo</span>
        </button>
        <button
          onClick={() => setActiveTab("projecao")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeTab === "projecao"
              ? "bg-cyan-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Projeção de Fluxo</span>
        </button>
      </div>

      {/* 5. Conteúdo da Aba Selecionada */}

      {/* ABA 1: EXTRATO DE MOVIMENTOS COM FILTROS */}
      {activeTab === "movimentos" && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          {/* Barra de Filtros */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            {/* Período */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Período</label>
              <select
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value as TimeFilter)}
                className="w-full text-xs font-semibold p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none"
              >
                <option value="hoje">Hoje</option>
                <option value="ontem">Ontem</option>
                <option value="esta_semana">Esta Semana</option>
                <option value="este_mes">Este Mês</option>
                <option value="mes_anterior">Mês Anterior</option>
                <option value="ultimos_30_dias">Últimos 30 Dias</option>
                <option value="personalizado">Personalizado</option>
              </select>
            </div>

            {/* Centro de Custo */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Centro de Custo</label>
              <select
                value={selectedCostCenterFilter}
                onChange={(e) => setSelectedCostCenterFilter(e.target.value)}
                className="w-full text-xs font-semibold p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none"
              >
                <option value="all">Todos os Centros</option>
                {COST_CENTERS.map((cc) => (
                  <option key={cc} value={cc}>{cc}</option>
                ))}
              </select>
            </div>

            {/* Conta */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Conta</label>
              <select
                value={selectedAccountFilter}
                onChange={(e) => setSelectedAccountFilter(e.target.value)}
                className="w-full text-xs font-semibold p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none"
              >
                <option value="all">Todas as Contas</option>
                {availableAccounts.map((account) => (
                  <option key={account.id} value={account.id}>{account.name}</option>
                ))}
              </select>
            </div>

            {/* Pesquisa */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Pesquisar</label>
              <input
                type="text"
                placeholder="Descrição, cliente, OS..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none"
              />
            </div>

            {/* Botão Exportar CSV */}
            <div className="flex items-end">
              <button
                onClick={handleExportCSV}
                className="w-full flex items-center justify-center gap-1.5 p-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl text-xs transition"
              >
                <Download className="w-4 h-4" />
                <span>Exportar CSV</span>
              </button>
            </div>
          </div>

          {/* Datas personalizadas se ativado */}
          {timeFilter === "personalizado" && (
            <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-slate-500">De:</span>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="p-1.5 border rounded-lg bg-white dark:bg-slate-900 dark:border-slate-700 text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-500">Até:</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="p-1.5 border rounded-lg bg-white dark:bg-slate-900 dark:border-slate-700 text-xs"
                />
              </div>
            </div>
          )}

          {/* Resumo Financeiro do Filtro Atual */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-slate-50 dark:bg-slate-950 rounded-xl text-xs">
            <div>
              <span className="text-slate-400 block">Total Entradas:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono text-sm">
                +{formatCurrency(metrics.filteredIncome)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Total Saídas:</span>
              <span className="font-bold text-rose-600 dark:text-rose-400 font-mono text-sm">
                -{formatCurrency(metrics.filteredExpense)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Resultado do Período:</span>
              <span className={`font-bold font-mono text-sm ${metrics.filteredNet >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                {formatCurrency(metrics.filteredNet)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Transferências Neutras:</span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400 font-mono text-sm">
                ⇄ {formatCurrency(metrics.filteredTransfers)}
              </span>
            </div>
          </div>

          {/* Tabela de Movimentos */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                  <th className="py-2.5 px-3">Data / Hora</th>
                  <th className="py-2.5 px-3">Descrição / Origem</th>
                  <th className="py-2.5 px-3">Categoria</th>
                  <th className="py-2.5 px-3">Centro de Custo</th>
                  <th className="py-2.5 px-3">Conta</th>
                  <th className="py-2.5 px-3">Responsável</th>
                  <th className="py-2.5 px-3 text-right">Valor</th>
                  {canManageAll && <th className="py-2.5 px-3 text-center">Ações</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={canManageAll ? 8 : 7} className="text-center py-8 text-slate-400">
                      Nenhum movimento financeiro registado para os filtros selecionados.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => {
                    const isIncome = tx.type === "income" || tx.type === "receita";
                    const isTransfer = tx.isInternalTransfer || tx.type === "transfer_in" || tx.type === "transfer_out";
                    const currentAcc = tx.accountId || getAccountIdForPaymentMethod(tx.paymentMethod);
                    const accName = currentAcc === "conta_empresarial" ? "Banco BAI" : "Caixa Operacional";

                    return (
                      <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                        <td className="py-3 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          <div className="font-semibold text-slate-700 dark:text-slate-200">{tx.date}</div>
                          <div className="text-[10px] text-slate-400">{tx.time || "—"}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                            {tx.description?.replace(/^(?:\[ESTORNO\]\s*)+/gi, '[ESTORNO] ')}
                            {tx.isLockedForAudit && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300" title="Movimento trancado após fecho diário de caixa. Alterações retroativas bloqueadas por regras de auditoria.">
                                <Lock className="w-2.5 h-2.5" /> Trancado
                              </span>
                            )}
                            {tx.attachmentUrl && (
                              <PrivateFileLink
                                href={tx.attachmentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-cyan-600 hover:text-cyan-500"
                                title="Ver Comprovativo"
                              >
                                <Paperclip className="w-3.5 h-3.5" />
                              </PrivateFileLink>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {tx.clientName && `Cliente: ${tx.clientName}`}
                            {tx.supplierName && `Fornecedor: ${tx.supplierName}`}
                            {tx.serviceOrderId && ` • OS: ${tx.serviceOrderId}`}
                            {tx.reference && ` • Ref: ${tx.reference}`}
                            {tx.accountPreviousValue && (
                              <span className="ml-1.5 inline-flex items-center px-1.5 py-0.2 text-[10px] font-medium rounded bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800" title={`Reatribuído de ${tx.accountPreviousValue === "conta_empresarial" ? "Banco BAI" : "Caixa"} por ${tx.accountCorrectedBy || "Gestor"}${tx.accountCorrectionReason ? ` - Motivo: ${tx.accountCorrectionReason}` : ""}`}>
                                ✎ Conta Corrigida
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-medium text-slate-700 dark:text-slate-300">
                            {tx.category || "Geral"}
                          </span>
                          {tx.subcategory && (
                            <div className="text-[10px] text-slate-400 mt-0.5">{tx.subcategory}</div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span className="text-slate-600 dark:text-slate-300 font-medium">
                            {tx.costCenter || "Oficina"}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                            currentAcc === "conta_empresarial"
                              ? "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/40"
                              : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40"
                          }`}>
                            {accName}
                          </span>
                          <div className="text-[10px] text-slate-400 mt-0.5 capitalize">
                            {tx.paymentMethod || "Dinheiro"}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {tx.responsibleUserName || "Sistema"}
                        </td>
                        <td className={`py-3 px-3 text-right font-mono font-bold whitespace-nowrap ${
                          isTransfer
                            ? "text-indigo-600 dark:text-indigo-400"
                            : isIncome
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}>
                          {isTransfer ? "⇄ " : isIncome ? "+ " : "− "}
                          {formatCurrency(Math.abs(tx.amount))}
                        </td>
                        {canManageAll && (
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <button
                              onClick={() => {
                                const initialCurrentAcc = tx.accountId || getAccountIdForPaymentMethod(tx.paymentMethod);
                                const suggested = initialCurrentAcc === "conta_gestao_operacional" ? "conta_empresarial" : "conta_gestao_operacional";
                                setCorrectingTx(tx);
                                setNewTargetAccountId(suggested);
                                setCorrectionReason("");
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-cyan-700 hover:bg-cyan-50 dark:hover:bg-cyan-950/60 dark:hover:text-cyan-300 rounded-lg border border-slate-200 dark:border-slate-700 transition shadow-xs"
                              title="Corrigir / Reatribuir Conta (Caixa Operacional ↔ Banco BAI)"
                            >
                              <ArrowRightLeft className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                              <span>Corrigir Conta</span>
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ABA 2: TRANSFERÊNCIAS INTERNAS */}
      {activeTab === "transferencias" && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Histórico de Transferências Internas
              </h2>
              <p className="text-xs text-slate-400">
                Movimentos de neutralidade fiscal entre contas da empresa (excluídas de receitas e despesas).
              </p>
            </div>
            <button
              onClick={() => setActiveModal("transfer")}
              disabled={!canManageAll}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Transferência</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                  <th className="py-2.5 px-3">Data</th>
                  <th className="py-2.5 px-3">Origem</th>
                  <th className="py-2.5 px-3">Destino</th>
                  <th className="py-2.5 px-3">Motivo / Justificação</th>
                  <th className="py-2.5 px-3">Autorizado Por</th>
                  <th className="py-2.5 px-3 text-right">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {transfers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      Nenhuma transferência interna registada até ao momento.
                    </td>
                  </tr>
                ) : (
                  transfers.map((trf) => (
                    <tr key={trf.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="py-3 px-3 text-slate-500 font-semibold">{trf.date}</td>
                      <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-300">{trf.sourceAccountName}</td>
                      <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-300">{trf.destinationAccountName}</td>
                      <td className="py-3 px-3 text-slate-900 dark:text-white font-medium">{trf.reason}</td>
                      <td className="py-3 px-3 text-slate-500">{trf.createdByName || trf.createdBy || "Sistema"}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                        {formatCurrency(trf.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ABA 3: FECHOS DE CAIXA E AUDITORIA */}
      {activeTab === "fechos" && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Sessões de Fecho Diário & Reconciliação
              </h2>
              <p className="text-xs text-slate-400">
                Histórico imutável de contagens físicas de caixa e apuramento de divergências.
              </p>
            </div>
            <button
              onClick={() => setActiveModal("reconcile")}
              disabled={!canCashier}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 rounded-xl text-xs font-bold"
            >
              <Lock className="w-4 h-4" />
              <span>Realizar Fecho</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                  <th className="py-2.5 px-3">Código</th>
                  <th className="py-2.5 px-3">Data</th>
                  <th className="py-2.5 px-3">Responsável</th>
                  <th className="py-2.5 px-3 text-right">Saldo Esperado</th>
                  <th className="py-2.5 px-3 text-right">Saldo Contado</th>
                  <th className="py-2.5 px-3 text-right">Diferença</th>
                  <th className="py-2.5 px-3">Justificação</th>
                  <th className="py-2.5 px-3 text-right">Acção</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {reconciliations.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-8 text-slate-400">
                      Nenhum fecho diário registado até ao momento.
                    </td>
                  </tr>
                ) : (
                  reconciliations.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">{rec.sessionCode}</td>
                      <td className="py-3 px-3 text-slate-500">{rec.closingDate}</td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 font-medium">{rec.closedByName || rec.closedBy || "Caixa"}</td>
                      <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-300 font-semibold">
                        {formatCurrency(rec.expectedCashBalance)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-900 dark:text-white font-bold">
                        {formatCurrency(rec.countedCashBalance)}
                      </td>
                      <td className={`py-3 px-3 text-right font-mono font-bold ${
                        rec.difference === 0 ? "text-emerald-600" : "text-rose-600"
                      }`}>
                        {rec.difference === 0 ? "0 Kz (Exato)" : formatCurrency(rec.difference)}
                      </td>
                      <td className="py-3 px-3 text-slate-500 italic max-w-xs truncate">
                        {rec.differenceReason || "Sem divergências"}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {rec.status === "open" && ["admin", "gerente", "financeiro", "caixa"].includes(String(currentUserRole || "").toLowerCase()) ? (
                          <button
                            type="button"
                            disabled={recoveringSessionId === rec.id}
                            onClick={async () => {
                              const confirmed = window.confirm("Recuperar este fecho interrompido? Os movimentos já bloqueados serão preservados e os restantes serão verificados antes de concluir.");
                              if (!confirmed) return;
                              setRecoveringSessionId(rec.id);
                              try {
                                const result = await recoverCashReconciliationSession(db, rec.id, currentUser || {});
                                showToast(`Fecho recuperado. ${result.recoveredTransactions} movimento(s) foram bloqueados.`, "success");
                                await fetchHistory();
                              } catch (error: any) {
                                showToast(error?.message || "Não foi possível recuperar o fecho.", "error");
                              } finally {
                                setRecoveringSessionId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-50"
                          >
                            <RefreshCw size={13} className={recoveringSessionId === rec.id ? "animate-spin" : ""} />
                            {recoveringSessionId === rec.id ? "A recuperar..." : "Recuperar fecho"}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">{rec.status === "open" ? "Pendente de recuperação" : "Concluído"}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ABA 4: DISTRIBUIÇÃO POR CENTROS DE CUSTO */}
      {activeTab === "centros_custo" && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Demonstrativo por Centro de Custo
            </h2>
            <p className="text-xs text-slate-400">
              Alocação operacional de receitas, custos e margem por departamento.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {costCenterBreakdown.map((cc) => (
              <div key={cc.name} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white text-xs">{cc.name}</span>
                  <span className="text-[10px] text-slate-400">{cc.count} lançamentos</span>
                </div>
                <div className="space-y-1 text-xs pt-1 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Entradas:</span>
                    <span className="font-mono text-emerald-600 font-semibold">+{formatCurrency(cc.income)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Saídas:</span>
                    <span className="font-mono text-rose-600 font-semibold">-{formatCurrency(cc.expense)}</span>
                  </div>
                  <div className="flex justify-between font-bold pt-1 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-slate-700 dark:text-slate-300">Resultado:</span>
                    <span className={`font-mono ${cc.net >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                      {formatCurrency(cc.net)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ABA 5: PROJEÇÃO DETALHADA DE FLUXO */}
      {activeTab === "projecao" && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Cálculo de Projeção de Fluxo de Caixa
            </h2>
            <p className="text-xs text-slate-400">
              Projeção preditiva baseada nas médias diárias dos últimos 30 dias combinadas com os recebíveis e passivos já conhecidos.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-400 text-xs block">Saldo Atual em Caixa + Bancos:</span>
              <span className="text-lg font-bold font-mono text-slate-900 dark:text-white">{formatCurrency(totalBalance)}</span>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-400 text-xs block">Recebimentos Pendentes:</span>
              <span className="text-lg font-bold font-mono text-emerald-600">{formatCurrency(metrics.pendingReceivables)}</span>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-400 text-xs block">Salários a Pagar:</span>
              <span className="text-lg font-bold font-mono text-rose-600">{formatCurrency(metrics.pendingPayables)}</span>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 text-white border border-slate-800">
              <span className="text-slate-400 text-xs block">Saldo Estimado (Projetado):</span>
              <span className={`text-lg font-bold font-mono ${metrics.projectedBalance >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {formatCurrency(metrics.projectedBalance)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 6. MODAIS DE OPERAÇÃO */}

      {/* MODAL: ENTRADA / SAÍDA */}
      {(activeModal === "income" || activeModal === "expense") && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {activeModal === "income" ? (
                  <>
                    <Plus className="w-5 h-5 text-emerald-600" />
                    <span>Nova Entrada de Tesouraria</span>
                  </>
                ) : (
                  <>
                    <Minus className="w-5 h-5 text-rose-600" />
                    <span>Nova Saída de Caixa</span>
                  </>
                )}
              </h3>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMovement} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Data do Movimento *
                  </label>
                  <input
                    type="date"
                    required
                    value={movementForm.date || new Date().toISOString().split("T")[0]}
                    onChange={(e) => setMovementForm({ ...movementForm, date: e.target.value })}
                    className="w-full p-2.5 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800 font-medium text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Valor (Kz) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={movementForm.amount}
                    onChange={(e) => setMovementForm({ ...movementForm, amount: e.target.value })}
                    placeholder="0.00"
                    className="w-full p-2.5 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800 font-mono font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Método de Pagamento *
                  </label>
                  <select
                    value={movementForm.paymentMethod}
                    onChange={(e) => {
                      const newPm = e.target.value;
                      setMovementForm((prev) => ({
                        ...prev,
                        paymentMethod: newPm,
                      }));
                    }}
                    className="w-full p-2.5 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800 font-medium"
                  >
                    <option value="cash">Numerário (Dinheiro Vivo)</option>
                    <option value="tpa">TPA / Cartão Multicaixa</option>
                    <option value="transfer">Transferência Bancária</option>
                    <option value="express">Multicaixa Express</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Centro de Custo *
                  </label>
                  <select
                    value={movementForm.costCenter}
                    onChange={(e) => setMovementForm({ ...movementForm, costCenter: e.target.value as CostCenter })}
                    className="w-full p-2.5 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800 font-semibold"
                  >
                    {COST_CENTERS.map((cc) => (
                      <option key={cc} value={cc}>{cc}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-slate-700 dark:text-slate-300 font-semibold">
                      Conta de Movimentação *
                    </label>
                  </div>
                  <select
                    value={movementForm.accountId}
                    onChange={(e) => setMovementForm({ ...movementForm, accountId: e.target.value })}
                    className="w-full p-2.5 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800 font-semibold"
                  >
                    {activeAccounts.map((account) => (
                      <option key={account.id} value={account.id}>{account.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Categoria Principal *
                  </label>
                  <select
                    required
                    value={movementForm.category}
                    onChange={(e) => setMovementForm({ ...movementForm, category: e.target.value, subcategory: "" })}
                    className="w-full p-2.5 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800"
                  >
                    <option value="">Selecione a categoria...</option>
                    {(activeModal === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((cat) => (
                      <option key={cat.name} value={cat.name}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Subcategoria
                  </label>
                  <select
                    value={movementForm.subcategory}
                    onChange={(e) => setMovementForm({ ...movementForm, subcategory: e.target.value })}
                    className="w-full p-2.5 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800"
                  >
                    <option value="">Selecione (opcional)...</option>
                    {(activeModal === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES)
                      .find((c) => c.name === movementForm.category)
                      ?.sub.map((sub) => (
                        <option key={sub} value={sub}>{sub}</option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Descrição do Lançamento *
                </label>
                <input
                  type="text"
                  required
                  value={movementForm.description}
                  onChange={(e) => setMovementForm({ ...movementForm, description: e.target.value })}
                  placeholder="Ex: Compra de pasta térmica para reparações técnicas"
                  className="w-full p-2.5 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Nº da Ordem de Serviço (OS)
                  </label>
                  <input
                    type="text"
                    value={movementForm.serviceOrderId}
                    onChange={(e) => setMovementForm({ ...movementForm, serviceOrderId: e.target.value })}
                    placeholder="Ex: OS-2026-0042"
                    className="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Nº Documento / Referência
                  </label>
                  <input
                    type="text"
                    value={movementForm.reference}
                    onChange={(e) => setMovementForm({ ...movementForm, reference: e.target.value })}
                    placeholder="Ex: Recibo Nº 1823 / Talão"
                    className="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800"
                  />
                </div>
              </div>

              {/* Anexar Comprovativo */}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Comprovativo Anexado (Opcional)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                    className="text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-cyan-50 file:text-cyan-700 hover:file:bg-cyan-100"
                  />
                  {uploadingAttachment && <span className="text-cyan-600 animate-pulse">A carregar...</span>}
                  {movementForm.attachmentUrl && <span className="text-emerald-600 font-semibold">Anexado ✓</span>}
                </div>
              </div>

              {/* Opção de Test Data visível apenas para SuperAdmin */}
              {isSuperAdmin && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800/50 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <label htmlFor="isTestDataMovement" className="text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5 cursor-pointer">
                      <span>Isto é um registo de teste</span>
                    </label>
                    <p className="text-[10px] text-amber-700 dark:text-amber-400">
                      Marcado para limpeza e isolamento de dados de teste (visível apenas para SuperAdmin).
                    </p>
                  </div>
                  <input
                    id="isTestDataMovement"
                    type="checkbox"
                    checked={movementForm.isTestData || false}
                    onChange={(e) => setMovementForm({ ...movementForm, isTestData: e.target.checked })}
                    className="w-4 h-4 text-amber-600 rounded border-amber-300 focus:ring-amber-500 cursor-pointer"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading || uploadingAttachment}
                  className={`px-5 py-2 text-white font-bold rounded-xl shadow-sm ${
                    activeModal === "income" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                  }`}
                >
                  {loading ? "A registar..." : "Confirmar Lançamento"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TRANSFERÊNCIA INTERNA */}
      {activeModal === "transfer" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-indigo-600" />
                <span>Transferência Interna de Fundos</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-indigo-50 dark:bg-indigo-950/50 rounded-xl border border-indigo-200 dark:border-indigo-800/50 text-[11px] text-indigo-900 dark:text-indigo-200">
              <strong>Regra Contábil:</strong> As transferências entre contas da mesma empresa são movimentos de tesouraria neutros. Não geram receita, custo nem faturação fiscal.
            </div>

            <form onSubmit={handleExecuteTransfer} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">De (Origem) *</label>
                  <select
                    value={transferForm.fromAccountId}
                    onChange={(e) => setTransferForm({ ...transferForm, fromAccountId: e.target.value })}
                    className="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800 font-semibold"
                  >
                    {activeAccounts.map((account) => (
                      <option key={account.id} value={account.id}>{account.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Para (Destino) *</label>
                  <select
                    value={transferForm.toAccountId}
                    onChange={(e) => setTransferForm({ ...transferForm, toAccountId: e.target.value })}
                    className="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800 font-semibold"
                  >
                    {activeAccounts.map((account) => (
                      <option key={account.id} value={account.id}>{account.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Valor (Kz) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={transferForm.amount}
                  onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })}
                  placeholder="0.00"
                  className="w-full p-2.5 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800 font-mono font-bold text-sm"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Motivo / Justificação *</label>
                <input
                  type="text"
                  required
                  value={transferForm.reason}
                  onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })}
                  placeholder="Ex: Reforço de caixa para pagamento de consumíveis de oficina"
                  className="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800"
                />
              </div>

              {/* Opção de Test Data visível apenas para SuperAdmin */}
              {isSuperAdmin && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800/50 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <label htmlFor="isTestDataTransfer" className="text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5 cursor-pointer">
                      <span>Isto é um registo de teste</span>
                    </label>
                    <p className="text-[10px] text-amber-700 dark:text-amber-400">
                      Marcado para limpeza e isolamento de dados de teste (visível apenas para SuperAdmin).
                    </p>
                  </div>
                  <input
                    id="isTestDataTransfer"
                    type="checkbox"
                    checked={transferForm.isTestData || false}
                    onChange={(e) => setTransferForm({ ...transferForm, isTestData: e.target.checked })}
                    className="w-4 h-4 text-amber-600 rounded border-amber-300 focus:ring-amber-500 cursor-pointer"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm"
                >
                  {loading ? "A processar..." : "Transferir Fundos"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: FECHO DIÁRIO DE CAIXA */}
      {activeModal === "reconcile" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Lock className="w-5 h-5 text-emerald-600" />
                <span>Fecho Diário & Contagem de Caixa</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Saldo Esperado pelo Sistema:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {formatCurrency(balances[reconciliationForm.accountId]?.balance || 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Operador:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {currentUser?.displayName || currentUser?.email || "Caixa"}
                </span>
              </div>
            </div>

            <form onSubmit={handleExecuteReconciliation} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Conta a Fechar *
                </label>
                <select
                  value={reconciliationForm.accountId}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, accountId: e.target.value })}
                  className="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800 font-semibold"
                >
                  {activeAccounts.map((account) => (
                    <option key={account.id} value={account.id}>{account.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Valor Total Contado Fisicamente (Kz) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={reconciliationForm.countedAmount}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, countedAmount: e.target.value })}
                  placeholder="0.00"
                  className="w-full p-2.5 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800 font-mono font-bold text-sm"
                />
              </div>

              {reconciliationForm.countedAmount && (
                <div className={`p-3 rounded-xl border text-xs font-semibold ${
                  Number(reconciliationForm.countedAmount) - (balances[reconciliationForm.accountId]?.balance || 0) === 0
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                    : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800"
                }`}>
                  Diferença Apurada: {formatCurrency(Number(reconciliationForm.countedAmount) - (balances[reconciliationForm.accountId]?.balance || 0))}
                </div>
              )}

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Justificação da Diferença (Obrigatório se houver quebra/excesso)
                </label>
                <input
                  type="text"
                  value={reconciliationForm.discrepancyReason}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, discrepancyReason: e.target.value })}
                  placeholder="Ex: Arredondamento de trocos / moedas"
                  className="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Observações de Encerramento
                </label>
                <textarea
                  rows={2}
                  value={reconciliationForm.notes}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, notes: e.target.value })}
                  placeholder="Notas de encerramento de turno..."
                  className="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-950 dark:border-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 font-bold rounded-xl shadow-sm"
                >
                  {loading ? "A fechar..." : "Concluir Fecho de Caixa"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. Modal de Correção / Reatribuição de Conta (Auditoria) */}
      {correctingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-cyan-50 dark:bg-cyan-950/50 rounded-xl text-cyan-600 dark:text-cyan-400">
                  <ArrowRightLeft className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Corrigir Conta do Movimento
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Reatribuição auditada com recálculo atómico de saldos
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCorrectingTx(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex justify-between items-start gap-2">
                <span className="text-slate-400">Descrição:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100 text-right">{correctingTx.description?.replace(/^(?:\[ESTORNO\]\s*)+/gi, '[ESTORNO] ')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Data / Hora:</span>
                <span className="font-mono text-slate-700 dark:text-slate-300">{correctingTx.date} {correctingTx.time || ""}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Valor do Lançamento:</span>
                <span className={`font-mono font-bold ${correctingTx.type === "income" || correctingTx.type === "receita" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                  {correctingTx.type === "income" || correctingTx.type === "receita" ? "+ " : "− "}
                  {formatCurrency(Math.abs(correctingTx.amount))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Método Registado:</span>
                <span className="font-medium text-slate-700 dark:text-slate-300 uppercase">{correctingTx.paymentMethod || "Não especificado"}</span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="text-slate-400">Conta Atual:</span>
                <span className="px-2 py-0.5 rounded font-bold bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                  {(correctingTx.accountId || getAccountIdForPaymentMethod(correctingTx.paymentMethod)) === "conta_empresarial" ? "Conta Bancária BAI" : "Conta Gestão Operacional (Caixa)"}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Nova Conta de Destino *
                </label>
                <select
                  value={newTargetAccountId}
                  onChange={(e) => setNewTargetAccountId(e.target.value)}
                  className="w-full p-2.5 border rounded-xl bg-white dark:bg-slate-950 dark:border-slate-800 font-semibold text-xs text-slate-900 dark:text-slate-100"
                >
                  {activeAccounts.map((account) => (
                    <option key={account.id} value={account.id}>{account.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Motivo / Justificação da Correção *
                </label>
                <input
                  type="text"
                  required
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  placeholder="Ex: Pagamento efetuado por TPA/Transferência mas registado por engano no Caixa"
                  className="w-full p-2.5 border rounded-xl bg-white dark:bg-slate-950 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setCorrectingTx(null)}
                disabled={isCorrectingLoading}
                className="px-3.5 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl font-semibold transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isCorrectingLoading || !correctionReason.trim() || newTargetAccountId === (correctingTx.accountId || getAccountIdForPaymentMethod(correctingTx.paymentMethod))}
                onClick={async () => {
                  if (!correctingTx || !newTargetAccountId) return;
                  setIsCorrectingLoading(true);
                  try {
                    await reassignTransactionAccount(
                      db,
                      correctingTx.id,
                      newTargetAccountId,
                      correctionReason.trim(),
                      currentUser
                    );
                    showToast("Conta reatribuída e saldos atualizados com sucesso!", "success");
                    setCorrectingTx(null);
                    fetchHistory();
                  } catch (err: any) {
                    console.error(err);
                    showToast(err.message || "Erro ao reatribuir conta", "error");
                  } finally {
                    setIsCorrectingLoading(false);
                  }
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white rounded-xl font-bold transition shadow-sm"
              >
                {isCorrectingLoading ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle className="w-3.5 h-3.5" />
                )}
                <span>Confirmar Reatribuição</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação e Motivo para Zerar Conta */}
      {isResetModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-800">
            <div className="p-6">
              <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400 mb-4">
                <div className="w-12 h-12 bg-rose-100 dark:bg-rose-900/50 rounded-full flex items-center justify-center shrink-0">
                  <AlertTriangle size={24} />
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Zerar Tesouraria</h2>
              </div>
              <p className="text-[15px] text-slate-500 dark:text-slate-400 leading-relaxed mb-6">
                Esta ação irá colocar o saldo atual da <strong>Conta Operacional</strong> e <strong>Conta Empresarial</strong> a zero. O histórico de transações será preservado para auditoria.
              </p>
              
              <div className="mb-6">
                <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Motivo do Reset <span className="text-rose-500">*</span>
                </label>
                <textarea
                  value={resetReason}
                  onChange={(e) => setResetReason(e.target.value)}
                  placeholder="Ex: Fecho de caixa diário, auditoria de final de mês..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl px-4 py-3 text-[15px] text-slate-900 dark:text-white focus:ring-2 focus:ring-cyan-500 resize-none h-24"
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setResetModalOpen(false);
                    setResetReason("");
                  }}
                  className="flex-1 py-3 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white rounded-xl font-bold transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => handleResetTreasury(resetReason)}
                  disabled={resetReason.trim().length < 5}
                  className="flex-1 py-3 px-4 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl font-bold transition-colors"
                >
                  Confirmar Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
