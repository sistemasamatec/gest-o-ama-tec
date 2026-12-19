/**
 * Rotas HTTP do sistema de avaliação de técnicos.
 * Registadas em server.ts via registerTechnicianReviewRoutes(app, deps).
 *
 * Portal do cliente (token Firebase com claim isClientPortal + clientId):
 *   GET  /api/portal/reviews/eligibility/:serviceOrderId
 *   POST /api/portal/reviews
 *   POST /api/portal/reviews/:id/report
 *   GET  /api/portal/service-orders/:id/technicians   (reputação da equipa da OS)
 *   GET  /api/portal/schedules/:id/technicians        (reputação do técnico atribuído)
 * Qualquer utilizador autenticado (cliente ou staff):
 *   GET  /api/portal/technicians/:employeeId/reputation
 *   GET  /api/portal/technicians/:employeeId/reviews?limit=&before=
 * Administração (admin/gerente):
 *   GET  /api/admin/technician-reviews?technicianId=&osNumber=&status=
 *   POST /api/admin/technician-reviews/:id/moderate   { action, reason }
 *   POST /api/admin/technician-reviews/:id/response   { text }
 *   POST /api/admin/technician-reviews/:id/internal-status { status, note }
 */
import type express from "express";
import rateLimit from "express-rate-limit";
import { isAdminPermissionError } from "../portalLookup.ts";
import {
  ReviewError,
  getEligibility,
  getPublicProfile,
  listPublicReviews,
  moderateReview,
  reportReview,
  resolveParticipants,
  resolveScheduleTechnicianIds,
  respondToReview,
  setInternalStatus,
  submitReview,
  toAdminReview,
  type ModerationAction,
  type PublicationStatus,
  type ReviewStore,
} from "./technicianReviews.ts";

type Middleware = (req: express.Request, res: express.Response, next: express.NextFunction) => unknown;

export interface ReviewRouteDeps {
  store: ReviewStore;
  /** Verifica um ID token Firebase e devolve as claims (adminAuth.verifyIdToken). */
  verifyIdToken: (token: string) => Promise<Record<string, any>>;
  /** Middleware de staff existente em server.ts (requireStaffRole). */
  requireStaffRole: (roles: string[]) => Middleware;
}

function sendError(res: express.Response, err: unknown) {
  if (err instanceof ReviewError) return res.status(err.status).json({ error: err.message, code: err.code });
  if (isAdminPermissionError(err)) {
    return res.status(503).json({
      error: "Serviço de avaliações temporariamente indisponível neste ambiente.",
      code: "ADMIN_PERMISSION_DENIED",
    });
  }
  console.error("[TechnicianReviews] Erro interno:", err);
  return res.status(500).json({ error: "Erro interno ao processar a avaliação." });
}

function bearer(req: express.Request): string | null {
  const h = req.headers.authorization;
  if (!h || !h.startsWith("Bearer ")) return null;
  return h.split(" ")[1]?.trim() || null;
}

export function registerTechnicianReviewRoutes(app: express.Express, deps: ReviewRouteDeps) {
  const { store, verifyIdToken, requireStaffRole } = deps;

  const writeLimiter = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false });
  const readLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false });

  /** Exige sessão de cliente do portal (custom token emitido por /api/portal/generate-token). */
  const requirePortalClient: Middleware = async (req, res, next) => {
    const token = bearer(req);
    if (!token) return res.status(401).json({ error: "Autenticação necessária para avaliar." });
    try {
      const decoded = await verifyIdToken(token);
      const clientId = String(decoded.clientId || "");
      if (decoded.isClientPortal !== true || !clientId || decoded.uid !== clientId) {
        return res.status(403).json({ error: "Apenas clientes autenticados no portal podem avaliar." });
      }
      (req as any).portalClientId = clientId;
      return next();
    } catch (err) {
      if (isAdminPermissionError(err)) {
        return res.status(503).json({
          error: "Serviço de autenticação temporariamente indisponível neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED",
        });
      }
      return res.status(401).json({ error: "Sessão inválida ou expirada." });
    }
  };

  /** Qualquer sessão válida (cliente do portal ou colaborador). */
  const requireAnyAuth: Middleware = async (req, res, next) => {
    const token = bearer(req);
    if (!token) return res.status(401).json({ error: "Autenticação necessária." });
    try {
      const decoded = await verifyIdToken(token);
      (req as any).authUid = decoded.uid;
      (req as any).authRole = decoded.isClientPortal === true ? "client" : String(decoded.role || "user");
      return next();
    } catch (err) {
      if (isAdminPermissionError(err)) {
        return res.status(503).json({
          error: "Serviço de autenticação temporariamente indisponível neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED",
        });
      }
      return res.status(401).json({ error: "Sessão inválida ou expirada." });
    }
  };

  // ------------------------------------------------------------------ Portal
  app.get("/api/portal/reviews/eligibility/:serviceOrderId", readLimiter, requirePortalClient, async (req, res) => {
    try {
      res.json(await getEligibility(store, (req as any).portalClientId, req.params.serviceOrderId));
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post("/api/portal/reviews", writeLimiter, requirePortalClient, async (req, res) => {
    try {
      const { serviceOrderId, technicianId, rating, categories, comment } = req.body || {};
      const result = await submitReview(store, (req as any).portalClientId, { serviceOrderId, technicianId, rating, categories, comment });
      res.status(201).json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post("/api/portal/reviews/:id/report", writeLimiter, requireAnyAuth, async (req, res) => {
    try {
      res.json(await reportReview(store, { uid: (req as any).authUid, role: (req as any).authRole }, req.params.id, req.body?.reason));
    } catch (err) {
      sendError(res, err);
    }
  });

  app.get("/api/portal/service-orders/:id/technicians", readLimiter, requirePortalClient, async (req, res) => {
    try {
      const os = await store.getServiceOrder(req.params.id);
      if (!os || os.clientId !== (req as any).portalClientId) return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      const participants = await resolveParticipants(store, os);
      const profiles = await Promise.all(
        participants.map(async (p) => ({ ...(await getPublicProfile(store, p.employeeId)), participationRole: p.participationRole }))
      );
      res.json({ technicians: profiles.filter((p) => p && p.employeeId) });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.get("/api/portal/schedules/:id/technicians", readLimiter, requirePortalClient, async (req, res) => {
    try {
      const sched = await store.getSchedule(req.params.id);
      if (!sched || sched.clientId !== (req as any).portalClientId) return res.status(404).json({ error: "Agendamento não encontrado." });
      const ids = await resolveScheduleTechnicianIds(store, sched);
      const profiles = (await Promise.all(ids.map((id) => getPublicProfile(store, id)))).filter(Boolean);
      res.json({ technicians: profiles });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.get("/api/portal/technicians/:employeeId/reputation", readLimiter, requireAnyAuth, async (req, res) => {
    try {
      const profile = await getPublicProfile(store, req.params.employeeId);
      if (!profile) return res.status(404).json({ error: "Técnico não encontrado." });
      res.json(profile);
    } catch (err) {
      sendError(res, err);
    }
  });

  app.get("/api/portal/technicians/:employeeId/reviews", readLimiter, requireAnyAuth, async (req, res) => {
    try {
      res.json(
        await listPublicReviews(store, req.params.employeeId, {
          limit: Number(req.query.limit) || 10,
          before: typeof req.query.before === "string" ? req.query.before : undefined,
        })
      );
    } catch (err) {
      sendError(res, err);
    }
  });

  // ---------------------------------------------------------- Administração
  const adminOnly = requireStaffRole(["admin", "gerente"]);
  const actorOf = (req: express.Request) => {
    const u = (req as any).user || {};
    return { uid: String(u.uid || ""), role: String(u.role || ""), name: u.email ? String(u.email).split("@")[0] : undefined };
  };

  app.get("/api/admin/technician-reviews", adminOnly, async (req, res) => {
    try {
      const status = typeof req.query.status === "string" && req.query.status ? (req.query.status as PublicationStatus) : undefined;
      const list = await store.listReviews({
        technicianId: typeof req.query.technicianId === "string" && req.query.technicianId ? req.query.technicianId : undefined,
        osNumber: typeof req.query.osNumber === "string" && req.query.osNumber ? req.query.osNumber.trim().toUpperCase() : undefined,
        publicationStatus: status,
        limit: 200,
      });
      res.json({ reviews: list.map(toAdminReview) });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post("/api/admin/technician-reviews/:id/moderate", adminOnly, async (req, res) => {
    try {
      res.json(await moderateReview(store, actorOf(req), req.params.id, req.body?.action as ModerationAction, req.body?.reason));
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post("/api/admin/technician-reviews/:id/response", adminOnly, async (req, res) => {
    try {
      res.json(await respondToReview(store, actorOf(req), req.params.id, req.body?.text));
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post("/api/admin/technician-reviews/:id/internal-status", adminOnly, async (req, res) => {
    try {
      res.json(await setInternalStatus(store, actorOf(req), req.params.id, req.body?.status, req.body?.note));
    } catch (err) {
      sendError(res, err);
    }
  });
}
