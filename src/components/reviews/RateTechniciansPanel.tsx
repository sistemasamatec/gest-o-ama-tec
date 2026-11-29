import React, { useEffect, useState } from "react";
import { Star, User, CheckCircle2, Loader2, ChevronDown, ChevronUp, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { StarInput } from "./StarRating";
import { CATEGORY_LABELS, formatPtDate, reviewsApi, type CategoryKey, type Eligibility, type EligibleTechnician } from "./reviewsApi";

interface Props {
  serviceOrderId: string;
  onSubmitted?: () => void;
}

/**
 * "Avaliar o técnico" — aparece no portal quando a OS está concluída.
 * Cada técnico da equipa é avaliado individualmente.
 */
export function RateTechniciansPanel({ serviceOrderId, onSubmitted }: Props) {
  const [data, setData] = useState<Eligibility | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const d = await reviewsApi.eligibility(serviceOrderId);
      setData(d);
      const firstPending = d.technicians.find((t) => !t.alreadyReviewed);
      setOpenId((cur) => cur ?? firstPending?.employeeId ?? null);
    } catch (e: any) {
      // OS ainda não concluída ou sem técnicos elegíveis: não mostrar nada de intrusivo.
      setError(e.status === 409 || e.status === 404 ? null : e.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceOrderId]);

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] border border-slate-100 dark:border-slate-800 flex items-center gap-2 text-sm text-slate-500">
        <Loader2 size={16} className="animate-spin" /> A verificar avaliações disponíveis…
      </div>
    );
  }
  if (error) {
    return (
      <div className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] border border-slate-100 dark:border-slate-800 text-sm text-red-600 flex items-center gap-2">
        <AlertTriangle size={16} /> {error}
      </div>
    );
  }
  if (!data || data.technicians.length === 0) return null;

  const allDone = data.technicians.every((t) => t.alreadyReviewed);

  return (
    <section className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800" aria-labelledby="rate-tech-title">
      <h3 id="rate-tech-title" className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest mb-1 flex items-center gap-2">
        <Star size={16} className="text-amber-400 fill-amber-400" /> Avaliar o técnico
      </h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
        OS {data.osNumber}
        {data.serviceDate ? ` · serviço de ${formatPtDate(data.serviceDate)}` : ""}. A sua opinião ajuda os próximos clientes.
      </p>

      {allDone && (
        <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-2 mb-3">
          <CheckCircle2 size={16} /> Obrigado! Já avaliou todos os técnicos deste serviço.
        </p>
      )}

      <div className="space-y-3">
        {data.technicians.map((t) => (
          <TechnicianRow
            key={t.employeeId}
            tech={t}
            open={openId === t.employeeId}
            onToggle={() => setOpenId(openId === t.employeeId ? null : t.employeeId)}
            serviceOrderId={data.serviceOrderId}
            onDone={() => {
              setData((d) =>
                d ? { ...d, technicians: d.technicians.map((x) => (x.employeeId === t.employeeId ? { ...x, alreadyReviewed: true } : x)) } : d
              );
              const next = data.technicians.find((x) => !x.alreadyReviewed && x.employeeId !== t.employeeId);
              setOpenId(next?.employeeId ?? null);
              onSubmitted?.();
            }}
          />
        ))}
      </div>
    </section>
  );
}

function TechnicianRow({
  tech,
  open,
  onToggle,
  serviceOrderId,
  onDone,
}: {
  tech: EligibleTechnician;
  open: boolean;
  onToggle: () => void;
  serviceOrderId: string;
  onDone: () => void;
}) {
  const [rating, setRating] = useState(0);
  const [cats, setCats] = useState<Partial<Record<CategoryKey, number>>>({});
  const [comment, setComment] = useState("");
  const [showCats, setShowCats] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentStatus, setSentStatus] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) {
      toast.error("Escolha uma classificação geral de 1 a 5 estrelas.");
      return;
    }
    setSending(true);
    try {
      const res = await reviewsApi.submit({
        serviceOrderId,
        technicianId: tech.employeeId,
        rating,
        categories: cats,
        comment: comment.trim() || undefined,
      });
      setSentStatus(res.publicationStatus);
      toast.success("Avaliação enviada. Obrigado!");
      onDone();
    } catch (err: any) {
      if (err.code === "duplicate") onDone();
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };

  const roleLabel = tech.participationRole === "principal" ? "Técnico principal" : "Técnico auxiliar";

  return (
    <div className="rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        disabled={tech.alreadyReviewed}
        aria-expanded={open}
        className="w-full flex items-center gap-3 p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-900/50 disabled:hover:bg-transparent"
      >
        <div className="w-12 h-12 rounded-2xl overflow-hidden bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center shrink-0">
          {tech.photoUrl ? <img src={tech.photoUrl} alt={`Fotografia de ${tech.name}`} className="w-full h-full object-cover" /> : <User size={18} className="text-indigo-400" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-black text-slate-900 dark:text-white truncate">{tech.name}</p>
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
            {tech.specialty} · {roleLabel}
          </p>
        </div>
        {tech.alreadyReviewed ? (
          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 shrink-0">
            <CheckCircle2 size={14} /> {sentStatus === "pending" ? "Enviada (em moderação)" : "Avaliado"}
          </span>
        ) : open ? (
          <ChevronUp size={18} className="text-slate-400 shrink-0" />
        ) : (
          <span className="text-xs font-bold text-cyan-700 dark:text-cyan-300 shrink-0">Avaliar</span>
        )}
      </button>

      {open && !tech.alreadyReviewed && (
        <form onSubmit={submit} className="p-4 pt-1 space-y-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              Classificação geral <span className="text-rose-500">*</span>
            </p>
            <StarInput value={rating} onChange={setRating} label={`Classificação geral de ${tech.name}`} />
          </div>

          <div>
            <button
              type="button"
              onClick={() => setShowCats((v) => !v)}
              className="text-xs font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1"
              aria-expanded={showCats}
            >
              {showCats ? <ChevronUp size={14} /> : <ChevronDown size={14} />} Avaliar por categoria (opcional)
            </button>
            {showCats && (
              <div className="mt-3 space-y-3">
                {(Object.keys(CATEGORY_LABELS) as CategoryKey[]).map((k) => (
                  <div key={k} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <span className="text-xs text-slate-600 dark:text-slate-300">Como avalia a {CATEGORY_LABELS[k].toLowerCase()}?</span>
                    <StarInput
                      value={cats[k] || 0}
                      onChange={(v) => setCats((c) => ({ ...c, [k]: v }))}
                      size={22}
                      label={CATEGORY_LABELS[k]}
                      showCaption={false}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor={`comment-${tech.employeeId}`} className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Comentário (opcional)
            </label>
            <textarea
              id={`comment-${tech.employeeId}`}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="Descreva a sua experiência. Não inclua telefones, moradas ou outros dados pessoais."
              className="mt-1 w-full p-3 text-sm rounded-xl bg-slate-50 dark:bg-[#0f1520] border border-slate-200 dark:border-slate-700 dark:text-white outline-none focus:border-cyan-500"
            />
            <p className="text-[10px] text-slate-400 text-right">{comment.length}/1000</p>
          </div>

          <button
            type="submit"
            disabled={sending || !rating}
            className="w-full bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white py-3 rounded-xl font-bold text-sm shadow transition-all flex items-center justify-center gap-2"
          >
            {sending && <Loader2 size={16} className="animate-spin" />} Enviar avaliação
          </button>
        </form>
      )}
    </div>
  );
}
