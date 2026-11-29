import React from "react";
import { User, MessageSquareQuote, ChevronRight, Sparkles } from "lucide-react";
import { StarDisplay } from "./StarRating";
import { formatAverage, formatPtDate, type PublicTechnicianProfile } from "./reviewsApi";

interface Props {
  profile: PublicTechnicianProfile;
  onViewReviews?: (profile: PublicTechnicianProfile) => void;
  compact?: boolean;
}

/** Cartão discreto com a reputação real do técnico atribuído. */
export function TechnicianReputationCard({ profile, onViewReviews, compact }: Props) {
  const roleLabel =
    profile.participationRole === "principal" ? "Técnico principal" : profile.participationRole === "auxiliar" ? "Técnico auxiliar" : null;

  return (
    <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-4">
      <div className="flex items-start gap-3">
        <div className="w-14 h-14 rounded-2xl overflow-hidden shrink-0 bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-100 dark:border-indigo-800/50 flex items-center justify-center">
          {profile.photoUrl ? (
            <img src={profile.photoUrl} alt={`Fotografia de ${profile.name}`} className="w-full h-full object-cover" loading="lazy" />
          ) : (
            <User size={22} className="text-indigo-400" aria-hidden />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black text-slate-900 dark:text-white leading-tight truncate">{profile.name}</p>
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
            {profile.specialty}
            {roleLabel ? ` • ${roleLabel}` : ""}
          </p>
          {profile.isNew ? (
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/50 px-2.5 py-1 rounded-lg">
              <Sparkles size={12} aria-hidden /> Novo técnico — ainda sem avaliações.
            </p>
          ) : (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <StarDisplay value={profile.average} />
              <span className="text-sm font-black text-slate-900 dark:text-white">{formatAverage(profile.average)}/5</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {profile.count} {profile.count === 1 ? "avaliação" : "avaliações"} de clientes
              </span>
            </div>
          )}
        </div>
      </div>

      {!compact && profile.featuredComment && (
        <blockquote className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl p-3 flex gap-2">
          <MessageSquareQuote size={14} className="text-slate-300 shrink-0 mt-0.5" aria-hidden />
          <span>
            “{profile.featuredComment.text}”
            <span className="block mt-1 text-[10px] font-bold text-slate-400">
              {profile.featuredComment.authorDisplayName} · {formatPtDate(profile.featuredComment.createdAt)}
            </span>
          </span>
        </blockquote>
      )}

      {!profile.isNew && onViewReviews && (
        <button
          type="button"
          onClick={() => onViewReviews(profile)}
          className="mt-3 w-full inline-flex items-center justify-center gap-1 text-xs font-bold text-cyan-700 dark:text-cyan-300 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 py-2 rounded-xl transition-colors"
        >
          Ver avaliações <ChevronRight size={14} aria-hidden />
        </button>
      )}
    </div>
  );
}

export function TechnicianReputationSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-100 dark:border-slate-800 p-4 animate-pulse" aria-busy="true" aria-label="A carregar reputação">
      <div className="flex gap-3">
        <div className="w-14 h-14 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="flex-1 space-y-2 py-1">
          <div className="h-3 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-2.5 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    </div>
  );
}
