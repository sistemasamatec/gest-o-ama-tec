import React, { useMemo, useState } from "react";
import {
  Archive,
  CheckCircle2,
  Copy,
  Edit3,
  Globe,
  PauseCircle,
  Plus,
  Search,
  Sparkles,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { collection, doc } from "firebase/firestore";
import {
  syncAddDoc as addDoc,
  syncUpdateDoc as updateDoc,
} from "../../../lib/syncOperations";
import { auth, db } from "../../../firebase";
import { Card } from "../../../ui/Card";
import { Badge } from "../../../ui/Badge";
import type {
  Department,
  JobApplication,
  JobContractMode,
  JobPosting,
  JobPostingStatus,
  JobRole,
  TechnicalTestArea,
} from "../../../types";
import {
  generateJobSlug,
  generateSequentialCode,
  TECHNICAL_AREA_LABELS,
} from "../../../lib/recruitmentUtils";
import { safeFmt } from "../../../lib/utils";

interface RecruitmentJobsPanelProps {
  jobs: JobPosting[];
  applications: JobApplication[];
  departments: Department[];
  jobRoles: JobRole[];
  branchId?: string | null;
  currentUserId: string;
  currentUserName: string;
  canApprove: boolean;
  canManage: boolean;
  onLogAudit: (entityType: any, entityId: string, action: string, details?: string) => Promise<void>;
  onOpenApplicationsForJob: (jobId: string) => void;
  showToast?: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
}

const JOB_STATUS_META: Record<
  JobPostingStatus,
  { label: string; variant: "neutral" | "info" | "warning" | "success" | "error" }
> = {
  rascunho: { label: "Rascunho", variant: "neutral" },
  em_aprovacao: { label: "Em aprovação", variant: "warning" },
  aprovada: { label: "Aprovada", variant: "info" },
  publicada: { label: "Publicada", variant: "success" },
  suspensa: { label: "Suspensa", variant: "warning" },
  encerrada: { label: "Encerrada", variant: "error" },
  arquivada: { label: "Arquivada", variant: "neutral" },
};

const CONTRACT_MODE_LABELS: Record<JobContractMode, string> = {
  efetivo: "Efetivo",
  tempo_determinado: "Tempo Determinado",
  estagio_academico: "Estágio Académico",
  estagio_profissional: "Estágio Profissional",
  prestacao_servicos: "Prestação de Serviços",
};

export const RecruitmentJobsPanel: React.FC<RecruitmentJobsPanelProps> = ({
  jobs,
  applications,
  departments,
  jobRoles,
  branchId,
  currentUserId,
  currentUserName,
  canApprove,
  canManage,
  onLogAudit,
  onOpenApplicationsForJob,
  showToast,
}) => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [showModal, setShowModal] = useState(false);
  const [editingJob, setEditingJob] = useState<JobPosting | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [aiGeneratingDesc, setAiGeneratingDesc] = useState(false);

  const [form, setForm] = useState({
    title: "",
    departmentId: "",
    departmentName: "",
    jobRoleId: "",
    area: "eletronica" as TechnicalTestArea | "outro",
    workMode: "presencial" as JobPosting["workMode"],
    location: "Luanda, Angola",
    contractType: "efetivo" as JobContractMode,
    positionsCount: "1",
    salaryMin: "",
    salaryMax: "",
    stipendAmount: "",
    salaryVisible: false,
    deadline: "",
    description: "",
    requirementsMandatoryText: "",
    requirementsDesirableText: "",
    benefitsText: "",
    status: "rascunho" as JobPostingStatus,
  });

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs
      .filter((j) => (statusFilter === "all" ? j.status !== "arquivada" : j.status === statusFilter))
      .filter((j) => {
        if (!q) return true;
        return (
          j.title.toLowerCase().includes(q) ||
          j.code.toLowerCase().includes(q) ||
          j.departmentName.toLowerCase().includes(q) ||
          (j.location || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  }, [jobs, search, statusFilter]);

  const openNewModal = () => {
    setEditingJob(null);
    setForm({
      title: "",
      departmentId: departments[0]?.id || "",
      departmentName: departments[0]?.name || "Assistência Técnica",
      jobRoleId: "",
      area: "eletronica",
      workMode: "presencial",
      location: "Luanda, Angola",
      contractType: "efetivo",
      positionsCount: "1",
      salaryMin: "",
      salaryMax: "",
      stipendAmount: "",
      salaryVisible: false,
      deadline: "",
      description: "",
      requirementsMandatoryText: "",
      requirementsDesirableText: "",
      benefitsText: "",
      status: "rascunho",
    });
    setShowModal(true);
  };

  const openEditModal = (job: JobPosting) => {
    setEditingJob(job);
    setForm({
      title: job.title,
      departmentId: job.departmentId || "",
      departmentName: job.departmentName,
      jobRoleId: job.jobRoleId || "",
      area: job.area || "outro",
      workMode: job.workMode || "presencial",
      location: job.location || "Luanda, Angola",
      contractType: job.contractType || "efetivo",
      positionsCount: String(job.positionsCount || 1),
      salaryMin: job.salaryMin ? String(job.salaryMin) : "",
      salaryMax: job.salaryMax ? String(job.salaryMax) : "",
      stipendAmount: job.stipendAmount ? String(job.stipendAmount) : "",
      salaryVisible: Boolean(job.salaryVisible),
      deadline: job.deadline || "",
      description: job.description || "",
      requirementsMandatoryText: (job.requirementsMandatory || []).join("\n"),
      requirementsDesirableText: (job.requirementsDesirable || []).join("\n"),
      benefitsText: (job.benefits || []).join("\n"),
      status: job.status,
    });
    setShowModal(true);
  };

  const handleGenerateAiJobDescription = async () => {
    if (!form.title.trim()) {
      showToast?.("Indique o título da vaga antes de gerar a descrição.", "warning");
      return;
    }
    setAiGeneratingDesc(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch("/api/ai/insights", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          type: "recruitment_job_copy",
          platform: "Ama Tec Carreiras",
          jobContext: {
            title: form.title,
            departmentName: form.departmentName,
            area: form.area,
            contractType: CONTRACT_MODE_LABELS[form.contractType],
            location: form.location,
            requirementsMandatory: form.requirementsMandatoryText.split("\n").filter(Boolean),
          },
        }),
      });
      const json: any = await res.json().catch(() => ({}));
      if (!res.ok || !json?.text) {
        throw new Error(json?.error || "Não foi possível gerar a descrição.");
      }
      setForm((prev) => ({ ...prev, description: json.text }));
      showToast?.("Sugestão de descrição gerada — reveja antes de guardar.", "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao consultar IA.", "error");
    } finally {
      setAiGeneratingDesc(false);
    }
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      showToast?.("Título da vaga é obrigatório.", "warning");
      return;
    }
    setSaving(true);
    const nowIso = new Date().toISOString();
    const deptObj = departments.find((d) => d.id === form.departmentId);
    const roleObj = jobRoles.find((r) => r.id === form.jobRoleId);
    const resolvedDeptName = deptObj?.name || form.departmentName || "Geral";
    const splitLines = (txt: string) =>
      txt
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

    try {
      if (editingJob) {
        await updateDoc(doc(db, "job_postings", editingJob.id), {
          title: form.title.trim(),
          departmentId: form.departmentId || null,
          departmentName: resolvedDeptName,
          jobRoleId: form.jobRoleId || null,
          jobRoleTitle: roleObj?.title || null,
          area: form.area,
          workMode: form.workMode,
          location: form.location.trim() || "Luanda, Angola",
          contractType: form.contractType,
          positionsCount: Math.max(1, Number(form.positionsCount) || 1),
          salaryMin: form.salaryMin ? Number(form.salaryMin) : null,
          salaryMax: form.salaryMax ? Number(form.salaryMax) : null,
          stipendAmount: form.stipendAmount ? Number(form.stipendAmount) : null,
          salaryVisible: form.salaryVisible,
          deadline: form.deadline || null,
          description: form.description.trim(),
          requirementsMandatory: splitLines(form.requirementsMandatoryText),
          requirementsDesirable: splitLines(form.requirementsDesirableText),
          benefits: splitLines(form.benefitsText),
          status: form.status,
          updatedAt: nowIso,
        });
        await onLogAudit("job_posting", editingJob.id, "updated_job", `Vaga ${editingJob.code} atualizada`);
        showToast?.("Vaga atualizada com sucesso.", "success");
      } else {
        const code = generateSequentialCode(
          "VAG",
          jobs.map((j) => j.code),
        );
        const slug = generateJobSlug(form.title, code);
        const ref = await addDoc(collection(db, "job_postings"), {
          companyId: "amatec",
          branchId: branchId || null,
          code,
          slug,
          title: form.title.trim(),
          departmentId: form.departmentId || null,
          departmentName: resolvedDeptName,
          jobRoleId: form.jobRoleId || null,
          jobRoleTitle: roleObj?.title || null,
          area: form.area,
          workMode: form.workMode,
          location: form.location.trim() || "Luanda, Angola",
          contractType: form.contractType,
          positionsCount: Math.max(1, Number(form.positionsCount) || 1),
          filledPositionsCount: 0,
          salaryMin: form.salaryMin ? Number(form.salaryMin) : null,
          salaryMax: form.salaryMax ? Number(form.salaryMax) : null,
          stipendAmount: form.stipendAmount ? Number(form.stipendAmount) : null,
          salaryVisible: form.salaryVisible,
          deadline: form.deadline || null,
          description: form.description.trim(),
          requirementsMandatory: splitLines(form.requirementsMandatoryText),
          requirementsDesirable: splitLines(form.requirementsDesirableText),
          benefits: splitLines(form.benefitsText),
          status: form.status,
          careersSiteSync: { published: false },
          createdBy: currentUserId,
          createdByName: currentUserName,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        await onLogAudit("job_posting", ref.id, "created_job", `Vaga ${code} · ${form.title}`);
        showToast?.(`Vaga ${code} criada com sucesso.`, "success");
      }
      setShowModal(false);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar vaga.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateJob = async (job: JobPosting) => {
    try {
      const nowIso = new Date().toISOString();
      const code = generateSequentialCode(
        "VAG",
        jobs.map((j) => j.code),
      );
      const { id: _ignore, ...rest } = job;
      const ref = await addDoc(collection(db, "job_postings"), {
        ...rest,
        code,
        slug: generateJobSlug(`${job.title} copia`, code),
        title: `${job.title} (Cópia)`,
        status: "rascunho",
        filledPositionsCount: 0,
        careersSiteSync: { published: false },
        createdBy: currentUserId,
        createdByName: currentUserName,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      await onLogAudit("job_posting", ref.id, "duplicated_job", `Duplicada a partir de ${job.code}`);
      showToast?.(`Vaga duplicada como ${code} (rascunho).`, "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao duplicar vaga.", "error");
    }
  };

  const handleChangeJobStatus = async (job: JobPosting, nextStatus: JobPostingStatus) => {
    try {
      const nowIso = new Date().toISOString();
      const patch: Record<string, any> = {
        status: nextStatus,
        updatedAt: nowIso,
      };
      if (nextStatus === "aprovada") {
        patch.approval = {
          ...(job.approval || {}),
          approvedBy: currentUserId,
          approvedByName: currentUserName,
          approvedAt: nowIso,
        };
      }
      if (nextStatus === "suspensa" || nextStatus === "encerrada" || nextStatus === "arquivada") {
        patch["careersSiteSync.published"] = false;
      }
      await updateDoc(doc(db, "job_postings", job.id), patch);
      await onLogAudit("job_posting", job.id, `status_${nextStatus}`, `Vaga ${job.code} → ${nextStatus}`);
      showToast?.(`Estado da vaga atualizado para ${JOB_STATUS_META[nextStatus].label}.`, "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao atualizar estado da vaga.", "error");
    }
  };

  const handlePublishToCareers = async (job: JobPosting) => {
    setPublishingId(job.id);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch(`/api/recruitment/jobs/${job.id}/publish-careers`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error || "Falha ao sincronizar com Ama Tec Carreiras.");
      }
      showToast?.(
        `Vaga ${job.code} publicada e sincronizada com o Ama Tec Carreiras!`,
        "success",
      );
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao publicar vaga.", "error");
    } finally {
      setPublishingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar vaga por código, título ou departamento..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            <option value="all">Todas (exceto arquivadas)</option>
            {(Object.keys(JOB_STATUS_META) as JobPostingStatus[]).map((st) => (
              <option key={st} value={st}>
                {JOB_STATUS_META[st].label}
              </option>
            ))}
          </select>
        </div>

        {canManage && (
          <button
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors whitespace-nowrap"
          >
            <Plus size={14} /> Criar Vaga
          </button>
        )}
      </div>

      {filteredJobs.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Nenhuma vaga encontrada para este filtro.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Crie uma vaga com requisitos, área e contrato para iniciar o pipeline e publicar no Ama Tec Carreiras.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredJobs.map((job) => {
            const stMeta = JOB_STATUS_META[job.status] || JOB_STATUS_META.rascunho;
            const appsCount = applications.filter((a) => a.jobPostingId === job.id).length;
            const isPublished = job.status === "publicada" && job.careersSiteSync?.published;
            return (
              <Card key={job.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                          {job.code}
                        </span>
                        <span>·</span>
                        <span>{job.departmentName}</span>
                        <span>·</span>
                        <span>{CONTRACT_MODE_LABELS[job.contractType] || job.contractType}</span>
                      </div>
                      <h5 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {job.title}
                      </h5>
                    </div>
                    <Badge variant={stMeta.variant}>{stMeta.label}</Badge>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {job.description || "Sem descrição detalhada."}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>Posições: {job.filledPositionsCount || 0}/{job.positionsCount}</span>
                    <span>Local: {job.location}</span>
                    {job.deadline && <span>Prazo: {job.deadline}</span>}
                    {job.stipendAmount ? (
                      <span>Bolsa: {safeFmt(job.stipendAmount)} Kz</span>
                    ) : job.salaryMax || job.salaryMin ? (
                      <span>
                        Remuneração: {safeFmt(job.salaryMin || 0)}–{safeFmt(job.salaryMax || 0)} Kz
                      </span>
                    ) : null}
                  </div>

                  {isPublished && (
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      <Globe size={13} />
                      <span>Sincronizada com Ama Tec Carreiras</span>
                      {job.careersSiteSync?.externalUrl && (
                        <span className="text-slate-400 truncate max-w-[200px]">
                          ({job.careersSiteSync.externalUrl})
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={() => onOpenApplicationsForJob(job.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline tabular-nums"
                  >
                    <Users size={13} /> {appsCount} candidatura{appsCount === 1 ? "" : "s"}
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {canApprove && ["aprovada", "em_aprovacao"].includes(job.status) && (
                      <button
                        onClick={() => handlePublishToCareers(job)}
                        disabled={publishingId === job.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Globe size={12} />
                        {publishingId === job.id
                          ? "A publicar..."
                          : "Publicar no Ama Tec Carreiras"}
                      </button>
                    )}

                    {canApprove && job.status === "rascunho" && (
                      <button
                        onClick={() => handleChangeJobStatus(job, "aprovada")}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-700 whitespace-nowrap"
                      >
                        <CheckCircle2 size={12} /> Aprovar
                      </button>
                    )}

                    {canManage && job.status === "publicada" && (
                      <button
                        onClick={() => handleChangeJobStatus(job, "suspensa")}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-amber-300 text-amber-700 dark:text-amber-300 text-[11px] font-medium hover:bg-amber-50 dark:hover:bg-amber-900/20"
                        title="Suspender"
                      >
                        <PauseCircle size={12} /> Suspender
                      </button>
                    )}

                    {canManage && ["publicada", "suspensa", "aprovada"].includes(job.status) && (
                      <button
                        onClick={() => handleChangeJobStatus(job, "encerrada")}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-red-200 text-red-600 dark:text-red-400 text-[11px] font-medium hover:bg-red-50 dark:hover:bg-red-900/20"
                        title="Encerrar"
                      >
                        <XCircle size={12} /> Encerrar
                      </button>
                    )}

                    {canManage && job.status !== "arquivada" && (
                      <>
                        <button
                          onClick={() => openEditModal(job)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                          title="Editar vaga"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          onClick={() => handleDuplicateJob(job)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                          title="Duplicar vaga"
                        >
                          <Copy size={13} />
                        </button>
                        <button
                          onClick={() => handleChangeJobStatus(job, "arquivada")}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-500 hover:bg-slate-50 dark:hover:bg-slate-700"
                          title="Arquivar vaga"
                        >
                          <Archive size={13} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal Criar / Editar Vaga */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-700 sticky top-0 bg-white dark:bg-slate-800 z-10">
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                {editingJob ? `Editar Vaga ${editingJob.code}` : "Nova Vaga de Recrutamento"}
              </h4>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveJob} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Título da Vaga *
                  </label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Ex: Técnico de Eletrónica Sénior"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Departamento
                  </label>
                  {departments.length > 0 ? (
                    <select
                      value={form.departmentId}
                      onChange={(e) => {
                        const d = departments.find((x) => x.id === e.target.value);
                        setForm((p) => ({
                          ...p,
                          departmentId: e.target.value,
                          departmentName: d?.name || p.departmentName,
                        }));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      <option value="">Selecionar departamento...</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={form.departmentName}
                      onChange={(e) => setForm((p) => ({ ...p, departmentName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Área Técnica / Avaliação
                  </label>
                  <select
                    value={form.area}
                    onChange={(e) => setForm((p) => ({ ...p, area: e.target.value as any }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    {(Object.keys(TECHNICAL_AREA_LABELS) as TechnicalTestArea[]).map((a) => (
                      <option key={a} value={a}>
                        {TECHNICAL_AREA_LABELS[a]}
                      </option>
                    ))}
                    <option value="outro">Outra Área</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Tipo de Contratação
                  </label>
                  <select
                    value={form.contractType}
                    onChange={(e) => setForm((p) => ({ ...p, contractType: e.target.value as any }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    {(Object.keys(CONTRACT_MODE_LABELS) as JobContractMode[]).map((k) => (
                      <option key={k} value={k}>
                        {CONTRACT_MODE_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Posições Disponíveis
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.positionsCount}
                    onChange={(e) => setForm((p) => ({ ...p, positionsCount: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Prazo Limite
                  </label>
                  <input
                    type="date"
                    value={form.deadline}
                    onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Localização / Modalidade
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={form.location}
                      onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                    <select
                      value={form.workMode}
                      onChange={(e) => setForm((p) => ({ ...p, workMode: e.target.value as any }))}
                      className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      <option value="presencial">Presencial</option>
                      <option value="campo_externo">Campo Externo</option>
                      <option value="hibrido">Híbrido</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Estado Inicial
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as any }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="rascunho">Rascunho</option>
                    <option value="em_aprovacao">Em aprovação</option>
                    {canApprove && <option value="aprovada">Aprovada</option>}
                    {canApprove && <option value="publicada">Publicada</option>}
                  </select>
                </div>
              </div>

              {/* Remuneração / Bolsa */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Salário Mínimo (Kz)
                  </label>
                  <input
                    type="number"
                    value={form.salaryMin}
                    onChange={(e) => setForm((p) => ({ ...p, salaryMin: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Salário Máximo / Bolsa (Kz)
                  </label>
                  <input
                    type="number"
                    value={
                      form.contractType.startsWith("estagio") ? form.stipendAmount : form.salaryMax
                    }
                    onChange={(e) =>
                      setForm((p) =>
                        form.contractType.startsWith("estagio")
                          ? { ...p, stipendAmount: e.target.value }
                          : { ...p, salaryMax: e.target.value },
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <label className="flex items-center gap-2 py-2 cursor-pointer text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={form.salaryVisible}
                    onChange={(e) => setForm((p) => ({ ...p, salaryVisible: e.target.checked }))}
                  />
                  Mostrar remuneração/bolsa no Ama Tec Carreiras
                </label>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-600 dark:text-slate-300">
                    Descrição da Vaga e Responsabilidades
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerateAiJobDescription}
                    disabled={aiGeneratingDesc}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
                  >
                    <Sparkles size={12} />
                    {aiGeneratingDesc ? "A gerar..." : "Sugerir descrição com IA"}
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Missão da função, atividades diárias e contexto da equipa..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Requisitos Obrigatórios (um por linha)
                  </label>
                  <textarea
                    rows={4}
                    value={form.requirementsMandatoryText}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, requirementsMandatoryText: e.target.value }))
                    }
                    placeholder={"Ensino Técnico / Superior em Eletrónica\nExperiência mínima de 2 anos\nLeitura de esquemas"}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Requisitos Desejáveis & Benefícios (um por linha)
                  </label>
                  <textarea
                    rows={4}
                    value={form.requirementsDesirableText}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, requirementsDesirableText: e.target.value }))
                    }
                    placeholder={"Carta de condução\nConhecimentos em inversores/UPS"}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving ? "A guardar..." : editingJob ? "Guardar Alterações" : "Criar Vaga"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
