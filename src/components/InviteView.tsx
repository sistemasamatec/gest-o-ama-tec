import React, { useState, useEffect } from "react";
import { User, AlertTriangle, ShieldCheck } from "lucide-react";
import { db, auth } from "../firebase";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  setDoc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import {
  signInWithPopup,
  GoogleAuthProvider,
} from "firebase/auth";
import { Invite } from "../types";
import { motion } from "framer-motion";
import { useSystemTheme } from "../lib/systemTheme";
import { SystemThemeBackdrop } from "./SystemThemeBackdrop";

export function InviteView() {
  const systemTheme = useSystemTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);

  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const parts = window.location.pathname.split("/invite/");
    const rawToken = parts.length > 1 ? parts[1] : "";
    const cleanToken = rawToken.split("/")[0]?.split("?")[0]?.trim();

    if (!cleanToken) {
      setError("Token de convite não encontrado.");
      setLoading(false);
      return;
    }

    const checkInvite = async () => {
      try {
        const q = query(collection(db, "invites"), where("token", "==", cleanToken));
        const snapshot = await getDocs(q);

        if (snapshot.empty) {
          setError(`Convite não encontrado ou inválido. (Código: ${cleanToken})`);
          setLoading(false);
          return;
        }

        const inviteData = snapshot.docs[0].data() as Invite;
        if (inviteData.status !== "pending") {
          setError("Este convite já foi utilizado ou expirou.");
          setLoading(false);
          return;
        }

        if (new Date(inviteData.expiresAt) < new Date()) {
          setError("Este convite já expirou.");
          setLoading(false);
          return;
        }

        setInvite(snapshot.docs[0].data() as Invite);
      } catch (err: any) {
        console.error("Error fetching invite:", err);
        const errMsg = err?.message || String(err || "");
        if (
          errMsg.includes("Quota limit exceeded") ||
          errMsg.includes("Quota exceeded") ||
          errMsg.includes("quota-exceeded") ||
          errMsg.includes("RESOURCE_EXHAUSTED") ||
          err?.code === "resource-exhausted"
        ) {
          setError(
            "O limite diário de acessos gratuitos ao servidor foi atingido (Quota Exceeded). " +
            "A plataforma está temporariamente em modo de segurança offline. Por favor, tente novamente " +
            "daqui a algumas horas ou contacte o administrador."
          );
        } else {
          setError(`Ocorreu um erro ao validar o convite. ${err.message || ""}`);
        }
      } finally {
        setLoading(false);
      }
    };

    checkInvite();
  }, []);

  const handleGoogleAccept = async () => {
    if (!invite) return;

    if (!name.trim()) {
      setError("Por favor, informe como quer ser chamado.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      const uid = user.uid;

      // 2. Criar ou Atualizar Perfil do Utilizador
      await setDoc(
        doc(db, "users", uid),
        {
          uid: uid,
          name: name || user.displayName || (invite.email ? invite.email.split("@")[0] : user.email?.split("@")[0]),
          email: user.email,
          phone: invite.phone || "",
          role: invite.role,
          companyId: (invite as any).companyId || "amatec",
          status: "active",
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      // 3. Atualizar o convite
      await updateDoc(doc(db, "invites", invite.id), {
        status: "accepted",
        acceptedBy: uid,
        acceptedAt: serverTimestamp(),
      });

      setSuccess(true);

      // Mostrar feedback e redirecionar
      setTimeout(() => {
        window.location.href = "/";
      }, 3000);
    } catch (err: any) {
      const code = err?.code || "";
      const msg = err?.message || "";
      if (
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request" ||
        msg.includes("Pending promise was never set") ||
        msg.includes("INTERNAL ASSERTION FAILED") ||
        msg.includes("cancelado") ||
        msg.includes("fechada")
      ) {
        console.info("Google sign-in popup closed by user.");
        setError("O login Google foi cancelado.");
      } else {
        console.error("Invite Google login error:", err);
        if (code === "auth/network-request-failed") {
          setError("Erro de rede ao ligar ao Google. Se estiver no iFrame do pré-visualizador, abra a página num novo separador.");
        } else if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Erro ao criar a sua conta com o Google. Tente novamente mais tarde.");
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden">
        <SystemThemeBackdrop theme={systemTheme} darkMode={false} variant="login" />
        <div className="relative z-10 w-8 h-8 border-4 border-brand-accent border-t-transparent rounded-full animate-spin mx-auto" />
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden">
        <SystemThemeBackdrop theme={systemTheme} darkMode={false} variant="login" />
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 bg-white/92 backdrop-blur-xl p-8 rounded-3xl shadow-2xl max-w-sm w-full text-center border border-white/75"
        >
          <div className="w-16 h-16 bg-emerald-100 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShieldCheck size={32} />
          </div>
          <h2 className="text-2xl font-black text-slate-900 mb-2">
            Conta Acedida!
          </h2>
          <p className="text-slate-500 text-sm">
            Bem-vindo à equipa. A redirecionar para o painel principal...
          </p>
        </motion.div>
      </div>
    );
  }

  const isFatalError =
    error &&
    (error.includes("inválido") ||
      error.includes("expirou") ||
      error.includes("não encontrado"));

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden">
      <SystemThemeBackdrop theme={systemTheme} darkMode={false} variant="login" />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-md bg-white/92 backdrop-blur-xl rounded-3xl shadow-2xl overflow-hidden border border-white/75"
      >
        <div className="bg-brand-accent p-8 text-center text-white">
          <ShieldCheck size={48} className="mx-auto mb-4 opacity-90" />
          <h1 className="text-2xl font-black mb-2">Junte-se à Equipa</h1>
          <p className="text-white/80 text-sm">
            Conclua a configuração com a sua Conta Google
          </p>
        </div>

        <div className="p-8">
          {error && !isFatalError ? (
            <div className="bg-amber-50 text-amber-700 p-4 rounded-xl flex items-start gap-3 border border-amber-100 mb-6">
              <AlertTriangle className="shrink-0 mt-0.5" size={18} />
              <div className="text-sm font-medium">{error}</div>
            </div>
          ) : error && isFatalError ? (
            <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-start gap-3 border border-red-100 mb-6">
              <AlertTriangle className="shrink-0 mt-0.5" size={18} />
              <div className="text-sm font-medium">{error}</div>
            </div>
          ) : null}

          {invite && !isFatalError ? (
            <div className="space-y-6">
              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-xl border border-slate-100 dark:border-slate-700 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase mb-1">Convite para</p>
                <p className="font-medium text-slate-800 dark:text-slate-200">{invite.email || invite.phone}</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">
                  Como quer ser chamado?
                </label>
                <div className="relative">
                  <User
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                  />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="O seu nome"
                    className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:border-brand-accent outline-none transition-colors"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleAccept}
                disabled={submitting}
                className="w-full py-4 rounded-xl font-bold text-sm bg-white dark:bg-slate-700 text-slate-700 dark:text-white border border-slate-200 dark:border-slate-600 shadow-sm active:scale-95 transition-all flex items-center justify-center gap-2 mt-4 hover:bg-slate-50 disabled:opacity-50"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  xmlns="http://www.w3.org/2000/svg"
                >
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
                {submitting ? "A autenticar..." : "Aceitar Convite com Google"}
              </button>

              <div className="text-center mt-6">
                <button
                  type="button"
                  onClick={() => (window.location.href = "/")}
                  className="text-brand-accent text-sm font-bold hover:underline"
                >
                  Voltar para o Login
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <p className="text-sm text-slate-500 text-center">
                Este convite é inválido, expirou ou já foi utilizado. Por favor, contacte o administrador para obter um novo convite.
              </p>
              <div className="text-center mt-6">
                <button
                  type="button"
                  onClick={() => (window.location.href = "/")}
                  className="text-brand-accent text-sm font-bold hover:underline"
                >
                  Voltar para o Login
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

