import React, { useMemo, useState } from "react";
import {
  BarChart3,
  Briefcase,
  Calendar,
  Globe,
  GraduationCap,
  Kanban,
  LayoutDashboard,
  Mail,
  Send,
  Users,
  X,
} from "lucide-react";
import { collection } from "firebase/firestore";
import { syncAddDoc as addDoc } from "../../../lib/syncOperations";
import { auth, db } from "../../../firebase";
import { usePermission } from "../../../hooks/usePermission";
import type {
  AppUser,
  Candidate,
  CompanyInfo,
  Department,
  Employee,
  InterviewRecord,
  InternshipRecord,
  JobApplication,
  JobPosting,
  JobRole,
  RecruitmentCampaign,
  RecruitmentCommunication,
  RecruitmentNotificationEventKey,
  RecruitmentNotificationTemplate,
  SocialPublication,
  TechnicalAssessment,
  TechnicalTestTemplate,
  WorkSchedule,
} from "../../../types";
import {
  DEFAULT_RECRUITMENT_NOTIFICATION_TEMPLATES,
  mergeLegacyCandidatesIntoApplications,
  renderNotificationTemplate,
} from "../../../lib/recruitmentUtils";
import { RecruitmentOverviewAndAnalytics } from "./RecruitmentOverviewAndAnalytics";
import { RecruitmentJobsPanel } from "./RecruitmentJobsPanel";
import { RecruitmentCandidatesPanel } from "./RecruitmentCandidatesPanel";
import { RecruitmentPipelinePanel } from "./RecruitmentPipelinePanel";
import { RecruitmentInterviewsAndTestsPanel } from "./RecruitmentInterviewsAndTestsPanel";
import { RecruitmentInternshipsAndTalentPanel } from "./RecruitmentInternshipsAndTalentPanel";
import { RecruitmentSocialAndCareersPanel } from "./RecruitmentSocialAndCareersPanel";
import { CandidateOnboardingModal } from "./CandidateOnboardingModal";

export type RecruitmentSubTab =
  | "overview"
  | "jobs"
  | "candidates"
  | "pipeline"
  | "interviews"
  | "internships"
  | "careers"
  | "analytics";

interface HRRecruitmentModuleProps {
  jobPostings: JobPosting[];
  candidates: Candidate[];
  jobApplications: JobApplication[];
  interviews: InterviewRecord[];
  technicalTestTemplates: TechnicalTestTemplate[];
  technicalAssessments: TechnicalAssessment[];
  internships: InternshipRecord[];
  recruitmentCampaigns: RecruitmentCampaign[];
  socialPublications: SocialPublication[];
  notificationTemplates: RecruitmentNotificationTemplate[];
  communications: RecruitmentCommunication[];
  departments: Department[];
  jobRoles: JobRole[];
  workSchedules: WorkSchedule[];
  employees: Employee[];
  users: AppUser[];
  companyInfo?: CompanyInfo;
  branchId?: string | null;
  currentUserId: string;
  currentUserName: string;
  currentUserRole?: string;
  showToast?: (
    msg: string,
    type?: "success" | "error" | "warning" | "info",
  ) => void;
}

export const HRRecruitmentModule: React.FC<HRRecruitmentModuleProps> = ({
  jobPostings,
  candidates,
  jobApplications,
  interviews,
  technicalTestTemplates,
  technicalAssessments,
  internships,
  recruitmentCampaigns,
  socialPublications,
  notificationTemplates,
  communications,
  departments,
  jobRoles,
  workSchedules,
  employees,
  users,
  companyInfo,
  branchId,
  currentUserId,
  currentUserName,
  currentUserRole,
  showToast,
}) => {
  const resolvedUsers = useMemo<AppUser[]>(() => {
    if (users && users.length > 0) return users;
    return employees
      .filter((e) => ["active", "activo"].includes(String(e.status || "").toLowerCase()))
      .map((e) => ({
        id: e.userId || e.id,
        uid: e.userId || e.id,
        name: e.name,
        email: e.email || "",
        phone: e.phone,
        role: (e.role || "tecnico") as AppUser["role"],
        status: "active" as const,
        companyId: e.companyId || "amatec",
        branchId: e.branchId,
        createdAt: e.createdAt || "",
        updatedAt: e.updatedAt || "",
      }));
  }, [users, employees]);

  const { can } = usePermission();
  const [subTab, setSubTab] = useState<RecruitmentSubTab>("overview");
  const [pipelineJobFilter, setPipelineJobFilter] = useState("");
  const [preselectedApp, setPreselectedApp] = useState<JobApplication | null>(
    null,
  );
  const [preselectedAction, setPreselectedAction] = useState<
    "interview" | "test" | null
  >(null);

  // Onboarding Modal State
  const [admissionTarget, setAdmissionTarget] = useState<{
    candidate: Candidate;
    application?: JobApplication;
    internship?: InternshipRecord;
  } | null>(null);

  // Notification Modal State
  const [notifyModal, setNotifyModal] = useState<{
    application?: JobApplication;
    candidate?: Candidate;
    eventKey: RecruitmentNotificationEventKey;
    channel: "email" | "whatsapp" | "ambos";
    subject: string;
    message: string;
    recipientEmail: string;
    recipientPhone: string;
  } | null>(null);
  const [sendingNotify, setSendingNotify] = useState(false);

  // Merge legacy `candidates` into the 9-stage pipeline seamlessly
  const mergedApplications = useMemo(
    () =>
      mergeLegacyCandidatesIntoApplications(
        candidates,
        jobApplications,
        jobPostings,
      ),
    [candidates, jobApplications, jobPostings],
  );

  const mergedTemplates = useMemo(() => {
    const map = new Map<string, RecruitmentNotificationTemplate>();
    DEFAULT_RECRUITMENT_NOTIFICATION_TEMPLATES.forEach((t) =>
      map.set(t.eventKey, t),
    );
    notificationTemplates.forEach((t) => map.set(t.eventKey, t));
    return Array.from(map.values());
  }, [notificationTemplates]);

  const canManageJobs = can("manage_jobs") || can("admin_all");
  const canApproveJobs = can("approve_jobs") || can("admin_all");
  const canManageCandidates =
    can("manage_candidates") || can("admin_all");
  const canMovePipeline =
    can("move_recruitment_pipeline") || can("admin_all");
  const canConductInterviews =
    can("conduct_interviews") || can("admin_all");
  const canManageTests =
    can("manage_technical_tests") || can("admin_all");
  const canManageInternships =
    can("manage_internships") || can("admin_all");
  const canManageCampaigns =
    can("manage_recruitment_campaigns") || can("admin_all");
  const canConvertEmployee =
    can("convert_candidate_to_employee") || can("admin_all");
  const canExport =
    can("export_recruitment_data") || can("admin_all");
  const canManageSettings =
    can("manage_recruitment_settings") || can("admin_all");

  const logRecruitmentAudit = async (
    entityType: any,
    entityId: string,
    action: string,
    details?: string,
  ) => {
    try {
      await addDoc(collection(db, "recruitment_audit_logs"), {
        companyId: "amatec",
        entityType,
        entityId,
        action,
        actorId: currentUserId,
        actorName: currentUserName,
        actorRole: currentUserRole || "rh",
        details: details || "",
        timestamp: new Date().toISOString(),
      });
    } catch {
      // non-blocking audit
    }
  };

  const openNotifyModal = (params: {
    application?: JobApplication;
    candidate?: Candidate;
    eventKey?: RecruitmentNotificationEventKey;
    extraVars?: Record<string, string>;
  }) => {
    const eventKey = params.eventKey || "candidatura_recebida";
    const tpl =
      mergedTemplates.find((t) => t.eventKey === eventKey) ||
      DEFAULT_RECRUITMENT_NOTIFICATION_TEMPLATES[0];

    const name =
      params.candidate?.name || params.application?.candidateName || "Candidato";
    const email =
      params.candidate?.email || params.application?.candidateEmail || "";
    const phone =
      params.candidate?.phone || params.application?.candidatePhone || "";

    const vars = {
      nome: name,
      vaga:
        params.application?.jobTitle ||
        params.candidate?.position ||
        "Oportunidade Ama Tec",
      codigo: params.application?.code || params.candidate?.code || "RH",
      empresa: companyInfo?.brandName || "AMA TEC",
      data: params.extraVars?.data || "",
      hora: params.extraVars?.hora || "",
      local: params.extraVars?.local || "Sede Ama Tec — Luanda",
    };

    setNotifyModal({
      application: params.application,
      candidate: params.candidate,
      eventKey,
      channel: tpl.channel,
      subject: renderNotificationTemplate(tpl.subject, vars),
      message: renderNotificationTemplate(tpl.bodyTemplate, vars),
      recipientEmail: email,
      recipientPhone: phone,
    });
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyModal) return;
    setSendingNotify(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch("/api/recruitment/notifications/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          applicationId: notifyModal.application?.id,
          candidateId:
            notifyModal.candidate?.id || notifyModal.application?.candidateId,
          candidateName:
            notifyModal.candidate?.name ||
            notifyModal.application?.candidateName ||
            "Candidato",
          eventKey: notifyModal.eventKey,
          channel: notifyModal.channel,
          recipientEmail: notifyModal.recipientEmail,
          recipientPhone: notifyModal.recipientPhone,
          subject: notifyModal.subject,
          message: notifyModal.message,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Erro ao enviar comunicação.");
      if (json.status === "enviada") {
        showToast?.("Notificação enviada com sucesso.", "success");
      } else if (json.status === "nao_configurado") {
        showToast?.(
          "Comunicação registada no histórico (configure RESEND_API_KEY / WHATSAPP_API_KEY no servidor para entrega automática).",
          "info",
        );
      } else {
        showToast?.(`Estado do envio: ${json.status}`, "warning");
      }
      setNotifyModal(null);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao enviar notificação.", "error");
    } finally {
      setSendingNotify(false);
    }
  };

  const navItems: Array<{
    id: RecruitmentSubTab;
    label: string;
    icon: React.FC<{ size?: number }>;
  }> = [
    { id: "overview", label: "Visão Geral", icon: LayoutDashboard },
    { id: "jobs", label: "Vagas", icon: Briefcase },
    { id: "candidates", label: "Candidatos", icon: Users },
    { id: "pipeline", label: "Pipeline & Candidaturas", icon: Kanban },
    { id: "interviews", label: "Entrevistas & Testes", icon: Calendar },
    { id: "internships", label: "Estágios & Talentos", icon: GraduationCap },
    { id: "careers", label: "Carreiras & Redes", icon: Globe },
    { id: "analytics", label: "Indicadores", icon: BarChart3 },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Sub-Navigation */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Recrutamento & Seleção Estratégica
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Gestão de vagas, talentos, entrevistas, avaliações técnicas, estágios e Ama Tec Carreiras
          </p>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="flex items-center gap-1 bg-slate-100/90 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 w-max">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = subTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSubTab(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    active
                      ? "bg-white dark:bg-slate-800 text-brand-accent shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <Icon size={14} />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Subviews */}
      {(subTab === "overview" || subTab === "analytics") && (
        <RecruitmentOverviewAndAnalytics
          mode={subTab === "overview" ? "overview" : "analytics"}
          jobs={jobPostings}
          candidates={candidates}
          applications={mergedApplications}
          interviews={interviews}
          assessments={technicalAssessments}
          internships={internships}
          campaigns={recruitmentCampaigns}
          canExport={canExport}
          onNavigateSubTab={(t) => setSubTab(t as RecruitmentSubTab)}
          onCreateJob={() => setSubTab("jobs")}
          onCreateCandidate={() => setSubTab("candidates")}
        />
      )}

      {subTab === "jobs" && (
        <RecruitmentJobsPanel
          jobs={jobPostings}
          applications={mergedApplications}
          departments={departments}
          jobRoles={jobRoles}
          branchId={branchId}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          canApprove={canApproveJobs}
          canManage={canManageJobs}
          onLogAudit={logRecruitmentAudit}
          onOpenApplicationsForJob={(jobId) => {
            setPipelineJobFilter(jobId);
            setSubTab("pipeline");
          }}
          showToast={showToast}
        />
      )}

      {subTab === "candidates" && (
        <RecruitmentCandidatesPanel
          candidates={candidates}
          applications={mergedApplications}
          jobs={jobPostings}
          interviews={interviews}
          assessments={technicalAssessments}
          branchId={branchId}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          canManage={canManageCandidates}
          onLogAudit={logRecruitmentAudit}
          onOpenAdmissionModal={(cand, app) =>
            setAdmissionTarget({ candidate: cand, application: app })
          }
          showToast={showToast}
        />
      )}

      {subTab === "pipeline" && (
        <RecruitmentPipelinePanel
          applications={mergedApplications}
          candidates={candidates}
          jobs={jobPostings}
          users={resolvedUsers}
          branchId={branchId}
          initialJobFilter={pipelineJobFilter}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          canMovePipeline={canMovePipeline}
          canExport={canExport}
          canConductInterviews={canConductInterviews}
          canManageTests={canManageTests}
          canConvertEmployee={canConvertEmployee}
          onLogAudit={logRecruitmentAudit}
          onScheduleInterview={(app) => {
            setPreselectedApp(app);
            setPreselectedAction("interview");
            setSubTab("interviews");
          }}
          onApplyTechnicalTest={(app) => {
            setPreselectedApp(app);
            setPreselectedAction("test");
            setSubTab("interviews");
          }}
          onOpenNotifyModal={(params) => openNotifyModal(params)}
          onOpenAdmissionModal={(cand, app) =>
            setAdmissionTarget({ candidate: cand, application: app })
          }
          showToast={showToast}
        />
      )}

      {subTab === "interviews" && (
        <RecruitmentInterviewsAndTestsPanel
          interviews={interviews}
          assessments={technicalAssessments}
          templates={technicalTestTemplates}
          applications={mergedApplications}
          candidates={candidates}
          jobs={jobPostings}
          employees={employees}
          users={resolvedUsers}
          branchId={branchId}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          currentUserRole={currentUserRole}
          canConductInterviews={canConductInterviews}
          canManageTests={canManageTests}
          preselectedApplication={preselectedApp}
          preselectedAction={preselectedAction}
          onClearPreselected={() => {
            setPreselectedApp(null);
            setPreselectedAction(null);
          }}
          onLogAudit={logRecruitmentAudit}
          onOpenNotifyModal={(params) => openNotifyModal(params)}
          showToast={showToast}
        />
      )}

      {subTab === "internships" && (
        <RecruitmentInternshipsAndTalentPanel
          internships={internships}
          candidates={candidates}
          applications={mergedApplications}
          jobs={jobPostings}
          departments={departments}
          employees={employees}
          branchId={branchId}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          canManageInternships={canManageInternships}
          canConvertEmployee={canConvertEmployee}
          onLogAudit={logRecruitmentAudit}
          onOpenAdmissionModal={(cand, app, intern) =>
            setAdmissionTarget({
              candidate: cand,
              application: app,
              internship: intern,
            })
          }
          showToast={showToast}
        />
      )}

      {subTab === "careers" && (
        <RecruitmentSocialAndCareersPanel
          jobs={jobPostings}
          campaigns={recruitmentCampaigns}
          socialPublications={socialPublications}
          notificationTemplates={notificationTemplates}
          communications={communications}
          companyInfo={companyInfo}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          canManageCampaigns={canManageCampaigns}
          canManageSettings={canManageSettings}
          onLogAudit={logRecruitmentAudit}
          showToast={showToast}
        />
      )}

      {/* Candidate -> Employee / Internship Modal */}
      {admissionTarget && (
        <CandidateOnboardingModal
          candidate={admissionTarget.candidate}
          application={admissionTarget.application}
          internship={admissionTarget.internship}
          jobs={jobPostings}
          departments={departments}
          jobRoles={jobRoles}
          workSchedules={workSchedules}
          employees={employees}
          internships={internships}
          companyInfo={companyInfo}
          branchId={branchId}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          onClose={() => setAdmissionTarget(null)}
          onSuccess={() => {
            const cand = admissionTarget.candidate;
            const app = admissionTarget.application;
            setAdmissionTarget(null);
            openNotifyModal({
              candidate: cand,
              application: app,
              eventKey: "boas_vindas_admissao",
            });
          }}
          onLogAudit={logRecruitmentAudit}
          showToast={showToast}
        />
      )}

      {/* Quick Notification Modal */}
      {notifyModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Mail size={16} className="text-brand-accent" /> Comunicar com
                Candidato
              </h3>
              <button
                type="button"
                onClick={() => setNotifyModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSendNotification} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Modelo / Evento
                  </label>
                  <select
                    value={notifyModal.eventKey}
                    onChange={(e) => {
                      const nextKey = e.target
                        .value as RecruitmentNotificationEventKey;
                      const tpl =
                        mergedTemplates.find((t) => t.eventKey === nextKey) ||
                        DEFAULT_RECRUITMENT_NOTIFICATION_TEMPLATES[0];
                      const vars = {
                        nome:
                          notifyModal.candidate?.name ||
                          notifyModal.application?.candidateName ||
                          "Candidato",
                        vaga:
                          notifyModal.application?.jobTitle ||
                          notifyModal.candidate?.position ||
                          "Vaga",
                        codigo:
                          notifyModal.application?.code ||
                          notifyModal.candidate?.code ||
                          "RH",
                        empresa: companyInfo?.brandName || "AMA TEC",
                        data: "",
                        hora: "",
                        local: "Sede Ama Tec — Luanda",
                      };
                      setNotifyModal((p) =>
                        p
                          ? {
                              ...p,
                              eventKey: nextKey,
                              channel: tpl.channel,
                              subject: renderNotificationTemplate(
                                tpl.subject,
                                vars,
                              ),
                              message: renderNotificationTemplate(
                                tpl.bodyTemplate,
                                vars,
                              ),
                            }
                          : p,
                      );
                    }}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    {mergedTemplates.map((t) => (
                      <option key={t.eventKey} value={t.eventKey}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Canal
                  </label>
                  <select
                    value={notifyModal.channel}
                    onChange={(e) =>
                      setNotifyModal((p) =>
                        p ? { ...p, channel: e.target.value as any } : p,
                      )
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="ambos">Email + WhatsApp</option>
                    <option value="email">Apenas Email</option>
                    <option value="whatsapp">Apenas WhatsApp</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  type="email"
                  placeholder="Email destinatário"
                  value={notifyModal.recipientEmail}
                  onChange={(e) =>
                    setNotifyModal((p) =>
                      p ? { ...p, recipientEmail: e.target.value } : p,
                    )
                  }
                  className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
                <input
                  type="text"
                  placeholder="WhatsApp / Telefone"
                  value={notifyModal.recipientPhone}
                  onChange={(e) =>
                    setNotifyModal((p) =>
                      p ? { ...p, recipientPhone: e.target.value } : p,
                    )
                  }
                  className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <input
                type="text"
                required
                placeholder="Assunto"
                value={notifyModal.subject}
                onChange={(e) =>
                  setNotifyModal((p) =>
                    p ? { ...p, subject: e.target.value } : p,
                  )
                }
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />

              <textarea
                rows={4}
                required
                value={notifyModal.message}
                onChange={(e) =>
                  setNotifyModal((p) =>
                    p ? { ...p, message: e.target.value } : p,
                  )
                }
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNotifyModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Fechar
                </button>
                <button
                  type="submit"
                  disabled={sendingNotify}
                  className="px-4 py-2 rounded-xl bg-brand-accent text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Send size={13} />{" "}
                  {sendingNotify ? "A enviar..." : "Enviar & Registar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
