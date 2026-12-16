import { describe, expect, it } from "vitest";
import type {
  Candidate,
  InterviewRecord,
  InternshipRecord,
  JobApplication,
  JobPosting,
  TechnicalAssessment,
} from "../../types";
import {
  APPLICATION_PIPELINE_STAGES,
  buildEmployeeDraftFromCandidate,
  buildUtmTrackingUrl,
  computeInterviewAverageScore,
  computeRecruitmentAnalytics,
  computeTechnicalAssessmentTotals,
  DEFAULT_RECRUITMENT_NOTIFICATION_TEMPLATES,
  DEFAULT_TECHNICAL_TEST_TEMPLATES,
  findDuplicateCandidate,
  generateJobSlug,
  generateSequentialCode,
  generateSocialCopyByPlatform,
  mergeLegacyCandidatesIntoApplications,
  normalizeBI,
  normalizeEmail,
  normalizePhoneAO,
  renderNotificationTemplate,
} from "../recruitmentUtils";

describe("Strategic Recruitment Utilities (Ama Tec 365)", () => {
  it("normalizes Angola phone numbers (+244 / 244 / 9 digits), email, and BI", () => {
    expect(normalizeEmail("  Ana.Silva@AmaTec.AO ")).toBe("ana.silva@amatec.ao");
    expect(normalizePhoneAO("+244 923 456 789")).toBe("923456789");
    expect(normalizePhoneAO("244923456789")).toBe("923456789");
    expect(normalizePhoneAO("923-456-789")).toBe("923456789");
    expect(normalizeBI(" 005482910la041 ")).toBe("005482910LA041");
  });

  it("generates sequential codes and clean slugs", () => {
    expect(
      generateSequentialCode("VAG", ["VAG-2026/0001", "VAG-2026/0004", "VAG-2025/0099"], 2026),
    ).toBe("VAG-2026/0005");
    expect(generateSequentialCode("CAND", [], 2026)).toBe("CAND-2026/0001");
    expect(generateJobSlug("Técnico de Eletrónica Sénior", "VAG-2026/0001")).toBe(
      "tecnico-de-eletronica-senior-vag-2026-0001",
    );
  });

  it("detects duplicate candidates across email, AO phone formats, and BI", () => {
    const candidates: Candidate[] = [
      {
        id: "cand_1",
        name: "Mateus João",
        email: "mateus@example.com",
        phone: "+244 923 111 222",
        biNumber: "001234567LA042",
        position: "Técnico de Eletrónica",
        status: "applied",
        createdAt: "2026-01-10T10:00:00.000Z",
      },
    ];

    const byEmail = findDuplicateCandidate(candidates, { email: "MATEUS@EXAMPLE.COM" });
    expect(byEmail?.candidate.id).toBe("cand_1");
    expect(byEmail?.matchedOn).toContain("email");

    const byPhone = findDuplicateCandidate(candidates, { phone: "923111222" });
    expect(byPhone?.candidate.id).toBe("cand_1");
    expect(byPhone?.matchedOn).toContain("telefone");

    const byBi = findDuplicateCandidate(candidates, { biNumber: "001234567la042" });
    expect(byBi?.candidate.id).toBe("cand_1");
    expect(byBi?.matchedOn).toContain("bi");

    expect(
      findDuplicateCandidate(candidates, { email: "mateus@example.com", excludeId: "cand_1" }),
    ).toBeNull();
  });

  it("merges legacy candidates into the 9-stage pipeline without losing records", () => {
    expect(APPLICATION_PIPELINE_STAGES).toHaveLength(9);

    const legacyCandidates: Candidate[] = [
      {
        id: "leg_1",
        name: "João Paulo",
        email: "joao@example.com",
        phone: "922000111",
        position: "Técnico de Informática",
        status: "interviewing",
        createdAt: "2026-02-01T08:00:00.000Z",
      },
      {
        id: "cand_2",
        name: "Maria Rosa",
        email: "maria@example.com",
        phone: "922000222",
        position: "Contabilista",
        status: "applied",
        createdAt: "2026-02-02T08:00:00.000Z",
      },
    ];

    const existingApps: JobApplication[] = [
      {
        id: "app_2",
        code: "CAND-2026/0002",
        candidateId: "cand_2",
        candidateName: "Maria Rosa",
        candidateEmail: "maria@example.com",
        candidatePhone: "922000222",
        jobTitle: "Contabilista",
        stage: "avaliacao_tecnica",
        source: "amatec_carreiras",
        history: [],
        createdAt: "2026-02-02T09:00:00.000Z",
      },
    ];

    const merged = mergeLegacyCandidatesIntoApplications(legacyCandidates, existingApps, []);
    expect(merged).toHaveLength(2);
    const legApp = merged.find((a) => a.candidateId === "leg_1");
    expect(legApp?.stage).toBe("entrevista");
    expect(legApp?.isLegacyCandidate).toBe(true);
  });

  it("computes 8-criteria interview averages and technical assessment pass/fail totals", () => {
    const avg = computeInterviewAverageScore({
      technicalKnowledge: 5,
      experience: 4,
      communication: 4,
      problemSolving: 5,
      responsibility: 5,
      organization: 4,
      learningAbility: 5,
      jobFit: 4,
    });
    expect(avg).toBe(4.5);

    expect(DEFAULT_TECHNICAL_TEST_TEMPLATES.map((t) => t.area)).toEqual([
      "eletronica",
      "informatica",
      "administracao",
      "atendimento",
      "logistica",
    ]);

    const resPass = computeTechnicalAssessmentTotals(
      [
        { score: 16, maxScore: 20 },
        { score: 14, maxScore: 20 },
      ],
      65,
    );
    expect(resPass.percentage).toBe(75);
    expect(resPass.passed).toBe(true);

    const resFail = computeTechnicalAssessmentTotals(
      [
        { score: 10, maxScore: 20 },
        { score: 10, maxScore: 20 },
      ],
      65,
    );
    expect(resFail.percentage).toBe(50);
    expect(resFail.passed).toBe(false);
  });

  it("builds UTM tracking URLs, social captions, notification templates, and employee onboarding drafts", () => {
    const url = buildUtmTrackingUrl("https://example.com/carreiras/", "tec-eletronica", {
      source: "linkedin",
      medium: "social",
      campaign: "recrutamento-q1",
    });
    expect(url).toContain("https://example.com/carreiras/tec-eletronica?");
    expect(url).toContain("utm_source=linkedin");
    expect(url).toContain("utm_campaign=recrutamento-q1");
    expect(
      buildUtmTrackingUrl("", "tec-eletronica", {
        source: "linkedin",
        medium: "social",
        campaign: "recrutamento-q1",
      }),
    ).toBe("");

    const job: JobPosting = {
      id: "job_1",
      code: "VAG-2026/0001",
      title: "Técnico de Eletrónica",
      departmentName: "Assistência Técnica",
      area: "eletronica",
      workMode: "presencial",
      location: "Luanda",
      contractType: "efetivo",
      positionsCount: 2,
      salaryMin: 180000,
      salaryMax: 240000,
      description: "Reparação de placas e fontes.",
      requirementsMandatory: ["Multímetro", "Soldadura SMD"],
      requirementsDesirable: [],
      benefits: [],
      status: "publicada",
      createdBy: "u1",
      createdAt: "2026-01-01T00:00:00.000Z",
    };

    const social = generateSocialCopyByPlatform(job, "whatsapp", url, "AMA TEC");
    expect(social.caption).toContain("Técnico de Eletrónica");
    expect(social.caption).toContain(url);

    const tpl = DEFAULT_RECRUITMENT_NOTIFICATION_TEMPLATES[0];
    const msg = renderNotificationTemplate(tpl.bodyTemplate, {
      nome: "Pedro",
      vaga: "Técnico de Eletrónica",
      empresa: "AMA TEC",
      codigo: "CAND-2026/0001",
    });
    expect(msg).toContain("Olá Pedro");
    expect(msg).toContain("CAND-2026/0001");

    const draft = buildEmployeeDraftFromCandidate(
      {
        id: "c1",
        name: "Pedro Costa",
        email: "pedro@example.com",
        phone: "923444555",
        biNumber: "001122334LA041",
        position: "Técnico de Eletrónica",
        status: "offered",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "app_1",
        code: "CAND-2026/0001",
        candidateId: "c1",
        candidateName: "Pedro Costa",
        candidateEmail: "pedro@example.com",
        candidatePhone: "923444555",
        jobPostingId: "job_1",
        jobTitle: "Técnico de Eletrónica",
        departmentName: "Assistência Técnica",
        stage: "proposta",
        source: "amatec_carreiras",
        proposalDetails: {
          salaryOffered: 210000,
          startDate: "2026-03-01",
          contractType: "efetivo",
        },
        history: [],
        createdAt: "2026-01-10T00:00:00.000Z",
      },
      job,
    );

    expect(draft.employee.baseSalary).toBe(210000);
    expect(draft.employee.status).toBe("activo");
    expect(draft.contract.contractType).toBe("efetivo");
    expect(draft.contract.status).toBe("vigente");
  });

  it("computes recruitment dashboard & report analytics accurately", () => {
    const jobs: JobPosting[] = [
      {
        id: "j1",
        code: "VAG-2026/0001",
        title: "Técnico Eletrónica",
        departmentName: "Técnica",
        area: "eletronica",
        workMode: "presencial",
        location: "Luanda",
        contractType: "efetivo",
        positionsCount: 2,
        description: "",
        requirementsMandatory: [],
        requirementsDesirable: [],
        benefits: [],
        status: "publicada",
        careersSiteSync: { published: true },
        createdBy: "u1",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ];
    const apps: JobApplication[] = [
      {
        id: "a1",
        code: "CAND-2026/0001",
        candidateId: "c1",
        candidateName: "Ana",
        candidateEmail: "ana@x.com",
        candidatePhone: "923111111",
        jobPostingId: "j1",
        jobTitle: "Técnico Eletrónica",
        departmentName: "Técnica",
        stage: "contratada",
        source: "linkedin",
        history: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        closedAt: "2026-01-11T00:00:00.000Z",
      },
      {
        id: "a2",
        code: "CAND-2026/0002",
        candidateId: "c2",
        candidateName: "Bruno",
        candidateEmail: "bruno@x.com",
        candidatePhone: "923222222",
        jobPostingId: "j1",
        jobTitle: "Técnico Eletrónica",
        departmentName: "Técnica",
        stage: "recebida",
        source: "amatec_carreiras",
        history: [],
        createdAt: "2026-01-05T00:00:00.000Z",
      },
    ];
    const summary = computeRecruitmentAnalytics({
      jobs,
      candidates: [],
      applications: apps,
      interviews: [
        {
          id: "i1",
          applicationId: "a2",
          candidateId: "c2",
          candidateName: "Bruno",
          jobTitle: "Técnico Eletrónica",
          scheduledAt: "2026-01-12T10:00:00",
          durationMinutes: 45,
          modality: "presencial",
          interviewerId: "u1",
          interviewerName: "RH",
          status: "agendada",
          createdBy: "u1",
          createdAt: "2026-01-06T00:00:00Z",
        } as InterviewRecord,
      ],
      assessments: [] as TechnicalAssessment[],
      internships: [
        {
          id: "est1",
          code: "EST-2026/0001",
          fullName: "Carla",
          email: "carla@x.com",
          phone: "923333333",
          internshipType: "profissional",
          departmentName: "Técnica",
          startDate: "2026-01-01",
          endDate: "2026-06-01",
          activityPlan: "Suporte",
          status: "ativo",
          evaluations: [],
          createdAt: "2026-01-01T00:00:00Z",
        } as InternshipRecord,
      ],
    });

    expect(summary.openJobsCount).toBe(1);
    expect(summary.publishedOnCareersCount).toBe(1);
    expect(summary.hiredCount).toBe(1);
    expect(summary.activeInternshipsCount).toBe(1);
    expect(summary.scheduledInterviewsCount).toBe(1);
    expect(summary.conversionRatePct).toBe(50);
    expect(summary.avgTimeToHireDays).toBe(10);
  });
});
