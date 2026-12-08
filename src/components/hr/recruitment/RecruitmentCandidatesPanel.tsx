import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookmarkCheck,
  ExternalLink,
  FileText,
  Plus,
  Search,
  Sparkles,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import { collection, doc } from "firebase/firestore";
import {
  syncAddDoc as addDoc,
  syncUpdateDoc as updateDoc,
} from "../../../lib/syncOperations";
import { auth, db } from "../../../firebase";
import { Card } from "../../../ui/Card";
import { Badge } from "../../../ui/Badge";
import { DenseTable } from "../../../ui/DenseTable";
import type {
  Candidate,
  CandidateAIAnalysis,
  InterviewRecord,
  JobApplication,
  JobPosting,
  RecruitmentSource,
  TechnicalAssessment,
} from "../../../types";
import {
  findDuplicateCandidate,
  generateSequentialCode,
  normalizeBI,
  normalizeEmail,
  normalizePhoneAO,
  RECRUITMENT_SOURCE_LABELS,
} from "../../../lib/recruitmentUtils";
import { getSignedFileUrl, uploadFileWithPath } from "../../../lib/fileStorage";

interface RecruitmentCandidatesPanelProps {
  candidates: Candidate[];
  applications: JobApplication[];
  jobs: JobPosting[];
  interviews: InterviewRecord[];
  assessments: TechnicalAssessment[];
  branchId?: string | null;
  currentUserId: string;
  currentUserName: string;
  canManage: boolean;
  onLogAudit: (entityType: any, entityId: string, action: string, details?: string) => Promise<void>;
  onOpenAdmissionModal: (candidate: Candidate, app?: JobApplication) => void;
  showToast?: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
}

export const RecruitmentCandidatesPanel: React.FC<RecruitmentCandidatesPanelProps> = ({
  candidates,
  applications,
  jobs,
  interviews,
  assessments,
  branchId,
  currentUserId,
  currentUserName,
  canManage,
  onLogAudit,
  onOpenAdmissionModal,
  showToast,
}) => {
  const [search, setSearch] = useState("");
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingCandidate, setEditingCandidate] = useState<Candidate | null>(null);
  const [saving, setSaving] = useState(false);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [openingDoc, setOpeningDoc] = useState(false);
  const [aiRunning, setAiRunning] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    biNumber: "",
    location: "Luanda",
    educationLevel: "",
    experienceYears: "0",
    experienceSummary: "",
    skillsText: "",
    jobPostingId: "",
    position: "",
    source: "manual" as RecruitmentSource,
    internalNotes: "",
    consentAccepted: true,
    addToTalentPool: false,
  });

  const duplicateProbe = useMemo(
    () =>
      findDuplicateCandidate(candidates, {
        email: form.email,
        phone: form.phone,
        biNumber: form.biNumber,
        excludeId: editingCandidate?.id,
      }),
    [candidates, form.email, form.phone, form.biNumber, editingCandidate?.id],
  );

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          (c.email || "").toLowerCase().includes(q) ||
          (c.phone || "").toLowerCase().includes(q) ||
          (c.code || "").toLowerCase().includes(q) ||
          (c.position || "").toLowerCase().includes(q) ||
          (c.skills || []).some((s) => s.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  }, [candidates, search]);

  const openNewModal = () => {
    setEditingCandidate(null);
    setCvFile(null);
    setForm({
      name: "",
      email: "",
      phone: "",
      biNumber: "",
      location: "Luanda",
      educationLevel: "",
      experienceYears: "0",
      experienceSummary: "",
      skillsText: "",
      jobPostingId: jobs.find((j) => j.status === "publicada" || j.status === "aprovada")?.id || "",
      position: "",
      source: "manual",
      internalNotes: "",
      consentAccepted: true,
      addToTalentPool: false,
    });
    setShowFormModal(true);
  };

  const openEditModal = (c: Candidate) => {
    setEditingCandidate(c);
    setCvFile(null);
    setForm({
      name: c.name,
      email: c.email || "",
      phone: c.phone || "",
      biNumber: c.biNumber || "",
      location: c.location || "Luanda",
      educationLevel: c.educationLevel || "",
      experienceYears: String(c.experienceYears ?? 0),
      experienceSummary: c.experienceSummary || "",
      skillsText: (c.skills || []).join(", "),
      jobPostingId: "",
      position: c.position || "",
      source: c.source || "manual",
      internalNotes: c.internalNotes || c.notes || "",
      consentAccepted: c.consent?.accepted ?? true,
      addToTalentPool: Boolean(c.talentPool?.active),
    });
    setShowFormModal(true);
  };

  const handleOpenSecureFile = async (storagePath?: string, fallbackUrl?: string) => {
    setOpeningDoc(true);
    try {
      if (storagePath) {
        const freshUrl = await getSignedFileUrl(storagePath);
        window.open(freshUrl, "_blank", "noopener,noreferrer");
      } else if (fallbackUrl) {
        window.open(fallbackUrl, "_blank", "noopener,noreferrer");
      } else {
        showToast?.("Candidato sem documento anexado.", "info");
      }
    } catch (err: any) {
      if (fallbackUrl) {
        window.open(fallbackUrl, "_blank", "noopener,noreferrer");
      } else {
        showToast?.(err?.message || "Não foi possível abrir o documento.", "error");
      }
    } finally {
      setOpeningDoc(false);
    }
  };

  const handleSaveCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || (!form.email.trim() && !form.phone.trim())) {
      showToast?.("Nome e pelo menos email ou telefone são obrigatórios.", "warning");
      return;
    }
    if (duplicateProbe && !editingCandidate) {
      showToast?.(
        `Candidato já registado (${duplicateProbe.candidate.name} — coincidência em ${duplicateProbe.matchedOn.join(", ")}). Abra o perfil existente para associar uma nova candidatura.`,
        "warning",
      );
      return;
    }

    setSaving(true);
    const nowIso = new Date().toISOString();
    try {
      let uploadedPath = editingCandidate?.resumePath;
      let uploadedUrl = editingCandidate?.resumeUrl;
      let newDocEntry: any = null;

      if (cvFile) {
        const year = new Date().getFullYear();
        const safeName = cvFile.name.replace(/[^A-Za-z0-9_.-]/g, "_");
        const up = await uploadFileWithPath(
          `candidates/${year}/${Date.now()}_${safeName}`,
          cvFile,
          cvFile.type || "application/pdf",
        );
        uploadedPath = up.path;
        uploadedUrl = up.url;
        newDocEntry = {
          id: `doc_${Date.now()}`,
          type: "cv",
          name: cvFile.name,
          storagePath: up.path,
          url: up.url,
          contentType: cvFile.type,
          sizeBytes: cvFile.size,
          uploadedAt: nowIso,
        };
      }

      const skills = form.skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const selectedJob = jobs.find((j) => j.id === form.jobPostingId);
      const resolvedPosition = selectedJob?.title || form.position.trim() || "Candidatura Geral";

      if (editingCandidate) {
        const docs = newDocEntry
          ? [...(editingCandidate.documents || []), newDocEntry]
          : editingCandidate.documents || [];
        await updateDoc(doc(db, "candidates", editingCandidate.id), {
          name: form.name.trim(),
          email: form.email.trim(),
          emailNormalized: normalizeEmail(form.email),
          phone: form.phone.trim(),
          phoneNormalized: normalizePhoneAO(form.phone),
          biNumber: form.biNumber.trim() || null,
          biNormalized: normalizeBI(form.biNumber) || null,
          location: form.location.trim(),
          educationLevel: form.educationLevel.trim(),
          experienceYears: Number(form.experienceYears) || 0,
          experienceSummary: form.experienceSummary.trim(),
          skills,
          position: resolvedPosition,
          source: form.source,
          internalNotes: form.internalNotes.trim(),
          notes: form.internalNotes.trim(),
          resumePath: uploadedPath || null,
          resumeUrl: uploadedUrl || null,
          documents: docs,
          talentPool: form.addToTalentPool
            ? {
                active: true,
                addedAt: editingCandidate.talentPool?.addedAt || nowIso,
                addedBy: currentUserName,
                category: resolvedPosition,
              }
            : { active: false },
          updatedAt: nowIso,
        });
        await onLogAudit("candidate", editingCandidate.id, "updated_candidate", form.name.trim());
        showToast?.("Perfil do candidato atualizado.", "success");
      } else {
        const candCode = generateSequentialCode(
          "TAL",
          candidates.map((c) => c.code),
        );
        const candRef = await addDoc(collection(db, "candidates"), {
          companyId: "amatec",
          branchId: branchId || null,
          code: candCode,
          name: form.name.trim(),
          email: form.email.trim(),
          emailNormalized: normalizeEmail(form.email),
          phone: form.phone.trim(),
          phoneNormalized: normalizePhoneAO(form.phone),
          biNumber: form.biNumber.trim() || null,
          biNormalized: normalizeBI(form.biNumber) || null,
          location: form.location.trim(),
          educationLevel: form.educationLevel.trim(),
          experienceYears: Number(form.experienceYears) || 0,
          experienceSummary: form.experienceSummary.trim(),
          skills,
          position: resolvedPosition,
          department: selectedJob?.departmentName || "Geral",
          status: "applied",
          source: form.source,
          internalNotes: form.internalNotes.trim(),
          notes: form.internalNotes.trim(),
          resumePath: uploadedPath || null,
          resumeUrl: uploadedUrl || null,
          documents: newDocEntry ? [newDocEntry] : [],
          talentPool: form.addToTalentPool
            ? { active: true, addedAt: nowIso, addedBy: currentUserName, category: resolvedPosition }
            : { active: false },
          consent: {
            accepted: form.consentAccepted,
            acceptedAt: form.consentAccepted ? nowIso : null,
            policyVersion: "2026.1",
          },
          createdAt: nowIso,
          updatedAt: nowIso,
        });

        const appCode = generateSequentialCode(
          "CAND",
          applications.map((a) => a.code),
        );
        await addDoc(collection(db, "job_applications"), {
          companyId: "amatec",
          branchId: branchId || null,
          code: appCode,
          candidateId: candRef.id,
          candidateName: form.name.trim(),
          candidateEmail: form.email.trim(),
          candidatePhone: form.phone.trim(),
          jobPostingId: selectedJob?.id || null,
          jobTitle: resolvedPosition,
          departmentId: selectedJob?.departmentId || null,
          departmentName: selectedJob?.departmentName || "Geral",
          stage: "recebida",
          source: form.source,
          assignedToId: currentUserId,
          assignedToName: currentUserName,
          resumePath: uploadedPath || null,
          resumeUrl: uploadedUrl || null,
          consentAccepted: form.consentAccepted,
          history: [
            {
              id: `hist_${Date.now()}`,
              toStage: "recebida",
              changedAt: nowIso,
              changedById: currentUserId,
              changedByName: currentUserName,
              notes: "Registo direto pelo RH",
            },
          ],
          createdAt: nowIso,
          updatedAt: nowIso,
        });

        await onLogAudit("candidate", candRef.id, "created_candidate", `${candCode} · ${form.name.trim()}`);
        showToast?.(`Candidato ${candCode} e candidatura ${appCode} criados.`, "success");
      }
      setShowFormModal(false);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar candidato.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleRunAiAnalysis = async (cand: Candidate) => {
    setAiRunning(true);
    try {
      const candApp = applications.find((a) => a.candidateId === cand.id);
      const job = jobs.find((j) => j.id === candApp?.jobPostingId);
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch("/api/ai/insights", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          type: "recruitment_cv_analysis",
          candidateProfile: cand,
          jobContext: job || { title: cand.position, departmentName: cand.department },
          cvText: cand.experienceSummary || cand.notes || "",
        }),
      });
      const json: any = await res.json().catch(() => ({}));
      if (!res.ok || !json?.analysis) {
        throw new Error(json?.error || "Falha ao analisar perfil com IA.");
      }
      const analysis = json.analysis as CandidateAIAnalysis;
      await updateDoc(doc(db, "candidates", cand.id), {
        aiProfileSummary: analysis,
        updatedAt: new Date().toISOString(),
      });
      setSelectedCandidate((prev) =>
        prev && prev.id === cand.id ? { ...prev, aiProfileSummary: analysis } : prev,
      );
      showToast?.("Análise consultiva de IA concluída.", "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro na análise IA.", "error");
    } finally {
      setAiRunning(false);
    }
  };

  const candidateApps = useMemo(
    () =>
      selectedCandidate
        ? applications.filter((a) => a.candidateId === selectedCandidate.id)
        : [],
    [selectedCandidate, applications],
  );
  const candidateInterviews = useMemo(
    () =>
      selectedCandidate
        ? interviews.filter((i) => i.candidateId === selectedCandidate.id)
        : [],
    [selectedCandidate, interviews],
  );
  const candidateAssessments = useMemo(
    () =>
      selectedCandidate
        ? assessments.filter((t) => t.candidateId === selectedCandidate.id)
        : [],
    [selectedCandidate, assessments],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar candidato por nome, email, telefone, código ou competência..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500"
          />
        </div>
        {canManage && (
          <button
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors whitespace-nowrap"
          >
            <Plus size={14} /> Novo Candidato
          </button>
        )}
      </div>

      <Card className="p-4">
        <DenseTable
          data={filteredCandidates}
          onRowClick={(c) => setSelectedCandidate(c)}
          columns={[
            {
              header: "Candidato",
              accessor: (c) => (
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{c.name}</span>
                    {c.convertedEmployeeId && <Badge variant="success">Colaborador</Badge>}
                    {c.talentPool?.active && <Badge variant="info">Banco Talentos</Badge>}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {c.code || c.id.slice(0, 8)} · {c.email || "Sem email"} · {c.phone || "Sem tel."}
                  </div>
                </div>
              ),
            },
            {
              header: "Função / Área",
              accessor: (c) => (
                <div>
                  <div className="text-slate-800 dark:text-slate-200 font-medium">
                    {c.position || "Geral"}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {c.educationLevel || "Formação N/D"} · {c.experienceYears ?? 0} anos exp.
                  </div>
                </div>
              ),
            },
            {
              header: "Origem",
              accessor: (c) => (
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  {RECRUITMENT_SOURCE_LABELS[c.source || "manual"] || c.source}
                </span>
              ),
            },
            {
              header: "CV / Docs",
              accessor: (c) =>
                c.resumePath || c.resumeUrl ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenSecureFile(c.resumePath, c.resumeUrl);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    <FileText size={13} /> Abrir CV
                  </button>
                ) : (
                  <span className="text-xs text-slate-400">Sem anexo</span>
                ),
            },
            {
              header: "Ações",
              className: "text-right",
              accessor: (c) => (
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedCandidate(c);
                    }}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600"
                  >
                    Ficha 360°
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(c);
                      }}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Editar
                    </button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>

      {/* Drawer / Modal Ficha 360° do Candidato */}
      {selectedCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-700 sticky top-0 bg-white dark:bg-slate-800 z-10">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedCandidate.code || "Perfil de Candidato"} · {selectedCandidate.location || "Angola"}
                </div>
                <h4 className="text-lg font-bold text-slate-900 dark:text-white">
                  {selectedCandidate.name}
                </h4>
              </div>
              <div className="flex items-center gap-2">
                {canManage && !selectedCandidate.convertedEmployeeId && (
                  <button
                    onClick={() => onOpenAdmissionModal(selectedCandidate, candidateApps[0])}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    <UserCheck size={14} /> Converter em Colaborador
                  </button>
                )}
                <button
                  onClick={() => setSelectedCandidate(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6 text-xs">
              {/* Contactos & Dados Base */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-4 border-b border-slate-100 dark:border-slate-700">
                <div>
                  <span className="text-slate-400 block">Email & Telefone</span>
                  <span className="font-semibold text-slate-900 dark:text-white block mt-0.5">
                    {selectedCandidate.email || "—"}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {selectedCandidate.phone || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">BI / Formação / Experiência</span>
                  <span className="font-semibold text-slate-900 dark:text-white block mt-0.5">
                    BI: {selectedCandidate.biNumber || "N/D"}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {selectedCandidate.educationLevel || "N/D"} · {selectedCandidate.experienceYears ?? 0} anos
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Documentos & Privacidade</span>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {(selectedCandidate.resumePath || selectedCandidate.resumeUrl) && (
                      <button
                        onClick={() =>
                          handleOpenSecureFile(selectedCandidate.resumePath, selectedCandidate.resumeUrl)
                        }
                        disabled={openingDoc}
                        className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                      >
                        <ExternalLink size={12} /> Abrir CV Privado
                      </button>
                    )}
                    <span className="text-slate-500">
                      Consentimento: {selectedCandidate.consent?.accepted ? "Registado" : "Pendente"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Competências & Resumo */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h5 className="font-bold text-slate-900 dark:text-white mb-1.5">
                    Competências e Experiência
                  </h5>
                  <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line">
                    {selectedCandidate.experienceSummary || "Sem resumo de experiência."}
                  </p>
                  {(selectedCandidate.skills || []).length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      {selectedCandidate.skills?.join(" · ")}
                    </div>
                  )}
                </div>
                <div>
                  <h5 className="font-bold text-slate-900 dark:text-white mb-1.5">
                    Observações Internas RH
                  </h5>
                  <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line">
                    {selectedCandidate.internalNotes || selectedCandidate.notes || "Sem observações internas."}
                  </p>
                </div>
              </div>

              {/* Assistente IA Consultivo (Decisão Humana) */}
              <div className="p-4 rounded-xl border border-indigo-200/70 dark:border-indigo-800/60 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-indigo-900 dark:text-indigo-200">
                    <Sparkles size={15} /> Assistente IA de Apoio ao Recrutador
                  </div>
                  <button
                    onClick={() => handleRunAiAnalysis(selectedCandidate)}
                    disabled={aiRunning}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {aiRunning ? "A analisar..." : "Analisar Perfil / Gerar Perguntas"}
                  </button>
                </div>
                {selectedCandidate.aiProfileSummary ? (
                  <div className="space-y-2 text-slate-700 dark:text-slate-300">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">Resumo IA:</span>
                      <span className="font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                        Aderência orientativa: {selectedCandidate.aiProfileSummary.compatibilityScore}%
                      </span>
                    </div>
                    <p>{selectedCandidate.aiProfileSummary.summary}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      <div>
                        <span className="font-semibold block text-emerald-700 dark:text-emerald-400">
                          Pontos Fortes:
                        </span>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {selectedCandidate.aiProfileSummary.strengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <span className="font-semibold block text-amber-700 dark:text-amber-400">
                          Pontos a Validar em Entrevista:
                        </span>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {selectedCandidate.aiProfileSummary.gaps.map((g, i) => (
                            <li key={i}>{g}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <div>
                      <span className="font-semibold block">Perguntas Sugeridas:</span>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {selectedCandidate.aiProfileSummary.suggestedQuestions.map((q, i) => (
                          <li key={i}>{q}</li>
                        ))}
                      </ul>
                    </div>
                    <p className="text-[11px] text-slate-500 italic">
                      {selectedCandidate.aiProfileSummary.humanDisclaimer}
                    </p>
                  </div>
                ) : (
                  <p className="text-slate-500 dark:text-slate-400">
                    Clique em “Analisar Perfil” para obter resumo consultivo, pontos a validar e sugestões de perguntas. A decisão final pertence sempre à equipa de RH.
                  </p>
                )}
              </div>

              {/* Histórico de Candidaturas, Entrevistas e Testes */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <h6 className="font-bold text-slate-900 dark:text-white mb-2">
                    Candidaturas ({candidateApps.length})
                  </h6>
                  <div className="space-y-2">
                    {candidateApps.length === 0 ? (
                      <span className="text-slate-400">Sem candidaturas vinculadas.</span>
                    ) : (
                      candidateApps.map((a) => (
                        <div key={a.id} className="pb-2 border-b last:border-b-0 border-slate-100 dark:border-slate-700">
                          <div className="font-semibold text-slate-800 dark:text-slate-100">
                            {a.code} · {a.jobTitle}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Etapa: {a.stage} · {new Date(a.createdAt).toLocaleDateString("pt-PT")}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <h6 className="font-bold text-slate-900 dark:text-white mb-2">
                    Entrevistas ({candidateInterviews.length})
                  </h6>
                  <div className="space-y-2">
                    {candidateInterviews.length === 0 ? (
                      <span className="text-slate-400">Sem entrevistas agendadas.</span>
                    ) : (
                      candidateInterviews.map((iv) => (
                        <div key={iv.id} className="pb-2 border-b last:border-b-0 border-slate-100 dark:border-slate-700">
                          <div className="font-semibold text-slate-800 dark:text-slate-100">
                            {new Date(iv.scheduledAt).toLocaleString("pt-PT")}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {iv.interviewerName} · {iv.status}
                            {iv.evaluation ? ` · Média ${iv.evaluation.averageScore}/5` : ""}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <h6 className="font-bold text-slate-900 dark:text-white mb-2">
                    Testes Técnicos ({candidateAssessments.length})
                  </h6>
                  <div className="space-y-2">
                    {candidateAssessments.length === 0 ? (
                      <span className="text-slate-400">Sem testes técnicos aplicados.</span>
                    ) : (
                      candidateAssessments.map((t) => (
                        <div key={t.id} className="pb-2 border-b last:border-b-0 border-slate-100 dark:border-slate-700">
                          <div className="font-semibold text-slate-800 dark:text-slate-100">
                            {t.templateName}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            Resultado: {t.percentage}% ({t.passed ? "Aprovado" : "Abaixo do mínimo"})
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Criar / Editar Candidato */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-700">
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                {editingCandidate ? `Editar ${editingCandidate.name}` : "Novo Candidato"}
              </h4>
              <button
                onClick={() => setShowFormModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCandidate} className="p-6 space-y-4 text-xs">
              {duplicateProbe && !editingCandidate && (
                <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 flex items-start gap-2">
                  <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Possível duplicado detetado ({duplicateProbe.matchedOn.join(", ")})</p>
                    <p>
                      Já existe o candidato <strong>{duplicateProbe.candidate.name}</strong> ({duplicateProbe.candidate.email || duplicateProbe.candidate.phone}).
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Nome Completo *
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Telefone / WhatsApp *
                  </label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="923 000 000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Bilhete de Identidade (BI)
                  </label>
                  <input
                    value={form.biNumber}
                    onChange={(e) => setForm((p) => ({ ...p, biNumber: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Localização
                  </label>
                  <input
                    value={form.location}
                    onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Origem da Candidatura
                  </label>
                  <select
                    value={form.source}
                    onChange={(e) => setForm((p) => ({ ...p, source: e.target.value as any }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    {(Object.keys(RECRUITMENT_SOURCE_LABELS) as RecruitmentSource[]).map((src) => (
                      <option key={src} value={src}>
                        {RECRUITMENT_SOURCE_LABELS[src]}
                      </option>
                    ))}
                  </select>
                </div>

                {!editingCandidate && (
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Associar a Vaga
                    </label>
                    <select
                      value={form.jobPostingId}
                      onChange={(e) => setForm((p) => ({ ...p, jobPostingId: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      <option value="">Candidatura Espontânea / Geral</option>
                      {jobs
                        .filter((j) => j.status !== "arquivada")
                        .map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.code} · {j.title}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Formação Académica / Técnica
                  </label>
                  <input
                    value={form.educationLevel}
                    onChange={(e) => setForm((p) => ({ ...p, educationLevel: e.target.value }))}
                    placeholder="Ex: Técnico Médio em Eletrónica"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Competências (separadas por vírgula)
                </label>
                <input
                  value={form.skillsText}
                  onChange={(e) => setForm((p) => ({ ...p, skillsText: e.target.value }))}
                  placeholder="Soldadura SMD, Multímetro, Atendimento ao Cliente, Excel"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Resumo de Experiência
                </label>
                <textarea
                  rows={3}
                  value={form.experienceSummary}
                  onChange={(e) => setForm((p) => ({ ...p, experienceSummary: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Anexar CV (PDF, Word ou Imagem até 3 MB)
                </label>
                <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/60">
                  <Upload size={14} className="text-indigo-500" />
                  <span className="text-slate-600 dark:text-slate-300">
                    {cvFile ? cvFile.name : "Selecionar ficheiro de CV privado..."}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                    onChange={(e) => setCvFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={form.addToTalentPool}
                    onChange={(e) => setForm((p) => ({ ...p, addToTalentPool: e.target.checked }))}
                  />
                  <BookmarkCheck size={14} className="text-indigo-500" /> Incluir no Banco de Talentos
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={form.consentAccepted}
                    onChange={(e) => setForm((p) => ({ ...p, consentAccepted: e.target.checked }))}
                  />
                  Consentimento de tratamento de dados
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving ? "A guardar..." : editingCandidate ? "Guardar Perfil" : "Registar Candidato"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
