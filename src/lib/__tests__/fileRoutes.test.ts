import { describe, it, expect, beforeAll, afterAll } from "vitest";
import express from "express";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { registerFileRoutes, validatePath, verifyMagicBytes, MAX_FILE_BYTES, signedUrlSecondsFor, SIGNED_URL_SECONDS, SHORT_SIGNED_URL_SECONDS } from "../../../server/lib/files/fileRoutes.ts";

type Seen = { method: string; url: string; headers: http.IncomingHttpHeaders; bytes: number };

describe("envio de ficheiros (Supabase Storage via servidor)", () => {
  let sb: http.Server;
  let api: http.Server;
  let base = "";
  const seen: Seen[] = [];

  const profiles: Record<string, any> = {
    "u-admin": { role: "admin" },
    "u-ger": { role: "gerente" },
    "u-rh": { role: "rh" },
    "u-tec": { role: "tecnico" },
    "u-vend": { role: "vendedor" },
    "u-fin": { role: "financeiro" },
    "u-off": { role: "admin", active: false },
  };

  const call = async (method: string, path: string, body?: unknown, token?: string) => {
    const r = await fetch(base + path, {
      method,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: r.status, json: await r.json().catch(() => ({})) };
  };
  const VALID_JPEG_BYTES = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("conteudo-de-teste")]);
  const file = (path: string, over: Record<string, unknown> = {}) => ({
    path,
    contentType: "image/jpeg",
    dataBase64: VALID_JPEG_BYTES.toString("base64"),
    ...over,
  });

  beforeAll(async () => {
    // Supabase simulado
    sb = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => {
        seen.push({ method: req.method!, url: req.url!, headers: req.headers, bytes: Buffer.concat(chunks).length });
        res.setHeader("content-type", "application/json");
        if (req.url!.includes("/object/sign/")) {
          res.end(JSON.stringify({ signedURL: req.url!.replace("/storage/v1", "") + "?token=abc" }));
        } else res.end(JSON.stringify({ Key: "ok" }));
      });
    }).listen(0);
    const sbPort = (sb.address() as AddressInfo).port;

    const app = express();
    app.use(express.json({ limit: "10mb" }));
    registerFileRoutes(app, {
      env: { SUPABASE_URL: `http://127.0.0.1:${sbPort}`, SUPABASE_SERVICE_ROLE_KEY: "sb_secret_teste", SUPABASE_BUCKET: "amatec-files" },
      verifyIdToken: async (t) => {
        if (t === "tok-partner-a") return { uid: "p-a", role: "partner", partnerId: "partnerA" };
        if (t === "tok-partner-override") return { uid: "u-tec", role: "partner", partnerId: "partnerA" };
        if (!t.startsWith("tok-")) throw Object.assign(new Error("invalid token"), { code: "auth/argument-error" });
        return { uid: t.slice(4) };
      },
      getUserProfile: async (uid) => profiles[uid] ?? null,
      masterAdminEmails: [],
    });
    api = app.listen(0);
    base = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
  });
  afterAll(() => { sb.close(); api.close(); });

  it("admin envia comprovativo: guarda no bucket certo e devolve link assinado", async () => {
    seen.length = 0;
    const r = await call("POST", "/api/files/upload", file("receipts/operational_1_a b.jpg"), "tok-u-admin");
    expect(r.status).toBe(200);
    expect(r.json.url).toContain("token=abc");
    expect(r.json.path).toBe("receipts/operational_1_a b.jpg");
    const up = seen.find((s) => s.method === "POST" && !s.url.includes("/sign/"))!;
    expect(up.url).toBe("/storage/v1/object/amatec-files/receipts/operational_1_a%20b.jpg");
    expect(up.headers.apikey).toBe("sb_secret_teste");
    expect(up.headers["x-upsert"]).toBe("true");
    expect(up.bytes).toBe(VALID_JPEG_BYTES.length);
  });

  it("técnico não pode enviar para a pasta de RH nem de recibos", async () => {
    expect((await call("POST", "/api/files/upload", file("employees/e1/bi"), "tok-u-tec")).status).toBe(403);
    expect((await call("POST", "/api/files/upload", file("receipts/x.jpg"), "tok-u-tec")).status).toBe(403);
  });

  it("técnico pode enviar fotos de stock; financeiro pode enviar recibos", async () => {
    expect((await call("POST", "/api/files/upload", file("stock/c1/i1/1.jpg"), "tok-u-tec")).status).toBe(200);
    expect((await call("POST", "/api/files/upload", file("receipts/y.jpg"), "tok-u-fin")).status).toBe(200);
  });

  it("vendedor tem acesso de staff aos ficheiros gerais mas continua bloqueado nos sensíveis", async () => {
    expect((await call("POST", "/api/files/upload", file("stock/c1/v1/1.jpg"), "tok-u-vend")).status).toBe(200);
    expect((await call("POST", "/api/files/upload", file("connect_listings/c1/l2/1.jpg"), "tok-u-vend")).status).toBe(200);
    expect((await call("POST", "/api/files/signed-url", { path: "client_requests/123_foto.jpg" }, "tok-u-vend")).status).toBe(200);
    expect((await call("POST", "/api/files/upload", file("receipts/v.jpg"), "tok-u-vend")).status).toBe(403);
    expect((await call("POST", "/api/files/upload", file("employees/e1/bi.pdf", { contentType: "application/pdf", dataBase64: Buffer.from("%PDF-1.4").toString("base64") }), "tok-u-vend")).status).toBe(403);
    expect((await call("POST", "/api/files/upload", file("backups/b.json", { contentType: "application/json", dataBase64: Buffer.from("{}").toString("base64") }), "tok-u-vend")).status).toBe(403);
  });

  it("sem login só aceita o formulário público do portal", async () => {
    expect((await call("POST", "/api/files/upload", file("receipts/x.jpg"))).status).toBe(401);
    expect((await call("POST", "/api/files/upload", file("client_requests/123_foto.jpg"))).status).toBe(200);
  });

  it("token inválido, utilizador sem perfil ou inativo são recusados", async () => {
    expect((await call("POST", "/api/files/upload", file("stock/a/b/c.jpg"), "xxx")).status).toBe(401);
    expect((await call("POST", "/api/files/upload", file("stock/a/b/c.jpg"), "tok-u-fantasma")).status).toBe(403);
    expect((await call("POST", "/api/files/upload", file("stock/a/b/c.jpg"), "tok-u-off")).status).toBe(403);
  });

  it("recusa caminhos perigosos, tipos não permitidos e ficheiros grandes", async () => {
    expect((await call("POST", "/api/files/upload", file("stock/../receipts/x.jpg"), "tok-u-admin")).status).toBe(400);
    expect((await call("POST", "/api/files/upload", file("/etc/passwd"), "tok-u-admin")).status).toBe(400);
    expect((await call("POST", "/api/files/upload", file("stock/a/b.exe", { contentType: "application/x-msdownload" }), "tok-u-admin")).status).toBe(415);
    expect((await call("POST", "/api/files/upload", file("stock/a/fake.jpg", { dataBase64: Buffer.from("<html><script>alert(1)</script></html>").toString("base64") }), "tok-u-admin")).status).toBe(415);
    const big = Buffer.alloc(MAX_FILE_BYTES + 1, 1).toString("base64");
    expect((await call("POST", "/api/files/upload", file("stock/a/b.jpg", { dataBase64: big }), "tok-u-admin")).status).toBe(413);
    expect(verifyMagicBytes(Buffer.from("%PDF-1.4"), "application/pdf")).toBe(true);
    expect(verifyMagicBytes(Buffer.from("not-a-pdf"), "application/pdf")).toBe(false);
  });

  it("client_requests signed-url exige colaborador autenticado", async () => {
    expect((await call("POST", "/api/files/signed-url", { path: "client_requests/123_foto.jpg" })).status).toBe(401);
    expect((await call("POST", "/api/files/signed-url", { path: "client_requests/123_foto.jpg" }, "tok-u-tec")).status).toBe(200);
  });

  it("eliminar exige papel e nunca apaga a pasta pública", async () => {
    expect((await call("DELETE", "/api/files", { path: "stock/c1/i1/1.jpg" }, "tok-u-tec")).status).toBe(403);
    expect((await call("DELETE", "/api/files", { path: "stock/c1/i1/1.jpg" }, "tok-u-rh")).status).toBe(403);
    expect((await call("DELETE", "/api/files", { path: "stock/c1/i1/1.jpg" }, "tok-u-fin")).status).toBe(403);
    expect((await call("DELETE", "/api/files", { path: "stock/c1/i1/1.jpg" }, "tok-u-ger")).status).toBe(200);
    expect((await call("DELETE", "/api/files", { path: "stock/c1/i1/1.jpg" }, "tok-u-admin")).status).toBe(200);
    expect((await call("DELETE", "/api/files", { path: "employees/e1/bi" }, "tok-u-tec")).status).toBe(403);
    expect((await call("DELETE", "/api/files", { path: "client_requests/1.jpg" }, "tok-u-admin")).status).toBe(403);
  });

  it("parceiros só enviam para a própria pasta partner_payments e ficam bloqueados em connect_listings", async () => {
    expect((await call("POST", "/api/files/upload", file("partner_payments/partnerA/proof.jpg"), "tok-partner-a")).status).toBe(200);
    expect((await call("POST", "/api/files/upload", file("partner_payments/partnerB/proof.jpg"), "tok-partner-a")).status).toBe(403);
    expect((await call("POST", "/api/files/signed-url", { path: "partner_payments/partnerA/proof.jpg" }, "tok-partner-a")).status).toBe(403);
    expect((await call("DELETE", "/api/files", { path: "partner_payments/partnerA/proof.jpg" }, "tok-partner-a")).status).toBe(403);
    expect((await call("POST", "/api/files/upload", file("connect_listings/c1/l1/1.jpg"), "tok-partner-a")).status).toBe(403);
    expect((await call("POST", "/api/files/upload", file("connect_listings/c1/l1/1.jpg"), "tok-u-tec")).status).toBe(200);

    // Mesmo que exista documento em users/{uid} com role 'tecnico', a claim 'partner' não é sobrescrita
    expect((await call("POST", "/api/files/upload", file("partner_payments/partnerA/own.jpg"), "tok-partner-override")).status).toBe(200);
    expect((await call("POST", "/api/files/upload", file("partner_payments/partnerB/other.jpg"), "tok-partner-override")).status).toBe(403);
    expect((await call("POST", "/api/files/upload", file("connect_listings/c1/l1/1.jpg"), "tok-partner-override")).status).toBe(403);
  });

  it("desativa x-upsert em client_requests, partner_payments e connect_listings", async () => {
    for (const [p, tok] of [
      ["client_requests/1_a.jpg", undefined],
      ["partner_payments/partnerA/1_a.jpg", "tok-partner-a"],
      ["connect_listings/c1/l1/1_a.jpg", "tok-u-tec"],
    ] as const) {
      seen.length = 0;
      const r = await call("POST", "/api/files/upload", file(p), tok);
      expect(r.status).toBe(200);
      const up = seen.find((s) => s.method === "POST" && !s.url.includes("/sign/"))!;
      expect(up.headers["x-upsert"]).toBe("false");
    }
  });

  it("sem configuração do Supabase responde 503 claro", async () => {
    const app = express();
    app.use(express.json());
    registerFileRoutes(app, { env: {}, verifyIdToken: async () => ({ uid: "u-admin" }), getUserProfile: async () => ({ role: "admin" }) });
    const s = app.listen(0);
    const r = await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/api/files/upload`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(file("stock/a/b.jpg")),
    });
    expect(r.status).toBe(503);
    s.close();
  });

  it("colaborador pede link novo só dos seus próprios BI, CV e contratos", async () => {
    const app = express();
    app.use(express.json());
    registerFileRoutes(app, {
      env: { SUPABASE_URL: `http://127.0.0.1:${(sb.address() as AddressInfo).port}`, SUPABASE_SERVICE_ROLE_KEY: "sb_secret_teste", SUPABASE_BUCKET: "amatec-files" },
      verifyIdToken: async (t) => ({ uid: t.slice(4) }),
      getUserProfile: async () => ({ role: "atendente" }),
      isOwnEmployeeRecord: async (employeeId, who) => employeeId === "e1" && who.uid === "u-e1",
    });
    const s = app.listen(0);
    const url = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/files/signed-url`;
    const sign = async (path: string, tok: string) =>
      (await fetch(url, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${tok}` }, body: JSON.stringify({ path }) })).status;
    expect(await sign("employees/e1/bi_1.pdf", "tok-u-e1")).toBe(200);
    expect(await sign("employees/e1/contracts/1_c.pdf", "tok-u-e1")).toBe(200);
    expect(await sign("employees/e2/bi_1.pdf", "tok-u-e1")).toBe(403); // ficha de outro
    expect(await sign("employees/e1/bi_1.pdf", "tok-u-outro")).toBe(403); // outro utilizador
    expect(await sign("employees/e1/payroll/x.pdf", "tok-u-e1")).toBe(403); // ficheiro fora de BI/CV/contratos
    expect(await sign("health_aso/1/a.pdf", "tok-u-e1")).toBe(403);
    s.close();
  });

  it("validatePath", () => {
    expect(validatePath("stock/a/b.jpg")).toBe("stock/a/b.jpg");
    expect(validatePath("a//b")).toBeNull();
    expect(validatePath("../x")).toBeNull();
    expect(validatePath(5)).toBeNull();
  });

  it("gestor pode enviar foto de colaborador e normaliza MIME image/jpg", async () => {
    const app = express();
    app.use(express.json({ limit: "10mb" }));
    let bucketMissing = true;
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith("/storage/v1/bucket") && init?.method === "POST") {
        bucketMissing = false;
        return new Response(JSON.stringify({ name: "amatec-files" }), { status: 200 });
      }
      if (url.includes("/storage/v1/object/sign/")) {
        return new Response(JSON.stringify({ signedUrl: "/storage/v1/object/sign/amatec-files/employees/e1/photo.jpg?token=ok" }), { status: 200 });
      }
      if (url.includes("/storage/v1/object/")) {
        if (bucketMissing) {
          return new Response(JSON.stringify({ statusCode: "404", error: "Bucket not found" }), { status: 404 });
        }
        return new Response(JSON.stringify({ Key: "ok" }), { status: 200 });
      }
      if (url.includes("/storage/v1/bucket/amatec-files")) {
        return new Response(JSON.stringify({ id: "amatec-files" }), { status: 200 });
      }
      return new Response("{}", { status: 404 });
    };

    registerFileRoutes(app, {
      env: { SUPABASE_URL: "https://demo.supabase.co/", SUPABASE_SERVICE_ROLE_KEY: "sb_secret_abc", SUPABASE_BUCKET: "amatec-files" },
      verifyIdToken: async () => ({ uid: "u-gestor" }),
      getUserProfile: async () => ({ role: "gestor" }),
      fetchImpl: mockFetch,
    });
    const srv = app.listen(0);
    const url = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
    try {
      const up = await fetch(`${url}/api/files/upload`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer tok" },
        body: JSON.stringify(file("employees/e1/photo.jpg", { contentType: "image/jpg; charset=utf-8" })),
      });
      expect(up.status).toBe(200);
      const upJson = await up.json();
      expect(upJson.provider).toBe("supabase");
      expect(upJson.url).toBe("https://demo.supabase.co/storage/v1/object/sign/amatec-files/employees/e1/photo.jpg?token=ok");

      const st = await fetch(`${url}/api/files/status`, {
        headers: { authorization: "Bearer tok" },
      });
      expect(st.status).toBe(200);
      const stJson = await st.json();
      expect(stJson.configured).toBe(true);
      expect(stJson.bucketExists).toBe(true);
    } finally {
      srv.close();
    }
  });
});

import { sanitizeStoragePath, extractStoragePathFromUrl } from "../fileStorage.ts";
describe("sanitizeStoragePath (cliente)", () => {
  it("remove acentos e caracteres inválidos e mantém pastas", () => {
    expect(sanitizeStoragePath("receipts/operational_1_Pagamento é ção, nº1.pdf")).toBe("receipts/operational_1_Pagamento e cao_ n_1.pdf");
    expect(validatePath(sanitizeStoragePath("stock/c1/Foto Ângela.jpg"))).not.toBeNull();
  });
  it("neutraliza ../ e barras duplas", () => {
    const r = sanitizeStoragePath("a//b/../c");
    expect(r).not.toContain("..");
    expect(r).not.toContain("//");
    expect(validatePath(r)).not.toBeNull();
  });
});

describe("duração dos links de leitura", () => {
  it("ficheiros sensíveis recebem link de 1 hora", () => {
    for (const p of ["health_aso/1/a.pdf", "health_epi/1/a.pdf", "receipts/operational_1_a.pdf", "payouts/p1/a.pdf", "backups/db_1.json", "employees/e1/contracts/1_c.pdf"]) {
      expect(signedUrlSecondsFor(p)).toBe(SHORT_SIGNED_URL_SECONDS);
    }
  });
  it("BI e CV de colaboradores também recebem link de 1 hora", () => {
    for (const p of ["employees/e1/bi_1.pdf", "employees/e1/cv_1.pdf"]) {
      expect(signedUrlSecondsFor(p)).toBe(SHORT_SIGNED_URL_SECONDS);
    }
  });
  it("CVs de candidatos também recebem link de 1 hora", () => {
    expect(signedUrlSecondsFor("candidates/2026/x_cv.pdf")).toBe(SHORT_SIGNED_URL_SECONDS);
  });
  it("fotos, stock e património mantêm o link longo", () => {
    for (const p of ["employees/e1/photo_1.jpg", "stock/c1/a.jpg", "patrimony/a.jpg", "connect_listings/a.jpg"]) {
      expect(signedUrlSecondsFor(p)).toBe(SIGNED_URL_SECONDS);
    }
  });
});

describe("extractStoragePathFromUrl (cliente)", () => {
  it("lê o caminho de um link assinado do Supabase", () => {
    const u = "https://abc.supabase.co/storage/v1/object/sign/amatec-files/receipts/a%20b.pdf?token=xyz";
    expect(extractStoragePathFromUrl(u)).toBe("receipts/a b.pdf");
  });
  it("ignora links que não são do Supabase", () => {
    expect(extractStoragePathFromUrl("https://firebasestorage.googleapis.com/v0/b/x/o/receipts%2Fa.pdf?alt=media")).toBeNull();
    expect(extractStoragePathFromUrl("data:image/png;base64,AAA")).toBeNull();
    expect(extractStoragePathFromUrl("")).toBeNull();
  });
});
