import React, { useMemo, useState } from "react";
import {
  ArrowRightLeft,
  Calendar,
  ClipboardCheck,
  Download,
  History,
  LayoutGrid,
  List,
  Mail,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import { collection, doc } from "firebase/firestore";
import * as XLSX from "../../../lib/xlsxCompat";
import {
  syncAddDoc as addDoc,
  syncUpdateDoc as updateDoc,
} from "../../../lib/syncOperations";
import { db } from "../../../firebase";
import { Card } from "../../../ui/Card";
import { Badge } from "../../../ui/Badge";
import { DenseTable } from "../../../ui/DenseTable";
import type {
  ApplicationHistoryEntry,
  ApplicationStage,
  AppUser,
  Candidate,
  JobApplication,
  JobContractMode,
  JobPosting,
  RecruitmentNotificationEventKey,
  RecruitmentSource,
} from "../../../types";
import {
  APPLICATION_PIPELINE_STAGES,
  mapStageToLegacyCandidateStatus,
  RECRUITMENT_SOURCE_LABELS,
} from "../../../lib/recruitmentUtils";
import { safeFmt } from "../../../lib/utils";

interface RecruitmentPipelinePanelProps {
  applications: JobApplication[];
  candidates: Candidate[];
  jobs: JobPosting[];
  users: AppUser[];
  branchId?: string | null;
  initialJobFilter?: string;
  currentUserId: string;
  currentUserName: string;
  canMovePipeline: boolean;
  canExport: boolean;
  canConductInterviews: boolean;
  canManageTests: boolean;
  canConvertEmployee: boolean;
  onLogAudit: (
    entityType: any,
    entityId: string,
    action: string,
    details?: string,
  ) => Promise<void>;
  onScheduleInterview: (app: JobApplication) => void;
  onApplyTechnicalTest: (app: JobApplication) => void;
  onOpenNotifyModal: (params: {
    application?: JobApplication;
    candidate?: Candidate;
    eventKey?: RecruitmentNotificationEventKey;
  }) => void;
  onOpenAdmissionModal: (candidate: Candidate, app?: JobApplication) => void;
  showToast?: (
    msg: string,
    type?: "success" | "error" | "warning" | "info",
  ) => void;
}

const STAGE_EVENT_MAP: Partial<
  Record<ApplicationStage, RecruitmentNotificationEventKey>
> = {
  entrevista: "convite_entrevista",
  avaliacao_tecnica: "teste_tecnico",
  proposta: "proposta_emprego",
  nao_selecionada: "nao_selecao",
  banco_talentos: "banco_talentos",
  contratada: "boas_vindas_admissao",
};

export const RecruitmentPipelinePanel: React.FC<
  RecruitmentPipelinePanelProps
> = ({
  applications,
  candidates,
  jobs,
  users,
  branchId,
  initialJobFilter = "",
  currentUserId,
  currentUserName,
  canMovePipeline,
  canExport,
  canConductInterviews,
  canManageTests,
  canConvertEmployee,
  onLogAudit,
  onScheduleInterview,
  onApplyTechnicalTest,
  onOpenNotifyModal,
  onOpenAdmissionModal,
  showToast,
}) => {
  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [search, setSearch] = useState("");
  const [jobFilter, setJobFilter] = useState(initialJobFilter);
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "name">("newest");

  const [moveTargetApp, setMoveTargetApp] = useState<JobApplication | null>(
    null,
  );
  const [moveToStage, setMoveToStage] = useState<ApplicationStage>("em_triagem");
  const [moveReason, setMoveReason] = useState("");
  const [moveNotes, setMoveNotes] = useState("");
  const [moveAssigneeId, setMoveAssigneeId] = useState("");
  const [notifyAfterMove, setNotifyAfterMove] = useState(false);
  const [proposalForm, setProposalForm] = useState({
    salaryOffered: "",
    stipendOffered: "",
    startDate: new Date().toISOString().slice(0, 10),
    contractType: "efetivo" as JobContractMode,
    notes: "",
  });
  const [moving, setMoving] = useState(false);

  const [historyApp, setHistoryApp] = useState<JobApplication | null>(null);

  const staffUsers = useMemo(
    () => users.filter((u) => u.status === "active"),
    [users],
  );

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = applications.filter((a) => {
      if (jobFilter && a.jobPostingId !== jobFilter) return false;
      if (stageFilter !== "all" && a.stage !== stageFilter) return false;
      if (sourceFilter !== "all" && a.source !== sourceFilter) return false;
      if (assigneeFilter !== "all" && a.assignedToId !== assigneeFilter)
        return false;
      if (!q) return true;
      return (
        a.candidateName.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        (a.candidateEmail || "").toLowerCase().includes(q) ||
        (a.jobTitle || "").toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name")
        return a.candidateName.localeCompare(b.candidateName);
      if (sortBy === "oldest")
        return String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });
  }, [
    applications,
    jobFilter,
    stageFilter,
    sourceFilter,
    assigneeFilter,
    search,
    sortBy,
  ]);

  const openMoveModal = (app: JobApplication, presetStage?: ApplicationStage) => {
    setMoveTargetApp(app);
    setMoveToStage(presetStage || app.stage);
    setMoveReason("");
    setMoveNotes("");
    setMoveAssigneeId(app.assignedToId || currentUserId || "");
    setNotifyAfterMove(Boolean(presetStage && STAGE_EVENT_MAP[presetStage]));
    setProposalForm({
      salaryOffered: String(app.proposalDetails?.salaryOffered || ""),
      stipendOffered: String(app.proposalDetails?.stipendOffered || ""),
      startDate:
        app.proposalDetails?.startDate ||
        new Date().toISOString().slice(0, 10),
      contractType: app.proposalDetails?.contractType || "efetivo",
      notes: app.proposalDetails?.notes || "",
    });
  };

  const handleConfirmMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTargetApp) return;
    if (moveToStage === "nao_selecionada" && !moveReason.trim()) {
      showToast?.(
        "Indique o motivo ao mover para Não Selecionada.",
        "warning",
      );
      return;
    }

    setMoving(true);
    const nowIso = new Date().toISOString();
    const assignee = staffUsers.find(
      (u) => u.uid === moveAssigneeId || u.id === moveAssigneeId,
    );

    const historyEntry: ApplicationHistoryEntry = {
      id: `hist_${Date.now()}`,
      fromStage: moveTargetApp.stage,
      toStage: moveToStage,
      changedAt: nowIso,
      changedById: currentUserId,
      changedByName: currentUserName,
      reason: moveReason.trim() || undefined,
      notes: moveNotes.trim() || undefined,
    };

    const nextHistory = [...(moveTargetApp.history || []), historyEntry];
    const isTerminal =
      moveToStage === "contratada" || moveToStage === "nao_selecionada";

    const proposalDetails =
      moveToStage === "proposta"
        ? {
            salaryOffered: Number(proposalForm.salaryOffered) || undefined,
            stipendOffered: Number(proposalForm.stipendOffered) || undefined,
            startDate: proposalForm.startDate || undefined,
            contractType: proposalForm.contractType,
            sentAt: nowIso,
            status: "pendente" as const,
            notes: proposalForm.notes.trim() || undefined,
          }
        : moveTargetApp.proposalDetails;

    try {
      let persistedApp: JobApplication = {
        ...moveTargetApp,
        stage: moveToStage,
        history: nextHistory,
        assignedToId: assignee ? assignee.uid || assignee.id : moveTargetApp.assignedToId,
        assignedToName: assignee ? assignee.name : moveTargetApp.assignedToName,
        rejectionReason:
          moveToStage === "nao_selecionada"
            ? moveReason.trim()
            : moveTargetApp.rejectionReason,
        proposalDetails,
        closedAt: isTerminal ? nowIso : moveTargetApp.closedAt,
        updatedAt: nowIso,
      };

      if (moveTargetApp.isLegacyCandidate || moveTargetApp.id.startsWith("legacy_")) {
        const { id: _ignored, isLegacyCandidate: _leg, ...rest } = persistedApp;
        const createdRef = await addDoc(collection(db, "job_applications"), {
          ...rest,
          companyId: moveTargetApp.companyId || "amatec",
          branchId: moveTargetApp.branchId || branchId || null,
          isLegacyCandidate: false,
        });
        persistedApp = { ...persistedApp, id: createdRef.id, isLegacyCandidate: false };
      } else {
        await updateDoc(doc(db, "job_applications", moveTargetApp.id), {
          stage: moveToStage,
          history: nextHistory,
          assignedToId: persistedApp.assignedToId || null,
          assignedToName: persistedApp.assignedToName || null,
          rejectionReason: persistedApp.rejectionReason || null,
          proposalDetails: proposalDetails || null,
          closedAt: isTerminal ? nowIso : null,
          updatedAt: nowIso,
        });
      }

      // Sincroniza estado retrocompatível no documento do candidato + Banco de Talentos
      if (moveTargetApp.candidateId) {
        const candPatch: Record<string, any> = {
          status: mapStageToLegacyCandidateStatus(moveToStage),
          updatedAt: nowIso,
        };
        if (moveToStage === "banco_talentos") {
          candPatch.talentPool = {
            active: true,
            addedAt: nowIso,
            addedBy: currentUserName,
            notes: moveReason.trim() || moveNotes.trim() || "Movido para Banco de Talentos",
          };
        }
        await updateDoc(doc(db, "candidates", moveTargetApp.candidateId), candPatch);
      }

      await onLogAudit(
        "job_application",
        persistedApp.id,
        "pipeline_stage_changed",
        `${persistedApp.code}: ${moveTargetApp.stage} → ${moveToStage}${moveReason ? ` (${moveReason.trim()})` : ""}`,
      );

      showToast?.("Etapa da candidatura atualizada com sucesso.", "success");

      const candidateObj = candidates.find(
        (c) => c.id === moveTargetApp.candidateId,
      );
      const shouldNotify = notifyAfterMove;
      const suggestedEvent = STAGE_EVENT_MAP[moveToStage];
      setMoveTargetApp(null);

      if (shouldNotify && suggestedEvent) {
        onOpenNotifyModal({
          application: persistedApp,
          candidate: candidateObj,
          eventKey: suggestedEvent,
        });
      }
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao mover candidatura.", "error");
    } finally {
      setMoving(false);
    }
  };

  const handleExportExcel = () => {
    if (!canExport) return;
    const rows = filteredApps.map((a) => ({
      Codigo: a.code,
      Candidato: a.candidateName,
      Email: a.candidateEmail,
      Telefone: a.candidatePhone,
      Vaga: a.jobTitle,
      Departamento: a.departmentName || "Geral",
      Etapa:
        APPLICATION_PIPELINE_STAGES.find((s) => s.id === a.stage)?.label ||
        a.stage,
      Origem: RECRUITMENT_SOURCE_LABELS[a.source] || a.source,
      Responsavel: a.assignedToName || "Não atribuído",
      DataSubmissao: String(a.createdAt || "").slice(0, 10),
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Candidaturas");
    XLSX.writeFile(
      wb,
      `AmaTec_Candidaturas_${new Date().toISOString().slice(0, 10)}.xlsx`,
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar & Filters */}
      <Card className="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Pesquisar candidato, código, vaga..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
              />
            </div>

            <select
              value={jobFilter}
              onChange={(e) => setJobFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
            >
              <option value="">Todas as vagas</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.code} · {j.title}
                </option>
              ))}
            </select>

            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
            >
              <option value="all">Todas as etapas</option>
              {APPLICATION_PIPELINE_STAGES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>

            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
            >
              <option value="all">Todas as origens</option>
              {Object.entries(RECRUITMENT_SOURCE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
            >
              <option value="all">Todos responsáveis</option>
              {staffUsers.map((u) => (
                <option key={u.uid || u.id} value={u.uid || u.id}>
                  {u.name}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
            >
              <option value="newest">Mais recentes</option>
              <option value="oldest">Mais antigas</option>
              <option value="name">Nome A-Z</option>
            </select>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode("kanban")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  viewMode === "kanban"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                }`}
              >
                <LayoutGrid size={14} /> Kanban
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  viewMode === "table"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                }`}
              >
                <List size={14} /> Lista
              </button>
            </div>

            {canExport && (
              <button
                type="button"
                onClick={handleExportExcel}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
              >
                <Download size={14} /> Exportar Excel
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* 9-Stage Kanban */}
      {viewMode === "kanban" && (
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-4 min-w-max">
            {APPLICATION_PIPELINE_STAGES.map((stage) => {
              const items = filteredApps.filter((a) => a.stage === stage.id);
              return (
                <div
                  key={stage.id}
                  className="w-72 shrink-0 flex flex-col bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl p-3"
                >
                  <div className="flex items-center justify-between mb-3 px-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={stage.tone}>{stage.label}</Badge>
                    </div>
                    <span className="text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400">
                      {items.length}
                    </span>
                  </div>

                  <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-0.5">
                    {items.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400 dark:text-slate-600 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                        Sem candidaturas
                      </div>
                    ) : (
                      items.map((app) => {
                        const candObj = candidates.find(
                          (c) => c.id === app.candidateId,
                        );
                        return (
                          <div
                            key={app.id}
                            className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-xl p-3 shadow-xs space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-[11px] font-mono text-slate-400">
                                  {app.code}
                                </p>
                                <p className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                                  {app.candidateName}
                                </p>
                              </div>
                            </div>

                            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 line-clamp-1">
                              {app.jobTitle}
                            </p>

                            <div className="flex items-center justify-between text-[11px] text-slate-400">
                              <span>
                                {RECRUITMENT_SOURCE_LABELS[app.source] ||
                                  app.source}
                              </span>
                              <span>
                                {String(app.createdAt || "").slice(0, 10)}
                              </span>
                            </div>

                            {app.assignedToName && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                Resp.: {app.assignedToName}
                              </p>
                            )}

                            <div className="pt-2 border-t border-slate-100 dark:border-slate-700/70 flex flex-wrap gap-1.5">
                              {canMovePipeline && (
                                <button
                                  type="button"
                                  onClick={() => openMoveModal(app)}
                                  className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1"
                                  title="Mover etapa"
                                >
                                  <ArrowRightLeft size={12} /> Etapa
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setHistoryApp(app)}
                                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1"
                                title="Histórico da candidatura"
                              >
                                <History size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenNotifyModal({
                                    application: app,
                                    candidate: candObj,
                                    eventKey:
                                      STAGE_EVENT_MAP[app.stage] ||
                                      "candidatura_recebida",
                                  })
                                }
                                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1"
                                title="Notificar candidato"
                              >
                                <Mail size={12} />
                              </button>
                              {canConductInterviews && (
                                <button
                                  type="button"
                                  onClick={() => onScheduleInterview(app)}
                                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1"
                                  title="Agendar entrevista"
                                >
                                  <Calendar size={12} />
                                </button>
                              )}
                              {canManageTests && (
                                <button
                                  type="button"
                                  onClick={() => onApplyTechnicalTest(app)}
                                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1"
                                  title="Aplicar teste técnico"
                                >
                                  <ClipboardCheck size={12} />
                                </button>
                              )}
                              {canConvertEmployee &&
                                candObj &&
                                !app.convertedEmployeeId &&
                                ["proposta", "avaliacao_tecnica", "entrevista"].includes(
                                  app.stage,
                                ) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenAdmissionModal(candObj, app)
                                    }
                                    className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold flex items-center gap-1"
                                    title="Converter em Colaborador / Estagiário"
                                  >
                                    <UserCheck size={12} /> Admitir
                                  </button>
                                )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Table Mode */}
      {viewMode === "table" && (
        <Card className="p-0 overflow-hidden">
          <DenseTable
            columns={[
              {
                header: "Código",
                accessor: (a: JobApplication) => (
                  <span className="font-mono text-xs text-slate-500">
                    {a.code}
                  </span>
                ),
              },
              {
                header: "Candidato",
                accessor: (a: JobApplication) => (
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white text-sm">
                      {a.candidateName}
                    </p>
                    <p className="text-xs text-slate-400">
                      {a.candidateEmail || a.candidatePhone}
                    </p>
                  </div>
                ),
              },
              {
                header: "Vaga",
                accessor: (a: JobApplication) => (
                  <div>
                    <p className="text-sm text-slate-800 dark:text-slate-200">
                      {a.jobTitle}
                    </p>
                    <p className="text-xs text-slate-400">
                      {a.departmentName || "Geral"}
                    </p>
                  </div>
                ),
              },
              {
                header: "Data",
                accessor: (a: JobApplication) => (
                  <span className="text-xs tabular-nums text-slate-600 dark:text-slate-300">
                    {String(a.createdAt || "").slice(0, 10)}
                  </span>
                ),
              },
              {
                header: "Origem",
                accessor: (a: JobApplication) => (
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    {RECRUITMENT_SOURCE_LABELS[a.source] || a.source}
                  </span>
                ),
              },
              {
                header: "Estado",
                accessor: (a: JobApplication) => {
                  const meta = APPLICATION_PIPELINE_STAGES.find(
                    (s) => s.id === a.stage,
                  );
                  return (
                    <Badge variant={meta?.tone || "neutral"}>
                      {meta?.label || a.stage}
                    </Badge>
                  );
                },
              },
              {
                header: "Responsável",
                accessor: (a: JobApplication) => (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {a.assignedToName || "—"}
                  </span>
                ),
              },
              {
                header: "Ações",
                accessor: (a: JobApplication) => {
                  const candObj = candidates.find(
                    (c) => c.id === a.candidateId,
                  );
                  return (
                    <div className="flex items-center gap-1.5">
                      {canMovePipeline && (
                        <button
                          type="button"
                          onClick={() => openMoveModal(a)}
                          className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
                        >
                          Mover
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setHistoryApp(a)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        title="Histórico"
                      >
                        <History size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenNotifyModal({
                            application: a,
                            candidate: candObj,
                            eventKey:
                              STAGE_EVENT_MAP[a.stage] || "candidatura_recebida",
                          })
                        }
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        title="Comunicar"
                      >
                        <Mail size={14} />
                      </button>
                    </div>
                  );
                },
              },
            ]}
            data={filteredApps}
          />
        </Card>
      )}

      {/* Stage Move Modal */}
      {moveTargetApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Movimentar Candidatura
                </h3>
                <p className="text-xs text-slate-500">
                  {moveTargetApp.code} · {moveTargetApp.candidateName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMoveTargetApp(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmMove} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nova Etapa do Pipeline
                </label>
                <select
                  value={moveToStage}
                  onChange={(e) => {
                    const next = e.target.value as ApplicationStage;
                    setMoveToStage(next);
                    setNotifyAfterMove(Boolean(STAGE_EVENT_MAP[next]));
                  }}
                  className="w-full px-3 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                >
                  {APPLICATION_PIPELINE_STAGES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Responsável pela Etapa
                </label>
                <select
                  value={moveAssigneeId}
                  onChange={(e) => setMoveAssigneeId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                >
                  <option value="">Selecionar responsável...</option>
                  {staffUsers.map((u) => (
                    <option key={u.uid || u.id} value={u.uid || u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>

              {moveToStage === "proposta" && (
                <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 space-y-3">
                  <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    Detalhes da Proposta
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Salário Base Proposto (Kz)
                      </label>
                      <input
                        type="number"
                        value={proposalForm.salaryOffered}
                        onChange={(e) =>
                          setProposalForm((p) => ({
                            ...p,
                            salaryOffered: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Início Previsto
                      </label>
                      <input
                        type="date"
                        value={proposalForm.startDate}
                        onChange={(e) =>
                          setProposalForm((p) => ({
                            ...p,
                            startDate: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Regime Contratual
                    </label>
                    <select
                      value={proposalForm.contractType}
                      onChange={(e) =>
                        setProposalForm((p) => ({
                          ...p,
                          contractType: e.target.value as JobContractMode,
                        }))
                      }
                      className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    >
                      <option value="efetivo">Efetivo</option>
                      <option value="tempo_determinado">Tempo Determinado</option>
                      <option value="estagio_academico">Estágio Académico</option>
                      <option value="estagio_profissional">
                        Estágio Profissional
                      </option>
                      <option value="prestacao_servicos">
                        Prestação de Serviços
                      </option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Motivo / Fundamentação{" "}
                  {moveToStage === "nao_selecionada"
                    ? "(Obrigatório)"
                    : "(Opcional)"}
                </label>
                <input
                  type="text"
                  required={moveToStage === "nao_selecionada"}
                  placeholder="Ex.: Perfil alinhado com requisitos técnicos / Sem experiência em eletrónica..."
                  value={moveReason}
                  onChange={(e) => setMoveReason(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Observações Internas
                </label>
                <textarea
                  rows={3}
                  value={moveNotes}
                  onChange={(e) => setMoveNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                />
              </div>

              {STAGE_EVENT_MAP[moveToStage] && (
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyAfterMove}
                    onChange={(e) => setNotifyAfterMove(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Preparar e enviar notificação ao candidato após guardar
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMoveTargetApp(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={moving}
                  className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
                >
                  {moving ? "A guardar..." : "Confirmar Movimentação"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Histórico da Candidatura
                </h3>
                <p className="text-xs text-slate-500">
                  {historyApp.code} · {historyApp.candidateName} ({historyApp.jobTitle})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryApp(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            {historyApp.proposalDetails && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                <p className="font-bold text-slate-800 dark:text-white">
                  Proposta Registada
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  Regime: {historyApp.proposalDetails.contractType || "efetivo"} ·{" "}
                  {historyApp.proposalDetails.salaryOffered
                    ? `${safeFmt(historyApp.proposalDetails.salaryOffered)} Kz`
                    : "Valor a definir"}{" "}
                  · Início: {historyApp.proposalDetails.startDate || "—"}
                </p>
              </div>
            )}

            <div className="space-y-3">
              {(historyApp.history || []).length === 0 ? (
                <p className="text-xs text-slate-400">
                  Sem movimentações registadas.
                </p>
              ) : (
                [...(historyApp.history || [])]
                  .reverse()
                  .map((h) => (
                    <div
                      key={h.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800 dark:text-white">
                          {h.fromStage ? `${h.fromStage} → ` : ""}
                          {APPLICATION_PIPELINE_STAGES.find(
                            (s) => s.id === h.toStage,
                          )?.label || h.toStage}
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {new Date(h.changedAt).toLocaleString("pt-PT")}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Responsável: {h.changedByName}
                      </p>
                      {h.reason && (
                        <p className="text-xs text-slate-700 dark:text-slate-300">
                          Motivo: {h.reason}
                        </p>
                      )}
                      {h.notes && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                          {h.notes}
                        </p>
                      )}
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
