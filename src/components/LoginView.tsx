import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  Sun,
  Moon,
  AlertTriangle,
  Clock,
  Mail,
  Lock,
  User,
  ShieldCheck,
  Info,
  KeyRound,
  ArrowLeft,
} from "lucide-react";
import { Logo } from "./Logo";
import { useAuth, googleSignIn } from "../contexts/AuthContext";
import { auth, db } from "../firebase";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
} from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { useSystemTheme } from "../lib/systemTheme";
import { SystemThemeBackdrop } from "./SystemThemeBackdrop";

interface LoginViewProps {
  onBackToClientHub?: () => void;
}

export function LoginView({ onBackToClientHub }: LoginViewProps) {
  const { authError } = useAuth();
  const systemTheme = useSystemTheme();
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loginMethod, setLoginMethod] = useState<"google" | "email">("google");
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  // Email / Password Form
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [techName, setTechName] = useState("");

  const [darkMode, setDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem("darkMode");
      return saved ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    try {
      localStorage.setItem("darkMode", JSON.stringify(darkMode));
    } catch (e) {
      console.error(e);
    }
  }, [darkMode]);

  const isInIframe = typeof window !== "undefined" && window.self !== window.top;

  // Unified Google Login Handler (Popup by default; explicit redirect fallback outside iframes)
  const handleGoogleLogin = async (useRedirectFallback = false) => {
    if (loading) return;
    setError("");
    setInfoMessage("");
    setPopupBlocked(false);
    setLoading(true);

    try {
      await googleSignIn(useRedirectFallback);
    } catch (err: any) {
      const code = err?.code || "";
      const msg = err?.message || "";

      if (
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request" ||
        msg.includes("Pending promise was never set") ||
        msg.includes("INTERNAL ASSERTION FAILED") ||
        msg.includes("fechada")
      ) {
        console.info("Google sign-in popup closed or cancelled.");
        setInfoMessage("Janela de autenticação Google fechada.");
      } else if (code === "auth/popup-blocked") {
        setPopupBlocked(true);
        setError(
          isInIframe
            ? "A janela pop-up do Google foi bloqueada na pré-visualização. Abra a aplicação num novo separador ou entre por E-mail."
            : "O navegador bloqueou a janela pop-up de autenticação. Permita pop-ups para este site, tente por redirecionamento ou entre por E-mail."
        );
      } else if (
        code === "auth/missing-initial-state" ||
        msg.toLowerCase().includes("missing initial state") ||
        msg.toLowerCase().includes("storage-partitioned")
      ) {
        setError(
          "O seu navegador tem restrições de armazenamento particionado para autenticações externas. Por favor, utilize o 'Acesso Técnico / Email' abaixo para entrar diretamente."
        );
      } else if (code === "auth/unauthorized-domain") {
        setError(
          `O domínio (${window.location.hostname}) não está autorizado no Firebase. Utilize o login por E-mail abaixo.`,
        );
      } else if (code === "auth/network-request-failed") {
        setError(
          "Falha de rede no Google Auth. Se estiver em modo de pré-visualização, abra a aplicação num novo separador ou utilize o 'Acesso Técnico / Email'.",
        );
      } else {
        setError(
          `Erro ao autenticar com o Google (${code || "auth/error"}). Tente novamente ou utilize o login por E-mail.`,
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // Password Reset Handler
  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError("Por favor, insira o seu e-mail para recuperar a palavra-passe.");
      return;
    }

    setError("");
    setInfoMessage("");
    setLoading(true);

    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setResetSent(true);
      setInfoMessage(
        `E-mail de recuperação enviado para ${cleanEmail}. Verifique a sua caixa de entrada e spam.`,
      );
    } catch (err: any) {
      console.error("Password reset error:", err);
      const code = err?.code || "";
      if (code === "auth/user-not-found") {
        setError("Não foi encontrada nenhuma conta com este e-mail.");
      } else if (code === "auth/invalid-email") {
        setError("Formato de e-mail inválido.");
      } else {
        setError(`Erro ao enviar recuperação: ${err.message || code}`);
      }
    } finally {
      setLoading(false);
    }
  };

  // Email / Password Login or Account Creation
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();

    if (!cleanEmail || !cleanPass) {
      setError("Preencha o e-mail e a palavra-passe.");
      return;
    }

    if (isRegisterMode && !techName.trim()) {
      setError("Informe o seu nome completo para a conta técnica.");
      return;
    }

    setError("");
    setInfoMessage("");
    setLoading(true);

    try {
      if (isRegisterMode) {
        const cred = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          cleanPass,
        );
        const user = cred.user;

        await setDoc(doc(db, "users", user.uid), {
          uid: user.uid,
          name: techName.trim(),
          email: user.email,
          role: "pending",
          companyId: "amatec",
          status: "pending",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        setInfoMessage("Conta criada com sucesso! Aguarde a aprovação de um administrador.");
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, cleanPass);
      }
    } catch (err: any) {
      console.error("Email auth error:", err);
      const code = err?.code || "";

      if (
        code === "auth/user-not-found" ||
        code === "auth/wrong-password" ||
        code === "auth/invalid-credential"
      ) {
        setError(
          "E-mail ou palavra-passe incorretos. Verifique as credenciais ou contacte o administrador.",
        );
      } else if (code === "auth/email-already-in-use") {
        setError(
          "Este e-mail já está registado. Selecione 'Entrar' e digite a sua palavra-passe.",
        );
      } else if (code === "auth/weak-password") {
        setError("A palavra-passe deve ter pelo menos 6 caracteres.");
      } else if (code === "auth/invalid-email") {
        setError("E-mail inválido. Verifique o formato inserido.");
      } else {
        setError(`Erro ao autenticar: ${err.message || code}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (onBackToClientHub) {
      onBackToClientHub();
    } else {
      window.location.hash = "";
      window.location.pathname = "/";
    }
  };

  return (
    <div
      id="staff-login-view"
      className={`min-h-screen flex items-center justify-center p-4 sm:p-6 transition-colors duration-300 relative overflow-hidden bg-slate-950 ${
        darkMode ? "dark text-slate-100" : "text-slate-900"
      }`}
    >
      {/* Configurável: Fundo de Tema do Sistema (Padrão: Deserto do Namibe, Angola) */}
      <SystemThemeBackdrop theme={systemTheme} darkMode={darkMode} variant="login" />

      {/* Top Bar Actions */}
      <div className="absolute top-6 left-6 z-20">
        <button
          id="back-to-client-portal-btn"
          type="button"
          onClick={handleBack}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold backdrop-blur-xl transition-all ${
            darkMode
              ? "bg-slate-950/65 text-slate-100 hover:bg-slate-900/85 border border-white/15"
              : "bg-white/85 text-slate-800 hover:bg-white border border-white/90 shadow-md"
          }`}
        >
          <ArrowLeft size={14} />
          <span>Portal do Cliente</span>
        </button>
      </div>

      <div className="absolute top-6 right-6 z-20">
        <button
          id="staff-login-theme-toggle"
          type="button"
          onClick={() => setDarkMode(!darkMode)}
          aria-label="Alternar tema"
          className={`p-2.5 rounded-xl backdrop-blur-xl transition-colors ${
            darkMode
              ? "bg-slate-950/65 text-yellow-400 border border-white/15 hover:bg-slate-900/85"
              : "bg-white/85 text-slate-700 border border-white/90 shadow-md hover:bg-white"
          }`}
        >
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className={`w-full max-w-md p-6 sm:p-8 rounded-3xl relative z-10 shadow-2xl ${
          systemTheme.surfaceStyle === "solid"
            ? "bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800"
            : "glass-panel bg-white/88 dark:bg-[#0f172a]/84 border border-white/75 dark:border-white/15"
        }`}
      >
        <div className="flex flex-col items-center mb-6">
          <Logo size="large" className="shadow-xl shadow-cyan-500/20" />
          <h1 className="mt-3 text-2xl font-black uppercase tracking-tight text-center text-slate-900 dark:text-white">
            Ama Tec 365
          </h1>
          <div className="flex items-center gap-1.5 mt-1 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-bold">
            <Lock size={12} className="text-blue-600 dark:text-blue-400" />
            <span>Acesso Técnico & Gestão ERP</span>
          </div>
        </div>

        {/* Method Switcher Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-2xl mb-6 text-xs font-bold">
          <button
            id="tab-google-auth"
            type="button"
            onClick={() => {
              setLoginMethod("google");
              setError("");
              setInfoMessage("");
              setPopupBlocked(false);
            }}
            className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              loginMethod === "google"
                ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-xs"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
            }`}
          >
            <ShieldCheck size={15} />
            <span>Google Auth</span>
          </button>
          <button
            id="tab-email-auth"
            type="button"
            onClick={() => {
              setLoginMethod("email");
              setError("");
              setInfoMessage("");
              setPopupBlocked(false);
            }}
            className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              loginMethod === "email"
                ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-xs"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
            }`}
          >
            <User size={15} />
            <span>Email / Técnico</span>
          </button>
        </div>

        {/* Alerts & Notifications */}
        {(error || authError) && (
          <div className="mb-4 p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-2xl space-y-2.5 text-red-600 dark:text-red-300 text-xs font-medium">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="shrink-0 mt-0.5" size={16} />
              <p className="font-bold">{error || authError}</p>
            </div>
            {popupBlocked && (
              <div className="flex flex-wrap gap-2 pl-6">
                {isInIframe ? (
                  <a
                    href={typeof window !== "undefined" ? window.location.href : "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold hover:bg-red-700 transition-colors"
                  >
                    Abrir num novo separador
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleGoogleLogin(true)}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold hover:bg-red-700 transition-colors disabled:opacity-50"
                  >
                    Entrar por redirecionamento
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setLoginMethod("email");
                    setError("");
                    setPopupBlocked(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-red-200 dark:border-red-800 font-bold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                >
                  Usar E-mail
                </button>
              </div>
            )}
          </div>
        )}

        {infoMessage && (
          <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 rounded-2xl flex items-center gap-2 text-blue-700 dark:text-blue-300 text-xs font-semibold">
            <Info size={16} className="shrink-0" />
            <p>{infoMessage}</p>
          </div>
        )}

        {/* Tab 1: Single Smart Google Button */}
        {loginMethod === "google" && (
          <div className="space-y-4 py-2">
            <button
              id="google-signin-btn"
              type="button"
              onClick={() => handleGoogleLogin(false)}
              disabled={loading}
              className="w-full py-3.5 px-4 rounded-2xl font-bold text-sm bg-white dark:bg-slate-800 text-slate-700 dark:text-white border border-slate-200 dark:border-slate-700 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-750 active:scale-98 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
            >
              {loading ? (
                <Clock className="animate-spin" size={18} />
              ) : (
                <svg viewBox="0 0 24 24" width="20" height="20">
                  <g transform="matrix(1, 0, 0, 1, 27.009001, -39.238998)">
                    <path
                      fill="#4285F4"
                      d="M -3.264 51.509 C -3.264 50.719 -3.334 49.969 -3.454 49.239 L -14.754 49.239 L -14.754 53.749 L -8.284 53.749 C -8.574 55.229 -9.424 56.479 -10.684 57.329 L -10.684 60.329 L -6.824 60.329 C -4.564 58.239 -3.264 55.159 -3.264 51.509 Z"
                    />
                    <path
                      fill="#34A853"
                      d="M -14.754 63.239 C -11.514 63.239 -8.804 62.159 -6.824 60.329 L -10.684 57.329 C -11.764 58.049 -13.134 58.489 -14.754 58.489 C -17.884 58.489 -20.534 56.379 -21.484 53.529 L -25.464 53.529 L -25.464 56.619 C -23.494 60.539 -19.444 63.239 -14.754 63.239 Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M -21.484 53.529 C -21.734 52.809 -21.864 52.039 -21.864 51.239 C -21.864 50.439 -21.724 49.669 -21.484 48.949 L -21.484 45.859 L -25.464 45.859 C -26.284 47.479 -26.754 49.299 -26.754 51.239 C -26.754 53.179 -26.284 54.999 -25.464 56.619 L -21.484 53.529 Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M -14.754 43.989 C -12.984 43.989 -11.404 44.599 -10.154 45.789 L -6.734 41.939 C -8.804 40.009 -11.514 38.989 -14.754 38.989 C -19.444 38.989 -23.494 41.689 -25.464 45.859 L -21.484 48.949 C -20.534 46.099 -17.884 43.989 -14.754 43.989 Z"
                    />
                  </g>
                </svg>
              )}
              <span>Entrar com Google</span>
            </button>

            <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center leading-relaxed">
              Utilize a sua conta Google corporativa autorizada pela Ama Tec.
            </p>
          </div>
        )}

        {/* Tab 2: Email & Password */}
        {loginMethod === "email" && (
          <div>
            {isResetMode ? (
              <form onSubmit={handlePasswordReset} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    E-mail da sua Conta *
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="reset-email-input"
                      type="email"
                      required
                      placeholder="tecnico@amatec.co.ao"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-medium focus:border-blue-600 outline-none"
                    />
                  </div>
                </div>

                <button
                  id="reset-submit-btn"
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 active:scale-98 text-white rounded-2xl font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <Clock className="animate-spin" size={18} />
                  ) : (
                    <KeyRound size={18} />
                  )}
                  <span>Enviar Link de Recuperação</span>
                </button>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsResetMode(false);
                      setError("");
                      setInfoMessage("");
                    }}
                    className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Voltar ao login
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleEmailAuth} className="space-y-3.5">
                {isRegisterMode && (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Nome Completo *
                    </label>
                    <div className="relative">
                      <User
                        size={16}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        id="reg-name-input"
                        type="text"
                        required
                        placeholder="Ex: Manuel Silva"
                        value={techName}
                        onChange={(e) => setTechName(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-medium focus:border-blue-600 outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    E-mail do Técnico / Staff *
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="staff-email-input"
                      type="email"
                      required
                      placeholder="tecnico@amatec.co.ao"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-medium focus:border-blue-600 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                      Palavra-passe *
                    </label>
                    {!isRegisterMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsResetMode(true);
                          setError("");
                          setInfoMessage("");
                        }}
                        className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Esqueceu?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="staff-password-input"
                      type="password"
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-medium focus:border-blue-600 outline-none"
                    />
                  </div>
                </div>

                <button
                  id="staff-email-submit-btn"
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 active:scale-98 text-white rounded-2xl font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <Clock className="animate-spin" size={18} />
                  ) : (
                    <ShieldCheck size={18} />
                  )}
                  <span>
                    {isRegisterMode
                      ? "Criar Conta de Técnico"
                      : "Entrar com E-mail"}
                  </span>
                </button>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegisterMode(!isRegisterMode);
                      setError("");
                      setInfoMessage("");
                    }}
                    className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {isRegisterMode
                      ? "Já tem conta? Clique para Fazer Login"
                      : "Novo utilizador técnico? Criar Conta"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Footer info */}
        <div className="mt-8 text-center text-slate-400 dark:text-slate-500 space-y-1 border-t border-slate-100 dark:border-slate-800 pt-4">
          <p className="text-[10px] font-bold uppercase tracking-wider">
            AMA TEC PRESTAÇÃO DE SERVIÇOS & COMÉRCIO GERAL (SU)
          </p>
          <p className="text-[8px] uppercase tracking-widest text-slate-300 dark:text-slate-600">
            KILAMBA-KIAXI AV.PEDRO DE CASTRO VANDUN-LOY GOLF II, LUANDA-ANGOLA
          </p>
        </div>
      </motion.div>
    </div>
  );
}
