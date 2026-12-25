import type { Express, Request, Response, RequestHandler } from "express";
import rateLimit from "express-rate-limit";

export const VALID_INVITE_ROLES = [
  "admin",
  "gerente",
  "caixa",
  "tecnico",
  "vendedor",
  "financeiro",
  "rh",
  "atendente",
  "gestor",
] as const;

export type ValidInviteRole = (typeof VALID_INVITE_ROLES)[number];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOKEN_REGEX = /^[A-Za-z0-9_-]{16,200}$/;

const DEFAULT_MASTER_EMAILS = [
  "josuefranciscojaime@gmail.com",
  "amatec.electronica@gmail.com",
];

export function maskEmail(email: string): string {
  const clean = email.trim().toLowerCase();
  const atIndex = clean.indexOf("@");
  if (atIndex <= 0) return "***";
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex + 1);
  if (local.length <= 2) return `${local[0] || "*"}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

export function normalizeInviteRole(role: unknown): ValidInviteRole | null {
  if (typeof role !== "string") return null;
  const cleaned = role.trim().toLowerCase();
  return (VALID_INVITE_ROLES as readonly string[]).includes(cleaned)
    ? (cleaned as ValidInviteRole)
    : null;
}

class InviteHttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface InviteRouteDeps {
  adminDb: any;
  adminAuth: any;
  isAdminPermissionError: (err: any) => boolean;
  masterAdminEmails?: string[];
  previewLimiter?: RequestHandler;
  acceptLimiter?: RequestHandler;
}

function getMasterEmailsSet(custom?: string[]): Set<string> {
  const envEmails = (process.env.AGT_MASTER_ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set([
    ...DEFAULT_MASTER_EMAILS,
    ...envEmails,
    ...(custom || []).map((e) => e.trim().toLowerCase()).filter(Boolean),
  ]);
}

export function registerInviteRoutes(app: Express, deps: InviteRouteDeps): void {
  const { adminDb, adminAuth, isAdminPermissionError } = deps;
  const masterEmails = getMasterEmailsSet(deps.masterAdminEmails);

  const previewLimiter =
    deps.previewLimiter ||
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 15,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error: "Demasiados pedidos de validação de convite. Aguarde 15 minutos antes de tentar novamente.",
        code: "RATE_LIMITED",
      },
    });

  const acceptLimiter =
    deps.acceptLimiter ||
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 10,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error: "Demasiadas tentativas de aceitação de convite. Aguarde 15 minutos antes de tentar novamente.",
        code: "RATE_LIMITED",
      },
    });

  app.get("/api/invites/preview", previewLimiter, async (req: Request, res: Response) => {
    const rawToken = typeof req.query.token === "string" ? req.query.token.trim() : "";
    if (!TOKEN_REGEX.test(rawToken)) {
      return res.status(400).json({
        error: "Token de convite inválido.",
        code: "INVALID_TOKEN",
      });
    }

    try {
      const snap = await adminDb
        .collection("invites")
        .where("token", "==", rawToken)
        .limit(1)
        .get();

      if (snap.empty) {
        return res.status(404).json({
          error: "Convite não encontrado ou inválido.",
          code: "INVITE_NOT_FOUND",
        });
      }

      const invite = snap.docs[0].data() || {};
      if (invite.status !== "pending") {
        return res.status(409).json({
          error: "Este convite já foi utilizado ou cancelado.",
          code: "INVITE_NOT_PENDING",
        });
      }

      const expiresMs = invite.expiresAt ? new Date(invite.expiresAt).getTime() : NaN;
      if (!Number.isFinite(expiresMs) || expiresMs < Date.now()) {
        return res.status(410).json({
          error: "Este convite já expirou.",
          code: "INVITE_EXPIRED",
        });
      }

      const inviteEmail = typeof invite.email === "string" ? invite.email.trim().toLowerCase() : "";
      if (!inviteEmail || !EMAIL_REGEX.test(inviteEmail)) {
        return res.status(400).json({
          error: "Este convite não tem um e-mail válido associado e não pode ser aceite.",
          code: "INVITE_EMAIL_REQUIRED",
        });
      }

      const role = normalizeInviteRole(invite.role);
      if (!role) {
        return res.status(400).json({
          error: "O cargo associado a este convite é inválido.",
          code: "INVITE_INVALID_ROLE",
        });
      }

      return res.json({
        valid: true,
        maskedEmail: maskEmail(inviteEmail),
        role,
        expiresAt: invite.expiresAt,
      });
    } catch (err: any) {
      if (isAdminPermissionError(err)) {
        return res.status(503).json({
          error: "Serviço de convites temporariamente indisponível neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED",
        });
      }
      console.error("[Invites Preview Error]:", err?.message || err);
      return res.status(500).json({
        error: "Erro ao validar o convite.",
        code: "INTERNAL_SERVER_ERROR",
      });
    }
  });

  app.post("/api/invites/accept", acceptLimiter, async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Não autorizado: Token de sessão em falta.",
        code: "MISSING_AUTH_TOKEN",
      });
    }

    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      return res.status(401).json({
        error: "Não autorizado: Token de sessão em falta.",
        code: "MISSING_AUTH_TOKEN",
      });
    }

    const rawToken = typeof req.body?.token === "string" ? req.body.token.trim() : "";
    if (!TOKEN_REGEX.test(rawToken)) {
      return res.status(400).json({
        error: "Token de convite inválido.",
        code: "INVALID_TOKEN",
      });
    }

    const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const cleanName = rawName.slice(0, 120);

    let decodedToken: any;
    try {
      decodedToken = await adminAuth.verifyIdToken(idToken);
    } catch (err: any) {
      if (isAdminPermissionError(err)) {
        return res.status(503).json({
          error: "Serviço de autenticação temporariamente indisponível neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED",
        });
      }
      return res.status(401).json({
        error: "Token de sessão inválido ou expirado.",
        code: "INVALID_AUTH_TOKEN",
      });
    }

    if (decodedToken?.email_verified !== true) {
      return res.status(403).json({
        error: "É necessário ter o e-mail verificado para aceitar o convite.",
        code: "EMAIL_NOT_VERIFIED",
      });
    }

    const verifiedEmail =
      typeof decodedToken?.email === "string" ? decodedToken.email.trim().toLowerCase() : "";
    if (!verifiedEmail || !EMAIL_REGEX.test(verifiedEmail)) {
      return res.status(403).json({
        error: "A conta autenticada não possui um e-mail válido.",
        code: "INVALID_USER_EMAIL",
      });
    }

    if (masterEmails.has(verifiedEmail)) {
      return res.status(409).json({
        error: "Não é permitido alterar o cargo de uma conta mestre através de convite.",
        code: "MASTER_ACCOUNT_PROTECTED",
      });
    }

    try {
      const result = await adminDb.runTransaction(async (tx: any) => {
        const inviteQuery = adminDb
          .collection("invites")
          .where("token", "==", rawToken)
          .limit(1);
        const inviteSnap = await tx.get(inviteQuery);

        if (inviteSnap.empty) {
          throw new InviteHttpError(404, "INVITE_NOT_FOUND", "Convite não encontrado ou inválido.");
        }

        const inviteDoc = inviteSnap.docs[0];
        const inviteData = inviteDoc.data() || {};

        if (inviteData.status !== "pending") {
          throw new InviteHttpError(
            409,
            "INVITE_NOT_PENDING",
            "Este convite já foi utilizado ou cancelado.",
          );
        }

        const expiresMs = inviteData.expiresAt ? new Date(inviteData.expiresAt).getTime() : NaN;
        if (!Number.isFinite(expiresMs) || expiresMs < Date.now()) {
          throw new InviteHttpError(410, "INVITE_EXPIRED", "Este convite já expirou.");
        }

        const inviteEmail =
          typeof inviteData.email === "string" ? inviteData.email.trim().toLowerCase() : "";
        if (!inviteEmail || !EMAIL_REGEX.test(inviteEmail)) {
          throw new InviteHttpError(
            400,
            "INVITE_EMAIL_REQUIRED",
            "Este convite não tem um e-mail válido associado e não pode ser aceite.",
          );
        }

        if (verifiedEmail !== inviteEmail) {
          throw new InviteHttpError(
            403,
            "EMAIL_MISMATCH",
            "O e-mail da conta Google não corresponde ao e-mail para o qual este convite foi enviado.",
          );
        }

        const inviteRole = normalizeInviteRole(inviteData.role);
        if (!inviteRole) {
          throw new InviteHttpError(
            400,
            "INVITE_INVALID_ROLE",
            "O cargo associado a este convite é inválido.",
          );
        }

        const uid = decodedToken.uid;
        const userRef = adminDb.collection("users").doc(uid);
        const userSnap = await tx.get(userRef);

        if (userSnap.exists) {
          const existing = userSnap.data() || {};
          const existingRole = String(
            existing.role || existing.perfil || existing.funcao || "",
          )
            .trim()
            .toLowerCase();
          if (existing.isSuperAdmin === true || existingRole === "admin") {
            throw new InviteHttpError(
              409,
              "ADMIN_ACCOUNT_PROTECTED",
              "Não é permitido alterar o cargo de um administrador existente através de convite.",
            );
          }
        }

        const nowIso = new Date().toISOString();
        const existingData = userSnap.exists ? userSnap.data() || {} : {};
        const userPayload: Record<string, any> = {
          uid,
          name:
            cleanName ||
            existingData.name ||
            decodedToken.name ||
            verifiedEmail.split("@")[0],
          email: verifiedEmail,
          phone: inviteData.phone || existingData.phone || "",
          role: inviteRole,
          companyId: inviteData.companyId || existingData.companyId || "amatec",
          status: "active",
          updatedAt: nowIso,
        };
        if (!userSnap.exists) {
          userPayload.createdAt = nowIso;
        }

        tx.set(userRef, userPayload, { merge: true });
        tx.update(inviteDoc.ref, {
          status: "accepted",
          acceptedBy: uid,
          acceptedAt: nowIso,
        });

        return { role: inviteRole, status: "active" as const };
      });

      return res.json({ success: true, ...result });
    } catch (err: any) {
      if (err instanceof InviteHttpError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      if (isAdminPermissionError(err)) {
        return res.status(503).json({
          error: "Serviço de convites temporariamente indisponível neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED",
        });
      }
      console.error("[Invites Accept Error]:", err?.message || err);
      return res.status(500).json({
        error: "Erro interno ao aceitar convite.",
        code: "INTERNAL_SERVER_ERROR",
      });
    }
  });
}
