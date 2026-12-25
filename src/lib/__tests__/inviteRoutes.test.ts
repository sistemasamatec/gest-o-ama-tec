import { describe, it, expect, beforeEach } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { registerInviteRoutes, maskEmail } from "../../../server/lib/invites/inviteHandlers";

interface FakeDoc {
  id: string;
  data: Record<string, any>;
}

function createFakeDb(seed: { invites?: FakeDoc[]; users?: FakeDoc[] }) {
  const invites = new Map<string, Record<string, any>>();
  const users = new Map<string, Record<string, any>>();

  for (const i of seed.invites || []) invites.set(i.id, { ...i.data });
  for (const u of seed.users || []) users.set(u.id, { ...u.data });

  const makeQuery = (colName: string, field: string, value: any) => ({
    _type: "query" as const,
    colName,
    field,
    value,
    limit: () => makeQuery(colName, field, value),
    get: async () => {
      const store = colName === "invites" ? invites : users;
      const matches = Array.from(store.entries())
        .filter(([, d]) => d[field] === value)
        .map(([id, d]) => ({
          id,
          ref: { colName, id },
          data: () => ({ ...d }),
        }));
      return { empty: matches.length === 0, docs: matches };
    },
  });

  const makeDocRef = (colName: string, id: string) => ({
    colName,
    id,
    get: async () => {
      const store = colName === "invites" ? invites : users;
      const found = store.get(id);
      return { exists: !!found, id, data: () => (found ? { ...found } : undefined) };
    },
  });

  const db = {
    collection: (colName: string) => ({
      where: (field: string, _op: string, value: any) => makeQuery(colName, field, value),
      doc: (id: string) => makeDocRef(colName, id),
    }),
    runTransaction: async (fn: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (target: any) => {
          if (target?._type === "query") return target.get();
          return makeDocRef(target.colName, target.id).get();
        },
        set: (ref: any, data: Record<string, any>, opts?: { merge?: boolean }) => {
          const store = ref.colName === "invites" ? invites : users;
          const prev = opts?.merge ? store.get(ref.id) || {} : {};
          store.set(ref.id, { ...prev, ...data });
        },
        update: (ref: any, data: Record<string, any>) => {
          const store = ref.colName === "invites" ? invites : users;
          const prev = store.get(ref.id) || {};
          store.set(ref.id, { ...prev, ...data });
        },
      };
      return fn(tx);
    },
    _invites: invites,
    _users: users,
  };

  return db;
}

async function withServer(
  db: any,
  tokenMap: Record<string, any>,
  fn: (baseUrl: string) => Promise<void>,
) {
  const app = express();
  app.use(express.json());
  const adminAuth = {
    verifyIdToken: async (tok: string) => {
      if (!tokenMap[tok]) throw new Error("invalid token");
      return tokenMap[tok];
    },
  };
  registerInviteRoutes(app, {
    adminDb: db,
    adminAuth,
    isAdminPermissionError: () => false,
    previewLimiter: (_req, _res, next) => next(),
    acceptLimiter: (_req, _res, next) => next(),
  });
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const VALID_TOKEN = "abcdef0123456789abcdef0123456789abcdef0123456789";

describe("Invite routes — /api/invites/preview & /api/invites/accept", () => {
  let futureIso: string;
  let pastIso: string;

  beforeEach(() => {
    futureIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    pastIso = new Date(Date.now() - 60 * 1000).toISOString();
  });

  it("mascara o email corretamente no preview", () => {
    expect(maskEmail("tecnico@amatec.ao")).toBe("te***@amatec.ao");
    expect(maskEmail("a@b.ao")).toBe("a***@b.ao");
  });

  it("devolve preview válido sem expor o email completo", async () => {
    const db = createFakeDb({
      invites: [
        {
          id: "inv_1",
          data: {
            token: VALID_TOKEN,
            email: "novo.tecnico@gmail.com",
            role: "tecnico",
            status: "pending",
            expiresAt: futureIso,
          },
        },
      ],
    });
    await withServer(db, {}, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/invites/preview?token=${VALID_TOKEN}`);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toEqual({
        valid: true,
        maskedEmail: "no***@gmail.com",
        role: "tecnico",
        expiresAt: futureIso,
      });
    });
  });

  it("rejeita convite sem email no preview e na aceitação", async () => {
    const db = createFakeDb({
      invites: [
        {
          id: "inv_no_email",
          data: {
            token: VALID_TOKEN,
            email: "",
            role: "tecnico",
            status: "pending",
            expiresAt: futureIso,
          },
        },
      ],
    });
    await withServer(
      db,
      {
        "tok-ok": { uid: "u1", email: "user@gmail.com", email_verified: true },
      },
      async (baseUrl) => {
        const prev = await fetch(`${baseUrl}/api/invites/preview?token=${VALID_TOKEN}`);
        expect(prev.status).toBe(400);
        const acc = await fetch(`${baseUrl}/api/invites/accept`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer tok-ok",
          },
          body: JSON.stringify({ token: VALID_TOKEN, name: "User" }),
        });
        expect(acc.status).toBe(400);
      },
    );
  });

  it("rejeita email não verificado, email divergente e convite expirado", async () => {
    const db = createFakeDb({
      invites: [
        {
          id: "inv_ok",
          data: {
            token: VALID_TOKEN,
            email: "convidado@gmail.com",
            role: "vendedor",
            status: "pending",
            expiresAt: futureIso,
          },
        },
      ],
    });
    const expiredToken = "111111111111111111111111111111111111111111111111";
    db._invites.set("inv_exp", {
      token: expiredToken,
      email: "convidado@gmail.com",
      role: "vendedor",
      status: "pending",
      expiresAt: pastIso,
    });

    await withServer(
      db,
      {
        "tok-unverified": { uid: "u1", email: "convidado@gmail.com", email_verified: false },
        "tok-wrong-email": { uid: "u2", email: "atacante@gmail.com", email_verified: true },
        "tok-good": { uid: "u3", email: "convidado@gmail.com", email_verified: true },
      },
      async (baseUrl) => {
        const r1 = await fetch(`${baseUrl}/api/invites/accept`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer tok-unverified" },
          body: JSON.stringify({ token: VALID_TOKEN }),
        });
        expect(r1.status).toBe(403);

        const r2 = await fetch(`${baseUrl}/api/invites/accept`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer tok-wrong-email" },
          body: JSON.stringify({ token: VALID_TOKEN }),
        });
        expect(r2.status).toBe(403);

        const r3 = await fetch(`${baseUrl}/api/invites/accept`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer tok-good" },
          body: JSON.stringify({ token: expiredToken }),
        });
        expect(r3.status).toBe(410);
      },
    );
  });

  it("impede convite de alterar o cargo de admin existente ou conta mestre", async () => {
    const db = createFakeDb({
      invites: [
        {
          id: "inv_admin",
          data: {
            token: VALID_TOKEN,
            email: "admin.real@gmail.com",
            role: "tecnico",
            status: "pending",
            expiresAt: futureIso,
          },
        },
      ],
      users: [
        {
          id: "admin-uid",
          data: { uid: "admin-uid", email: "admin.real@gmail.com", role: "admin", status: "active" },
        },
      ],
    });

    await withServer(
      db,
      {
        "tok-admin": { uid: "admin-uid", email: "admin.real@gmail.com", email_verified: true },
        "tok-master": { uid: "m-uid", email: "josuefranciscojaime@gmail.com", email_verified: true },
      },
      async (baseUrl) => {
        const rAdmin = await fetch(`${baseUrl}/api/invites/accept`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer tok-admin" },
          body: JSON.stringify({ token: VALID_TOKEN }),
        });
        expect(rAdmin.status).toBe(409);
        expect(db._users.get("admin-uid")?.role).toBe("admin");
        expect(db._invites.get("inv_admin")?.status).toBe("pending");

        const rMaster = await fetch(`${baseUrl}/api/invites/accept`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer tok-master" },
          body: JSON.stringify({ token: VALID_TOKEN }),
        });
        expect(rMaster.status).toBe(409);
      },
    );
  });

  it("aceita convite válido, atribui role do convite (ignora role do body) e impede reutilização", async () => {
    const db = createFakeDb({
      invites: [
        {
          id: "inv_valid",
          data: {
            token: VALID_TOKEN,
            email: "maria@amatec.ao",
            phone: "+244923000111",
            role: "caixa",
            status: "pending",
            expiresAt: futureIso,
          },
        },
      ],
      users: [
        {
          id: "maria-uid",
          data: { uid: "maria-uid", email: "maria@amatec.ao", role: "pending", status: "pending" },
        },
      ],
    });

    await withServer(
      db,
      {
        "tok-maria": { uid: "maria-uid", email: "maria@amatec.ao", email_verified: true },
      },
      async (baseUrl) => {
        const r1 = await fetch(`${baseUrl}/api/invites/accept`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer tok-maria" },
          body: JSON.stringify({ token: VALID_TOKEN, name: "Maria Silva", role: "admin" }),
        });
        expect(r1.status).toBe(200);
        expect(await r1.json()).toEqual({ success: true, role: "caixa", status: "active" });
        expect(db._users.get("maria-uid")?.role).toBe("caixa");
        expect(db._users.get("maria-uid")?.status).toBe("active");
        expect(db._users.get("maria-uid")?.name).toBe("Maria Silva");
        expect(db._invites.get("inv_valid")?.status).toBe("accepted");
        expect(db._invites.get("inv_valid")?.acceptedBy).toBe("maria-uid");

        const r2 = await fetch(`${baseUrl}/api/invites/accept`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer tok-maria" },
          body: JSON.stringify({ token: VALID_TOKEN, name: "Maria Silva" }),
        });
        expect(r2.status).toBe(409);
      },
    );
  });
});
