import React, { useEffect, useState } from "react";
import { Award } from "lucide-react";
import { TechnicianReputationCard, TechnicianReputationSkeleton } from "./TechnicianReputationCard";
import { TechnicianReviewsModal } from "./TechnicianReviewsModal";
import { reviewsApi, type PublicTechnicianProfile } from "./reviewsApi";

interface Props {
  serviceOrderId?: string | null;
  scheduleId?: string | null;
  /** Incrementar para forçar recarregamento (ex.: após enviar uma avaliação). */
  refreshKey?: number;
}

/**
 * "Avaliações dos nossos técnicos" — reputação real dos técnicos atribuídos
 * a um agendamento ou OS do cliente autenticado.
 */
export function AssignedTechniciansReputation({ serviceOrderId, scheduleId, refreshKey = 0 }: Props) {
  const [profiles, setProfiles] = useState<PublicTechnicianProfile[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<PublicTechnicianProfile | null>(null);

  useEffect(() => {
    let cancel = false;
    setProfiles(null);
    setFailed(false);
    (async () => {
      try {
        const res = scheduleId
          ? await reviewsApi.scheduleTechnicians(scheduleId)
          : serviceOrderId
            ? await reviewsApi.serviceOrderTechnicians(serviceOrderId)
            : { technicians: [] };
        if (!cancel) setProfiles(res.technicians);
      } catch {
        if (!cancel) setFailed(true);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [serviceOrderId, scheduleId, refreshKey]);

  if (failed || (profiles && profiles.length === 0)) return null;

  return (
    <section className="bg-white dark:bg-[#161c28] p-6 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800" aria-labelledby="tech-rep-title">
      <h3 id="tech-rep-title" className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest mb-4 border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-2">
        <Award size={16} className="text-brand-500" /> Avaliações dos nossos técnicos
      </h3>
      <div className="space-y-3">
        {profiles === null ? (
          <TechnicianReputationSkeleton />
        ) : (
          profiles.map((p) => <TechnicianReputationCard key={p.employeeId} profile={p} onViewReviews={setSelected} />)
        )}
      </div>
      {selected && <TechnicianReviewsModal profile={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}
