import type { Express, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import crypto from "crypto";
import { Resend } from "resend";
import { FieldValue } from "firebase-admin/firestore";
import { uploadPrivateServerFile } from "../files/fileRoutes.ts";
import { getNotificationChannelStatus } from "../scheduling/schedulingHandlers.ts";
import { isAdminPermissionError } from "../portalLookup.ts";
import { escapeHtml } from "../htmlUtils.ts";
import {
  generateJobSlug,
  generateSequentialCode,
  normalizeBI,
  normalizeEmail,
  normalizePhoneAO,
} from "../../../src/lib/recruitmentUtils.ts";

function respondRecruitmentError(res: Response, err: any, fallbackMessage: string) {
  if (isAdminPermissionError(err)) {
    return res.status(503).json({
      error: "Serviço de recrutamento temporariamente indisponível neste ambiente.",
      code: "ADMIN_PERMISSION_DENIED",
    });
  }
  const msg = String(err?.message || "");
  if (msg === "STORAGE_NOT_CONFIGURED") {
    return res.status(503).json({
      error: "Armazenamento de ficheiros não configurado para receber o currículo.",
      code: "storage_not_configured",
    });
  }
  if (msg === "INVALID_FILE_PATH") {
    return res.status(400).json({ error: "Nome de ficheiro do currículo inválido." });
  }
  if (msg === "UNSUPPORTED_FILE_TYPE") {
    return res.status(415).json({ error: "Tipo de ficheiro do currículo não suportado." });
  }
  if (msg === "INVALID_FILE_SIZE") {
    return res.status(413).json({ error: "Currículo vazio ou acima do limite permitido (3 MB)." });
  }
  if (msg.startsWith("SUPABASE_")) {
    return res.status(502).json({ error: "Falha ao guardar o currículo no serviço de armazenamento." });
  }
  return res.status(500).json({ error: fallbackMessage });
}

export interface RecruitmentRoutesDeps {
  adminDb: any;
  requireStaffRole: (roles: string[]) => any;
}

function normalizePhoneDigits(phone?: string | null): string {
  return String(phone || "").replace(/\D/g, "");
}

export function getRecruitmentIntegrationStatus() {
  const base = getNotificationChannelStatus();
  const storageConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

  const facebookConfigured = Boolean(
    process.env.META_PAGE_ACCESS_TOKEN && process.env.META_PAGE_ID,
  );
  const instagramConfigured = Boolean(
    process.env.META_PAGE_ACCESS_TOKEN && process.env.IG_USER_ID,
  );
  const linkedinConfigured = Boolean(
    process.env.LINKEDIN_ACCESS_TOKEN && process.env.LINKEDIN_ORG_URN,
  );
  const telegramConfigured = Boolean(
    process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID,
  );

  return {
    storage: {
      configured: storageConfigured,
      status: storageConfigured ? "operational" : "not_configured",
      missingEnvVars: [
        ...(!process.env.SUPABASE_URL ? ["SUPABASE_URL"] : []),
        ...(!process.env.SUPABASE_SERVICE_ROLE_KEY ? ["SUPABASE_SERVICE_ROLE_KEY"] : []),
      ],
    },
    email: base.email,
    whatsapp: base.whatsapp,
    social: {
      facebook: {
        configured: facebookConfigured,
        mode: facebookConfigured ? "api_oficial" : "assistida",
        missingEnvVars: [
          ...(!process.env.META_PAGE_ACCESS_TOKEN ? ["META_PAGE_ACCESS_TOKEN"] : []),
          ...(!process.env.META_PAGE_ID ? ["META_PAGE_ID"] : []),
        ],
      },
      instagram: {
        configured: instagramConfigured,
        mode: instagramConfigured ? "api_oficial" : "assistida",
        missingEnvVars: [
          ...(!process.env.META_PAGE_ACCESS_TOKEN ? ["META_PAGE_ACCESS_TOKEN"] : []),
          ...(!process.env.IG_USER_ID ? ["IG_USER_ID"] : []),
        ],
      },
      linkedin: {
        configured: linkedinConfigured,
        mode: linkedinConfigured ? "api_oficial" : "assistida",
        missingEnvVars: [
          ...(!process.env.LINKEDIN_ACCESS_TOKEN ? ["LINKEDIN_ACCESS_TOKEN"] : []),
          ...(!process.env.LINKEDIN_ORG_URN ? ["LINKEDIN_ORG_URN"] : []),
        ],
      },
      telegram: {
        configured: telegramConfigured,
        mode: telegramConfigured ? "api_oficial" : "assistida",
        missingEnvVars: [
          ...(!process.env.TELEGRAM_BOT_TOKEN ? ["TELEGRAM_BOT_TOKEN"] : []),
          ...(!process.env.TELEGRAM_CHAT_ID ? ["TELEGRAM_CHAT_ID"] : []),
        ],
      },
      tiktok: {
        configured: false,
        mode: "assistida",
        missingEnvVars: ["TIKTOK_CONTENT_POSTING_TOKEN"],
      },
      whatsapp: {
        configured: base.whatsapp.configured,
        mode: base.whatsapp.configured ? "api_oficial" : "assistida",
        missingEnvVars: base.whatsapp.missingEnvVars,
      },
    },
  };
}

function sanitizePublicJobPosting(id: string, data: Record<string, any>) {
  return {
    id,
    code: data.code || "",
    slug: data.slug || generateJobSlug(data.title || "vaga", data.code || id),
    title: data.title || "",
    departmentName: data.departmentName || "Geral",
    area: data.area || "outro",
    workMode: data.workMode || "presencial",
    location: data.location || "Luanda, Angola",
    contractType: data.contractType || "efetivo",
    positionsCount: Number(data.positionsCount) || 1,
    deadline: data.deadline || null,
    description: data.description || "",
    requirementsMandatory: Array.isArray(data.requirementsMandatory) ? data.requirementsMandatory : [],
    requirementsDesirable: Array.isArray(data.requirementsDesirable) ? data.requirementsDesirable : [],
    benefits: Array.isArray(data.benefits) ? data.benefits : [],
    ...(data.salaryVisible === true
      ? {
          salaryMin: data.salaryMin ?? null,
          salaryMax: data.salaryMax ?? null,
          stipendAmount: data.stipendAmount ?? null,
        }
      : {}),
    publishedAt: data.careersSiteSync?.publishedAt || data.updatedAt || data.createdAt || null,
    externalUrl: data.careersSiteSync?.externalUrl || null,
  };
}

async function sendRecruitmentChannelMessage(params: {
  channel: "email" | "whatsapp" | "ambos";
  recipientEmail?: string | null;
  recipientPhone?: string | null;
  subject: string;
  message: string;
}) {
  const status = getNotificationChannelStatus();
  const nowIso = new Date().toISOString();
  const result: Record<string, any> = {};

  if (params.channel === "email" || params.channel === "ambos") {
    if (!params.recipientEmail) {
      result.email = { status: "skipped", reason: "Candidato sem email." };
    } else if (!status.email.configured) {
      result.email = { status: "not_configured", reason: status.email.instructions };
    } else {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const sendRes = await resend.emails.send({
          from: process.env.EMAIL_FROM || "Ama Tec Carreiras <onboarding@resend.dev>",
          to: params.recipientEmail,
          subject: params.subject,
          html: `<div style="font-family:sans-serif;line-height:1.5;color:#0f172a;padding:16px">
            <h2 style="margin:0 0 12px">${escapeHtml(params.subject)}</h2>
            <p style="white-space:pre-line">${escapeHtml(params.message)}</p>
            <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0"/>
            <small style="color:#64748b">AMA TEC PRESTAÇÃO DE SERVIÇOS & COMÉRCIO GERAL (SU) · Recursos Humanos</small>
          </div>`,
        });
        result.email = sendRes.error
          ? { status: "failed", reason: sendRes.error.message }
          : { status: "sent", sentAt: nowIso, providerId: sendRes.data?.id };
      } catch (err: any) {
        result.email = { status: "failed", reason: err?.message || "Erro ao enviar email" };
      }
    }
  }

  if (params.channel === "whatsapp" || params.channel === "ambos") {
    if (!params.recipientPhone) {
      result.whatsapp = { status: "skipped", reason: "Candidato sem telefone/WhatsApp." };
    } else if (!status.whatsapp.configured) {
      result.whatsapp = { status: "not_configured", reason: status.whatsapp.instructions };
    } else {
      try {
        const digits = normalizePhoneDigits(params.recipientPhone);
        const formatted = digits.length === 9 ? `244${digits}` : digits;
        const response = await fetch(
          `https://graph.facebook.com/v19.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${process.env.WHATSAPP_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: formatted,
              type: "text",
              text: { body: `${params.subject}\n\n${params.message}` },
            }),
          },
        );
        const json: any = await response.json().catch(() => ({}));
        if (!response.ok) {
          result.whatsapp = { status: "failed", reason: json?.error?.message || `HTTP ${response.status}` };
        } else {
          result.whatsapp = { status: "sent", sentAt: nowIso, providerId: json?.messages?.[0]?.id || null };
        }
      } catch (err: any) {
        result.whatsapp = { status: "failed", reason: err?.message || "Erro WhatsApp" };
      }
    }
  }

  const statuses = Object.values(result).map((r: any) => r?.status);
  let overallStatus: "enviada" | "parcial" | "nao_configurado" | "falha" = "nao_configurado";
  if (statuses.some((s) => s === "sent") && statuses.every((s) => s === "sent" || s === "skipped")) {
    overallStatus = "enviada";
  } else if (statuses.some((s) => s === "sent")) {
    overallStatus = "parcial";
  } else if (statuses.some((s) => s === "failed")) {
    overallStatus = "falha";
  } else {
    overallStatus = "nao_configurado";
  }

  return { overallStatus, channelResults: result };
}

export function registerRecruitmentRoutes(app: Express, deps: RecruitmentRoutesDeps) {
  const { adminDb, requireStaffRole } = deps;

  const publicCareersLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados pedidos ao portal Ama Tec Carreiras. Tente novamente dentro de alguns minutos." },
  });

  const publicApplyLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Limite de submissões atingido. Por favor aguarde antes de enviar nova candidatura." },
  });

  // 1. PUBLIC READ: Lista sanitizada de vagas publicadas no Ama Tec Carreiras
  app.get("/api/careers/jobs", publicCareersLimiter, async (req: Request, res: Response) => {
    try {
      const areaFilter = typeof req.query.area === "string" ? req.query.area.trim().toLowerCase() : "";
      const deptFilter = typeof req.query.department === "string" ? req.query.department.trim().toLowerCase() : "";
      const contractFilter = typeof req.query.contractType === "string" ? req.query.contractType.trim().toLowerCase() : "";

      const snap = await adminDb
        .collection("job_postings")
        .where("status", "==", "publicada")
        .limit(100)
        .get();

      const nowIso = new Date().toISOString().slice(0, 10);
      const jobs = snap.docs
        .map((d: any) => ({ id: d.id, ...(d.data() || {}) }))
        .filter((j: any) => j.careersSiteSync?.published === true)
        .filter((j: any) => !j.deadline || String(j.deadline).slice(0, 10) >= nowIso)
        .filter((j: any) => (!areaFilter || String(j.area || "").toLowerCase() === areaFilter))
        .filter((j: any) => (!deptFilter || String(j.departmentName || "").toLowerCase().includes(deptFilter)))
        .filter((j: any) => (!contractFilter || String(j.contractType || "").toLowerCase() === contractFilter))
        .map((j: any) => sanitizePublicJobPosting(j.id, j));

      res.setHeader("Cache-Control", "public, max-age=60");
      return res.json({
        company: "AMA TEC PRESTAÇÃO DE SERVIÇOS & COMÉRCIO GERAL (SU)",
        brand: "Ama Tec Carreiras",
        total: jobs.length,
        jobs,
      });
    } catch (err: any) {
      console.error("[careers/jobs] erro:", err?.message || err);
      return respondRecruitmentError(res, err, "Erro ao consultar vagas publicadas.");
    }
  });

  // 2. PUBLIC READ: Detalhe sanitizado de vaga por ID ou Slug
  app.get("/api/careers/jobs/:slugOrId", publicCareersLimiter, async (req: Request, res: Response) => {
    try {
      const target = String(req.params.slugOrId || "").trim();
      if (!target) return res.status(400).json({ error: "Identificador de vaga em falta." });

      let jobData: any = null;
      if (!target.includes("/")) {
        const directSnap = await adminDb.collection("job_postings").doc(target).get();
        jobData = directSnap.exists ? { id: directSnap.id, ...(directSnap.data() || {}) } : null;
      }

      if (!jobData) {
        const bySlug = await adminDb
          .collection("job_postings")
          .where("slug", "==", target)
          .limit(1)
          .get();
        if (!bySlug.empty) {
          const d = bySlug.docs[0];
          jobData = { id: d.id, ...(d.data() || {}) };
        }
      }

      if (!jobData || jobData.status !== "publicada" || !jobData.careersSiteSync?.published) {
        return res.status(404).json({ error: "Vaga não encontrada ou já encerrada." });
      }

      return res.json({ job: sanitizePublicJobPosting(jobData.id, jobData) });
    } catch (err: any) {
      console.error("[careers/jobs/:id] erro:", err?.message || err);
      return respondRecruitmentError(res, err, "Erro ao carregar detalhe da vaga.");
    }
  });

  // 3. PUBLIC TRACKING: Registar clique UTM de campanha de recrutamento
  app.post("/api/careers/campaigns/track", publicCareersLimiter, async (req: Request, res: Response) => {
    try {
      const { utmCampaign, campaignId } = req.body || {};
      if (!utmCampaign && !campaignId) {
        return res.status(400).json({ error: "Identificador de campanha em falta." });
      }

      let targetRef: any = null;
      if (campaignId && typeof campaignId === "string") {
        const snap = await adminDb.collection("recruitment_campaigns").doc(campaignId).get();
        if (snap.exists) targetRef = snap.ref;
      } else if (utmCampaign && typeof utmCampaign === "string") {
        const snap = await adminDb
          .collection("recruitment_campaigns")
          .where("utmCampaign", "==", utmCampaign.trim())
          .limit(1)
          .get();
        if (!snap.empty) targetRef = snap.docs[0].ref;
      }

      if (targetRef) {
        await targetRef.update({ clicksCount: FieldValue.increment(1), updatedAt: new Date().toISOString() });
      }
      return res.json({ tracked: Boolean(targetRef) });
    } catch {
      return res.json({ tracked: false });
    }
  });

  // 4. PUBLIC / WEBSITE APPLY: Receção segura de candidaturas do Ama Tec Carreiras
  app.post("/api/careers/apply", publicApplyLimiter, async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, any>;
    const nowIso = new Date().toISOString();

    // Anti-spam honeypot
    if (body.website_hp && String(body.website_hp).trim() !== "") {
      return res.status(400).json({ error: "Submissão rejeitada." });
    }

    // Optional Bearer token validation if provided by external site
    const authHeader = req.headers.authorization;
    let verifiedWebhookToken = false;
    try {
      const companySnap = await adminDb.collection("companies").doc("amatec").get();
      const companyData = companySnap.exists ? companySnap.data() || {} : {};
      const careersEnabled = companyData?.careersIntegration?.enabled !== false;
      if (!careersEnabled) {
        return res.status(403).json({ error: "A receção de candidaturas online está temporariamente desativada." });
      }
      const expectedToken = String(process.env.WEBHOOK_ORDERS_SECRET || "").trim();
      if (authHeader && authHeader.startsWith("Bearer ")) {
        if (!expectedToken) {
          return res.status(503).json({ error: "WEBHOOK_ORDERS_SECRET não configurado no servidor." });
        }
        const incomingBuf = Buffer.from(authHeader.slice(7).trim());
        const expectedBuf = Buffer.from(expectedToken);
        verifiedWebhookToken =
          incomingBuf.length === expectedBuf.length && crypto.timingSafeEqual(incomingBuf, expectedBuf);
        if (!verifiedWebhookToken) {
          return res.status(401).json({ error: "Token de integração inválido." });
        }
      }
    } catch (cfgErr: any) {
      console.error("[careers/apply] erro ao ler config:", cfgErr?.message || cfgErr);
      return res.status(503).json({
        error: "Serviço de candidaturas temporariamente indisponível ao validar configuração.",
        code: "CONFIG_UNAVAILABLE",
      });
    }

    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim();
    const phone = String(body.phone || "").trim();
    const biNumber = String(body.biNumber || "").trim();
    const location = String(body.location || "").trim();
    const educationLevel = String(body.educationLevel || "").trim();
    const experienceSummary = String(body.experienceSummary || "").trim();
    const coverLetter = String(body.coverLetter || "").trim();
    const consentAccepted = body.consentAccepted === true;
    const skills = Array.isArray(body.skills)
      ? body.skills.map((s: any) => String(s).trim()).filter(Boolean).slice(0, 20)
      : String(body.skills || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 20);

    if (name.length < 2 || (!email && !phone)) {
      return res.status(400).json({ error: "Nome e pelo menos email ou telefone são obrigatórios." });
    }
    if (!consentAccepted) {
      return res.status(400).json({ error: "É obrigatório aceitar o consentimento de tratamento de dados de recrutamento." });
    }

    try {
      // Resolve target JobPosting if provided
      let resolvedJob: any = null;
      const requestedJobId = String(body.jobPostingId || body.jobSlug || "").trim();
      if (requestedJobId) {
        if (!requestedJobId.includes("/")) {
          const directJob = await adminDb.collection("job_postings").doc(requestedJobId).get();
          if (directJob.exists) {
            resolvedJob = { id: directJob.id, ...(directJob.data() || {}) };
          }
        }
        if (!resolvedJob) {
          const slugSnap = await adminDb
            .collection("job_postings")
            .where("slug", "==", requestedJobId)
            .limit(1)
            .get();
          if (!slugSnap.empty) {
            resolvedJob = { id: slugSnap.docs[0].id, ...(slugSnap.docs[0].data() || {}) };
          }
        }
        if (!resolvedJob || resolvedJob.status !== "publicada") {
          return res.status(404).json({ error: "A vaga selecionada já não está aberta para candidaturas." });
        }
      }

      const emailNorm = normalizeEmail(email);
      const phoneNorm = normalizePhoneAO(phone);
      const biNorm = normalizeBI(biNumber);

      // Deduplicação contra candidatos existentes
      let existingCandidate: { id: string; data: any } | null = null;
      if (emailNorm) {
        const byEmail = await adminDb
          .collection("candidates")
          .where("emailNormalized", "==", emailNorm)
          .limit(1)
          .get();
        if (!byEmail.empty) {
          existingCandidate = { id: byEmail.docs[0].id, data: byEmail.docs[0].data() || {} };
        }
      }
      if (!existingCandidate && phoneNorm.length >= 9) {
        const byPhone = await adminDb
          .collection("candidates")
          .where("phoneNormalized", "==", phoneNorm)
          .limit(1)
          .get();
        if (!byPhone.empty) {
          existingCandidate = { id: byPhone.docs[0].id, data: byPhone.docs[0].data() || {} };
        }
      }
      if (!existingCandidate && biNorm) {
        const byBi = await adminDb
          .collection("candidates")
          .where("biNormalized", "==", biNorm)
          .limit(1)
          .get();
        if (!byBi.empty) {
          existingCandidate = { id: byBi.docs[0].id, data: byBi.docs[0].data() || {} };
        }
      }

      // Prevenir candidatura duplicada para a mesma vaga aberta
      if (existingCandidate && resolvedJob) {
        const dupAppSnap = await adminDb
          .collection("job_applications")
          .where("candidateId", "==", existingCandidate.id)
          .where("jobPostingId", "==", resolvedJob.id)
          .limit(1)
          .get();
        if (!dupAppSnap.empty) {
          const existingApp = dupAppSnap.docs[0].data() || {};
          return res.status(200).json({
            success: true,
            duplicateApplication: true,
            applicationCode: existingApp.code || dupAppSnap.docs[0].id,
            message: "Já registámos anteriormente a sua candidatura para esta vaga.",
          });
        }
      }

      // Upload seguro de CV em pasta privada se enviado
      let uploadedResumePath: string | undefined;
      let uploadedResumeUrl: string | undefined;
      let uploadedDocMeta: any = null;
      if (body.resumeFile && body.resumeFile.dataBase64 && body.resumeFile.contentType) {
        const year = new Date().getFullYear();
        const safeName = String(body.resumeFile.filename || "cv.pdf")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^A-Za-z0-9_.-]/g, "_");
        const targetPath = `candidates/${year}/${crypto.randomUUID()}_${safeName}`;
        const uploaded = await uploadPrivateServerFile({
          path: targetPath,
          contentType: String(body.resumeFile.contentType),
          dataBase64: String(body.resumeFile.dataBase64),
        });
        uploadedResumePath = uploaded.path;
        uploadedResumeUrl = uploaded.signedUrl;
        uploadedDocMeta = {
          id: `doc_${Date.now()}`,
          type: "cv",
          name: safeName,
          storagePath: uploaded.path,
          url: uploaded.signedUrl,
          contentType: String(body.resumeFile.contentType),
          sizeBytes: uploaded.sizeBytes,
          uploadedAt: nowIso,
        };
      }

      const sourceRaw = String(body.source || (resolvedJob ? "amatec_carreiras" : "espontanea")).trim();
      const source = [
        "amatec_carreiras",
        "whatsapp",
        "facebook",
        "instagram",
        "linkedin",
        "tiktok",
        "telegram",
        "indicacao",
        "espontanea",
        "manual",
      ].includes(sourceRaw)
        ? sourceRaw
        : "amatec_carreiras";

      const retentionDate = new Date();
      retentionDate.setMonth(retentionDate.getMonth() + 24);

      let candidateId = existingCandidate?.id || "";
      if (existingCandidate) {
        const prevDocs = Array.isArray(existingCandidate.data.documents) ? existingCandidate.data.documents : [];
        const prevSkills = Array.isArray(existingCandidate.data.skills) ? existingCandidate.data.skills : [];
        await adminDb.collection("candidates").doc(candidateId).update({
          name: existingCandidate.data.name || name,
          emailNormalized: emailNorm || existingCandidate.data.emailNormalized || "",
          phoneNormalized: phoneNorm || existingCandidate.data.phoneNormalized || "",
          biNormalized: biNorm || existingCandidate.data.biNormalized || "",
          location: location || existingCandidate.data.location || "",
          educationLevel: educationLevel || existingCandidate.data.educationLevel || "",
          experienceSummary: experienceSummary || existingCandidate.data.experienceSummary || "",
          skills: Array.from(new Set([...prevSkills, ...skills])),
          ...(uploadedResumePath ? { resumePath: uploadedResumePath, resumeUrl: uploadedResumeUrl } : {}),
          ...(uploadedDocMeta ? { documents: [...prevDocs, uploadedDocMeta] } : {}),
          consent: {
            accepted: true,
            acceptedAt: nowIso,
            retentionUntil: retentionDate.toISOString(),
            policyVersion: "2026.1",
          },
          updatedAt: nowIso,
        });
      } else {
        const candSnap = await adminDb.collection("candidates").orderBy("createdAt", "desc").limit(100).get();
        const candCode = generateSequentialCode(
          "TAL",
          candSnap.docs.map((d: any) => d.data()?.code),
        );
        const newCandRef = await adminDb.collection("candidates").add({
          companyId: "amatec",
          code: candCode,
          name,
          email,
          emailNormalized: emailNorm,
          phone,
          phoneNormalized: phoneNorm,
          biNumber: biNumber || null,
          biNormalized: biNorm || null,
          location: location || null,
          position: resolvedJob?.title || String(body.desiredPosition || "Candidatura Espontânea"),
          department: resolvedJob?.departmentName || "Geral",
          status: "applied",
          educationLevel: educationLevel || null,
          experienceYears: Number(body.experienceYears) || 0,
          experienceSummary: experienceSummary || null,
          skills,
          resumePath: uploadedResumePath || null,
          resumeUrl: uploadedResumeUrl || null,
          documents: uploadedDocMeta ? [uploadedDocMeta] : [],
          source,
          consent: {
            accepted: true,
            acceptedAt: nowIso,
            retentionUntil: retentionDate.toISOString(),
            policyVersion: "2026.1",
          },
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        candidateId = newCandRef.id;
      }

      const appSnap = await adminDb.collection("job_applications").orderBy("createdAt", "desc").limit(100).get();
      const appCode = generateSequentialCode(
        "CAND",
        appSnap.docs.map((d: any) => d.data()?.code),
      );

      const jobTitle = resolvedJob?.title || String(body.desiredPosition || "Candidatura Espontânea");
      const deptName = resolvedJob?.departmentName || "Geral";

      const newAppRef = await adminDb.collection("job_applications").add({
        companyId: "amatec",
        branchId: resolvedJob?.branchId || null,
        code: appCode,
        candidateId,
        candidateName: name,
        candidateEmail: email,
        candidatePhone: phone,
        jobPostingId: resolvedJob?.id || null,
        jobTitle,
        departmentId: resolvedJob?.departmentId || null,
        departmentName: deptName,
        stage: "recebida",
        source,
        utmSource: body.utmSource ? String(body.utmSource).trim() : null,
        utmMedium: body.utmMedium ? String(body.utmMedium).trim() : null,
        utmCampaign: body.utmCampaign ? String(body.utmCampaign).trim() : null,
        resumePath: uploadedResumePath || existingCandidate?.data?.resumePath || null,
        resumeUrl: uploadedResumeUrl || existingCandidate?.data?.resumeUrl || null,
        coverLetter: coverLetter || null,
        consentAccepted: true,
        history: [
          {
            id: `hist_${Date.now()}`,
            toStage: "recebida",
            changedAt: nowIso,
            changedById: "careers_portal",
            changedByName: verifiedWebhookToken ? "Ama Tec Carreiras (API)" : "Ama Tec Carreiras",
            notes: resolvedJob ? `Submissão online para ${resolvedJob.code}` : "Candidatura espontânea online",
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      // Increment campaign conversion count if utmCampaign matches
      if (body.utmCampaign) {
        const campSnap = await adminDb
          .collection("recruitment_campaigns")
          .where("utmCampaign", "==", String(body.utmCampaign).trim())
          .limit(1)
          .get();
        if (!campSnap.empty) {
          const cDoc = campSnap.docs[0];
          await cDoc.ref.update({ applicationsCount: FieldValue.increment(1), updatedAt: nowIso });
        }
      }

      // Log audit + webhook_logs + internal notification
      await Promise.allSettled([
        adminDb.collection("recruitment_audit_logs").add({
          companyId: "amatec",
          entityType: "job_application",
          entityId: newAppRef.id,
          action: "public_application_received",
          actorId: "careers_portal",
          actorName: "Ama Tec Carreiras",
          actorRole: "public",
          details: `${appCode} · ${name} → ${jobTitle} (Origem: ${source})`,
          timestamp: nowIso,
        }),
        adminDb.collection("webhook_logs").add({
          companyId: "amatec",
          event: "careers_application_received",
          status: "success",
          timestamp: nowIso,
          details: `${appCode} (${name}) para ${jobTitle}`,
        }),
        adminDb.collection("notifications").add({
          companyId: "amatec",
          title: `Nova Candidatura (${appCode})`,
          message: `${name} candidatou-se para ${jobTitle} via ${source}.`,
          type: "hr_recruitment",
          category: "rh",
          targetRoles: ["admin", "gerente", "rh", "gestor"],
          targetId: newAppRef.id,
          read: false,
          source: "amatec_carreiras",
          createdAt: nowIso,
        }),
      ]);

      // Send automatic confirmation if channel configured (best effort)
      if (email || phone) {
        const notifRes = await sendRecruitmentChannelMessage({
          channel: email && phone ? "ambos" : email ? "email" : "whatsapp",
          recipientEmail: email || null,
          recipientPhone: phone || null,
          subject: `Candidatura Recebida — ${jobTitle} (${appCode})`,
          message: `Olá ${name}, confirmamos a receção da sua candidatura para ${jobTitle} na AMA TEC (Código: ${appCode}). A nossa equipa de Recursos Humanos analisará o seu perfil e entrará em contacto.`,
        });
        await adminDb.collection("recruitment_communications").add({
          companyId: "amatec",
          applicationId: newAppRef.id,
          candidateId,
          candidateName: name,
          eventKey: "candidatura_recebida",
          channel: email && phone ? "ambos" : email ? "email" : "whatsapp",
          recipientEmail: email || null,
          recipientPhone: phone || null,
          subject: `Candidatura Recebida — ${jobTitle} (${appCode})`,
          message: "Confirmação automática de receção de candidatura.",
          status: notifRes.overallStatus,
          details: JSON.stringify(notifRes.channelResults),
          sentByName: "Sistema Ama Tec Carreiras",
          createdAt: nowIso,
        });
      }

      return res.status(201).json({
        success: true,
        applicationId: newAppRef.id,
        applicationCode: appCode,
        candidateId,
        deduplicatedCandidate: Boolean(existingCandidate),
        message: "Candidatura recebida com sucesso.",
      });
    } catch (err: any) {
      console.error("[careers/apply] erro:", err?.message || err);
      return respondRecruitmentError(res, err, "Erro ao processar candidatura.");
    }
  });

  // 5. AUTHENTICATED HR: Estado real das integrações de Recrutamento, Notificações & Redes Sociais
  app.get(
    "/api/recruitment/integrations/status",
    requireStaffRole(["admin", "gerente", "gestor", "rh"]),
    async (_req: Request, res: Response) => {
      return res.json(getRecruitmentIntegrationStatus());
    },
  );

  // 6. AUTHENTICATED HR: Publicar vaga no Ama Tec Carreiras
  app.post(
    "/api/recruitment/jobs/:jobId/publish-careers",
    requireStaffRole(["admin", "gerente", "rh"]),
    async (req: Request, res: Response) => {
      const { jobId } = req.params;
      const operator = (req as any).user || {};
      const nowIso = new Date().toISOString();

      try {
        const jobRef = adminDb.collection("job_postings").doc(jobId);
        const snap = await jobRef.get();
        if (!snap.exists) {
          return res.status(404).json({ error: "Vaga não encontrada." });
        }
        const job = snap.data() || {};
        if (!["aprovada", "publicada", "em_aprovacao"].includes(job.status)) {
          return res.status(400).json({
            error: "Apenas vagas aprovadas ou em aprovação podem ser publicadas no Ama Tec Carreiras.",
          });
        }

        const companySnap = await adminDb.collection("companies").doc("amatec").get();
        const baseCareersUrl = String(companySnap.data()?.careersIntegration?.websiteBaseUrl || "").trim();
        const slug = job.slug || generateJobSlug(job.title || "vaga", job.code || jobId);
        const externalUrl = baseCareersUrl
          ? `${baseCareersUrl.replace(/\/+$/, "")}/${slug}`
          : "";

        const syncObj = {
          published: true,
          publishedAt: job.careersSiteSync?.publishedAt || nowIso,
          slug,
          externalUrl,
          lastSyncedAt: nowIso,
        };

        await jobRef.update({
          slug,
          status: "publicada",
          careersSiteSync: syncObj,
          updatedAt: nowIso,
        });

        await adminDb.collection("recruitment_audit_logs").add({
          companyId: "amatec",
          entityType: "careers_sync",
          entityId: jobId,
          action: "publish_to_careers",
          actorId: operator.uid || "system",
          actorName: operator.name || operator.email || "RH",
          actorRole: operator.role || "rh",
          details: externalUrl
            ? `Vaga ${job.code || jobId} publicada em ${externalUrl}`
            : `Vaga ${job.code || jobId} publicada no feed Ama Tec Carreiras`,
          timestamp: nowIso,
        });

        return res.json({ success: true, careersSiteSync: syncObj });
      } catch (err: any) {
        console.error("[publish-careers] erro:", err?.message || err);
        return respondRecruitmentError(res, err, "Erro ao publicar vaga no Ama Tec Carreiras.");
      }
    },
  );

  // 7. AUTHENTICATED HR: Disparo rastreado de notificações ao candidato (Email + WhatsApp real)
  app.post(
    "/api/recruitment/notifications/send",
    requireStaffRole(["admin", "gerente", "gestor", "rh"]),
    async (req: Request, res: Response) => {
      const operator = (req as any).user || {};
      const nowIso = new Date().toISOString();
      const {
        applicationId,
        candidateId,
        candidateName,
        eventKey,
        channel = "ambos",
        recipientEmail,
        recipientPhone,
        subject,
        message,
      } = req.body || {};

      if (!candidateName || !subject || !message) {
        return res.status(400).json({ error: "Nome do candidato, assunto e mensagem são obrigatórios." });
      }

      try {
        const sent = await sendRecruitmentChannelMessage({
          channel,
          recipientEmail,
          recipientPhone,
          subject,
          message,
        });

        const commRef = await adminDb.collection("recruitment_communications").add({
          companyId: "amatec",
          applicationId: applicationId || null,
          candidateId: candidateId || null,
          candidateName,
          eventKey: eventKey || "candidatura_recebida",
          channel,
          recipientEmail: recipientEmail || null,
          recipientPhone: recipientPhone || null,
          subject,
          message,
          status: sent.overallStatus,
          details: JSON.stringify(sent.channelResults),
          sentById: operator.uid || "system",
          sentByName: operator.name || operator.email || "RH",
          createdAt: nowIso,
        });

        return res.json({
          id: commRef.id,
          status: sent.overallStatus,
          channelResults: sent.channelResults,
        });
      } catch (err: any) {
        console.error("[recruitment/notifications/send] erro:", err?.message || err);
        return respondRecruitmentError(res, err, "Erro ao enviar notificação.");
      }
    },
  );

  // 8. AUTHENTICATED HR: Publicação de vaga em Redes Sociais (API oficial quando configurada, senão assistida)
  app.post(
    "/api/recruitment/social/publish",
    requireStaffRole(["admin", "gerente", "gestor", "rh"]),
    async (req: Request, res: Response) => {
      const operator = (req as any).user || {};
      const nowIso = new Date().toISOString();
      const { jobPostingId, jobTitle, campaignId, platform, caption, ctaText, trackingUrl } = req.body || {};

      if (!jobPostingId || !platform || !caption) {
        return res.status(400).json({ error: "Vaga, plataforma e texto da publicação são obrigatórios." });
      }

      const intStatus = getRecruitmentIntegrationStatus();
      const platKey = String(platform).toLowerCase() as keyof typeof intStatus.social;
      const platCfg = intStatus.social[platKey];

      let mode: "api_oficial" | "assistida" = "assistida";
      let pubStatus: "publicada" | "aguardando_acao" | "erro" = "aguardando_acao";
      let externalPostId: string | null = null;
      let externalPostUrl: string | null = null;
      let errorMessage: string | null = null;

      try {
        if (platCfg?.configured && platKey === "facebook") {
          mode = "api_oficial";
          const fbRes = await fetch(
            `https://graph.facebook.com/v19.0/${process.env.META_PAGE_ID}/feed`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                message: caption,
                link: trackingUrl || undefined,
                access_token: process.env.META_PAGE_ACCESS_TOKEN,
              }),
            },
          );
          const fbJson: any = await fbRes.json().catch(() => ({}));
          if (fbRes.ok && fbJson?.id) {
            pubStatus = "publicada";
            externalPostId = fbJson.id;
            externalPostUrl = `https://www.facebook.com/${fbJson.id}`;
          } else {
            pubStatus = "erro";
            errorMessage = fbJson?.error?.message || `Facebook HTTP ${fbRes.status}`;
          }
        } else if (platCfg?.configured && platKey === "telegram") {
          mode = "api_oficial";
          const tgRes = await fetch(
            `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                chat_id: process.env.TELEGRAM_CHAT_ID,
                text: caption,
                disable_web_page_preview: false,
              }),
            },
          );
          const tgJson: any = await tgRes.json().catch(() => ({}));
          if (tgRes.ok && tgJson?.ok) {
            pubStatus = "publicada";
            externalPostId = String(tgJson.result?.message_id || "");
          } else {
            pubStatus = "erro";
            errorMessage = tgJson?.description || `Telegram HTTP ${tgRes.status}`;
          }
        }

        const pubRef = await adminDb.collection("social_publications").add({
          companyId: "amatec",
          jobPostingId,
          jobTitle: jobTitle || "",
          campaignId: campaignId || null,
          platform: platKey,
          caption,
          ctaText: ctaText || "Candidatar-se",
          trackingUrl: trackingUrl || "",
          mode,
          status: pubStatus,
          externalPostId,
          externalPostUrl,
          errorMessage,
          publishedBy: operator.uid || "system",
          publishedByName: operator.name || operator.email || "RH",
          publishedAt: pubStatus === "publicada" ? nowIso : null,
          createdAt: nowIso,
        });

        await adminDb.collection("recruitment_audit_logs").add({
          companyId: "amatec",
          entityType: "social_publication",
          entityId: pubRef.id,
          action: mode === "api_oficial" ? "social_publish_api" : "social_publish_assisted",
          actorId: operator.uid || "system",
          actorName: operator.name || operator.email || "RH",
          actorRole: operator.role || "rh",
          details: `${platKey.toUpperCase()} (${mode}) → ${pubStatus}`,
          timestamp: nowIso,
        });

        return res.json({
          id: pubRef.id,
          mode,
          status: pubStatus,
          configured: Boolean(platCfg?.configured),
          missingEnvVars: platCfg?.missingEnvVars || [],
          externalPostId,
          externalPostUrl,
          errorMessage,
        });
      } catch (err: any) {
        console.error("[recruitment/social/publish] erro:", err?.message || err);
        return respondRecruitmentError(res, err, "Erro ao publicar vaga na rede social.");
      }
    },
  );
}
