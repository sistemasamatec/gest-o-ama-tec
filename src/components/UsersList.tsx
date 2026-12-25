import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  User,
  Mail,
  Trash2,
  Send,
  Pencil,
  X,
} from "lucide-react";
import { AppUser, UserRole, Invite } from "../types";
import { db } from "../firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  deleteDoc,
} from "firebase/firestore";
import { useAuth } from "../contexts/AuthContext";
import { InviteModal } from "./InviteModal";
import { hasPermission } from "../utils/rbac";

interface UsersListProps {
  users: AppUser[];
  onEdit: (id: string) => void;
  onAdd: () => void;
  onDelete?: (id: string) => void;
  loading?: boolean;
}

export function UsersListSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-8 w-52 bg-slate-200 dark:bg-slate-700 rounded-xl" />
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="h-10 w-44 bg-slate-100 dark:bg-slate-800 rounded-xl" />
          <div className="h-10 w-44 bg-slate-200 dark:bg-slate-700 rounded-xl" />
        </div>
      </div>

      {/* Search Input Skeleton */}
      <div className="h-14 w-full bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-3xl" />

      {/* Team Members Section Skeleton */}
      <div className="space-y-4">
        <div className="h-6 w-48 bg-slate-200 dark:bg-slate-700 rounded-lg" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center justify-between min-h-[90px] h-full"
            >
              <div className="flex items-center gap-4 min-w-0 flex-1 mr-2">
                <div className="w-12 h-12 bg-slate-100 dark:bg-slate-700 rounded-xl shrink-0" />
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="h-4 w-28 bg-slate-200 dark:bg-slate-700 rounded" />
                  <div className="h-3 w-36 bg-slate-100 dark:bg-slate-700/60 rounded" />
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <div className="flex items-center gap-2">
                  <div className="h-5 w-16 bg-slate-100 dark:bg-slate-700/60 rounded-lg" />
                  <div className="h-5 w-14 bg-slate-100 dark:bg-slate-700/60 rounded-lg" />
                </div>
                <div className="flex items-center gap-1 mt-1">
                  <div className="w-6 h-6 bg-slate-100 dark:bg-slate-700/50 rounded-lg" />
                  <div className="w-6 h-6 bg-slate-100 dark:bg-slate-700/50 rounded-lg" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export const UsersSkeleton = UsersListSkeleton;
export const UtilizadoresSkeleton = UsersListSkeleton;

export function UsersList({
  users,
  onEdit,
  onAdd,
  onDelete,
  loading: externalLoading,
}: UsersListProps) {
  const { currentUserData } = useAuth();
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData = users && users.length > 0;

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fast fallback: dismiss skeleton after 250ms if Firestore collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [users]);
  const [search, setSearch] = useState("");
  const [invites, setInvites] = useState<Invite[]>([]);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const [confirmDeleteAllInvites, setConfirmDeleteAllInvites] = useState(false);
  const [confirmCancelInvite, setConfirmCancelInvite] = useState<string | null>(
    null,
  );
  const [resendInviteMenu, setResendInviteMenu] = useState<Invite | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, "invites"),
      where("status", "==", "pending"),
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const invitesData = snapshot.docs.map(
        (doc) => ({ id: doc.id, ...doc.data() }) as Invite,
      );
      setInvites(invitesData);
    });

    return () => unsubscribe();
  }, [currentUserData]);

  const filteredUsers = useMemo(() => {
    return users.filter(
      (u) =>
        (u.name?.toLowerCase() || "").includes(search.toLowerCase()) ||
        (u.email?.toLowerCase() || "").includes(search.toLowerCase()),
    );
  }, [users, search]);

  const filteredInvites = useMemo(() => {
    return invites.filter(
      (i) =>
        (i.email?.toLowerCase() || "").includes(search.toLowerCase()) ||
        (i.phone?.toLowerCase() || "").includes(search.toLowerCase()),
    );
  }, [invites, search]);

  const clearAllInvites = async () => {
    try {
      // Loop array and delete
      const batch = invites.map((invite) =>
        deleteDoc(doc(db, "invites", invite.id)),
      );
      await Promise.all(batch);
      showToast("Todos os convites pendentes foram removidos.", "success");
    } catch (error) {
      console.error(error);
      showToast("Erro ao remover convite.", "error");
    } finally {
      setConfirmDeleteAllInvites(false);
    }
  };

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case "admin":
        return "bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400";
      case "gerente":
        return "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400";
      case "caixa":
        return "bg-cyan-100 text-cyan-600 dark:bg-cyan-900/30 dark:text-cyan-400";
      case "tecnico":
        return "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400";
      case "vendedor":
        return "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400";
      case "pending":
        return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300";
      default:
        return "bg-slate-100 text-slate-600 dark:bg-slate-900/30 dark:text-slate-400";
    }
  };

  const cancelInvite = async (inviteId: string) => {
    try {
      await deleteDoc(doc(db, "invites", inviteId));
      showToast("Convite cancelado com sucesso.", "success");
    } catch (error) {
      console.error(error);
      showToast("Erro ao cancelar convite.", "error");
    } finally {
      setConfirmCancelInvite(null);
    }
  };

  const resendInvite = (invite: Invite) => {
    if (invite.phone) {
      setResendInviteMenu(invite);
    } else {
      const link = `${window.location.origin}/invite/${invite.token}`;
      if (invite.email) {
        const message = `Olá!\n\nRelembramos que foste convidado para entrar no sistema de gestão Ama Tec.\nClica no link abaixo para aceitar o convite e criar a tua conta:\n\n${link}`;
        const mailtoUrl = `mailto:${invite.email}?subject=${encodeURIComponent("Re-envio: Convite para Sistema ERP Ama Tec")}&body=${encodeURIComponent(message)}`;
        const a = document.createElement("a");
        a.href = mailtoUrl;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      navigator.clipboard.writeText(link);
      showToast("Link copiado para a área de transferência!", "success");
    }
  };

  const handleResendPhone = (
    invite: Invite,
    type: "whatsapp" | "sms" | "copy",
  ) => {
    const link = `${window.location.origin}/invite/${invite.token}`;
    const cleanPhone = (invite.phone || "").replace(/\D/g, "");
    const countryCode = cleanPhone.startsWith("244") ? "" : "244";
    const formattedPhone = `${countryCode}${cleanPhone}`;

    if (type === "whatsapp") {
      const message = `Olá! Relembramos que foste convidado para entrar no sistema de gestão Ama Tec. Clica no link para aceitar e criar a tua senha: ${link}`;
      const whatsappUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
      const a = document.createElement("a");
      a.href = whatsappUrl;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else if (type === "sms") {
      const a = document.createElement("a");
      a.href = `sms:${cleanPhone}?body=${encodeURIComponent(`Convite Ama Tec: ${link}`)}`;
      a.target = "_self";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else if (type === "copy") {
      navigator.clipboard.writeText(link);
      showToast(
        "Link do convite copiado para a área de transferência!",
        "success",
      );
    }
    setResendInviteMenu(null);
  };

  const showToast = (
    message: string,
    type: "success" | "error" = "success",
  ) => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 3000);
  };

  const isLoading = externalLoading !== undefined ? externalLoading : isInitialLoading;

  if (isLoading) {
    return <UsersListSkeleton />;
  }

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div
          className={`fixed top-4 right-4 z-[99999] px-6 py-3 rounded-xl font-bold shadow-lg text-white ${toastMessage.type === "success" ? "bg-emerald-500" : "bg-red-500"}`}
        >
          {toastMessage.message}
        </div>
      )}

      {showInviteModal && (
        <InviteModal
          onClose={() => setShowInviteModal(false)}
          showToast={showToast}
        />
      )}

      <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative">
        {confirmDeleteAllInvites && (
          <div className="absolute top-0 right-0 z-50 bg-white dark:bg-slate-800 p-4 rounded-xl shadow-xl border border-red-200 dark:border-red-900 absolute right-0 top-12 mt-2 max-w-sm">
            <h4 className="font-bold text-slate-800 dark:text-white mb-2">
              Remover TODOS os convites?
            </h4>
            <p className="text-xs text-slate-500 mb-4">
              Isto não afeta os utilizadores já registados.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDeleteAllInvites(false)}
                className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-xs font-bold transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={clearAllInvites}
                className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-colors"
              >
                Remover Todos
              </button>
            </div>
          </div>
        )}
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Gestão de Equipa
          </h2>
          {invites.length > 0 &&
            (hasPermission(currentUserData, "manage_team") ||
              currentUserData?.role === "admin") && (
              <button
                onClick={() => setConfirmDeleteAllInvites(true)}
                className="text-xs bg-red-100 text-red-600 hover:bg-red-200 px-3 py-1.5 rounded-lg font-bold transition-colors flex items-center gap-1"
              >
                <Trash2 size={14} />
                Limpar {invites.length} Convites Pendentes
              </button>
            )}
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          {hasPermission(currentUserData, "manage_team") ||
          currentUserData?.role === "admin" ? (
            <>
              <div className="flex flex-col items-end">
                <button
                  onClick={onAdd}
                  className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-xl font-bold text-sm hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shadow-sm"
                  title="Cria apenas o perfil para RH, não cria acesso ao sistema."
                >
                  Adicionar Manualmente
                </button>
                <span className="text-[9px] text-slate-400 mt-1 max-w-[150px] text-right leading-tight">
                  Não dá acesso ao login
                </span>
              </div>
              <div className="flex flex-col items-end">
                <button
                  onClick={() => setShowInviteModal(true)}
                  className="bg-brand-accent text-white px-4 py-2 rounded-xl font-bold text-sm hover:bg-brand-accent/90 transition-colors shadow-sm flex items-center gap-2"
                >
                  <Mail size={16} />+ Convidar Utilizador
                </button>
                <span className="text-[9px] text-brand-accent/70 mt-1 max-w-[150px] text-right font-bold leading-tight">
                  Para dar acesso ao sistema
                </span>
              </div>
            </>
          ) : null}
        </div>
      </header>

      <div className="relative">
        <Search
          className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
          size={18}
        />
        <input
          type="text"
          placeholder="Pesquisar utilizadores ou convites..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-12 pr-4 py-4 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-3xl text-sm shadow-sm outline-none focus:border-brand-accent/50 transition-all dark:text-white"
        />
      </div>

      {filteredInvites.length > 0 && (
        <div className="space-y-4 mb-8">
          <h3 className="text-lg font-bold text-slate-700 dark:text-slate-300">
            Convites Pendentes
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
            {filteredInvites.map((invite) => (
              <div
                key={invite.id}
                className="bg-amber-50 dark:bg-amber-900/10 p-4 rounded-2xl border border-amber-100 dark:border-amber-900/30 shadow-sm flex items-center justify-between group relative overflow-hidden h-full min-h-[90px]"
              >
                <div className="absolute top-0 right-0 w-16 h-16 bg-amber-500/10 rounded-bl-full -z-0" />
                <div className="flex items-center gap-4 relative z-10 w-full overflow-hidden">
                  <div className="w-12 h-12 bg-amber-100 dark:bg-amber-900/50 rounded-xl flex items-center justify-center text-amber-500 shrink-0">
                    <Mail size={20} />
                  </div>
                  <div className="min-w-0 pr-8">
                    <h3
                      className="font-bold text-slate-900 dark:text-white truncate"
                      title={invite.email || invite.phone}
                    >
                      {invite.email || invite.phone}
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span
                        className={`text-[9px] font-black uppercase px-2 py-1 rounded-lg ${getRoleBadge(invite.role)} shrink-0`}
                      >
                        {invite.role}
                      </span>
                      <span className="text-[10px] font-bold text-amber-600 uppercase bg-amber-100 dark:bg-amber-900/30 px-2 py-1 rounded-lg shrink-0">
                        Pendente
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0 relative z-10 relative">
                  <button
                    onClick={() => resendInvite(invite)}
                    title="Reenviar/Copiar Link"
                    className="p-1.5 text-slate-400 hover:text-brand-accent hover:bg-brand-accent/10 rounded-lg transition-colors"
                  >
                    <Send size={14} />
                  </button>
                  <button
                    onClick={() => setConfirmCancelInvite(invite.id)}
                    title="Cancelar convite"
                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>

                  {resendInviteMenu?.id === invite.id && (
                    <div className="absolute right-8 top-full mt-2 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden z-50">
                      <div className="p-2 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                          Reenviar via
                        </span>
                        <button
                          onClick={() => setResendInviteMenu(null)}
                          className="text-slate-400 hover:text-slate-600"
                        >
                          <X size={12} />
                        </button>
                      </div>
                      <div className="flex flex-col">
                        <button
                          onClick={() => handleResendPhone(invite, "whatsapp")}
                          className="text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50"
                        >
                          WhatsApp
                        </button>
                        <button
                          onClick={() => handleResendPhone(invite, "sms")}
                          className="text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50"
                        >
                          SMS
                        </button>
                        <button
                          onClick={() => handleResendPhone(invite, "copy")}
                          className="text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50"
                        >
                          Copiar Link
                        </button>
                      </div>
                    </div>
                  )}

                  {confirmCancelInvite === invite.id && (
                    <div className="absolute right-0 top-full mt-2 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-3 z-50">
                      <p className="text-xs font-bold text-slate-800 dark:text-white mb-2">
                        Cancelar convite?
                      </p>
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setConfirmCancelInvite(null)}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600 text-slate-600 rounded-lg text-xs font-bold transition-colors"
                        >
                          Não
                        </button>
                        <button
                          onClick={() => cancelInvite(invite.id)}
                          className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-colors"
                        >
                          Sim
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="text-lg font-bold text-slate-700 dark:text-slate-300 mb-4">
          Membros da Equipa
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
          {filteredUsers.map((user) => (
            <div
              key={user.id}
              className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center justify-between group hover:border-slate-300 dark:hover:border-slate-600 transition-colors h-full min-h-[90px]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 bg-slate-100 dark:bg-slate-700 rounded-xl flex items-center justify-center text-slate-400 dark:text-slate-500 group-hover:bg-brand-accent/10 group-hover:text-brand-accent transition-colors shrink-0">
                  <User size={24} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-slate-900 dark:text-white transition-colors group-hover:text-brand-accent truncate max-w-[140px] sm:max-w-[180px]" title={user.name || "Sem Nome"}>
                    {user.name || "Sem Nome"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[140px] sm:max-w-[180px]" title={user.email}>
                    {user.email}
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[9px] font-black uppercase px-2 py-1 rounded-lg ${getRoleBadge(user.role)}`}
                  >
                    {user.role}
                  </span>
                  <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900/50 px-2 py-1 rounded-lg">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        user.status === "active"
                          ? "bg-emerald-500"
                          : user.status === "pending"
                            ? "bg-amber-500"
                            : "bg-red-500"
                      }`}
                    />
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                      {user.status === "active"
                        ? "Ativo"
                        : user.status === "pending"
                          ? "Pendente"
                          : "Inativo"}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-1">
                  {onDelete &&
                  (hasPermission(currentUserData, "manage_team") ||
                    currentUserData?.role === "admin") &&
                  user.uid !== currentUserData?.uid ? (
                    <button
                      onClick={() => onDelete(user.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                      title="Remover Registo Manual"
                    >
                      <Trash2 size={16} />
                    </button>
                  ) : null}
                  {(hasPermission(currentUserData, "manage_team") ||
                    currentUserData?.role === "admin") && (
                    <button
                      onClick={() => onEdit(user.id)}
                      className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/30 rounded-lg transition-colors"
                      title="Editar Utilizador"
                    >
                      <Pencil size={16} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
