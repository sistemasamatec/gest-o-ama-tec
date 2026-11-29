import React, { useEffect, useState } from "react";
import { Search, RefreshCw, Loader2, Eye, EyeOff, ShieldAlert, Ban, RotateCcw, MessageSquareReply, ClipboardList, Flag, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db, auth } from "../../firebase";
import { StarDisplay } from "./StarRating";
import { CATEGORY_LABELS, formatPtDate, reviewsApi, type AdminReview, type CategoryKey } from "./reviewsApi";
import type { Employee } from "../../types";

const PUB_LABEL: Record<AdminReview["publicationStatus"], { label: string; cls: string }> = {
  pending: { label: "Pendente de moderação", cls: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" },
  published: { label: "Publicado", cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
  hidden: { label: "Oculto (justificado)", cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  under_review: { label: "Em análise após denúncia", cls: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" },
};

const INTERNAL_LABEL: Record<AdminReview["internalStatus"], string> = {
  recebida: "Recebida",
  em_analise: "Em análise",
  reclamacao_associada: "Reclamação associada",
  tratada: "Tratada",
};

interface Props {
  employees?: Employee[];
}

/** Área administrativa: consultar, moderar, responder e acompanhar avaliações (admin/gerente). */
export function TechnicianReviewsAdmin({ employees = [] }: Props) {
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [loading, setLoading] = useState(false);
  const [technicianId, setTechnicianId] = useState("");
  const [osNumber, setOsNumber] = useState("");
  const [status, setStatus] = useState("");
  const [preModeration, setPreModeration] = useState<boolean | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await reviewsApi.adminList({ technicianId, osNumber: osNumber.trim(), status });
      setReviews(res.reviews);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    getDoc(doc(db, "settings", "technicianReviews"))
      .then((s) => setPreModeration(s.exists() ? s.data()?.preModeration === true : false))
      .catch(() => setPreModeration(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const togglePreModeration = async () => {
    const next = !preModeration;
    try {
      await setDoc(doc(db, "settings", "technicianReviews"), {
        preModeration: next,
        updatedAt: new Date().toISOString(),
        updatedBy: auth.currentUser?.uid || "",
      });
      setPreModeration(next);
      toast.success(next ? "Moderação prévia ativada: novas avaliações ficam pendentes." : "Moderação prévia desativada: novas avaliações são publicadas de imediato.");
    } catch (e: any) {
      toast.error("Sem permissão para alterar esta definição.");
    }
  };

  const technicians = employees.filter((e) => e.status !== "inactive");

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
        <select
          value={technicianId}
          onChange={(e) => setTechnicianId(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs dark:text-white"
          aria-label="Filtrar por técnico"
        >
          <option value="">Todos os técnicos</option>
          {technicians.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={osNumber}
            onChange={(e) => setOsNumber(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Pesquisar por nº da OS (ex.: OS-12345)"
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs dark:text-white"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs dark:text-white"
          aria-label="Filtrar por estado"
        >
          <option value="">Todos os estados</option>
          <option value="pending">Pendentes</option>
          <option value="published">Publicados</option>
          <option value="under_review">Denunciados / em análise</option>
          <option value="hidden">Ocultos</option>
        </select>
        <button onClick={load} className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Aplicar
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
        <p className="text-slate-600 dark:text-slate-300">
          As estrelas atribuídas pelo cliente nunca são alteradas. Ocultar um comentário não retira a classificação da média; só a
          invalidação por fraude comprovada o faz. Todas as ações ficam registadas.
        </p>
        {preModeration !== null && (
          <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
            <input type="checkbox" checked={preModeration} onChange={togglePreModeration} className="accent-cyan-600" />
            Moderação prévia
          </label>
        )}
      </div>

      {loading && reviews.length === 0 ? (
        <div className="py-10 flex justify-center text-slate-500 text-sm gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> A carregar avaliações…
        </div>
      ) : reviews.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          Nenhuma avaliação encontrada com estes filtros.
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <ReviewAdminCard key={r.id} review={r} onChanged={load} />
          ))}
        </div>
      )}
    </div>
  );
}

function ReviewAdminCard({ review: r, onChanged }: { review: AdminReview; onChanged: () => void }) {
  const [mode, setMode] = useState<null | { kind: "moderate"; action: string; label: string } | { kind: "respond" } | { kind: "internal" }>(null);
  const [text, setText] = useState("");
  const [internal, setInternal] = useState<AdminReview["internalStatus"]>(r.internalStatus);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      setMode(null);
      setText("");
      onChanged();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const pub = PUB_LABEL[r.publicationStatus];
  const lowRating = r.rating <= 2;

  return (
    <div className={`bg-white dark:bg-slate-900 rounded-2xl border p-4 ${lowRating ? "border-rose-200 dark:border-rose-900/50" : "border-slate-200 dark:border-slate-800"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-black text-slate-900 dark:text-white">
            {r.technicianName} <span className="text-[11px] font-bold text-slate-400 uppercase">· {r.participationRole}</span>
          </p>
          <p className="text-[11px] text-slate-500">
            OS {r.osNumber} · {formatPtDate(r.createdAt)} · {r.authorDisplayName}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
          <span className={`px-2 py-1 rounded-lg ${pub.cls}`}>{pub.label}</span>
          {r.validity === "invalid" && <span className="px-2 py-1 rounded-lg bg-red-600 text-white">Inválida (fora da média)</span>}
          <span className="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">Interno: {INTERNAL_LABEL[r.internalStatus]}</span>
          {r.reportCount > 0 && (
            <span className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 inline-flex items-center gap-1">
              <Flag size={10} /> {r.reportCount}
            </span>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <StarDisplay value={r.rating} size={15} />
        <span className="text-sm font-black dark:text-white">{r.rating}/5</span>
      </div>
      {Object.keys(r.categories || {}).length > 0 && (
        <p className="text-[11px] text-slate-500 mt-1">
          {(Object.keys(r.categories) as CategoryKey[]).map((k) => `${CATEGORY_LABELS[k]}: ${r.categories[k]}`).join(" · ")}
        </p>
      )}
      {r.comment && <p className="text-sm text-slate-700 dark:text-slate-300 mt-2 break-words">“{r.comment}”</p>}
      {r.moderationReason && <p className="text-[11px] text-slate-500 mt-2">Último motivo de moderação: {r.moderationReason}</p>}
      {r.officialResponse && (
        <div className="mt-2 ml-3 pl-3 border-l-2 border-cyan-500 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-black text-cyan-700 dark:text-cyan-300">{r.officialResponse.authorLabel}: </span>
          {r.officialResponse.text}
        </div>
      )}
      {r.internalNotes.length > 0 && (
        <details className="mt-2 text-[11px] text-slate-500">
          <summary className="cursor-pointer font-bold">Histórico interno ({r.internalNotes.length})</summary>
          <ul className="mt-1 space-y-1">
            {r.internalNotes.map((n, i) => (
              <li key={i}>
                {formatPtDate(n.at)} — {INTERNAL_LABEL[n.status as AdminReview["internalStatus"]] || n.status}
                {n.byName ? ` (${n.byName})` : ""}: {n.note}
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {r.publicationStatus !== "published" && (
          <ActionBtn icon={<Eye size={13} />} onClick={() => run(() => reviewsApi.adminModerate(r.id, "publish", ""), "Comentário publicado.")} disabled={busy}>
            Publicar
          </ActionBtn>
        )}
        {r.publicationStatus !== "hidden" && (
          <ActionBtn icon={<EyeOff size={13} />} onClick={() => setMode({ kind: "moderate", action: "hide", label: "Ocultar comentário" })}>
            Ocultar
          </ActionBtn>
        )}
        {r.publicationStatus !== "under_review" && (
          <ActionBtn icon={<ShieldAlert size={13} />} onClick={() => setMode({ kind: "moderate", action: "under_review", label: "Colocar em análise" })}>
            Em análise
          </ActionBtn>
        )}
        {r.validity === "valid" ? (
          <ActionBtn danger icon={<Ban size={13} />} onClick={() => setMode({ kind: "moderate", action: "invalidate", label: "Invalidar por fraude comprovada" })}>
            Invalidar
          </ActionBtn>
        ) : (
          <ActionBtn icon={<RotateCcw size={13} />} onClick={() => setMode({ kind: "moderate", action: "revalidate", label: "Revalidar avaliação" })}>
            Revalidar
          </ActionBtn>
        )}
        <ActionBtn icon={<MessageSquareReply size={13} />} onClick={() => { setText(r.officialResponse?.text || ""); setMode({ kind: "respond" }); }}>
          {r.officialResponse ? "Editar resposta" : "Resposta oficial"}
        </ActionBtn>
        <ActionBtn icon={<ClipboardList size={13} />} onClick={() => setMode({ kind: "internal" })}>
          Acompanhamento
        </ActionBtn>
      </div>

      {mode && (
        <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-2">
          <p className="text-xs font-black text-slate-700 dark:text-slate-200">
            {mode.kind === "moderate" ? mode.label : mode.kind === "respond" ? "Resposta oficial (visível publicamente, separada do comentário)" : "Estado interno (não altera a classificação)"}
          </p>
          {mode.kind === "internal" && (
            <select
              value={internal}
              onChange={(e) => setInternal(e.target.value as AdminReview["internalStatus"])}
              className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white"
            >
              {Object.entries(INTERNAL_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            maxLength={mode.kind === "respond" ? 1000 : 500}
            placeholder={mode.kind === "moderate" ? "Motivo obrigatório (ex.: contém número de telefone do técnico)" : mode.kind === "respond" ? "Escreva uma resposta profissional…" : "Nota interna (opcional)"}
            className="w-full p-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white"
          />
          <div className="flex justify-end gap-2">
            <button onClick={() => setMode(null)} className="text-xs font-bold px-3 py-1.5 text-slate-500">
              Cancelar
            </button>
            <button
              disabled={busy || (mode.kind === "moderate" && text.trim().length < 5) || (mode.kind === "respond" && text.trim().length < 2)}
              onClick={() =>
                mode.kind === "moderate"
                  ? run(() => reviewsApi.adminModerate(r.id, mode.action, text), "Decisão registada.")
                  : mode.kind === "respond"
                    ? run(() => reviewsApi.adminRespond(r.id, text), "Resposta oficial guardada.")
                    : run(() => reviewsApi.adminInternalStatus(r.id, internal, text), "Estado interno atualizado.")
              }
              className="text-xs font-bold px-3 py-1.5 rounded-lg bg-cyan-600 text-white disabled:opacity-50 inline-flex items-center gap-1"
            >
              {busy ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />} Confirmar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ActionBtn({ children, icon, onClick, disabled, danger }: { children: React.ReactNode; icon: React.ReactNode; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors disabled:opacity-50 ${
        danger
          ? "border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-300 dark:hover:bg-red-950/30"
          : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}
