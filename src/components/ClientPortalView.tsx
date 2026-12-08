import React, { useState, useEffect, useRef } from "react";
import { safeFmt } from "../lib/utils";
import { extractOSFromUrl, generatePortalSearchVariants, matchesPortalRecord } from "../lib/portalUtils";
import { motion, AnimatePresence } from "motion/react";
import {
  Search, ArrowLeft, Package, User, CheckCircle2, Clock, AlertTriangle, ArrowRight,
  MapPin, Calendar, DollarSign, XCircle, FileText, Settings, Mail, Phone, Check, Activity, ShieldCheck, Map, History,
  Upload, Copy, CreditCard, Download, CheckCircle, Send, FileCheck, Home, Wrench, ShoppingBag, MessageSquare, Layers, Eye, EyeOff, Sparkles
} from "lucide-react";
import { db, auth } from "../firebase";
import { signInWithCustomToken } from "firebase/auth";
import { collection, query, where, getDocs, doc, getDoc, updateDoc, addDoc, serverTimestamp, limit, onSnapshot, orderBy } from "firebase/firestore";
import { toast } from "sonner";
import { Logo } from "./Logo";
import { TermsOfServiceModal } from "./TermsOfServiceModal";
import { ServiceOrder, Client, ServiceSchedule, Employee, AuditLog } from "../types";
import { useAuth } from "../contexts/AuthContext";
import { NotificationBell } from "./portal/NotificationBell";
import { ServiceRequestForm } from "./portal/ServiceRequestForm";
import { EquipmentPurchaseForm } from "./portal/EquipmentPurchaseForm";
import { SupportTicketsView } from "./portal/SupportTicketsView";
import { MyServicesView } from "./portal/MyServicesView";
import { ClientDashboard, ClientDashboardSkeleton } from "./portal/ClientDashboard";
import { RepairedEquipmentCatalogView } from "./portal/RepairedEquipmentCatalogView";
import { EquipmentAdviceSection } from "./portal/EquipmentAdviceSection";
import { RateTechniciansPanel } from "./reviews/RateTechniciansPanel";
import { AssignedTechniciansReputation } from "./reviews/AssignedTechniciansReputation";
import {
  buildSanitizedPortalScheduleView,
  extractLuandaDateAndTime,
  getInitials,
  getScheduleStatusMeta,
  LOCATION_TYPE_LABELS,
} from "../lib/schedulingUtils";

/** Estados de OS em que o cliente pode avaliar (espelha COMPLETED_OS_STATUSES no servidor). */
const REVIEWABLE_OS_STATUSES = ["concluido", "pronto", "entrega", "entregue"];

const CURRENT_TERMS_VERSION = "1.0";

export function normalizePhoneDigits(phone: string): string {
  if (!phone) return "";
  return phone.replace(/\D/g, "");
}

export function extractLast4Digits(phone: string): string {
  const digits = normalizePhoneDigits(phone);
  return digits.length >= 4 ? digits.slice(-4) : digits;
}

export function maskPhoneNumber(phone: string): string {
  if (!phone) return "Não cadastrado";
  const digits = normalizePhoneDigits(phone);
  if (digits.length < 4) return "****";
  const last4 = digits.slice(-4);
  if (digits.length <= 6) {
    return `*** ${last4}`;
  }
  const prefix = phone.startsWith("+") 
    ? phone.slice(0, Math.min(8, phone.length - 4))
    : digits.slice(0, Math.max(0, digits.length - 6));
  return `${prefix} *** ${last4}`;
}

export interface ClientPortalViewProps {
  onBack: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  loading?: boolean;
}

export function ClientPortalSkeleton({ onBack }: { onBack?: () => void }) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors pb-20">
      <div className="bg-white dark:bg-[#161c28] border-b border-slate-100 dark:border-slate-800 shadow-sm sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              type="button"
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 transition-colors"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="w-28 h-8 rounded-lg bg-slate-200 dark:bg-slate-800 skeleton-shimmer" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 skeleton-shimmer" />
            <div className="hidden sm:block h-4 w-36 bg-slate-100 dark:bg-slate-800 rounded skeleton-shimmer" />
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 mt-6 space-y-6">
        <ClientDashboardSkeleton />

        {/* OS Quick Lookup Box Skeleton */}
        <div className="max-w-lg mx-auto bg-white dark:bg-slate-900 p-6 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800 text-center space-y-3">
          <div className="w-12 h-12 bg-cyan-50 dark:bg-cyan-950 rounded-2xl mx-auto skeleton-shimmer" />
          <div className="h-5 w-56 bg-slate-200 dark:bg-slate-700 rounded mx-auto skeleton-shimmer" />
          <div className="h-3 w-72 max-w-full bg-slate-100 dark:bg-slate-700/60 rounded mx-auto skeleton-shimmer" />
          <div className="space-y-3 pt-2">
            <div className="h-12 w-full bg-slate-50 dark:bg-[#0f1520] rounded-xl border border-slate-200 dark:border-slate-700 skeleton-shimmer" />
            <div className="h-11 w-full bg-cyan-600/30 rounded-xl skeleton-shimmer" />
          </div>
        </div>
      </div>
    </div>
  );
}

export const PortalSkeleton = ClientPortalSkeleton;

export function ClientPortalView({ onBack, darkMode, onToggleDarkMode, loading: propsLoading }: ClientPortalViewProps) {
  const { currentUserData, authLoading, isClientPortalSession } = useAuth();
  const hasStaffRole = Boolean(
    !isClientPortalSession &&
      currentUserData &&
      (currentUserData.isSuperAdmin ||
        ["admin", "gerente", "tecnico", "vendedor", "financeiro", "caixa", "rh", "atendente", "gestor"].includes(
          currentUserData.role
        ))
  );

  const [osNumber, setOsNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const lastSearchedUrlOsRef = useRef<string>("");
  const [pendingPinVerification, setPendingPinVerification] = useState<{
    term: string;
    osNumber: string;
    type: "order" | "schedule";
    id: string;
    maskedPhone: string;
    clientName: string;
  } | null>(null);
  
  // Navigation active tab for Portal 2.0
  const [activeTab, setActiveTab] = useState<"dashboard" | "pedidos_servico" | "comprar_equipamento" | "opiniao_tecnica" | "meus_servicos" | "ajuda" | "catalogo" | "os_detalhe">("dashboard");
  const [clientActiveOrders, setClientActiveOrders] = useState<ServiceOrder[]>([]);
  const [clientSchedules, setClientSchedules] = useState<ServiceSchedule[]>([]);

  const [scheduleData, setScheduleData] = useState<ServiceSchedule | null>(null);
  const [orderData, setOrderData] = useState<ServiceOrder | null>(null);
  const [clientData, setClientData] = useState<Client | null>(null);
  const [technicianData, setTechnicianData] = useState<Employee | null>(null);
  const [reviewRefreshKey, setReviewRefreshKey] = useState(0);
  const [historyLogs, setHistoryLogs] = useState<{ id: string; timestamp: string; details: string; }[]>([]);
  const [companySettings, setCompanySettings] = useState<any | null>(null);

  // PIN Visibility Masking States
  const [showAccessPin, setShowAccessPin] = useState(false);
  const [showPhoneConfirmPin, setShowPhoneConfirmPin] = useState(false);

  // Schedule Reschedule / Cancel request states
  const [verifiedPinForSession, setVerifiedPinForSession] = useState<string>("");
  const [portalRequestModal, setPortalRequestModal] = useState<"reschedule" | "cancel" | null>(null);
  const [portalReqDate, setPortalReqDate] = useState("");
  const [portalReqTime, setPortalReqTime] = useState("09:00");
  const [portalReqReason, setPortalReqReason] = useState("");
  const [submittingPortalReq, setSubmittingPortalReq] = useState(false);

  // Active user / client ID
  const authenticatedClientId = isClientPortalSession
    ? (auth.currentUser?.uid || clientData?.id || "")
    : (clientData?.id || (!hasStaffRole ? auth.currentUser?.uid : "") || "");

  // Auto load active OS and schedules for client when authenticated
  useEffect(() => {
    if (!authenticatedClientId) return;
    const qOrders = query(collection(db, "serviceOrders"), where("clientId", "==", authenticatedClientId));
    const unsubOrders = onSnapshot(qOrders, (snap) => {
      const list: ServiceOrder[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() } as ServiceOrder));
      list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      setClientActiveOrders(list.filter((o) => o.status !== "entrega" && o.status !== "entregue"));
    }, (err) => console.warn("Error fetching client active orders:", err));

    const qSchedules = query(collection(db, "serviceSchedules"), where("clientId", "==", authenticatedClientId));
    const unsubSchedules = onSnapshot(qSchedules, (snap) => {
      const list: ServiceSchedule[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() } as ServiceSchedule));
      setClientSchedules(list.filter((s) => s.status !== "converted" && s.status !== "cancelled"));
    }, (err) => console.warn("Error fetching client schedules:", err));

    return () => {
      unsubOrders();
      unsubSchedules();
    };
  }, [authenticatedClientId]);

  const [showTermsModal, setShowTermsModal] = useState(false);

  useEffect(() => {
    if (clientData) {
      if (!clientData.has_accepted_terms || clientData.last_terms_version !== CURRENT_TERMS_VERSION) {
        setShowTermsModal(true);
      }
    }
  }, [clientData]);

  // Form states for confirmation
  const [confirmName, setConfirmName] = useState("");
  const [confirmPhone, setConfirmPhone] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [confirmAddress, setConfirmAddress] = useState("");
  const [confirmDefect, setConfirmDefect] = useState("");
  const [confirmObs, setConfirmObs] = useState("");

  const [isNegotiating, setIsNegotiating] = useState(false);
  const [negotiationValue, setNegotiationValue] = useState("");
  const [negotiationReason, setNegotiationReason] = useState("");
  const [negotiationError, setNegotiationError] = useState("");

  // Payment Proof states
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null);
  const [paymentProofBase64, setPaymentProofBase64] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<string>("transferencia");
  const [paymentAmountInput, setPaymentAmountInput] = useState("");
  const [paymentDateInput, setPaymentDateInput] = useState(new Date().toISOString().split("T")[0]);
  const [transactionRefInput, setTransactionRefInput] = useState("");
  const [paymentNotesInput, setPaymentNotesInput] = useState("");
  const [paymentProofError, setPaymentProofError] = useState("");
  const [copiedIban, setCopiedIban] = useState(false);
  const [copiedExpress, setCopiedExpress] = useState(false);
  const [isSubmittingProof, setIsSubmittingProof] = useState(false);

  const [phoneConfirmationAction, setPhoneConfirmationAction] = useState<{
    type: "confirm_schedule" | "approve_budget" | "reject_budget" | "negotiate" | "payment_proof";
    args?: any;
  } | null>(null);
  const [phoneDigits, setPhoneDigits] = useState("");
  const [phoneDigitsError, setPhoneDigitsError] = useState("");

  // Portal Security Phone Verification states
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [isLockedOut, setIsLockedOut] = useState(false);
  const [accessPhoneDigits, setAccessPhoneDigits] = useState("");
  const [accessPhoneError, setAccessPhoneError] = useState("");

  const handleVerifyPortalAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLockedOut) {
      setAccessPhoneError("Limite de tentativas excedido. Por favor tente mais tarde.");
      return;
    }
    if (!accessPhoneDigits.trim() || accessPhoneDigits.length !== 4 || !/^\d+$/.test(accessPhoneDigits)) {
      setAccessPhoneError("Por favor, introduza exatamente os 4 últimos dígitos.");
      return;
    }

    // 1. Fluxo Server-Side Seguro (quando localizado via /api/portal/lookup-schedule com requiresPin)
    if (pendingPinVerification) {
      try {
        setLoading(true);
        setAccessPhoneError("");

        const resp = await fetch("/api/portal/lookup-schedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            term: pendingPinVerification.term,
            pinDigits: accessPhoneDigits.trim(),
          }),
        });
        const lookupResult = await resp.json().catch(() => ({}));

        if (resp.status === 429) {
          setIsLockedOut(true);
          setAccessPhoneError(lookupResult?.error || "Tentativas excessivas. Tente mais tarde.");
          return;
        }

        if (!resp.ok) {
          setAccessPhoneError(lookupResult?.error || "Não foi possível validar o acesso. Tente novamente.");
          return;
        }

        if (lookupResult?.requiresPin || !lookupResult?.record) {
          const next = failedAttempts + 1;
          setFailedAttempts(next);
          if (next >= 5) {
            setIsLockedOut(true);
            setAccessPhoneError("Limite de tentativas de validação excedido. Por favor, tente mais tarde ou contacte o suporte.");
          } else {
            setAccessPhoneError("Os 4 dígitos introduzidos não coincidem com o número de telemóvel registado.");
          }
          return;
        }

        const record = lookupResult.record;
        const recordType: "order" | "schedule" = lookupResult.type === "order" ? "order" : "schedule";

        // Autenticar sessão Firebase Portal Client via Custom Token (permite aprovar orçamento, termos, comprovativos e notificações)
        let tokenClientId: string | undefined;
        try {
          const tokenResp = await fetch("/api/portal/generate-token", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              osCode: record.osNumber || record.id || pendingPinVerification.term,
              pinDigits: accessPhoneDigits.trim(),
            }),
          });
          if (tokenResp.ok) {
            const tokenData = await tokenResp.json().catch(() => ({}));
            if (tokenData?.clientId) {
              tokenClientId = tokenData.clientId;
            }
            if (tokenData?.success && tokenData?.token) {
              await signInWithCustomToken(auth, tokenData.token);
              await fetchCompanyInfo();
            }
          }
        } catch (tokenErr) {
          console.warn("[ClientPortalView] Custom token auth optional fallback:", tokenErr);
        }

        const osKey = record.osNumber || record.id || pendingPinVerification.osNumber;
        if (osKey) {
          sessionStorage.setItem(`verified_os_${osKey}`, "true");
        }

        const resolvedClientId = record.clientId || tokenClientId || "";

        if (recordType === "order") {
          const loadedOrder = (resolvedClientId && !record.clientId
            ? { ...record, clientId: resolvedClientId }
            : record) as ServiceOrder;
          setOrderData(loadedOrder);
          setScheduleData(null);
          if (resolvedClientId && auth.currentUser) {
            await fetchClientDetails(resolvedClientId);
          }
          if (loadedOrder.technician) {
            await fetchTechnician(loadedOrder.technician);
          }
          if (auth.currentUser) {
            await fetchLogs(loadedOrder.id, loadedOrder.osNumber || "");
          }
        } else {
          const loadedSchedule = (resolvedClientId && !record.clientId
            ? { ...record, clientId: resolvedClientId }
            : record) as ServiceSchedule;
          setScheduleData(loadedSchedule);
          setOrderData(null);
          if (resolvedClientId && auth.currentUser) {
            await fetchClientDetails(resolvedClientId);
          }
          setConfirmDefect(loadedSchedule.defect || "");
          setConfirmObs(loadedSchedule.observations || "");
          setConfirmName(loadedSchedule.clientName || "");
          setConfirmPhone(loadedSchedule.clientPhone || (loadedSchedule as any).phone || "");
        }

        setPendingPinVerification(null);
        setVerifiedPinForSession(accessPhoneDigits.trim());
        setIsPhoneVerified(true);
        setFailedAttempts(0);
        setAccessPhoneError("");
      } catch (err: any) {
        console.error("[ClientPortalView] PIN verification error:", err);
        setAccessPhoneError("Erro ao comunicar com o servidor. Tente novamente.");
      } finally {
        setLoading(false);
      }
      return;
    }

    // 2. Fluxo Local (quando o registo já foi carregado em sessão autenticada)
    const phonesToCheck = [
      clientData?.phone,
      clientData?.whatsapp,
      (orderData as any)?.clientPhone,
      (orderData as any)?.clientWhatsapp,
      (orderData as any)?.phone,
      (orderData as any)?.whatsapp,
      (scheduleData as any)?.clientPhone,
      (scheduleData as any)?.clientWhatsapp,
      (scheduleData as any)?.phone,
      (scheduleData as any)?.whatsapp,
      (scheduleData as any)?.contactPhone,
      (scheduleData as any)?.telefone,
    ].filter(Boolean) as string[];

    let matched = false;
    for (const p of phonesToCheck) {
      const last4 = extractLast4Digits(p);
      if (last4 && accessPhoneDigits === last4) {
        matched = true;
        break;
      }
    }

    // Also allow direct match if client is already authenticated
    if (!matched && auth.currentUser) {
      matched = true;
    }

    if (matched) {
      setIsPhoneVerified(true);
      const osKey = orderData?.osNumber || orderData?.id || scheduleData?.osNumber || scheduleData?.id;
      if (osKey) {
        sessionStorage.setItem(`verified_os_${osKey}`, "true");
      }
      setFailedAttempts(0);
      setAccessPhoneError("");
    } else {
      const next = failedAttempts + 1;
      setFailedAttempts(next);
      if (next >= 5) {
        setIsLockedOut(true);
        setAccessPhoneError("Limite de tentativas de validação excedido. Por favor, tente mais tarde ou contacte o suporte.");
      } else {
        setAccessPhoneError("Os 4 dígitos introduzidos não coincidem com o número de telemóvel registado.");
      }
    }
  };

  const termsAccepted = clientData?.has_accepted_terms && clientData?.last_terms_version === CURRENT_TERMS_VERSION;

  const translateStatus = (status: string) => {
    switch (status) {
      case "aberto": return "Aberto/Recebido";
      case "orcamento": return "Em Diagnóstico";
      case "aguardando_aprovacao": return "Aguardando Aprovação";
      case "aprovado": return "Orçamento Aprovado";
      case "aguardando_peca": return "Aguardando Peça";
      case "reparacao": return "Em Reparação";
      case "restrito": return "Em Testes Finais";
      case "concluido": return "Concluído / Pronto";
      case "entrega": return "Entregue e Finalizado";
      case "sem_reparacao": return "Sem Reparação";
      case "garantia": return "Retorno (Garantia)";
      default:
        return getScheduleStatusMeta(status).portalLabel || status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "aberto":
        return "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300";
      case "orcamento":
      case "aguardando_aprovacao":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400";
      case "aguardando_peca":
        return "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400";
      case "reparacao":
      case "restrito":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
      case "concluido":
      case "aprovado":
      case "entrega":
        return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400";
      case "sem_reparacao":
        return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
      default:
        return getScheduleStatusMeta(status).badgeClass;
    }
  };

  useEffect(() => {
    if (authLoading) return;
    const osParam = extractOSFromUrl();
    if (osParam && (osParam !== lastSearchedUrlOsRef.current || (hasStaffRole && !orderData && !scheduleData))) {
      lastSearchedUrlOsRef.current = osParam;
      setOsNumber(osParam);
      handleSearchQuery(osParam);
    }
  }, [authLoading, hasStaffRole]);

  useEffect(() => {
    const handleRouteSync = () => {
      const newOs = extractOSFromUrl();
      if (newOs && newOs !== lastSearchedUrlOsRef.current) {
        lastSearchedUrlOsRef.current = newOs;
        setOsNumber(newOs);
        handleSearchQuery(newOs);
      } else if (!newOs) {
        lastSearchedUrlOsRef.current = "";
      }
    };

    window.addEventListener("hashchange", handleRouteSync);
    window.addEventListener("popstate", handleRouteSync);
    return () => {
      window.removeEventListener("hashchange", handleRouteSync);
      window.removeEventListener("popstate", handleRouteSync);
    };
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!osNumber.trim()) return;
    const normalized = osNumber.trim();
    lastSearchedUrlOsRef.current = normalized;

    // Update URL to allow easy sharing (preserving slashes inside OS codes)
    const encodedPath = normalized
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    window.history.pushState({}, "", `/portal-cliente/${encodedPath}`);

    handleSearchQuery(normalized);
  };

  const fetchClientDetails = async (clientId: string) => {
    try {
      const cSnap = await getDoc(doc(db, "clients", clientId));
      if (cSnap.exists()) {
        const cData = { id: cSnap.id, ...cSnap.data() } as Client;
        setClientData(cData);
        setConfirmName(cData.name || "");
        setConfirmPhone(cData.phone || cData.whatsapp || "");
        setConfirmEmail(cData.email || "");
        setConfirmAddress(`${cData.address || ""} ${cData.city || ""} ${cData.province || ""}`.trim());
      }
    } catch (e) {
      console.error("Erro buscar cliente", e);
    }
  };

  const fetchTechnician = async (techName: string) => {
    if (!hasStaffRole) {
      setTechnicianData({ id: "tech", name: techName, role: "Técnico Especialista" } as Employee);
      return;
    }
    try {
      const q = query(collection(db, "employees"), where("name", "==", techName));
      const snap = await getDocs(q);
      if (!snap.empty) {
        setTechnicianData({ id: snap.docs[0].id, ...snap.docs[0].data() } as Employee);
      } else {
        setTechnicianData({ id: "dummy", name: techName, role: "Técnico Especialista" } as Employee);
      }
    } catch (e) {
      console.error("Erro buscar tecnico", e);
      setTechnicianData({ id: "dummy", name: techName, role: "Técnico Especialista" } as Employee);
    }
  };

  const fetchLogs = async (targetId: string, targetOs: string) => {
    if (!hasStaffRole && !auth.currentUser) {
      setHistoryLogs([]);
      return;
    }
    try {
      const q = hasStaffRole
        ? query(collection(db, "serviceLogs"), where("serviceOrderId", "==", targetId))
        : query(
            collection(db, "serviceLogs"),
            where("serviceOrderId", "==", targetId),
            where("clientId", "==", auth.currentUser!.uid)
          );
      const snap = await getDocs(q);
      const logs = snap.docs.map(d => {
        const data = d.data();
        return {
          id: d.id,
          timestamp: data.createdAt || new Date().toISOString(),
          details: data.action || ""
        };
      });
      logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setHistoryLogs(logs);
    } catch(e) {
      console.error("Erro buscar logs", e);
    }
  };

  const fetchCompanyInfo = async () => {
    if (!auth.currentUser) return;
    try {
      const docSnap = await getDoc(doc(db, "companies", "amatec"));
      if (docSnap.exists()) {
        setCompanySettings(docSnap.data());
      }
    } catch (e) {
      console.error("Erro buscar companyInfo", e);
    }
  };

  const handleSearchQuery = async (queryTerm: string) => {
    setError("");
    setLoading(true);
    setOrderData(null);
    setScheduleData(null);
    setClientData(null);
    setTechnicianData(null);
    setHistoryLogs([]);
    setPendingPinVerification(null);

    if (auth.currentUser) {
      await fetchCompanyInfo();
    }

    try {
      const searchVariants = generatePortalSearchVariants(queryTerm);
      let foundOrder: ServiceOrder | null = null;
      let foundSchedule: ServiceSchedule | null = null;
      const currentAuthUid = auth.currentUser?.uid || "";

      // 1-3. Consulta direta Firestore quando existe sessão autenticada (Staff ou Cliente autenticado via Custom Token)
      if (hasStaffRole) {
        const chunkArray = <T,>(items: T[], size: number): T[][] => {
          const out: T[][] = [];
          for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
          return out;
        };

        const uniqueVariants = Array.from(new Set(searchVariants.map((v) => v.trim()).filter(Boolean)));
        const variantBatches = chunkArray(uniqueVariants, 30);

        const queryCollectionInBatches = async (
          colName: "serviceOrders" | "serviceSchedules" | "bookings",
          fields: string[]
        ): Promise<Record<string, any> | null> => {
          for (const field of fields) {
            for (const batch of variantBatches) {
              try {
                const qBatch = query(collection(db, colName), where(field, "in", batch), limit(1));
                const snap = await getDocs(qBatch);
                if (!snap.empty) {
                  return { id: snap.docs[0].id, ...snap.docs[0].data() };
                }
              } catch {
                for (const v of batch) {
                  try {
                    const qSingle = query(collection(db, colName), where(field, "==", v), limit(1));
                    const snapSingle = await getDocs(qSingle);
                    if (!snapSingle.empty) {
                      return { id: snapSingle.docs[0].id, ...snapSingle.docs[0].data() };
                    }
                  } catch (e) {
                    console.warn(`Search variant check error in ${colName}:`, e);
                  }
                }
              }
            }
          }
          for (const v of uniqueVariants.filter((item) => !item.includes("/")).slice(0, 6)) {
            try {
              const docSnap = await getDoc(doc(db, colName, v));
              if (docSnap.exists()) {
                return { id: docSnap.id, ...docSnap.data() };
              }
            } catch (e) {
              console.warn(`Direct doc lookup error in ${colName}:`, e);
            }
          }
          return null;
        };

        const directOs = await queryCollectionInBatches("serviceOrders", [
          "osNumber",
          "scheduleNumber",
          "serviceOrderNumber",
          "accessCode",
          "secureToken",
        ]);
        if (directOs) {
          foundOrder = directOs as ServiceOrder;
        }

        if (!foundOrder) {
          const directSched = await queryCollectionInBatches("serviceSchedules", [
            "scheduleNumber",
            "osNumber",
            "serviceOrderNumber",
            "accessCode",
            "secureToken",
          ]);
          if (directSched) {
            foundSchedule = directSched as ServiceSchedule;
          }
        }

        if (!foundOrder && !foundSchedule) {
          const directBook = await queryCollectionInBatches("bookings", [
            "bookingNumber",
            "osNumber",
            "accessCode",
          ]);
          if (directBook) {
            foundSchedule = {
              ...directBook,
              id: directBook.id,
              osNumber: directBook.osNumber || directBook.bookingNumber || `BK-${directBook.id.substring(0, 6).toUpperCase()}`,
              clientId: directBook.clientId || "",
              clientName: directBook.clientName || directBook.name || "Cliente",
              clientPhone: directBook.clientPhone || directBook.phone || directBook.whatsapp || "",
              device: directBook.device || directBook.equipment || directBook.serviceType || "Equipamento",
              defect: directBook.defect || directBook.description || directBook.notes || "Agendamento Online",
              observations: directBook.observations || "",
              scheduledDate: directBook.scheduledDate || directBook.date || new Date().toISOString(),
              status: directBook.status || "pending",
              accessCode: directBook.accessCode || "",
            } as ServiceSchedule;
          }
        }

        // Staff fallback scan direto no Firestore (não bloqueia por falhas do Admin SDK em pré-visualização)
        if (!foundOrder && !foundSchedule && queryTerm.trim()) {
          const scanStaffCollection = async (
            colName: "serviceOrders" | "serviceSchedules" | "bookings",
            maxDocs: number
          ): Promise<Record<string, any> | null> => {
            try {
              let snap;
              let ranUnorderedFallback = false;
              try {
                snap = await getDocs(query(collection(db, colName), orderBy("createdAt", "desc"), limit(maxDocs)));
              } catch {
                snap = await getDocs(query(collection(db, colName), limit(maxDocs)));
                ranUnorderedFallback = true;
              }
              for (const docSnap of snap.docs) {
                const candidate = { id: docSnap.id, ...docSnap.data() };
                if (matchesPortalRecord(candidate, queryTerm, searchVariants)) {
                  return candidate;
                }
              }
              // Fallback sem orderBy("createdAt") para documentos antigos que não possuem o campo createdAt
              if (!ranUnorderedFallback) {
                const unorderedSnap = await getDocs(query(collection(db, colName), limit(maxDocs)));
                for (const docSnap of unorderedSnap.docs) {
                  const candidate = { id: docSnap.id, ...docSnap.data() };
                  if (matchesPortalRecord(candidate, queryTerm, searchVariants)) {
                    return candidate;
                  }
                }
              }
            } catch (e) {
              console.warn(`Staff fallback scan failed in ${colName}:`, e);
            }
            return null;
          };

          const scannedOs = await scanStaffCollection("serviceOrders", 250);
          if (scannedOs) {
            foundOrder = scannedOs as ServiceOrder;
          } else {
            const scannedSched = await scanStaffCollection("serviceSchedules", 150);
            if (scannedSched) {
              foundSchedule = scannedSched as ServiceSchedule;
            } else {
              const scannedBook = await scanStaffCollection("bookings", 150);
              if (scannedBook) {
                foundSchedule = {
                  ...scannedBook,
                  id: scannedBook.id,
                  osNumber: scannedBook.osNumber || scannedBook.bookingNumber || `BK-${scannedBook.id.substring(0, 6).toUpperCase()}`,
                  clientId: scannedBook.clientId || "",
                  clientName: scannedBook.clientName || scannedBook.name || "Cliente",
                  clientPhone: scannedBook.clientPhone || scannedBook.phone || scannedBook.whatsapp || "",
                  device: scannedBook.device || scannedBook.equipment || scannedBook.serviceType || "Equipamento",
                  defect: scannedBook.defect || scannedBook.description || scannedBook.notes || "Agendamento Online",
                  observations: scannedBook.observations || "",
                  scheduledDate: scannedBook.scheduledDate || scannedBook.date || new Date().toISOString(),
                  status: scannedBook.status || "pending",
                  accessCode: scannedBook.accessCode || "",
                } as ServiceSchedule;
              }
            }
          }
        }

        // Se encontrou um agendamento que já foi convertido em OS, abrir diretamente a OS vinculada
        if (!foundOrder && foundSchedule?.serviceOrderId && !foundSchedule.serviceOrderId.includes("/")) {
          try {
            const linkedOsSnap = await getDoc(doc(db, "serviceOrders", foundSchedule.serviceOrderId));
            if (linkedOsSnap.exists()) {
              foundOrder = { id: linkedOsSnap.id, ...linkedOsSnap.data() } as ServiceOrder;
              foundSchedule = null;
            }
          } catch (e) {
            console.warn("Could not resolve linked serviceOrderId from schedule:", e);
          }
        }
      } else if (isClientPortalSession && currentAuthUid) {
        // Consulta única por clientId (índice simples nativo, compatível offline) e filtragem em memória por variantes
        try {
          const clientOrdersSnap = await getDocs(
            query(collection(db, "serviceOrders"), where("clientId", "==", currentAuthUid))
          );
          for (const d of clientOrdersSnap.docs) {
            const candidate = { id: d.id, ...d.data() };
            if (matchesPortalRecord(candidate, queryTerm, searchVariants)) {
              foundOrder = candidate as ServiceOrder;
              break;
            }
          }
        } catch (e) {
          console.warn("Client portal serviceOrders query error:", e);
        }

        if (!foundOrder) {
          try {
            const clientSchedSnap = await getDocs(
              query(collection(db, "serviceSchedules"), where("clientId", "==", currentAuthUid))
            );
            for (const d of clientSchedSnap.docs) {
              const candidate = { id: d.id, ...d.data() };
              if (matchesPortalRecord(candidate, queryTerm, searchVariants)) {
                foundSchedule = candidate as ServiceSchedule;
                break;
              }
            }
          } catch (e) {
            console.warn("Client portal serviceSchedules query error:", e);
          }
        }

        if (!foundOrder && !foundSchedule) {
          try {
            const clientBookSnap = await getDocs(
              query(collection(db, "bookings"), where("clientId", "==", currentAuthUid))
            );
            for (const d of clientBookSnap.docs) {
              const bData = { id: d.id, ...d.data() } as Record<string, any>;
              if (matchesPortalRecord(bData, queryTerm, searchVariants)) {
                foundSchedule = {
                  ...bData,
                  id: d.id,
                  osNumber: bData.osNumber || bData.bookingNumber || `BK-${d.id.substring(0, 6).toUpperCase()}`,
                  clientId: bData.clientId || "",
                  clientName: bData.clientName || bData.name || "Cliente",
                  clientPhone: bData.clientPhone || bData.phone || bData.whatsapp || "",
                  device: bData.device || bData.equipment || bData.serviceType || "Equipamento",
                  defect: bData.defect || bData.description || bData.notes || "Agendamento Online",
                  observations: bData.observations || "",
                  scheduledDate: bData.scheduledDate || bData.date || new Date().toISOString(),
                  status: bData.status || "pending",
                  accessCode: bData.accessCode || "",
                } as ServiceSchedule;
                break;
              }
            }
          } catch (e) {
            console.warn("Client portal bookings query error:", e);
          }
        }
      }

      // 4. Fallback Seguro para clientes públicos ou ordens de outro cliente: Consulta pontual server-side (solicita validação de PIN de 4 dígitos)
      if (!hasStaffRole && !foundOrder && !foundSchedule && queryTerm.trim()) {
        try {
          const resp = await fetch("/api/portal/lookup-schedule", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ term: queryTerm.trim() }),
          });
          const lookupResult = await resp.json().catch(() => ({}));
          if (resp.ok && lookupResult.success && lookupResult.record) {
            if (lookupResult.type === "order") {
              foundOrder = lookupResult.record as ServiceOrder;
            } else {
              foundSchedule = lookupResult.record as ServiceSchedule;
            }
          } else if (resp.ok && lookupResult.success && lookupResult.requiresPin) {
            setPendingPinVerification({
              term: queryTerm.trim(),
              osNumber: lookupResult.osNumber || queryTerm.trim().toUpperCase(),
              type: lookupResult.type === "order" ? "order" : "schedule",
              id: lookupResult.id || "",
              maskedPhone: lookupResult.maskedPhone || "••••",
              clientName: lookupResult.clientName || "Cliente",
            });
            setIsPhoneVerified(false);
            setAccessPhoneDigits("");
            setAccessPhoneError("");
            setLoading(false);
            return;
          } else if (resp.status === 429) {
            setError(lookupResult?.error || "Demasiadas consultas efetuadas. Aguarde um minuto.");
            setLoading(false);
            return;
          } else if (resp.status === 503 || lookupResult?.code === "ADMIN_PERMISSION_DENIED") {
            setError("A consulta pública no servidor requer permissões de acesso ao Firestore neste ambiente de pré-visualização. Inicie sessão na equipa ou aceda no portal em produção.");
            setLoading(false);
            return;
          } else if (resp.status >= 500) {
            setError("Não foi possível validar a Ordem de Serviço no servidor de consultas neste momento. Tente novamente em instantes ou inicie sessão.");
            setLoading(false);
            return;
          }
        } catch (e) {
          console.warn("Secure server lookup fallback failed:", e);
          if (typeof navigator !== "undefined" && !navigator.onLine) {
            setError("Sem ligação à internet. A consulta pública de novas ordens requer ligação à rede.");
          } else {
            setError("Falha ao contactar o servidor de consultas do portal. Verifique a sua ligação e tente novamente.");
          }
          setLoading(false);
          return;
        }
      }

      // Handle Service Order Found
      if (foundOrder) {
        setOrderData(foundOrder);
        const osKey = foundOrder.osNumber || foundOrder.id;
        if (hasStaffRole || (osKey && sessionStorage.getItem(`verified_os_${osKey}`) === "true")) {
          setIsPhoneVerified(true);
        } else {
          setIsPhoneVerified(false);
        }
        if (foundOrder.clientId) {
          try {
            await fetchClientDetails(foundOrder.clientId);
          } catch (e) {
            console.error("Erro ao buscar detalhes do cliente:", e);
          }
        }
        if (foundOrder.technician) {
          try {
            await fetchTechnician(foundOrder.technician);
          } catch (e) {
            console.error("Erro ao buscar técnico:", e);
          }
        }
        try {
          await fetchLogs(foundOrder.id, foundOrder.osNumber || "");
        } catch (e) {
          console.error("Erro ao buscar logs:", e);
        }
        setLoading(false);
        return;
      }

      // Handle Service Schedule Found
      if (foundSchedule) {
        setScheduleData(foundSchedule);
        const schedKey = foundSchedule.osNumber || foundSchedule.id;
        if (hasStaffRole || (schedKey && sessionStorage.getItem(`verified_os_${schedKey}`) === "true")) {
          setIsPhoneVerified(true);
        } else {
          setIsPhoneVerified(false);
        }
        if (foundSchedule.clientId) {
          try {
            await fetchClientDetails(foundSchedule.clientId);
          } catch (e) {
            console.error("Erro ao buscar detalhes do cliente no agendamento:", e);
          }
        }
        if (foundSchedule.technicianId && foundSchedule.technicianAssignmentStatus === "confirmed") {
          if (hasStaffRole) {
            try {
              const techDoc = await getDoc(doc(db, "employees", foundSchedule.technicianId));
              if (techDoc.exists()) setTechnicianData({ id: techDoc.id, ...techDoc.data() } as Employee);
            } catch (e) {
              console.error("Erro ao buscar técnico no agendamento:", e);
            }
          } else {
            setTechnicianData({
              id: foundSchedule.technicianId,
              name: (foundSchedule as any).technicianName || "Técnico Especialista",
              role: "Técnico Especialista"
            } as Employee);
          }
        } else {
          setTechnicianData(null);
        }
        setConfirmDefect(foundSchedule.defect || "");
        setConfirmObs(foundSchedule.observations || "");
      } else {
        setError("Ordem de Serviço (ou Agendamento) não encontrada. Verifique o número ou código introduzido.");
      }
    } catch (err: any) {
      console.error(err);
      setError("Erro ao comunicar com o servidor: " + (err.message || String(err)));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmSchedule = async (last4Phone?: string) => {
    if (!scheduleData) return;
    try {
      setLoading(true);
      setError("");

      const token = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => null) : null;
      const resp = await fetch("/api/portal/confirm-schedule", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          scheduleId: scheduleData.id,
          defect: confirmDefect,
          observations: confirmObs,
          clientPhone: confirmPhone,
          clientEmail: confirmEmail,
          address: confirmAddress,
          pinDigits: last4Phone
        })
      });

      const resData = await resp.json();
      if (!resp.ok) {
        throw new Error(resData.error || "Erro ao confirmar agendamento.");
      }

      // Acknowledge locally
      setScheduleData(prev => prev ? { ...prev, status: "confirmado", defect: confirmDefect, observations: confirmObs } : null);
      
      setPhoneConfirmationAction(null);
      setPhoneDigits("");
      setPhoneDigitsError("");
    } catch(e: any) {
      console.error(e);
      if (e?.code === 'permission-denied' || e?.message?.toLowerCase().includes('permission') || e?.message?.toLowerCase().includes('autorização') || e?.message?.toLowerCase().includes('acesso negado')) {
        setPhoneDigitsError("Os dígitos ou permissões não coincidem com o registo. Por favor confirme e tente novamente.");
      } else {
        setError(e.message || "Erro ao confirmar agendamento.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitPortalScheduleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleData || !portalRequestModal) return;
    if (!portalReqReason.trim()) {
      toast.error("Indique o motivo do seu pedido.");
      return;
    }
    if (portalRequestModal === "reschedule" && (!portalReqDate || !portalReqTime)) {
      toast.error("Indique a data e hora pretendidas.");
      return;
    }
    try {
      setSubmittingPortalReq(true);
      const token = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => null) : null;
      const resp = await fetch("/api/portal/schedule-request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          scheduleId: scheduleData.id,
          requestType: portalRequestModal,
          reason: portalReqReason.trim(),
          requestedDate: portalRequestModal === "reschedule" ? portalReqDate : undefined,
          requestedTime: portalRequestModal === "reschedule" ? portalReqTime : undefined,
          pinDigits: verifiedPinForSession || accessPhoneDigits || undefined,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(json?.error || "Não foi possível submeter o pedido.");
      }
      setScheduleData((prev) =>
        prev
          ? {
              ...prev,
              ...(portalRequestModal === "reschedule"
                ? {
                    rescheduleRequest: {
                      requestedBy: "portal_cliente",
                      status: "pending" as const,
                      reason: portalReqReason.trim(),
                      requestedDate: `${portalReqDate}T${portalReqTime}`,
                      requestedAt: new Date().toISOString(),
                    },
                  }
                : {
                    cancelRequest: {
                      requestedBy: "portal_cliente",
                      status: "pending" as const,
                      reason: portalReqReason.trim(),
                      requestedAt: new Date().toISOString(),
                    },
                  }),
            }
          : null
      );
      toast.success(
        portalRequestModal === "reschedule"
          ? "Pedido de reagendamento submetido para validação da equipa."
          : "Pedido de cancelamento submetido para validação."
      );
      setPortalRequestModal(null);
      setPortalReqReason("");
    } catch (err: any) {
      toast.error(err?.message || "Erro ao submeter pedido de alteração.");
    } finally {
      setSubmittingPortalReq(false);
    }
  };

  const handleApproveBudget = async (approved: boolean, last4Phone?: string) => {
    if (!orderData) return;
    try {
      setLoading(true);
      
      const updatePayload: any = {
         budgetStatus: approved ? "approved" : "rejected",
         updatedAt: serverTimestamp()
      };
      
      if (approved) {
         updatePayload.status = "reparacao"; // move forward safely
      } else {
         updatePayload.status = "sem_reparacao";
      }

      if (last4Phone) {
        updatePayload.phoneLast4 = last4Phone;
      }

      await updateDoc(doc(db, "serviceOrders", orderData.id), updatePayload);
      setOrderData(prev => prev ? { ...prev, ...updatePayload } : null);
      
      try {
        await addDoc(collection(db, "audit_logs"), {
          companyId: orderData.companyId || "amatec",
          userId: auth.currentUser?.uid || clientData?.id || "portal_client",
          userName: clientData?.name || "Portal Cliente",
          action: "update",
          module: "os",
          details: `Cliente ${approved ? 'APROVOU' : 'REJEITOU'} orçamento no portal (OS ${orderData.osNumber || orderData.id})`,
          timestamp: new Date().toISOString()
        });
      } catch (eAudit) {
        console.warn("Audit log notice:", eAudit);
      }
      
      toast.success(approved ? "Orçamento aprovado com sucesso!" : "Orçamento rejeitado.");
      setPhoneConfirmationAction(null);
      setPhoneDigits("");
    } catch (e: any) {
      console.error(e);
      if (e?.code === 'permission-denied' || e?.message?.toLowerCase().includes('permission')) {
        setPhoneDigitsError("Os dígitos não coincidem com o número registado. Por favor confirme e tente novamente.");
      } else {
        toast.error("Erro ao processar resposta do orçamento.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleNegotiate = async (last4Phone?: string) => {
    if (!orderData || !negotiationValue) return;
    if (!negotiationReason) {
        setNegotiationError("Por favor, indique um motivo para a proposta.");
        return;
    }
    const value = parseFloat(negotiationValue);
    if (isNaN(value)) {
        setNegotiationError("Por favor, introduza um valor válido.");
        return;
    }

    const estimatedCost = orderData.estimatedCost || 0;
    const maxDiscountAllowedPercentage = companySettings?.negotiationSettings?.maxDiscountPercentage || 20; // fallback 20%
    const maxAcceptableDiscount = estimatedCost * (1 - (maxDiscountAllowedPercentage / 100));

    if (value <= maxAcceptableDiscount) {
        setNegotiationError(`O desconto pedido excede o limite máximo permitido (${maxDiscountAllowedPercentage}%). O valor mínimo aceitável é de Kz ${maxAcceptableDiscount.toLocaleString()}`);
        return;
    }
    if (value >= (orderData.estimatedCost || 0)) {
        setNegotiationError("O valor sugerido deve ser inferior ao valor orçamentado.");
        return;
    }

    try {
        setLoading(true);
        const originalVal = orderData.originalBudget || orderData.estimatedCost || 0;
        const negotiationHistoryEntry = {
            date: new Date().toISOString(),
            type: 'client_proposal' as const,
            value: value,
            reason: negotiationReason,
            by: clientData?.name || 'Cliente',
            negotiationState: 'proposta_enviada' as const
        };

        const currentHistory = orderData.negotiationHistory || [];

        // Auto-approval logic
        const autoApproveLevel1 = companySettings?.negotiationSettings?.autoApproveLevel1 || 5;
        const discountPercentage = ((orderData.estimatedCost || 0) - value) / (orderData.estimatedCost || 1);
        const autoApprove = (discountPercentage * 100) <= autoApproveLevel1 && discountPercentage > 0;

        const updatePayload: any = {
            companyId: orderData.companyId || 'amatec',
            clientId: orderData.clientId || 'default',
            osNumber: orderData.osNumber,
            originalBudget: orderData.originalBudget || originalVal,
            budgetStatus: autoApprove ? "approved" : "negotiating",
            negotiationState: autoApprove ? "aceite_cliente" : "proposta_enviada",
            status: autoApprove ? "reparacao" : orderData.status,
            suggestedBudget: value,
            ...(autoApprove && { priceCharged: value, total: value, estimatedCost: value, finalApprovedAmount: value }),
            negotiationReason: negotiationReason,
            negotiationHistory: [...currentHistory, negotiationHistoryEntry],
            updatedAt: serverTimestamp()
        };
        
        if (autoApprove) {
           updatePayload.negotiationHistory.push({
               date: new Date().toISOString(),
               type: 'approval',
               value: value,
               reason: 'Aprovação automática (desconto <= 5%)',
               by: 'Sistema ERP',
               negotiationState: 'aceite_cliente'
           });
        }

        if (last4Phone) {
          updatePayload.phoneLast4 = last4Phone;
        }

        await updateDoc(doc(db, "serviceOrders", orderData.id), updatePayload);
        
        try {
            await addDoc(collection(db, "audit_logs"), {
                companyId: orderData.companyId || "amatec",
                userId: auth.currentUser?.uid || clientData?.id || "portal_client",
                userName: autoApprove ? "Sistema ERP" : (clientData?.name || "Portal Cliente"),
                action: "update",
                module: "os",
                details: autoApprove 
                    ? `Proposta de Kz ${value.toLocaleString()} aprovada automaticamente (desconto de ${(discountPercentage * 100).toFixed(1)}%).`
                    : `Cliente propôs negociar orçamento para Kz ${value.toLocaleString()} (${negotiationReason})`,
                timestamp: new Date().toISOString()
            });
        } catch (eAudit) {
            console.warn("Audit log notice:", eAudit);
        }

        try {
            await addDoc(collection(db, "notifications"), {
                companyId: orderData.companyId || "amatec",
                title: "Nova proposta de negociação recebida",
                description: `Cliente ${clientData?.name || 'Cliente'} enviou proposta para OS ${orderData.osNumber || orderData.id}: Kz ${value.toLocaleString()} (Motivo: ${negotiationReason})`,
                type: "negotiation_proposal",
                osId: orderData.id,
                osNumber: orderData.osNumber || orderData.id,
                clientId: orderData.clientId,
                clientName: clientData?.name || 'Cliente',
                originalBudget: originalVal,
                suggestedBudget: value,
                reason: negotiationReason,
                createdAt: new Date().toISOString(),
                read: false,
                targetRoles: ["admin", "gerente"]
            });
        } catch (eNotif) {
            console.warn("Notification notice:", eNotif);
        }
        
        setOrderData(prev => prev ? { ...prev, ...updatePayload } : null);
        setIsNegotiating(false);
        setNegotiationValue("");
        setNegotiationReason("");
        setNegotiationError("");
        toast.success(autoApprove ? "A sua proposta foi aprovada automaticamente! O orçamento foi aceite." : "Proposta de negociação enviada com sucesso!");
        setPhoneConfirmationAction(null);
        setPhoneDigits("");
    } catch (e: any) {
        console.error("Erro no envio da proposta:", e);
        if (e?.code === 'permission-denied' || e?.message?.toLowerCase().includes('permission')) {
          setPhoneDigitsError("Os dígitos não coincidem com o número registado. Por favor confirme e tente novamente.");
        } else {
          toast.error("Erro ao enviar proposta de negociação.");
        }
    } finally {
        setLoading(false);
    }
  };

  const handleAcceptCounterproposal = async () => {
    if (!orderData) return;
    try {
      setLoading(true);
      const counterVal = orderData.counterAmount || orderData.suggestedBudget || orderData.estimatedCost || 0;
      const historyEntry = {
        date: new Date().toISOString(),
        type: 'aceite_cliente' as const,
        value: counterVal,
        reason: 'Cliente aceitou a contraproposta apresentada pela empresa',
        by: clientData?.name || 'Cliente',
        negotiationState: 'aceite_cliente' as const
      };

      const updatePayload: any = {
        companyId: orderData.companyId || 'amatec',
        clientId: orderData.clientId || 'default',
        osNumber: orderData.osNumber,
        originalBudget: orderData.originalBudget || counterVal,
        budgetStatus: 'approved',
        negotiationState: 'aceite_cliente',
        status: 'reparacao',
        estimatedCost: counterVal,
        priceCharged: counterVal,
        total: counterVal,
        finalApprovedAmount: counterVal,
        negotiationHistory: [...(orderData.negotiationHistory || []), historyEntry],
        updatedAt: serverTimestamp()
      };

      await updateDoc(doc(db, "serviceOrders", orderData.id), updatePayload);
      
      try {
        await addDoc(collection(db, "audit_logs"), {
          companyId: orderData.companyId || "amatec",
          userId: auth.currentUser?.uid || clientData?.id || "portal_client",
          userName: clientData?.name || "Portal Cliente",
          action: "update",
          module: "os",
          details: `Cliente aceitou contraproposta no valor de Kz ${counterVal.toLocaleString()} (OS ${orderData.osNumber || orderData.id})`,
          timestamp: new Date().toISOString()
        });
      } catch (eAudit) {
        console.warn("Audit log notice:", eAudit);
      }

      setOrderData(prev => prev ? { ...prev, ...updatePayload } : null);
      toast.success("Contraproposta aceite com sucesso! O serviço avançará para reparação.");
    } catch (e: any) {
      console.error(e);
      toast.error("Erro ao aceitar contraproposta.");
    } finally {
      setLoading(false);
    }
  };

  const handleRejectCounterproposal = async () => {
    if (!orderData) return;
    try {
      setLoading(true);
      const historyEntry = {
        date: new Date().toISOString(),
        type: 'recusa' as const,
        reason: 'Cliente recusou a contraproposta da empresa',
        by: clientData?.name || 'Cliente',
        negotiationState: 'recusada' as const
      };

      const updatePayload: any = {
        companyId: orderData.companyId || 'amatec',
        clientId: orderData.clientId || 'default',
        osNumber: orderData.osNumber,
        originalBudget: orderData.originalBudget || orderData.estimatedCost || 0,
        budgetStatus: 'rejected',
        negotiationState: 'recusada',
        status: 'sem_reparacao',
        negotiationHistory: [...(orderData.negotiationHistory || []), historyEntry],
        updatedAt: serverTimestamp()
      };

      await updateDoc(doc(db, "serviceOrders", orderData.id), updatePayload);

      try {
        await addDoc(collection(db, "audit_logs"), {
          companyId: orderData.companyId || "amatec",
          userId: auth.currentUser?.uid || clientData?.id || "portal_client",
          userName: clientData?.name || "Portal Cliente",
          action: "update",
          module: "os",
          details: `Cliente recusou a contraproposta da empresa (OS ${orderData.osNumber || orderData.id})`,
          timestamp: new Date().toISOString()
        });
      } catch (eAudit) {
        console.warn("Audit log notice:", eAudit);
      }

      setOrderData(prev => prev ? { ...prev, ...updatePayload } : null);
      toast.success("Contraproposta recusada. O processo foi atualizado.");
    } catch (e: any) {
      console.error(e);
      toast.error("Erro ao recusar contraproposta.");
    } finally {
      setLoading(false);
    }
  };

  const handleUploadPaymentProof = async (last4Phone?: string) => {
    if (!orderData) return;
    let fileDataUrl = paymentProofBase64;
    
    if (!fileDataUrl && paymentProofFile) {
      try {
        fileDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = (err) => reject(err);
          reader.readAsDataURL(paymentProofFile);
        });
      } catch (eFile) {
        setPaymentProofError("Erro ao processar o ficheiro selecionado.");
        return;
      }
    }

    if (!fileDataUrl) {
      setPaymentProofError("Por favor, selecione um ficheiro de comprovativo (Imagem PNG/JPG ou PDF).");
      return;
    }

    const defaultTargetAmount = orderData.finalApprovedAmount || orderData.priceCharged || orderData.total || orderData.estimatedCost || 0;
    const amount = paymentAmountInput ? parseFloat(paymentAmountInput) : defaultTargetAmount;
    if (isNaN(amount) || amount <= 0) {
      setPaymentProofError("Por favor, insira um valor de pagamento válido.");
      return;
    }

    try {
      setIsSubmittingProof(true);
      setPaymentProofError("");

      const originalVal = orderData.originalBudget || orderData.estimatedCost || 0;
      const historyEntry = {
        date: new Date().toISOString(),
        type: 'payment_proof_submitted' as const,
        value: amount,
        reason: `Comprovativo enviado via portal (${paymentMethod.toUpperCase()}) - Ref: ${transactionRefInput || 'N/A'}`,
        by: clientData?.name || 'Cliente',
        negotiationState: 'pagamento_comprovativo_enviado' as const
      };

      const updatePayload: any = {
        companyId: orderData.companyId || 'amatec',
        clientId: orderData.clientId || 'default',
        osNumber: orderData.osNumber,
        originalBudget: orderData.originalBudget || originalVal,
        paymentStatus: "comprovativo_enviado",
        negotiationState: "pagamento_comprovativo_enviado",
        proofOfPaymentUrl: fileDataUrl,
        paymentMethod: paymentMethod,
        paymentAmount: amount,
        paymentDate: paymentDateInput,
        transactionReference: transactionRefInput || "",
        paymentNotes: paymentNotesInput || "",
        paymentProofSubmittedAt: new Date().toISOString(),
        negotiationHistory: [...(orderData.negotiationHistory || []), historyEntry],
        updatedAt: serverTimestamp()
      };

      if (last4Phone) {
        updatePayload.phoneLast4 = last4Phone;
      }

      await updateDoc(doc(db, "serviceOrders", orderData.id), updatePayload);

      try {
        await addDoc(collection(db, "audit_logs"), {
          companyId: orderData.companyId || "amatec",
          userId: auth.currentUser?.uid || clientData?.id || "portal_client",
          userName: clientData?.name || "Portal Cliente",
          action: "update",
          module: "os",
          details: `Cliente enviou comprovativo de pagamento no valor de Kz ${amount.toLocaleString()} via ${paymentMethod.toUpperCase()} para OS ${orderData.osNumber || orderData.id}`,
          timestamp: new Date().toISOString()
        });
      } catch (eAudit) {
        console.warn("Audit log notice:", eAudit);
      }

      try {
        await addDoc(collection(db, "notifications"), {
          companyId: orderData.companyId || "amatec",
          title: "Novo comprovativo de pagamento recebido",
          description: `Cliente ${clientData?.name || 'Cliente'} enviou comprovativo de Kz ${amount.toLocaleString()} para OS ${orderData.osNumber || orderData.id} via ${paymentMethod.toUpperCase()}`,
          type: "payment_proof",
          osId: orderData.id,
          osNumber: orderData.osNumber || orderData.id,
          clientId: orderData.clientId,
          clientName: clientData?.name || 'Cliente',
          paymentAmount: amount,
          paymentMethod: paymentMethod,
          createdAt: new Date().toISOString(),
          read: false,
          targetRoles: ["admin", "gerente", "financeiro"]
        });
      } catch (eNotif) {
        console.warn("Notification notice:", eNotif);
      }

      setOrderData(prev => prev ? { ...prev, ...updatePayload } : null);
      toast.success("Comprovativo de pagamento enviado com sucesso! A equipa financeira irá validar o pagamento.");
      setPhoneConfirmationAction(null);
      setPhoneDigits("");
      setPaymentProofFile(null);
      setPaymentProofBase64("");
      setTransactionRefInput("");
      setPaymentNotesInput("");
    } catch (e: any) {
      console.error("Erro ao enviar comprovativo:", e);
      if (e?.code === 'permission-denied' || e?.message?.toLowerCase().includes('permission')) {
        setPhoneDigitsError("Os dígitos não coincidem com o número registado. Por favor confirme e tente novamente.");
      } else {
        setPaymentProofError("Erro ao guardar o comprovativo no sistema. Por favor tente novamente.");
      }
    } finally {
      setIsSubmittingProof(false);
    }
  };

  const onConfirmScheduleClick = () => {
    console.log("onConfirmScheduleClick triggered. auth.currentUser:", auth.currentUser, "hasStaffRole:", hasStaffRole);
    if (!hasStaffRole) {
      console.log("No staff session. Showing 4-digit phone confirmation modal.");
      setPhoneDigits("");
      setPhoneDigitsError("");
      setPhoneConfirmationAction({ type: "confirm_schedule" });
    } else {
      console.log("Staff session detected. Bypassing 4-digit modal and going straight.");
      handleConfirmSchedule();
    }
  };

  const onApproveBudgetClick = (approved: boolean) => {
    console.log("onApproveBudgetClick triggered. approved:", approved, "auth.currentUser:", auth.currentUser, "hasStaffRole:", hasStaffRole);
    if (!hasStaffRole) {
      console.log("No staff session. Showing 4-digit phone confirmation modal.");
      setPhoneDigits("");
      setPhoneDigitsError("");
      setPhoneConfirmationAction({ type: "approve_budget", args: { approved } });
    } else {
      console.log("Staff session detected. Bypassing 4-digit modal and going straight.");
      handleApproveBudget(approved);
    }
  };

  const onNegotiateClick = () => {
    console.log("onNegotiateClick triggered. auth.currentUser:", auth.currentUser, "hasStaffRole:", hasStaffRole);
    if (!negotiationValue) return;
    if (!negotiationReason) {
        setNegotiationError("Por favor, indique um motivo para a proposta.");
        return;
    }
    const value = parseFloat(negotiationValue);
    if (isNaN(value)) {
        setNegotiationError("Por favor, introduza um valor válido.");
        return;
    }

    const estimatedCost = orderData?.estimatedCost || 0;
    const maxDiscountAllowedPercentage = companySettings?.negotiationSettings?.maxDiscountPercentage || 20;
    const maxAcceptableDiscount = estimatedCost * (1 - (maxDiscountAllowedPercentage / 100));

    if (value <= maxAcceptableDiscount) {
        setNegotiationError(`O desconto pedido excede o limite máximo permitido (${maxDiscountAllowedPercentage}%). O valor mínimo aceitável é de Kz ${maxAcceptableDiscount.toLocaleString()}`);
        return;
    }
    if (value >= (orderData?.estimatedCost || 0)) {
        setNegotiationError("O valor sugerido deve ser inferior ao valor orçamentado.");
        return;
    }

    if (!hasStaffRole) {
      console.log("No staff session. Showing 4-digit phone confirmation modal.");
      setPhoneDigits("");
      setPhoneDigitsError("");
      setPhoneConfirmationAction({ type: "negotiate" });
    } else {
      console.log("Staff session detected. Bypassing 4-digit modal and going straight.");
      handleNegotiate();
    }
  };

  const onUploadPaymentProofClick = () => {
    if (!paymentProofBase64 && !paymentProofFile) {
      setPaymentProofError("Por favor, selecione um ficheiro de comprovativo (Imagem PNG/JPG ou PDF).");
      return;
    }
    if (!hasStaffRole) {
      setPhoneDigits("");
      setPhoneDigitsError("");
      setPhoneConfirmationAction({ type: "payment_proof" });
    } else {
      handleUploadPaymentProof();
    }
  };

  const handlePhoneConfirmationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneDigits.trim()) {
      setPhoneDigitsError("Por favor, introduza os últimos 4 dígitos do seu número de telemóvel.");
      return;
    }
    if (phoneDigits.length !== 4 || !/^\d+$/.test(phoneDigits)) {
      setPhoneDigitsError("O valor introduzido deve conter exatamente 4 dígitos numéricos.");
      return;
    }

    // Verify phoneDigits match registered client phone digits
    const targetPhone = clientData?.phone || (orderData as any)?.clientPhone || (scheduleData as any)?.clientPhone || "";
    const targetWhatsapp = clientData?.whatsapp || (orderData as any)?.clientWhatsapp || (scheduleData as any)?.clientWhatsapp || "";
    const last4P = extractLast4Digits(targetPhone);
    const last4W = extractLast4Digits(targetWhatsapp);

    if (phoneDigits !== last4P && (!last4W || phoneDigits !== last4W)) {
      setPhoneDigitsError("Os 4 dígitos introduzidos não coincidem com o número de telemóvel registado no processo.");
      return;
    }

    setPhoneDigitsError("");

    if (!phoneConfirmationAction) return;

    const { type, args } = phoneConfirmationAction;
    if (type === "confirm_schedule") {
      await handleConfirmSchedule(phoneDigits);
    } else if (type === "approve_budget") {
      await handleApproveBudget(args?.approved, phoneDigits);
    } else if (type === "negotiate") {
      await handleNegotiate(phoneDigits);
    } else if (type === "payment_proof") {
      await handleUploadPaymentProof(phoneDigits);
    }
  };

  // Timeline computation
  const timelineStages = [
    { key: "agendado", label: "Agendamento" },
    { key: "confirmado", label: "Confirmado" },
    { key: "recebido", label: "Recebido" },
    { key: "orcamento", label: "Diagnóstico" },
    { key: "reparacao", label: "Reparação" },
    { key: "testes", label: "Testes Finais" },
    { key: "concluido", label: "Resolvido" },
    { key: "entrega", label: "Entregue" },
  ];
  
  const getCurrentStageIndex = () => {
    if (scheduleData && !orderData) {
      const s = String(scheduleData.status || "").toLowerCase();
      if (s === "concluido") return 6;
      if (s === "em_atendimento") return 4;
      if (s === "em_deslocacao") return 3;
      if (s === "confirmado" || s === "tecnico_atribuido" || s === "reagendado") return 1;
      return 0;
    }
    if (!orderData) return -1;
    switch(orderData.status) {
      case "aberto": return 2;
      case "orcamento": return 3;
      case "aguardando_aprovacao": return 3;
      case "aprovado": return 4;
      case "aguardando_peca": return 4;
      case "reparacao": return 4;
      case "restrito": return 5;
      case "concluido": return 6;
      case "entrega": return 7;
      default: return 2;
    }
  };
  const currentIndex = getCurrentStageIndex();

  const isScheduleMode = !!scheduleData && !orderData;

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData =
      (clientActiveOrders && clientActiveOrders.length > 0) ||
      (clientSchedules && clientSchedules.length > 0) ||
      !!clientData ||
      !!orderData ||
      !!scheduleData ||
      !!pendingPinVerification ||
      !!error;

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    if (authLoading) return;

    // Fast fallback: dismiss skeleton after 250ms if client has no orders/data yet
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [clientActiveOrders, clientSchedules, clientData, orderData, scheduleData, pendingPinVerification, error, authLoading]);

  const isViewLoading =
    propsLoading !== undefined
      ? propsLoading
      : isInitialLoading ||
        (authLoading && !!extractOSFromUrl()) ||
        (loading && !orderData && !scheduleData && !pendingPinVerification && !error);

  if (isViewLoading) {
    return <ClientPortalSkeleton onBack={onBack} />;
  }

  const currentStatusDisplay = isScheduleMode 
      ? scheduleData.status 
      : (orderData?.status || 'desconhecido');

  return (
    <div className={`min-h-screen ${darkMode ? "bg-slate-950" : "bg-slate-50"} transition-colors pb-20`}>
      {/* Header */}
      <div className="bg-white dark:bg-[#161c28] border-b border-slate-100 dark:border-slate-800 shadow-sm sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 transition-colors"
            >
              <ArrowLeft size={20} />
            </button>
            <Logo size="small" className="shadow-sm shadow-cyan-500/15" />
          </div>
          <div className="flex items-center gap-3">
            {authenticatedClientId && <NotificationBell clientId={authenticatedClientId} />}
            <div className="hidden sm:block text-slate-400 font-medium text-sm tracking-widest uppercase">
              Portal do Cliente 2.0
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 mt-6">
        {/* Main Content Router */}
        {(!orderData && !scheduleData && !pendingPinVerification) ? (
          <div>
            {activeTab === "dashboard" && (
              <div className="space-y-6">
                <ClientDashboard
                  clientData={clientData}
                  activeOrders={clientActiveOrders}
                  upcomingSchedules={clientSchedules}
                  onRequestService={() => setActiveTab("pedidos_servico")}
                  onRequestPurchase={() => setActiveTab("comprar_equipamento")}
                  onOpenSupport={() => setActiveTab("ajuda")}
                  onOpenMyServices={() => setActiveTab("meus_servicos")}
                  onOpenCatalog={() => setActiveTab("catalogo")}
                  onRequestAdvice={() => setActiveTab("opiniao_tecnica")}
                  onSelectOS={(os) => {
                    setOrderData(os);
                    setScheduleData(null);
                    const osKey = os.osNumber || os.id;
                    if (hasStaffRole || (osKey && sessionStorage.getItem(`verified_os_${osKey}`) === "true")) {
                      setIsPhoneVerified(true);
                    } else {
                      setIsPhoneVerified(false);
                    }
                    if (os.clientId) void fetchClientDetails(os.clientId);
                    if (os.technician) void fetchTechnician(os.technician);
                    void fetchLogs(os.id, os.osNumber || "");
                  }}
                  onSelectSchedule={(sched) => {
                    setScheduleData(sched);
                    setOrderData(null);
                    const schedKey = sched.osNumber || sched.id;
                    if (hasStaffRole || (schedKey && sessionStorage.getItem(`verified_os_${schedKey}`) === "true")) {
                      setIsPhoneVerified(true);
                    } else {
                      setIsPhoneVerified(false);
                    }
                    setConfirmDefect(sched.defect || "");
                    setConfirmObs(sched.observations || "");
                    if (sched.clientId) {
                      fetchClientDetails(sched.clientId);
                    }
                  }}
                />

                {/* OS Quick Lookup Box */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="max-w-lg mx-auto bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800 text-center">
                  <div className="w-12 h-12 bg-cyan-50 dark:bg-cyan-950 text-cyan-600 dark:text-cyan-400 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <Search size={24} />
                  </div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight mb-1">
                    Consultar Ordem de Serviço Específica
                  </h3>
                  <p className="text-slate-500 dark:text-slate-400 text-xs mb-4">
                    Introduza o seu código OS para ver o progresso técnico em tempo real.
                  </p>

                  <form onSubmit={handleSearch} className="space-y-3 text-left">
                    <div className="relative">
                      <input
                        type="text"
                        value={osNumber}
                        onChange={(e) => setOsNumber(e.target.value)}
                        placeholder="Nº da Ordem (ex: OS-ATPS2026/0038)"
                        className="w-full pl-4 pr-4 py-3 bg-slate-50 dark:bg-[#0f1520] border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold dark:text-white outline-none focus:border-cyan-500 transition-all placeholder:text-slate-400"
                        required
                      />
                    </div>

                    {error && (
                      <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-xl flex items-center gap-2 text-red-600 dark:text-red-400 text-xs">
                        <AlertTriangle className="shrink-0" size={16} />
                        <p className="font-bold">{error}</p>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full bg-cyan-600 hover:bg-cyan-500 text-white py-3 rounded-xl font-bold text-xs shadow transition-all flex items-center justify-center gap-2"
                    >
                      {loading ? <Clock className="animate-spin" size={16} /> : null}
                      Consultar OS
                    </button>
                  </form>
                </motion.div>
              </div>
            )}

            {activeTab === "pedidos_servico" && (
              <ServiceRequestForm
                clientId={authenticatedClientId}
                clientName={clientData?.name}
                clientPhone={clientData?.phone || clientData?.whatsapp}
                onSuccess={() => setActiveTab("dashboard")}
                onCancel={() => setActiveTab("dashboard")}
              />
            )}

            {activeTab === "comprar_equipamento" && (
              <EquipmentPurchaseForm
                clientId={authenticatedClientId}
                clientName={clientData?.name}
                clientPhone={clientData?.phone || clientData?.whatsapp}
                onSuccess={() => setActiveTab("dashboard")}
                onCancel={() => setActiveTab("dashboard")}
              />
            )}

            {activeTab === "meus_servicos" && (
              <MyServicesView
                clientId={authenticatedClientId}
                clientPhone={clientData?.phone || clientData?.whatsapp}
                onSelectOS={(os) => {
                  setOrderData(os);
                  setScheduleData(null);
                  const osKey = os.osNumber || os.id;
                  if (hasStaffRole || (osKey && sessionStorage.getItem(`verified_os_${osKey}`) === "true")) {
                    setIsPhoneVerified(true);
                  } else {
                    setIsPhoneVerified(false);
                  }
                  if (os.clientId) void fetchClientDetails(os.clientId);
                  if (os.technician) void fetchTechnician(os.technician);
                  void fetchLogs(os.id, os.osNumber || "");
                }}
                onBack={() => setActiveTab("dashboard")}
              />
            )}

            {activeTab === "ajuda" && (
              <SupportTicketsView
                clientId={authenticatedClientId}
                clientName={clientData?.name}
                onBack={() => setActiveTab("dashboard")}
              />
            )}

            {activeTab === "catalogo" && (
              <RepairedEquipmentCatalogView
                onRequestRepair={(categoryTitle) => {
                  setActiveTab("pedidos_servico");
                }}
              />
            )}

            {activeTab === "opiniao_tecnica" && (
              <div className="space-y-4">
                <button
                  onClick={() => setActiveTab("dashboard")}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-xs"
                >
                  <ArrowLeft size={15} />
                  <span>Voltar ao Painel do Cliente</span>
                </button>

                <EquipmentAdviceSection
                  clientId={authenticatedClientId}
                  clientName={clientData?.name}
                  clientPhone={clientData?.phone || clientData?.whatsapp}
                  onSuccessBack={() => setActiveTab("dashboard")}
                  onBack={() => setActiveTab("dashboard")}
                />
              </div>
            )}
          </div>
        ) : (pendingPinVerification || (!isPhoneVerified && !hasStaffRole)) ? (
            /* Phone Security Verification Gate Card */
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-lg mx-auto bg-white dark:bg-[#161c28] p-8 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800">
                <div className="w-14 h-14 bg-brand-50 dark:bg-brand-900/20 text-brand-500 rounded-2xl flex items-center justify-center mb-6">
                    <ShieldCheck size={30} />
                </div>
                <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight mb-2">
                    Confirmação de Acesso
                </h2>
                <p className="text-slate-500 dark:text-slate-400 text-sm mb-6">
                    Processo localizado: <strong className="text-slate-900 dark:text-white">{pendingPinVerification?.osNumber || orderData?.osNumber || scheduleData?.osNumber}</strong>
                </p>

                <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 mb-6 text-sm text-slate-600 dark:text-slate-300">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Telefone Registado</p>
                    <p className="font-mono text-base font-bold text-slate-900 dark:text-white">
                        {pendingPinVerification?.maskedPhone || maskPhoneNumber(
                          clientData?.phone ||
                          clientData?.whatsapp ||
                          (orderData as any)?.clientPhone ||
                          (orderData as any)?.phone ||
                          (orderData as any)?.whatsapp ||
                          (scheduleData as any)?.clientPhone ||
                          (scheduleData as any)?.phone ||
                          (scheduleData as any)?.whatsapp ||
                          (scheduleData as any)?.contactPhone ||
                          (scheduleData as any)?.telefone ||
                          ""
                        )}
                    </p>
                </div>

                <form onSubmit={handleVerifyPortalAccess} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2">
                            Digite os 4 últimos dígitos do seu telemóvel (PIN)
                        </label>
                        <div className="relative">
                          <input
                              type={showAccessPin ? "text" : "password"}
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={4}
                              value={accessPhoneDigits}
                              onChange={(e) => {
                                  setAccessPhoneDigits(e.target.value.replace(/\D/g, ""));
                                  setAccessPhoneError("");
                              }}
                              placeholder="••••"
                              disabled={isLockedOut}
                              className="w-full p-4 pr-12 bg-slate-50 dark:bg-[#0f1520] border border-slate-200 dark:border-slate-700 rounded-xl text-center text-2xl font-bold tracking-widest text-slate-900 dark:text-white outline-none focus:border-cyan-500 transition-all"
                              autoFocus
                          />
                          <button
                              type="button"
                              onClick={() => setShowAccessPin(!showAccessPin)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                              title={showAccessPin ? "Ocultar PIN" : "Mostrar PIN"}
                          >
                              {showAccessPin ? <EyeOff size={20} /> : <Eye size={20} />}
                          </button>
                        </div>
                    </div>

                    {accessPhoneError && (
                        <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-xl text-xs font-bold text-red-600 dark:text-red-400">
                            {accessPhoneError}
                        </div>
                    )}

                    <div className="flex gap-3 pt-2">
                        <button
                            type="button"
                            onClick={() => {
                                setOrderData(null);
                                setScheduleData(null);
                                setClientData(null);
                                setPendingPinVerification(null);
                                setOsNumber("");
                                setAccessPhoneDigits("");
                                setAccessPhoneError("");
                                setError("");
                            }}
                            className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors"
                        >
                            Voltar
                        </button>
                        <button
                            type="submit"
                            disabled={loading || accessPhoneDigits.length !== 4 || isLockedOut}
                            className="flex-1 py-3 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-colors shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading && <Clock className="animate-spin" size={16} />}
                            Validar Acesso
                        </button>
                    </div>
                </form>
            </motion.div>
        ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Terms of Service Banner */}
                {(clientData?.id || authenticatedClientId) && (
                <div className="md:col-span-3">
                  {!termsAccepted ? (
                      <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800/50 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
                          <div className="flex items-center gap-3 text-yellow-800 dark:text-yellow-300">
                              <AlertTriangle size={20} className="shrink-0" />
                              <p className="text-sm font-medium">
                                  <strong>⚠ Termos de Serviço Atualizados:</strong> Para continuar a interagir com os seus processos, aceite os novos termos de serviço.
                              </p>
                          </div>
                          <button 
                              onClick={() => setShowTermsModal(true)}
                              className="w-full sm:w-auto whitespace-nowrap bg-yellow-100 hover:bg-yellow-200 text-yellow-800 dark:bg-yellow-900/50 dark:hover:bg-yellow-800 dark:text-yellow-200 px-4 py-2 rounded-lg text-sm font-bold transition-colors"
                          >
                              Ver Termos de Serviço
                          </button>
                      </div>
                  ) : (
                      <div className="flex justify-end">
                          <button 
                              onClick={() => setShowTermsModal(true)}
                              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 flex items-center gap-1 transition-colors"
                          >
                              <ShieldCheck size={14} />
                              Ver Termos de Serviço (Aceite versão {clientData?.last_terms_version})
                          </button>
                      </div>
                  )}
                </div>
                )}

                {/* Main Content Column */}
                <div className="md:col-span-2 space-y-6">
                    {/* Header Info Banner */}
                    <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div>
                            <p className="text-[12px] font-bold text-slate-400 uppercase tracking-widest mb-1">
                              {isScheduleMode ? "CÓDIGO DO AGENDAMENTO" : "CÓDIGO DE PROCESSO"}
                            </p>
                            <h2 className="text-3xl font-black text-slate-900 dark:text-white tracking-tighter">
                                {isScheduleMode ? (scheduleData?.scheduleNumber || scheduleData?.osNumber) : orderData?.osNumber}
                            </h2>
                        </div>
                        <span className={`px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider ${getStatusColor(currentStatusDisplay)}`}>
                            {translateStatus(currentStatusDisplay)}
                        </span>
                    </div>

                    {/* Full Sanitized Schedule Card (when viewing a schedule) */}
                    {isScheduleMode && scheduleData && (() => {
                      const portalSched = buildSanitizedPortalScheduleView(scheduleData, [], companySettings);
                      const { datePart, timePart } = extractLuandaDateAndTime(portalSched.scheduledDate);
                      const locTypeLabel = portalSched.locationType ? (LOCATION_TYPE_LABELS[portalSched.locationType] || portalSched.locationType) : "Atendimento Técnico";
                      return (
                        <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-cyan-200/70 dark:border-cyan-900/40 space-y-5">
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                            <div>
                              <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
                                <Calendar size={18} className="text-cyan-500" />
                                Detalhes do Agendamento
                              </h3>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {portalSched.isPendingConfirmation
                                  ? "Pendente de confirmação pela coordenação ou pelo cliente."
                                  : `Agendado em ${portalSched.timezone}`}
                              </p>
                            </div>
                            {portalSched.canRequestChange && (
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPortalReqDate(datePart);
                                    setPortalReqTime(timePart);
                                    setPortalReqReason("");
                                    setPortalRequestModal("reschedule");
                                  }}
                                  className="px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 text-xs font-bold transition-colors"
                                >
                                  Pedir Reagendamento
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPortalReqReason("");
                                    setPortalRequestModal("cancel");
                                  }}
                                  className="px-3 py-2 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 text-xs font-bold transition-colors"
                                >
                                  Pedir Cancelamento
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Data e Hora Prevista</p>
                              <p className="font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                                {datePart.split("-").reverse().join("/")} às {timePart}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5">Duração estimada: {portalSched.durationMinutes} minutos</p>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Modalidade / Serviço</p>
                              <p className="font-bold text-slate-900 dark:text-white mt-1">{locTypeLabel}</p>
                              <p className="text-xs text-slate-500 mt-0.5">{portalSched.device}</p>
                            </div>
                            <div className="sm:col-span-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Morada & Instruções de Visita</p>
                              <p className="font-semibold text-slate-800 dark:text-slate-200 mt-1">{portalSched.location}</p>
                              {portalSched.arrivalInstructions && (
                                <p className="text-xs text-slate-500 mt-1">{portalSched.arrivalInstructions}</p>
                              )}
                            </div>
                          </div>

                          {(portalSched.rescheduleRequest || portalSched.cancelRequest) && (
                            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                              {portalSched.rescheduleRequest && (
                                <p>
                                  <strong>Pedido de Reagendamento ({portalSched.rescheduleRequest.status}):</strong>{" "}
                                  {portalSched.rescheduleRequest.requestedDate?.replace("T", " às ")} — {portalSched.rescheduleRequest.reason}
                                </p>
                              )}
                              {portalSched.cancelRequest && (
                                <p>
                                  <strong>Pedido de Cancelamento ({portalSched.cancelRequest.status}):</strong>{" "}
                                  {portalSched.cancelRequest.reason}
                                </p>
                              )}
                            </div>
                          )}

                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span>Contacto autorizado da empresa:</span>
                            <span className="font-bold text-slate-700 dark:text-slate-200">
                              {portalSched.companyContact.phone} • {portalSched.companyContact.email}
                            </span>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Timeline */}
                    <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800">
                        <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight mb-6 flex items-center gap-2">
                            <Activity size={20} className="text-brand-500" />
                            Linha Temporal
                        </h3>
                        <div className="relative pt-4">
                             <div className="absolute top-8 bottom-4 left-6 w-0.5 bg-slate-100 dark:bg-slate-800 z-0 hidden sm:block"></div>
                             <div className="space-y-6">
                                {timelineStages.map((stage, idx) => {
                                    const isCompleted = idx <= currentIndex;
                                    const isCurrent = idx === currentIndex;
                                    
                                    return (
                                        <div key={idx} className="relative z-10 flex items-start gap-4">
                                            <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 border-4 border-white dark:border-[#161c28] transition-colors ${isCompleted ? 'bg-brand-500 text-white shadow-md shadow-brand-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                                                {isCompleted ? <Check size={20} /> : <div className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600"></div>}
                                            </div>
                                            <div className={`pt-3 ${isCompleted ? 'opacity-100' : 'opacity-40'}`}>
                                                <p className={`font-bold uppercase tracking-wide ${isCurrent ? 'text-brand-500' : 'text-slate-800 dark:text-slate-200'}`}>
                                                    {stage.label}
                                                </p>
                                            </div>
                                        </div>
                                    )
                                })}
                             </div>
                        </div>
                    </div>

                    {/* Partner Forwarding Info — Ama Tec 365 (Client View) */}
                    {((orderData && ((orderData as any).assignedPartnerId || (orderData as any).assignedPartnerName)) || (scheduleData && ((scheduleData as any).assignedPartnerId || (scheduleData as any).assignedPartnerName))) && (
                        <div className="bg-gradient-to-r from-indigo-50 to-blue-50 dark:from-indigo-950/40 dark:to-blue-950/40 p-6 rounded-[24px] shadow-sm border border-indigo-200 dark:border-indigo-800/60 space-y-4">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-black uppercase tracking-wider text-indigo-800 dark:text-indigo-300 flex items-center gap-2">
                                    <Sparkles size={16} className="text-indigo-500" />
                                    Ama Tec 365 — Encaminhamento a Parceiro Credenciado
                                </span>
                                <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800">
                                    {((orderData || scheduleData)?.status === 'concluido' || (orderData || scheduleData)?.status === 'entrega')
                                        ? 'Serviço Concluído pelo Parceiro'
                                        : 'Em Atendimento pelo Parceiro'}
                                </span>
                            </div>

                            <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-indigo-100 dark:border-indigo-900/40 shadow-2xs">
                                <div className="p-3 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-bold text-xl">
                                    🏢
                                </div>
                                <div className="space-y-0.5">
                                    <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                                        Empresa Parceira Responsável
                                    </p>
                                    <p className="text-base font-black text-slate-900 dark:text-white">
                                        {((orderData as any)?.assignedPartnerName || (scheduleData as any)?.assignedPartnerName || "Parceiro Credenciado Certificado Ama Tec")}
                                    </p>
                                </div>
                            </div>

                            <p className="text-xs text-indigo-700 dark:text-indigo-300 leading-relaxed font-medium">
                                ℹ Este processo foi atribuído a um parceiro certificado da rede <strong>Ama Tec 365</strong>. O parceiro é responsável pela execução direta do serviço sob os padrões de qualidade e supervisão técnica da Ama Tec.
                            </p>
                        </div>
                    )}

                    {/* Pre-Confirmation Context Check */}
                    {(isScheduleMode && scheduleData?.status === 'pending') && (
                        <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-brand-200 dark:border-brand-900/30 ring-1 ring-brand-500/20">
                            <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight mb-4 flex items-center gap-2">
                                <ShieldCheck size={20} className="text-brand-500" />
                                Confirmação de Agendamento
                            </h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                                Por favor, verifique e confirme os seus dados abaixo. Esta informação garante os alertas via WhatsApp e precisão na assistência técnica.
                            </p>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Nome Completo</label>
                                    <input type="text" value={confirmName} onChange={e => setConfirmName(e.target.value)} className="w-full p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-sm outline-none" />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Telefone/WhatsApp</label>
                                    <input type="text" value={confirmPhone} onChange={e => setConfirmPhone(e.target.value)} className="w-full p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-sm outline-none" />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Morada</label>
                                    <input type="text" value={confirmAddress} onChange={e => setConfirmAddress(e.target.value)} className="w-full p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-sm outline-none" />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Defeito Reportado</label>
                                    <textarea value={confirmDefect} onChange={e => setConfirmDefect(e.target.value)} className="w-full p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-sm outline-none resize-none h-24" />
                                </div>
                            </div>
                            
                            {termsAccepted ? (
                                <button onClick={onConfirmScheduleClick} disabled={loading} className="w-full py-4 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-bold uppercase tracking-wider transition-colors shadow-md flex justify-center items-center gap-2">
                                    {loading && <Clock className="animate-spin" size={18} />}
                                    Confirmar Dados & Agendamento
                                </button>
                            ) : (
                                <button onClick={() => setShowTermsModal(true)} type="button" className="w-full py-4 bg-slate-200 dark:bg-slate-700 hover:bg-brand-100 hover:text-brand-600 dark:hover:bg-brand-900/30 dark:hover:text-brand-400 text-slate-500 dark:text-slate-400 rounded-xl font-bold uppercase tracking-wider transition-colors shadow-none flex justify-center items-center gap-2">
                                    <ShieldCheck size={18} />
                                    Aceitar Termos para Confirmar
                                </button>
                            )}
                        </div>
                    )}

                    {/* Pre-Budget Approval Context Check */}
                    {(!isScheduleMode && (orderData?.status === 'aguardando_aprovacao' || (orderData?.status === 'orcamento' && (orderData?.estimatedCost || 0) > 0) || orderData?.budgetStatus === 'approved' || orderData?.budgetStatus === 'rejected' || orderData?.budgetStatus === 'negotiating' || orderData?.negotiationState)) && (
                        <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-yellow-200 dark:border-yellow-900/30 overflow-hidden relative">
                             <div className="absolute top-0 right-0 w-32 h-32 bg-yellow-400 opacity-5 blur-[80px] rounded-full pointer-events-none"></div>
                             
                             <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
                                <div>
                                    <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
                                        <DollarSign size={24} className="text-yellow-500" />
                                        Orçamento & Negociação
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                        Detalhes técnicos e negociação direta de valores.
                                    </p>
                                </div>
                                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                                    {orderData.negotiationState || orderData.budgetStatus || 'Sem Negociação'}
                                </span>
                             </div>

                             <div className="bg-slate-50 dark:bg-slate-900/50 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 mb-6">
                                <p className="text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-1">Diagnóstico Técnico</p>
                                <p className="text-sm text-slate-800 dark:text-slate-200 font-medium mb-4">{orderData.diagnosis || "Verificou-se a anomalia descrita."}</p>
                                
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-700/50">
                                    <div>
                                        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Orçamento Inicial</p>
                                        <p className="text-2xl font-black text-slate-900 dark:text-white">Kz {safeFmt(orderData.originalBudget || orderData.estimatedCost)}</p>
                                    </div>
                                    {orderData.suggestedBudget && orderData.suggestedBudget !== (orderData.originalBudget || orderData.estimatedCost) && (
                                        <div>
                                            <p className="text-[11px] font-bold text-blue-500 uppercase tracking-wider">Valor Proposto</p>
                                            <p className="text-2xl font-black text-blue-600 dark:text-blue-400">Kz {safeFmt(orderData.suggestedBudget)}</p>
                                        </div>
                                    )}
                                </div>
                             </div>

                             {/* State: Contraproposta da Empresa */}
                             {(orderData.negotiationState === 'contraproposta' || orderData.budgetStatus === 'contraproposta') ? (
                                 <div className="bg-indigo-50 dark:bg-indigo-900/20 p-5 rounded-2xl border border-indigo-200 dark:border-indigo-800 mb-6 space-y-4">
                                     <div>
                                         <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">Nova Contraproposta da Ama Tec</span>
                                         <p className="text-3xl font-black text-indigo-900 dark:text-white mt-1">
                                             Kz {safeFmt(orderData.counterAmount || orderData.suggestedBudget)}
                                         </p>
                                         <p className="text-xs text-indigo-700 dark:text-indigo-300 mt-1">
                                             A Ama Tec analisou o seu pedido e apresenta esta contraproposta para dar início imediato ao trabalho.
                                         </p>
                                     </div>

                                     <div className="flex flex-col sm:flex-row gap-3 pt-2">
                                         <button
                                             onClick={handleAcceptCounterproposal}
                                             disabled={loading}
                                             className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold uppercase tracking-wider text-xs transition-colors shadow-md"
                                         >
                                             Aceitar Contraproposta
                                         </button>
                                         <button
                                             onClick={() => setIsNegotiating(true)}
                                             disabled={loading}
                                             className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold uppercase tracking-wider text-xs transition-colors shadow-md"
                                         >
                                             Fazer Nova Proposta
                                         </button>
                                         <button
                                             onClick={handleRejectCounterproposal}
                                             disabled={loading}
                                             className="py-3 px-4 bg-white hover:bg-red-50 text-red-600 dark:bg-slate-800 dark:text-red-400 rounded-xl font-bold uppercase tracking-wider text-xs transition-colors border border-red-200 dark:border-red-900/30"
                                         >
                                             Recusar
                                         </button>
                                     </div>
                                 </div>
                             ) : (orderData.negotiationState === 'proposta_enviada' || orderData.negotiationState === 'em_analise' || orderData.budgetStatus === 'negotiating') ? (
                                 <div className="bg-blue-50 dark:bg-blue-900/20 p-5 rounded-2xl border border-blue-200 dark:border-blue-800 text-center">
                                     <p className="text-sm font-bold text-blue-800 dark:text-blue-200">
                                         Proposta de Kz {safeFmt(orderData.suggestedBudget)} enviada à Ama Tec.
                                     </p>
                                     {orderData.negotiationReason && (
                                         <p className="text-xs text-blue-700 dark:text-blue-300 mt-1 italic">
                                             Motivo: "{orderData.negotiationReason}"
                                         </p>
                                     )}
                                     <p className="text-xs text-blue-600 dark:text-blue-400 mt-2">
                                         A equipa técnica está a analisar a sua proposta. Receberá uma resposta em breve.
                                     </p>
                                 </div>
                             ) : (orderData.negotiationState === 'aceite_cliente' || orderData.negotiationState === 'aceite_empresa' || orderData.budgetStatus === 'approved') ? (
                                 <div className="bg-emerald-50 dark:bg-emerald-900/20 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800 text-center">
                                     <p className="text-base font-black text-emerald-800 dark:text-emerald-200">
                                         Orçamento Aprovado — Valor Final: Kz {safeFmt(orderData.finalApprovedAmount || orderData.estimatedCost)}
                                     </p>
                                     <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                                         O trabalho técnico foi autorizado e está em andamento.
                                     </p>
                                 </div>
                             ) : (orderData.negotiationState === 'recusada' || orderData.budgetStatus === 'rejected') ? (
                                 <div className="bg-red-50 dark:bg-red-900/20 p-5 rounded-2xl border border-red-200 dark:border-red-800 text-center">
                                     <p className="text-sm font-bold text-red-800 dark:text-red-200">
                                         Orçamento / Negociação Recusada
                                     </p>
                                     <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                                         O processo foi encerrado sem reparação.
                                     </p>
                                 </div>
                             ) : isNegotiating ? (
                                 <div className="bg-blue-50 dark:bg-blue-900/20 p-5 rounded-2xl border border-blue-100 dark:border-blue-900/30 mb-6 slide-in-from-top-4 animate-in space-y-4">
                                     <div>
                                         <label className="block text-[11px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider mb-2">Valor Sugerido (Kz)</label>
                                         <input 
                                             type="number" 
                                             value={negotiationValue} 
                                             onChange={e => {
                                                 setNegotiationValue(e.target.value);
                                                 setNegotiationError("");
                                             }} 
                                             placeholder={`Orçamento atual: Kz ${(orderData.estimatedCost || 0).toLocaleString()}`}
                                             className="w-full p-4 bg-white dark:bg-slate-800 rounded-xl border border-blue-200 dark:border-blue-800 text-lg font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500" 
                                         />
                                     </div>
                                     <div>
                                        <label className="block text-[11px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider mb-2">Motivo da Proposta</label>
                                        <select
                                            value={negotiationReason}
                                            onChange={e => setNegotiationReason(e.target.value)}
                                            className="w-full p-4 bg-white dark:bg-slate-800 rounded-xl border border-blue-200 dark:border-blue-800 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
                                        >
                                            <option value="">Selecione um motivo...</option>
                                            <option value="Encontrei preço mais baixo">Encontrei um preço mais baixo noutro local</option>
                                            <option value="Sou cliente frequente">Sou cliente frequente</option>
                                            <option value="Orçamento fora do meu limite">O orçamento está fora das minhas possibilidades atuais</option>
                                            <option value="Outro motivo">Outro motivo</option>
                                        </select>
                                     </div>

                                     {negotiationError && (
                                         <p className="text-xs font-bold text-red-500 mt-2">{negotiationError}</p>
                                     )}
                                     <div className="flex flex-col sm:flex-row gap-3 mt-4">
                                         {termsAccepted ? (
                                             <button onClick={onNegotiateClick} disabled={loading} className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold uppercase tracking-wider transition-colors shadow-md">
                                                 Enviar Proposta
                                             </button>
                                         ) : (
                                             <button onClick={() => setShowTermsModal(true)} type="button" className="flex-1 py-3 bg-slate-200 dark:bg-slate-700 hover:bg-brand-100 hover:text-brand-600 text-slate-500 rounded-xl font-bold uppercase tracking-wider transition-colors shadow-none text-xs flex items-center justify-center gap-2">
                                                 <ShieldCheck size={16} /> Aceitar Termos
                                             </button>
                                         )}
                                         <button onClick={() => { setIsNegotiating(false); setNegotiationError(""); }} disabled={loading} className="py-3 px-6 bg-white hover:bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 rounded-xl font-bold uppercase tracking-wider transition-colors shadow-sm border border-slate-200 dark:border-slate-700">
                                             Cancelar
                                         </button>
                                     </div>
                                 </div>
                             ) : (
                                 <div className="flex flex-col sm:flex-row gap-3">
                                     {termsAccepted ? (
                                         <>
                                             <button onClick={() => onApproveBudgetClick(true)} disabled={loading} className="flex-1 py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold uppercase tracking-wider transition-colors shadow-md">
                                                 Aprovar Orçamento
                                             </button>
                                             {companySettings?.negotiationSettings?.enabled !== false && (
                                               <button onClick={() => setIsNegotiating(true)} disabled={loading} className="py-4 px-6 bg-blue-500 hover:bg-blue-600 text-white rounded-xl font-bold uppercase tracking-wider transition-colors shadow-md">
                                                   Negociar Valor
                                               </button>
                                             )}
                                             <button onClick={() => onApproveBudgetClick(false)} disabled={loading} className="py-4 px-6 bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-red-900/30 dark:hover:text-red-400 rounded-xl font-bold uppercase tracking-wider transition-colors">
                                                 Rejeitar
                                             </button>
                                         </>
                                     ) : (
                                         <button onClick={() => setShowTermsModal(true)} type="button" className="flex-1 py-4 bg-slate-200 dark:bg-slate-700 hover:bg-brand-100 hover:text-brand-600 text-slate-500 rounded-xl font-bold uppercase tracking-wider transition-colors shadow-none flex items-center justify-center gap-2">
                                             <ShieldCheck size={18} /> Aceitar Termos de Serviço para Avançar
                                         </button>
                                     )}
                                 </div>
                             )}
                        </div>
                    )}

                </div>

                {/* Payment & Proof of Payment Section */}
                {(!isScheduleMode && orderData && (orderData.negotiationState === 'aceite_cliente' || orderData.negotiationState === 'aceite_empresa' || orderData.budgetStatus === 'approved' || orderData.paymentStatus || (orderData.finalApprovedAmount || 0) > 0)) && (
                    <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-emerald-200 dark:border-emerald-900/30 overflow-hidden relative mt-6 mb-6">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-400 opacity-5 blur-[80px] rounded-full pointer-events-none"></div>

                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-6">
                            <div>
                                <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
                                    <CreditCard size={24} className="text-emerald-500" />
                                    Pagamento & Comprovativo
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                    Dados bancários oficiais e envio do comprovativo de pagamento.
                                </p>
                            </div>
                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                orderData.paymentStatus === 'pago' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' :
                                orderData.paymentStatus === 'comprovativo_enviado' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' :
                                orderData.paymentStatus === 'comprovativo_rejeitado' ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300' :
                                'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300'
                            }`}>
                                {orderData.paymentStatus === 'pago' ? 'Pagamento Confirmado' :
                                 orderData.paymentStatus === 'comprovativo_enviado' ? 'Comprovativo sob Análise' :
                                 orderData.paymentStatus === 'comprovativo_rejeitado' ? 'Comprovativo Rejeitado' :
                                 'Aguardar Pagamento'}
                            </span>
                        </div>

                        {/* Amount Banner */}
                        <div className="bg-emerald-50 dark:bg-emerald-900/20 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800/50 mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                            <div>
                                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">Valor Aprovado a Pagar</p>
                                <p className="text-3xl font-black text-emerald-900 dark:text-emerald-100 mt-1">
                                    Kz {safeFmt(orderData.finalApprovedAmount || orderData.priceCharged || orderData.total || orderData.estimatedCost)}
                                </p>
                            </div>
                            {orderData.paymentProofSubmittedAt && (
                                <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-white/80 dark:bg-slate-800/80 px-3 py-2 rounded-xl font-medium">
                                    Comprovativo enviado em: {new Date(orderData.paymentProofSubmittedAt).toLocaleString()}
                                </p>
                            )}
                        </div>

                        {/* Payment Status Message */}
                        {orderData.paymentStatus === 'pago' ? (
                            <div className="bg-emerald-100/70 dark:bg-emerald-900/30 p-4 rounded-xl border border-emerald-300 dark:border-emerald-700 flex items-center gap-3 mb-6 text-emerald-900 dark:text-emerald-100 text-sm font-bold">
                                <CheckCircle size={20} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <div>
                                    <p>O seu pagamento foi validado e confirmado com sucesso!</p>
                                    <p className="text-xs font-normal text-emerald-700 dark:text-emerald-300 mt-0.5">Obrigado por confiar nos serviços da Ama Tec.</p>
                                </div>
                            </div>
                        ) : orderData.paymentStatus === 'comprovativo_enviado' ? (
                            <div className="bg-blue-50 dark:bg-blue-900/30 p-4 rounded-xl border border-blue-200 dark:border-blue-800 flex items-center gap-3 mb-6 text-blue-900 dark:text-blue-100 text-sm font-bold">
                                <Clock size={20} className="text-blue-600 dark:text-blue-400 shrink-0" />
                                <div>
                                    <p>Comprovativo de pagamento enviado com sucesso!</p>
                                    <p className="text-xs font-normal text-blue-700 dark:text-blue-300 mt-0.5">A nossa equipa financeira está a analisar o documento. Receberá a confirmação assim que for validado.</p>
                                </div>
                            </div>
                        ) : orderData.paymentStatus === 'comprovativo_rejeitado' && (
                            <div className="bg-red-50 dark:bg-red-900/30 p-4 rounded-xl border border-red-200 dark:border-red-800 flex items-center gap-3 mb-6 text-red-900 dark:text-red-100 text-sm font-bold">
                                <AlertTriangle size={20} className="text-red-600 dark:text-red-400 shrink-0" />
                                <div>
                                    <p>O comprovativo enviado anteriormente foi rejeitado.</p>
                                    <p className="text-xs font-normal text-red-700 dark:text-red-300 mt-0.5">Por favor verifique a transferência e submeta um novo comprovativo válido.</p>
                                </div>
                            </div>
                        )}

                        {/* Payment Options Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                            {/* IBAN Transfer */}
                            <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 relative">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                                        <CreditCard size={16} className="text-blue-500" />
                                        Transferência Bancária (IBAN)
                                    </span>
                                    <button 
                                        type="button"
                                        onClick={() => {
                                            navigator.clipboard.writeText("004000004115122710138");
                                            setCopiedIban(true);
                                            setTimeout(() => setCopiedIban(false), 2000);
                                        }}
                                        className="text-[11px] font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 flex items-center gap-1 bg-blue-50 dark:bg-blue-900/40 px-2 py-1 rounded-lg transition-colors"
                                    >
                                        <Copy size={12} /> {copiedIban ? "Copiado!" : "Copiar IBAN"}
                                    </button>
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">IBAN Oficial Ama Tec:</p>
                                <p className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-1 bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 tracking-wider select-all">
                                    AO06 0040 0000 4115 1227 1013 8
                                </p>
                            </div>

                            {/* Express */}
                            <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 relative">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                                        <Phone size={16} className="text-emerald-500" />
                                        Multicaixa Express
                                    </span>
                                    <button 
                                        type="button"
                                        onClick={() => {
                                            navigator.clipboard.writeText("922018397");
                                            setCopiedExpress(true);
                                            setTimeout(() => setCopiedExpress(false), 2000);
                                        }}
                                        className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 flex items-center gap-1 bg-emerald-50 dark:bg-emerald-900/40 px-2 py-1 rounded-lg transition-colors"
                                    >
                                        <Copy size={12} /> {copiedExpress ? "Copiado!" : "Copiar Número"}
                                    </button>
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Número de Telemóvel Express:</p>
                                <p className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-1 bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 tracking-wider select-all">
                                    922 018 397
                                </p>
                            </div>
                        </div>

                        {/* Upload Proof Form */}
                        {orderData.paymentStatus !== 'pago' && (
                            <div className="bg-slate-50 dark:bg-slate-900/40 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
                                <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                                    <Upload size={16} className="text-indigo-500" />
                                    Enviar Comprovativo de Pagamento
                                </h4>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">Método de Pagamento</label>
                                        <select
                                            value={paymentMethod}
                                            onChange={e => setPaymentMethod(e.target.value)}
                                            className="w-full p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                                        >
                                            <option value="transferencia">Transferência Bancária</option>
                                            <option value="multicaixa_express">Multicaixa Express</option>
                                            <option value="tpa">TPA / Cartão</option>
                                            <option value="dinheiro">Dinheiro Vivo</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">Valor Pago (Kz)</label>
                                        <input
                                            type="number"
                                            value={paymentAmountInput}
                                            onChange={e => setPaymentAmountInput(e.target.value)}
                                            placeholder={`Ex: ${(orderData.finalApprovedAmount || orderData.estimatedCost || 0).toString()}`}
                                            className="w-full p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">Data da Operação</label>
                                        <input
                                            type="date"
                                            value={paymentDateInput}
                                            onChange={e => setPaymentDateInput(e.target.value)}
                                            className="w-full p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">Nº Transação / Referência</label>
                                        <input
                                            type="text"
                                            value={transactionRefInput}
                                            onChange={e => setTransactionRefInput(e.target.value)}
                                            placeholder="Ex: TRF-12345678"
                                            className="w-full p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">Ficheiro de Comprovativo (Imagem ou PDF)</label>
                                    <div className="flex items-center gap-3">
                                        <label className="flex-1 cursor-pointer bg-white dark:bg-slate-800 p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 transition-colors flex items-center justify-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                                            <Upload size={16} className="text-emerald-500" />
                                            {paymentProofFile ? paymentProofFile.name : "Clique para selecionar ficheiro (JPG, PNG, PDF)"}
                                            <input 
                                                type="file" 
                                                accept="image/*,application/pdf"
                                                onChange={e => {
                                                    const file = e.target.files?.[0];
                                                    if (file) {
                                                        setPaymentProofFile(file);
                                                        const reader = new FileReader();
                                                        reader.onload = () => setPaymentProofBase64(reader.result as string);
                                                        reader.readAsDataURL(file);
                                                    }
                                                }}
                                                className="hidden"
                                            />
                                        </label>
                                        {paymentProofBase64 && (
                                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-900/30 px-2 py-1 rounded-md flex items-center gap-1">
                                                <CheckCircle size={12} /> Selecionado
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {paymentProofError && (
                                    <p className="text-xs font-bold text-red-500">{paymentProofError}</p>
                                )}

                                <div className="pt-2">
                                    {termsAccepted ? (
                                        <button
                                            type="button"
                                            onClick={onUploadPaymentProofClick}
                                            disabled={isSubmittingProof || loading}
                                            className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold uppercase tracking-wider text-xs transition-colors shadow-md flex items-center justify-center gap-2"
                                        >
                                            <Send size={16} />
                                            {isSubmittingProof ? "A enviar comprovativo..." : "Submeter Comprovativo de Pagamento"}
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => setShowTermsModal(true)}
                                            className="w-full py-3.5 bg-slate-200 dark:bg-slate-700 hover:bg-brand-100 hover:text-brand-600 text-slate-500 rounded-xl font-bold uppercase tracking-wider text-xs transition-colors shadow-none flex items-center justify-center gap-2"
                                        >
                                            <ShieldCheck size={16} /> Aceitar Termos para Submeter
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Display Current Uploaded Proof Link */}
                        {orderData.proofOfPaymentUrl && (
                            <div className="mt-4 p-3 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-center justify-between text-xs">
                                <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                    <FileCheck size={16} className="text-emerald-500" />
                                    Comprovativo Anexado ao Processo
                                </span>
                                <a 
                                    href={orderData.proofOfPaymentUrl} 
                                    target="_blank" 
                                    rel="noreferrer"
                                    className="text-blue-600 dark:text-blue-400 font-bold hover:underline flex items-center gap-1"
                                >
                                    <Download size={14} /> Ver Ficheiro
                                </a>
                            </div>
                        )}
                    </div>
                )}

                {/* Negotiation History Section */}
                {orderData?.negotiationHistory && orderData.negotiationHistory.length > 0 && (
                    <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800 relative overflow-hidden mt-6 mb-6">
                         <div className="absolute top-0 left-0 w-2 h-full bg-blue-500"></div>
                         <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest mb-4 flex items-center gap-2">
                            <History size={16} className="text-blue-500" />
                            Histórico de Negociação
                         </h3>
                         <div className="space-y-4">
                            {orderData.negotiationHistory.map((history, i) => (
                                <div key={i} className={`flex flex-col p-3 rounded-xl border ${history.type === 'company_proposal' ? 'bg-indigo-50 dark:bg-indigo-900/10 border-indigo-100 dark:border-indigo-800' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'}`}>
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                            {history.type === 'client_proposal' ? 'A Sua Proposta' : history.type === 'company_proposal' ? 'Nova Proposta da Empresa' : history.type === 'approval' ? 'Proposta Aceite' : 'Decisão'}
                                        </span>
                                        <span className="text-[10px] text-slate-400">
                                            {new Date(history.date).toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-end">
                                        {history.value ? (
                                            <span className="text-lg font-black text-slate-900 dark:text-white">
                                                Kz {history.value.toLocaleString()}
                                            </span>
                                        ) : (
                                            <span></span>
                                        )}
                                    </div>
                                    {history.reason && (
                                        <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200/50 dark:border-slate-700/50 pt-2">
                                            Motivo: {history.reason}
                                        </div>
                                    )}
                                </div>
                            ))}
                         </div>
                    </div>
                )}

                {/* Sidebar Column */}
                <div className="space-y-6">
                    
                    {/* Device Summary */}
                    <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800">
                        <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest mb-6 border-b border-slate-100 dark:border-slate-800 pb-3">
                            <Package size={16} className="inline mr-2 text-brand-500" />
                            Equipamento
                        </h3>
                        <div className="space-y-4">
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Modelo</p>
                                <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-1">
                                    {(isScheduleMode ? scheduleData?.device : `${orderData?.brand} ${orderData?.model}`) || "Não especificado"}
                                </p>
                            </div>
                            {!isScheduleMode && orderData?.serialNumber && (
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nº Série</p>
                                    <p className="text-xs font-mono font-medium text-slate-600 dark:text-slate-400 mt-1">{orderData.serialNumber}</p>
                                </div>
                            )}
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Sintoma Inicial</p>
                                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed bg-slate-50 dark:bg-slate-900/50 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                                    {(isScheduleMode ? scheduleData?.defect : orderData?.reportedDefect) || "Sem descrição"}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Technician/Team Spotlight — strictly sanitized for Portal */}
                    {(() => {
                        if (isScheduleMode && scheduleData) {
                            const portalSched = buildSanitizedPortalScheduleView(scheduleData, [], companySettings);
                            return (
                                <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden relative">
                                    <div className="absolute top-0 right-0 w-24 h-24 bg-brand-500 opacity-5 blur-[40px] rounded-full pointer-events-none"></div>
                                    <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest mb-6 border-b border-slate-100 dark:border-slate-800 pb-3">
                                        <Settings size={16} className="inline mr-2 text-brand-500" />
                                        {portalSched.assignedTechnicians.length > 1 ? "Equipa Responsável" : "O Seu Especialista"}
                                    </h3>
                                    {!portalSched.technicianConfirmed || portalSched.assignedTechnicians.length === 0 ? (
                                        <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                                            <p className="font-bold uppercase tracking-wider">Pendente de confirmação</p>
                                            <p>{portalSched.technicianAssignmentMessage}</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            {portalSched.assignedTechnicians.map((member, i) => (
                                                <div key={i} className="flex items-center gap-4">
                                                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 overflow-hidden shrink-0 border border-indigo-100 dark:border-indigo-800/50 flex items-center justify-center">
                                                        {member.photoUrl ? (
                                                            <img src={member.photoUrl} alt={member.name} className="w-full h-full object-cover" />
                                                        ) : (
                                                            <span className="text-sm font-black text-indigo-600 dark:text-indigo-300">
                                                              {member.initials}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-black text-slate-900 dark:text-white leading-none mb-1.5">{member.name}</p>
                                                        <p className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                                                            {member.role}
                                                            {member.specialty ? ` • ${member.specialty}` : ""}
                                                            {member.isResponsible ? " • Responsável" : ""}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        }

                        const team = orderData?.team && orderData.team.length > 0 
                            ? orderData.team 
                            : (technicianData ? [{ name: technicianData.name, role: technicianData.role || "Técnico Especialista", photoUrl: technicianData.photoUrl, percentage: 100 }] : []);
                        
                        if (team.length === 0) return null;

                        return (
                            <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden relative">
                                <div className="absolute top-0 right-0 w-24 h-24 bg-brand-500 opacity-5 blur-[40px] rounded-full pointer-events-none"></div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest mb-6 border-b border-slate-100 dark:border-slate-800 pb-3">
                                    <Settings size={16} className="inline mr-2 text-brand-500" />
                                    {team.length > 1 ? "Equipa Responsável" : "O Seu Especialista"}
                                </h3>
                                <div className="space-y-4">
                                    {team.map((member: any, i: number) => (
                                        <div key={i} className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 overflow-hidden shrink-0 border border-indigo-100 dark:border-indigo-800/50 flex items-center justify-center">
                                                {member.photoUrl ? (
                                                    <img src={member.photoUrl} alt={member.name} className="w-full h-full object-cover" />
                                                ) : (
                                                    <span className="text-sm font-black text-indigo-600 dark:text-indigo-300">
                                                      {getInitials(member.name)}
                                                    </span>
                                                )}
                                            </div>
                                            <div>
                                                <p className="text-sm font-black text-slate-900 dark:text-white leading-none mb-1.5">{member.name}</p>
                                                <p className="text-[11px] font-bold text-slate-400 tracking-wider">
                                                    <span className="uppercase">{member.role}</span>
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })()}

                    {/* Avaliação de técnicos: formulário (OS concluída) + reputação dos técnicos atribuídos.
                        Só para clientes autenticados no portal — os endpoints validam tudo no servidor. */}
                    {auth.currentUser && !hasStaffRole && (isScheduleMode ? scheduleData?.id : orderData?.id) && (
                        <>
                            {!isScheduleMode && orderData && REVIEWABLE_OS_STATUSES.includes(String(orderData.status)) && (
                                <RateTechniciansPanel
                                    serviceOrderId={orderData.id}
                                    onSubmitted={() => setReviewRefreshKey((k) => k + 1)}
                                />
                            )}
                            <AssignedTechniciansReputation
                                serviceOrderId={isScheduleMode ? null : orderData?.id}
                                scheduleId={isScheduleMode ? scheduleData?.id : null}
                                refreshKey={reviewRefreshKey}
                            />
                        </>
                    )}

                    {/* Client Contacts */}
                    <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800">
                        <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest mb-6 border-b border-slate-100 dark:border-slate-800 pb-3">
                            <User size={16} className="inline mr-2 text-brand-500" />
                            Os Seus Dados
                        </h3>
                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                <Phone size={14} className="text-slate-400" />
                                <span className="text-sm text-slate-600 dark:text-slate-300">{clientData?.phone || clientData?.whatsapp || (orderData as any)?.clientPhone || (scheduleData as any)?.clientPhone || "Não fornecido"}</span>
                            </div>
                            <div className="flex items-center gap-3">
                                <Mail size={14} className="text-slate-400" />
                                <span className="text-sm text-slate-600 dark:text-slate-300">{clientData?.email || (orderData as any)?.clientEmail || (scheduleData as any)?.clientEmail || "Não fornecido"}</span>
                            </div>
                            <div className="flex items-start gap-3">
                                <MapPin size={14} className="text-slate-400 mt-1 shrink-0" />
                                <span className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2">{clientData?.address || (scheduleData as any)?.location || "Não fornecido"}</span>
                            </div>
                        </div>
                    </div>

                    {/* History Logs */}
                    {(() => {
                      const schedLogs = isScheduleMode && scheduleData?.statusHistory
                        ? scheduleData.statusHistory.map((h, i) => ({
                            id: `sh-${i}`,
                            timestamp: h.changedAt,
                            details: `${getScheduleStatusMeta(h.toStatus).portalLabel}${h.reason ? ` — ${h.reason}` : ""}`,
                          }))
                        : [];
                      const mergedLogs = [...schedLogs, ...historyLogs].sort(
                        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
                      );
                      if (mergedLogs.length === 0) return null;
                      return (
                        <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800">
                             <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest mb-4 border-b border-slate-100 dark:border-slate-800 pb-3">
                                <FileText size={16} className="inline mr-2 text-brand-500" />
                                Histórico de Alterações
                            </h3>
                            <div className="space-y-3 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                                {mergedLogs.map(log => (
                                    <div key={log.id} className="text-sm flex flex-col p-2 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-100 dark:border-slate-800/50">
                                        <p className="text-[10px] font-bold text-slate-400 mb-1">{new Date(log.timestamp).toLocaleString("pt-PT")}</p>
                                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">{log.details}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                      );
                    })()}

                </div>
            </motion.div>
        )}
      </div>

      <AnimatePresence>
        {showTermsModal && (
          <TermsOfServiceModal 
            isOpen={showTermsModal} 
            onAccept={() => {
              setShowTermsModal(false);
              setClientData((prev) =>
                prev
                  ? { ...prev, has_accepted_terms: true, last_terms_version: CURRENT_TERMS_VERSION }
                  : prev
              );
            }} 
            clientId={clientData?.id || authenticatedClientId} 
            currentVersion={CURRENT_TERMS_VERSION} 
          />
        )}
        {phoneConfirmationAction && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col p-6 border border-slate-100 dark:border-slate-800"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-brand-100 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 rounded-xl">
                  <ShieldCheck size={24} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">Confirmação de Segurança</h3>
                  <p className="text-xs text-slate-500 font-medium tracking-tight">Verificação de identidade</p>
                </div>
              </div>

              <form onSubmit={handlePhoneConfirmationSubmit} className="space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Por favor, confirme os <strong>últimos 4 dígitos</strong> do seu número de telemóvel registado para autorizar esta operação.
                </p>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                    Últimos 4 Dígitos do Telemóvel (PIN)
                  </label>
                  <div className="relative">
                    <input
                      type={showPhoneConfirmPin ? "text" : "password"}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={4}
                      value={phoneDigits}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "");
                        setPhoneDigits(val);
                        setPhoneDigitsError("");
                      }}
                      placeholder="••••"
                      className="w-full p-4 pr-12 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-center text-2xl font-bold tracking-widest text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-cyan-500 transition-all"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowPhoneConfirmPin(!showPhoneConfirmPin)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                      title={showPhoneConfirmPin ? "Ocultar PIN" : "Mostrar PIN"}
                    >
                      {showPhoneConfirmPin ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                </div>

                {phoneDigitsError && (
                  <p className="text-sm text-red-500 font-bold bg-red-50 dark:bg-red-900/20 p-3 rounded-xl border border-red-100 dark:border-red-900/30">
                    {phoneDigitsError}
                  </p>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneConfirmationAction(null);
                      setPhoneDigits("");
                      setPhoneDigitsError("");
                    }}
                    disabled={loading}
                    className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 rounded-xl font-bold uppercase tracking-wider transition-colors text-sm"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={loading || phoneDigits.length !== 4}
                    className="flex-1 py-3 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-bold uppercase tracking-wider transition-colors text-sm shadow-md flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading && <Clock className="animate-spin" size={16} />}
                    Confirmar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
        {portalRequestModal && scheduleData && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl p-6 border border-slate-100 dark:border-slate-800"
            >
              <h3 className="text-lg font-black text-slate-900 dark:text-white mb-1">
                {portalRequestModal === "reschedule" ? "Solicitar Reagendamento" : "Solicitar Cancelamento"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                O pedido fica sujeito à validação da equipa Ama Tec.
              </p>
              <form onSubmit={handleSubmitPortalScheduleRequest} className="space-y-4">
                {portalRequestModal === "reschedule" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Nova Data</label>
                      <input
                        type="date"
                        required
                        value={portalReqDate}
                        onChange={(e) => setPortalReqDate(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Hora</label>
                      <input
                        type="time"
                        required
                        value={portalReqTime}
                        onChange={(e) => setPortalReqTime(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold dark:text-white"
                      />
                    </div>
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Motivo</label>
                  <textarea
                    required
                    rows={3}
                    value={portalReqReason}
                    onChange={(e) => setPortalReqReason(e.target.value)}
                    placeholder="Explique brevemente o motivo do pedido..."
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs dark:text-white resize-none"
                  />
                </div>
                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setPortalRequestModal(null)}
                    disabled={submittingPortalReq}
                    className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold"
                  >
                    Fechar
                  </button>
                  <button
                    type="submit"
                    disabled={submittingPortalReq}
                    className={`flex-1 py-2.5 rounded-xl text-white text-xs font-bold ${
                      portalRequestModal === "cancel" ? "bg-red-600 hover:bg-red-700" : "bg-indigo-600 hover:bg-indigo-700"
                    }`}
                  >
                    {submittingPortalReq ? "A enviar..." : "Enviar Pedido"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Fixed Bottom Navigation Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 py-2 px-3 shadow-lg flex justify-around items-center">
        <button
          onClick={() => {
            setOrderData(null);
            setScheduleData(null);
            setPendingPinVerification(null);
            setActiveTab("dashboard");
          }}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold px-3 py-1 rounded-xl transition-all ${
            activeTab === "dashboard" && !orderData && !scheduleData && !pendingPinVerification
              ? "text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Home size={20} />
          <span>Início</span>
        </button>

        <button
          onClick={() => {
            setOrderData(null);
            setScheduleData(null);
            setPendingPinVerification(null);
            setActiveTab("pedidos_servico");
          }}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold px-3 py-1 rounded-xl transition-all ${
            activeTab === "pedidos_servico"
              ? "text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Wrench size={20} />
          <span>Pedidos</span>
        </button>

        <button
          onClick={() => {
            setOrderData(null);
            setScheduleData(null);
            setPendingPinVerification(null);
            setActiveTab("catalogo");
          }}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold px-3 py-1 rounded-xl transition-all ${
            activeTab === "catalogo"
              ? "text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Layers size={20} />
          <span>Catálogo</span>
        </button>

        <button
          onClick={() => {
            setOrderData(null);
            setScheduleData(null);
            setPendingPinVerification(null);
            setActiveTab("comprar_equipamento");
          }}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold px-3 py-1 rounded-xl transition-all ${
            activeTab === "comprar_equipamento"
              ? "text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <ShoppingBag size={20} />
          <span>Comprar</span>
        </button>

        <button
          onClick={() => {
            setOrderData(null);
            setScheduleData(null);
            setPendingPinVerification(null);
            setActiveTab("meus_servicos");
          }}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold px-3 py-1 rounded-xl transition-all ${
            activeTab === "meus_servicos"
              ? "text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Package size={20} />
          <span>Serviços</span>
        </button>

        <button
          onClick={() => {
            setOrderData(null);
            setScheduleData(null);
            setPendingPinVerification(null);
            setActiveTab("ajuda");
          }}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold px-3 py-1 rounded-xl transition-all ${
            activeTab === "ajuda"
              ? "text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <MessageSquare size={20} />
          <span>Ajuda</span>
        </button>
      </div>
    </div>
  );
}
