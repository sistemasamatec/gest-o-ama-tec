import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  LogIn,
  LogOut,
  Building2,
  ShieldCheck,
  TrendingUp,
  CreditCard,
  FileCheck,
  DollarSign,
  Eye,
  MousePointerClick,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Upload,
  ArrowRight,
  RefreshCw,
  Sun,
  Moon,
  Home,
  Layers,
  ShoppingBag,
  User,
  Phone,
  Mail,
  Lock,
  ChevronRight,
  ExternalLink,
  Info,
  X,
  FileText,
  Copy,
  Check,
  AlertCircle,
  HelpCircle,
  Award,
} from "lucide-react";
import {
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  User as FirebaseUser,
} from "firebase/auth";
import {
  collection,
  query,
  where,
  onSnapshot,
  orderBy,
  addDoc,
  doc,
  getDoc,
  Timestamp,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db, storage } from "../../firebase";
import { Logo } from "../Logo";
import {
  ConnectPartner,
  ConnectPartnerPayment,
  ConnectPayout,
  ConnectCommission,
  ConnectListing,
  ConnectPartnerPaymentPlan,
  ConnectPartnerPaymentMethod,
  CONNECT_PLAN_CONFIGS,
  getPartnerMonthlyFee,
} from "../../types";
import {
  formatKz,
  formatPeriod,
  getPartnerPaymentStatusBadge,
} from "../../lib/connectPartnerPayments";

import { uploadFile } from "../../lib/fileStorage";
import { useSystemTheme } from "../../lib/systemTheme";
import { SystemThemeBackdrop } from "../SystemThemeBackdrop";
import { AnimatedFooterDock } from "../AnimatedFooterDock";
interface PartnerPortalViewProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onBack: () => void;
}

export function PartnerPortalView({
  darkMode,
  onToggleDarkMode,
  onBack,
}: PartnerPortalViewProps) {
  const systemTheme = useSystemTheme();
  // Auth state
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [partnerData, setPartnerData] = useState<ConnectPartner | null>(null);
  const [partnerLoading, setPartnerLoading] = useState(false);
  const [partnerError, setPartnerError] = useState<string | null>(null);

  // Login form state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<"dashboard" | "mensalidade" | "comissoes" | "anuncios" | "perfil">("dashboard");

  // Portal Data States
  const [payments, setPayments] = useState<ConnectPartnerPayment[]>([]);
  const [payouts, setPayouts] = useState<ConnectPayout[]>([]);
  const [commissions, setCommissions] = useState<ConnectCommission[]>([]);
  const [listings, setListings] = useState<ConnectListing[]>([]);
  const [campaignEvents, setCampaignEvents] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);

  // Modal de envio de comprovativo de mensalidade
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentPlano, setPaymentPlano] = useState<ConnectPartnerPaymentPlan>("basico");
  const [paymentPeriodo, setPaymentPeriodo] = useState<string>(formatPeriod(new Date()));
  const [paymentValor, setPaymentValor] = useState<number>(15000);
  const [paymentMethod, setPaymentMethod] = useState<ConnectPartnerPaymentMethod>("transferencia");
  const [paymentNotes, setPaymentNotes] = useState<string>("");
  const [paymentFile, setPaymentFile] = useState<File | null>(null);
  const [paymentFilePreview, setPaymentFilePreview] = useState<string | null>(null);
  const [submittingProof, setSubmittingProof] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);
  const [proofSuccess, setProofSuccess] = useState<string | null>(null);

  // Copied IBAN feedback
  const [copiedIban, setCopiedIban] = useState(false);

  // 1. Escutar estado de autenticação
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthLoading(false);

      if (user) {
        setPartnerLoading(true);
        setPartnerError(null);
        try {
          // Obter custom claims
          const idTokenResult = await user.getIdTokenResult(true);
          const role = idTokenResult.claims.role;
          const partnerId = idTokenResult.claims.partnerId as string;

          if (partnerId) {
            // Carregar dados diretamente pelo partnerId da claim
            const docRef = doc(db, "connect_partners", partnerId);
            const snap = await getDoc(docRef);
            if (snap.exists()) {
              setPartnerData({ id: snap.id, ...snap.data() } as ConnectPartner);
            } else {
              setPartnerError("Registo de parceiro associado não encontrado no sistema.");
            }
          } else {
            // Fallback: pesquisar por authUid ou email na coleção connect_partners
            const q = query(
              collection(db, "connect_partners"),
              where("authUid", "==", user.uid)
            );
            const snap = await getDoc(doc(db, "connect_partners", user.uid)).catch(() => null);
            
            if (snap && snap.exists()) {
              setPartnerData({ id: snap.id, ...snap.data() } as ConnectPartner);
            } else {
              // Buscar por email
              const emailQ = query(
                collection(db, "connect_partners"),
                where("email", "==", user.email || "")
              );
              onSnapshot(emailQ, (snapshot) => {
                if (!snapshot.empty) {
                  const docSnap = snapshot.docs[0];
                  setPartnerData({ id: docSnap.id, ...docSnap.data() } as ConnectPartner);
                } else {
                  setPartnerError("Esta conta não possui perfil de parceiro credenciado ativo.");
                }
              }, (err) => {
                console.warn("[PartnerPortal] Erro ao carregar parceiro:", err);
                setPartnerError("Permissão recusada ao carregar perfil do parceiro.");
              });
            }
          }
        } catch (err: any) {
          console.error("[PartnerPortal] Erro na identificação do parceiro:", err);
          setPartnerError("Erro ao validar credenciais do parceiro.");
        } finally {
          setPartnerLoading(false);
        }
      } else {
        setPartnerData(null);
        setPartnerLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // 2. Carregar dados do parceiro em tempo real quando autenticado
  useEffect(() => {
    if (!partnerData?.id) return;

    const pid = partnerData.id;

    // Atualizar valores do modal de comprovativo com base no parceiro
    const partnerPlan = (partnerData.planTier as ConnectPartnerPaymentPlan) || "basico";
    setPaymentPlano(partnerPlan);
    setPaymentValor(getPartnerMonthlyFee(partnerData));

    // A) Histórico de Pagamentos de Mensalidade
    const qPayments = query(
      collection(db, "connect_partner_payments"),
      where("partnerId", "==", pid),
      orderBy("createdAt", "desc")
    );
    const unsubPayments = onSnapshot(qPayments, (snap) => {
      const list: ConnectPartnerPayment[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() } as ConnectPartnerPayment));
      setPayments(list);
    }, (err) => {
      console.warn("[PartnerPortal] Erro ao carregar pagamentos:", err);
    });

    // B) Histórico de Payouts (Transferências de Comissões)
    const qPayouts = query(
      collection(db, "connect_payouts"),
      where("partnerId", "==", pid),
      orderBy("createdAt", "desc")
    );
    const unsubPayouts = onSnapshot(qPayouts, (snap) => {
      const list: ConnectPayout[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() } as ConnectPayout));
      setPayouts(list);
    }, (err) => {
      console.warn("[PartnerPortal] Erro ao carregar payouts:", err);
    });

    // C) Comissões detalhadas
    const qCommissions = query(
      collection(db, "connect_commissions"),
      where("partnerId", "==", pid),
      orderBy("createdAt", "desc")
    );
    const unsubCommissions = onSnapshot(qCommissions, (snap) => {
      const list: ConnectCommission[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() } as ConnectCommission));
      setCommissions(list);
    }, (err) => {
      console.warn("[PartnerPortal] Erro ao carregar comissões:", err);
    });

    // D) Artigos / Anúncios na Pracinha
    const qListings = query(
      collection(db, "connect_listings"),
      where("partnerId", "==", pid)
    );
    const unsubListings = onSnapshot(qListings, (snap) => {
      const list: ConnectListing[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() } as ConnectListing));
      setListings(list);
    }, (err) => {
      console.warn("[PartnerPortal] Erro ao carregar anúncios:", err);
    });

    // E) Eventos de Campanhas (Métricas / Analytics)
    const qEvents = query(
      collection(db, "connect_campaign_events"),
      where("partnerId", "==", pid)
    );
    const unsubEvents = onSnapshot(qEvents, (snap) => {
      const list: any[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
      setCampaignEvents(list);
    }, (err) => {
      console.warn("[PartnerPortal] Erro ao carregar eventos:", err);
    });

    // F) Leads / Pedidos Atribuídos
    const qLeads = query(
      collection(db, "connect_leads"),
      where("partnerId", "==", pid)
    );
    const unsubLeads = onSnapshot(qLeads, (snap) => {
      const list: any[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
      setLeads(list);
    }, (err) => {
      console.warn("[PartnerPortal] Erro ao carregar leads:", err);
    });

    return () => {
      unsubPayments();
      unsubPayouts();
      unsubCommissions();
      unsubListings();
      unsubEvents();
      unsubLeads();
    };
  }, [partnerData?.id]);

  // Login handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword);
    } catch (err: any) {
      console.error("[Login Parceiro Error]:", err);
      if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") {
        setLoginError("Email ou palavra-passe incorretos. Verifique os dados ou utilize a recuperação.");
      } else if (err.code === "auth/too-many-requests") {
        setLoginError("Demasiadas tentativas falhadas. Aguarde alguns minutos antes de tentar novamente.");
      } else {
        setLoginError(err.message || "Erro ao iniciar sessão no portal.");
      }
    } finally {
      setLoginLoading(false);
    }
  };

  // Password reset handler
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim()) {
      setLoginError("Por favor introduza o seu email para recuperar a palavra-passe.");
      return;
    }
    setLoginLoading(true);
    setLoginError(null);
    try {
      await sendPasswordResetEmail(auth, loginEmail.trim());
      setResetSent(true);
    } catch (err: any) {
      console.error("[Reset Password Error]:", err);
      setLoginError(err.message || "Erro ao enviar email de recuperação.");
    } finally {
      setLoginLoading(false);
    }
  };

  // Logout handler
  const handleLogout = async () => {
    try {
      await signOut(auth);
      setPartnerData(null);
      setPartnerError(null);
    } catch (err) {
      console.error("Erro ao terminar sessão:", err);
    }
  };

  // Upload proof of payment handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setProofError(null);
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.size > 10 * 1024 * 1024) {
        setProofError("O ficheiro deve ter menos de 10 MB.");
        return;
      }
      setPaymentFile(selectedFile);
      if (selectedFile.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setPaymentFilePreview(reader.result as string);
        };
        reader.readAsDataURL(selectedFile);
      } else {
        setPaymentFilePreview(null);
      }
    }
  };

  const handleSendProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerData) return;

    setProofError(null);
    setProofSuccess(null);

    if (!paymentFile) {
      setProofError("Por favor anexe o ficheiro ou imagem do comprovativo bancário.");
      return;
    }

    if (!paymentPeriodo.trim() || !/^\d{4}-\d{2}$/.test(paymentPeriodo.trim())) {
      setProofError("Indique um período válido (ex: 2026-08).");
      return;
    }

    if (paymentValor <= 0 || isNaN(paymentValor)) {
      setProofError("Indique um valor válido.");
      return;
    }

    setSubmittingProof(true);

    try {
      let downloadUrl = "";
      const sanitizedName = paymentFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `partner_payments/${partnerData.id}/${paymentPeriodo}_${Date.now()}_${sanitizedName}`;
      downloadUrl = await uploadFile(storagePath, paymentFile, paymentFile.type || undefined);

      const now = Timestamp.now();
      const dueDate = Timestamp.fromDate(new Date());

      // Gravar pagamento com status pendente para validação pelo staff
      await addDoc(collection(db, "connect_partner_payments"), {
        partnerId: partnerData.id,
        partnerName: partnerData.companyName || partnerData.name,
        plano: paymentPlano,
        periodo: paymentPeriodo.trim(),
        valor: Number(paymentValor),
        method: paymentMethod,
        notes: paymentNotes.trim() ? `[Enviado pelo Parceiro]: ${paymentNotes.trim()}` : "[Comprovativo enviado via Portal do Parceiro]",
        status: "pendente",
        proofUrl: downloadUrl,
        submittedByPartner: true,
        dueDate: dueDate,
        createdAt: now,
        updatedAt: now,
        companyId: "amatec",
      });

      setProofSuccess("Comprovativo submetido com sucesso! A equipa financeira da Ama Tec irá validar o pagamento em breve.");
      setPaymentFile(null);
      setPaymentFilePreview(null);
      setPaymentNotes("");
      setTimeout(() => {
        setIsPaymentModalOpen(false);
        setProofSuccess(null);
      }, 2500);
    } catch (err: any) {
      console.error("[Submit Proof Error]:", err);
      setProofError(err.message || "Erro ao submeter comprovativo. Tente novamente.");
    } finally {
      setSubmittingProof(false);
    }
  };

  // Cálculos de Métricas
  const totalImpressions = campaignEvents.filter((e) => e.eventType === "impression" || e.type === "impression").length;
  const totalClicks = campaignEvents.filter((e) => e.eventType === "click" || e.type === "click").length;
  const ctr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(1) : "0.0";
  const totalLeads = leads.length;

  const totalCommissionsEarned = commissions.reduce((acc, curr) => acc + (Number(curr.amountDue || 0)), 0);
  const pendingCommissions = commissions
    .filter((c) => c.status === "pendente")
    .reduce((acc, curr) => acc + (Number(curr.amountDue || 0)), 0);
  const totalPayoutsPaid = payouts
    .filter((p) => p.status === "pago")
    .reduce((acc, curr) => acc + (Number(curr.amount || 0)), 0);

  const partnerStatus = partnerData?.status || "ativo";
  const paymentStatus = partnerData?.currentPaymentStatus || "em_dia";
  const statusBadge = getPartnerPaymentStatusBadge(paymentStatus);

  // Loading Screen
  if (authLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 ${darkMode ? "bg-slate-950 text-white" : "bg-slate-900 text-white"}`}>
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-cyan-400 font-bold">A carregar Portal do Parceiro Ama Tec 365...</p>
        </div>
      </div>
    );
  }

  // Se não estiver autenticado ou se não houver utilizador logado, mostrar ecrã de Login do Parceiro
  if (!currentUser || !partnerData) {
    return (
      <div className={`min-h-screen flex flex-col justify-between relative overflow-hidden ${darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-900 text-slate-100"}`}>
        {systemTheme.applyToPortalHub && (
          <SystemThemeBackdrop theme={systemTheme} darkMode={true} variant="login" />
        )}
        {/* Header Superior */}
        <header className="relative z-10 p-4 sm:p-6 flex items-center justify-between border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition-colors"
              title="Voltar"
            >
              <Home className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-lg font-black tracking-tight text-white">
                Ama Tec <span className="text-cyan-400">365</span>
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                Portal do Parceiro
              </span>
            </div>
          </div>
          <button
            onClick={onToggleDarkMode}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-cyan-400" />}
          </button>
        </header>

        {/* Ecrã de Login / Reset de Palavra-Passe */}
        <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-md bg-slate-900/86 border border-white/15 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl relative overflow-hidden"
          >
            {/* Brilho decorativo no topo */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-500 via-sky-400 to-indigo-500" />

            <div className="text-center mb-6">
              <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center mx-auto mb-3 text-cyan-400 shadow-inner">
                <Building2 className="w-7 h-7" />
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {isResetMode ? "Recuperar Palavra-Passe" : "Acesso ao Portal do Parceiro"}
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                {isResetMode
                  ? "Introduza o email da sua empresa credenciada"
                  : "Consulte métricas, comissões e envie comprovativos"}
              </p>
            </div>

            {partnerLoading && (
              <div className="mb-4 p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center gap-2.5 text-cyan-300 text-xs">
                <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                <span>A carregar perfil de parceiro associado...</span>
              </div>
            )}

            {partnerError && (
              <div className="mb-4 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-start gap-2.5 text-rose-300 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">{partnerError}</p>
                  <p className="text-[11px] text-rose-300/80">
                    Se já possui credenciamento, contacte a gestão Ama Tec para receber o seu link de convite.
                  </p>
                </div>
              </div>
            )}

            {loginError && (
              <div className="mb-4 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-2.5 text-rose-300 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            {resetSent ? (
              <div className="space-y-4 text-center">
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
                  <p className="text-left font-medium">
                    Email de recuperação enviado para <strong>{loginEmail}</strong>. Verifique a sua caixa de entrada e spam.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsResetMode(false);
                    setResetSent(false);
                  }}
                  className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition-colors"
                >
                  Voltar ao Login
                </button>
              </div>
            ) : isResetMode ? (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Email do Parceiro
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="parceiro@empresa.com"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-bold text-xs transition-all shadow-lg shadow-cyan-600/20 flex items-center justify-center gap-2"
                >
                  {loginLoading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>Enviar Email de Recuperação</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsResetMode(false);
                      setLoginError(null);
                    }}
                    className="text-xs text-slate-400 hover:text-cyan-400 transition-colors"
                  >
                    Lembrou-se da palavra-passe? Voltar ao Login
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Email do Parceiro
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="parceiro@empresa.com"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-300">
                      Palavra-Passe
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsResetMode(true);
                        setLoginError(null);
                      }}
                      className="text-[11px] text-cyan-400 hover:underline"
                    >
                      Esqueceu a palavra-passe?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full py-3.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-bold text-sm transition-all shadow-lg shadow-cyan-600/25 flex items-center justify-center gap-2 mt-2"
                >
                  {loginLoading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" />
                      <span>Entrar no Portal</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {currentUser && !partnerData && (
              <div className="mt-6 pt-4 border-t border-slate-800 text-center">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-xs text-rose-400 hover:underline flex items-center justify-center gap-1.5 mx-auto"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sair da conta atual ({currentUser.email})</span>
                </button>
              </div>
            )}
          </motion.div>
        </main>

        {/* Rodapé Informativo */}
        <footer className="relative z-10 p-4 text-center text-xs text-slate-300/80 border-t border-white/10 bg-slate-950/40 backdrop-blur-md">
          Ama Tec 365 • Rede de Parceiros Credenciados • Angola
        </footer>
      </div>
    );
  }

  // Parceiro autenticado e identificado
  return (
    <div className={`min-h-screen flex flex-col ${darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"}`}>
      {/* Barra de Navegação Superior */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black text-slate-900 dark:text-white leading-tight">
                  {partnerData.companyName || partnerData.name}
                </h1>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {partnerData.planTier?.toUpperCase() || "BÁSICO"}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {partnerData.name} • NIF: <span className="font-mono">{partnerData.nif}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Status da Mensalidade */}
            <div className={`hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}>
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{statusBadge.label}</span>
            </div>

            <button
              onClick={() => setIsPaymentModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-all shadow-sm"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Enviar Comprovativo</span>
              <span className="sm:hidden">Comprovativo</span>
            </button>

            <button
              onClick={onToggleDarkMode}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              title="Alternar Tema"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-cyan-500" />}
            </button>

            <button
              onClick={handleLogout}
              className="flex items-center gap-1 p-2 sm:px-3 sm:py-1.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500 hover:text-white transition-colors text-xs font-bold"
              title="Terminar Sessão"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>

        {/* Abas de Navegação Mobile & Desktop */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-2 overflow-x-auto no-scrollbar border-t border-slate-100 dark:border-slate-800/60 pt-1 pb-1">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === "dashboard"
                ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Painel Geral</span>
          </button>

          <button
            onClick={() => setActiveTab("mensalidade")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === "mensalidade"
                ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Minha Mensalidade</span>
            {payments.filter((p) => p.status === "pendente").length > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500" />
            )}
          </button>

          <button
            onClick={() => setActiveTab("comissoes")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === "comissoes"
                ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>Comissões & Payouts</span>
          </button>

          <button
            onClick={() => setActiveTab("anuncios")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === "anuncios"
                ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Meus Artigos ({listings.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("perfil")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === "perfil"
                ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <User className="w-4 h-4" />
            <span>Perfil & Ajuda</span>
          </button>
        </div>
      </header>

      {/* Alerta de Pagamento em Atraso se aplicável */}
      {paymentStatus === "atrasado" && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-3 text-amber-700 dark:text-amber-300 text-xs">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
              <span>
                <strong>Aviso de Mensalidade:</strong> Consta uma mensalidade em atraso. Envie o seu comprovativo de pagamento para reativar a visibilidade total dos seus anúncios na Pracinha.
              </span>
            </div>
            <button
              onClick={() => setIsPaymentModalOpen(true)}
              className="shrink-0 px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] transition-colors"
            >
              Regularizar Agora
            </button>
          </div>
        </div>
      )}

      {/* Conteúdo Principal por Aba */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {activeTab === "dashboard" && (
          <div className="space-y-6">
            {/* Cartões de Métricas Principais */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                  <span className="text-xs font-bold">Impressões</span>
                  <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-500">
                    <Eye className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 dark:text-white">
                  {totalImpressions}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Visualizações de anúncios</p>
              </div>

              <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                  <span className="text-xs font-bold">Cliques / Aberturas</span>
                  <div className="p-2 rounded-xl bg-sky-500/10 text-sky-500">
                    <MousePointerClick className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 dark:text-white">
                  {totalClicks}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">CTR médio: <strong>{ctr}%</strong></p>
              </div>

              <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                  <span className="text-xs font-bold">Pedidos / Leads</span>
                  <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
                    <FileCheck className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 dark:text-white">
                  {totalLeads}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Clientes interessados</p>
              </div>

              <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                  <span className="text-xs font-bold">Comissões a Receber</span>
                  <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
                    <DollarSign className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  {formatKz(pendingCommissions)}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Já recebido: {formatKz(totalPayoutsPaid)}
                </p>
              </div>
            </div>

            {/* Banner de Estado da Adesão */}
            <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-950 text-white border border-slate-800 relative overflow-hidden shadow-xl">
              <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                      Plano {partnerData.planTier?.toUpperCase() || "BÁSICO"}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}>
                      {statusBadge.label}
                    </span>
                  </div>
                  <h2 className="text-xl font-black text-white mt-2">
                    {partnerData.companyName}
                  </h2>
                  <p className="text-xs text-slate-400 max-w-xl">
                    Comissão negociada de <strong>{partnerData.leadCommissionRate ?? partnerData.commissionRate ?? 10}%</strong> sobre serviços gerados. Mensalidade de <strong>{formatKz(getPartnerMonthlyFee(partnerData))}</strong>.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={() => setIsPaymentModalOpen(true)}
                    className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs transition-all shadow-md flex items-center gap-2"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Enviar Comprovativo do Mês</span>
                  </button>
                  <button
                    onClick={() => setActiveTab("anuncios")}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition-colors flex items-center gap-2"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Ver Meus Anúncios</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Resumo de Atividades Recentes */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Últimos Pagamentos de Mensalidade */}
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-cyan-500" />
                    <span>Mensalidades Recentes</span>
                  </h3>
                  <button
                    onClick={() => setActiveTab("mensalidade")}
                    className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline font-bold"
                  >
                    Ver todas
                  </button>
                </div>

                {payments.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    Nenhum registo de pagamento de mensalidade encontrado.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {payments.slice(0, 3).map((p) => (
                      <div
                        key={p.id}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5">
                          <p className="font-bold text-slate-800 dark:text-slate-200">
                            Período {p.periodo}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {formatKz(p.valor)} • {p.method?.toUpperCase()}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                            p.status === "pago"
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                              : p.status === "pendente"
                              ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                              : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Últimas Comissões / Payouts */}
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-emerald-500" />
                    <span>Últimos Payouts de Comissões</span>
                  </h3>
                  <button
                    onClick={() => setActiveTab("comissoes")}
                    className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline font-bold"
                  >
                    Ver histórico
                  </button>
                </div>

                {payouts.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    Ainda não há transferências de comissão emitidas.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {payouts.slice(0, 3).map((p) => (
                      <div
                        key={p.id}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5">
                          <p className="font-bold text-slate-800 dark:text-slate-200">
                            Transferência Ama Tec • {(p as any).payoutNumber || p.id?.slice(0, 8)}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {formatKz(p.amount)} • {(p as any).period || "Comissões"}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          {p.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ABA 2: MINHA MENSALIDADE */}
        {activeTab === "mensalidade" && (
          <div className="space-y-6">
            {/* Cartão Informativo de Coordenadas Bancárias para Pagamento */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-cyan-500" />
                    <span>Coordenadas para Pagamento da Mensalidade</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Efetue a transferência da mensalidade e anexe o comprovativo abaixo para validação.
                  </p>
                </div>
                <button
                  onClick={() => setIsPaymentModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-all shadow-sm flex items-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  <span>Enviar Novo Comprovativo</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Banco / Entidade:</span>
                    <span className="font-bold text-slate-900 dark:text-white">Banco BAI</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Titular da Conta:</span>
                    <span className="font-bold text-slate-900 dark:text-white">Ama Tec Eletrónica Lda</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400">IBAN:</span>
                    <div className="flex items-center gap-2 font-mono font-bold text-slate-900 dark:text-white">
                      <span>AO06 0040 0000 4115 1227 1013 8</span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText("AO06004000004115122710138");
                          setCopiedIban(true);
                          setTimeout(() => setCopiedIban(false), 2000);
                        }}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-cyan-600 dark:text-cyan-400"
                        title="Copiar IBAN"
                      >
                        {copiedIban ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Plano Atual:</span>
                    <span className="font-bold text-slate-900 dark:text-white uppercase">{partnerData.planTier || "Básico"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Valor da Mensalidade:</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatKz(getPartnerMonthlyFee(partnerData))}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400">Estado Atual:</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}>
                      {statusBadge.label}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Tabela de Histórico de Mensalidades */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Histórico de Mensalidades & Comprovativos
              </h3>

              {payments.length === 0 ? (
                <div className="text-center py-10 space-y-2">
                  <FileText className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ainda não existem registos de mensalidade no histórico.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400">
                        <th className="pb-3 font-bold">Período</th>
                        <th className="pb-3 font-bold">Valor</th>
                        <th className="pb-3 font-bold">Método</th>
                        <th className="pb-3 font-bold">Data Envio</th>
                        <th className="pb-3 font-bold">Estado</th>
                        <th className="pb-3 font-bold text-right">Comprovativo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {payments.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/30 transition-colors">
                          <td className="py-3.5 font-bold text-slate-800 dark:text-slate-200">
                            {p.periodo}
                          </td>
                          <td className="py-3.5 font-mono font-bold text-slate-900 dark:text-white">
                            {formatKz(p.valor)}
                          </td>
                          <td className="py-3.5 uppercase text-slate-500">
                            {p.method}
                          </td>
                          <td className="py-3.5 text-slate-500">
                            {p.createdAt?.toDate ? p.createdAt.toDate().toLocaleDateString("pt-PT") : "—"}
                          </td>
                          <td className="py-3.5">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                                p.status === "pago"
                                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                  : p.status === "pendente"
                                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                                  : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="py-3.5 text-right">
                            {p.proofUrl ? (
                              <a
                                href={p.proofUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-white text-slate-700 dark:text-slate-300 text-[11px] font-bold transition-all"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Ver Anexo</span>
                              </a>
                            ) : (
                              <span className="text-slate-400 text-[11px]">Sem anexo</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ABA 3: COMISSÕES & PAYOUTS */}
        {activeTab === "comissoes" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <span className="text-xs font-bold text-slate-500">Saldo Pendente / Aprovado</span>
                <div className="text-2xl font-black text-amber-500 mt-1">
                  {formatKz(pendingCommissions)}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">A aguardar próximo lote de payout</p>
              </div>

              <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <span className="text-xs font-bold text-slate-500">Total Já Transferido</span>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                  {formatKz(totalPayoutsPaid)}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Transferências concluídas</p>
              </div>

              <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <span className="text-xs font-bold text-slate-500">Taxa de Comissão</span>
                <div className="text-2xl font-black text-cyan-500 mt-1">
                  {partnerData.leadCommissionRate ?? partnerData.commissionRate ?? 10}%
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Acordo contratual de parceria</p>
              </div>
            </div>

            {/* Histórico de Payouts */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-emerald-500" />
                <span>Histórico de Payouts (Transferências da Ama Tec)</span>
              </h3>

              {payouts.length === 0 ? (
                <div className="text-center py-10 space-y-2">
                  <Award className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ainda não foram gerados lotes de payout para este parceiro.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400">
                        <th className="pb-3 font-bold">Nº Payout</th>
                        <th className="pb-3 font-bold">Período / Referência</th>
                        <th className="pb-3 font-bold">Valor Transferido</th>
                        <th className="pb-3 font-bold">Data</th>
                        <th className="pb-3 font-bold">Estado</th>
                        <th className="pb-3 font-bold text-right">Recibo / Comprovativo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {payouts.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/30 transition-colors">
                          <td className="py-3.5 font-mono font-bold text-slate-900 dark:text-white">
                            {(p as any).payoutNumber || p.id?.slice(0, 8)}
                          </td>
                          <td className="py-3.5 text-slate-600 dark:text-slate-400">
                            {(p as any).period || "Comissões"}
                          </td>
                          <td className="py-3.5 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {formatKz(p.amount)}
                          </td>
                          <td className="py-3.5 text-slate-500">
                            {p.createdAt?.toDate ? p.createdAt.toDate().toLocaleDateString("pt-PT") : "—"}
                          </td>
                          <td className="py-3.5">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              {p.status}
                            </span>
                          </td>
                          <td className="py-3.5 text-right">
                            {p.proofUrl ? (
                              <a
                                href={p.proofUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500 hover:text-white text-[11px] font-bold transition-all"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Ver Comprovativo</span>
                              </a>
                            ) : (
                              <span className="text-slate-400 text-[11px]">Processado</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Tabela de Comissões Detalhadas */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Comissões Geradas por Serviços / Leads
              </h3>

              {commissions.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  Nenhuma comissão individual registada até ao momento.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400">
                        <th className="pb-3 font-bold">Serviço / Lead</th>
                        <th className="pb-3 font-bold">Valor Negócio</th>
                        <th className="pb-3 font-bold">Comissão Parceiro</th>
                        <th className="pb-3 font-bold">Data</th>
                        <th className="pb-3 font-bold text-right">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {commissions.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/30 transition-colors">
                          <td className="py-3 font-bold text-slate-800 dark:text-slate-200">
                            {(c as any).leadTitle || (c as any).serviceName || `Comissão #${c.id?.slice(0, 6)}`}
                          </td>
                          <td className="py-3 font-mono text-slate-600 dark:text-slate-400">
                            {formatKz(c.dealValue || (c as any).baseAmount || 0)}
                          </td>
                          <td className="py-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {formatKz(c.amountDue || (c as any).commissionAmount || (c as any).amount || 0)}
                          </td>
                          <td className="py-3 text-slate-500">
                            {c.createdAt?.toDate ? c.createdAt.toDate().toLocaleDateString("pt-PT") : "—"}
                          </td>
                          <td className="py-3 text-right">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {c.status || "registado"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ABA 4: MEUS ARTIGOS NA PRACINHA */}
        {activeTab === "anuncios" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-cyan-500" />
                  <span>Meus Artigos & Anúncios na Pracinha</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Estes artigos são promovidos na Pracinha Pública da Ama Tec 365.
                </p>
              </div>
            </div>

            {listings.length === 0 ? (
              <div className="p-12 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
                <ShoppingBag className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Ainda não tem artigos publicados
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  A equipa de suporte Ama Tec pode ajudá-lo a sincronizar o seu catálogo de produtos e serviços para a Pracinha.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {listings.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {item.category || "Geral"}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            item.status === "ativo"
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "bg-slate-200 dark:bg-slate-800 text-slate-500"
                          }`}
                        >
                          {item.status || "ativo"}
                        </span>
                      </div>

                      <h4 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1">
                        {item.title}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {item.description || "Sem descrição informada."}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-sm font-black font-mono text-cyan-600 dark:text-cyan-400">
                        {formatKz(item.price)}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {(item as any).viewsCount ?? 0} visualizações
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ABA 5: PERFIL & AJUDA */}
        {activeTab === "perfil" && (
          <div className="space-y-6">
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <User className="w-5 h-5 text-cyan-500" />
                <span>Dados de Cadastro do Parceiro</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1">
                  <span className="text-slate-400">Nome da Empresa:</span>
                  <p className="font-bold text-slate-900 dark:text-white">{partnerData.companyName}</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1">
                  <span className="text-slate-400">Pessoa de Contacto:</span>
                  <p className="font-bold text-slate-900 dark:text-white">{partnerData.name}</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1">
                  <span className="text-slate-400">NIF Fiscal:</span>
                  <p className="font-mono font-bold text-slate-900 dark:text-white">{partnerData.nif}</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1">
                  <span className="text-slate-400">Email de Acesso:</span>
                  <p className="font-bold text-slate-900 dark:text-white">{partnerData.email}</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1">
                  <span className="text-slate-400">Telefone / WhatsApp:</span>
                  <p className="font-bold text-slate-900 dark:text-white">{partnerData.phone || "—"}</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1">
                  <span className="text-slate-400">Localização / Província:</span>
                  <p className="font-bold text-slate-900 dark:text-white">{partnerData.location || "Angola"}</p>
                </div>
              </div>
            </div>

            {/* Contacto com a Gestão de Parcerias */}
            <div className="p-6 rounded-3xl bg-cyan-500/10 border border-cyan-500/20 space-y-3">
              <h3 className="text-sm font-black text-cyan-900 dark:text-cyan-200 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span>Gestão de Parcerias Ama Tec 365</span>
              </h3>
              <p className="text-xs text-cyan-800 dark:text-cyan-300 leading-relaxed">
                Precisa de atualizar dados cadastrais, alterar o seu plano ou tirar dúvidas sobre comissões?
                Contacte diretamente o suporte comercial dedicado aos parceiros credenciados.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="mailto:amatec.electronica@gmail.com"
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-colors flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Enviar Email de Suporte</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* MODAL: Envio de Comprovativo de Mensalidade */}
      <AnimatePresence>
        {isPaymentModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPaymentModalOpen(false)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden z-10 max-h-[90vh] flex flex-col"
            >
              <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Enviar Comprovativo de Mensalidade
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {partnerData.companyName}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSendProof} className="p-6 space-y-4 overflow-y-auto flex-1">
                {proofError && (
                  <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{proofError}</span>
                  </div>
                )}

                {proofSuccess && (
                  <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{proofSuccess}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Período (AAAA-MM)
                    </label>
                    <input
                      type="text"
                      required
                      value={paymentPeriodo}
                      onChange={(e) => setPaymentPeriodo(e.target.value)}
                      placeholder="2026-08"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Valor (KZ)
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={paymentValor}
                      onChange={(e) => setPaymentValor(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Método de Pagamento
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as ConnectPartnerPaymentMethod)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                  >
                    <option value="transferencia">Transferência Bancária (IBAN)</option>
                    <option value="multicaixa">Multicaixa Express</option>
                    <option value="dinheiro">Depósito / Dinheiro</option>
                    <option value="outro">Outro</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Anexar Comprovativo (Imagem ou PDF) *
                  </label>
                  <div className="p-4 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl text-center space-y-2 hover:border-cyan-500 transition-colors">
                    {paymentFilePreview ? (
                      <div className="space-y-2">
                        <img
                          src={paymentFilePreview}
                          alt="Pré-visualização"
                          className="max-h-32 mx-auto rounded-lg object-contain shadow-sm"
                        />
                        <p className="text-[11px] font-bold text-emerald-500">
                          {paymentFile?.name}
                        </p>
                      </div>
                    ) : paymentFile ? (
                      <div className="flex items-center justify-center gap-2 text-xs text-emerald-500 font-bold">
                        <FileCheck className="w-5 h-5" />
                        <span>{paymentFile.name}</span>
                      </div>
                    ) : (
                      <>
                        <Upload className="w-6 h-6 text-slate-400 mx-auto" />
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Clique para selecionar ou arraste o comprovativo
                        </p>
                        <p className="text-[10px] text-slate-400">JPG, PNG ou PDF até 10 MB</p>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={handleFileChange}
                      className="hidden"
                      id="proof-upload-input"
                    />
                    <label
                      htmlFor="proof-upload-input"
                      className="inline-block px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-white text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer transition-colors"
                    >
                      {paymentFile ? "Trocar Ficheiro" : "Escolher Ficheiro"}
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Observações / Nº de Transação
                  </label>
                  <textarea
                    rows={2}
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                    placeholder="Ex: Ref. Transferência 987654321..."
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPaymentModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submittingProof}
                    className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-bold text-xs transition-all shadow-md flex items-center gap-1.5"
                  >
                    {submittingProof ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        <span>Submeter Comprovativo</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bottom Padding Spacer + Animated Footer Dock */}
      <div className={systemTheme.showDesktopFooterDock !== false ? "h-24" : "h-24 lg:h-6"} />
      <nav
        aria-label="Navegação rápida do parceiro"
        className={`${
          systemTheme.showDesktopFooterDock !== false ? "fixed" : "lg:hidden fixed"
        } bottom-0 left-0 right-0 z-40 pointer-events-none pb-[calc(0.5rem+env(safe-area-inset-bottom,8px))]`}
      >
        <div className="pointer-events-auto">
          <AnimatedFooterDock
            layoutScope="partner-portal-dock"
            effect={systemTheme.portalFooterEffect || systemTheme.footerEffect || "liquid-glass"}
            accentColor={systemTheme.accentColor}
            darkMode={darkMode}
            activeId={activeTab}
            items={[
              {
                id: "dashboard",
                label: "Painel",
                icon: <TrendingUp size={20} />,
                onClick: () => setActiveTab("dashboard"),
              },
              {
                id: "mensalidade",
                label: "Plano",
                icon: <CreditCard size={20} />,
                onClick: () => setActiveTab("mensalidade"),
              },
              {
                id: "comissoes",
                label: "Comissões",
                icon: <DollarSign size={20} />,
                onClick: () => setActiveTab("comissoes"),
              },
              {
                id: "anuncios",
                label: "Artigos",
                icon: <ShoppingBag size={20} />,
                onClick: () => setActiveTab("anuncios"),
              },
              {
                id: "perfil",
                label: "Perfil",
                icon: <User size={20} />,
                onClick: () => setActiveTab("perfil"),
              },
            ]}
          />
        </div>
      </nav>
    </div>
  );
}
