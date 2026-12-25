import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import type http from "node:http";
import type { AddressInfo } from "node:net";
import { registerRecruitmentRoutes } from "../../../server/lib/recruitment/careersRoutes.ts";

/**
 * Lightweight in-memory Firestore Admin mock supporting .collection().doc().get/update/set,
 * .collection().add(), and chained .where().orderBy().limit().get()
 */
function createMockAdminDb(seed: Record<string, Record<string, any>> = {}) {
  const store: Record<string, Record<string, any>> = JSON.parse(JSON.stringify(seed));
  let autoId = 1;

  const ensureCol = (name: string) => {
    if (!store[name]) store[name] = {};
    return store[name];
  };

  const makeDocRef = (colName: string, id: string) => ({
    id,
    async get() {
      const data = ensureCol(colName)[id];
      return {
        id,
        exists: Boolean(data),
        ref: makeDocRef(colName, id),
        data: () => (data ? { ...data } : undefined),
      };
    },
    async update(patch: Record<string, any>) {
      const current = { ...(ensureCol(colName)[id] || {}) };
      for (const [key, value] of Object.entries(patch)) {
        if (
          value &&
          typeof value === "object" &&
          value.constructor?.name === "NumericIncrementTransform" &&
          typeof value.operand === "number"
        ) {
          current[key] = (typeof current[key] === "number" ? current[key] : 0) + value.operand;
        } else {
          current[key] = value;
        }
      }
      ensureCol(colName)[id] = current;
    },
    async set(data: Record<string, any>, opts?: { merge?: boolean }) {
      ensureCol(colName)[id] = opts?.merge
        ? { ...(ensureCol(colName)[id] || {}), ...data }
        : { ...data };
    },
  });

  const makeQuery = (
    colName: string,
    filters: Array<{ field: string; op: string; value: any }> = [],
    orderField?: string,
    orderDir?: "asc" | "desc",
    limitCount?: number,
  ) => ({
    where(field: string, op: string, value: any) {
      return makeQuery(colName, [...filters, { field, op, value }], orderField, orderDir, limitCount);
    },
    orderBy(field: string, dir: "asc" | "desc" = "asc") {
      return makeQuery(colName, filters, field, dir, limitCount);
    },
    limit(n: number) {
      return makeQuery(colName, filters, orderField, orderDir, n);
    },
    async get() {
      let entries = Object.entries(ensureCol(colName)).map(([id, data]) => ({
        id,
        data,
        ref: makeDocRef(colName, id),
      }));
      for (const f of filters) {
        if (f.op === "==") {
          entries = entries.filter((e) => e.data?.[f.field] === f.value);
        }
      }
      if (orderField) {
        entries.sort((a, b) => {
          const av = String(a.data?.[orderField] || "");
          const bv = String(b.data?.[orderField] || "");
          return orderDir === "desc" ? bv.localeCompare(av) : av.localeCompare(bv);
        });
      }
      if (limitCount !== undefined) entries = entries.slice(0, limitCount);
      return {
        empty: entries.length === 0,
        docs: entries.map((e) => ({
          id: e.id,
          ref: e.ref,
          data: () => ({ ...e.data }),
        })),
      };
    },
  });

  return {
    store,
    collection(colName: string) {
      return {
        doc: (id: string) => makeDocRef(colName, id),
        add: async (data: Record<string, any>) => {
          const id = `${colName}_${autoId++}`;
          ensureCol(colName)[id] = { ...data };
          return makeDocRef(colName, id);
        },
        where: (field: string, op: string, value: any) =>
          makeQuery(colName, [{ field, op, value }]),
        orderBy: (field: string, dir: "asc" | "desc" = "asc") =>
          makeQuery(colName, [], field, dir),
        limit: (n: number) => makeQuery(colName, [], undefined, undefined, n),
      };
    },
  };
}

describe("Ama Tec Carreiras & Recruitment Express Routes", () => {
  let server: http.Server;
  let baseUrl = "";
  let mockDb: ReturnType<typeof createMockAdminDb>;

  beforeAll(() => {
    mockDb = createMockAdminDb({
      companies: {
        amatec: {
          careersIntegration: { enabled: true, websiteBaseUrl: "https://example.com/carreiras" },
          webIntegration: { secretToken: "sec_123" },
        },
      },
      job_postings: {
        job_pub_hidden_salary: {
          code: "VAG-2026/0001",
          slug: "tecnico-eletronica-vag-2026-0001",
          title: "Técnico de Eletrónica",
          departmentName: "Assistência Técnica",
          area: "eletronica",
          workMode: "presencial",
          location: "Luanda",
          contractType: "efetivo",
          positionsCount: 2,
          salaryMin: 200000,
          salaryMax: 300000,
          salaryVisible: false,
          status: "publicada",
          careersSiteSync: { published: true, publishedAt: "2026-01-01T00:00:00Z" },
          createdBy: "u1",
          createdAt: "2026-01-01T00:00:00Z",
        },
        job_draft: {
          code: "VAG-2026/0002",
          title: "Rascunho Interno",
          status: "rascunho",
          careersSiteSync: { published: false },
          createdAt: "2026-01-01T00:00:00Z",
        },
      },
      recruitment_campaigns: {
        camp_1: {
          utmCampaign: "campanha-luanda",
          clicksCount: 0,
          applicationsCount: 0,
        },
      },
    });

    const app = express();
    app.use(express.json({ limit: "5mb" }));
    registerRecruitmentRoutes(app, {
      adminDb: mockDb,
      requireStaffRole: (roles: string[]) => (req: any, res: any, next: any) => {
        const hdr = String(req.headers.authorization || "");
        if (hdr === "Bearer rh-token" && roles.includes("rh")) {
          req.user = { uid: "u-rh", name: "Gestora RH", role: "rh" };
          return next();
        }
        return res.status(403).json({ error: "Acesso negado." });
      },
    });
    server = app.listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
  });

  it("GET /api/careers/jobs returns only published jobs and hides confidential salary when salaryVisible is false", async () => {
    const res = await fetch(`${baseUrl}/api/careers/jobs`);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.total).toBe(1);
    expect(json.jobs[0].id).toBe("job_pub_hidden_salary");
    expect(json.jobs[0].salaryMin).toBeUndefined();
    expect(json.jobs[0].createdBy).toBeUndefined();
  });

  it("POST /api/careers/apply validates consent, rejects spam honeypot, deduplicates candidate & blocks duplicate application", async () => {
    // Honeypot rejected
    const spamRes = await fetch(`${baseUrl}/api/careers/apply`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Bot",
        email: "bot@spam.com",
        consentAccepted: true,
        website_hp: "http://spam.example",
      }),
    });
    expect(spamRes.status).toBe(400);

    // Missing consent rejected
    const noConsent = await fetch(`${baseUrl}/api/careers/apply`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Ana Costa",
        email: "ana@example.com",
        consentAccepted: false,
      }),
    });
    expect(noConsent.status).toBe(400);

    // Valid submission creates candidate + application + increments campaign
    const okRes = await fetch(`${baseUrl}/api/careers/apply`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Ana Costa",
        email: "ana@example.com",
        phone: "+244 923 555 666",
        jobPostingId: "job_pub_hidden_salary",
        utmCampaign: "campanha-luanda",
        source: "linkedin",
        consentAccepted: true,
      }),
    });
    expect(okRes.status).toBe(201);
    const okJson = await okRes.json();
    expect(okJson.success).toBe(true);
    expect(okJson.applicationCode).toMatch(/^CAND-\d{4}\/0001$/);
    expect(mockDb.store.recruitment_campaigns.camp_1.applicationsCount).toBe(1);

    // Re-applying for same vacancy prevents duplicate application
    const dupRes = await fetch(`${baseUrl}/api/careers/apply`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Ana Costa",
        email: "ANA@example.com",
        phone: "923555666",
        jobPostingId: "job_pub_hidden_salary",
        consentAccepted: true,
      }),
    });
    expect(dupRes.status).toBe(200);
    const dupJson = await dupRes.json();
    expect(dupJson.duplicateApplication).toBe(true);
  });

  it("GET /api/recruitment/integrations/status and POST /api/recruitment/social/publish enforce RBAC & report real assisted mode when tokens unset", async () => {
    const unauth = await fetch(`${baseUrl}/api/recruitment/integrations/status`);
    expect(unauth.status).toBe(403);

    const statusRes = await fetch(`${baseUrl}/api/recruitment/integrations/status`, {
      headers: { authorization: "Bearer rh-token" },
    });
    expect(statusRes.status).toBe(200);
    const stJson = await statusRes.json();
    expect(stJson.social).toBeDefined();

    const pubRes = await fetch(`${baseUrl}/api/recruitment/social/publish`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer rh-token",
      },
      body: JSON.stringify({
        jobPostingId: "job_pub_hidden_salary",
        jobTitle: "Técnico de Eletrónica",
        platform: "linkedin",
        caption: "Vaga aberta em Luanda",
        trackingUrl: "https://example.com/carreiras/tec",
      }),
    });
    expect(pubRes.status).toBe(200);
    const pubJson = await pubRes.json();
    expect(pubJson.mode).toBe("assistida");
    expect(pubJson.status).toBe("aguardando_acao");
  });

  it("returns 503 ADMIN_PERMISSION_DENIED instead of 500 when Firestore Admin denies access", async () => {
    const deniedDb = {
      collection() {
        return {
          where() {
            return {
              limit() {
                return {
                  async get() {
                    const err: any = new Error("7 PERMISSION_DENIED: Missing or insufficient permissions.");
                    err.code = 7;
                    throw err;
                  },
                };
              },
            };
          },
        };
      },
    };
    const deniedApp = express();
    deniedApp.use(express.json());
    registerRecruitmentRoutes(deniedApp, {
      adminDb: deniedDb,
      requireStaffRole: () => (_req: any, _res: any, next: any) => next(),
    });
    const deniedServer = deniedApp.listen(0);
    try {
      const deniedUrl = `http://127.0.0.1:${(deniedServer.address() as AddressInfo).port}`;
      const res = await fetch(`${deniedUrl}/api/careers/jobs`);
      expect(res.status).toBe(503);
      const json = await res.json();
      expect(json.code).toBe("ADMIN_PERMISSION_DENIED");
    } finally {
      deniedServer.close();
    }
  });
});
