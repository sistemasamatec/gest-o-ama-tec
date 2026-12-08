import React, { useMemo, useState } from "react";
import {
  Award,
  BookmarkCheck,
  Briefcase,
  GraduationCap,
  Plus,
  Search,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { collection, doc } from "firebase/firestore";
import {
  syncAddDoc as addDoc,
  syncUpdateDoc as updateDoc,
} from "../../../lib/syncOperations";
import { db } from "../../../firebase";
import { Card } from "../../../ui/Card";
import { Badge } from "../../../ui/Badge";
import { DenseTable } from "../../../ui/DenseTable";
import type {
  Candidate,
  Department,
  Employee,
  InternshipEvaluationEntry,
  InternshipRecord,
  JobApplication,
  JobPosting,
} from "../../../types";
import { generateSequentialCode } from "../../../lib/recruitmentUtils";
import { safeFmt } from "../../../lib/utils";

interface RecruitmentInternshipsAndTalentPanelProps {
  internships: InternshipRecord[];
  candidates: Candidate[];
  applications: JobApplication[];
  jobs: JobPosting[];
  departments: Department[];
  employees: Employee[];
  branchId?: string | null;
  currentUserId: string;
  currentUserName: string;
  canManageInternships: boolean;
  canConvertEmployee: boolean;
  onLogAudit: (
    entityType: any,
    entityId: string,
    action: string,
    details?: string,
  ) => Promise<void>;
  onOpenAdmissionModal: (
    candidate: Candidate,
    app?: JobApplication,
    internship?: InternshipRecord,
  ) => void;
  showToast?: (
    msg: string,
    type?: "success" | "error" | "warning" | "info",
  ) => void;
}

const INTERNSHIP_STATUS_META: Record<
  InternshipRecord["status"],
  { label: string; variant: "info" | "success" | "warning" | "error" | "neutral" }
> = {
  ativo: { label: "Ativo", variant: "success" },
  concluido: { label: "Concluído", variant: "info" },
  convertido: { label: "Convertido em Colaborador", variant: "success" },
  interrompido: { label: "Interrompido", variant: "error" },
};

export const RecruitmentInternshipsAndTalentPanel: React.FC<
  RecruitmentInternshipsAndTalentPanelProps
> = ({
  internships,
  candidates,
  applications,
  jobs,
  departments,
  employees,
  branchId,
  currentUserId,
  currentUserName,
  canManageInternships,
  canConvertEmployee,
  onLogAudit,
  onOpenAdmissionModal,
  showToast,
}) => {
  const [innerTab, setInnerTab] = useState<"internships" | "talent">(
    "internships",
  );
  const [search, setSearch] = useState("");
  const [showInternModal, setShowInternModal] = useState(false);
  const [editingIntern, setEditingIntern] = useState<InternshipRecord | null>(
    null,
  );
  const [saving, setSaving] = useState(false);

  const [internForm, setInternForm] = useState({
    candidateId: "",
    fullName: "",
    email: "",
    phone: "",
    biNumber: "",
    internshipType: "profissional" as InternshipRecord["internshipType"],
    institutionName: "",
    courseName: "",
    departmentName: departments[0]?.name || "Técnica / Assistência",
    supervisorId: "",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: "",
    activityPlan: "",
    stipendAmount: "",
    attendanceNotes: "",
    status: "ativo" as InternshipRecord["status"],
  });

  // Periodic Evaluation Modal
  const [evalTarget, setEvalTarget] = useState<InternshipRecord | null>(null);
  const [evalForm, setEvalForm] = useState({
    punctuality: 4,
    technicalProgress: 4,
    posture: 5,
    comments: "",
  });

  // Assign Talent to Job Modal
  const [assignTalent, setAssignTalent] = useState<Candidate | null>(null);
  const [assignJobId, setAssignJobId] = useState("");

  const openNewInternModal = () => {
    setEditingIntern(null);
    setInternForm({
      candidateId: "",
      fullName: "",
      email: "",
      phone: "",
      biNumber: "",
      internshipType: "profissional",
      institutionName: "",
      courseName: "",
      departmentName: departments[0]?.name || "Técnica / Assistência",
      supervisorId: "",
      startDate: new Date().toISOString().slice(0, 10),
      endDate: "",
      activityPlan: "",
      stipendAmount: "",
      attendanceNotes: "",
      status: "ativo",
    });
    setShowInternModal(true);
  };

  const openEditInternModal = (item: InternshipRecord) => {
    setEditingIntern(item);
    setInternForm({
      candidateId: item.candidateId || "",
      fullName: item.fullName,
      email: item.email,
      phone: item.phone,
      biNumber: item.biNumber || "",
      internshipType: item.internshipType,
      institutionName: item.institutionName || "",
      courseName: item.courseName || "",
      departmentName: item.departmentName,
      supervisorId: item.supervisorId || "",
      startDate: item.startDate,
      endDate: item.endDate,
      activityPlan: item.activityPlan,
      stipendAmount: item.stipendAmount ? String(item.stipendAmount) : "",
      attendanceNotes: item.attendanceNotes || "",
      status: item.status,
    });
    setShowInternModal(true);
  };

  const handleSaveInternship = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!internForm.fullName.trim() || !internForm.startDate) return;
    setSaving(true);
    const nowIso = new Date().toISOString();
    const supervisor = employees.find((emp) => emp.id === internForm.supervisorId);
    const dept = departments.find((d) => d.name === internForm.departmentName);

    try {
      const payload = {
        companyId: "amatec",
        branchId: branchId || null,
        candidateId: internForm.candidateId || null,
        fullName: internForm.fullName.trim(),
        email: internForm.email.trim(),
        phone: internForm.phone.trim(),
        biNumber: internForm.biNumber.trim() || null,
        internshipType: internForm.internshipType,
        institutionName: internForm.institutionName.trim() || null,
        courseName: internForm.courseName.trim() || null,
        departmentId: dept?.id || null,
        departmentName: internForm.departmentName,
        supervisorId: supervisor?.userId || supervisor?.id || null,
        supervisorName: supervisor?.name || null,
        startDate: internForm.startDate,
        endDate: internForm.endDate,
        activityPlan: internForm.activityPlan.trim(),
        stipendAmount: Number(internForm.stipendAmount) || 0,
        attendanceNotes: internForm.attendanceNotes.trim() || null,
        status: internForm.status,
        updatedAt: nowIso,
      };

      if (editingIntern) {
        await updateDoc(doc(db, "internships", editingIntern.id), payload);
        await onLogAudit(
          "internship",
          editingIntern.id,
          "internship_updated",
          `Estágio ${editingIntern.code} atualizado (${payload.status})`,
        );
        showToast?.("Estágio atualizado com sucesso.", "success");
      } else {
        const code = generateSequentialCode(
          "EST",
          internships.map((i) => i.code),
        );
        const ref = await addDoc(collection(db, "internships"), {
          ...payload,
          code,
          evaluations: [],
          createdAt: nowIso,
        });
        await onLogAudit(
          "internship",
          ref.id,
          "internship_created",
          `Novo estágio ${code}: ${payload.fullName}`,
        );
        showToast?.(`Estágio ${code} registado.`, "success");
      }
      setShowInternModal(false);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar estágio.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evalTarget || !evalForm.comments.trim()) return;
    setSaving(true);
    const nowIso = new Date().toISOString();
    const entry: InternshipEvaluationEntry = {
      id: `ieval_${Date.now()}`,
      date: nowIso.slice(0, 10),
      evaluatorId: currentUserId,
      evaluatorName: currentUserName,
      punctuality: evalForm.punctuality,
      technicalProgress: evalForm.technicalProgress,
      posture: evalForm.posture,
      comments: evalForm.comments.trim(),
    };
    try {
      await updateDoc(doc(db, "internships", evalTarget.id), {
        evaluations: [...(evalTarget.evaluations || []), entry],
        updatedAt: nowIso,
      });
      await onLogAudit(
        "internship",
        evalTarget.id,
        "internship_evaluation_added",
        `Avaliação de estágio registada para ${evalTarget.fullName}`,
      );
      showToast?.("Avaliação periódica registada.", "success");
      setEvalTarget(null);
      setEvalForm({
        punctuality: 4,
        technicalProgress: 4,
        posture: 5,
        comments: "",
      });
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao registar avaliação.", "error");
    } finally {
      setSaving(false);
    }
  };

  const talentPoolCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    const poolAppCandidateIds = new Set(
      applications
        .filter((a) => a.stage === "banco_talentos")
        .map((a) => a.candidateId),
    );
    return candidates.filter((c) => {
      const inPool = Boolean(c.talentPool?.active) || poolAppCandidateIds.has(c.id);
      if (!inPool) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.position.toLowerCase().includes(q) ||
        (c.skills || []).some((s) => s.toLowerCase().includes(q)) ||
        (c.location || "").toLowerCase().includes(q)
      );
    });
  }, [candidates, applications, search]);

  const handleAssignTalentToJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTalent || !assignJobId) return;
    const job = jobs.find((j) => j.id === assignJobId);
    if (!job) return;
    setSaving(true);
    const nowIso = new Date().toISOString();
    try {
      const code = generateSequentialCode(
        "CAND",
        applications.map((a) => a.code),
      );
      const ref = await addDoc(collection(db, "job_applications"), {
        companyId: "amatec",
        branchId: branchId || null,
        code,
        candidateId: assignTalent.id,
        candidateName: assignTalent.name,
        candidateEmail: assignTalent.email,
        candidatePhone: assignTalent.phone,
        jobPostingId: job.id,
        jobTitle: job.title,
        departmentId: job.departmentId || null,
        departmentName: job.departmentName,
        stage: "pre_selecionada",
        source: assignTalent.source || "manual",
        assignedToId: currentUserId,
        assignedToName: currentUserName,
        history: [
          {
            id: `hist_${Date.now()}`,
            toStage: "pre_selecionada",
            changedAt: nowIso,
            changedById: currentUserId,
            changedByName: currentUserName,
            notes: `Reativado do Banco de Talentos para ${job.code}`,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      await onLogAudit(
        "job_application",
        ref.id,
        "talent_pool_reactivated",
        `${assignTalent.name} associado à vaga ${job.code} (${job.title})`,
      );
      showToast?.("Talento associado à vaga aberta.", "success");
      setAssignTalent(null);
      setAssignJobId("");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao associar talento.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 w-fit">
          <button
            type="button"
            onClick={() => setInnerTab("internships")}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              innerTab === "internships"
                ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <GraduationCap size={14} /> Estágios ({internships.length})
          </button>
          <button
            type="button"
            onClick={() => setInnerTab("talent")}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              innerTab === "talent"
                ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <BookmarkCheck size={14} /> Banco de Talentos (
            {talentPoolCandidates.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {innerTab === "talent" && (
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Pesquisar competência, área..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              />
            </div>
          )}
          {innerTab === "internships" && canManageInternships && (
            <button
              type="button"
              onClick={openNewInternModal}
              className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90"
            >
              <Plus size={14} /> Registar Estágio
            </button>
          )}
        </div>
      </div>

      {/* INTERNSHIPS TABLE */}
      {innerTab === "internships" && (
        <Card className="p-0 overflow-hidden">
          <DenseTable
            columns={[
              {
                header: "Código",
                accessor: (i: InternshipRecord) => (
                  <span className="font-mono text-xs text-slate-500">
                    {i.code}
                  </span>
                ),
              },
              {
                header: "Estagiário",
                accessor: (i: InternshipRecord) => (
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {i.fullName}
                    </p>
                    <p className="text-xs text-slate-400">
                      {i.institutionName ||
                        (i.internshipType === "academico"
                          ? "Estágio Académico"
                          : "Estágio Profissional")}
                      {i.courseName ? ` · ${i.courseName}` : ""}
                    </p>
                  </div>
                ),
              },
              {
                header: "Departamento & Tutor",
                accessor: (i: InternshipRecord) => (
                  <div className="text-xs">
                    <p className="font-medium text-slate-800 dark:text-slate-200">
                      {i.departmentName}
                    </p>
                    <p className="text-slate-400">
                      Tutor: {i.supervisorName || "Não atribuído"}
                    </p>
                  </div>
                ),
              },
              {
                header: "Período & Bolsa",
                accessor: (i: InternshipRecord) => (
                  <div className="text-xs tabular-nums">
                    <p className="text-slate-700 dark:text-slate-300">
                      {i.startDate} → {i.endDate || "Em aberto"}
                    </p>
                    <p className="text-slate-400">
                      {i.stipendAmount
                        ? `${safeFmt(i.stipendAmount)} Kz/mês`
                        : "Sem bolsa"}
                    </p>
                  </div>
                ),
              },
              {
                header: "Avaliações",
                accessor: (i: InternshipRecord) => {
                  const count = (i.evaluations || []).length;
                  const latest =
                    count > 0 ? i.evaluations[count - 1] : undefined;
                  return (
                    <div className="text-xs">
                      <span className="font-semibold">{count} registo(s)</span>
                      {latest && (
                        <p className="text-[11px] text-slate-400">
                          Última:{" "}
                          {(
                            (latest.punctuality +
                              latest.technicalProgress +
                              latest.posture) /
                            3
                          ).toFixed(1)}
                          /5
                        </p>
                      )}
                    </div>
                  );
                },
              },
              {
                header: "Estado",
                accessor: (i: InternshipRecord) => {
                  const m = INTERNSHIP_STATUS_META[i.status];
                  return (
                    <Badge variant={m?.variant || "neutral"}>
                      {m?.label || i.status}
                    </Badge>
                  );
                },
              },
              {
                header: "Ações",
                accessor: (i: InternshipRecord) => {
                  const linkedCand = candidates.find(
                    (c) => c.id === i.candidateId,
                  ) || {
                    id: i.candidateId || "",
                    name: i.fullName,
                    email: i.email,
                    phone: i.phone,
                    biNumber: i.biNumber,
                    position: i.courseName || "Técnico",
                    department: i.departmentName,
                    status: "offered" as const,
                    createdAt: i.createdAt,
                  };
                  return (
                    <div className="flex flex-wrap gap-1.5">
                      {canManageInternships && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditInternModal(i)}
                            className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEvalTarget(i)}
                            className="px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold flex items-center gap-1"
                          >
                            <Star size={12} /> Avaliar
                          </button>
                        </>
                      )}
                      {canConvertEmployee &&
                        i.status !== "convertido" &&
                        !i.convertedEmployeeId && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenAdmissionModal(linkedCand, undefined, i)
                            }
                            className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold flex items-center gap-1"
                          >
                            <UserCheck size={12} /> Converter
                          </button>
                        )}
                    </div>
                  );
                },
              },
            ]}
            data={internships}
          />
        </Card>
      )}

      {/* TALENT POOL */}
      {innerTab === "talent" && (
        <Card className="p-0 overflow-hidden">
          <DenseTable
            columns={[
              {
                header: "Talento",
                accessor: (c: Candidate) => (
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {c.name}
                    </p>
                    <p className="text-xs text-slate-400">
                      {c.email || c.phone} · {c.location || "Luanda"}
                    </p>
                  </div>
                ),
              },
              {
                header: "Perfil / Área",
                accessor: (c: Candidate) => (
                  <div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {c.position}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {(c.skills || []).slice(0, 4).join(", ") || "—"}
                    </p>
                  </div>
                ),
              },
              {
                header: "Consentimento / Retenção",
                accessor: (c: Candidate) => (
                  <span className="text-xs text-slate-500">
                    {c.consent?.accepted
                      ? `Autorizado até ${String(c.consent.retentionUntil || "").slice(0, 10) || "24 meses"}`
                      : "Registo interno"}
                  </span>
                ),
              },
              {
                header: "Ações",
                accessor: (c: Candidate) => (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAssignTalent(c);
                        setAssignJobId(
                          jobs.find((j) =>
                            ["publicada", "aprovada"].includes(j.status),
                          )?.id || "",
                        );
                      }}
                      className="px-2.5 py-1 rounded-lg bg-brand-accent/10 text-brand-accent text-xs font-bold flex items-center gap-1"
                    >
                      <Briefcase size={12} /> Associar a Vaga
                    </button>
                  </div>
                ),
              },
            ]}
            data={talentPoolCandidates}
          />
        </Card>
      )}

      {/* Modal Registar / Editar Estágio */}
      {showInternModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-xl p-6 space-y-4 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingIntern ? "Editar Estágio" : "Registar Novo Estágio"}
              </h3>
              <button
                type="button"
                onClick={() => setShowInternModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveInternship} className="space-y-3.5">
              {!editingIntern && candidates.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Importar de Candidato Existente (Opcional)
                  </label>
                  <select
                    value={internForm.candidateId}
                    onChange={(e) => {
                      const c = candidates.find((x) => x.id === e.target.value);
                      setInternForm((p) => ({
                        ...p,
                        candidateId: e.target.value,
                        fullName: c?.name || p.fullName,
                        email: c?.email || p.email,
                        phone: c?.phone || p.phone,
                        biNumber: c?.biNumber || p.biNumber,
                      }));
                    }}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="">Preencher manualmente...</option>
                    {candidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.position})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Nome completo"
                  value={internForm.fullName}
                  onChange={(e) =>
                    setInternForm((p) => ({ ...p, fullName: e.target.value }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
                <select
                  value={internForm.internshipType}
                  onChange={(e) =>
                    setInternForm((p) => ({
                      ...p,
                      internshipType: e.target
                        .value as InternshipRecord["internshipType"],
                    }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <option value="profissional">Estágio Profissional</option>
                  <option value="academico">Estágio Académico</option>
                </select>
                <input
                  type="email"
                  placeholder="Email"
                  value={internForm.email}
                  onChange={(e) =>
                    setInternForm((p) => ({ ...p, email: e.target.value }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
                <input
                  type="text"
                  placeholder="Telefone"
                  value={internForm.phone}
                  onChange={(e) =>
                    setInternForm((p) => ({ ...p, phone: e.target.value }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
                <input
                  type="text"
                  placeholder="Instituição de Ensino (se académico)"
                  value={internForm.institutionName}
                  onChange={(e) =>
                    setInternForm((p) => ({
                      ...p,
                      institutionName: e.target.value,
                    }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
                <input
                  type="text"
                  placeholder="Curso / Área de Formação"
                  value={internForm.courseName}
                  onChange={(e) =>
                    setInternForm((p) => ({ ...p, courseName: e.target.value }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
                <select
                  value={internForm.departmentName}
                  onChange={(e) =>
                    setInternForm((p) => ({
                      ...p,
                      departmentName: e.target.value,
                    }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                  {departments.length === 0 && (
                    <option value="Técnica / Assistência">
                      Técnica / Assistência
                    </option>
                  )}
                </select>
                <select
                  value={internForm.supervisorId}
                  onChange={(e) =>
                    setInternForm((p) => ({
                      ...p,
                      supervisorId: e.target.value,
                    }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <option value="">Selecionar tutor / orientador...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={internForm.startDate}
                  onChange={(e) =>
                    setInternForm((p) => ({ ...p, startDate: e.target.value }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
                <input
                  type="date"
                  value={internForm.endDate}
                  onChange={(e) =>
                    setInternForm((p) => ({ ...p, endDate: e.target.value }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
                <input
                  type="number"
                  placeholder="Bolsa mensal (Kz)"
                  value={internForm.stipendAmount}
                  onChange={(e) =>
                    setInternForm((p) => ({
                      ...p,
                      stipendAmount: e.target.value,
                    }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
                <select
                  value={internForm.status}
                  onChange={(e) =>
                    setInternForm((p) => ({
                      ...p,
                      status: e.target.value as InternshipRecord["status"],
                    }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <option value="ativo">Ativo</option>
                  <option value="concluido">Concluído</option>
                  <option value="interrompido">Interrompido</option>
                </select>
              </div>

              <textarea
                rows={3}
                required
                placeholder="Plano de atividades e objetivos do estágio..."
                value={internForm.activityPlan}
                onChange={(e) =>
                  setInternForm((p) => ({ ...p, activityPlan: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowInternModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold"
                >
                  {saving ? "A guardar..." : "Guardar Estágio"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Avaliação Periódica do Estagiário */}
      {evalTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold">
              Avaliação Periódica — {evalTarget.fullName}
            </h3>
            <form onSubmit={handleSaveEvaluation} className="space-y-3">
              {[
                { key: "punctuality" as const, label: "Assiduidade & Pontualidade" },
                { key: "technicalProgress" as const, label: "Evolução Técnica" },
                { key: "posture" as const, label: "Postura & Trabalho em Equipa" },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="font-semibold">{item.label}</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          setEvalForm((p) => ({ ...p, [item.key]: n }))
                        }
                        className={`w-7 h-7 rounded-lg font-bold ${
                          evalForm[item.key] === n
                            ? "bg-brand-accent text-white"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <textarea
                required
                rows={3}
                placeholder="Parecer do orientador..."
                value={evalForm.comments}
                onChange={(e) =>
                  setEvalForm((p) => ({ ...p, comments: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEvalTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Fechar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold"
                >
                  Registar Avaliação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Associar Talento a Vaga */}
      {assignTalent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold">
              Associar {assignTalent.name} a uma Vaga
            </h3>
            <form onSubmit={handleAssignTalentToJob} className="space-y-3">
              <select
                required
                value={assignJobId}
                onChange={(e) => setAssignJobId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                <option value="">Selecionar vaga aberta...</option>
                {jobs
                  .filter((j) =>
                    ["publicada", "aprovada", "em_aprovacao"].includes(
                      j.status,
                    ),
                  )
                  .map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.code} · {j.title}
                    </option>
                  ))}
              </select>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignTalent(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold"
                >
                  Criar Candidatura
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
