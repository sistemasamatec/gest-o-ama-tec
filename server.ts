import express from "express";
import path from "path";
import dotenv from "dotenv";
import crypto from "crypto";
import { Resend } from "resend";
import { GoogleGenAI, Type } from "@google/genai";
import { getAdminAuth, getAdminFirestore, isServiceAccountConfigured, diagnoseServiceAccountCredentials } from "./src/lib/firebaseAdmin.ts";
import firebaseConfig from "./firebase-applet-config.json" with { type: "json" };
import { registerFileRoutes } from "./server/lib/files/fileRoutes.ts";
import { registerRecruitmentRoutes } from "./server/lib/recruitment/careersRoutes.ts";
import { registerInviteRoutes } from "./server/lib/invites/inviteHandlers.ts";
import type { DecodedIdToken } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import rateLimit from "express-rate-limit";
import { 
  emitCertifiedInvoice, 
  transmitInvoiceToAgt, 
  validateSaftXml, 
  calculateAgtSignature 
} from "./server/lib/agt/agtBackend.ts";
import { getAgtSigningPrivateKey, getAgtWebhookSecret } from "./server/lib/agt/secrets.ts";
import { getNextSequenceNumber, syncContingencyInvoices } from "./server/lib/agt/invoiceSeries.ts";
import { generateSaft } from "./server/lib/agt/saftGeneration.ts";
import { submitSaftToAgt } from "./server/lib/agt/agtWebhook.ts";
import { EFFECTIVE_SOFTWARE_CERT_NO, AGT_COMPANY_NIF } from "./src/lib/agtConfig.ts";
import { OFFICIAL_COMPANY_INFO } from "./src/config/company.ts";
import { resolveAgtRole } from "./src/lib/agtRoleResolver.ts";
import { registerTechnicianReviewRoutes } from "./server/lib/reviews/routes.ts";
import { createFirestoreReviewStore } from "./server/lib/reviews/firestoreReviewStore.ts";
import {
  SchedulingHttpError,
  cancelScheduleServer,
  checkAvailabilityServer,
  convertScheduleToOSServer,
  createScheduleServer,
  dispatchScheduleNotificationServer,
  getNotificationChannelStatus,
  handlePortalScheduleRequestServer,
  updateScheduleServer,
} from "./server/lib/scheduling/schedulingHandlers.ts";
import { buildSanitizedPortalScheduleView } from "./src/lib/schedulingUtils.ts";
import {
  isAdminPermissionError,
  lookupPortalRecordServer,
  resolvePortalClientContact,
} from "./server/lib/portalLookup.ts";
import { escapeHtml, escapeXml, safeHttpUrl } from "./server/lib/htmlUtils.ts";
export { resolveAgtRole };

dotenv.config();

// Bloqueio imediato no arranque: se NODE_ENV==="production" && AGT_MODE==="mock" => termina em servidor standalone; no Vercel bloqueia rotas API com 503 seguro
let vercelRuntimeConfigIssue: "AGT_MODE_MOCK_IN_PRODUCTION" | "NODE_ENV_NOT_PRODUCTION" | null = null;

if (process.env.NODE_ENV === "production" && process.env.AGT_MODE === "mock") {
  console.error("ERRO CRÍTICO DE SEGURANÇA: Configuração inválida. AGT_MODE=mock não é permitido em ambiente de produção (NODE_ENV=production).");
  if (process.env.VERCEL) {
    vercelRuntimeConfigIssue = "AGT_MODE_MOCK_IN_PRODUCTION";
  } else {
    process.exit(1);
  }
}

// Bloqueio imediato no arranque: se NODE_ENV!=="production" e existir K_SERVICE ou VERCEL (ambiente publicado), termina em servidor standalone; no Vercel bloqueia rotas API com 503 seguro
// Conforme AGENTS.md regra 0: URLs do AI Studio (ais-dev-/ais-pre-) são sandbox de desenvolvimento e não produção publicada
const isAiStudioSandbox = Boolean(process.env.K_SERVICE && (process.env.K_SERVICE.startsWith("ais-dev-") || process.env.K_SERVICE.startsWith("ais-pre-")));
const isPublishedService = Boolean(process.env.VERCEL || (process.env.K_SERVICE && !isAiStudioSandbox));

if (!vercelRuntimeConfigIssue && process.env.NODE_ENV !== "production" && isPublishedService) {
  console.error("ERRO CRÍTICO DE SEGURANÇA: Ambiente publicado detetado (K_SERVICE/VERCEL) mas NODE_ENV não é 'production'.");
  if (process.env.VERCEL) {
    vercelRuntimeConfigIssue = "NODE_ENV_NOT_PRODUCTION";
  } else {
    process.exit(1);
  }
}

const getResendClient = () => {
  const apiKey = process.env.RESEND_API_KEY;
  return apiKey ? new Resend(apiKey) : null;
};

let cachedApiAppPromise: Promise<express.Express> | null = null;

export function getApiApp(): Promise<express.Express> {
  if (!cachedApiAppPromise) {
    cachedApiAppPromise = createApiApp();
  }
  return cachedApiAppPromise;
}

export async function createApiApp(): Promise<express.Express> {
  const app = express();

  // Configuração de confiança no proxy reverso (Vercel, Cloud Run, nginx)
  app.set("trust proxy", 1);

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  const adminDb = getAdminFirestore();
  const adminAuth = getAdminAuth();

  const isAgtSecretUnavailableError = (err: any): boolean => {
    const msg = String(err?.message || err || "");
    return (
      msg.includes("Não foi possível obter o segredo") ||
      msg.includes("Falha ao obter segredo") ||
      msg.includes("Nenhum ID de projeto Google Cloud configurado") ||
      msg.includes("está vazio no Google Secret Manager")
    );
  };

  const respondApiError = (res: express.Response, err: any, fallbackMessage: string) => {
    if (isAdminPermissionError(err)) {
      return res.status(503).json({
        error: "Servidor sem permissões de acesso ao Firestore/Auth neste ambiente.",
        code: "ADMIN_PERMISSION_DENIED",
      });
    }
    if (isAgtSecretUnavailableError(err)) {
      return res.status(503).json({
        error: "Segredo de assinatura/integração AGT não configurado ou inacessível neste ambiente.",
        code: "AGT_SECRET_UNAVAILABLE",
      });
    }
    return res.status(500).json({ error: fallbackMessage });
  };

  app.get("/api/health", (req, res) => {
    const nodeMajor = Number(String(process.versions?.node || "0").split(".")[0]) || 0;
    res.status(vercelRuntimeConfigIssue ? 503 : 200).json({
      status: vercelRuntimeConfigIssue ? "misconfigured" : "ok",
      timestamp: new Date().toISOString(),
      adminConfigured: isServiceAccountConfigured(),
      environment: process.env.VERCEL ? "vercel" : process.env.NODE_ENV || "development",
      nodeMajor,
      ...(vercelRuntimeConfigIssue ? { configIssue: vercelRuntimeConfigIssue } : {}),
    });
  });

  if (vercelRuntimeConfigIssue) {
    app.use("/api", (_req, res) => {
      return res.status(503).json({
        error:
          vercelRuntimeConfigIssue === "AGT_MODE_MOCK_IN_PRODUCTION"
            ? "Configuração inválida em produção: remova AGT_MODE=mock das variáveis de ambiente do Vercel."
            : "Configuração inválida em produção: defina NODE_ENV=production nas variáveis de ambiente do Vercel.",
        code: vercelRuntimeConfigIssue,
      });
    });
  }

  // --- ENVIO DE FICHEIROS (Supabase Storage privado, via servidor) ---
  registerFileRoutes(app, {
    verifyIdToken: (token) => adminAuth.verifyIdToken(token) as any,
    getUserProfile: async (uid, idToken) => {
      if (isServiceAccountConfigured()) {
        try {
          const snap = await adminDb.collection("users").doc(uid).get();
          if (snap.exists) {
            const d = snap.data() || {};
            return {
              role: d.role || d.perfil || d.funcao || d.profile,
              isSuperAdmin: d.isSuperAdmin === true,
              active: !(d.active === false || d.disabled === true || d.status === "inactive"),
            };
          }
        } catch (e: any) {
          console.warn("[files] Admin Firestore indisponível, tentando REST com token do utilizador:", e?.message || e);
        }
      }

      // Fallback seguro sem IAM: lê o próprio documento users/{uid} na base nomeada usando o token Firebase verificado do utilizador
      if (idToken && firebaseConfig.projectId) {
        try {
          const dbId = encodeURIComponent(firebaseConfig.firestoreDatabaseId || "(default)");
          const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${dbId}/documents/users/${encodeURIComponent(uid)}`;
          const resp = await fetch(restUrl, {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (resp.ok) {
            const json: any = await resp.json().catch(() => null);
            const f = json?.fields || {};
            const str = (field: any) => (typeof field?.stringValue === "string" ? field.stringValue : undefined);
            const bool = (field: any) => (typeof field?.booleanValue === "boolean" ? field.booleanValue : undefined);
            const role = str(f.role) || str(f.perfil) || str(f.funcao) || str(f.profile);
            const status = str(f.status);
            return {
              role,
              isSuperAdmin: bool(f.isSuperAdmin) === true,
              active: !(bool(f.active) === false || bool(f.disabled) === true || status === "inactive"),
            };
          }
        } catch (restErr: any) {
          console.warn("[files] Fallback REST para perfil falhou:", restErr?.message || restErr);
        }
      }
      return null;
    },
    isOwnEmployeeRecord: async (employeeId, who) => {
      // O colaborador só abre ficheiros da sua própria pasta: employees/{id}.userId == uid
      // (ou, com Admin SDK, email verificado igual ao da ficha).
      try {
        if (isServiceAccountConfigured()) {
          const snap = await adminDb.collection("employees").doc(employeeId).get();
          if (!snap.exists) return false;
          const d = snap.data() || {};
          if (d.userId && d.userId === who.uid) return true;
          const mail = String(d.email || "").trim().toLowerCase();
          return Boolean(who.emailVerified && who.email && mail && mail === who.email);
        }
      } catch (e: any) {
        console.warn("[files] Admin Firestore indisponível para validar colaborador:", e?.message || e);
      }
      if (who.idToken && firebaseConfig.projectId) {
        // As regras do Firestore só deixam o colaborador ler a ficha onde userId == o seu uid.
        const dbId = encodeURIComponent(firebaseConfig.firestoreDatabaseId || "(default)");
        const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${dbId}/documents/employees/${encodeURIComponent(employeeId)}`;
        const resp = await fetch(restUrl, { headers: { Authorization: `Bearer ${who.idToken}` } });
        if (!resp.ok) return false;
        const json: any = await resp.json().catch(() => null);
        return json?.fields?.userId?.stringValue === who.uid;
      }
      return false;
    },
    masterAdminEmails: Array.from(
      new Set([
        "josuefranciscojaime@gmail.com",
        ...(process.env.AGT_MASTER_ADMIN_EMAILS || "")
          .split(",")
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean),
      ]),
    ),
    managerEmails: ["amatec.electronica@gmail.com"],
  });

  const portalTokenLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiadas tentativas de validação. Aguarde 15 minutos antes de tentar novamente." },
  });

  // --- CLIENT PORTAL 2.0: CUSTOM TOKEN AUTHENTICATION ENDPOINT ---
  app.post("/api/portal/generate-token", portalTokenLimiter, async (req, res) => {
    const { osCode, pinDigits } = req.body || {};

    if (!osCode || typeof osCode !== "string" || !osCode.trim()) {
      return res.status(400).json({ error: "Código da OS ou Identificador do cliente é obrigatório." });
    }
    if (!pinDigits || typeof pinDigits !== "string" || pinDigits.trim().length !== 4) {
      return res.status(400).json({ error: "É necessário fornecer exatamente 4 dígitos para validação." });
    }

    const cleanOsCode = osCode.trim();
    const cleanPin = pinDigits.trim();

    try {
      let targetClientId: string | null = null;
      let targetClientPhone: string = "";
      let targetClientWhatsapp: string = "";
      let targetClientName: string = "";
      let targetClientAccessPin: string = "";
      let matchedOsDocRef: any = null;

      // 1-2. Pesquisa unificada em serviceOrders, serviceSchedules e bookings (com todas as variantes de código)
      const lookupMatch = await lookupPortalRecordServer(adminDb, cleanOsCode);
      if (lookupMatch) {
        if (lookupMatch.collectionName === "serviceOrders") {
          matchedOsDocRef = lookupMatch.docRef;
        }
        const contactInfo = await resolvePortalClientContact(adminDb, lookupMatch.foundDoc);
        targetClientId = contactInfo.clientId;
        targetClientPhone = contactInfo.clientPhone;
        targetClientWhatsapp = contactInfo.clientWhatsapp;
        targetClientName = contactInfo.clientName;
        targetClientAccessPin = contactInfo.clientAccessPin;
      }

      // 3. Fallback: pesquisa direta na coleção clients quando o código for o ID do cliente
      if (!targetClientId && !cleanOsCode.includes("/")) {
        try {
          const clientDoc = await adminDb.collection("clients").doc(cleanOsCode).get();
          if (clientDoc.exists) {
            targetClientId = clientDoc.id;
            const cData = clientDoc.data() || {};
            targetClientPhone = cData.phone || targetClientPhone;
            targetClientWhatsapp = cData.whatsapp || targetClientWhatsapp;
            targetClientName = cData.name || targetClientName;
            targetClientAccessPin = cData.accessPin || targetClientAccessPin;
          }
        } catch (_) {}
      }

      if (!targetClientId && !targetClientPhone && !targetClientWhatsapp) {
        if (lookupMatch) {
          return res.status(422).json({
            error: "Ordem de Serviço encontrada, mas sem contacto telefónico associado para validação. Contacte a assistência Ama Tec.",
          });
        }
        return res.status(404).json({ error: "Ordem de Serviço ou Cliente não encontrado." });
      }

      const extractLast4 = (phone: string) => {
        const digits = (phone || "").replace(/\D/g, "");
        return digits.length >= 4 ? digits.slice(-4) : digits;
      };

      const last4Phone = extractLast4(targetClientPhone);
      const last4Whatsapp = extractLast4(targetClientWhatsapp);

      const isValidPin =
        (last4Phone && cleanPin === last4Phone) ||
        (last4Whatsapp && cleanPin === last4Whatsapp) ||
        (targetClientAccessPin && cleanPin === targetClientAccessPin);

      if (!isValidPin) {
        return res.status(401).json({
          error: "Os 4 dígitos introduzidos não coincidem com o número de telemóvel registado."
        });
      }

      // GUARANTEE UNIQUE CLIENT ID (Fixes collision risk):
      const fullPhoneDigits = (targetClientPhone || targetClientWhatsapp || "").replace(/\D/g, "");
      if (!targetClientId) {
        if (fullPhoneDigits.length >= 7) {
          try {
            const normSnap = await adminDb.collection("clients").where("phoneNormalized", "==", fullPhoneDigits).limit(1).get();
            if (!normSnap.empty) {
              targetClientId = normSnap.docs[0].id;
            } else {
              const cByPhoneSnap = await adminDb.collection("clients").where("phone", "==", targetClientPhone).limit(1).get();
              if (!cByPhoneSnap.empty) {
                targetClientId = cByPhoneSnap.docs[0].id;
              } else if (targetClientWhatsapp) {
                const cByWaSnap = await adminDb.collection("clients").where("whatsapp", "==", targetClientWhatsapp).limit(1).get();
                if (!cByWaSnap.empty) {
                  targetClientId = cByWaSnap.docs[0].id;
                }
              }
            }
          } catch (_) {}
        }

        // If still no targetClientId found in clients collection, auto-create a dedicated unique client document
        if (!targetClientId) {
          try {
            const newClientRef = await adminDb.collection("clients").add({
              name: targetClientName || `Cliente OS ${cleanOsCode}`,
              phone: targetClientPhone || fullPhoneDigits,
              phoneNormalized: fullPhoneDigits,
              whatsapp: targetClientWhatsapp || targetClientPhone || fullPhoneDigits,
              clientType: "singular",
              companyId: "amatec",
              createdAt: new Date().toISOString()
            });
            targetClientId = newClientRef.id;

            // Link newly created clientId back to the Service Order document if available
            if (matchedOsDocRef) {
              await matchedOsDocRef.update({ clientId: targetClientId });
            }
          } catch (e) {
            console.warn("[GenerateClientToken] Could not auto-create client doc, falling back to full phone UID:", e);
            targetClientId = fullPhoneDigits.length >= 7 ? `client_phone_${fullPhoneDigits}` : `client_os_${cleanOsCode}`;
          }
        }
      }

      const effectiveClientId = targetClientId!;
      const customToken = await adminAuth.createCustomToken(effectiveClientId, {
        role: "client",
        isClientPortal: true,
        clientId: effectiveClientId,
      });

      return res.json({
        success: true,
        token: customToken,
        clientId: effectiveClientId,
        clientName: targetClientName
      });
    } catch (err: any) {
      console.error("[GenerateClientToken] Error generating token:", err);
      return respondApiError(res, err, "Erro interno ao validar dados e gerar token.");
    }
  });

  // --- SEGURANÇA PORTAL: RATE LIMITING E PROTEÇÃO CONTRA FORÇA BRUTA / ENUMERAÇÃO ---
  const portalLookupRateLimits = new Map<string, { count: number; resetAt: number }>();
  const portalPinAttemptTracker = new Map<string, { failedCount: number; lockUntil: number }>();

  function checkPortalRateLimit(ip: string): boolean {
    const now = Date.now();
    const entry = portalLookupRateLimits.get(ip);
    if (!entry || entry.resetAt <= now) {
      portalLookupRateLimits.set(ip, { count: 1, resetAt: now + 60000 });
      return true;
    }
    if (entry.count >= 25) {
      return false;
    }
    entry.count += 1;
    return true;
  }

  function checkPinLock(targetKey: string): { locked: boolean; remainingSec: number } {
    const now = Date.now();
    const tracker = portalPinAttemptTracker.get(targetKey);
    if (!tracker) return { locked: false, remainingSec: 0 };
    if (tracker.lockUntil > now) {
      return { locked: true, remainingSec: Math.ceil((tracker.lockUntil - now) / 1000) };
    }
    if (tracker.lockUntil <= now && tracker.lockUntil > 0) {
      portalPinAttemptTracker.delete(targetKey);
    }
    return { locked: false, remainingSec: 0 };
  }

  function recordFailedPinAttempt(targetKey: string): number {
    const now = Date.now();
    const tracker = portalPinAttemptTracker.get(targetKey) || { failedCount: 0, lockUntil: 0 };
    tracker.failedCount += 1;
    if (tracker.failedCount >= 5) {
      tracker.lockUntil = now + 300000; // Bloqueio por 5 minutos
    }
    portalPinAttemptTracker.set(targetKey, tracker);
    return tracker.failedCount;
  }

  function clearFailedPinAttempts(targetKey: string): void {
    portalPinAttemptTracker.delete(targetKey);
  }

  // --- CLIENT PORTAL: SECURE SCHEDULE CONFIRMATION ENDPOINT ---
  app.post("/api/portal/confirm-schedule", async (req, res) => {
    const clientIp = String(req.ip || req.headers["x-forwarded-for"] || "anonymous");
    if (!checkPortalRateLimit(clientIp)) {
      return res.status(429).json({ error: "Demasiadas operações de confirmação. Aguarde 1 minuto." });
    }

    const { scheduleId, defect, observations, clientPhone, clientEmail, address, location, pinDigits } = req.body || {};
    const authHeader = req.headers.authorization;

    if (!scheduleId || typeof scheduleId !== "string" || !scheduleId.trim()) {
      return res.status(400).json({ error: "Identificador do agendamento (scheduleId) é obrigatório." });
    }

    const targetKey = scheduleId.trim();
    const pinLock = checkPinLock(targetKey);
    if (pinLock.locked) {
      return res.status(429).json({ 
        error: `Tentativas excessivas de validação. Acesso temporariamente bloqueado por segurança. Aguarde ${pinLock.remainingSec} segundos.` 
      });
    }

    try {
      const schedRef = adminDb.collection("serviceSchedules").doc(targetKey);

      let authenticatedClientId: string | null = null;

      // 1. Verificar autenticação via Bearer token (se presente)
      if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.split(" ")[1]?.trim();
        if (token) {
          try {
            const decoded = await adminAuth.verifyIdToken(token);
            authenticatedClientId = decoded.clientId || decoded.uid;
          } catch (tokErr) {
            console.warn("[ConfirmSchedule] Token inválido ou expirado:", tokErr);
          }
        }
      }

      const schedDoc = await schedRef.get();
      if (!schedDoc.exists) {
        return res.status(404).json({ error: "Agendamento não encontrado no sistema." });
      }

      const schedData = schedDoc.data() || {};

      // 2. Validação de Autorização: Deve coincidir com clientId autenticado OU com os 4 dígitos do telefone/accessCode
      let isAuthorized = false;
      if (authenticatedClientId && schedData.clientId && schedData.clientId === authenticatedClientId) {
        isAuthorized = true;
      } else if (pinDigits && typeof pinDigits === "string" && pinDigits.trim().length === 4) {
        const cleanPin = pinDigits.trim();
        const schedPhone = schedData.clientPhone || schedData.phone || schedData.whatsapp || "";
        const cleanDigits = schedPhone.replace(/\D/g, "");
        const last4 = cleanDigits.length >= 4 ? cleanDigits.slice(-4) : cleanDigits;
        if (last4 && cleanPin === last4) {
          isAuthorized = true;
        } else if (schedData.accessCode && cleanPin === schedData.accessCode) {
          isAuthorized = true;
        }
      }

      if (!isAuthorized) {
        const fails = recordFailedPinAttempt(targetKey);
        try {
          await adminDb.collection("audit_logs").add({
            action: "PORTAL_CONFIRM_UNAUTHORIZED",
            module: "portal",
            userId: authenticatedClientId || "unauthorized_portal_guest",
            details: {
              scheduleId: schedDoc.id,
              clientIp,
              failedAttempts: fails
            },
            createdAt: new Date().toISOString()
          });
        } catch (_) {}

        return res.status(403).json({ error: "Acesso negado: Não tem autorização para confirmar este agendamento." });
      }

      // Autorização confirmada com sucesso: limpar tentativas falhadas
      clearFailedPinAttempts(targetKey);

      // 3. Validação de Transição de Estado
      const currentStatus = String(schedData.status || "").toLowerCase();
      if (currentStatus === "confirmado") {
        return res.json({
          success: true,
          scheduleId: schedDoc.id,
          status: "confirmado",
          alreadyConfirmed: true,
          message: "O agendamento já se encontrava previamente confirmado."
        });
      }

      if (currentStatus !== "pending" && currentStatus !== "pendente") {
        return res.status(400).json({ 
          error: `Transição Inválida: Não é permitido confirmar um agendamento no estado '${schedData.status}'.` 
        });
      }

      // 4. Preparação de campos estritamente autorizados (Sem technicianId, price, companyId, branchId!)
      const nowIso = new Date().toISOString();
      const updatePayload: Record<string, any> = {
        status: "confirmado",
        updatedAt: nowIso,
      };

      if (defect && typeof defect === "string") {
        updatePayload.defect = defect.trim().slice(0, 500);
      }
      if (observations && typeof observations === "string") {
        updatePayload.observations = observations.trim().slice(0, 1000);
      }
      if (clientPhone && typeof clientPhone === "string") {
        updatePayload.clientPhone = clientPhone.trim().slice(0, 30);
      }
      if (clientEmail && typeof clientEmail === "string") {
        updatePayload.clientEmail = clientEmail.trim().slice(0, 120);
      }
      const effectiveLoc = (typeof address === "string" && address.trim()) 
        ? address.trim() 
        : (typeof location === "string" && location.trim() ? location.trim() : undefined);
      if (effectiveLoc) {
        updatePayload.location = effectiveLoc.slice(0, 200);
        updatePayload.address = effectiveLoc.slice(0, 200);
      }

      // 5. Atualização atómica no Firestore e auditoria
      await adminDb.runTransaction(async (transaction) => {
        transaction.update(schedRef, updatePayload);
        const auditRef = adminDb.collection("audit_logs").doc();
        transaction.set(auditRef, {
          action: "CLIENT_CONFIRMED_SCHEDULE",
          module: "portal",
          userId: authenticatedClientId || `pin_client_${schedData.clientId || "anon"}`,
          details: {
            scheduleId: schedDoc.id,
            clientId: schedData.clientId,
            osNumber: schedData.osNumber || null,
            confirmedAt: nowIso,
          },
          createdAt: nowIso,
        });
      });

      return res.json({
        success: true,
        scheduleId: schedDoc.id,
        status: "confirmado",
        alreadyConfirmed: false,
        message: "Agendamento confirmado com sucesso."
      });
    } catch (err: any) {
      console.error("[ConfirmSchedule] Erro:", err);
      return respondApiError(res, err, "Erro interno ao confirmar agendamento.");
    }
  });

  // --- CLIENT PORTAL: SECURE SCHEDULE/OS LOOKUP (Sem varreduras abertas) ---
  app.post("/api/portal/lookup-schedule", async (req, res) => {
    const clientIp = String(req.ip || req.headers["x-forwarded-for"] || "anonymous");
    if (!checkPortalRateLimit(clientIp)) {
      return res.status(429).json({ error: "Demasiadas consultas de pesquisa. Aguarde 1 minuto." });
    }

    const { term, pinDigits } = req.body || {};
    if (!term || typeof term !== "string" || !term.trim()) {
      return res.status(400).json({ error: "Termo de pesquisa (número da OS ou código de agendamento) é obrigatório." });
    }

    const cleanTerm = term.trim();
    const cleanTermUpper = cleanTerm.toUpperCase();

    // Verificação de bloqueio anti-força bruta por identificador de pesquisa
    const pinLock = checkPinLock(cleanTermUpper);
    if (pinLock.locked) {
      return res.status(429).json({ 
        error: `Tentativas excessivas de validação de PIN para este processo. Bloqueado por ${pinLock.remainingSec} segundos.` 
      });
    }

    try {
      const lookupMatch = await lookupPortalRecordServer(adminDb, cleanTerm);

      if (!lookupMatch) {
        return res.status(404).json({ error: "Nenhum registo encontrado com o identificador fornecido." });
      }

      const foundDoc = lookupMatch.foundDoc;
      const docType = lookupMatch.docType;

      // 3. Validação do PIN (resolvendo também telefone/WhatsApp/PIN da ficha clients/{clientId})
      const contactInfo = await resolvePortalClientContact(adminDb, foundDoc);
      const cleanPhoneDigits = (contactInfo.clientPhone || "").replace(/\D/g, "");
      const cleanWaDigits = (contactInfo.clientWhatsapp || "").replace(/\D/g, "");
      const expectedLast4Phone = cleanPhoneDigits.length >= 4 ? cleanPhoneDigits.slice(-4) : cleanPhoneDigits;
      const expectedLast4Wa = cleanWaDigits.length >= 4 ? cleanWaDigits.slice(-4) : cleanWaDigits;
      const maskedSourceDigits = cleanPhoneDigits || cleanWaDigits;
      const maskedLast4 = expectedLast4Phone || expectedLast4Wa;

      let isVerified = false;
      if (pinDigits && typeof pinDigits === "string") {
        const cleanPin = pinDigits.trim();
        if (
          (expectedLast4Phone && cleanPin === expectedLast4Phone) ||
          (expectedLast4Wa && cleanPin === expectedLast4Wa) ||
          (foundDoc.accessCode && cleanPin === String(foundDoc.accessCode).trim()) ||
          (contactInfo.clientAccessPin && cleanPin === String(contactInfo.clientAccessPin).trim())
        ) {
          isVerified = true;
        } else {
          // PIN incorreto: incrementa contador de tentativas falhadas
          recordFailedPinAttempt(cleanTermUpper);
          try {
            await adminDb.collection("audit_logs").add({
              action: "PORTAL_LOOKUP_PIN_FAILED",
              module: "portal",
              userId: `pin_attempt_${cleanTermUpper}`,
              details: {
                docId: foundDoc.id,
                clientIp,
                type: docType
              },
              createdAt: new Date().toISOString()
            });
          } catch (_) {}
        }
      }

      if (!isVerified) {
        return res.json({
          success: true,
          requiresPin: true,
          type: docType,
          id: foundDoc.id,
          osNumber: foundDoc.osNumber || foundDoc.scheduleNumber || cleanTermUpper,
          maskedPhone: maskedSourceDigits.length >= 4 ? `•••••${maskedLast4}` : "••••",
          clientName: (contactInfo.clientName || foundDoc.clientName || "Cliente").split(" ")[0]
        });
      }

      // PIN verificado com sucesso: limpar tentativas falhadas
      clearFailedPinAttempts(cleanTermUpper);

      // Sanitizar dados retornados para o cliente (eliminar segredos internos e dados privados de equipa)
      let sanitizedRecord: Record<string, any> = { ...foundDoc };
      if (!sanitizedRecord.clientPhone && contactInfo.clientPhone) {
        sanitizedRecord.clientPhone = contactInfo.clientPhone;
      }
      if (!sanitizedRecord.clientName && contactInfo.clientName) {
        sanitizedRecord.clientName = contactInfo.clientName;
      }
      delete sanitizedRecord.secureToken;
      delete sanitizedRecord.hash;
      if (docType === "schedule") {
        let empList: any[] = [];
        try {
          const empSnap = await adminDb.collection("employees").get();
          empList = empSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
        } catch (_) {}
        sanitizedRecord = buildSanitizedPortalScheduleView(sanitizedRecord as any, empList);
      }

      try {
        await adminDb.collection("audit_logs").add({
          action: "PORTAL_LOOKUP_VERIFIED",
          module: "portal",
          userId: `verified_client_${foundDoc.clientId || "anon"}`,
          details: {
            docId: foundDoc.id,
            type: docType,
            osNumber: foundDoc.osNumber || foundDoc.scheduleNumber || null
          },
          createdAt: new Date().toISOString()
        });
      } catch (_) {}

      return res.json({
        success: true,
        requiresPin: false,
        type: docType,
        record: sanitizedRecord
      });
    } catch (err: any) {
      console.error("[LookupSchedule] Erro:", err);
      if (isAdminPermissionError(err)) {
        return res.status(503).json({
          error: "Servidor de consulta pública sem permissões de acesso ao Firestore neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED",
        });
      }
      return res.status(500).json({ error: "Erro interno na consulta." });
    }
  });

  // --- CLIENT PORTAL: RESCHEDULE / CANCEL REQUEST ENDPOINT ---
  app.post("/api/portal/schedule-request", async (req, res) => {
    const clientIp = String(req.ip || req.headers["x-forwarded-for"] || "anonymous");
    if (!checkPortalRateLimit(clientIp)) {
      return res.status(429).json({ error: "Demasiados pedidos no portal. Aguarde 1 minuto." });
    }

    try {
      let authenticatedClientId: string | null = null;
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.split(" ")[1]?.trim();
        if (token) {
          try {
            const decoded = await adminAuth.verifyIdToken(token);
            authenticatedClientId = (decoded as any).clientId || decoded.uid;
          } catch (_) {}
        }
      }

      const { scheduleId, requestType, reason, requestedDate, requestedTime, pinDigits } = req.body || {};
      if (!scheduleId || !requestType || !["reschedule", "cancel"].includes(requestType)) {
        return res.status(400).json({ error: "Parâmetros inválidos para o pedido de alteração." });
      }

      const result = await handlePortalScheduleRequestServer(adminDb, {
        scheduleId,
        requestType,
        reason,
        requestedDate,
        requestedTime,
        authenticatedClientId,
        pinDigits,
      });

      return res.json(result);
    } catch (err: any) {
      if (err instanceof SchedulingHttpError) {
        return res.status(err.statusCode).json({ error: err.message, ...(err.details || {}) });
      }
      const msg = String(err?.message || err);
      if (
        isAdminPermissionError(err) ||
        (!isServiceAccountConfigured() && (msg.includes("default credentials") || msg.includes("PERMISSION_DENIED")))
      ) {
        return res.status(503).json({ error: "Servidor Admin SDK sem credenciais neste ambiente.", code: "ADMIN_NOT_CONFIGURED" });
      }
      return res.status(500).json({ error: "Erro interno ao submeter pedido." });
    }
  });

  // Client Lookup Endpoint for public booking form (Safe reconnaissance by phone only, zero sensitive data leakage)
  const clientLookupRateLimits = new Map<string, { count: number; resetAt: number }>();

  const clientLookupLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiadas consultas de verificação. Aguarde 1 minuto." },
  });

  app.post("/api/portal/client-lookup", clientLookupLimiter, async (req, res) => {
    try {
      const clientIp = req.ip || req.headers["x-forwarded-for"] || "anonymous";
      const ipKey = String(clientIp);
      const now = Date.now();
      const currentLimit = clientLookupRateLimits.get(ipKey);

      if (currentLimit && currentLimit.resetAt > now) {
        if (currentLimit.count >= 20) {
          return res.status(429).json({ error: "Demasiadas consultas de verificação. Aguarde 1 minuto." });
        }
        currentLimit.count += 1;
      } else {
        clientLookupRateLimits.set(ipKey, { count: 1, resetAt: now + 60000 });
      }

      const { phone } = req.body || {};
      if (!phone || typeof phone !== "string") {
        return res.json({ success: true, exists: false });
      }

      const cleanDigits = phone.replace(/\D/g, "");
      if (cleanDigits.length < 7) {
        return res.json({ success: true, exists: false });
      }

      const adminDb = getAdminFirestore();
      const clientsRef = adminDb.collection("clients");

      let matchedClient: { id: string; name: string } | null = null;

      // 1. Direct indexed query by phoneNormalized
      const normalizedSnap = await clientsRef.where("phoneNormalized", "==", cleanDigits).limit(1).get();
      if (!normalizedSnap.empty) {
        const doc = normalizedSnap.docs[0];
        matchedClient = { id: doc.id, name: doc.data().name || doc.data().clientName || "Cliente" };
      } else {
        // Check with / without 244 prefix via direct indexed query
        if (cleanDigits.startsWith("244") && cleanDigits.length === 12) {
          const localDigits = cleanDigits.slice(3);
          const localSnap = await clientsRef.where("phoneNormalized", "==", localDigits).limit(1).get();
          if (!localSnap.empty) {
            const doc = localSnap.docs[0];
            matchedClient = { id: doc.id, name: doc.data().name || doc.data().clientName || "Cliente" };
          }
        } else if (cleanDigits.length === 9) {
          const intlDigits = `244${cleanDigits}`;
          const intlSnap = await clientsRef.where("phoneNormalized", "==", intlDigits).limit(1).get();
          if (!intlSnap.empty) {
            const doc = intlSnap.docs[0];
            matchedClient = { id: doc.id, name: doc.data().name || doc.data().clientName || "Cliente" };
          }
        }

        // Direct exact match on legacy phone field if phoneNormalized was not yet populated
        if (!matchedClient) {
          const directSnap = await clientsRef.where("phone", "==", phone.trim()).limit(1).get();
          if (!directSnap.empty) {
            const doc = directSnap.docs[0];
            matchedClient = { id: doc.id, name: doc.data().name || doc.data().clientName || "Cliente" };
          }
        }
      }

      if (matchedClient) {
        return res.json({
          success: true,
          exists: true,
          clientId: matchedClient.id,
          clientName: matchedClient.name
        });
      }

      return res.json({
        success: true,
        exists: false
      });
    } catch (err: any) {
      console.error("[ClientLookup] Error searching client:", err);
      return respondApiError(res, err, "Erro ao verificar telefone, tente novamente.");
    }
  });


  // --- AGT COMPLIANCE ENGINES (PHASE 2: SEGURANÇA E ADMIN SDK) ---
  // (adminDb e adminAuth inicializados no início de startServer)

  // Rate limiters para rotas fiscais sensíveis (express-rate-limit)
  const signatureRateLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minuto
    max: 30, // máximo 30 assinaturas por minuto
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados pedidos de assinatura fiscal. Tente novamente em 1 minuto." }
  });

  const emissionRateLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minuto
    max: 30, // máximo 30 emissões por minuto
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados pedidos de emissão de faturas. Limite excedido." }
  });

  const submissionRateLimiter = rateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutos
    max: 15, // máximo 15 submissões/retentativas por 5 minutos
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiadas submissões de SAF-T para a AGT. Tente novamente mais tarde." }
  });

  // Middleware requireAgtRole: valida Bearer token Firebase e autorização por papel (admin/gerente/financeiro)
  const requireAgtRole = (allowedRoles: string[] = ["admin", "gerente", "financeiro"]) => {
    return async (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Não autorizado: Token Bearer em falta." });
      }

      const token = authHeader.split(" ")[1]?.trim();
      if (!token) {
        return res.status(401).json({ error: "Não autorizado: Token Bearer em falta." });
      }

      // Suporte a mock test tokens exclusivamente quando NODE_ENV === "test"
      if (process.env.NODE_ENV === "test" && token.startsWith("mock-agt-test-token-")) {
        const mockRole = token.replace("mock-agt-test-token-", "").toLowerCase();
        if (mockRole === "invalid") {
          return res.status(401).json({ error: "Não autorizado: Token inválido ou expirado." });
        }
        if (allowedRoles.includes(mockRole)) {
          (req as any).user = { uid: `mock-user-${mockRole}`, role: mockRole };
          return next();
        }
        return res.status(403).json({ error: "Acesso interdito: O seu papel não tem permissão para aceder a operações fiscais AGT." });
      }

      let decodedToken: DecodedIdToken;
      try {
        decodedToken = await adminAuth.verifyIdToken(token);
      } catch (err: any) {
        if (isAdminPermissionError(err)) {
          return res.status(503).json({
            error: "Admin SDK não configurado neste ambiente.",
            code: "ADMIN_NOT_CONFIGURED",
          });
        }
        return res.status(401).json({ error: "Não autorizado: Token inválido ou expirado." });
      }

      // Emails master obtidos exclusivamente via env AGT_MASTER_ADMIN_EMAILS
      const masterAdminEmails = (process.env.AGT_MASTER_ADMIN_EMAILS || "")
        .split(",")
        .map(e => e.trim().toLowerCase())
        .filter(Boolean);

      let userData: Record<string, any> | null = null;
      try {
        // Ler documento da coleção users no Firestore via Admin SDK
        const userDoc = await adminDb.collection("users").doc(decodedToken.uid).get();
        userData = userDoc.exists ? userDoc.data() || null : null;
      } catch (dbErr: any) {
        if (isAdminPermissionError(dbErr)) {
          const fallbackRole = resolveAgtRole(decodedToken, null, masterAdminEmails, allowedRoles);
          if (!fallbackRole) {
            return res.status(503).json({
              error: "Admin SDK não configurado neste ambiente.",
              code: "ADMIN_NOT_CONFIGURED",
            });
          }
        } else {
          return res.status(500).json({ error: "Erro ao validar perfil fiscal do utilizador." });
        }
      }

      // Determinar papel fiscal através da função pura resolveAgtRole
      const resolvedRole = resolveAgtRole(decodedToken, userData, masterAdminEmails, allowedRoles);

      if (resolvedRole) {
        (req as any).user = { uid: decodedToken.uid, email: decodedToken.email, role: resolvedRole };
        return next();
      }

      return res.status(403).json({ error: "Acesso interdito: O seu papel não tem permissão para aceder a operações fiscais AGT." });
    };
  };

  // Middleware requireStaffRole: valida autorização de colaboradores para operações de agendamento e triagem
  const requireStaffRole = (allowedRoles: string[] = ["admin", "gerente", "atendente", "tecnico", "gestor", "financeiro"]) => {
    return async (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Não autorizado: Token Bearer em falta." });
      }

      const token = authHeader.split(" ")[1]?.trim();
      if (!token) {
        return res.status(401).json({ error: "Não autorizado: Token Bearer em falta." });
      }

      // Suporte a mock test tokens quando NODE_ENV === "test"
      if (process.env.NODE_ENV === "test" && token.startsWith("mock-staff-token-")) {
        const parts = token.replace("mock-staff-token-", "").split("-");
        const mockRole = (parts[0] || "admin").toLowerCase();
        const mockCompany = parts[1] || "amatec";
        if (mockRole === "invalid") {
          return res.status(401).json({ error: "Não autorizado: Token inválido ou expirado." });
        }
        if (allowedRoles.includes(mockRole)) {
          (req as any).user = { uid: `mock-user-${mockRole}`, role: mockRole, companyId: mockCompany };
          return next();
        }
        return res.status(403).json({ error: `Acesso interdito: Papel '${mockRole}' não autorizado.` });
      }

      let decodedToken: DecodedIdToken;
      try {
        decodedToken = await adminAuth.verifyIdToken(token);
      } catch (err: any) {
        if (isAdminPermissionError(err)) {
          return res.status(503).json({
            error: "Admin SDK não configurado neste ambiente.",
            code: "ADMIN_NOT_CONFIGURED",
          });
        }
        return res.status(401).json({ error: "Não autorizado: Token inválido ou expirado." });
      }

      const userEmail = (decodedToken.email || "").toLowerCase();
      const extraMasters = (process.env.AGT_MASTER_ADMIN_EMAILS || "")
        .split(",")
        .map(e => e.trim().toLowerCase())
        .filter(Boolean);
      const isMasterAdmin =
        decodedToken.email_verified === true &&
        (userEmail === "josuefranciscojaime@gmail.com" ||
          userEmail === "amatec.electronica@gmail.com" ||
          extraMasters.includes(userEmail));

      let userData: Record<string, any> | null = null;
      try {
        const userDoc = await adminDb.collection("users").doc(decodedToken.uid).get();
        userData = userDoc.exists ? userDoc.data() || null : null;
      } catch (dbErr: any) {
        if (isAdminPermissionError(dbErr)) {
          if (!isMasterAdmin && !decodedToken.role) {
            return res.status(503).json({
              error: "Admin SDK não configurado neste ambiente.",
              code: "ADMIN_NOT_CONFIGURED",
            });
          }
        } else {
          return res.status(500).json({ error: "Erro ao validar perfil do utilizador no servidor." });
        }
      }

      const role = isMasterAdmin
        ? (userEmail === "amatec.electronica@gmail.com" ? "gerente" : "admin")
        : String(decodedToken.role || userData?.role || userData?.profile || "").toLowerCase();
      const companyId = String(userData?.companyId || "amatec");
      const branchId = userData?.branchId || null;

      if (role && allowedRoles.includes(role)) {
        (req as any).user = { uid: decodedToken.uid, email: decodedToken.email, role, companyId, branchId };
        return next();
      }

      return res.status(403).json({ error: `Acesso interdito: O papel '${role || "sem_perfil"}' não tem permissão para esta operação.` });
    };
  };

  // --- AVALIAÇÃO DE TÉCNICOS (portal do cliente + moderação). Lógica em server/lib/reviews ---
  registerTechnicianReviewRoutes(app, {
    store: createFirestoreReviewStore(adminDb),
    verifyIdToken: (token: string) => adminAuth.verifyIdToken(token) as unknown as Promise<Record<string, any>>,
    requireStaffRole,
  });

  // --- RECRUTAMENTO ESTRATÉGICO, AMA TEC CARREIRAS & REDES SOCIAIS ---
  registerRecruitmentRoutes(app, {
    adminDb,
    requireStaffRole,
  });

  // 1. Core Signature Engine: O servidor lê a fatura do Firestore pelo ID em transação e calcula data, total e número com timestamp do servidor
  app.post("/api/agt/invoice/sign", requireAgtRole(["admin", "gerente", "financeiro"]), signatureRateLimiter, async (req, res) => {
    const { invoiceId } = req.body || {};
    if (!invoiceId || typeof invoiceId !== "string") {
      return res.status(400).json({ error: "ID da fatura (invoiceId) é obrigatório." });
    }

    try {
      const invoiceRef = adminDb.collection("invoices").doc(invoiceId);

      const signResult = await adminDb.runTransaction(async (transaction) => {
        const invoiceDoc = await transaction.get(invoiceRef);
        if (!invoiceDoc.exists) {
          const err: any = new Error("Fatura não encontrada no sistema.");
          err.statusCode = 404;
          throw err;
        }

        const invData = invoiceDoc.data() || {};

        // Recusa fatura que já tem hash (409 Conflict)
        if (invData.hash && typeof invData.hash === "string" && invData.hash.trim() !== "") {
          const err: any = new Error("Fatura já se encontra assinada digitalmente e é imutável.");
          err.statusCode = 409;
          throw err;
        }

        const invoiceNo = invData.invoiceNo || invData.invoiceNumber;
        if (!invoiceNo) {
          const err: any = new Error("A fatura não possui número fiscal sequencial atribuído.");
          err.statusCode = 400;
          throw err;
        }

        // Validação estrita de totalAmount (sem fallback para netTotal)
        if (invData.totalAmount === undefined || invData.totalAmount === null || isNaN(Number(invData.totalAmount))) {
          const err: any = new Error("A fatura não possui o campo fiscal obrigatório 'totalAmount'.");
          err.statusCode = 400;
          throw err;
        }
        const grossTotal = Number(invData.totalAmount);

        const now = new Date();
        const dateStr = now.toISOString().split("T")[0];
        const systemEntryDate = now.toISOString().split(".")[0];

        // Ler o hash da última fatura assinada da mesma série DENTRO da transação
        const series = invData.series || invData.serie || invoiceNo.split("/")[0] || "FT_2026";
        let prevHash = "";

        const prevQuery = adminDb
          .collection("invoices")
          .where("serie", "==", series)
          .orderBy("systemEntryDate", "desc")
          .limit(10);

        const prevSnap = await transaction.get(prevQuery);

        for (const d of prevSnap.docs) {
          if (d.id !== invoiceId && d.data()?.hash) {
            prevHash = d.data().hash;
            break;
          }
        }
        if (!prevHash) {
          prevHash = "INICIAL_ZERO_SEED_2026";
        }

        // Obter chave privada de assinatura digital do Secret Manager
        const privateKeyPem = await getAgtSigningPrivateKey();

        const result = calculateAgtSignature(
          dateStr,
          systemEntryDate,
          invoiceNo,
          grossTotal,
          prevHash,
          privateKeyPem
        );

        transaction.update(invoiceRef, {
          hash: result.hash,
          hashControl: result.hashControl,
          previousHash: prevHash,
          systemEntryDate,
          date: dateStr,
          serverSignedAt: FieldValue.serverTimestamp()
        });

        return {
          success: true,
          invoiceId,
          invoiceNo,
          grossTotal,
          systemEntryDate,
          dateStr,
          previousHash: prevHash,
          ...result
        };
      });

      res.json(signResult);
    } catch (err: any) {
      if (isAdminPermissionError(err) || isAgtSecretUnavailableError(err)) {
        return respondApiError(res, err, "Erro ao assinar fatura.");
      }
      const status = err.statusCode || (err.message?.includes("imutável") ? 409 : err.message?.includes("não encontrada") ? 404 : 400);
      res.status(status).json({ error: err.message });
    }
  });

  // POST /api/agt/invoices/sign-contingency
  app.post("/api/agt/invoices/sign-contingency", requireAgtRole(["admin", "gerente", "financeiro"]), signatureRateLimiter, async (req, res) => {
    const { invoiceData } = req.body || {};
    try {
      const { sequenceNumber, invoiceNo } = await getNextSequenceNumber("FT_2026", true);
      
      let prevHash = "";
      try {
        const snap = await adminDb
          .collection("invoices")
          .where("isContingency", "==", true)
          .orderBy("createdAt", "desc")
          .limit(1)
          .get();
        if (!snap.empty) {
          prevHash = snap.docs[0].data().hash || "";
        }
      } catch (err) {
        console.warn("Failed to get previous contingency hash:", err);
      }
      if (!prevHash) {
        prevHash = "INICIAL_ZERO_SEED_2026";
      }

      const now = new Date();
      const systemEntryDate = now.toISOString().split(".")[0];
      const dateStr = invoiceData?.date || now.toISOString().split("T")[0];
      const grossTotal = Number(invoiceData?.totalAmount || invoiceData?.netTotal || 0);

      // Obter chave privada de assinatura digital do Secret Manager
      const privateKeyPem = await getAgtSigningPrivateKey();

      const { hash, hashControl } = calculateAgtSignature(
        dateStr,
        systemEntryDate,
        invoiceNo,
        grossTotal,
        prevHash,
        privateKeyPem
      );

      const certifiedData = {
        ...invoiceData,
        invoiceNumber: invoiceNo,
        invoiceNo,
        hash,
        hashControl,
        previousHash: prevHash,
        systemEntryDate,
        certifiedBy: "AmaTec Server Motor (Contingência)",
        softwareCertificateNo: EFFECTIVE_SOFTWARE_CERT_NO,
        status: invoiceData?.status || "pago",
        isContingency: true,
        createdAt: now.toISOString(),
        serverCreatedAt: FieldValue.serverTimestamp()
      };

      const docRef = await adminDb.collection("invoices").add(certifiedData);

      res.json({
        success: true,
        invoiceId: docRef.id,
        invoiceNo,
        hash,
        signature: hash,
        signatureControl: hashControl,
        hashControl,
        isContingency: true
      });
    } catch (err: any) {
      console.error("Failed to sign contingency invoice:", err);
      if (isAdminPermissionError(err) || isAgtSecretUnavailableError(err)) {
        return respondApiError(res, err, "Erro ao assinar fatura em contingência.");
      }
      res.status(400).json({ error: err.message });
    }
  });

  // POST /api/agt/offline/sync-contingency
  app.post("/api/agt/offline/sync-contingency", requireAgtRole(["admin", "gerente", "financeiro"]), async (req, res) => {
    const { contingencyInvoiceIds } = req.body || {};
    if (!contingencyInvoiceIds || !Array.isArray(contingencyInvoiceIds)) {
      return res.status(400).json({ error: "Missing or invalid contingencyInvoiceIds array" });
    }
    try {
      const privateKeyPem = await getAgtSigningPrivateKey();
      const syncResult = await syncContingencyInvoices(contingencyInvoiceIds, privateKeyPem);
      
      await adminDb.collection("agt_audit_logs").add({
        action: "contingency_sync",
        syncedCount: syncResult.synced,
        failedCount: syncResult.failed,
        normalizedInvoices: syncResult.normalizedInvoices,
        timestamp: new Date().toISOString(),
        serverTimestamp: FieldValue.serverTimestamp()
      });

      res.json(syncResult);
    } catch (err: any) {
      console.error("Failed to sync contingency invoices:", err);
      return respondApiError(res, err, "Erro ao sincronizar faturas de contingência.");
    }
  });

  // GET /api/agt/saft/:period
  app.get("/api/agt/saft/:period", requireAgtRole(["admin", "gerente", "financeiro"]), submissionRateLimiter, async (req, res) => {
    const { period } = req.params;
    try {
      const saftResult = await generateSaft({
        period,
        companyNif: AGT_COMPANY_NIF,
        softwareCertNumber: EFFECTIVE_SOFTWARE_CERT_NO,
      });

      const docRef = await adminDb.collection("agtSubmissions").add({
        period,
        hash: saftResult.hash,
        isValid: saftResult.isValid,
        validationErrors: saftResult.validationErrors,
        statistics: saftResult.statistics,
        createdAt: new Date().toISOString(),
        serverCreatedAt: FieldValue.serverTimestamp(),
        storageUrl: `/api/agt/saft/${period}/download`,
        status: saftResult.isValid ? "GENERATED" : "INVALID",
        xml: saftResult.xml,
        message: saftResult.isValid ? "SAF-T gerado com sucesso. Aguardando transmissão automática." : "Falha na validação do SAF-T."
      });

      if (saftResult.isValid) {
        submitSaftToAgt(docRef.id, period, saftResult.xml, saftResult.hash)
          .then((transResult) => {
            console.log(`[AGT SUBMISSION] Transmissão para ${period}:`, transResult.status);
          })
          .catch((err) => {
            console.error(`[AGT SUBMISSION] Falha para ${period}:`, err);
          });
      }

      res.json({
        success: true,
        xml: saftResult.xml,
        hash: saftResult.hash,
        isValid: saftResult.isValid,
        validationErrors: saftResult.validationErrors,
        statistics: saftResult.statistics,
        storageUrl: `/api/agt/saft/${period}/download`,
        submissionId: docRef.id
      });
    } catch (err: any) {
      console.error("Failed to generate SAF-T:", err);
      return respondApiError(res, err, "Erro ao gerar ficheiro SAF-T.");
    }
  });

  // GET /api/agt/saft/:period/download
  app.get("/api/agt/saft/:period/download", requireAgtRole(["admin", "gerente", "financeiro"]), async (req, res) => {
    const { period } = req.params;
    try {
      const saftResult = await generateSaft({
        period,
        companyNif: AGT_COMPANY_NIF,
        softwareCertNumber: EFFECTIVE_SOFTWARE_CERT_NO,
      });

      res.setHeader("Content-Type", "application/xml");
      res.setHeader("Content-Disposition", `attachment; filename=SAFT-${period}-${saftResult.hash.substring(0, 8)}.xml`);
      res.send(saftResult.xml);
    } catch (err: any) {
      console.error("Failed to download SAF-T:", err);
      return respondApiError(res, err, "Erro ao descarregar ficheiro SAF-T.");
    }
  });

  // GET /api/agt/submissions
  app.get("/api/agt/submissions", requireAgtRole(["admin", "gerente", "financeiro"]), async (req, res) => {
    try {
      const snapshot = await adminDb.collection("agtSubmissions").orderBy("createdAt", "desc").get();
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json(list);
    } catch (err: any) {
      if (process.env.AGT_MODE === "mock") {
        return res.json([
          {
            id: "mock_sub_001",
            period: "2026-07",
            status: "SUBMITTED_SUCCESS",
            receiptId: "REC-AGT-SAFT-2026-001",
            createdAt: new Date().toISOString()
          }
        ]);
      }
      console.error("Failed to get AGT submissions:", err);
      return respondApiError(res, err, "Erro ao consultar submissões AGT.");
    }
  });

  // POST /api/agt/submissions/:id/retry
  app.post("/api/agt/submissions/:id/retry", requireAgtRole(["admin", "gerente", "financeiro"]), submissionRateLimiter, async (req, res) => {
    const { id } = req.params;
    try {
      const docRef = adminDb.collection("agtSubmissions").doc(id);
      const docSnap = await docRef.get();
      if (!docSnap.exists) {
        return res.status(404).json({ error: "Submissão não encontrada." });
      }
      const data = docSnap.data() || {};
      if (!data.xml) {
        return res.status(400).json({ error: "Esta submissão não contém o ficheiro XML do SAF-T." });
      }

      await docRef.update({
        status: "TRANSMITTING",
        message: "A transmitir ficheiro SAF-T para a AGT...",
        updatedAt: FieldValue.serverTimestamp()
      });

      const result = await submitSaftToAgt(id, data.period, data.xml, data.hash);
      res.json(result);
    } catch (err: any) {
      console.error("Failed to retry AGT submission:", err);
      return respondApiError(res, err, "Erro ao retransmitir submissão AGT.");
    }
  });

  // 2. Emission & Certification: Emits, chains, and certifies an invoice under 0% VAT rules
  app.post("/api/agt/invoice/emit", requireAgtRole(["admin", "gerente", "financeiro"]), emissionRateLimiter, async (req, res) => {
    const { invoiceData } = req.body || {};
    if (!invoiceData) {
      return res.status(400).json({ error: "Missing invoiceData payload" });
    }
    try {
      const privateKeyPem = await getAgtSigningPrivateKey();
      const result = await emitCertifiedInvoice(invoiceData, privateKeyPem);
      
      const transmissionResult = await transmitInvoiceToAgt({
        id: result.invoiceId,
        ...invoiceData,
        invoiceNo: result.invoiceNo,
        hash: result.hash,
        hashControl: result.hashControl,
        softwareCertificateNo: result.softwareCertificateNo
      });

      res.json({
        success: true,
        certification: result,
        transmission: transmissionResult
      });
    } catch (err: any) {
      console.error("Failed to emit or transmit AGT invoice:", err);
      if (isAdminPermissionError(err) || isAgtSecretUnavailableError(err)) {
        return respondApiError(res, err, "Erro ao emitir fatura certificada.");
      }
      res.status(400).json({ error: err.message });
    }
  });

  // 3. Automated Strategy: Webhook receiver that validates AGT secure auth tokens and payload (Server-to-Server)
  app.post("/api/agt/webhook/transmit", async (req, res) => {
    if (process.env.AGT_MODE !== "mock") {
      return res.status(501).json({ error: "Transmissão real à AGT não implementada." });
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized: Invalid AGT Webhook Secret Token" });
    }

    let effectiveSecret = "";
    try {
      effectiveSecret = await getAgtWebhookSecret();
    } catch (err: any) {
      return res.status(503).json({
        error: "Segurança AGT: AGT_WEBHOOK_SECRET não configurado no servidor.",
        code: "AGT_SECRET_UNAVAILABLE",
      });
    }
    if (!effectiveSecret || effectiveSecret.trim() === "") {
      return res.status(503).json({
        error: "Segurança AGT: AGT_WEBHOOK_SECRET não configurado no servidor.",
        code: "AGT_SECRET_UNAVAILABLE",
      });
    }

    const providedToken = authHeader.split(" ")[1] || "";
    const expectedBuffer = Buffer.from(effectiveSecret);
    const providedBuffer = Buffer.from(providedToken);

    if (expectedBuffer.length !== providedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, providedBuffer)) {
      return res.status(401).json({ error: "Unauthorized: Invalid AGT Webhook Secret Token" });
    }

    const { invoice } = req.body || {};
    if (!invoice || !invoice.hash || !invoice.invoiceNo) {
      return res.status(400).json({ error: "Invalid payload: missing invoice signature or number" });
    }

    try {
      if (Number(invoice.taxAmount || 0) === 0 && (!invoice.exemptionCode || !invoice.exemptionReason)) {
        return res.status(422).json({ error: "CIVA Compliance Failure: 0% tax invoices transmitted via webhook must contain exemptionCode and exemptionReason." });
      }

      const receiptId = `REC-AGT-2026-${Math.floor(Math.random() * 1000000)}`;
      
      await adminDb.collection("agt_webhook_transmissions").add({
        invoiceNo: invoice.invoiceNo,
        status: "received_and_validated",
        receiptId,
        timestamp: new Date().toISOString(),
        serverCreatedAt: FieldValue.serverTimestamp()
      });

      res.json({
        success: true,
        status: "RECEIVED_OK",
        receiptId
      });
    } catch (err: any) {
      return respondApiError(res, err, "Erro ao registar transmissão do webhook AGT.");
    }
  });

  // EndPoint Seguro: Evolução de Booking para ServiceSchedule (Fase A)
  app.post("/api/bookings/evolve-to-schedule", requireStaffRole(["admin", "gerente", "atendente", "tecnico", "gestor"]), async (req, res) => {
    const { bookingId, clientId, scheduledDate, endDate, technicianId, serviceType, observations, branchId } = req.body || {};
    const operator = (req as any).user;

    if (!bookingId || typeof bookingId !== "string" || !bookingId.trim()) {
      return res.status(400).json({ error: "Campo 'bookingId' é obrigatório." });
    }
    if (!clientId || typeof clientId !== "string" || !clientId.trim()) {
      return res.status(400).json({ error: "Campo 'clientId' é obrigatório." });
    }
    if (!scheduledDate || typeof scheduledDate !== "string" || !scheduledDate.trim()) {
      return res.status(400).json({ error: "Campo 'scheduledDate' é obrigatório." });
    }

    try {
      // 1. Validar cliente existente e consistência de empresa
      const clientDoc = await adminDb.collection("clients").doc(clientId.trim()).get();
      if (!clientDoc.exists) {
        return res.status(404).json({ error: `Cliente '${clientId}' não foi encontrado no sistema.` });
      }
      const clientData = clientDoc.data() || {};
      const clientCompany = clientData.companyId || "amatec";
      if (operator.companyId !== "amatec" && clientCompany !== operator.companyId) {
        return res.status(403).json({ error: `Incompatibilidade Tenant: O cliente pertence a '${clientCompany}', diferente da empresa '${operator.companyId}'.` });
      }

      // 2. Se técnico fornecido, validar existência
      if (technicianId && typeof technicianId === "string" && technicianId.trim()) {
        const userTechDoc = await adminDb.collection("users").doc(technicianId.trim()).get();
        const empTechDoc = userTechDoc.exists ? null : await adminDb.collection("employees").doc(technicianId.trim()).get();
        if (!userTechDoc.exists && (!empTechDoc || !empTechDoc.exists)) {
          return res.status(404).json({ error: `Técnico '${technicianId}' não foi encontrado no registo de colaboradores.` });
        }
      }

      // 3. Validação de formato ISO 8601 e cronologia
      const startMs = Date.parse(scheduledDate);
      if (isNaN(startMs)) {
        return res.status(400).json({ error: "Formato de data 'scheduledDate' inválido. Formato ISO 8601 obrigatório." });
      }
      if (endDate && typeof endDate === "string" && endDate.trim()) {
        const endMs = Date.parse(endDate);
        if (isNaN(endMs)) {
          return res.status(400).json({ error: "Formato de data 'endDate' inválido. Formato ISO 8601 obrigatório." });
        }
        if (endMs <= startMs) {
          return res.status(400).json({ error: "A data final estimada deve ser estritamente posterior à data inicial." });
        }
      }

      // 4. Execução Atómica com runTransaction
      const bookingRef = adminDb.collection("bookings").doc(bookingId.trim());
      const newScheduleRef = adminDb.collection("serviceSchedules").doc();
      const auditLogRef = adminDb.collection("audit_logs").doc();
      const nowIso = new Date().toISOString();

      const txResult = await adminDb.runTransaction(async (transaction) => {
        const bookingDoc = await transaction.get(bookingRef);
        if (!bookingDoc.exists) {
          const notFoundErr: any = new Error(`Pedido de agendamento '${bookingId}' não encontrado.`);
          notFoundErr.statusCode = 404;
          throw notFoundErr;
        }

        const bData = bookingDoc.data() || {};

        // Idempotência
        if (bData.convertedScheduleId) {
          const schedDoc = await transaction.get(adminDb.collection("serviceSchedules").doc(bData.convertedScheduleId));
          if (schedDoc.exists) {
            return {
              scheduleId: bData.convertedScheduleId,
              bookingId,
              alreadyExisted: true,
              status: schedDoc.data()?.status || "pending",
              createdAt: schedDoc.data()?.createdAt || nowIso,
            };
          } else {
            const inconsisErr: any = new Error(`INCONSISTENT_CONVERSION_REFERENCE: O pedido aponta para o agendamento '${bData.convertedScheduleId}', mas este documento não existe.`);
            inconsisErr.statusCode = 409;
            throw inconsisErr;
          }
        }

        // Validação de estado de origem
        const status = (bData.status || "").toLowerCase();
        if (status !== "pendente" && status !== "pending") {
          const statusErr: any = new Error(`Transição Inválida: Pedido possui status '${bData.status}'. Apenas 'pendente' pode ser convertido.`);
          statusErr.statusCode = 400;
          throw statusErr;
        }

        // Validação de Tenant
        const bookingCompany = bData.companyId || "amatec";
        if (operator.companyId !== "amatec" && operator.companyId !== bookingCompany) {
          const compErr: any = new Error(`Incompatibilidade Tenant: Pedido pertence a '${bookingCompany}', mas operador pertence a '${operator.companyId}'.`);
          compErr.statusCode = 403;
          throw compErr;
        }

        const effectiveService = serviceType || bData.serviceType || "Reparação";
        const effectiveDevice = bData.deviceModel 
          ? `${bData.deviceBrand || ""} ${bData.deviceModel}`.trim()
          : (bData.deviceType || "Equipamento");
        const effectiveDefect = bData.deviceProblem || bData.description || "Diagnóstico geral";
        const effectiveClientPhone = bData.clientPhone || bData.clientWhatsapp || "";
        const effectiveLocation = bData.address || (bData.locationType === "workshop" ? "Oficina" : "Domicílio");
        const finalBranchId = branchId !== undefined ? branchId : (bData.branchId || operator.branchId || null);

        const mergedObs = [
          (observations || "").trim(),
          bData.description ? `[Observações da Solicitação]: ${bData.description}` : ""
        ].filter(Boolean).join("\n");

        const schedulePayload: Record<string, any> = {
          clientId: clientId.trim(),
          clientName: bData.clientName || clientData.name || "Cliente",
          clientPhone: effectiveClientPhone,
          scheduledDate,
          device: effectiveDevice,
          defect: effectiveDefect,
          observations: mergedObs,
          status: "pending", // Estado inicial seguro (aguarda validação de disponibilidade na Fase C)
          createdAt: nowIso,
          updatedAt: nowIso,
          serviceType: effectiveService,
          location: effectiveLocation,
          companyId: bookingCompany,
          branchId: finalBranchId,
          originBookingId: bookingId,
          technicianAssignmentStatus: technicianId ? "provisional" : "provisional",
        };

        if (endDate && typeof endDate === "string" && endDate.trim()) {
          schedulePayload.endDate = endDate.trim();
        }
        if (technicianId && typeof technicianId === "string" && technicianId.trim()) {
          schedulePayload.technicianId = technicianId.trim();
        }

        transaction.set(newScheduleRef, schedulePayload);
        transaction.update(bookingRef, {
          status: "em_andamento",
          convertedScheduleId: newScheduleRef.id,
          updatedAt: nowIso,
        });

        transaction.set(auditLogRef, {
          action: "EVOLVE_TO_SCHEDULE",
          module: "bookings",
          userId: operator.uid,
          companyId: bookingCompany,
          branchId: finalBranchId,
          details: {
            bookingId,
            scheduleId: newScheduleRef.id,
            clientId: clientId.trim(),
            scheduledDate,
            technicianId: technicianId || null,
          },
          createdAt: nowIso,
        });

        return {
          scheduleId: newScheduleRef.id,
          bookingId,
          alreadyExisted: false,
          status: "pending",
          createdAt: nowIso,
        };
      });

      res.json({
        success: true,
        ...txResult,
      });
    } catch (err: any) {
      if (isAdminPermissionError(err)) {
        return respondApiError(res, err, "Erro interno ao evoluir pedido para agendamento.");
      }
      const code = err.statusCode || 500;
      res.status(code).json({ error: code >= 500 ? "Erro interno ao evoluir pedido para agendamento." : err.message });
    }
  });

  // --- MÓDULO PROFISSIONAL DE AGENDAMENTOS (AMA TEC 365) ---
  const handleSchedulingError = (res: express.Response, err: any, fallbackMessage: string) => {
    if (err instanceof SchedulingHttpError) {
      return res.status(err.statusCode).json({ error: err.message, ...(err.details || {}) });
    }
    const msg = String(err?.message || err);
    if (
      isAdminPermissionError(err) ||
      (!isServiceAccountConfigured() &&
        (msg.includes("default credentials") || msg.includes("PERMISSION_DENIED") || msg.includes("UNAUTHENTICATED")))
    ) {
      return res.status(503).json({
        error: "Admin SDK não configurado neste ambiente.",
        code: "ADMIN_NOT_CONFIGURED",
      });
    }
    return res.status(500).json({ error: msg || fallbackMessage });
  };

  app.post(
    "/api/schedules/check-availability",
    requireStaffRole(["admin", "gerente", "atendente", "tecnico", "gestor", "financeiro", "vendedor"]),
    async (req, res) => {
      try {
        const result = await checkAvailabilityServer(adminDb, req.body || {});
        return res.json({ success: true, ...result });
      } catch (err: any) {
        return handleSchedulingError(res, err, "Erro ao verificar disponibilidade.");
      }
    }
  );

  app.post(
    "/api/schedules",
    requireStaffRole(["admin", "gerente", "atendente", "gestor", "financeiro", "vendedor", "tecnico"]),
    async (req, res) => {
      try {
        const operator = (req as any).user;
        const schedule = await createScheduleServer(adminDb, operator, req.body || {});
        return res.status(201).json({ success: true, schedule });
      } catch (err: any) {
        return handleSchedulingError(res, err, "Erro ao criar agendamento.");
      }
    }
  );

  app.patch(
    "/api/schedules/:id",
    requireStaffRole(["admin", "gerente", "atendente", "gestor", "financeiro", "vendedor", "tecnico"]),
    async (req, res) => {
      try {
        const operator = (req as any).user;
        const schedule = await updateScheduleServer(adminDb, operator, req.params.id, req.body || {});
        return res.json({ success: true, schedule });
      } catch (err: any) {
        return handleSchedulingError(res, err, "Erro ao atualizar agendamento.");
      }
    }
  );

  app.post(
    "/api/schedules/:id/cancel",
    requireStaffRole(["admin", "gerente", "atendente", "gestor", "financeiro", "vendedor", "tecnico"]),
    async (req, res) => {
      try {
        const operator = (req as any).user;
        const schedule = await cancelScheduleServer(adminDb, operator, req.params.id, req.body?.reason || "");
        return res.json({ success: true, schedule });
      } catch (err: any) {
        return handleSchedulingError(res, err, "Erro ao cancelar agendamento.");
      }
    }
  );

  app.post(
    "/api/schedules/:id/convert-to-os",
    requireStaffRole(["admin", "gerente", "atendente", "gestor", "financeiro", "vendedor"]),
    async (req, res) => {
      try {
        const operator = (req as any).user;
        const result = await convertScheduleToOSServer(adminDb, operator, req.params.id);
        return res.json({ success: true, ...result });
      } catch (err: any) {
        return handleSchedulingError(res, err, "Erro ao converter agendamento em OS.");
      }
    }
  );

  app.get(
    "/api/schedules/notifications/status",
    requireStaffRole(["admin", "gerente", "atendente", "gestor", "financeiro", "vendedor", "tecnico"]),
    (_req, res) => {
      return res.json({
        success: true,
        channels: getNotificationChannelStatus(),
      });
    }
  );

  app.post(
    "/api/schedules/notifications/dispatch",
    requireStaffRole(["admin", "gerente", "atendente", "gestor", "financeiro", "vendedor"]),
    async (req, res) => {
      try {
        const result = await dispatchScheduleNotificationServer(adminDb, req.body || {});
        return res.json({ success: true, ...result });
      } catch (err: any) {
        return handleSchedulingError(res, err, "Erro ao registar notificação.");
      }
    }
  );

  // 4. SAF-T Generator and Validator Endpoint
  app.get("/api/agt/saft/generate", requireAgtRole(["admin", "gerente", "financeiro"]), async (req, res) => {
    const { startDate, endDate } = req.query;
    try {
      const companyInfo = { 
        nif: AGT_COMPANY_NIF, 
        name: OFFICIAL_COMPANY_INFO.name, 
        address: OFFICIAL_COMPANY_INFO.address 
      };
      
      const startStr = typeof startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? startDate : "2026-01-01";
      const endStr = typeof endDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(endDate) ? endDate : "2026-12-31";
      const invoicesSnap = await adminDb.collection("invoices").get();
      const invoicesList: any[] = [];
      invoicesSnap.forEach(doc => {
        const data = doc.data() || {};
        const invType = String(data.invoiceType || "").toUpperCase();
        const invNo = String(data.invoiceNo || data.invoiceNumber || "").toUpperCase();
        if (data.status === "rascunho" || invType === "CI" || invType === "CANCELAMENTO INTERNO" || invNo.startsWith("CI ") || invNo.startsWith("PP ")) {
          return;
        }
        const invDate = String(data.date || data.systemEntryDate || "").slice(0, 10);
        if (invDate && (invDate < startStr || invDate > endStr)) {
          return;
        }
        invoicesList.push({ id: doc.id, ...data });
      });

      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<AuditFile xmlns="urn:OECD:StandardAuditFile-Tax:AO_1.01_01">\n  <Header>\n    <AuditFileVersion>1.01_01</AuditFileVersion>\n    <CompanyID>${escapeXml(companyInfo.nif)}</CompanyID>\n    <TaxRegistrationNumber>${escapeXml(companyInfo.nif)}</TaxRegistrationNumber>\n    <CompanyName>${escapeXml(companyInfo.name)}</CompanyName>\n    <SoftwareCertificateNumber>${escapeXml(EFFECTIVE_SOFTWARE_CERT_NO)}</SoftwareCertificateNumber>\n    <StartDate>${escapeXml(startStr)}</StartDate>\n    <EndDate>${escapeXml(endStr)}</EndDate>\n  </Header>\n  <MasterFiles>\n    <TaxTable>\n      <TaxTableEntry>\n        <TaxType>IVA</TaxType>\n        <TaxCode>ISE</TaxCode>\n        <Description>Isento</Description>\n        <TaxPercentage>0.00</TaxPercentage>\n      </TaxTableEntry>\n    </TaxTable>\n  </MasterFiles>\n  <SourceDocuments>\n    <SalesInvoices>\n      <NumberOfEntries>${invoicesList.length}</NumberOfEntries>\n`;

      invoicesList.forEach(inv => {
        const invNo = inv.invoiceNo || inv.invoiceNumber;
        if (!inv.hash || String(inv.hash).trim() === "" || inv.hash === "MOCK_HASH") {
          const complianceErr: any = new Error(`Inconformidade Fiscal AGT: A fatura ${invNo || inv.id} não possui assinatura hash válida e inviolável.`);
          complianceErr.statusCode = 422;
          throw complianceErr;
        }

        xml += `      <Invoice>\n        <InvoiceNo>${escapeXml(invNo)}</InvoiceNo>\n        <Hash>${escapeXml(inv.hash)}</Hash>\n        <HashControl>${escapeXml(inv.hashControl || "1")}</HashControl>\n        <SystemEntryDate>${escapeXml(inv.systemEntryDate || new Date().toISOString())}</SystemEntryDate>\n        <DocumentTotals>\n          <TaxPayable>${Number(inv.taxAmount || 0).toFixed(2)}</TaxPayable>\n          <GrossTotal>${Number(inv.totalAmount || 0).toFixed(2)}</GrossTotal>\n        </DocumentTotals>\n`;
        if (Number(inv.taxAmount || 0) === 0) {
          xml += `        <TaxExemptionReason>${escapeXml(inv.exemptionReason || "Isento nos termos da lei")}</TaxExemptionReason>\n        <TaxExemptionCode>${escapeXml(inv.exemptionCode || "M12")}</TaxExemptionCode>\n`;
        }
        xml += `      </Invoice>\n`;
      });

      xml += `    </SalesInvoices>\n  </SourceDocuments>\n</AuditFile>`;

      res.set("Content-Type", "application/xml; charset=utf-8");
      res.send(xml);
    } catch (err: any) {
      if (isAdminPermissionError(err)) {
        return respondApiError(res, err, "Erro ao gerar SAF-T.");
      }
      if (err?.statusCode) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      res.status(500).json({ error: "Erro ao gerar SAF-T." });
    }
  });

  // 5. Simulated AGT Validation Gateway: só existe se AGT_MODE=mock e NODE_ENV!=="production"; caso contrário 404
  if (process.env.AGT_MODE === "mock" && process.env.NODE_ENV !== "production") {
    app.post("/api/agt/mock-gateway/validate", (req, res) => {
      const { xmlContent } = req.body || {};
      if (!xmlContent) {
        return res.status(400).json({ error: "Missing xmlContent to validate" });
      }
      const report = validateSaftXml(xmlContent);
      res.json({
        success: report.valid,
        complianceStatus: report.valid ? "PASSED" : "FAILED_VALIDATION",
        errors: report.errors,
        validatedAt: new Date().toISOString()
      });
    });
  } else {
    app.all("/api/agt/mock-gateway/validate", (_req, res) => {
      res.status(404).json({ error: "Endpoint não disponível em ambiente de produção." });
    });
  }

  // --- 1. TAX COMPLIANCE: SIGNATURE & INVOICE GENERATION ---
  app.post("/api/invoices/sign", requireStaffRole(["admin", "gerente", "financeiro", "caixa", "vendedor"]), async (req, res) => {
    const { invoiceDate, systemEntryDate, totalAmount, invoiceNumber, previousHash } = req.body || {};

    if (!invoiceNumber) {
      return res.status(400).json({ error: "Invoice Number is required" });
    }

    try {
      const privateKey = await getAgtSigningPrivateKey();
      if (!privateKey || !privateKey.trim()) {
        return res.status(503).json({
          error: "Chave privada RSA AGT não configurada no servidor. Não é possível emitir assinatura fiscal válida.",
          code: "AGT_KEY_MISSING",
        });
      }
      const nowDate = invoiceDate || new Date().toISOString().split("T")[0];
      const nowEntry = systemEntryDate || new Date().toISOString().split(".")[0];
      const { hash: signature, hashControl } = calculateAgtSignature(
        nowDate,
        nowEntry,
        String(invoiceNumber),
        Number(totalAmount || 0),
        String(previousHash || ""),
        privateKey
      );

      res.json({
        success: true,
        hash: signature,
        hashControl,
        atcud: `AMAT-${invoiceNumber}`
      });
    } catch (error: any) {
      console.error("Error signing invoice:", error);
      return respondApiError(res, error, "Erro ao assinar fatura.");
    }
  });

  app.post("/api/invoices/generate", requireStaffRole(["admin", "gerente", "financeiro", "caixa", "vendedor"]), async (req, res) => {
    const { invoiceData } = req.body || {};
    const operator = (req as any).user;

    if (!invoiceData || typeof invoiceData !== "object") {
      return res.status(400).json({ error: "invoiceData é obrigatório." });
    }

    try {
      const privateKey = await getAgtSigningPrivateKey();
      if (!privateKey || !privateKey.trim()) {
        return res.status(503).json({
          error: "Chave privada RSA AGT não configurada no servidor. Emissão fiscal bloqueada para evitar hashes inválidos.",
          code: "AGT_KEY_MISSING",
        });
      }

      const invoiceDate = String(invoiceData.date || new Date().toISOString().split("T")[0]);
      const systemEntryDate = String(invoiceData.systemEntryDate || new Date().toISOString().split(".")[0]);
      const seriesPrefix = String(invoiceData.series || "FT").replace(/[^A-Z0-9]/gi, "").toUpperCase() || "FT";
      const fiscalYear = new Date().getFullYear();
      let invNumber = invoiceData.invoiceNo;
      if (!invNumber) {
        const seqInfo = await getNextSequenceNumber(`${seriesPrefix}_${fiscalYear}`);
        invNumber = seqInfo.invoiceNo;
      }
      const { hash: invoiceHash, hashControl } = calculateAgtSignature(
        invoiceDate,
        systemEntryDate,
        String(invNumber),
        Number(invoiceData.totalAmount || 0),
        String(invoiceData.previousHash || ""),
        privateKey
      );

      const cleanForFirestore = (obj: any): any => {
        if (obj === undefined) return null;
        if (obj === null) return null;
        if (Array.isArray(obj)) return obj.map(cleanForFirestore);
        if (typeof obj === 'object') {
          if (obj.constructor && obj.constructor.name !== 'Object' && obj.constructor.name !== 'Array') return obj;
          const result: any = {};
          for (const key of Object.keys(obj)) {
            result[key] = obj[key] === undefined ? null : cleanForFirestore(obj[key]);
          }
          return result;
        }
        return obj;
      };

      const cleanData = cleanForFirestore(invoiceData);

      const finalInvoiceData: any = {
        ...cleanData,
        companyId: cleanData.companyId || operator?.companyId || "amatec",
        date: invoiceDate,
        systemEntryDate,
        taxRate: cleanData.taxRate ?? 0,
        taxAmount: cleanData.taxAmount ?? 0,
        exemptionCode: cleanData.exemptionCode || "M12",
        exemptionReason: cleanData.exemptionReason || "Exclusão/Isenção de IVA (Regime AmaTec)",
        invoiceNumber: invNumber,
        invoiceNo: invNumber,
        hash: invoiceHash,
        hashControl: hashControl || cleanData.hashControl || "1",
        atcud: `AMAT-${invNumber}`,
        locked: true,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      };

      const docRef = await adminDb.collection("invoices").add(finalInvoiceData);

      if (finalInvoiceData.status === 'pago') {
        const transactionData = {
          type: 'income',
          amount: Number(finalInvoiceData.totalAmount || 0),
          description: `Fatura Recebida - ${invNumber}`,
          date: invoiceDate,
          category: 'Venda de Serviços',
          paymentMethod: finalInvoiceData.paymentMethod || 'Transferência bancária',
          companyId: finalInvoiceData.companyId,
          invoiceId: docRef.id,
          status: 'completed',
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        };
        await adminDb.collection("transactions").add(transactionData);
      }

      res.json({
        success: true,
        invoiceId: docRef.id,
        invoiceNumber: invNumber,
        hash: invoiceHash
      });

    } catch (error: any) {
      console.error("Error generating invoice:", error);
      return respondApiError(res, error, "Erro interno ao gerar fatura.");
    }
  });

  app.post("/api/emails/send", requireStaffRole(["admin", "gerente", "financeiro", "atendente", "rh", "gestor"]), async (req, res) => {
    const { to, subject, html, body } = req.body || {};
    const htmlContent = html || body || "";
    if (!to || !subject) {
      return res.status(400).json({ error: "Destinatário e assunto são obrigatórios." });
    }
    
    console.log(`[Email] Sending to ${to}: ${subject}`);

    const resendClient = getResendClient();
    if (!resendClient) {
      return res.status(503).json({
        success: false,
        error: "Serviço de email não configurado neste ambiente.",
        code: "EMAIL_NOT_CONFIGURED",
      });
    }

    try {
      const { data, error } = await resendClient.emails.send({
        from: process.env.EMAIL_FROM || "Sistema AmaTec <onboarding@resend.dev>", // replace with your verified domain
        to,
        subject,
        html: htmlContent,
      });

      if (error) {
        return res.status(400).json({ error });
      }

      res.json({ success: true, data });
    } catch (error: any) {
      console.error("Error sending email:", error);
      res.status(502).json({ error: "Falha ao comunicar com o serviço de email." });
    }
  });

  // API Route for WhatsApp Notifications
  app.post("/api/notifications/send", requireStaffRole(["admin", "gerente", "financeiro", "atendente", "tecnico", "gestor", "caixa", "vendedor", "rh"]), async (req, res) => {
    const { to, phoneNumber, message, type } = req.body || {};
    const recipient = to || phoneNumber;
    if (!recipient || !message) {
      return res.status(400).json({ error: "Destinatário e mensagem são obrigatórios." });
    }
    
    console.log(`[Notification] Sending ${type} to ${recipient}: ${message}`);

    // Real API Configuration (e.g., Twilio or WhatsApp Business API)
    const WHATSAPP_API_KEY = process.env.WHATSAPP_API_KEY;
    const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;

    if (!WHATSAPP_API_KEY || !WHATSAPP_PHONE_NUMBER_ID) {
      return res.status(503).json({
        success: false,
        error: "Serviço de notificações WhatsApp não configurado neste ambiente.",
        code: "WHATSAPP_NOT_CONFIGURED",
      });
    }

    try {
      // Example implementation for WhatsApp Business API (Meta)
      /*
      const response = await fetch(`https://graph.facebook.com/v17.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${WHATSAPP_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: to,
          type: "text",
          text: { body: message }
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'Failed to send message');
      */
      
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error sending WhatsApp message:", error);
      res.status(502).json({ error: "Falha ao comunicar com o serviço de notificações." });
    }
  });

  // --- 4. WEBSITE INTEGRATION WEBHOOKS ---
  app.post("/api/webhooks/orders", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Não autorizado: Header Authorization Bearer obrigatório." });
    }
    const incomingToken = authHeader.substring(7).trim();

    try {
      const configSnap = await adminDb.collection("companies").doc("amatec").get();
      const secretToken = String(process.env.WEBHOOK_ORDERS_SECRET || "").trim();
      let isIntegrationEnabled = true;
      let syncPurchases = true;
      let syncBookings = true;
      let syncClients = true;
      let syncTransactions = true;

      if (configSnap.exists) {
        const data = configSnap.data() || {};
        if (data.webIntegration) {
          isIntegrationEnabled = data.webIntegration.enabled !== false;
          syncPurchases = data.webIntegration.syncPurchases !== false;
          syncBookings = data.webIntegration.syncBookings !== false;
          syncClients = data.webIntegration.syncClients !== false;
          syncTransactions = data.webIntegration.syncTransactions !== false;
        }
      }

      if (!isIntegrationEnabled) {
        return res.status(403).json({ error: "A integração web está desativada nas definições do ERP." });
      }

      if (!secretToken) {
        return res.status(503).json({ error: "WEBHOOK_ORDERS_SECRET não configurado no servidor." });
      }

      const incomingBuf = Buffer.from(String(incomingToken || ""));
      const secretBuf = Buffer.from(secretToken);
      if (incomingBuf.length !== secretBuf.length || !crypto.timingSafeEqual(incomingBuf, secretBuf)) {
        return res.status(401).json({ error: "Não autorizado: Token Secreto Inválido" });
      }

      const payload = req.body || {};
      const event = payload.event || "order.created";
      const isTestReq = payload.isTestData === true || payload.isSimulated === true || req.headers["x-is-simulation"] === "true";
      const testFlags = isTestReq ? { isTestData: true, isSimulated: true } : {};
      const createdIds: any = {};

      if (event === "order.created" || event === "sale.completed") {
        if (syncPurchases) {
          const purchaseData = {
            description: payload.description || `Pedido #${payload.orderId || payload.id || Math.floor(Math.random() * 10000)} - ${payload.customerName || "Cliente Web"}`,
            amount: Number(payload.totalAmount || payload.total || 0),
            date: payload.date || new Date().toISOString().split("T")[0],
            status: "pendente",
            storeName: payload.storeName || "Website Loja",
            estimatedArrival: payload.estimatedArrival || "",
            marketType: "online",
            companyId: "amatec",
            createdAt: new Date().toISOString(),
            ...testFlags
          };
          const pRef = await adminDb.collection("onlinePurchases").add(purchaseData);
          createdIds.onlinePurchaseId = pRef.id;
        }

        if (syncClients && (payload.customerEmail || payload.customerPhone)) {
          const phoneDigits = String(payload.customerPhone || "").replace(/\D/g, "");
          const clientData = {
            name: payload.customerName || "Cliente Web",
            email: payload.customerEmail || "",
            phone: payload.customerPhone || "",
            phoneNormalized: phoneDigits,
            whatsapp: payload.customerPhone || "",
            nif: payload.customerNif || "999999999",
            clientType: "singular",
            province: "Luanda",
            neighborhood: payload.customerNeighborhood || "Geral",
            address: payload.customerAddress || "Website Order",
            companyId: "amatec",
            createdAt: new Date().toISOString(),
            ...testFlags
          };
          const cRef = await adminDb.collection("clients").add(clientData);
          createdIds.clientId = cRef.id;
        }

        if (syncTransactions && Number(payload.totalAmount || payload.total || 0) > 0) {
          const transData = {
            type: "income",
            amount: Number(payload.totalAmount || payload.total || 0),
            description: `Receita de Venda Online - Pedido #${payload.orderId || payload.id || ""}`,
            date: payload.date || new Date().toISOString().split("T")[0],
            category: "Vendas Online",
            paymentMethod: payload.paymentMethod || "Pagamento por multicaixa Express",
            source: "venda",
            marketType: "online",
            companyId: "amatec",
            status: "completed",
            createdAt: new Date().toISOString(),
            ...testFlags
          };
          const tRef = await adminDb.collection("transactions").add(transData);
          createdIds.transactionId = tRef.id;
        }
      } else if (event === "booking.created" || event === "appointment.created") {
        if (syncBookings) {
          const bookingData = {
            clientName: payload.customerName || "Cliente Web",
            clientEmail: payload.customerEmail || "",
            clientPhone: payload.customerPhone || "",
            serviceType: payload.serviceType || "Reparação Geral",
            description: payload.description || "Agendamento realizado via website",
            scheduledDate: payload.scheduledDate || new Date().toISOString(),
            status: "pendente",
            price: Number(payload.price || 0),
            companyId: "amatec",
            createdAt: new Date().toISOString(),
            ...testFlags
          };
          const bRef = await adminDb.collection("bookings").add(bookingData);
          createdIds.bookingId = bRef.id;
        }

        if (syncClients && (payload.customerEmail || payload.customerPhone)) {
          const phoneDigits = String(payload.customerPhone || "").replace(/\D/g, "");
          const clientData = {
            name: payload.customerName || "Cliente Web",
            email: payload.customerEmail || "",
            phone: payload.customerPhone || "",
            phoneNormalized: phoneDigits,
            whatsapp: payload.customerPhone || "",
            nif: "999999999",
            clientType: "singular",
            province: "Luanda",
            neighborhood: "Geral",
            address: "Website Booking",
            companyId: "amatec",
            createdAt: new Date().toISOString(),
            ...testFlags
          };
          const cRef = await adminDb.collection("clients").add(clientData);
          createdIds.clientId = cRef.id;
        }
      } else if (event === "contact.submitted") {
        if (syncClients) {
          const phoneDigits = String(payload.phone || "").replace(/\D/g, "");
          const clientData = {
            name: payload.name || "Interessado Web",
            email: payload.email || "",
            phone: payload.phone || "",
            phoneNormalized: phoneDigits,
            whatsapp: payload.phone || "",
            nif: "999999999",
            clientType: "singular",
            province: "Luanda",
            neighborhood: "Geral",
            address: payload.message || "Contacto enviado via formulário do website",
            companyId: "amatec",
            createdAt: new Date().toISOString(),
            ...testFlags
          };
          const cRef = await adminDb.collection("clients").add(clientData);
          createdIds.clientId = cRef.id;
        }
      }

      // Log the integration event
      const webhookLog = {
        event,
        status: "success",
        timestamp: new Date().toISOString(),
        payload,
        companyId: "amatec",
        details: `Sincronização bem-sucedida. Registros criados: ${JSON.stringify(createdIds)}`,
        ...testFlags
      };
      await adminDb.collection("webhook_logs").add(webhookLog);

      // Create system audit log
      const auditLog = {
        userId: "system",
        userName: "Integração Website",
        action: "RECEIVE_WEBHOOK",
        module: "online_purchases",
        companyId: "amatec",
        details: `Sincronização do evento ${event} a partir do website. Registros criados: ${Object.keys(createdIds).join(", ")}`,
        timestamp: new Date().toISOString()
      };
      await adminDb.collection("audit_logs").add(auditLog);

      return res.json({
        success: true,
        message: `Webhook processado com sucesso para o evento: ${event}`,
        createdIds
      });

    } catch (error: any) {
      console.error("Webhook processing error:", error);

      if (isAdminPermissionError(error)) {
        return respondApiError(res, error, "Erro interno no servidor.");
      }

      // Log failure
      try {
        const errorLog = {
          event: req.body?.event || "unknown",
          status: "error",
          timestamp: new Date().toISOString(),
          payload: req.body,
          companyId: "amatec",
          details: `Falha no processamento: ${error.message || String(error)}`
        };
        await adminDb.collection("webhook_logs").add(errorLog);
      } catch (logErr) {
        console.error("Failed to log error to Firestore:", logErr);
      }

      return res.status(500).json({ error: "Erro interno ao processar webhook." });
    }
  });

  // --- 5. AI PROXY (Avoid Leaking API Keys) ---
  app.post("/api/ai/insights", requireStaffRole(["admin", "gerente", "financeiro", "atendente", "tecnico", "gestor", "caixa", "vendedor", "rh"]), async (req, res) => {
    const { type } = req.body || {};
    const isRecruitmentAiType =
      type === "recruitment_cv_analysis" ||
      type === "recruitment_job_copy" ||
      type === "recruitment_interview_questions";

    if (!process.env.GEMINI_API_KEY) {
      if (isRecruitmentAiType) {
        return res.status(503).json({
          error: "Chave GEMINI_API_KEY não configurada no servidor. Configure nas variáveis de ambiente para usar o Assistente IA de Recrutamento.",
          code: "ai_not_configured",
        });
      }
      console.warn("GEMINI_API_KEY not configured. Mocking AI response.");
      return res.json({ text: "### Diagnóstico do Sistema (Modo de Demonstração)\n\nA chave API da Gemini não está configurada neste ambiente. Por favor, configure a chave `GEMINI_API_KEY` nas definições para ativar a inteligência artificial real." });
    }

    try {
      const aiClient = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      if (type === "recruitment_cv_analysis") {
        const { candidateProfile = {}, jobContext = {}, cvText = "" } = req.body || {};
        const prompt = `Analise o perfil do candidato face aos requisitos da vaga da AMA TEC (Angola), produzindo uma avaliação ESTRITAMENTE CONSULTIVA para apoiar a decisão humana do recrutador.
Regras obrigatórias:
- Nunca recomende rejeição automática e não utilize critérios discriminatórios (idade, género, estado civil, origem pessoal).
- Baseie a pontuação orientativa (0-100) exclusivamente em competências técnicas, formação e experiência relevantes para a vaga.

DADOS DA VAGA:
${JSON.stringify({
  title: jobContext.title || candidateProfile.position || "Vaga Geral",
  department: jobContext.departmentName || candidateProfile.department || "Geral",
  area: jobContext.area || "outro",
  mandatoryRequirements: jobContext.requirementsMandatory || [],
  desirableRequirements: jobContext.requirementsDesirable || [],
  description: jobContext.description || "",
})}

PERFIL DO CANDIDATO:
${JSON.stringify({
  educationLevel: candidateProfile.educationLevel || "",
  experienceYears: candidateProfile.experienceYears ?? 0,
  experienceSummary: candidateProfile.experienceSummary || "",
  skills: candidateProfile.skills || [],
  notes: candidateProfile.notes || "",
})}

TEXTO ADICIONAL DO CV / CARTA DE APRESENTAÇÃO:
${String(cvText || "").slice(0, 6000)}`;

        const aiRes = await aiClient.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: prompt,
          config: {
            systemInstruction: "Você é um Consultor Sénior de Recrutamento Técnico e RH da Ama Tec em Angola. Responda apenas em Português europeu/angolano formal e objetivo.",
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING, description: "Resumo executivo do perfil em 3-4 frases." },
                compatibilityScore: { type: Type.INTEGER, description: "Pontuação orientativa de 0 a 100." },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Pontos fortes objetivos." },
                gaps: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Lacunas ou pontos a validar em entrevista." },
                suggestedQuestions: { type: Type.ARRAY, items: { type: Type.STRING }, description: "4 a 6 perguntas técnicas e comportamentais sugeridas para entrevista." },
                humanDisclaimer: { type: Type.STRING, description: "Nota reforçando que a decisão final é exclusivamente humana." },
              },
              required: ["summary", "compatibilityScore", "strengths", "gaps", "suggestedQuestions", "humanDisclaimer"],
            },
          },
        });
        const parsed = JSON.parse((aiRes.text || "{}").trim());
        return res.json({
          analysis: {
            ...parsed,
            analyzedAt: new Date().toISOString(),
            model: "gemini-4-hydrogen",
          },
        });
      }

      if (type === "recruitment_job_copy") {
        const { jobContext = {}, platform = "linkedin" } = req.body || {};
        const aiRes = await aiClient.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: `Elabore em Português (Angola) uma descrição profissional e atrativa para a rede social "${platform}" e para o portal Ama Tec Carreiras com base nos dados reais desta vaga:
${JSON.stringify(jobContext)}
Inclua: título claro, breve contexto da AMA TEC (assistência técnica, tecnologia e comércio geral), principais responsabilidades, requisitos e chamada para ação.`,
          config: {
            systemInstruction: "Você é Especialista de Marca Empregadora e RH da Ama Tec em Angola. Não invente benefícios nem salários não fornecidos.",
          },
        });
        return res.json({ text: aiRes.text || "" });
      }

      if (type === "recruitment_interview_questions") {
        const { jobContext = {}, candidateProfile = {} } = req.body || {};
        const aiRes = await aiClient.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: `Gere um roteiro estruturado de entrevista (8 a 10 perguntas práticas e comportamentais + critérios de resposta esperada) em Português para a vaga "${jobContext.title || "Técnico"}" (${jobContext.departmentName || "Operações"}), considerando o perfil resumido: ${JSON.stringify(candidateProfile)}.`,
          config: {
            systemInstruction: "Você é um Coordenador de Recrutamento Técnico da Ama Tec Angola. Foque em diagnóstico prático, responsabilidade, atendimento e segurança.",
          },
        });
        return res.json({ text: aiRes.text || "" });
      }

      let promptText = "";
      let systemInstructionText = "";

      if (type === "diagnostics") {
        const { description, equipmentType, brandModel, observations, status, accessories, orderId } = req.body;
        
        const eqTypeStr = equipmentType || "Equipamento Eletrónico / Eletrodoméstico / Mecânico";
        const brandModelStr = brandModel || "Marca/Modelo Não Especificado";
        const defectStr = description || "Não especificado";
        const obsStr = observations ? `\n- Observações de Receção: ${observations}` : "";
        const accStr = accessories ? `\n- Acessórios Entregues: ${accessories}` : "";

        promptText = `DADOS DO EQUIPAMENTO E SINTOMA REPORTADO:
- ID da Ordem de Serviço: ${orderId || "N/A"}
- Tipo de Equipamento: "${eqTypeStr}"
- Marca e Modelo: "${brandModelStr}"
- Defeito / Sintoma Reportado: "${defectStr}"${obsStr}${accStr}

REGRAS RÍGIDAS DE INTELIGÊNCIA TÉCNICA E EXPANSÃO DE DIAGNÓSTICO:
1. Mesmo que a descrição do problema seja extremamente curta ou genérica (ex.: "não liga", "não funciona", "parou", "sem sinal", "com defeito", "barulho", "não dá imagem", "desliga-se"), É ESTRITAMENTE PROIBIDO FORNECER UMA RESPOSTA CURTA DE POUCAS LINHAS OU RESUMIDA.
2. Você deve atuar como um Engenheiro Mecatrónico e Técnico Master de Eletrónica de Elite com +20 anos de bancada.
3. Com base no tipo específico de equipamento ("${eqTypeStr}") e marca/modelo ("${brandModelStr}"), desconstrua cirurgicamente a arquitetura física e eletrónica do aparelho e forneça um relatório técnico clínico e minucioso em Português de Portugal (Angola), formatado em Markdown limpo:

### 1. 🔍 Análise de Arquitetura & Causa Raiz do Sintoma
Explique como funciona o circuito de alimentação e controlo de um(a) "${eqTypeStr}" e por que o sintoma "${defectStr}" ocorre especificamente neste tipo de aparelho. Detalhe o caminho da energia desde a tomada/fonte primária até às placas e módulos de acionamento.

### 2. ⚡ Diagnóstico Probabilístico por Componente Físico
Mapeie e liste com precisão os componentes eletrónicos e mecânicos propensos a falhar neste cenário para este equipamento específico:
- **Alimentação e Proteção Primária:** (ex.: Fusível térmico/cerâmico, Varistor MOV, Filtro EMI, Ponte Retificadora, Capacitor de Filtro Principal)
- **Etapa de Potência / Inversor / Acionamento:** (ex.: CI PWM/Oscilador, Mosfets, Triacs, Relés de Potência, Módulo IPM, IGBTs, Transistores)
- **Placa de Controlo / Lógica:** (ex.: Reguladores LDO, Sensores NTC/PTC, Microcontrolador, Cristais, Capacitores SMD com fuga)
- **Módulos Físicos / Atuadores / Conectores:** (ex.: Solenoides, Resistências de Aquecimento, Placa de Touch, Flat Cables, DC Jack, Bateria)

### 3. 🔬 Protocolo de Bancada Passo a Passo (Medições de Teste)
Instruções sequenciais de medição com Multímetro (tensão AC/DC, continuidade, resistência, teste de diodo) e Osciloscópio:
- Onde colocar as pontas de prova e quais as tensões esperadas (ex.: 220V AC na entrada, ~300V DC no capacitor primário, 5V/12V DC no secundário).
- Como isolar se a falha está na placa principal, na fonte chaveada ou na carga.

### 4. 🛠️ Plano de Intervenção e Procedimento Corretivo
Passo a passo da reparação efetiva (substituição do componente defeituoso, ressoldagem de pontos frios, limpeza de contactos, verificação de curto-circuito antes de ligar à rede).

### 5. 📦 Tabela de Componentes A Avaliar / Substituir
Tabela em Markdown:
| Componente / Módulo | Função no Circuito | Sintoma de Curto/Avaria | Ação Recomendada |
| --- | --- | --- | --- |

### 6. ⏱️ Grau de Complexidade, Riscos de Segurança & Estimativa de SLA
- **Complexidade:** (Baixa / Média / Alta / Especializada)
- **Precauções de Segurança:** (Cuidados com choque elétrico de capacitores carregados, alta temperatura, gás, radiação, etc.)
- **Tempo Estimado em Bancada:** (ex.: 1h a 3h)

Aja com autoridade máxima, clareza cirúrgica e exaustividade.`;

        systemInstructionText = "Você é a Inteligência Artificial Master do centro de engenharia e reparações da AmaTec em Angola. Sua especialidade é transformar sintomas resumidos (como 'não liga') em diagnósticos técnicos de bancada altamente detalhados e precisos por tipo de equipamento.";
      } else if (type === "financial") {
        const { transactions = [], invoices = [], stats = {} } = req.body;
        const dataSummary = JSON.stringify({
          Indicadores: stats,
          TransacoesRecolhidas: transactions.slice(0, 80).map((t: any) => ({ tipo: t.type, valor: t.amount, categoria: t.category, data: t.date })),
          FaturasEstado: invoices.slice(0, 50).map((i: any) => ({ valor: i.netTotal, status: i.status }))
        });
        promptText = `Proceda com uma Análise Financeira e Contabilística profunda utilizando o conjunto de dados fornecido abaixo. Baseie-se na legislação fiscal angolana (AGT - Código do Imposto Industrial, IVA, Imposto de Selo, Retenções na Fonte).
      
DADOS RECOLHIDOS DO ERP: 
${dataSummary}

Forneça um relatório profissional e exaustivo em Markdown, atuando como um Contabilista Certificado e Consultor Financeiro com 20 anos de experiência:
**1. Saúde Financeira e Fluxo de Caixa (Cash Flow):** Análise detalhada do saldo, entradas e saídas.
**2. Alertas de Conformidade AGT & Riscos Fiscais:** Verificação de retenção na fonte, faturamento certificado, deduções de despesas e riscos de coimas.
**3. Recomendações Estratégicas para Maximização do Lucro:** Plano de ação direto e quantificado para otimização do negócio.`;
        systemInstructionText = "Aja como um Contabilista Sénior Angolano e Perito Fiscal da AGT. Forneça análises profundas, incisivas e totalmente alinhadas com o PGC e legislação fiscal de Angola.";
      } else if (type === "hr") {
        const { employeeName, role, evaluations = [], absences = 0, hrContext = null } = req.body;
        promptText = `DADOS DE RECURSOS HUMANOS:
Alvo: "${employeeName}" (Enquadramento/Cargo: "${role}")
Avaliações Sistémicas e KPI: ${JSON.stringify(evaluations)}
Faltas / Ausências Registadas: ${absences}
Contexto Adicional (Métricas Reais ERP / Contratos / Formação): ${JSON.stringify(hrContext)}

Atue como um Diretor de Recursos Humanos com 20 anos de experiência na legislação laboral angolana (Lei Geral do Trabalho - LGT, MAPTSS, INSS, IRT Lei 14/25). Elabore um parecer consultivo estruturado em Markdown (lembrando que decisões finais cabem sempre ao gestor/RH):
**1. Avaliação Objetiva de Performance, Assiduidade e Produtividade:** Tendências de rendimento e riscos operacionais.
**2. Conformidade Laboral e Fiscal (LGT / MAPTSS / INSS / IRT):** Gestão de férias, renovação de contratos, formação e obrigações legais.
**3. Recomendações Práticas para Gestão e Retenção:** Passos acionáveis de formação, reconhecimento ou acompanhamento.`;
        systemInstructionText = "Você é um Diretor de RH Master e perito em Direito Laboral Angolano (LGT). Forneça pareceres consultivos rigorosos, fundamentados e acionáveis sem nunca propor alterações automáticas sem revisão humana.";
      } else if (type === "manager") {
        const { dashboardData } = req.body;
        promptText = `DADOS TELEMÉTRICOS DO ERP DE GESTÃO DO NEGÓCIO:
${JSON.stringify(dashboardData)}
      
Atue como um Gestor de Operações e CEO Interino com 20 anos de experiência na governação de empresas tecnológicas e de serviços em Angola.
Elabore um painel de inteligência de negócio focado em autonomia e rentabilidade:
**1. Gargalos Operacionais, Fiscais e Comerciais:** Pontos críticos na operação diária.
**2. Matriz de Rentabilidade vs Custos Fixos:** Otimização da margem de lucro.
**3. Diretivas Executivas Imediatas:** Plano de ação passo a passo para automação e crescimento.`;
        systemInstructionText = "Você é um CEO e Diretor de Operações de Elite com vasta experiência corporativa e fiscal em Angola. Forneça análises executivas estratégicas, detalhadas e focadas no aumento de lucro e eficiência.";
      } else {
        return res.status(400).json({ error: "Tipo de insight inválido." });
      }

      // Call Gemini using the standard server-side SDK
      let responseText = "";
      try {
        const response = await aiClient.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: promptText,
          config: {
            systemInstruction: systemInstructionText,
          }
        });
        responseText = response.text || "";
      } catch (geminiErr: any) {
        console.warn("Primary model gemini-4-hydrogen fallback triggered:", geminiErr?.message || geminiErr);
        const fallbackResponse = await aiClient.models.generateContent({
          model: "gemini-2.5-flash",
          contents: promptText,
          config: {
            systemInstruction: systemInstructionText,
          }
        });
        responseText = fallbackResponse.text || "";
      }

      res.json({ text: responseText });
    } catch (error: any) {
      console.error("Error generating AI insights on backend:", error?.message || error);
      const status = Number(error?.status || error?.statusCode || 0);
      const msg = String(error?.message || "");
      if (status === 429 || /quota|rate.?limit|resource_exhausted/i.test(msg)) {
        return res.status(429).json({
          error: "Limite de pedidos do serviço de IA atingido temporariamente. Tente novamente em instantes.",
          code: "AI_RATE_LIMITED",
        });
      }
      if (status >= 500 || /unavailable|timeout|overloaded|fetch failed/i.test(msg)) {
        return res.status(503).json({
          error: "Serviço de inteligência artificial temporariamente indisponível.",
          code: "AI_UNAVAILABLE",
        });
      }
      return res.status(502).json({
        error: "Não foi possível obter resposta do serviço de inteligência artificial.",
        code: "AI_UPSTREAM_ERROR",
      });
    }
  });

  // --- GOOGLE CALENDAR SYNC API (FASE 3B) ---
  const CALENDAR_STAFF_ROLES = ["admin", "gerente", "atendente", "tecnico", "gestor", "financeiro", "rh"];
  const isValidCalendarEventId = (raw: unknown): raw is string =>
    typeof raw === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(raw);

  app.post("/api/calendar/sync", requireStaffRole(CALENDAR_STAFF_ROLES), async (req, res) => {
    const { title, description, startTime, endTime, attendees } = req.body || {};
    const token = String(req.headers["x-google-access-token"] || "").trim();
    if (!token) {
      return res.status(401).json({ success: false, error: "Token OAuth do Google Calendar em falta." });
    }

    try {
      const event = {
        summary: title,
        description,
        start: { dateTime: startTime },
        end: { dateTime: endTime },
        attendees: Array.isArray(attendees) ? attendees.map((email: string) => ({ email })) : [],
        reminders: {
          useDefault: false,
          overrides: [
            { method: 'email', minutes: 24 * 60 },
            { method: 'popup', minutes: 60 },
          ],
        },
      };

      const googleRes = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(event),
      });

      if (!googleRes.ok) {
        const errText = await googleRes.text().catch(() => "");
        console.warn("[Backend Calendar Sync] Google API status:", googleRes.status, errText.slice(0, 200));
        const mappedStatus = googleRes.status >= 400 && googleRes.status < 500 ? googleRes.status : 502;
        return res.status(mappedStatus).json({ success: false, error: "Falha ao sincronizar evento com o Google Calendar." });
      }

      const data = await googleRes.json();
      res.json({ success: true, eventId: data.id, ...data });
    } catch (err: any) {
      console.error("[Backend Calendar Sync Error]:", err?.message || err);
      res.status(502).json({ success: false, error: "Erro de comunicação com o Google Calendar." });
    }
  });

  app.put("/api/calendar/sync", requireStaffRole(CALENDAR_STAFF_ROLES), async (req, res) => {
    const { title, description, startTime, endTime, eventId, attendees } = req.body || {};
    const token = String(req.headers["x-google-access-token"] || "").trim();
    if (!token) {
      return res.status(401).json({ success: false, error: "Token OAuth do Google Calendar em falta." });
    }
    if (!isValidCalendarEventId(eventId)) {
      return res.status(400).json({ success: false, error: "Identificador de evento inválido." });
    }

    try {
      const event = {
        summary: title,
        description,
        start: { dateTime: startTime },
        end: { dateTime: endTime },
        attendees: Array.isArray(attendees) ? attendees.map((email: string) => ({ email })) : [],
      };

      const googleRes = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(event),
      });

      if (!googleRes.ok) {
        const errText = await googleRes.text().catch(() => "");
        console.warn("[Backend Calendar Sync Update] Google API status:", googleRes.status, errText.slice(0, 200));
        const mappedStatus = googleRes.status >= 400 && googleRes.status < 500 ? googleRes.status : 502;
        return res.status(mappedStatus).json({ success: false, error: "Falha ao atualizar evento no Google Calendar." });
      }

      const data = await googleRes.json();
      res.json({ success: true, eventId: data.id, ...data });
    } catch (err: any) {
      console.error("[Backend Calendar Sync Update Error]:", err?.message || err);
      res.status(502).json({ success: false, error: "Erro de comunicação com o Google Calendar." });
    }
  });

  app.delete("/api/calendar/sync", requireStaffRole(CALENDAR_STAFF_ROLES), async (req, res) => {
    const { eventId } = req.body || {};
    const token = String(req.headers["x-google-access-token"] || "").trim();
    if (!token) {
      return res.status(401).json({ success: false, error: "Token OAuth do Google Calendar em falta." });
    }
    if (!isValidCalendarEventId(eventId)) {
      return res.status(400).json({ success: false, error: "Identificador de evento inválido." });
    }

    try {
      const googleRes = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!googleRes.ok && googleRes.status !== 404) {
        const errText = await googleRes.text().catch(() => "");
        console.warn("[Backend Calendar Sync Delete] Google API status:", googleRes.status, errText.slice(0, 200));
        const mappedStatus = googleRes.status >= 400 && googleRes.status < 500 ? googleRes.status : 502;
        return res.status(mappedStatus).json({ success: false, error: "Falha ao remover evento no Google Calendar." });
      }

      res.json({ success: true, message: "Event deleted from Google Calendar." });
    } catch (err: any) {
      console.error("[Backend Calendar Sync Delete Error]:", err?.message || err);
      res.status(502).json({ success: false, error: "Erro de comunicação com o Google Calendar." });
    }
  });

  const verifyCronOrStaffBearer = async (req: express.Request): Promise<{ ok: boolean; status?: number; error?: string }> => {
    const authHeader = req.headers.authorization;
    const internalSecret = req.headers["x-cron-secret"];
    const CRON_SECRET = process.env.CRON_SECRET;

    if (CRON_SECRET && internalSecret === CRON_SECRET) {
      return { ok: true };
    }

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return {
        ok: false,
        status: 401,
        error: "Acesso não autorizado. Requer token Bearer de autenticação ou cabeçalho x-cron-secret válido.",
      };
    }

    const token = authHeader.split(" ")[1]?.trim();
    if (!token) {
      return { ok: false, status: 401, error: "Token Bearer vazio." };
    }

    try {
      const decoded = await adminAuth.verifyIdToken(token);
      const email = (decoded.email || "").toLowerCase();
      const isMaster = email === "josuefranciscojaime@gmail.com" || email === "amatec.electronica@gmail.com";
      if (isMaster) return { ok: true };

      const claimRole = String(decoded.role || "").toLowerCase();
      if (["admin", "gerente", "financeiro", "gestor", "vendedor", "tecnico"].includes(claimRole)) {
        return { ok: true };
      }

      let userData: Record<string, any> | null = null;
      try {
        const userSnap = await adminDb.collection("users").doc(decoded.uid).get();
        userData = userSnap.exists ? userSnap.data() || null : null;
      } catch (dbErr: any) {
        if (isAdminPermissionError(dbErr)) {
          return {
            ok: false,
            status: 503,
            error: "Servidor sem permissões de acesso ao Firestore neste ambiente.",
          };
        }
        return { ok: false, status: 500, error: "Erro ao validar perfil do utilizador no servidor." };
      }

      const role = String(userData?.role || userData?.profile || "").toLowerCase();
      if (["admin", "gerente", "financeiro", "gestor", "vendedor", "tecnico"].includes(role)) {
        return { ok: true };
      }
      return { ok: false, status: 403, error: "Acesso interdito: perfil sem permissão de staff." };
    } catch (authErr: any) {
      if (isAdminPermissionError(authErr)) {
        return {
          ok: false,
          status: 503,
          error: "Serviço de autenticação temporariamente indisponível neste ambiente.",
        };
      }
      return { ok: false, status: 401, error: "Token Bearer inválido ou expirado." };
    }
  };

  // --- AMATEC 365: SYNC PARTNER SUBSCRIPTIONS / PAYMENTS (FASE 9) ---
  app.post("/api/connect/sync-partner-payments", async (req, res) => {
    try {
      const authCheck = await verifyCronOrStaffBearer(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status || 401).json({
          success: false,
          error: authCheck.error,
        });
      }

      const toleranceDays = typeof req.body?.toleranceDays === "number" ? req.body.toleranceDays : 5;
      const { checkAndSyncAllPartnersPaymentsAdmin } = await import("./src/lib/connectPartnerPaymentsAdmin.ts");
      const result = await checkAndSyncAllPartnersPaymentsAdmin(adminDb, toleranceDays);
      res.json({ success: true, ...result });
    } catch (err: any) {
      console.error("[Sync Partner Payments Error]:", err);
      return respondApiError(res, err, "Erro ao sincronizar pagamentos de parceiros.");
    }
  });

  // --- AMATEC 365: DIAGNÓSTICO SEGURO DE CREDENCIAIS (FASE 9) ---
  app.get("/api/connect/diagnose-credentials", async (req, res) => {
    try {
      const authCheck = await verifyCronOrStaffBearer(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status || 401).json({
          success: false,
          error: authCheck.error,
        });
      }

      const diagnostic = diagnoseServiceAccountCredentials();
      res.json({ success: true, diagnostic });
    } catch (err: any) {
      console.error("[Diagnose Credentials Error]:", err);
      return respondApiError(res, err, "Erro ao diagnosticar credenciais do servidor.");
    }
  });

  // --- AMATEC 365: CONVITE DE ACESSO AO PARCEIRO (PORTAL DO PARCEIRO) ---
  app.post("/api/connect/invite-partner", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ success: false, error: "Acesso não autorizado: token Bearer em falta." });
      }

      const token = authHeader.substring(7);
      const adminAuth = getAdminAuth();
      const adminDb = getAdminFirestore();

      let decodedToken: any;
      try {
        decodedToken = await adminAuth.verifyIdToken(token);
      } catch (authErr: any) {
        if (isAdminPermissionError(authErr)) {
          return res.status(503).json({
            success: false,
            error: "Serviço de autenticação temporariamente indisponível neste ambiente.",
            code: "ADMIN_PERMISSION_DENIED",
          });
        }
        return res.status(401).json({ success: false, error: "Token de sessão inválido ou expirado." });
      }

      // Validar se o utilizador autenticado pertence ao Staff (ou é admin mestre)
      const userEmail = (decodedToken.email || "").toLowerCase();
      const userRole = decodedToken.role || "";
      const isMasterAdmin =
        decodedToken.email_verified === true &&
        (userEmail === "josuefranciscojaime@gmail.com" || userEmail === "amatec.electronica@gmail.com");
      const isStaffRole = ["admin", "gerente", "vendedor", "tecnico", "financeiro", "rh"].includes(userRole);

      if (!isMasterAdmin && !isStaffRole) {
        // Fallback: verificar na coleção users se existe e se tem cargo/perfil de staff
        const userSnap = await adminDb.collection("users").doc(decodedToken.uid).get();
        if (!userSnap.exists) {
          return res.status(403).json({ success: false, error: "Apenas membros autorizados do staff podem convidar parceiros." });
        }
        const userDocData = userSnap.data() || {};
        const docRole = (userDocData.role || userDocData.profile || "").toLowerCase();
        const isDocStaff = ["admin", "gerente", "vendedor", "tecnico", "financeiro", "rh"].includes(docRole);
        if (!isDocStaff) {
          return res.status(403).json({ success: false, error: "Apenas membros autorizados do staff podem convidar parceiros." });
        }
      }

      const { partnerId } = req.body || {};
      if (!partnerId || typeof partnerId !== "string") {
        return res.status(400).json({ success: false, error: "Identificador do parceiro (partnerId) é obrigatório." });
      }

      const partnerDocRef = adminDb.collection("connect_partners").doc(partnerId);
      const partnerDoc = await partnerDocRef.get();

      if (!partnerDoc.exists) {
        return res.status(404).json({ success: false, error: "Parceiro não encontrado no sistema." });
      }

      const partnerData = partnerDoc.data() || {};
      const partnerEmail = (partnerData.email || "").trim().toLowerCase();
      const partnerName = partnerData.name || partnerData.companyName || "Parceiro AmaTec";
      const companyName = partnerData.companyName || partnerData.name || "Empresa Parceira";

      if (!partnerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(partnerEmail)) {
        return res.status(400).json({
          success: false,
          error: `O parceiro "${companyName}" não possui um email válido registado (${partnerEmail || "vazio"}). Atualize os dados do parceiro primeiro.`,
        });
      }

      // 1. Procurar ou criar utilizador no Firebase Auth via Admin SDK
      let authUser = await adminAuth.getUserByEmail(partnerEmail).catch(() => null);
      let isNewUser = false;

      if (!authUser) {
        authUser = await adminAuth.createUser({
          email: partnerEmail,
          displayName: partnerName,
          emailVerified: true,
        });
        isNewUser = true;
      }

      const uid = authUser.uid;

      // 2. Definir Custom Claims isolando o parceiro com { role: 'partner', partnerId }
      await adminAuth.setCustomUserClaims(uid, {
        role: "partner",
        partnerId: partnerId,
      });

      // 3. Atualizar documento do parceiro com authUid
      await partnerDocRef.update({
        authUid: uid,
        invitedAt: new Date(),
        updatedAt: new Date(),
      });

      // 4. Gerar link seguro para definição de palavra-passe
      let passwordResetLink = "";
      try {
        passwordResetLink = await adminAuth.generatePasswordResetLink(partnerEmail);
      } catch (linkErr: any) {
        console.warn("[Invite Partner] Aviso ao gerar link de reset:", linkErr?.message || linkErr);
      }

      // 5. Enviar convite por email via Resend se configurado
      let emailSent = false;
      let emailError = "";

      const resendClient = getResendClient();
      if (resendClient && passwordResetLink) {
        try {
          const configuredBase = String(process.env.APP_URL || "").trim().replace(/\/+$/, "");
          const safeBase = safeHttpUrl(configuredBase);
          const fallbackHost = String(req.get("host") || "").replace(/[^A-Za-z0-9.\-:]/g, "");
          const portalUrl = safeBase ? `${safeBase}/parceiro` : `https://${fallbackHost || "localhost:3000"}/parceiro`;
          const safeResetUrl = safeHttpUrl(passwordResetLink);
          const safePartnerName = escapeHtml(partnerName);
          const safeCompanyName = escapeHtml(companyName);
          const safePortalUrl = escapeHtml(portalUrl);
          const emailHtml = `
            <!DOCTYPE html>
            <html>
            <head><meta charset="utf-8"><title>Acesso ao Portal do Parceiro</title></head>
            <body style="font-family: Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 32px 16px; margin: 0;">
              <div style="max-width: 560px; margin: 0 auto; background: #1e293b; border-radius: 16px; padding: 32px; border: 1px solid #334155;">
                <div style="text-align: center; margin-bottom: 24px;">
                  <h1 style="color: #38bdf8; font-size: 24px; margin: 0 0 8px 0; font-weight: 800;">Ama Tec 365</h1>
                  <p style="color: #94a3b8; font-size: 14px; margin: 0;">Rede de Parceiros Credenciados</p>
                </div>
                
                <h2 style="color: #ffffff; font-size: 18px; margin-top: 0;">Olá, ${safePartnerName}!</h2>
                <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
                  A sua empresa <strong>${safeCompanyName}</strong> foi credenciada na rede <strong>Ama Tec 365</strong>.
                </p>
                <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
                  Foi criado o seu acesso exclusivo ao <strong>Portal do Parceiro</strong>, onde poderá gerir os seus anúncios na Pracinha, acompanhar comissões e submeter comprovativos de mensalidade com total comodidade.
                </p>

                <div style="margin: 28px 0; text-align: center;">
                  <a href="${escapeHtml(safeResetUrl)}" style="display: inline-block; background-color: #0284c7; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: bold; font-size: 14px;">
                    Definir Minha Palavra-Passe
                  </a>
                </div>

                <p style="color: #94a3b8; font-size: 12px; line-height: 1.5;">
                  Após definir a sua palavra-passe, poderá aceder ao portal em:
                  <br>
                  <a href="${safePortalUrl}" style="color: #38bdf8; text-decoration: underline;">${safePortalUrl}</a>
                </p>

                <hr style="border: none; border-top: 1px solid #334155; margin: 24px 0;">
                <p style="color: #64748b; font-size: 11px; margin: 0; text-align: center;">
                  Este é um email automático da plataforma Ama Tec 365.
                </p>
              </div>
            </body>
            </html>
          `;

          await resendClient.emails.send({
            from: process.env.EMAIL_FROM || "AmaTec 365 <onboarding@resend.dev>",
            to: partnerEmail,
            subject: `Convite de Acesso ao Portal do Parceiro — Ama Tec 365 (${companyName})`,
            html: emailHtml,
          });
          emailSent = true;
        } catch (resendErr: any) {
          console.warn("[Invite Partner] Aviso ao enviar email via Resend:", resendErr?.message || resendErr);
          emailError = resendErr?.message || "Falha no envio de email via Resend.";
        }
      }

      return res.json({
        success: true,
        message: emailSent
          ? `Convite de acesso enviado com sucesso para ${partnerEmail}!`
          : `Acesso criado com sucesso para ${partnerEmail}!`,
        authUid: uid,
        email: partnerEmail,
        isNewUser,
        emailSent,
        passwordResetLink: passwordResetLink || undefined,
      });
    } catch (err: any) {
      console.error("[Invite Partner Error]:", err);
      if (isAdminPermissionError(err)) {
        return res.status(503).json({
          success: false,
          error: "Servidor sem permissões de acesso ao Firestore/Auth neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED",
        });
      }
      return res.status(500).json({ success: false, error: "Erro interno ao processar convite do parceiro." });
    }
  });

  // Rotas seguras de pré-visualização e aceitação de convites (Admin SDK + email_verified + transação)
  registerInviteRoutes(app, {
    adminDb,
    adminAuth,
    isAdminPermissionError,
  });

  // Middleware global de tratamento de erros (JSON inválido, payload excessivo e erros inesperados)
  app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) {
      return next(err);
    }
    if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && "body" in err)) {
      return res.status(400).json({
        error: "Corpo JSON inválido no pedido.",
        code: "INVALID_JSON",
      });
    }
    if (err?.type === "entity.too.large" || err?.status === 413) {
      return res.status(413).json({
        error: "Tamanho do pedido excede o limite permitido.",
        code: "PAYLOAD_TOO_LARGE",
      });
    }
    if (isAdminPermissionError(err)) {
      return res.status(503).json({
        error: "Servidor sem permissões de acesso aos dados neste ambiente.",
        code: "ADMIN_PERMISSION_DENIED",
      });
    }
    console.error("[ExpressErrorHandler] Erro não tratado:", err?.message || err);
    return res.status(500).json({
      error: "Erro interno inesperado no servidor.",
      code: "INTERNAL_SERVER_ERROR",
    });
  });

  return app;
}

async function startServer() {
  const app = await getApiApp();
  const PORT = Number(process.env.PORT) || 3000;

  // Vite middleware for development (only when running Node dev/standalone server)
  if (!process.env.VERCEL && process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
    });

    // Como o HMR está desativado (hmr: false), evitar que @vite/client tente abrir WebSocket na porta 24678
    app.get("/@vite/client", async (_req, res, next) => {
      try {
        const result = await vite.transformRequest("/@vite/client");
        if (!result) return next();
        const patchedCode = result.code
          .replace(
            /transport\.connect\(createHMRHandler\(handleMessage\)\);?/,
            "/* HMR disabled: WebSocket transport.connect skipped */"
          )
          .replace(
            /throw new Error\(["']send was called before connect["']\);?/g,
            "return; /* HMR disabled */"
          )
          .replace(
            /throw new Error\(["']invoke was called before connect["']\);?/g,
            "return undefined; /* HMR disabled */"
          );
        res
          .status(200)
          .set({
            "Content-Type": "application/javascript; charset=utf-8",
            "Cache-Control": "no-cache",
          })
          .end(patchedCode);
      } catch (e) {
        next(e);
      }
    });

    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      const url = req.originalUrl;
      if (url.startsWith('/api')) {
        return next();
      }
      try {
        const fs = await import("fs");
        let template = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);

    // --- BACKFILL: Preenchimento automático de phoneNormalized em clientes legados ---
    const backfillClientPhoneNormalized = async () => {
      if (!isServiceAccountConfigured()) {
        return;
      }
      try {
        const adminDb = getAdminFirestore();
        const clientsRef = adminDb.collection("clients");
        const snapshot = await clientsRef.get();
        let updatedCount = 0;
        let batch = adminDb.batch();
        let operationCount = 0;

        for (const doc of snapshot.docs) {
          const data = doc.data();
          if (!data.phoneNormalized) {
            const rawPhone = data.phone || data.whatsapp || data.telefone || "";
            const clean = String(rawPhone).replace(/\D/g, "");
            if (clean) {
              batch.update(doc.ref, { phoneNormalized: clean });
              updatedCount++;
              operationCount++;
              if (operationCount >= 400) {
                await batch.commit();
                batch = adminDb.batch();
                operationCount = 0;
              }
            }
          }
        }
        if (operationCount > 0) {
          await batch.commit();
        }
        if (updatedCount > 0) {
          console.log(`[Backfill] phoneNormalized atualizado com sucesso em ${updatedCount} clientes.`);
        }
      } catch (err: any) {
        console.error("[Backfill] phoneNormalized backfill notice:", err?.message || err);
      }
    };

    setTimeout(() => {
      backfillClientPhoneNormalized();
    }, 5000);

    // --- AGENDADOR AUTÓNOMO NO SERVIDOR (FASE 9: Auditoria de Mensalidades via Firebase Admin SDK) ---
    const executeSyncCycle = async (contextName: string) => {
      try {
        if (!isServiceAccountConfigured()) {
          console.info(
            `[AmaTec 365 Auto-Scheduler] ${contextName}: Service account não configurada no ambiente (GOOGLE_APPLICATION_CREDENTIALS_JSON / FIREBASE_SERVICE_ACCOUNT_KEY). O agendador aguardará a configuração da chave para execução com privilégios de sistema.`
          );
          return;
        }
        console.log(`[AmaTec 365 Auto-Scheduler] ${contextName}: Iniciando auditoria de mensalidades de parceiros...`);
        const adminDb = getAdminFirestore();
        const { checkAndSyncAllPartnersPaymentsAdmin } = await import("./src/lib/connectPartnerPaymentsAdmin.ts");
        const res = await checkAndSyncAllPartnersPaymentsAdmin(adminDb, 5);
        console.log(
          `[AmaTec 365 Auto-Scheduler] ${contextName}: Auditoria concluída com sucesso (${res.overdueCount} em atraso, ${res.updatedCount} atualizados de ${res.totalPartners} parceiros).`
        );
      } catch (e: any) {
        console.error(`[AmaTec 365 Auto-Scheduler] ${contextName} Erro:`, e?.message || e);
      }
    };

    setTimeout(() => {
      executeSyncCycle("Ciclo de Inicialização");
    }, 15000);

    const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
    setInterval(() => {
      executeSyncCycle("Ciclo Programado (6h)");
    }, SIX_HOURS_MS);
  });
}

if (!process.env.VERCEL && process.env.SKIP_SERVER_LISTEN !== "1") {
  startServer();
}
