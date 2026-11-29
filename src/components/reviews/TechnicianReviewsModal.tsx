import React, { useEffect, useState } from "react";
import { X, User, Flag, BadgeCheck, Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { StarDisplay } from "./StarRating";
import {
  CATEGORY_LABELS,
  formatAverage,
  formatPtDate,
  reviewsApi,
  type CategoryKey,
  type PublicReview,
  type PublicTechnicianProfile,
} from "./reviewsApi";

interface Props {
  profile: PublicTechnicianProfile;
  onClose: () => void;
}

/** Página de reputação do técnico: média, distribuição e comentários publicados (mais recentes primeiro). */
export function TechnicianReviewsModal({ profile: initial, onClose }: Props) {
  const [profile, setProfile] = useState(initial);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");

  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const [p, page] = await Promise.all([reviewsApi.reputation(initial.employeeId), reviewsApi.reviews(initial.employeeId)]);
        if (cancel) return;
        setProfile({ ...p, participationRole: initial.participationRole });
        setReviews(page.reviews);
        setCursor(page.nextCursor);
      } catch (e: any) {
        if (!cancel) setError(e.message);
      } finally {
        if (!cancel) setLoading(false);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [initial.employeeId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const loadMore = async () => {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      const page = await reviewsApi.reviews(profile.employeeId, cursor);
      setReviews((r) => [...r, ...page.reviews]);
      setCursor(page.nextCursor);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoadingMore(false);
    }
  };

  const submitReport = async (id: string) => {
    try {
      await reviewsApi.report(id, reportReason);
      toast.success("Denúncia enviada. O comentário será analisado pela equipa.");
      setReviews((r) => r.map((x) => (x.id === id ? { ...x, comment: "", commentHidden: true, officialResponse: null } : x)));
      setReportingId(null);
      setReportReason("");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const total = profile.count || 0;

  return (
    <div className="fixed inset-0 z-[80] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Avaliações de ${profile.name}`}
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#161c28] w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] shadow-xl"
      >
        <div className="sticky top-0 bg-white dark:bg-[#161c28] border-b border-slate-100 dark:border-slate-800 px-5 py-4 flex items-center justify-between z-10">
          <h2 className="text-sm font-black uppercase tracking-widest text-slate-900 dark:text-white">Avaliações do técnico</h2>
          <button onClick={onClose} aria-label="Fechar" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center shrink-0">
              {profile.photoUrl ? (
                <img src={profile.photoUrl} alt={`Fotografia de ${profile.name}`} className="w-full h-full object-cover" />
              ) : (
                <User size={24} className="text-indigo-400" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-base font-black text-slate-900 dark:text-white">{profile.name}</p>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{profile.specialty}</p>
              {total > 0 ? (
                <div className="flex items-center gap-2 mt-1">
                  <StarDisplay value={profile.average} size={16} />
                  <span className="font-black text-slate-900 dark:text-white">{formatAverage(profile.average)}/5</span>
                </div>
              ) : (
                <p className="text-xs font-bold text-cyan-700 dark:text-cyan-300 mt-1">Novo técnico — ainda sem avaliações.</p>
              )}
            </div>
          </div>

          {total > 0 && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5" aria-label="Distribuição das classificações">
                {[5, 4, 3, 2, 1].map((n) => {
                  const c = profile.distribution[String(n) as "1"] || 0;
                  const pct = total ? Math.round((c / total) * 100) : 0;
                  return (
                    <div key={n} className="flex items-center gap-2 text-xs">
                      <span className="w-6 font-bold text-slate-500">{n}★</span>
                      <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-6 text-right tabular-nums text-slate-500">{c}</span>
                    </div>
                  );
                })}
                <p className="text-[11px] text-slate-400 pt-1">
                  {total} {total === 1 ? "avaliação válida" : "avaliações válidas"}
                  {profile.lastReviewAt ? ` · última em ${formatPtDate(profile.lastReviewAt)}` : ""}
                </p>
              </div>
              {Object.keys(profile.categoryAverages || {}).length > 0 && (
                <div className="space-y-1.5">
                  {(Object.keys(CATEGORY_LABELS) as CategoryKey[])
                    .filter((k) => profile.categoryAverages?.[k])
                    .map((k) => (
                      <div key={k} className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-600 dark:text-slate-300 truncate">{CATEGORY_LABELS[k]}</span>
                        <span className="font-black text-slate-900 dark:text-white tabular-nums">{formatAverage(profile.categoryAverages[k] || 0)}</span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          <div>
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 mb-3">Comentários mais recentes</h3>
            {loading ? (
              <div className="flex items-center gap-2 text-sm text-slate-500 py-6 justify-center">
                <Loader2 size={16} className="animate-spin" /> A carregar avaliações…
              </div>
            ) : error ? (
              <p className="text-sm text-red-600 flex items-center gap-2">
                <AlertTriangle size={16} /> {error}
              </p>
            ) : reviews.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">Ainda não existem comentários publicados.</p>
            ) : (
              <ul className="space-y-3">
                {reviews.map((r) => (
                  <li key={r.id} className="rounded-xl border border-slate-100 dark:border-slate-800 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <StarDisplay value={r.rating} size={13} />
                      <span className="text-[10px] font-bold text-slate-400">{formatPtDate(r.createdAt)}</span>
                    </div>
                    {r.comment ? (
                      <p className="text-sm text-slate-700 dark:text-slate-300 mt-2 leading-relaxed break-words">“{r.comment}”</p>
                    ) : r.commentHidden ? (
                      <p className="text-xs italic text-slate-400 mt-2">Comentário indisponível (em moderação).</p>
                    ) : null}
                    <p className="text-[11px] font-bold text-slate-400 mt-2 inline-flex items-center gap-1">
                      <BadgeCheck size={12} className="text-emerald-500" /> {r.authorDisplayName}
                    </p>
                    {r.officialResponse && (
                      <div className="mt-2 ml-3 pl-3 border-l-2 border-cyan-500">
                        <p className="text-[10px] font-black uppercase tracking-wider text-cyan-700 dark:text-cyan-300">{r.officialResponse.authorLabel}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 break-words">{r.officialResponse.text}</p>
                      </div>
                    )}
                    {r.comment &&
                      (reportingId === r.id ? (
                        <div className="mt-2 space-y-2">
                          <textarea
                            value={reportReason}
                            onChange={(e) => setReportReason(e.target.value)}
                            maxLength={500}
                            rows={2}
                            placeholder="Motivo (ex.: contém dados pessoais, insultos…)"
                            className="w-full text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 dark:text-white"
                          />
                          <div className="flex gap-2 justify-end">
                            <button onClick={() => setReportingId(null)} className="text-xs font-bold px-3 py-1.5 rounded-lg text-slate-500">
                              Cancelar
                            </button>
                            <button
                              onClick={() => submitReport(r.id)}
                              disabled={reportReason.trim().length < 5}
                              className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-600 text-white disabled:opacity-50"
                            >
                              Enviar denúncia
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => setReportingId(r.id)}
                          className="mt-2 text-[10px] font-bold text-slate-400 hover:text-rose-600 inline-flex items-center gap-1"
                        >
                          <Flag size={10} /> Denunciar comentário
                        </button>
                      ))}
                  </li>
                ))}
              </ul>
            )}
            {cursor && (
              <button
                onClick={loadMore}
                disabled={loadingMore}
                className="mt-4 w-full py-2.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {loadingMore ? "A carregar…" : "Ver mais comentários"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
