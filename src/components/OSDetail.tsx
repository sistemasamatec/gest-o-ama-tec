import { safeOpen, safeFmt } from '../lib/utils';
import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Save,
  Trash2,
  Smartphone,
  Laptop,
  History,
  ChevronRight,
  MessageCircle,
  Download,
  Eye,
  Camera,
  UploadCloud,
  CheckCircle2,
  Circle,
  PackagePlus,
  ShieldCheck,
  Printer,
  User,
  DollarSign,
  AlertTriangle,
  Clock,
  X,
  FileText,
  ExternalLink,
  BrainCircuit,
  Sparkles,
  Calendar,
  CalendarPlus,
} from "lucide-react";
import {
  ServiceOrder,
  ServiceSchedule,
  Client,
  Tab,
  ViewState,
  ServiceLog,
  ServiceImage,
  StockItem,
  CompanyInfo,
  Invoice,
  Transaction,
  StockRequisition,
} from "../types";
import { canPerformAction } from "../utils/rbac";
import {
  calculateOSPartsAcquisitionCosts,
  sumOSCostBreakdown,
} from "../lib/osProfitability";
import { createStockRequisition } from "../services/stockRequisitionService";
import { OSProfitabilityPanel } from "./finance/OSProfitabilityPanel";
import {
  extractLuandaDateAndTime,
  getScheduleStatusMeta,
} from "../lib/schedulingUtils";
import { db, auth } from "../firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  orderBy,
  addDoc,
  serverTimestamp,
  doc,
  updateDoc,
  getDoc,
} from "firebase/firestore";
import { generateThermalTicket } from "../lib/thermalTicket";
import {
  handleDownloadServiceOrderPDF,
  handleDownloadTechnicalReportPDF,
  shareOrSendDocumentWithPDF,
  shareViaSystemShareSheet,
} from "../lib/pdfUtils";

interface OSDetailProps {
  order: ServiceOrder;
  client: Client;
  stock?: StockItem[];
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onNavigate: (tab: Tab, view: ViewState) => void;
  onUpdate: (data: any) => Promise<void>;
  onPrint: () => void;
  onDownloadTechnicalReport: (order: ServiceOrder, client: Client) => void;
  onDownloadInvoice: (order: ServiceOrder, client: Client) => void;
  onDownloadProForma: (order: ServiceOrder, client: Client) => void;
  onDownloadPDF: (
    order: ServiceOrder,
    client: Client | undefined,
    action?: "download" | "view" | "print",
  ) => void;
  onViewPDF: (order: ServiceOrder, client: Client | undefined) => void;
  onAiDiagnosis?: (order: ServiceOrder) => void;
  linkedSchedules?: ServiceSchedule[];
  onScheduleVisit?: (order: ServiceOrder) => void;
  invoices?: Invoice[];
  transactions?: Transaction[];
  stockRequisitions?: StockRequisition[];
}

const STATUS_PIPELINE = [
  { id: "entrada", label: "Entrada", oldEq: "aberto" },
  { id: "diagnostico", label: "Diagnóstico", oldEq: "orcamento" },
  { id: "aprovacao", label: "Aguardando Aprovação", oldEq: "aprovado" },
  { id: "reparacao", label: "Em Reparação", oldEq: "aguardando_peca" },
  { id: "teste", label: "Teste/Controle", oldEq: "teste" },
  { id: "entrega", label: "Concluído (Pronto)", oldEq: "concluido" },
];

const formatDuration = (ms: number): string => {
  if (!ms || ms <= 0) return "Menos de 1 minuto";
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    const remainingHours = hours % 24;
    return `${days} d, ${remainingHours} h`;
  }
  if (hours > 0) {
    const remainingMinutes = minutes % 60;
    return `${hours} h, ${remainingMinutes} m`;
  }
  if (minutes > 0) {
    return `${minutes} min`;
  }
  return "Menos de 1 minuto";
};

const maskCurrencyText = (text: string, isTecnico: boolean): string => {
  if (!isTecnico || !text) return text;
  
  const lower = text.toLowerCase();
  
  // If the log is purely or mainly about a value update or proposal acceptance, return generic terms:
  if (lower.includes("kz")) {
    if (lower.includes("aprovado") || lower.includes("aprovação")) {
      return "Orçamento aprovado";
    }
    if (lower.includes("rejeitado") || lower.includes("rejeição")) {
      return "Orçamento rejeitado";
    }
    if (lower.includes("aceitou") || lower.includes("aceite")) {
      return "Proposta de orçamento aceite";
    }
    if (lower.includes("alter") || lower.includes("atualiz") || lower.includes("defin") || lower.includes("mud") || lower.includes("orçamento")) {
      return "Orçamento atualizado";
    }
  }

  let cleaned = text;
  cleaned = cleaned.replace(/(no valor de|no total de)\s+Kz\s?\d+([\s\.]\d+)*/gi, "");
  cleaned = cleaned.replace(/(de|por)\s+Kz\s?\d+([\s\.]\d+)*/gi, "");
  cleaned = cleaned.replace(/Kz\s?\d+([\s\.]\d+)*/gi, "[Valor Oculto]");
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  
  return cleaned;
};

import { useAuth } from "../contexts/AuthContext";

export function OSDetail({
  order,
  client,
  stock = [],
  onBack,
  onEdit,
  onDelete,
  onUpdate,
  onDownloadPDF,
  onViewPDF,
  onDownloadTechnicalReport,
  onNavigate,
  onAiDiagnosis,
  linkedSchedules = [],
  onScheduleVisit,
  invoices = [],
  transactions = [],
  stockRequisitions = [],
}: OSDetailProps) {
  const { currentUserData, companyInfo } = useAuth();
  const isTecnico = currentUserData?.role === "tecnico";
  const canViewProfitability =
    !isTecnico && canPerformAction(currentUserData?.role, "view_os_profitability");
  const canEditOSCosts =
    !isTecnico && canPerformAction(currentUserData?.role, "manage_os_costs");
  const canRequestMaterial = canPerformAction(currentUserData?.role, "request_material");
  const osRequisitions = stockRequisitions.filter((r) => r.serviceOrderId === order.id);
  const [logs, setLogs] = useState<ServiceLog[]>([]);
  const [images, setImages] = useState<ServiceImage[]>([]);
  const [updating, setUpdating] = useState(false);
  const [selectedPartId, setSelectedPartId] = useState("");
  const [partQty, setPartQty] = useState(1);
  const [requisitionNote, setRequisitionNote] = useState("");
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [whatsAppMessage, setWhatsAppMessage] = useState("");
  const [attachDoc, setAttachDoc] = useState(true);
  const [docChoice, setDocChoice] = useState<"os" | "report">("os");
  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);
  const [delayJustificationDraft, setDelayJustificationDraft] = useState(
    order.delayJustification || "",
  );
  const [procedureScoreDraft, setProcedureScoreDraft] = useState<number>(
    Number(order.procedureComplianceScore) || 0,
  );
  const [reportScoreDraft, setReportScoreDraft] = useState<number>(
    Number(order.reportOrganizationScore) || 0,
  );

  // Fallback map for backward compatibility
  const currentPipelineStatus =
    STATUS_PIPELINE.find(
      (s) => s.id === order.status || s.oldEq === order.status,
    )?.id || "aberto";
  const pipelineIndex = STATUS_PIPELINE.findIndex(
    (s) => s.id === currentPipelineStatus,
  );

  useEffect(() => {
    if (!order.id) return;
    const qLogs = query(
      collection(db, "serviceLogs"),
      where("serviceOrderId", "==", order.id),
      orderBy("createdAt", "desc"),
    );
    const unsubLogs = onSnapshot(qLogs, (snap) => {
      setLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ServiceLog));
    });

    const qImages = query(
      collection(db, "serviceImages"),
      where("serviceOrderId", "==", order.id),
      orderBy("createdAt", "desc"),
    );
    const unsubImages = onSnapshot(qImages, (snap) => {
      setImages(
        snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ServiceImage),
      );
    });

    return () => {
      unsubLogs();
      unsubImages();
    };
  }, [order.id]);

  const addLog = async (
    actionText: string,
    extraFields?: {
      fromStatus?: string;
      toStatus?: string;
      timeSpentInPreviousStatusMs?: number;
      materialsUsed?: { name: string; quantity: number }[];
    }
  ) => {
    try {
      const uName = currentUserData?.name || auth.currentUser?.displayName || auth.currentUser?.email || "Sistema";
      await addDoc(collection(db, "serviceLogs"), {
        serviceOrderId: order.id,
        clientId: order.clientId || null,
        companyId: order.companyId || "amatec",
        action: actionText,
        userId: auth.currentUser?.uid || "system",
        userName: uName,
        createdAt: serverTimestamp(),
        ...extraFields,
      });
    } catch (error) {
      console.error("Error adding log", error);
    }
  };

  const handleAddPart = async () => {
    if (!selectedPartId || partQty <= 0) return;
    const part = stock.find((s) => s.id === selectedPartId);
    if (!part) return;
    if (part.quantity < partQty) {
      toast.warning("Stock insuficiente!");
      return;
    }
    setUpdating(true);
    try {
      // 1. Abate no stock
      await updateDoc(doc(db, "stock", part.id), {
        quantity: part.quantity - partQty,
      });
      // 2. Atualizar OS com snapshot do custo real de aquisição e classe de condição
      const partsUsed = order.partsUsed || [];
      const conditionClass =
        part.conditionClass || (part.itemType === "scrap" ? "recuperado" : "novo");
      const newPartUsed = {
        partId: part.id,
        name: part.name,
        quantity: partQty,
        price: part.sellingPrice || 0,
        acquisitionCost: Number(part.purchasePrice || 0),
        conditionClass,
      };
      const updatedPartsUsed = [...partsUsed, newPartUsed];
      const partsCalc = calculateOSPartsAcquisitionCosts(
        { ...order, partsUsed: updatedPartsUsed },
        stock,
      );
      const updatedCostBreakdown = {
        ...(order.costBreakdown || {}),
        partsCostNew: partsCalc.partsCostNew,
        partsCostUsed: partsCalc.partsCostUsed,
        partsCostRecovered: partsCalc.partsCostRecovered,
      };
      const updatedDirectCost = sumOSCostBreakdown(
        updatedCostBreakdown,
        partsCalc,
        true,
      );

      const newTotal =
        Number(order.priceCharged || order.total || 0) +
        Number(part.sellingPrice || 0) * partQty;

      await onUpdate({
        partsUsed: updatedPartsUsed,
        costBreakdown: updatedCostBreakdown,
        cost: updatedDirectCost,
        priceCharged: newTotal,
        total: newTotal,
      });

      await addLog(
        `Peça adicionada e abatida do stock: ${part.name} x${partQty}`,
        {
          materialsUsed: [{ name: part.name, quantity: partQty }]
        }
      );
      setSelectedPartId("");
      setPartQty(1);
    } catch (e) {
      console.error(e);
      toast.error("Erro ao abater stock");
    } finally {
      setUpdating(false);
    }
  };

  const handleRequestPartFromStock = async () => {
    if (!selectedPartId || partQty <= 0) return;
    const part = stock.find((s) => s.id === selectedPartId);
    if (!part) return;
    setUpdating(true);
    try {
      const reqId = await createStockRequisition({
        serviceOrderId: order.id,
        osNumber: order.osNumber || order.id,
        part,
        quantityRequested: partQty,
        requestedByUid: auth.currentUser?.uid || currentUserData?.uid || "system",
        requestedByName:
          currentUserData?.name || auth.currentUser?.displayName || "Técnico",
        branchId: order.branchId || null,
        notes: requisitionNote.trim() || undefined,
      });
      await addLog(
        `Requisição de peça criada (${reqId}): ${part.name} x${partQty}`,
      );
      toast.success(`Requisição de ${part.name} x${partQty} enviada ao armazém!`);
      setSelectedPartId("");
      setPartQty(1);
      setRequisitionNote("");
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || "Erro ao requisitar peça.");
    } finally {
      setUpdating(false);
    }
  };

  const handleStatusChange = async (newStatusId: string) => {
    if (updating) return;
    setUpdating(true);
    try {
      const fromStatus = currentPipelineStatus;
      const toStatus = newStatusId;

      // Calculate time spent in previous state
      const lastStatusLog = logs.find((log) => log.toStatus === fromStatus);
      let timeSpent = 0;
      if (lastStatusLog) {
        const prevTime = lastStatusLog.createdAt 
          ? (typeof lastStatusLog.createdAt.toDate === "function" 
              ? lastStatusLog.createdAt.toDate().getTime() 
              : new Date(lastStatusLog.createdAt).getTime()) 
          : null;
        if (prevTime) {
          timeSpent = Date.now() - prevTime;
        }
      } else {
        const lastUpdateTime = order.updatedAt 
          ? new Date(order.updatedAt).getTime() 
          : (order.createdAt ? new Date(order.createdAt).getTime() : Date.now());
        timeSpent = Date.now() - lastUpdateTime;
      }
      if (timeSpent < 0) timeSpent = 0;

      // Find any parts added since that last status log
      const partsUsedSinceLastTransition: { name: string; quantity: number }[] = [];
      const cutoffTime = lastStatusLog 
        ? (lastStatusLog.createdAt && typeof lastStatusLog.createdAt.toDate === "function" 
            ? lastStatusLog.createdAt.toDate().getTime() 
            : new Date(lastStatusLog.createdAt).getTime()) 
        : 0;

      logs.forEach((log) => {
        const logTime = log.createdAt && typeof log.createdAt.toDate === "function"
          ? log.createdAt.toDate().getTime()
          : new Date(log.createdAt).getTime();
        if (logTime >= cutoffTime && log.materialsUsed) {
          log.materialsUsed.forEach((item) => {
            if (!partsUsedSinceLastTransition.some(p => p.name === item.name)) {
              partsUsedSinceLastTransition.push(item);
            }
          });
        }
      });

      await onUpdate({ status: newStatusId });
      
      const fromStatusLabel = STATUS_PIPELINE.find((s) => s.id === fromStatus)?.label || fromStatus;
      const toStatusLabel = STATUS_PIPELINE.find((s) => s.id === toStatus)?.label || toStatus;

      const actionText = `Alterou o estado de [${fromStatusLabel}] para [${toStatusLabel}]`;
      
      await addLog(actionText, {
        fromStatus,
        toStatus,
        timeSpentInPreviousStatusMs: timeSpent,
        materialsUsed: partsUsedSinceLastTransition.length > 0 ? partsUsedSinceLastTransition : undefined,
      });
    } finally {
      setUpdating(false);
    }
  };

  // New states for activity log
  const [activityType, setActivityType] = useState('Observação');
  const [activityDetails, setActivityDetails] = useState('');

  const submitManualLog = async () => {
    if (!activityDetails.trim() || updating) return;
    setUpdating(true);
    await addLog(`${activityType}: ${activityDetails}`);
    setActivityDetails('');
    setActivityType('Observação');
    setUpdating(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 bg-white dark:bg-slate-800 rounded-lg border border-slate-100 dark:border-slate-700 text-slate-600 dark:text-slate-400"
          >
            <ArrowLeft size={20} />
          </button>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Ordem {order.osNumber || order.id}
          </h2>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              const statusLabel =
                STATUS_PIPELINE.find((s) => s.id === currentPipelineStatus)
                  ?.label || "Em Aberto";
              const defaultMsg = `*Actualização de Serviço - Ama Tec*\n\nOlá ${client.name},\nO seu equipamento *${order.equipmentType} (${order.brand} ${order.model})* encontra-se no estado: *${statusLabel}*.\n\nCaso tenha alguma dúvida, contacte-nos.`;
              setWhatsAppMessage(defaultMsg);
              setShowWhatsAppModal(true);
            }}
            className="flex items-center gap-2 p-2 bg-[#25D366]/10 text-[#25D366] rounded-lg hover:bg-[#25D366]/20 transition-colors"
            title="Update via WhatsApp"
          >
            <MessageCircle size={18} />
          </button>
          <button
            onClick={async () => {
              try {
                let companyInfo: CompanyInfo | undefined = undefined;
                const companyDoc = await getDoc(doc(db, "companies", "amatec"));
                if (companyDoc.exists()) {
                  companyInfo = companyDoc.data() as CompanyInfo;
                }
                await generateThermalTicket(order, client, companyInfo);
              } catch (e) {
                console.error("Falha ao imprimir talao", e);
                toast.error("Erro ao imprimir o talão.");
              }
            }}
            className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700"
            title="Imprimir Talão de Entrada (80mm)"
          >
            <Printer size={18} />
          </button>
          <button
            onClick={() => onDownloadPDF(order, client, "download")}
            className="p-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg"
            title="Baixar Guia PDF Completa"
          >
            <Download size={18} />
          </button>
          <button
            onClick={() => onDownloadTechnicalReport(order, client)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 dark:bg-slate-700 text-white font-bold rounded-xl hover:bg-slate-700 dark:hover:bg-slate-600 transition-colors shadow-sm"
            title="Gerar Relatório Técnico"
          >
            <Download size={18} />
            <span className="hidden sm:inline text-xs">Relatório Técnico</span>
          </button>
          {onAiDiagnosis && (
            <button
              onClick={() => onAiDiagnosis(order)}
              className="flex items-center gap-1.5 px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl transition-colors shadow-sm text-xs"
              title="Gerar Diagnóstico por Inteligência Artificial"
            >
              <BrainCircuit size={16} />
              <span className="hidden md:inline">Diagnóstico IA</span>
            </button>
          )}
          {onScheduleVisit && !isTecnico && (
            <button
              onClick={() => onScheduleVisit(order)}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-colors shadow-sm text-xs"
              title="Agendar Visita / Serviço para esta OS"
            >
              <CalendarPlus size={16} />
              <span className="hidden md:inline">Agendar Visita</span>
            </button>
          )}
          <button
            onClick={onEdit}
            className="p-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg"
            title="Editar OS"
          >
            <Save size={18} />
          </button>
        </div>
      </div>

      {/* PIPELINE */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center justify-between overflow-x-auto gap-4">
        {STATUS_PIPELINE.map((step, idx) => {
          const isCompleted = idx <= pipelineIndex;
          const isCurrent = idx === pipelineIndex;
          return (
            <div
              key={step.id}
              className="flex flex-col items-center flex-1 relative group cursor-pointer"
              onClick={() => handleStatusChange(step.id)}
            >
              <div
                className={`w-full h-1 absolute top-4 -z-10 ${idx === 0 ? "hidden" : ""} ${isCompleted ? "bg-indigo-500" : "bg-slate-200 dark:bg-slate-700"}`}
              ></div>
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                  isCompleted
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-none"
                    : "bg-slate-100 dark:bg-slate-700 text-slate-400"
                } ${isCurrent ? "ring-4 ring-indigo-100 dark:ring-indigo-900/50 scale-110" : ""}`}
              >
                {isCompleted ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <Circle size={16} />
                )}
              </div>
              <span
                className={`text-[11px] uppercase font-bold mt-3 text-center ${isCurrent ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400"}`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>

      {linkedSchedules.length > 0 && (
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-indigo-100 dark:border-indigo-900/40 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
              <Calendar size={15} />
              Agendamentos Vinculados ({linkedSchedules.length})
            </h3>
            <button
              onClick={() => onNavigate("schedules", { type: "list" })}
              className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Ver em Agendamentos →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {linkedSchedules.map((sched) => {
              const meta = getScheduleStatusMeta(sched.status);
              const { datePart, timePart } = extractLuandaDateAndTime(sched.scheduledDate);
              return (
                <div
                  key={sched.id}
                  onClick={() => onNavigate("schedules", { type: "list" })}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer hover:border-indigo-400 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {sched.scheduleNumber || sched.osNumber || sched.id} • {datePart} às {timePart}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {sched.technicianName ? `Técnico: ${sched.technicianName}` : "Equipa por definir"} • {sched.durationMinutes || 90} min
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${meta.badgeClass}`}>
                    {meta.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {order.proofOfPaymentUrl && (
          <div className="lg:col-span-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 p-5 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="p-3 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400 rounded-xl shrink-0">
                <FileText size={22} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-100 uppercase tracking-wider flex items-center gap-2">
                  Comprovativo de Pagamento Recebido
                </h3>
                <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">
                  O cliente enviou o comprovativo de pagamento através do Portal do Cliente.
                  {order.paymentProofSubmittedAt && (
                    <span className="ml-1 opacity-80 font-medium">
                      • Enviado em: {new Date(order.paymentProofSubmittedAt).toLocaleString("pt-PT")}
                    </span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 w-full md:w-auto">
              <a
                href={order.proofOfPaymentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full md:w-auto px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                <ExternalLink size={14} />
                Visualizar Comprovativo
              </a>
            </div>
          </div>
        )}

        {!isTecnico && order.budgetStatus === 'negotiating' && order.suggestedBudget && (() => {
             const requestedDiscountPercent = (((order.estimatedCost || 0) - order.suggestedBudget!) / (order.estimatedCost || 1)) * 100;
             const requireManagerLevel2 = companyInfo?.negotiationSettings?.requireManagerLevel2 || 10;
             const needsDirector = requestedDiscountPercent > requireManagerLevel2;
             const canApprove = needsDirector 
                 ? currentUserData?.role === 'admin' 
                 : ['admin', 'gerente'].includes(currentUserData?.role || '');

             return (
                 <div className="lg:col-span-3 bg-blue-50 dark:bg-blue-900/20 p-5 rounded-2xl border border-blue-200 dark:border-blue-800 flex flex-col gap-4">
                     <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                         <div className="flex-1">
                             <h3 className="text-sm font-bold text-blue-900 dark:text-blue-100 uppercase tracking-widest flex items-center gap-2">
                                 <DollarSign size={16} /> CLIENTE PROPÔS NEGOCIAÇÃO DE ORÇAMENTO
                             </h3>
                             <p className="text-xs text-blue-800 dark:text-blue-300 mt-1">
                                 O cliente sugere pagar <strong>Kz {safeFmt(order.suggestedBudget)}</strong> em vez do orçamento original de <strong>Kz {safeFmt(order.estimatedCost)}</strong>.
                                 <span className="ml-1 text-blue-600 dark:text-blue-400 font-bold">({requestedDiscountPercent.toFixed(1)}% desconto)</span>
                             </p>
                             {order.negotiationReason && (
                               <p className="text-xs text-blue-800 dark:text-blue-300 mt-1 italic">
                                 Motivo: "{order.negotiationReason}"
                               </p>
                             )}
                             
                             {!canApprove && (
                                 <div className="mt-3 bg-amber-100 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-800 p-3 rounded-xl flex items-center gap-2">
                                     <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400" />
                                     <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                                         {needsDirector 
                                           ? "Nível 3: O desconto pedido requer aprovação de um Diretor (Admin)."
                                           : "Nível 2: O desconto pedido requer aprovação de um Gestor."}
                                     </p>
                                 </div>
                             )}

                             <div className="mt-3 flex gap-4">
                                 <div className="bg-white/50 dark:bg-slate-800/50 p-2 rounded-lg border border-blue-100 dark:border-blue-800/50">
                                     <p className="text-[10px] uppercase font-bold text-slate-500">Custo Base (Peças/Mod)</p>
                                     <p className="text-sm font-bold text-slate-800 dark:text-slate-200">Kz {safeFmt(order.cost)}</p>
                                 </div>
                                 <div className="bg-white/50 dark:bg-slate-800/50 p-2 rounded-lg border border-blue-100 dark:border-blue-800/50">
                                     <p className="text-[10px] uppercase font-bold text-slate-500">Lucro Previsto</p>
                                     <p className={`text-sm font-bold ${order.suggestedBudget! - (order.cost || 0) > 0 ? "text-emerald-600" : "text-red-500"}`}>
                                         Kz {safeFmt(order.suggestedBudget! - (order.cost || 0))}
                                     </p>
                                 </div>
                                 <div className="bg-white/50 dark:bg-slate-800/50 p-2 rounded-lg border border-blue-100 dark:border-blue-800/50">
                                     <p className="text-[10px] uppercase font-bold text-slate-500">Margem</p>
                                     <p className={`text-sm font-bold ${order.suggestedBudget! > 0 && ((order.suggestedBudget! - (order.cost || 0)) / order.suggestedBudget!) > 0.15 ? "text-emerald-600" : "text-orange-500"}`}>
                                         {order.suggestedBudget! > 0 ? (((order.suggestedBudget! - (order.cost || 0)) / order.suggestedBudget!) * 100).toFixed(1) : 0}%
                                     </p>
                                 </div>
                             </div>
                         </div>
                         <div className="flex flex-col gap-2 w-full md:w-auto">
                             <button 
                                 onClick={async () => {
                                     try {
                                         setUpdating(true);
                                         const newEntry = {
                                             date: new Date().toISOString(),
                                             type: 'aceite_empresa' as const,
                                             value: order.suggestedBudget,
                                             reason: 'Empresa aceitou a proposta de negociação do cliente',
                                             by: currentUserData?.name || 'Gestor',
                                             negotiationState: 'aceite_empresa' as const
                                         };
                                         await updateDoc(doc(db, "serviceOrders", order.id), {
                                             budgetStatus: 'approved',
                                             negotiationState: 'aceite_empresa',
                                             status: 'reparacao',
                                             priceCharged: order.suggestedBudget,
                                             total: order.suggestedBudget,
                                             estimatedCost: order.suggestedBudget,
                                             finalApprovedAmount: order.suggestedBudget,
                                             negotiationHistory: [...(order.negotiationHistory || []), newEntry],
                                             updatedAt: serverTimestamp()
                                         });
                                         await addLog(`Aceitou a proposta de negociação do cliente por Kz ${order.suggestedBudget?.toLocaleString().replace(/,/g, ' ')}`);
                                         toast.success("Proposta aceite com sucesso. O preço foi atualizado e a ordem passou a reparação.");
                                     } catch(e) { console.error(e); toast.error("Erro ao aceitar proposta."); }
                                     finally { setUpdating(false); }
                                 }}
                                 disabled={updating || !canApprove}
                                 className={`py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-sm w-full text-center ${canApprove ? "bg-emerald-500 hover:bg-emerald-600 text-white" : "bg-slate-300 dark:bg-slate-700 text-slate-500 cursor-not-allowed"}`}
                             >
                                 Aceitar Proposta
                             </button>
                             <button 
                                 onClick={() => {
                                     const newOffer = prompt("Insira o valor da nova proposta (Kz):");
                                     if (newOffer && !isNaN(Number(newOffer))) {
                                         const value = Number(newOffer);
                                         setUpdating(true);
                                         const newEntry = {
                                             date: new Date().toISOString(),
                                             type: 'company_proposal' as const,
                                             value: value,
                                             previousValue: order.estimatedCost,
                                             newValue: value,
                                             reason: 'Nova contraproposta enviada pela empresa',
                                             by: currentUserData?.name || 'Gestor',
                                             negotiationState: 'contraproposta' as const
                                         };
                                         updateDoc(doc(db, "serviceOrders", order.id), {
                                             estimatedCost: value,
                                             suggestedBudget: value,
                                             counterAmount: value,
                                             budgetStatus: 'contraproposta',
                                             negotiationState: 'contraproposta',
                                             negotiationHistory: [...(order.negotiationHistory || []), newEntry],
                                             updatedAt: serverTimestamp()
                                         }).then(() => {
                                             addLog(`Enviou nova contraproposta de Kz ${value.toLocaleString().replace(/,/g, ' ')} ao cliente`);
                                             toast.success("Nova proposta enviada ao cliente.");
                                         }).catch(e => {
                                             console.error(e);
                                             toast.error("Erro ao enviar nova proposta.");
                                         }).finally(() => setUpdating(false));
                                     }
                                 }}
                                 disabled={updating}
                                 className="py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-sm w-full text-center"
                             >
                                 Fazer Nova Proposta
                             </button>
                             <button 
                                 onClick={async () => {
                                     try {
                                         setUpdating(true);
                                         const newEntry = {
                                             date: new Date().toISOString(),
                                             type: 'recusa' as const,
                                             reason: 'Empresa recusou a proposta de negociação do cliente',
                                             by: currentUserData?.name || 'Gestor',
                                             negotiationState: 'recusada' as const
                                         };
                                         await updateDoc(doc(db, "serviceOrders", order.id), {
                                             budgetStatus: 'rejected',
                                             negotiationState: 'recusada',
                                             status: 'sem_reparacao',
                                             negotiationHistory: [...(order.negotiationHistory || []), newEntry],
                                             updatedAt: serverTimestamp()
                                         });
                                         await addLog(`Rejeitou a proposta de negociação do cliente por Kz ${order.suggestedBudget?.toLocaleString().replace(/,/g, ' ')}`);
                                         toast.info("Proposta rejeitada. A ordem foi marcada como 'Sem Reparação'.");
                                     } catch(e) { console.error(e); toast.error("Erro ao rejeitar proposta."); }
                                     finally { setUpdating(false); }
                                 }}
                                 disabled={updating}
                                 className="py-2.5 px-4 bg-white hover:bg-red-50 text-red-600 border border-red-200 dark:bg-slate-800 dark:border-red-900/30 dark:hover:bg-red-900/10 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-sm w-full text-center"
                             >
                                 Recusar
                             </button>
                         </div>
                     </div>
                 </div>
             );
          })()
        }

        {/* Left Column: Info */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {client.name}
              </h3>
              {client.responsibleName && (
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Responsável: {client.responsibleName}
                </p>
              )}
              <p className="text-slate-500 dark:text-slate-400 text-sm">
                {order.equipmentType} • {order.brand} {order.model}
              </p>
            </div>

            {/* Equipamentos Adicionais */}
            {order.additionalEquipments && order.additionalEquipments.length > 0 && (
              <div className="p-4 bg-indigo-50/50 dark:bg-indigo-900/10 rounded-2xl border border-indigo-100 dark:border-indigo-900/30 space-y-3">
                <div className="flex items-center gap-2">
                  <Laptop size={16} className="text-indigo-600 dark:text-indigo-400" />
                  <h4 className="text-xs font-bold text-indigo-900 dark:text-indigo-200 uppercase tracking-wider">
                    Equipamentos Adicionais ({order.additionalEquipments.length})
                  </h4>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {order.additionalEquipments.map((item, idx) => (
                    <div key={idx} className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 space-y-1 text-xs">
                      <p className="font-bold text-slate-800 dark:text-slate-200">
                        #{idx + 1}: {item.equipmentType || "Equipamento"} {item.brand} {item.model}
                      </p>
                      {item.serialNumber && (
                        <p className="text-slate-500 dark:text-slate-400">
                          S/N: <span className="font-mono">{item.serialNumber}</span>
                        </p>
                      )}
                      {item.equipmentCondition && (
                        <p className="text-slate-600 dark:text-slate-300">
                          Estado: {item.equipmentCondition}
                        </p>
                      )}
                      {item.accessories && (
                        <p className="text-slate-500 dark:text-slate-400">
                          Acessórios: {item.accessories}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                  Equipa Técnica Atribuída
                </p>
                <div className="flex flex-col gap-2 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                  {order.team && order.team.length > 0 ? (
                    order.team.map((member, i) => (
                      <div key={i} className="flex items-center gap-3 bg-indigo-50/50 dark:bg-indigo-900/10 p-2.5 rounded-xl border border-indigo-100 dark:border-indigo-900/30">
                        <div className="w-8 h-8 rounded-full bg-indigo-200 dark:bg-indigo-800 flex items-center justify-center shrink-0">
                           {member.photoUrl ? (
                              <img src={member.photoUrl} alt={member.name} className="w-full h-full rounded-full object-cover" />
                           ) : (
                              <User size={14} className="text-indigo-600 dark:text-indigo-300" />
                           )}
                        </div>
                        <div className="flex-1">
                           <p className="text-sm font-bold text-slate-700 dark:text-slate-300 leading-tight">{member.name}</p>
                           <p className="text-[10px] uppercase font-medium text-slate-500">{member.role} {member.percentage ? `• ${member.percentage}%` : ''}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 bg-indigo-50/50 dark:bg-indigo-900/10 p-3 rounded-xl border border-indigo-100 dark:border-indigo-900/30">
                      <User size={16} className="text-indigo-500" />
                      {order.technician || "Não atribuído"}
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                  Garantia
                </p>
                <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                  <ShieldCheck
                    size={16}
                    className={
                      order.warrantyStatus === "in_warranty"
                        ? "text-green-500"
                        : "text-slate-400"
                    }
                  />
                  {order.warrantyStatus === "in_warranty"
                    ? `Em Garantia (${order.warrantyDays || 0} dias)`
                    : order.warrantyStatus === "voided"
                      ? "Garantia Anulada"
                      : "Sem Garantia"}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                Problema Reportado
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 bg-red-50/50 dark:bg-red-900/10 p-3 rounded-xl border border-red-100 dark:border-red-900/30">
                {order.reportedDefect || order.problem || "---"}
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                  Diagnóstico Técnico
                </p>
                {onAiDiagnosis && (
                  <button
                    onClick={() => onAiDiagnosis(order)}
                    className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 flex items-center gap-1 bg-purple-50 dark:bg-purple-950/40 px-2 py-1 rounded-lg border border-purple-200 dark:border-purple-800/60 transition-colors"
                  >
                    <Sparkles size={12} /> Diagnóstico Inteligente IA
                  </button>
                )}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 bg-amber-50/50 dark:bg-amber-900/10 p-3 rounded-xl border border-amber-100 dark:border-amber-900/30">
                {order.technicalDiagnosis || order.diagnosis || "Aguardando..."}
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                  Senha/PIN
                </p>
                <div className="text-sm font-mono text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                  {order.password || "Nenhuma"}
                </div>
              </div>
              <div className="space-y-2 lg:col-span-2">
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                  Acessórios Deixados
                </p>
                <div className="text-sm text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                  {order.accessories || "Nenhum"}
                </div>
              </div>
            </div>

            {order.isWarrantyReturn && (
              <div className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/50 p-3 rounded-xl text-sm font-bold flex items-center gap-2 mt-2">
                <ShieldCheck size={18} />
                Retorno de Garantia
              </div>
            )}

            <div className="space-y-2">
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                Solução Aplicada
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 bg-emerald-50/50 dark:bg-emerald-900/10 p-3 rounded-xl border border-emerald-100 dark:border-emerald-900/30">
                {order.solution || "---"}
              </p>
            </div>

            <label
              className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors mt-4 ${order.qcPassed ? "bg-indigo-50 border-indigo-200 dark:bg-indigo-900/20 dark:border-indigo-800" : "bg-slate-50 border-slate-200 dark:bg-slate-800 dark:border-slate-700"}`}
            >
              <div
                className={`w-5 h-5 rounded flex items-center justify-center border transition-colors ${order.qcPassed ? "bg-indigo-600 border-indigo-600 text-white" : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"}`}
              >
                {order.qcPassed && <CheckCircle2 size={14} />}
              </div>
              <input
                type="checkbox"
                className="hidden"
                checked={order.qcPassed || false}
                onChange={async (e) => {
                  try {
                    setUpdating(true);
                    await onUpdate({ qcPassed: e.target.checked });
                  } finally {
                    setUpdating(false);
                  }
                }}
              />
              <div className="flex flex-col">
                <span
                  className={`text-sm font-bold ${order.qcPassed ? "text-indigo-900 dark:text-indigo-300" : "text-slate-700 dark:text-slate-300"}`}
                >
                  Controle de Qualidade (QC)
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Verifique se o equipamento passou em todos os testes
                  pós-reparação.
                </span>
              </div>
            </label>

            {/* Execução Técnica, Check-in/Check-out & Avaliação de Qualidade */}
            <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 space-y-3 mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Clock size={14} className="text-brand-primary" />
                  Execução de Campo & Conformidade
                </h4>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={updating || Boolean(order.checkInAt)}
                    onClick={async () => {
                      const nowIso = new Date().toISOString();
                      try {
                        setUpdating(true);
                        await onUpdate({ checkInAt: nowIso });
                        await addLog("Check-in técnico registado na OS.");
                        toast.success("Check-in registado.");
                      } finally {
                        setUpdating(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-brand-primary text-white text-[11px] font-black uppercase tracking-wider disabled:opacity-40"
                  >
                    {order.checkInAt ? "Check-in Feito" : "Registar Check-in"}
                  </button>
                  <button
                    type="button"
                    disabled={updating || Boolean(order.diagnosisCompletedAt)}
                    onClick={async () => {
                      const nowIso = new Date().toISOString();
                      try {
                        setUpdating(true);
                        await onUpdate({ diagnosisCompletedAt: nowIso });
                        await addLog("Diagnóstico técnico concluído.");
                        toast.success("Tempo de diagnóstico registado.");
                      } finally {
                        setUpdating(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 text-white text-[11px] font-black uppercase tracking-wider disabled:opacity-40"
                  >
                    {order.diagnosisCompletedAt ? "Diag. Concluído" : "Concluir Diagnóstico"}
                  </button>
                  <button
                    type="button"
                    disabled={updating || Boolean(order.checkOutAt)}
                    onClick={async () => {
                      const nowIso = new Date().toISOString();
                      try {
                        setUpdating(true);
                        await onUpdate({ checkOutAt: nowIso });
                        await addLog("Check-out técnico registado na OS.");
                        toast.success("Check-out registado.");
                      } finally {
                        setUpdating(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-black uppercase tracking-wider disabled:opacity-40"
                  >
                    {order.checkOutAt ? "Check-out Feito" : "Registar Check-out"}
                  </button>
                </div>
              </div>

              {(order.checkInAt || order.diagnosisCompletedAt || order.checkOutAt) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                    <span className="block text-[10px] uppercase text-slate-400 font-bold">Check-in</span>
                    {order.checkInAt ? new Date(order.checkInAt).toLocaleString("pt-PT") : "—"}
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                    <span className="block text-[10px] uppercase text-slate-400 font-bold">Fim Diagnóstico</span>
                    {order.diagnosisCompletedAt ? new Date(order.diagnosisCompletedAt).toLocaleString("pt-PT") : "—"}
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                    <span className="block text-[10px] uppercase text-slate-400 font-bold">Check-out</span>
                    {order.checkOutAt ? new Date(order.checkOutAt).toLocaleString("pt-PT") : "—"}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1">
                <div className="md:col-span-1">
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Cumprimento Normas (1-5)
                  </label>
                  <select
                    value={procedureScoreDraft}
                    onChange={(e) => setProcedureScoreDraft(Number(e.target.value))}
                    disabled={isTecnico}
                    className="w-full p-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 tabular-nums"
                  >
                    <option value={0}>Não avaliado</option>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>{n} / 5</option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-1">
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Organização Relatório (1-5)
                  </label>
                  <select
                    value={reportScoreDraft}
                    onChange={(e) => setReportScoreDraft(Number(e.target.value))}
                    disabled={isTecnico}
                    className="w-full p-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 tabular-nums"
                  >
                    <option value={0}>Não avaliado</option>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>{n} / 5</option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-1 flex items-end">
                  <button
                    type="button"
                    disabled={updating}
                    onClick={async () => {
                      try {
                        setUpdating(true);
                        const patch: Record<string, any> = {
                          delayJustification: delayJustificationDraft.trim() || null,
                        };
                        if (!isTecnico) {
                          if (procedureScoreDraft > 0) patch.procedureComplianceScore = procedureScoreDraft;
                          if (reportScoreDraft > 0) patch.reportOrganizationScore = reportScoreDraft;
                        }
                        await onUpdate(patch);
                        await addLog("Registo de execução / qualidade técnica atualizado.");
                        toast.success("Registo de execução guardado.");
                      } finally {
                        setUpdating(false);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 dark:bg-slate-700 text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
                  >
                    Guardar Avaliação & Justificação
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                  Justificação de Atraso / Ocorrência Técnica
                </label>
                <input
                  type="text"
                  value={delayJustificationDraft}
                  onChange={(e) => setDelayJustificationDraft(e.target.value)}
                  placeholder="Ex: Aguardando importação de componente ou aprovação do cliente..."
                  className="w-full p-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-700 mt-4">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase flex items-center gap-2">
                <PackagePlus size={16} /> Peças Aplicadas
              </h4>

              {order.partsUsed && order.partsUsed.length > 0 && (
                <div className="space-y-2">
                  {order.partsUsed.map((p, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between items-center bg-slate-50 dark:bg-slate-700 p-2 rounded-lg text-sm"
                    >
                      <span className="text-slate-700 dark:text-slate-300 flex items-center gap-2">
                        <span>
                          {p.quantity}x {p.name}
                        </span>
                        {p.conditionClass && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-600 text-slate-600 dark:text-slate-200 uppercase font-bold">
                            {p.conditionClass}
                          </span>
                        )}
                      </span>
                      {!isTecnico && (
                        <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                          Kz {safeFmt(p.price * p.quantity)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Add part / request part form */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center">
                  <select
                    className="flex-1 min-w-[200px] p-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    value={selectedPartId}
                    onChange={(e) => setSelectedPartId(e.target.value)}
                  >
                    <option value="">-- Selecionar Peça do Stock --</option>
                    {stock.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} {isTecnico ? "" : `(Kz ${s.sellingPrice})`} - Disp: {s.quantity}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={partQty}
                    onChange={(e) => setPartQty(Number(e.target.value))}
                    className="w-20 p-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white tabular-nums"
                  />
                  {!isTecnico && (
                    <button
                      onClick={handleAddPart}
                      disabled={!selectedPartId || updating}
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
                    >
                      Adicionar
                    </button>
                  )}
                  {canRequestMaterial && (
                    <button
                      type="button"
                      onClick={handleRequestPartFromStock}
                      disabled={!selectedPartId || updating}
                      className="px-3.5 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Requisitar ao Armazém
                    </button>
                  )}
                </div>
                {canRequestMaterial && selectedPartId && (
                  <input
                    type="text"
                    value={requisitionNote}
                    onChange={(e) => setRequisitionNote(e.target.value)}
                    placeholder="Observação da requisição (opcional, ex: substituição placa fonte)"
                    className="w-full p-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                )}
              </div>

              {osRequisitions.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    Requisições ao Armazém ({osRequisitions.length})
                  </p>
                  {osRequisitions.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-700/60 tabular-nums"
                    >
                      <span>
                        <strong className="text-indigo-600 dark:text-indigo-400">
                          {req.requisitionNumber}
                        </strong>{" "}
                        • {req.quantityRequested}x {req.partName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          req.status === "dispatched"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                            : req.status === "pending"
                              ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                              : req.status === "rejected"
                                ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                                : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!isTecnico && (
              <div className="flex justify-between items-center pt-4 border-t border-slate-100 dark:border-slate-700">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  Total
                </span>
                <span className="text-xl font-black text-indigo-600 dark:text-indigo-400">
                  Kz {order.priceCharged || order.total || 0}
                </span>
              </div>
            )}
          </div>

          {canViewProfitability && (
            <OSProfitabilityPanel
              order={order}
              client={client}
              stock={stock}
              invoices={invoices}
              transactions={transactions}
              canEditCosts={canEditOSCosts}
              currentUserName={
                currentUserData?.name || auth.currentUser?.displayName || "Gestor"
              }
              currentUserId={auth.currentUser?.uid}
              onSaveFinancials={async (updates, logMessage) => {
                await onUpdate(updates);
                await addLog(logMessage);
              }}
            />
          )}

          {/* Imagens Section */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Camera size={18} /> Evidências
              </h3>
              <button
                disabled
                className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-500 px-3 py-1.5 rounded-lg flex items-center gap-2"
              >
                <UploadCloud size={14} /> Carregar
              </button>
            </div>
            {images.length === 0 &&
            (!order.photos || order.photos.length === 0) ? (
              <p className="text-xs text-slate-400 flex items-center justify-center p-6 border-2 border-dashed border-slate-100 dark:border-slate-700 rounded-xl">
                Nenhuma imagem carregada.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {order.photos &&
                  order.photos.map((img, i) => (
                    <img
                      key={`photo-${i}`}
                      src={img}
                      className="w-full h-24 object-cover rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                      alt="Evidência"
                      onClick={() => safeOpen(img, "_blank")}
                    />
                  ))}
                {images.map((img) => (
                  <img
                    key={img.id}
                    src={img.url}
                    className="w-full h-24 object-cover rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                    alt="Evidência"
                    onClick={() => safeOpen(img.url, "_blank")}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Timeline & Registo de Atividades */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col h-full max-h-[800px]">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
            <History size={18} /> Histórico e Atividades
          </h3>

          <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
            {logs.length === 0 ? (
              <p className="text-xs italic text-slate-400 text-center mt-10">
                Histórico limpo. A acompanhar a partir de agora.
              </p>
            ) : (
              logs.map((log) => (
                <div
                  key={log.id}
                  className="relative pl-4 border-l-2 border-indigo-100 dark:border-indigo-900/50"
                >
                  <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-indigo-500 ring-4 ring-white dark:ring-slate-800"></div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {new Date(log.createdAt).toLocaleString()}
                  </p>
                  <div className="bg-slate-50 dark:bg-slate-900/50 p-2.5 mt-1 rounded-lg border border-slate-100 dark:border-slate-700/50">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-tight">
                      {maskCurrencyText(log.action, isTecnico)}
                    </p>
                    {log.timeSpentInPreviousStatusMs !== undefined && log.timeSpentInPreviousStatusMs > 0 && (
                      <div className="mt-1.5 flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
                        <Clock size={12} />
                        <span>Tempo de permanência: {formatDuration(log.timeSpentInPreviousStatusMs)}</span>
                      </div>
                    )}
                    {log.materialsUsed && log.materialsUsed.length > 0 && (
                      <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Peças Aplicadas:</p>
                        <div className="flex flex-wrap gap-1">
                          {log.materialsUsed.map((m: any, idx: number) => (
                            <span key={idx} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900/30">
                              {m.quantity}x {m.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1 uppercase font-bold">{log.userName}</p>
                </div>
              ))
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700 flex flex-col gap-3">
             <div className="flex gap-2">
                <select 
                  value={activityType} 
                  onChange={e => setActivityType(e.target.value)} 
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs px-3 py-2 outline-none focus:border-indigo-500"
                >
                  <option value="Observação">Observação</option>
                  <option value="Diagnóstico">Diagnóstico Local</option>
                  <option value="Teste">Teste Realizado</option>
                  <option value="Reporte de Peça">Aviso de Peça</option>
                </select>
             </div>
             <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Detalhes da atividade..."
                  className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm px-4 focus:ring-2 focus:ring-indigo-500 outline-none"
                  value={activityDetails}
                  onChange={(e) => setActivityDetails(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && submitManualLog()}
                  disabled={updating}
                />
                <button
                  onClick={submitManualLog}
                  disabled={updating || !activityDetails.trim()}
                  className="p-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                  title="Registar Atividade"
                >
                  <Save size={18} />
                </button>
             </div>
          </div>
        </div>
      </div>

      {/* WhatsApp Flow Modal */}
      {showWhatsAppModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-800 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-700/60 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between bg-emerald-50/50 dark:bg-emerald-950/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#25D366]/10 flex items-center justify-center text-[#25D366]">
                  <MessageCircle size={22} className="fill-[#25D366]/20" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                    WhatsApp Communication Flow
                  </h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                    Selecione ou edite a mensagem antes de enviar
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowWhatsAppModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl transition-all"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                  1. Modelos Rápidos de Mensagem
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      const statusLabel = STATUS_PIPELINE.find((s) => s.id === currentPipelineStatus)?.label || "Em Aberto";
                      setWhatsAppMessage(`*Actualização de Serviço - Ama Tec*\n\nOlá ${client.name || 'Cliente'},\nO seu equipamento *${order.equipmentType} (${order.brand} ${order.model})* encontra-se no estado: *${statusLabel}*.\n\nCaso tenha alguma dúvida, contacte-nos.`);
                    }}
                    className="p-3 text-left border border-slate-200 dark:border-slate-700 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-all"
                  >
                    <p className="text-[10px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-tight">Estado da OS</p>
                    <p className="text-[10px] text-slate-400 mt-1 truncate">Olá, o seu equipamento encontra-se no estado...</p>
                  </button>

                  <button
                    onClick={() => {
                      setWhatsAppMessage(`*Pedido de Aprovação de Orçamento - Ama Tec*\n\nOlá ${client.name || 'Cliente'},\nTemos o diagnóstico pronto para o seu equipamento *${order.equipmentType} (${order.brand} ${order.model})*.\n\n*Valor Total do Serviço:* Kz ${(order.total || 0).toLocaleString()}\n\nPor favor, confirme se autoriza a reparação para prosseguirmos.`);
                    }}
                    className="p-3 text-left border border-slate-200 dark:border-slate-700 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-all"
                  >
                    <p className="text-[10px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-tight">Pedido de Orçamento</p>
                    <p className="text-[10px] text-slate-400 mt-1 truncate">Temos o diagnóstico pronto, valor total...</p>
                  </button>

                  <button
                    onClick={() => {
                      setWhatsAppMessage(`*Aviso de Conclusão de Serviço - Ama Tec*\n\nOlá ${client.name || 'Cliente'},\nBoas notícias! A reparação do seu equipamento *${order.equipmentType} (${order.brand} ${order.model})* foi concluída com sucesso e encontra-se pronto para levantamento.\n\n*Valor a Liquidar:* Kz ${(order.total || 0).toLocaleString()}\n\nEstamos abertos das 8h às 18h. Até breve!`);
                    }}
                    className="p-3 text-left border border-slate-200 dark:border-slate-700 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-all"
                  >
                    <p className="text-[10px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-tight">Pronto p/ Levantamento</p>
                    <p className="text-[10px] text-slate-400 mt-1 truncate">A reparação do seu equipamento foi concluída...</p>
                  </button>

                  <button
                    onClick={() => {
                      setWhatsAppMessage(`*Agradecimento & Questionário - Ama Tec*\n\nOlá ${client.name || 'Cliente'},\nAgradecemos a preferência na assistência do seu *${order.equipmentType}*.\n\nGostaria de classificar o nosso serviço? A sua opinião é muito importante para nós!\n\nObrigado,\nA Equipa Ama Tec.`);
                    }}
                    className="p-3 text-left border border-slate-200 dark:border-slate-700 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-all"
                  >
                    <p className="text-[10px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-tight">Pós-Venda / FeedBack</p>
                    <p className="text-[10px] text-slate-400 mt-1 truncate">Agradecemos a preferência na assistência...</p>
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                  2. Conteúdo Personalizado da Mensagem
                </label>
                <textarea
                  value={whatsAppMessage}
                  onChange={(e) => setWhatsAppMessage(e.target.value)}
                  className="w-full h-28 px-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-medium outline-none focus:border-[#25D366] transition-colors resize-none text-slate-800 dark:text-slate-200"
                />
              </div>

              <div className="bg-slate-50 dark:bg-slate-900/60 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText size={16} className="text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Anexar Documento PDF
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={attachDoc}
                      onChange={(e) => setAttachDoc(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-emerald-500"></div>
                  </label>
                </div>

                {attachDoc && (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setDocChoice("os")}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                        docChoice === "os"
                          ? "bg-indigo-50 border-indigo-500 text-indigo-700 dark:bg-indigo-950/40 dark:border-indigo-500 dark:text-indigo-300 shadow-sm"
                          : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      Guia da OS (Recomendado)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocChoice("report")}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                        docChoice === "report"
                          ? "bg-indigo-50 border-indigo-500 text-indigo-700 dark:bg-indigo-950/40 dark:border-indigo-500 dark:text-indigo-300 shadow-sm"
                          : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      Relatório Técnico
                    </button>
                  </div>
                )}
                <p className="text-[10px] text-slate-400 leading-tight">
                  {attachDoc
                    ? "O documento PDF será descarregado automaticamente e o WhatsApp abrirá diretamente na conversa deste cliente com o texto preenchido."
                    : "Apenas o texto da notificação será enviado diretamente para a conversa do cliente no WhatsApp."}
                </p>
              </div>
            </div>

            <div className="p-6 bg-slate-50 dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Destinatário Registado</span>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {client.name} ({client.whatsapp || client.phone || "Sem contacto"})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  disabled={sendingWhatsApp}
                  onClick={async () => {
                    const phoneToUse = client.whatsapp || client.phone || "";
                    const cleanPhone = phoneToUse.replace(/\D/g, "");
                    if (!cleanPhone) {
                      toast.warning("Cliente sem contacto de WhatsApp/Telefone registado.");
                      return;
                    }
                    const formattedPhone = cleanPhone.startsWith("244") ? cleanPhone : `244${cleanPhone}`;

                    if (attachDoc) {
                      setSendingWhatsApp(true);
                      try {
                        let company = companyInfo;
                        if (!company) {
                          const companyDoc = await getDoc(doc(db, "companies", "amatec"));
                          if (companyDoc.exists()) company = companyDoc.data() as CompanyInfo;
                        }

                        let blob: Blob | null = null;
                        let docTitle = "";
                        let docFilename = "";

                        const sanitizedId = (order.osNumber || order.id).replace(/[\/\\?%*:|"<>]/g, '_');
                        if (docChoice === "report") {
                          blob = await handleDownloadTechnicalReportPDF(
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
                            } as any,
                            company || ({} as any),
                            "blob",
                          );
                          docTitle = `Relatório Técnico OS ${order.osNumber || order.id}`;
                          docFilename = `Relatorio_OS_${sanitizedId}.pdf`;
                        } else {
                          blob = await handleDownloadServiceOrderPDF(
                            order,
                            client,
                            company || ({} as any),
                            "blob",
                            isTecnico,
                          );
                          docTitle = `Guia OS ${order.osNumber || order.id}`;
                          docFilename = `OS_${sanitizedId}.pdf`;
                        }

                        if (blob) {
                          await shareOrSendDocumentWithPDF({
                            title: docTitle,
                            filename: docFilename,
                            message: whatsAppMessage,
                            phone: formattedPhone,
                            pdfBlob: blob,
                          });
                          setShowWhatsAppModal(false);
                          return;
                        }
                      } catch (err) {
                        console.error("Erro ao processar envio com PDF:", err);
                      } finally {
                        setSendingWhatsApp(false);
                      }
                    }

                    safeOpen(`https://wa.me/${formattedPhone}?text=${encodeURIComponent(whatsAppMessage)}`, "_blank");
                    setShowWhatsAppModal(false);
                  }}
                  className="flex items-center gap-2 px-5 py-3 bg-[#25D366] text-white font-black text-xs uppercase tracking-widest rounded-2xl hover:bg-[#20ba56] active:scale-95 disabled:opacity-50 transition-all shadow-lg shadow-[#25D366]/20"
                >
                  <MessageCircle size={16} /> {sendingWhatsApp ? "A preparar..." : "Abrir WhatsApp do Cliente"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
