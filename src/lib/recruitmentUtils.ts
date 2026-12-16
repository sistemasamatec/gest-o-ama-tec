import type {
  ApplicationStage,
  Candidate,
  Employee,
  EmployeeContract,
  InterviewEvaluation,
  InterviewRecord,
  InternshipRecord,
  JobApplication,
  JobPosting,
  RecruitmentCampaign,
  RecruitmentNotificationEventKey,
  RecruitmentNotificationTemplate,
  RecruitmentSource,
  SocialPlatform,
  TechnicalAssessment,
  TechnicalTestArea,
  TechnicalTestTemplate,
} from "../types";

export const APPLICATION_PIPELINE_STAGES: Array<{
  id: ApplicationStage;
  label: string;
  shortLabel: string;
  tone: "neutral" | "info" | "warning" | "success" | "error";
  isTerminal?: boolean;
}> = [
  { id: "recebida", label: "Recebida", shortLabel: "Recebida", tone: "neutral" },
  { id: "em_triagem", label: "Em Triagem", shortLabel: "Triagem", tone: "info" },
  { id: "pre_selecionada", label: "Pré-selecionada", shortLabel: "Pré-sel.", tone: "info" },
  { id: "entrevista", label: "Entrevista", shortLabel: "Entrevista", tone: "warning" },
  { id: "avaliacao_tecnica", label: "Avaliação Técnica", shortLabel: "Aval. Técnica", tone: "warning" },
  { id: "proposta", label: "Proposta", shortLabel: "Proposta", tone: "success" },
  { id: "contratada", label: "Contratada", shortLabel: "Contratada", tone: "success", isTerminal: true },
  { id: "nao_selecionada", label: "Não Selecionada", shortLabel: "Não Sel.", tone: "error", isTerminal: true },
  { id: "banco_talentos", label: "Banco de Talentos", shortLabel: "Banco Talentos", tone: "neutral", isTerminal: true },
];

export const RECRUITMENT_SOURCE_LABELS: Record<RecruitmentSource, string> = {
  amatec_carreiras: "Ama Tec Carreiras",
  whatsapp: "WhatsApp",
  facebook: "Facebook",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
  telegram: "Telegram",
  indicacao: "Indicação Interna",
  espontanea: "Candidatura Espontânea",
  manual: "Registo Manual RH",
};

export const TECHNICAL_AREA_LABELS: Record<TechnicalTestArea, string> = {
  eletronica: "Eletrónica e Assistência Técnica",
  informatica: "Informática",
  administracao: "Administração e Contabilidade",
  atendimento: "Atendimento e Vendas",
  logistica: "Logística e Stock",
};

export function normalizeEmail(email?: string | null): string {
  return String(email || "").trim().toLowerCase();
}

export function normalizePhoneAO(phone?: string | null): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("244") && digits.length >= 12) {
    return digits.slice(3);
  }
  return digits;
}

export function normalizeBI(bi?: string | null): string {
  return String(bi || "").trim().toUpperCase().replace(/\s+/g, "");
}

export function generateJobSlug(title: string, code?: string): string {
  const base = `${title || "vaga"} ${code || ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return base || `vaga-${Date.now()}`;
}

export function generateSequentialCode(
  prefix: "VAG" | "CAND" | "EST" | "TAL",
  existingCodes: Array<string | undefined | null>,
  year: number = new Date().getFullYear(),
): string {
  const regex = new RegExp(`^${prefix}-${year}/(\\d{4,})$`);
  let maxSeq = 0;
  for (const raw of existingCodes) {
    if (!raw) continue;
    const match = String(raw).trim().match(regex);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}-${year}/${String(maxSeq + 1).padStart(4, "0")}`;
}

export interface CandidateDuplicateMatch {
  candidate: Candidate;
  matchedOn: Array<"email" | "telefone" | "bi">;
}

export function findDuplicateCandidate(
  candidates: Candidate[],
  probe: { email?: string; phone?: string; biNumber?: string; excludeId?: string },
): CandidateDuplicateMatch | null {
  const emailNorm = normalizeEmail(probe.email);
  const phoneNorm = normalizePhoneAO(probe.phone);
  const biNorm = normalizeBI(probe.biNumber);

  if (!emailNorm && !phoneNorm && !biNorm) return null;

  for (const c of candidates) {
    if (!c || (probe.excludeId && c.id === probe.excludeId)) continue;
    const matchedOn: Array<"email" | "telefone" | "bi"> = [];
    const cEmail = c.emailNormalized || normalizeEmail(c.email);
    const cPhone = c.phoneNormalized || normalizePhoneAO(c.phone);
    const cBi = c.biNormalized || normalizeBI(c.biNumber);

    if (emailNorm && cEmail && emailNorm === cEmail) matchedOn.push("email");
    if (phoneNorm && cPhone && phoneNorm.length >= 9 && phoneNorm === cPhone) matchedOn.push("telefone");
    if (biNorm && cBi && biNorm === cBi) matchedOn.push("bi");

    if (matchedOn.length > 0) {
      return { candidate: c, matchedOn };
    }
  }

  return null;
}

export function mapLegacyCandidateStatusToStage(
  status?: Candidate["status"] | string | null,
): ApplicationStage {
  switch (status) {
    case "applied":
      return "recebida";
    case "interviewing":
      return "entrevista";
    case "offered":
      return "proposta";
    case "hired":
      return "contratada";
    case "rejected":
      return "nao_selecionada";
    default:
      return "recebida";
  }
}

export function mapStageToLegacyCandidateStatus(
  stage: ApplicationStage,
): Candidate["status"] {
  switch (stage) {
    case "recebida":
    case "em_triagem":
    case "pre_selecionada":
      return "applied";
    case "entrevista":
    case "avaliacao_tecnica":
      return "interviewing";
    case "proposta":
      return "offered";
    case "contratada":
      return "hired";
    case "nao_selecionada":
    case "banco_talentos":
    default:
      return "rejected";
  }
}

/**
 * Ensures legacy records in `candidates` that don't yet have a dedicated
 * `job_applications` document remain visible and actionable inside the new 9-stage pipeline.
 */
export function mergeLegacyCandidatesIntoApplications(
  candidates: Candidate[],
  applications: JobApplication[],
  jobPostings: JobPosting[] = [],
): JobApplication[] {
  const linkedCandidateIds = new Set(applications.map((a) => a.candidateId));
  const legacyMapped: JobApplication[] = [];

  candidates.forEach((cand, idx) => {
    if (!cand || linkedCandidateIds.has(cand.id)) return;
    const matchedJob = jobPostings.find(
      (j) => j.title.trim().toLowerCase() === (cand.position || "").trim().toLowerCase(),
    );
    const createdYear = Number(String(cand.createdAt || "").slice(0, 4)) || new Date().getFullYear();
    legacyMapped.push({
      id: `legacy_${cand.id}`,
      companyId: cand.companyId || "amatec",
      branchId: cand.branchId,
      code: cand.code || `CAND-${createdYear}/${String(idx + 1).padStart(4, "0")}`,
      candidateId: cand.id,
      candidateName: cand.name,
      candidateEmail: cand.email,
      candidatePhone: cand.phone,
      jobPostingId: matchedJob?.id,
      jobTitle: cand.position || "Candidatura Geral",
      departmentId: matchedJob?.departmentId,
      departmentName: cand.department || matchedJob?.departmentName || "Geral",
      stage: mapLegacyCandidateStatusToStage(cand.status),
      source: cand.source || "manual",
      resumeUrl: cand.resumeUrl,
      resumePath: cand.resumePath,
      history: [
        {
          id: `hist_legacy_${cand.id}`,
          toStage: mapLegacyCandidateStatusToStage(cand.status),
          changedAt: cand.createdAt || new Date().toISOString(),
          changedById: "system",
          changedByName: "Registo Inicial",
          notes: cand.notes,
        },
      ],
      convertedEmployeeId: cand.convertedEmployeeId,
      convertedInternshipId: cand.convertedInternshipId,
      isLegacyCandidate: true,
      createdAt: cand.createdAt || new Date().toISOString(),
      updatedAt: cand.updatedAt || cand.createdAt,
      isTestData: cand.isTestData,
    });
  });

  return [...applications, ...legacyMapped].sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
  );
}

export function computeInterviewAverageScore(
  ev: Pick<
    InterviewEvaluation,
    | "technicalKnowledge"
    | "experience"
    | "communication"
    | "problemSolving"
    | "responsibility"
    | "organization"
    | "learningAbility"
    | "jobFit"
  >,
): number {
  const vals = [
    ev.technicalKnowledge,
    ev.experience,
    ev.communication,
    ev.problemSolving,
    ev.responsibility,
    ev.organization,
    ev.learningAbility,
    ev.jobFit,
  ].map((n) => Number(n) || 0);
  const sum = vals.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / vals.length) * 10) / 10;
}

export function computeTechnicalAssessmentTotals(
  scores: Array<{ score: number; maxScore: number }>,
  passingPercentage: number = 60,
): {
  totalScore: number;
  maxPossibleScore: number;
  percentage: number;
  passed: boolean;
} {
  const totalScore = scores.reduce((s, item) => s + Math.max(0, Number(item.score) || 0), 0);
  const maxPossibleScore = scores.reduce((s, item) => s + Math.max(0, Number(item.maxScore) || 0), 0);
  const percentage = maxPossibleScore > 0 ? Math.round((totalScore / maxPossibleScore) * 1000) / 10 : 0;
  return {
    totalScore: Math.round(totalScore * 10) / 10,
    maxPossibleScore: Math.round(maxPossibleScore * 10) / 10,
    percentage,
    passed: percentage >= passingPercentage,
  };
}

export function buildUtmTrackingUrl(
  baseCareersUrl: string,
  jobSlugOrId: string,
  params: {
    source: SocialPlatform | string;
    medium: string;
    campaign: string;
  },
): string {
  const cleanBase = String(baseCareersUrl || "").trim().replace(/\/+$/, "");
  if (!cleanBase) return "";
  const target = jobSlugOrId ? `${cleanBase}/${encodeURIComponent(jobSlugOrId)}` : cleanBase;
  const search = new URLSearchParams({
    utm_source: params.source || "amatec",
    utm_medium: params.medium || "social",
    utm_campaign: params.campaign || "recrutamento",
  });
  return `${target}?${search.toString()}`;
}

export function generateSocialCopyByPlatform(
  job: JobPosting,
  platform: SocialPlatform,
  trackingUrl: string,
  companyName: string = "AMA TEC",
): { caption: string; ctaText: string } {
  const reqs = (job.requirementsMandatory || []).slice(0, 4).map((r) => `• ${r}`).join("\n");
  const contractLabel =
    job.contractType === "estagio_academico"
      ? "Estágio Académico"
      : job.contractType === "estagio_profissional"
        ? "Estágio Profissional"
        : job.contractType === "efetivo"
          ? "Efetivo"
          : job.contractType === "tempo_determinado"
            ? "Tempo Determinado"
            : "Prestação de Serviços";

  const deadlineStr = job.deadline ? `Prazo: ${job.deadline}` : "Candidaturas abertas";

  switch (platform) {
    case "linkedin":
      return {
        ctaText: "Candidatar-se no Ama Tec Carreiras",
        caption: `Oportunidade na ${companyName}: ${job.title}\n\nDepartamento: ${job.departmentName} | Local: ${job.location} | Regime: ${contractLabel}\n\nProcuramos profissionais com:\n${reqs || "• Experiência comprovada na área"}\n\n${deadlineStr}. Submeta a sua candidatura oficial através do link: ${trackingUrl}\n\n#AmaTec #EmpregoAngola #Recrutamento #Carreiras`,
      };
    case "instagram":
      return {
        ctaText: "Link de candidatura na Bio / Link direto",
        caption: `ESTAMOS A RECRUTAR!\n\nVaga: ${job.title} (${job.departmentName})\nLocal: ${job.location} · ${contractLabel}\n\nRequisitos principais:\n${reqs || "• Perfil técnico e orientado a resultados"}\n\n${deadlineStr}.\nCandidate-se em: ${trackingUrl}\n\n#AmaTecCarreiras #VagasAngola #Luanda #Recrutamento`,
      };
    case "whatsapp":
    case "telegram":
      return {
        ctaText: "Candidatar-se agora",
        caption: `*VAGA ABERTA — ${companyName}*\n*Função:* ${job.title}\n*Departamento:* ${job.departmentName}\n*Local:* ${job.location}\n*Tipo:* ${contractLabel}\n\n${reqs ? `*Requisitos:*\n${reqs}\n\n` : ""}${deadlineStr}\n*Candidate-se aqui:* ${trackingUrl}`,
      };
    case "tiktok":
      return {
        ctaText: "Inscreva-se no Ama Tec Carreiras",
        caption: `Vaga aberta na ${companyName}: ${job.title} (${job.location}). ${deadlineStr}. Candidate-se pelo link: ${trackingUrl} #AmaTec #EmpregoAngola #Vagas`,
      };
    case "facebook":
    default:
      return {
        ctaText: "Enviar Candidatura",
        caption: `A ${companyName} está com processo de recrutamento aberto para: ${job.title}.\n\n• Área/Departamento: ${job.departmentName}\n• Local: ${job.location}\n• Contratação: ${contractLabel}\n• ${deadlineStr}\n\nRequisitos principais:\n${reqs || "• Experiência na área e sentido de responsabilidade"}\n\nSubmeta o seu CV de forma rápida e segura no Ama Tec Carreiras:\n${trackingUrl}`,
      };
  }
}

export function renderNotificationTemplate(
  templateBody: string,
  vars: Record<string, string | undefined>,
): string {
  return String(templateBody || "").replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    return vars[key] ?? "";
  });
}

export function buildEmployeeDraftFromCandidate(
  candidate: Candidate,
  application?: JobApplication,
  job?: JobPosting,
): {
  employee: Partial<Employee>;
  contract: Partial<EmployeeContract>;
} {
  const contractTypeMapped: EmployeeContract["contractType"] =
    application?.proposalDetails?.contractType === "estagio_academico" ||
    application?.proposalDetails?.contractType === "estagio_profissional" ||
    job?.contractType === "estagio_academico" ||
    job?.contractType === "estagio_profissional"
      ? "estagio"
      : job?.contractType === "tempo_determinado" ||
          application?.proposalDetails?.contractType === "tempo_determinado"
        ? "temporario"
        : job?.contractType === "prestacao_servicos" ||
            application?.proposalDetails?.contractType === "prestacao_servicos"
          ? "prestacao"
          : "efetivo";

  const baseSalary =
    application?.proposalDetails?.salaryOffered ||
    application?.proposalDetails?.stipendOffered ||
    job?.salaryMax ||
    job?.salaryMin ||
    job?.stipendAmount ||
    0;

  const startDate =
    application?.proposalDetails?.startDate || new Date().toISOString().slice(0, 10);

  return {
    employee: {
      name: candidate.name,
      email: candidate.email,
      phone: candidate.phone,
      biNumber: candidate.biNumber,
      nif: candidate.nif,
      address: candidate.address || candidate.location,
      department: job?.departmentName || application?.departmentName || candidate.department || "Geral",
      departmentId: job?.departmentId || application?.departmentId,
      jobRoleId: job?.jobRoleId,
      function: job?.title || application?.jobTitle || candidate.position,
      role: "tecnico",
      contractType: contractTypeMapped,
      baseSalary,
      admissionDate: startDate,
      status: "activo",
      cvUrl: candidate.resumeUrl || application?.resumeUrl,
      documents: (candidate.documents || []).map((d) => ({
        name: d.name,
        url: d.url || d.storagePath || "",
        type: d.type,
        uploadedAt: d.uploadedAt,
      })),
      employmentHistory: [
        {
          date: startDate,
          type: "admissao",
          title: `Admissão via Recrutamento (${application?.code || candidate.code || "RH"})`,
          details: `Candidato selecionado para ${job?.title || application?.jobTitle || candidate.position}.`,
        },
      ],
    },
    contract: {
      employeeName: candidate.name,
      contractType: contractTypeMapped,
      startDate,
      baseSalary,
      department: job?.departmentName || application?.departmentName || candidate.department || "Geral",
      jobTitle: job?.title || application?.jobTitle || candidate.position,
      status: "vigente",
      notes: `Gerado na conversão da candidatura ${application?.code || candidate.id}.`,
    },
  };
}

export interface RecruitmentAnalyticsSummary {
  openJobsCount: number;
  publishedOnCareersCount: number;
  totalCandidatesCount: number;
  totalApplicationsCount: number;
  pendingScreeningCount: number;
  scheduledInterviewsCount: number;
  inEvaluationCount: number;
  offersIssuedCount: number;
  hiredCount: number;
  activeInternshipsCount: number;
  talentPoolCount: number;
  conversionRatePct: number;
  avgTimeToHireDays: number | null;
  byStage: Array<{ stage: ApplicationStage; label: string; count: number }>;
  bySource: Array<{ source: string; label: string; count: number; hires: number }>;
  byDepartment: Array<{ department: string; openJobs: number; applications: number; hires: number }>;
}

export function computeRecruitmentAnalytics({
  jobs = [],
  candidates = [],
  applications = [],
  interviews = [],
  assessments = [],
  internships = [],
}: {
  jobs?: JobPosting[];
  candidates?: Candidate[];
  applications?: JobApplication[];
  interviews?: InterviewRecord[];
  assessments?: TechnicalAssessment[];
  internships?: InternshipRecord[];
}): RecruitmentAnalyticsSummary {
  const openJobs = jobs.filter((j) =>
    ["aprovada", "publicada", "em_aprovacao"].includes(j.status),
  );
  const publishedOnCareersCount = jobs.filter(
    (j) => j.status === "publicada" && j.careersSiteSync?.published,
  ).length;

  const pendingScreeningCount = applications.filter((a) =>
    ["recebida", "em_triagem", "pre_selecionada"].includes(a.stage),
  ).length;

  const scheduledInterviewsCount = interviews.filter((i) =>
    ["agendada", "confirmada", "reagendada"].includes(i.status),
  ).length;

  const inEvaluationCount =
    applications.filter((a) => ["entrevista", "avaliacao_tecnica"].includes(a.stage)).length +
    assessments.filter((t) => t.status === "pendente" || t.status === "em_curso").length;

  const offersIssuedCount = applications.filter((a) => a.stage === "proposta").length;
  const hiredApps = applications.filter((a) => a.stage === "contratada");
  const hiredCount = hiredApps.length;
  const activeInternshipsCount = internships.filter((i) => i.status === "ativo").length;
  const talentPoolCount =
    candidates.filter((c) => c.talentPool?.active).length +
    applications.filter((a) => a.stage === "banco_talentos").length;

  const conversionRatePct =
    applications.length > 0
      ? Math.round((hiredCount / applications.length) * 1000) / 10
      : 0;

  const hireDurationsDays = hiredApps
    .map((a) => {
      const start = Date.parse(a.createdAt || "");
      const end = Date.parse(a.closedAt || a.updatedAt || "");
      if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
      return Math.round((end - start) / 86400000);
    })
    .filter((d): d is number => d !== null);

  const avgTimeToHireDays =
    hireDurationsDays.length > 0
      ? Math.round((hireDurationsDays.reduce((s, d) => s + d, 0) / hireDurationsDays.length) * 10) / 10
      : null;

  const byStage = APPLICATION_PIPELINE_STAGES.map((st) => ({
    stage: st.id,
    label: st.label,
    count: applications.filter((a) => a.stage === st.id).length,
  }));

  const sourceMap = new Map<string, { count: number; hires: number }>();
  applications.forEach((a) => {
    const src = a.source || "manual";
    const cur = sourceMap.get(src) || { count: 0, hires: 0 };
    cur.count += 1;
    if (a.stage === "contratada") cur.hires += 1;
    sourceMap.set(src, cur);
  });

  const bySource = Array.from(sourceMap.entries())
    .map(([source, v]) => ({
      source,
      label: RECRUITMENT_SOURCE_LABELS[source as RecruitmentSource] || source,
      count: v.count,
      hires: v.hires,
    }))
    .sort((a, b) => b.count - a.count);

  const deptMap = new Map<string, { openJobs: number; applications: number; hires: number }>();
  jobs.forEach((j) => {
    const dept = j.departmentName || "Geral";
    const cur = deptMap.get(dept) || { openJobs: 0, applications: 0, hires: 0 };
    if (["aprovada", "publicada"].includes(j.status)) cur.openJobs += 1;
    deptMap.set(dept, cur);
  });
  applications.forEach((a) => {
    const dept = a.departmentName || "Geral";
    const cur = deptMap.get(dept) || { openJobs: 0, applications: 0, hires: 0 };
    cur.applications += 1;
    if (a.stage === "contratada") cur.hires += 1;
    deptMap.set(dept, cur);
  });

  const byDepartment = Array.from(deptMap.entries()).map(([department, v]) => ({
    department,
    ...v,
  }));

  return {
    openJobsCount: openJobs.length,
    publishedOnCareersCount,
    totalCandidatesCount: candidates.length,
    totalApplicationsCount: applications.length,
    pendingScreeningCount,
    scheduledInterviewsCount,
    inEvaluationCount,
    offersIssuedCount,
    hiredCount,
    activeInternshipsCount,
    talentPoolCount,
    conversionRatePct,
    avgTimeToHireDays,
    byStage,
    bySource,
    byDepartment,
  };
}

export const DEFAULT_TECHNICAL_TEST_TEMPLATES: TechnicalTestTemplate[] = [
  {
    id: "tpl_eletronica",
    name: "Teste Técnico — Eletrónica e Assistência Técnica",
    area: "eletronica",
    description: "Avaliação prática de diagnóstico em bancada, leitura de esquemas, uso de instrumentos e segurança.",
    durationMinutes: 90,
    passingPercentage: 65,
    isDefault: true,
    active: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    criteria: [
      { id: "diag", label: "Diagnóstico de avarias", description: "Isolamento lógico de falhas em placas e fontes", maxScore: 20, weight: 1.5 },
      { id: "comp", label: "Identificação de componentes", description: "Reconhecimento SMD/THT e equivalências", maxScore: 20, weight: 1 },
      { id: "esq", label: "Interpretação de esquemas", description: "Leitura de diagramas elétricos e datasheets", maxScore: 20, weight: 1 },
      { id: "inst", label: "Instrumentos de medição", description: "Multímetro, osciloscópio e fonte de bancada", maxScore: 20, weight: 1.2 },
      { id: "seg", label: "Procedimentos de segurança", description: "Descarga de condensadores, ESD e EPI", maxScore: 20, weight: 1.3 },
      { id: "rep", label: "Capacidade de reparação e soldadura", description: "Qualidade da execução prática", maxScore: 20, weight: 1.5 },
    ],
  },
  {
    id: "tpl_informatica",
    name: "Teste Técnico — Informática e Sistemas",
    area: "informatica",
    description: "Redes, hardware, sistemas operativos, software e diagnóstico de infraestrutura.",
    durationMinutes: 75,
    passingPercentage: 65,
    isDefault: true,
    active: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    criteria: [
      { id: "redes", label: "Redes e Conectividade", description: "TCP/IP, VLANs, routers e cablagem", maxScore: 20, weight: 1 },
      { id: "sistemas", label: "Sistemas Operativos e Servidores", description: "Windows/Linux, permissões e backups", maxScore: 20, weight: 1 },
      { id: "hardware", label: "Hardware e Montagem", description: "Manutenção de desktops, portáteis e servidores", maxScore: 20, weight: 1 },
      { id: "software", label: "Software e Suporte", description: "Instalação, drivers e segurança básica", maxScore: 20, weight: 1 },
      { id: "diag_ti", label: "Diagnóstico de Incidentes", description: "Metodologia de resolução de problemas", maxScore: 20, weight: 1.2 },
    ],
  },
  {
    id: "tpl_administracao",
    name: "Teste Técnico — Administração e Contabilidade",
    area: "administracao",
    description: "Organização documental, Excel avançado, processamento administrativo e noções contabilísticas.",
    durationMinutes: 60,
    passingPercentage: 65,
    isDefault: true,
    active: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    criteria: [
      { id: "org", label: "Organização documental e arquivo", maxScore: 20, weight: 1 },
      { id: "excel", label: "Excel (fórmulas, tabelas e controlo)", maxScore: 20, weight: 1.3 },
      { id: "proc", label: "Processamento administrativo", maxScore: 20, weight: 1 },
      { id: "contab", label: "Noções contabilísticas e fiscais (AGT/IRT)", maxScore: 20, weight: 1.2 },
    ],
  },
  {
    id: "tpl_atendimento",
    name: "Teste Técnico — Atendimento e Vendas",
    area: "atendimento",
    description: "Comunicação, abordagem consultiva, gestão de objeções, registo de pedidos e postura profissional.",
    durationMinutes: 45,
    passingPercentage: 65,
    isDefault: true,
    active: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    criteria: [
      { id: "com", label: "Comunicação e Clareza", maxScore: 20, weight: 1.2 },
      { id: "vendas", label: "Abordagem Comercial e Vendas", maxScore: 20, weight: 1.2 },
      { id: "objecoes", label: "Gestão de Objeções e Reclamações", maxScore: 20, weight: 1.2 },
      { id: "registo", label: "Registo de Pedidos e CRM/ERP", maxScore: 20, weight: 1 },
      { id: "postura", label: "Postura Profissional e Empatia", maxScore: 20, weight: 1 },
    ],
  },
  {
    id: "tpl_logistica",
    name: "Teste Técnico — Logística e Stock",
    area: "logistica",
    description: "Controlo de inventário, organização de armazém, conferência de entregas e registos no sistema.",
    durationMinutes: 50,
    passingPercentage: 65,
    isDefault: true,
    active: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    criteria: [
      { id: "inv", label: "Controlo de Inventário e Contagens", maxScore: 20, weight: 1.3 },
      { id: "arm", label: "Organização de Armazém e Peças", maxScore: 20, weight: 1.1 },
      { id: "conf", label: "Conferência de Entradas e Guias", maxScore: 20, weight: 1.1 },
      { id: "sis", label: "Rigor nos Registos do Sistema", maxScore: 20, weight: 1 },
    ],
  },
];

export const DEFAULT_RECRUITMENT_NOTIFICATION_TEMPLATES: RecruitmentNotificationTemplate[] = [
  {
    id: "tpl_notif_candidatura_recebida",
    eventKey: "candidatura_recebida",
    name: "Confirmação de Candidatura Recebida",
    channel: "ambos",
    subject: "Candidatura Recebida — {{vaga}} ({{codigo}})",
    bodyTemplate:
      "Olá {{nome}}, confirmamos a receção da sua candidatura para a vaga {{vaga}} na {{empresa}} (Código: {{codigo}}). A nossa equipa de Recursos Humanos irá analisar o seu perfil e entrará em contacto.",
    active: true,
  },
  {
    id: "tpl_notif_convite_entrevista",
    eventKey: "convite_entrevista",
    name: "Convite para Entrevista",
    channel: "ambos",
    subject: "Convite para Entrevista — {{vaga}}",
    bodyTemplate:
      "Olá {{nome}}, temos o prazer de o(a) convidar para uma entrevista referente à vaga {{vaga}} ({{codigo}}). Data: {{data}} às {{hora}}. Modalidade/Local: {{local}}. Por favor confirme a sua disponibilidade.",
    active: true,
  },
  {
    id: "tpl_notif_confirmacao_entrevista",
    eventKey: "confirmacao_entrevista",
    name: "Confirmação / Lembrete de Entrevista",
    channel: "ambos",
    subject: "Confirmação de Entrevista — {{data}} às {{hora}}",
    bodyTemplate:
      "Olá {{nome}}, relembramos a sua entrevista para {{vaga}} agendada para {{data}} às {{hora}} ({{local}}). Contamos consigo.",
    active: true,
  },
  {
    id: "tpl_notif_teste_tecnico",
    eventKey: "teste_tecnico",
    name: "Convocatória de Teste Técnico",
    channel: "ambos",
    subject: "Avaliação Técnica — {{vaga}}",
    bodyTemplate:
      "Olá {{nome}}, avançou para a fase de Avaliação Técnica da vaga {{vaga}} ({{codigo}}). Detalhes: {{data}} às {{hora}} — {{local}}.",
    active: true,
  },
  {
    id: "tpl_notif_proposta_emprego",
    eventKey: "proposta_emprego",
    name: "Envio de Proposta de Emprego / Estágio",
    channel: "ambos",
    subject: "Proposta Oficial — {{vaga}} ({{empresa}})",
    bodyTemplate:
      "Parabéns {{nome}}! A {{empresa}} tem o gosto de lhe apresentar uma proposta para a função de {{vaga}} (Candidatura {{codigo}}). Entraremos em contacto para formalizar os termos de integração.",
    active: true,
  },
  {
    id: "tpl_notif_nao_selecao",
    eventKey: "nao_selecao",
    name: "Comunicação de Não Seleção",
    channel: "email",
    subject: "Atualização da Candidatura {{codigo}} — {{vaga}}",
    bodyTemplate:
      "Olá {{nome}}, agradecemos sinceramente o seu interesse na {{empresa}} e o tempo dedicado ao processo para {{vaga}}. Nesta etapa optámos por seguir com outro perfil, mas valorizamos o seu percurso e desejamos-lhe sucesso.",
    active: true,
  },
  {
    id: "tpl_notif_banco_talentos",
    eventKey: "banco_talentos",
    name: "Inclusão no Banco de Talentos",
    channel: "email",
    subject: "O seu perfil integra agora o Banco de Talentos {{empresa}}",
    bodyTemplate:
      "Olá {{nome}}, o seu perfil foi selecionado para o Banco de Talentos da {{empresa}} ({{codigo}}). Assim que surgir uma oportunidade alinhada às suas competências, entraremos em contacto.",
    active: true,
  },
  {
    id: "tpl_notif_boas_vindas_admissao",
    eventKey: "boas_vindas_admissao",
    name: "Boas-Vindas e Integração",
    channel: "ambos",
    subject: "Bem-vindo(a) à equipa {{empresa}}!",
    bodyTemplate:
      "Bem-vindo(a) {{nome}}! A sua admissão para {{vaga}} foi concluída com sucesso. A nossa equipa de RH partilhará o plano de integração e entrega de documentos.",
    active: true,
  },
];
