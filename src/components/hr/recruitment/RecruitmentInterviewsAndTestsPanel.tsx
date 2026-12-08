import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Edit3,
  MapPin,
  Plus,
  RefreshCw,
  Sparkles,
  Star,
  Video,
  X,
  XCircle,
} from "lucide-react";
import { collection, doc } from "firebase/firestore";
import {
  syncAddDoc as addDoc,
  syncSetDoc as setDoc,
  syncUpdateDoc as updateDoc,
} from "../../../lib/syncOperations";
import { auth, db } from "../../../firebase";
import { Card } from "../../../ui/Card";
import { Badge } from "../../../ui/Badge";
import { DenseTable } from "../../../ui/DenseTable";
import type {
  AppUser,
  Candidate,
  Employee,
  InterviewEvaluation,
  InterviewRecord,
  JobApplication,
  JobPosting,
  RecruitmentNotificationEventKey,
  TechnicalAssessment,
  TechnicalTestArea,
  TechnicalTestCriterion,
  TechnicalTestTemplate,
  UserRole,
} from "../../../types";
import {
  computeInterviewAverageScore,
  computeTechnicalAssessmentTotals,
  DEFAULT_TECHNICAL_TEST_TEMPLATES,
  TECHNICAL_AREA_LABELS,
} from "../../../lib/recruitmentUtils";
import { canEvaluateAssignedInterview } from "../../../utils/rbac";

interface RecruitmentInterviewsAndTestsPanelProps {
  interviews: InterviewRecord[];
  assessments: TechnicalAssessment[];
  templates: TechnicalTestTemplate[];
  applications: JobApplication[];
  candidates: Candidate[];
  jobs: JobPosting[];
  employees: Employee[];
  users: AppUser[];
  branchId?: string | null;
  currentUserId: string;
  currentUserName: string;
  currentUserRole?: UserRole | string;
  canConductInterviews: boolean;
  canManageTests: boolean;
  preselectedApplication?: JobApplication | null;
  preselectedAction?: "interview" | "test" | null;
  onClearPreselected?: () => void;
  onLogAudit: (
    entityType: any,
    entityId: string,
    action: string,
    details?: string,
  ) => Promise<void>;
  onOpenNotifyModal: (params: {
    application?: JobApplication;
    candidate?: Candidate;
    eventKey?: RecruitmentNotificationEventKey;
    extraVars?: Record<string, string>;
  }) => void;
  showToast?: (
    msg: string,
    type?: "success" | "error" | "warning" | "info",
  ) => void;
}

const INTERVIEW_STATUS_META: Record<
  InterviewRecord["status"],
  { label: string; variant: "neutral" | "info" | "warning" | "success" | "error" }
> = {
  agendada: { label: "Agendada", variant: "info" },
  confirmada: { label: "Confirmada", variant: "success" },
  reagendada: { label: "Reagendada", variant: "warning" },
  realizada: { label: "Realizada", variant: "success" },
  cancelada: { label: "Cancelada", variant: "error" },
  falta_candidato: { label: "Falta do Candidato", variant: "error" },
};

const EVALUATION_CRITERIA: Array<{
  key: keyof Pick<
    InterviewEvaluation,
    | "technicalKnowledge"
    | "experience"
    | "communication"
    | "problemSolving"
    | "responsibility"
    | "organization"
    | "learningAbility"
    | "jobFit"
  >;
  label: string;
}> = [
  { key: "technicalKnowledge", label: "Conhecimentos Técnicos" },
  { key: "experience", label: "Experiência Prática" },
  { key: "communication", label: "Comunicação" },
  { key: "problemSolving", label: "Resolução de Problemas" },
  { key: "responsibility", label: "Responsabilidade" },
  { key: "organization", label: "Organização" },
  { key: "learningAbility", label: "Capacidade de Aprendizagem" },
  { key: "jobFit", label: "Adequação aos Requisitos da Vaga" },
];

export const RecruitmentInterviewsAndTestsPanel: React.FC<
  RecruitmentInterviewsAndTestsPanelProps
> = ({
  interviews,
  assessments,
  templates,
  applications,
  candidates,
  jobs,
  users,
  branchId,
  currentUserId,
  currentUserName,
  currentUserRole,
  canConductInterviews,
  canManageTests,
  preselectedApplication,
  preselectedAction,
  onClearPreselected,
  onLogAudit,
  onOpenNotifyModal,
  showToast,
}) => {
  const [innerTab, setInnerTab] = useState<"interviews" | "tests">(
    preselectedAction === "test" ? "tests" : "interviews",
  );
  const [interviewFilter, setInterviewFilter] = useState("all");

  // Schedule Interview Modal
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    applicationId: "",
    scheduledDate: new Date().toISOString().slice(0, 10),
    scheduledTime: "10:00",
    durationMinutes: 45,
    modality: "presencial" as InterviewRecord["modality"],
    locationOrLink: "Sede Ama Tec — Luanda",
    interviewerId: currentUserId,
    notes: "",
  });

  // Reschedule / Cancel Modal
  const [rescheduleTarget, setRescheduleTarget] =
    useState<InterviewRecord | null>(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    scheduledDate: "",
    scheduledTime: "",
    reason: "",
  });
  const [cancelTarget, setCancelTarget] = useState<InterviewRecord | null>(
    null,
  );
  const [cancelReason, setCancelReason] = useState("");

  // Interview Evaluation Modal
  const [evalTarget, setEvalTarget] = useState<InterviewRecord | null>(null);
  const [evalForm, setEvalForm] = useState({
    technicalKnowledge: 4,
    experience: 4,
    communication: 4,
    problemSolving: 4,
    responsibility: 4,
    organization: 4,
    learningAbility: 4,
    jobFit: 4,
    recommendation: "recomendar" as InterviewEvaluation["recommendation"],
    strengths: "",
    concerns: "",
    justification: "",
  });
  const [aiQuestions, setAiQuestions] = useState<string[]>([]);
  const [loadingAiQuestions, setLoadingAiQuestions] = useState(false);

  // Technical Assessment & Template Modals
  const [showApplyTestModal, setShowApplyTestModal] = useState(false);
  const [editingAssessment, setEditingAssessment] =
    useState<TechnicalAssessment | null>(null);
  const [testForm, setTestForm] = useState({
    applicationId: "",
    templateId: "tpl_eletronica",
    evaluatorId: currentUserId,
    appliedAt: new Date().toISOString().slice(0, 10),
    status: "avaliado" as TechnicalAssessment["status"],
    safetyCompliance: true,
    practicalObservations: "",
    decisionJustification: "",
    scores: [] as TechnicalAssessment["scores"],
  });

  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [tplForm, setTplForm] = useState({
    name: "",
    area: "eletronica" as TechnicalTestArea,
    description: "",
    durationMinutes: 60,
    passingPercentage: 65,
    criteriaText:
      "Diagnóstico prático|20|1.2\nSegurança operacional|20|1.2\nQualidade de execução|20|1",
  });

  const [saving, setSaving] = useState(false);

  const mergedTemplates = useMemo(() => {
    const map = new Map<string, TechnicalTestTemplate>();
    DEFAULT_TECHNICAL_TEST_TEMPLATES.forEach((t) => map.set(t.id, t));
    templates.forEach((t) => map.set(t.id, t));
    return Array.from(map.values()).filter((t) => t.active !== false);
  }, [templates]);

  const activeUsers = useMemo(
    () => users.filter((u) => u.status === "active"),
    [users],
  );

  // Preselection triggered from Pipeline
  useEffect(() => {
    if (!preselectedApplication || !preselectedAction) return;
    if (preselectedAction === "interview") {
      setInnerTab("interviews");
      setScheduleForm((p) => ({
        ...p,
        applicationId: preselectedApplication.id,
        interviewerId:
          preselectedApplication.assignedToId || currentUserId || "",
      }));
      setShowScheduleModal(true);
    } else if (preselectedAction === "test") {
      setInnerTab("tests");
      const matchedJob = jobs.find(
        (j) => j.id === preselectedApplication.jobPostingId,
      );
      const areaTpl =
        mergedTemplates.find((t) => t.area === matchedJob?.area) ||
        mergedTemplates[0];
      setEditingAssessment(null);
      setTestForm({
        applicationId: preselectedApplication.id,
        templateId: areaTpl?.id || "tpl_eletronica",
        evaluatorId: currentUserId,
        appliedAt: new Date().toISOString().slice(0, 10),
        status: "avaliado",
        safetyCompliance: true,
        practicalObservations: "",
        decisionJustification: "",
        scores: (areaTpl?.criteria || []).map((c) => ({
          criterionId: c.id,
          label: c.label,
          score: Math.round(c.maxScore * 0.7),
          maxScore: c.maxScore,
          notes: "",
        })),
      });
      setShowApplyTestModal(true);
    }
    onClearPreselected?.();
  }, [
    preselectedApplication,
    preselectedAction,
    currentUserId,
    jobs,
    mergedTemplates,
    onClearPreselected,
  ]);

  const filteredInterviews = useMemo(() => {
    return [...interviews]
      .filter((i) => interviewFilter === "all" || i.status === interviewFilter)
      .sort((a, b) =>
        String(a.scheduledAt || "").localeCompare(String(b.scheduledAt || "")),
      );
  }, [interviews, interviewFilter]);

  const handleTemplateSelectChange = (tplId: string) => {
    const tpl = mergedTemplates.find((t) => t.id === tplId);
    setTestForm((p) => ({
      ...p,
      templateId: tplId,
      scores: (tpl?.criteria || []).map((c) => ({
        criterionId: c.id,
        label: c.label,
        score: Math.round(c.maxScore * 0.7),
        maxScore: c.maxScore,
        notes: "",
      })),
    }));
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const app = applications.find((a) => a.id === scheduleForm.applicationId);
    if (!app) {
      showToast?.("Selecione uma candidatura.", "warning");
      return;
    }
    const interviewer =
      activeUsers.find(
        (u) =>
          u.uid === scheduleForm.interviewerId ||
          u.id === scheduleForm.interviewerId,
      ) || null;
    const scheduledIso = `${scheduleForm.scheduledDate}T${scheduleForm.scheduledTime}:00`;
    const nowIso = new Date().toISOString();

    setSaving(true);
    try {
      const ref = await addDoc(collection(db, "interviews"), {
        companyId: "amatec",
        branchId: branchId || null,
        applicationId: app.id,
        candidateId: app.candidateId,
        candidateName: app.candidateName,
        jobPostingId: app.jobPostingId || null,
        jobTitle: app.jobTitle,
        departmentName: app.departmentName || "Geral",
        scheduledAt: scheduledIso,
        durationMinutes: Number(scheduleForm.durationMinutes) || 45,
        modality: scheduleForm.modality,
        locationOrLink: scheduleForm.locationOrLink.trim(),
        interviewerId: interviewer?.uid || interviewer?.id || currentUserId,
        interviewerName: interviewer?.name || currentUserName,
        status: "agendada",
        notes: scheduleForm.notes.trim() || null,
        rescheduleHistory: [],
        createdBy: currentUserId,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      await onLogAudit(
        "interview",
        ref.id,
        "interview_scheduled",
        `Entrevista para ${app.candidateName} (${app.jobTitle}) em ${scheduleForm.scheduledDate} ${scheduleForm.scheduledTime}`,
      );

      showToast?.("Entrevista agendada com sucesso.", "success");
      setShowScheduleModal(false);

      const candObj = candidates.find((c) => c.id === app.candidateId);
      onOpenNotifyModal({
        application: app,
        candidate: candObj,
        eventKey: "convite_entrevista",
        extraVars: {
          data: scheduleForm.scheduledDate,
          hora: scheduleForm.scheduledTime,
          local: scheduleForm.locationOrLink.trim(),
        },
      });
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao agendar entrevista.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleForm.reason.trim()) return;
    const newAt = `${rescheduleForm.scheduledDate}T${rescheduleForm.scheduledTime}:00`;
    const nowIso = new Date().toISOString();
    setSaving(true);
    try {
      const nextHistory = [
        ...(rescheduleTarget.rescheduleHistory || []),
        {
          previousAt: rescheduleTarget.scheduledAt,
          newAt,
          reason: rescheduleForm.reason.trim(),
          by: currentUserName,
          at: nowIso,
        },
      ];
      await updateDoc(doc(db, "interviews", rescheduleTarget.id), {
        scheduledAt: newAt,
        status: "reagendada",
        rescheduleHistory: nextHistory,
        updatedAt: nowIso,
      });
      await onLogAudit(
        "interview",
        rescheduleTarget.id,
        "interview_rescheduled",
        `Reagendada para ${rescheduleForm.scheduledDate} ${rescheduleForm.scheduledTime}: ${rescheduleForm.reason.trim()}`,
      );
      showToast?.("Entrevista reagendada.", "success");
      setRescheduleTarget(null);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao reagendar entrevista.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget || !cancelReason.trim()) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, "interviews", cancelTarget.id), {
        status: "cancelada",
        cancelReason: cancelReason.trim(),
        updatedAt: new Date().toISOString(),
      });
      await onLogAudit(
        "interview",
        cancelTarget.id,
        "interview_cancelled",
        `Cancelada: ${cancelReason.trim()}`,
      );
      showToast?.("Entrevista cancelada.", "info");
      setCancelTarget(null);
      setCancelReason("");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao cancelar entrevista.", "error");
    } finally {
      setSaving(false);
    }
  };

  const openEvalModal = (interview: InterviewRecord) => {
    setEvalTarget(interview);
    setAiQuestions([]);
    if (interview.evaluation) {
      setEvalForm({
        technicalKnowledge: interview.evaluation.technicalKnowledge,
        experience: interview.evaluation.experience,
        communication: interview.evaluation.communication,
        problemSolving: interview.evaluation.problemSolving,
        responsibility: interview.evaluation.responsibility,
        organization: interview.evaluation.organization,
        learningAbility: interview.evaluation.learningAbility,
        jobFit: interview.evaluation.jobFit,
        recommendation: interview.evaluation.recommendation,
        strengths: interview.evaluation.strengths || "",
        concerns: interview.evaluation.concerns || "",
        justification: interview.evaluation.justification || "",
      });
    } else {
      setEvalForm({
        technicalKnowledge: 4,
        experience: 4,
        communication: 4,
        problemSolving: 4,
        responsibility: 4,
        organization: 4,
        learningAbility: 4,
        jobFit: 4,
        recommendation: "recomendar",
        strengths: "",
        concerns: "",
        justification: "",
      });
    }
  };

  const handleGenerateAiQuestions = async () => {
    if (!evalTarget) return;
    setLoadingAiQuestions(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const job = jobs.find((j) => j.id === evalTarget.jobPostingId);
      const res = await fetch("/api/ai/insights", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          type: "recruitment_interview_questions",
          data: {
            jobTitle: evalTarget.jobTitle,
            area: job?.area || evalTarget.departmentName,
            requirementsMandatory: job?.requirementsMandatory || [],
            candidateName: evalTarget.candidateName,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Erro ao sugerir perguntas.");
      const lines = String(json?.insights || "")
        .split(/\n+/)
        .map((l) => l.replace(/^\s*[-*\d.)]+\s*/, "").trim())
        .filter((l) => l.length > 8)
        .slice(0, 8);
      setAiQuestions(lines);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao consultar IA.", "error");
    } finally {
      setLoadingAiQuestions(false);
    }
  };

  const handleEvalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evalTarget) return;
    if (!evalForm.justification.trim()) {
      showToast?.(
        "A decisão humana requer justificação registada.",
        "warning",
      );
      return;
    }

    const averageScore = computeInterviewAverageScore(evalForm);
    const nowIso = new Date().toISOString();
    const evaluation: InterviewEvaluation = {
      technicalKnowledge: evalForm.technicalKnowledge,
      experience: evalForm.experience,
      communication: evalForm.communication,
      problemSolving: evalForm.problemSolving,
      responsibility: evalForm.responsibility,
      organization: evalForm.organization,
      learningAbility: evalForm.learningAbility,
      jobFit: evalForm.jobFit,
      averageScore,
      recommendation: evalForm.recommendation,
      decisionById: currentUserId,
      decisionByName: currentUserName,
      decisionAt: nowIso,
      justification: evalForm.justification.trim(),
      strengths: evalForm.strengths.trim() || undefined,
      concerns: evalForm.concerns.trim() || undefined,
    };

    setSaving(true);
    try {
      await updateDoc(doc(db, "interviews", evalTarget.id), {
        status: "realizada",
        evaluation,
        updatedAt: nowIso,
      });
      await onLogAudit(
        "interview",
        evalTarget.id,
        "interview_evaluated",
        `Avaliação humana registada por ${currentUserName}: média ${averageScore}/5 (${evalForm.recommendation})`,
      );
      showToast?.("Avaliação da entrevista registada.", "success");
      setEvalTarget(null);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar avaliação.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleTestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const app = applications.find((a) => a.id === testForm.applicationId);
    const tpl = mergedTemplates.find((t) => t.id === testForm.templateId);
    if (!app || !tpl) {
      showToast?.("Selecione candidatura e modelo de teste.", "warning");
      return;
    }
    if (!testForm.decisionJustification.trim()) {
      showToast?.("Registe a fundamentação da avaliação técnica.", "warning");
      return;
    }

    const totals = computeTechnicalAssessmentTotals(
      testForm.scores,
      tpl.passingPercentage,
    );
    const evaluator =
      activeUsers.find(
        (u) => u.uid === testForm.evaluatorId || u.id === testForm.evaluatorId,
      ) || null;
    const nowIso = new Date().toISOString();

    setSaving(true);
    try {
      const payload = {
        companyId: "amatec",
        applicationId: app.id,
        candidateId: app.candidateId,
        candidateName: app.candidateName,
        jobPostingId: app.jobPostingId || null,
        jobTitle: app.jobTitle,
        templateId: tpl.id,
        templateName: tpl.name,
        area: tpl.area,
        evaluatorId: evaluator?.uid || evaluator?.id || currentUserId,
        evaluatorName: evaluator?.name || currentUserName,
        appliedAt: testForm.appliedAt,
        status: testForm.status,
        scores: testForm.scores,
        totalScore: totals.totalScore,
        maxPossibleScore: totals.maxPossibleScore,
        percentage: totals.percentage,
        passed: totals.passed,
        practicalObservations: testForm.practicalObservations.trim() || null,
        safetyCompliance: testForm.safetyCompliance,
        decisionJustification: testForm.decisionJustification.trim(),
        updatedAt: nowIso,
      };

      if (editingAssessment) {
        await updateDoc(
          doc(db, "technical_assessments", editingAssessment.id),
          payload,
        );
        await onLogAudit(
          "technical_assessment",
          editingAssessment.id,
          "assessment_updated",
          `${app.candidateName}: ${totals.percentage}% (${totals.passed ? "Aprovado" : "Não aprovado"})`,
        );
      } else {
        const ref = await addDoc(collection(db, "technical_assessments"), {
          ...payload,
          createdAt: nowIso,
        });
        await onLogAudit(
          "technical_assessment",
          ref.id,
          "assessment_created",
          `${app.candidateName} (${tpl.name}): ${totals.percentage}%`,
        );
      }

      showToast?.("Avaliação técnica guardada.", "success");
      setShowApplyTestModal(false);
      setEditingAssessment(null);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar avaliação técnica.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplForm.name.trim()) return;
    const criteria: TechnicalTestCriterion[] = tplForm.criteriaText
      .split("\n")
      .map((line, i) => {
        const [label, maxStr, weightStr] = line.split("|").map((s) => s.trim());
        if (!label) return null;
        return {
          id: `crit_${i + 1}`,
          label,
          maxScore: Number(maxStr) || 20,
          weight: Number(weightStr) || 1,
        };
      })
      .filter((x): x is TechnicalTestCriterion => Boolean(x));

    if (criteria.length === 0) {
      showToast?.("Adicione pelo menos 1 critério ao modelo.", "warning");
      return;
    }

    setSaving(true);
    const nowIso = new Date().toISOString();
    try {
      const id = `tpl_custom_${Date.now()}`;
      await setDoc(doc(db, "technical_test_templates", id), {
        id,
        companyId: "amatec",
        name: tplForm.name.trim(),
        area: tplForm.area,
        description: tplForm.description.trim(),
        durationMinutes: Number(tplForm.durationMinutes) || 60,
        passingPercentage: Number(tplForm.passingPercentage) || 65,
        criteria,
        isDefault: false,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      showToast?.("Modelo de teste técnico criado.", "success");
      setShowTemplateModal(false);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar modelo.", "error");
    } finally {
      setSaving(false);
    }
  };

  const liveEvalAvg = computeInterviewAverageScore(evalForm);

  return (
    <div className="space-y-5">
      {/* Subheader */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 w-fit">
          <button
            type="button"
            onClick={() => setInnerTab("interviews")}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              innerTab === "interviews"
                ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <Calendar size={14} /> Entrevistas ({interviews.length})
          </button>
          <button
            type="button"
            onClick={() => setInnerTab("tests")}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              innerTab === "tests"
                ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <ClipboardCheck size={14} /> Testes Técnicos ({assessments.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {innerTab === "interviews" && canConductInterviews && (
            <button
              type="button"
              onClick={() => {
                setScheduleForm({
                  applicationId: applications[0]?.id || "",
                  scheduledDate: new Date().toISOString().slice(0, 10),
                  scheduledTime: "10:00",
                  durationMinutes: 45,
                  modality: "presencial",
                  locationOrLink: "Sede Ama Tec — Luanda",
                  interviewerId: currentUserId,
                  notes: "",
                });
                setShowScheduleModal(true);
              }}
              className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90"
            >
              <Plus size={14} /> Agendar Entrevista
            </button>
          )}
          {innerTab === "tests" && canManageTests && (
            <>
              <button
                type="button"
                onClick={() => setShowTemplateModal(true)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                + Novo Modelo
              </button>
              <button
                type="button"
                onClick={() => {
                  const firstTpl = mergedTemplates[0];
                  setEditingAssessment(null);
                  setTestForm({
                    applicationId: applications[0]?.id || "",
                    templateId: firstTpl?.id || "tpl_eletronica",
                    evaluatorId: currentUserId,
                    appliedAt: new Date().toISOString().slice(0, 10),
                    status: "avaliado",
                    safetyCompliance: true,
                    practicalObservations: "",
                    decisionJustification: "",
                    scores: (firstTpl?.criteria || []).map((c) => ({
                      criterionId: c.id,
                      label: c.label,
                      score: Math.round(c.maxScore * 0.7),
                      maxScore: c.maxScore,
                      notes: "",
                    })),
                  });
                  setShowApplyTestModal(true);
                }}
                className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90"
              >
                <Plus size={14} /> Aplicar Avaliação Técnica
              </button>
            </>
          )}
        </div>
      </div>

      {/* INTERVIEWS VIEW */}
      {innerTab === "interviews" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: "all", label: "Todas" },
              { id: "agendada", label: "Agendadas" },
              { id: "reagendada", label: "Reagendadas" },
              { id: "realizada", label: "Realizadas" },
              { id: "cancelada", label: "Canceladas" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setInterviewFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  interviewFilter === f.id
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <Card className="p-0 overflow-hidden">
            <DenseTable
              columns={[
                {
                  header: "Data & Hora",
                  accessor: (i: InterviewRecord) => (
                    <div className="text-xs">
                      <p className="font-bold text-slate-900 dark:text-white tabular-nums">
                        {String(i.scheduledAt || "").slice(0, 10)} ·{" "}
                        {String(i.scheduledAt || "").slice(11, 16)}
                      </p>
                      <p className="text-slate-400 flex items-center gap-1 mt-0.5">
                        <Clock size={11} /> {i.durationMinutes} min · {i.modality}
                      </p>
                    </div>
                  ),
                },
                {
                  header: "Candidato / Vaga",
                  accessor: (i: InterviewRecord) => (
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {i.candidateName}
                      </p>
                      <p className="text-xs text-slate-400">{i.jobTitle}</p>
                    </div>
                  ),
                },
                {
                  header: "Local / Link",
                  accessor: (i: InterviewRecord) => (
                    <span className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1">
                      {i.modality === "online" ? (
                        <Video size={12} />
                      ) : (
                        <MapPin size={12} />
                      )}
                      {i.locationOrLink || "—"}
                    </span>
                  ),
                },
                {
                  header: "Entrevistador",
                  accessor: (i: InterviewRecord) => (
                    <span className="text-xs text-slate-600 dark:text-slate-300">
                      {i.interviewerName}
                    </span>
                  ),
                },
                {
                  header: "Estado",
                  accessor: (i: InterviewRecord) => {
                    const m = INTERVIEW_STATUS_META[i.status];
                    return (
                      <div className="space-y-1">
                        <Badge variant={m?.variant || "neutral"}>
                          {m?.label || i.status}
                        </Badge>
                        {i.evaluation && (
                          <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 tabular-nums">
                            <Star size={11} className="text-amber-500" />
                            {i.evaluation.averageScore}/5 ·{" "}
                            {i.evaluation.recommendation === "recomendar"
                              ? "Recomendar"
                              : i.evaluation.recommendation === "reserva"
                                ? "Reserva"
                                : "Não Recomendar"}
                          </p>
                        )}
                      </div>
                    );
                  },
                },
                {
                  header: "Ações",
                  accessor: (i: InterviewRecord) => {
                    const canEval = canEvaluateAssignedInterview(
                      {
                        id: currentUserId,
                        uid: currentUserId,
                        name: currentUserName,
                        email: "",
                        status: "active",
                        createdAt: "",
                        updatedAt: "",
                        role: (currentUserRole || "tecnico") as UserRole,
                      },
                      i.interviewerId,
                    );
                    return (
                      <div className="flex flex-wrap gap-1.5">
                        {canEval && i.status !== "cancelada" && (
                          <button
                            type="button"
                            onClick={() => openEvalModal(i)}
                            className="px-2.5 py-1 rounded-lg bg-brand-accent/10 text-brand-accent text-xs font-bold hover:bg-brand-accent/20"
                          >
                            {i.evaluation ? "Ver/Editar Avaliação" : "Avaliar"}
                          </button>
                        )}
                        {canConductInterviews &&
                          ["agendada", "confirmada", "reagendada"].includes(
                            i.status,
                          ) && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setRescheduleTarget(i);
                                  setRescheduleForm({
                                    scheduledDate: String(
                                      i.scheduledAt || "",
                                    ).slice(0, 10),
                                    scheduledTime:
                                      String(i.scheduledAt || "").slice(
                                        11,
                                        16,
                                      ) || "10:00",
                                    reason: "",
                                  });
                                }}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                                title="Reagendar"
                              >
                                <RefreshCw size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setCancelTarget(i)}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                title="Cancelar"
                              >
                                <XCircle size={13} />
                              </button>
                            </>
                          )}
                      </div>
                    );
                  },
                },
              ]}
              data={filteredInterviews}
            />
          </Card>
        </div>
      )}

      {/* TECHNICAL ASSESSMENTS VIEW */}
      {innerTab === "tests" && (
        <div className="space-y-5">
          {/* Templates Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {mergedTemplates.map((tpl) => (
              <Card key={tpl.id} className="p-4 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-accent">
                  {TECHNICAL_AREA_LABELS[tpl.area] || tpl.area}
                </p>
                <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                  {tpl.name}
                </p>
                <p className="text-[11px] text-slate-500">
                  {tpl.criteria.length} critérios · Mín.{" "}
                  {tpl.passingPercentage}% · {tpl.durationMinutes} min
                </p>
              </Card>
            ))}
          </div>

          <Card className="p-0 overflow-hidden">
            <DenseTable
              columns={[
                {
                  header: "Candidato",
                  accessor: (t: TechnicalAssessment) => (
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {t.candidateName}
                      </p>
                      <p className="text-xs text-slate-400">{t.jobTitle}</p>
                    </div>
                  ),
                },
                {
                  header: "Área & Modelo",
                  accessor: (t: TechnicalAssessment) => (
                    <div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {t.templateName}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {TECHNICAL_AREA_LABELS[t.area] || t.area}
                      </p>
                    </div>
                  ),
                },
                {
                  header: "Pontuação",
                  accessor: (t: TechnicalAssessment) => (
                    <div className="text-xs tabular-nums">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {t.percentage}%
                      </span>{" "}
                      <span className="text-slate-400">
                        ({t.totalScore}/{t.maxPossibleScore})
                      </span>
                    </div>
                  ),
                },
                {
                  header: "Resultado",
                  accessor: (t: TechnicalAssessment) => (
                    <Badge variant={t.passed ? "success" : "error"}>
                      {t.passed ? "Aprovado" : "Abaixo do Mínimo"}
                    </Badge>
                  ),
                },
                {
                  header: "Avaliador / Data",
                  accessor: (t: TechnicalAssessment) => (
                    <div className="text-xs text-slate-500">
                      <p>{t.evaluatorName}</p>
                      <p className="text-[11px] text-slate-400">{t.appliedAt}</p>
                    </div>
                  ),
                },
                {
                  header: "Ações",
                  accessor: (t: TechnicalAssessment) => (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAssessment(t);
                        setTestForm({
                          applicationId: t.applicationId,
                          templateId: t.templateId,
                          evaluatorId: t.evaluatorId,
                          appliedAt: t.appliedAt,
                          status: t.status,
                          safetyCompliance: Boolean(t.safetyCompliance),
                          practicalObservations: t.practicalObservations || "",
                          decisionJustification: t.decisionJustification || "",
                          scores: t.scores,
                        });
                        setShowApplyTestModal(true);
                      }}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Edit3 size={13} />
                    </button>
                  ),
                },
              ]}
              data={assessments}
            />
          </Card>
        </div>
      )}

      {/* Modal Agendar Entrevista */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Agendar Entrevista
              </h3>
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleScheduleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Candidatura
                </label>
                <select
                  required
                  value={scheduleForm.applicationId}
                  onChange={(e) =>
                    setScheduleForm((p) => ({
                      ...p,
                      applicationId: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <option value="">Selecionar candidatura...</option>
                  {applications.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} · {a.candidateName} ({a.jobTitle})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Data
                  </label>
                  <input
                    type="date"
                    required
                    value={scheduleForm.scheduledDate}
                    onChange={(e) =>
                      setScheduleForm((p) => ({
                        ...p,
                        scheduledDate: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Hora
                  </label>
                  <input
                    type="time"
                    required
                    value={scheduleForm.scheduledTime}
                    onChange={(e) =>
                      setScheduleForm((p) => ({
                        ...p,
                        scheduledTime: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Duração (min)
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={180}
                    value={scheduleForm.durationMinutes}
                    onChange={(e) =>
                      setScheduleForm((p) => ({
                        ...p,
                        durationMinutes: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Modalidade
                  </label>
                  <select
                    value={scheduleForm.modality}
                    onChange={(e) =>
                      setScheduleForm((p) => ({
                        ...p,
                        modality: e.target.value as InterviewRecord["modality"],
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="presencial">Presencial</option>
                    <option value="online">Online (Vídeo)</option>
                    <option value="telefonica">Telefónica</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Entrevistador
                  </label>
                  <select
                    value={scheduleForm.interviewerId}
                    onChange={(e) =>
                      setScheduleForm((p) => ({
                        ...p,
                        interviewerId: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    {activeUsers.map((u) => (
                      <option key={u.uid || u.id} value={u.uid || u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Local ou Link da Reunião
                </label>
                <input
                  type="text"
                  required
                  value={scheduleForm.locationOrLink}
                  onChange={(e) =>
                    setScheduleForm((p) => ({
                      ...p,
                      locationOrLink: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Notas de Preparação
                </label>
                <textarea
                  rows={2}
                  value={scheduleForm.notes}
                  onChange={(e) =>
                    setScheduleForm((p) => ({ ...p, notes: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold disabled:opacity-50"
                >
                  {saving ? "A guardar..." : "Agendar & Notificar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reagendar */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Reagendar Entrevista — {rescheduleTarget.candidateName}
            </h3>
            <form onSubmit={handleRescheduleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  value={rescheduleForm.scheduledDate}
                  onChange={(e) =>
                    setRescheduleForm((p) => ({
                      ...p,
                      scheduledDate: e.target.value,
                    }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
                <input
                  type="time"
                  required
                  value={rescheduleForm.scheduledTime}
                  onChange={(e) =>
                    setRescheduleForm((p) => ({
                      ...p,
                      scheduledTime: e.target.value,
                    }))
                  }
                  className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Motivo do reagendamento..."
                value={rescheduleForm.reason}
                onChange={(e) =>
                  setRescheduleForm((p) => ({ ...p, reason: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Fechar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold"
                >
                  Confirmar Reagendamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cancelar */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Cancelar Entrevista — {cancelTarget.candidateName}
            </h3>
            <form onSubmit={handleCancelSubmit} className="space-y-3">
              <textarea
                required
                rows={3}
                placeholder="Motivo do cancelamento..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
                >
                  Confirmar Cancelamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ficha de Avaliação Estruturada (8 critérios) */}
      {evalTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-2xl p-6 space-y-4 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Avaliação da Entrevista — {evalTarget.candidateName}
                </h3>
                <p className="text-xs text-slate-500">
                  {evalTarget.jobTitle} · Média atual:{" "}
                  <strong className="text-slate-900 dark:text-white tabular-nums">
                    {liveEvalAvg}/5
                  </strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleGenerateAiQuestions}
                  disabled={loadingAiQuestions}
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Sparkles size={13} />{" "}
                  {loadingAiQuestions ? "A gerar..." : "Sugerir Perguntas IA"}
                </button>
                <button
                  type="button"
                  onClick={() => setEvalTarget(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {aiQuestions.length > 0 && (
              <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/50 space-y-1.5">
                <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                  Roteiro Sugerido (Apoio ao Entrevistador)
                </p>
                <ul className="list-disc pl-4 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                  {aiQuestions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
              </div>
            )}

            <form onSubmit={handleEvalSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {EVALUATION_CRITERIA.map((c) => (
                  <div
                    key={c.key}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-3"
                  >
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {c.label}
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((score) => (
                        <button
                          key={score}
                          type="button"
                          onClick={() =>
                            setEvalForm((p) => ({ ...p, [c.key]: score }))
                          }
                          className={`w-7 h-7 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                            evalForm[c.key] === score
                              ? "bg-brand-accent text-white"
                              : "bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          {score}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Pontos Fortes
                  </label>
                  <textarea
                    rows={2}
                    value={evalForm.strengths}
                    onChange={(e) =>
                      setEvalForm((p) => ({ ...p, strengths: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Pontos de Atenção / Lacunas
                  </label>
                  <textarea
                    rows={2}
                    value={evalForm.concerns}
                    onChange={(e) =>
                      setEvalForm((p) => ({ ...p, concerns: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Recomendação Final (Decisão Humana)
                </label>
                <select
                  value={evalForm.recommendation}
                  onChange={(e) =>
                    setEvalForm((p) => ({
                      ...p,
                      recommendation: e.target
                        .value as InterviewEvaluation["recommendation"],
                    }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <option value="recomendar">Recomendar para Próxima Fase</option>
                  <option value="reserva">Banco de Talentos / Reserva</option>
                  <option value="nao_recomendar">Não Recomendar</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Justificação Fundamentada da Decisão (Obrigatório)
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Fundamente a decisão tomada com base nos critérios avaliados..."
                  value={evalForm.justification}
                  onChange={(e) =>
                    setEvalForm((p) => ({
                      ...p,
                      justification: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-[11px] text-slate-400">
                  Responsável: {currentUserName}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEvalTarget(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <CheckCircle2 size={14} /> Registar Avaliação
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Aplicar / Editar Avaliação Técnica */}
      {showApplyTestModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-2xl p-6 space-y-4 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingAssessment
                  ? "Editar Avaliação Técnica"
                  : "Aplicar Avaliação Técnica Especializada"}
              </h3>
              <button
                type="button"
                onClick={() => setShowApplyTestModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleTestSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Candidatura
                  </label>
                  <select
                    required
                    disabled={Boolean(editingAssessment)}
                    value={testForm.applicationId}
                    onChange={(e) =>
                      setTestForm((p) => ({
                        ...p,
                        applicationId: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="">Selecionar candidatura...</option>
                    {applications.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} · {a.candidateName} ({a.jobTitle})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Modelo de Teste por Área
                  </label>
                  <select
                    disabled={Boolean(editingAssessment)}
                    value={testForm.templateId}
                    onChange={(e) => handleTemplateSelectChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    {mergedTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Data da Prova
                  </label>
                  <input
                    type="date"
                    value={testForm.appliedAt}
                    onChange={(e) =>
                      setTestForm((p) => ({ ...p, appliedAt: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Avaliador Técnico
                  </label>
                  <select
                    value={testForm.evaluatorId}
                    onChange={(e) =>
                      setTestForm((p) => ({
                        ...p,
                        evaluatorId: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    {activeUsers.map((u) => (
                      <option key={u.uid || u.id} value={u.uid || u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Pontuação por Critério
                </p>
                {testForm.scores.map((sc, idx) => (
                  <div
                    key={sc.criterionId}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {sc.label} (máx. {sc.maxScore})
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={sc.maxScore}
                        step={0.5}
                        value={sc.score}
                        onChange={(e) => {
                          const val = Math.min(
                            sc.maxScore,
                            Math.max(0, Number(e.target.value) || 0),
                          );
                          setTestForm((p) => ({
                            ...p,
                            scores: p.scores.map((item, i) =>
                              i === idx ? { ...item, score: val } : item,
                            ),
                          }));
                        }}
                        className="w-20 px-2.5 py-1.5 text-xs font-bold tabular-nums rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={testForm.safetyCompliance}
                  onChange={(e) =>
                    setTestForm((p) => ({
                      ...p,
                      safetyCompliance: e.target.checked,
                    }))
                  }
                />
                Cumpriu procedimentos de segurança, ESD e EPI durante o teste prático
              </label>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Observações Práticas
                </label>
                <textarea
                  rows={2}
                  value={testForm.practicalObservations}
                  onChange={(e) =>
                    setTestForm((p) => ({
                      ...p,
                      practicalObservations: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Parecer Final & Justificação (Obrigatório)
                </label>
                <textarea
                  required
                  rows={2}
                  value={testForm.decisionJustification}
                  onChange={(e) =>
                    setTestForm((p) => ({
                      ...p,
                      decisionJustification: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowApplyTestModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold"
                >
                  {saving ? "A guardar..." : "Guardar Avaliação Técnica"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Criar Modelo de Teste */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                Novo Modelo de Teste Técnico
              </h3>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveTemplate} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Nome do modelo (ex.: Teste Refrigeração & AVAC)"
                value={tplForm.name}
                onChange={(e) =>
                  setTplForm((p) => ({ ...p, name: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={tplForm.area}
                  onChange={(e) =>
                    setTplForm((p) => ({
                      ...p,
                      area: e.target.value as TechnicalTestArea,
                    }))
                  }
                  className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  {Object.entries(TECHNICAL_AREA_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={tplForm.durationMinutes}
                  onChange={(e) =>
                    setTplForm((p) => ({
                      ...p,
                      durationMinutes: Number(e.target.value),
                    }))
                  }
                  placeholder="Minutos"
                  className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
                <input
                  type="number"
                  value={tplForm.passingPercentage}
                  onChange={(e) =>
                    setTplForm((p) => ({
                      ...p,
                      passingPercentage: Number(e.target.value),
                    }))
                  }
                  placeholder="% Mínima"
                  className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Critérios (1 por linha no formato: Nome|NotaMáxima|Peso)
                </label>
                <textarea
                  rows={4}
                  value={tplForm.criteriaText}
                  onChange={(e) =>
                    setTplForm((p) => ({ ...p, criteriaText: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold"
                >
                  Criar Modelo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
