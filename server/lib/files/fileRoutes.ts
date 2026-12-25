/**
 * Envio de ficheiros para o Supabase Storage (bucket privado), através do servidor.
 * O telemóvel nunca vê a chave secreta: envia o ficheiro ao servidor, que valida o login
 * (Firebase) e o papel do utilizador e só depois guarda no bucket.
 *
 * Variáveis (Vercel / .env): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_BUCKET
 */
import type { Express, Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { isAdminPermissionError } from "../portalLookup.ts";

export const MAX_FILE_BYTES = 3 * 1024 * 1024; // limite prático por pedido no Vercel (~4,5 MB com base64)
export const SIGNED_URL_SECONDS = 60 * 60 * 24 * 365; // links de leitura válidos 1 ano
export const SHORT_SIGNED_URL_SECONDS = 60 * 60; // 1 hora, para ficheiros sensíveis

/**
 * Ficheiros sensíveis recebem um link curto (1 hora) no upload e a app pede um link novo ao abrir
 * (ver PrivateFileLink / getSignedFileUrl), incluindo backups, ASO/EPI, recibos, repasses,
 * CVs de candidatos e BI/CV/contratos de colaboradores. Ficam de fora apenas ficheiros usados
 * diretamente em <img> (fotos de perfil, stock, património, anúncios).
 */
const SHORT_LINK_PATTERNS: RegExp[] = [
  /^backups\//,
  /^health_aso\//,
  /^health_epi\//,
  /^receipts\//,
  /^payouts\//,
  /^candidates\//,
  /^employees\/[^/]+\/contracts\//,
  /^employees\/[^/]+\/(?:bi|cv)_/,
];

/** Ficheiros de colaborador que o próprio colaborador pode abrir (BI, CV, contratos). */
const OWN_EMPLOYEE_FILE = /^employees\/([^/]+)\/(?:(?:bi|cv)_[^/]*|contracts\/[^/]+)$/;

export const signedUrlSecondsFor = (safePath: string): number =>
  SHORT_LINK_PATTERNS.some((re) => re.test(safePath)) ? SHORT_SIGNED_URL_SECONDS : SIGNED_URL_SECONDS;

export const ALLOWED_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/json",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const STAFF_ROLES = ["admin", "gerente", "gestor", "financeiro", "atendente", "tecnico", "caixa", "vendedor", "rh"];

/** Prefixos permitidos e quem os pode escrever. "authenticated" = qualquer utilizador com perfil. */
const PREFIX_RULES: { prefix: string; roles: string[] | "authenticated" }[] = [
  { prefix: "backups/", roles: ["admin", "gerente"] },
  { prefix: "system_themes/", roles: ["admin", "gerente"] },
  { prefix: "employees/", roles: ["admin", "gerente", "gestor", "rh"] },
  { prefix: "candidates/", roles: ["admin", "gerente", "gestor", "rh"] },
  { prefix: "recruitment/", roles: ["admin", "gerente", "gestor", "rh"] },
  { prefix: "health_aso/", roles: ["admin", "gerente", "gestor", "rh"] },
  { prefix: "health_epi/", roles: ["admin", "gerente", "gestor", "rh"] },
  { prefix: "receipts/", roles: ["admin", "gerente", "financeiro", "caixa"] },
  { prefix: "payouts/", roles: ["admin", "gerente", "financeiro"] },
  { prefix: "internal-documents/", roles: STAFF_ROLES },
  { prefix: "stock/", roles: STAFF_ROLES },
  { prefix: "patrimony/", roles: STAFF_ROLES },
  { prefix: "partner_payments/", roles: ["admin", "gerente", "financeiro", "partner"] },
  { prefix: "connect_listings/", roles: STAFF_ROLES },
];

const PUBLIC_PREFIX = "client_requests/";

export type FileRouteDeps = {
  verifyIdToken: (token: string) => Promise<{ uid: string; email?: string; email_verified?: boolean; role?: string; partnerId?: string }>;
  getUserProfile: (
    uid: string,
    idToken?: string,
  ) => Promise<{ role?: string; active?: boolean; isSuperAdmin?: boolean } | null>;
  /**
   * Opcional: indica se o utilizador autenticado é o próprio colaborador dono da pasta employees/<id>/.
   * Só é usado para LER (link novo) BI, CV e contratos do próprio.
   */
  isOwnEmployeeRecord?: (
    employeeId: string,
    who: { uid: string; email: string; emailVerified: boolean; idToken: string },
  ) => Promise<boolean>;
  masterAdminEmails?: string[];
  managerEmails?: string[];
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
};

export function validatePath(path: unknown): string | null {
  if (typeof path !== "string") return null;
  if (path.length < 3 || path.length > 300) return null;
  if (path.startsWith("/") || path.includes("..") || path.includes("//") || path.includes("\\")) return null;
  if (!/^[A-Za-z0-9/_\-. ()]+$/.test(path)) return null;
  return path;
}

export function normalizeContentType(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const base = raw.split(";")[0].trim().toLowerCase();
  const mapped = base === "image/jpg" ? "image/jpeg" : base;
  return ALLOWED_CONTENT_TYPES.includes(mapped) ? mapped : null;
}

/**
 * Valida os primeiros bytes (assinatura / magic bytes) contra o tipo MIME declarado
 * para impedir camuflagem de ficheiros executáveis/HTML como imagens ou PDFs.
 */
export function verifyMagicBytes(buffer: Buffer, contentType: string): boolean {
  if (buffer.length === 0) return false;
  switch (contentType) {
    case "image/jpeg":
      return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/png":
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case "image/webp":
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "application/pdf":
      return buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    case "application/msword":
      // Compound File Binary Format (OLE2)
      return (
        buffer.length >= 8 &&
        buffer[0] === 0xd0 &&
        buffer[1] === 0xcf &&
        buffer[2] === 0x11 &&
        buffer[3] === 0xe0 &&
        buffer[4] === 0xa1 &&
        buffer[5] === 0xb1 &&
        buffer[6] === 0x1a &&
        buffer[7] === 0xe1
      );
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      // OOXML é um contentor ZIP (PK\x03\x04)
      return (
        buffer.length >= 4 &&
        buffer[0] === 0x50 &&
        buffer[1] === 0x4b &&
        buffer[2] === 0x03 &&
        buffer[3] === 0x04
      );
    case "application/json": {
      const sample = buffer.subarray(0, Math.min(buffer.length, 4096)).toString("utf8").trimStart();
      if (!(sample.startsWith("{") || sample.startsWith("["))) return false;
      try {
        JSON.parse(buffer.toString("utf8"));
        return true;
      } catch {
        return false;
      }
    }
    default:
      return false;
  }
}

const encodePath = (p: string) => p.split("/").map(encodeURIComponent).join("/");

const normalizeSupabaseUrl = (raw?: string): string =>
  (raw || "")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/storage\/v1$/i, "");

const buildSupabaseHeaders = (key: string, extra: Record<string, string> = {}) => ({
  apikey: key,
  // Chaves antigas (JWT) também vão em Authorization; as novas "sb_secret_" só em apikey
  ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}),
  ...extra,
});

const resolveSignedUrl = (baseUrl: string, rawSignedUrl?: string): string | null => {
  if (!rawSignedUrl) return null;
  if (/^https?:\/\//i.test(rawSignedUrl)) return rawSignedUrl;
  if (rawSignedUrl.startsWith("/storage/v1")) return `${baseUrl}${rawSignedUrl}`;
  const cleanSuffix = rawSignedUrl.startsWith("/") ? rawSignedUrl : `/${rawSignedUrl}`;
  return `${baseUrl}/storage/v1${cleanSuffix}`;
};

async function uploadAndSignSupabaseObject(params: {
  baseUrl: string;
  key: string;
  bucket: string;
  safePath: string;
  contentType: string;
  buffer: Buffer;
  expiresIn: number;
  fetchImpl: typeof fetch;
}): Promise<{ ok: true; url: string } | { ok: false; status: number; error: string; code: string }> {
  const { baseUrl, key, bucket, safePath, contentType, buffer, expiresIn, fetchImpl } = params;
  const objectEndpoint = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodePath(safePath)}`;

  const disableUpsert =
    safePath.startsWith("client_requests/") ||
    safePath.startsWith("partner_payments/") ||
    safePath.startsWith("connect_listings/");

  const performUpload = () =>
    fetchImpl(objectEndpoint, {
      method: "POST",
      headers: buildSupabaseHeaders(key, {
        "Content-Type": contentType,
        "x-upsert": disableUpsert ? "false" : "true",
      }),
      body: buffer,
    });

  let up = await performUpload();

  if (!up.ok) {
    const errText = await up.text().catch(() => "");
    const looksLikeMissingBucket =
      up.status === 404 ||
      (up.status === 400 && /bucket\s*not\s*found/i.test(errText));

    if (looksLikeMissingBucket) {
      // Tenta criar automaticamente o bucket privado caso ainda não exista no projeto Supabase
      const createBucketRes = await fetchImpl(`${baseUrl}/storage/v1/bucket`, {
        method: "POST",
        headers: buildSupabaseHeaders(key, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          id: bucket,
          name: bucket,
          public: false,
          file_size_limit: 10 * 1024 * 1024,
        }),
      }).catch(() => null);

      if (createBucketRes && (createBucketRes.ok || createBucketRes.status === 409)) {
        up = await performUpload();
      } else {
        console.error("[files] Bucket inexistente e não foi possível criá-lo:", bucket, errText.slice(0, 200));
        return {
          ok: false,
          status: 502,
          error: `Bucket '${bucket}' não encontrado no Supabase Storage.`,
          code: "supabase_bucket_missing",
        };
      }
    } else {
      console.error("[files] Supabase upload falhou:", up.status, errText.slice(0, 200));
      if (up.status === 401 || up.status === 403) {
        return {
          ok: false,
          status: 502,
          error: "Credenciais Supabase (SUPABASE_SERVICE_ROLE_KEY) sem permissão ou inválidas.",
          code: "supabase_auth_failed",
        };
      }
      return {
        ok: false,
        status: 502,
        error: `Falha ao guardar o ficheiro no Supabase (HTTP ${up.status}).`,
        code: "supabase_upload_failed",
      };
    }

    if (!up.ok) {
      const retryErr = await up.text().catch(() => "");
      console.error("[files] Supabase upload após criação de bucket falhou:", up.status, retryErr.slice(0, 200));
      return {
        ok: false,
        status: 502,
        error: `Falha ao guardar o ficheiro no Supabase (HTTP ${up.status}).`,
        code: "supabase_upload_failed",
      };
    }
  }

  const sg = await fetchImpl(
    `${baseUrl}/storage/v1/object/sign/${encodeURIComponent(bucket)}/${encodePath(safePath)}`,
    {
      method: "POST",
      headers: buildSupabaseHeaders(key, { "Content-Type": "application/json" }),
      body: JSON.stringify({ expiresIn }),
    },
  );
  if (!sg.ok) {
    const signErr = await sg.text().catch(() => "");
    console.error("[files] Supabase sign falhou:", sg.status, signErr.slice(0, 200));
    return {
      ok: false,
      status: 502,
      error: "Ficheiro guardado no Supabase, mas não foi possível gerar o link assinado.",
      code: "supabase_sign_failed",
    };
  }
  const sgJson = (await sg.json().catch(() => ({}))) as { signedURL?: string; signedUrl?: string };
  const url = resolveSignedUrl(baseUrl, sgJson.signedURL || sgJson.signedUrl);
  if (!url) {
    return {
      ok: false,
      status: 502,
      error: "Resposta inválida do Supabase Storage ao gerar link.",
      code: "supabase_sign_empty",
    };
  }
  return { ok: true, url };
}

export function registerFileRoutes(app: Express, deps: FileRouteDeps) {
  const env = deps.env ?? process.env;
  const doFetch = deps.fetchImpl ?? fetch;

  const cfg = () => {
    const url = normalizeSupabaseUrl(env.SUPABASE_URL);
    const key = (env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    const bucket = (env.SUPABASE_BUCKET || "amatec-files").trim() || "amatec-files";
    return url && key ? { url, key, bucket } : null;
  };

  const writeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados envios. Tente mais tarde.", code: "rate_limited" },
  });

  const readLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados pedidos de leitura. Tente mais tarde.", code: "rate_limited" },
  });

  /** Identifica o utilizador (se enviar token) e o seu papel. */
  const identify = async (req: Request) => {
    const h = req.headers.authorization;
    if (!h || !h.startsWith("Bearer ")) return { authenticated: false as const };
    const token = h.slice(7).trim();
    const decoded = await deps.verifyIdToken(token);
    const profile = await deps.getUserProfile(decoded.uid, token);
    const email = (decoded.email || "").toLowerCase();
    const isMaster = !!email && (deps.masterAdminEmails || []).includes(email);
    const isManager = !!email && (deps.managerEmails || []).includes(email);
    const claimRole = typeof decoded.role === "string" ? decoded.role.trim().toLowerCase() : "";
    const partnerId = typeof decoded.partnerId === "string" ? decoded.partnerId.trim() : "";
    const role =
      isMaster || profile?.isSuperAdmin
        ? "admin"
        : isManager && !profile?.role
          ? "gerente"
          : claimRole === "partner"
            ? "partner"
            : String(profile?.role || claimRole || "").toLowerCase();
    return {
      authenticated: true as const,
      uid: decoded.uid,
      email,
      emailVerified: decoded.email_verified === true,
      idToken: token,
      role,
      partnerId,
      hasProfile: Boolean(profile || isMaster || isManager || claimRole),
      active: profile ? profile.active !== false : true,
    };
  };

  /** Devolve null se autorizado, ou o erro a responder. */
  const authorize = (
    path: string,
    who: Awaited<ReturnType<typeof identify>>,
    mode: "upload" | "read" | "delete" = "upload",
  ): { status: number; error: string } | null => {
    if (path.startsWith(PUBLIC_PREFIX)) {
      if (mode === "upload") return null; // formulário público do portal
      // Leitura/remoção de anexos de clientes exige colaborador autenticado
      if (!who.authenticated) return { status: 401, error: "Sessão em falta. Inicie sessão." };
      if (!who.hasProfile || !who.active || !STAFF_ROLES.includes(who.role)) {
        return { status: 403, error: "Sem permissão para aceder a anexos de pedidos de clientes." };
      }
      return mode === "delete" ? { status: 403, error: "Pasta não permitida." } : null;
    }
    if (!who.authenticated) return { status: 401, error: "Sessão em falta. Inicie sessão." };
    if (!who.hasProfile || !who.active) return { status: 403, error: "Utilizador sem permissão." };
    const rule = PREFIX_RULES.find((r) => path.startsWith(r.prefix));
    if (!rule) return { status: 403, error: "Pasta de destino não permitida." };
    if (path.startsWith("partner_payments/")) {
      if (who.role === "partner") {
        if (mode !== "upload") {
          return { status: 403, error: "Apenas a área financeira/gestão pode ler ou remover comprovativos de parceiros." };
        }
        const validPartnerId = who.partnerId.length > 0 && !/[\/\\]|\.\./.test(who.partnerId);
        if (!validPartnerId || !path.startsWith(`partner_payments/${who.partnerId}/`)) {
          return { status: 403, error: "O parceiro só pode enviar comprovativos para a sua própria pasta." };
        }
        return null;
      }
      if (!["admin", "gerente", "financeiro"].includes(who.role)) {
        return { status: 403, error: "Apenas a área financeira/gestão pode aceder a comprovativos de parceiros." };
      }
      return null;
    }
    if (mode === "delete" && path.startsWith("stock/")) {
      if (!["admin", "gerente"].includes(who.role)) {
        return { status: 403, error: "Apenas administrador ou gerente pode eliminar ficheiros de stock." };
      }
      return null;
    }
    if (mode === "delete" && (path.startsWith("internal-documents/") || path.startsWith("patrimony/") || path.startsWith("connect_listings/"))) {
      if (!["admin", "gerente", "gestor", "rh"].includes(who.role)) {
        return { status: 403, error: "O seu papel não pode eliminar ficheiros desta pasta." };
      }
      return null;
    }
    if (rule.roles !== "authenticated" && !rule.roles.includes(who.role)) {
      return { status: 403, error: "O seu papel não pode aceder a esta pasta." };
    }
    return null;
  };

  const handle = (fn: (req: Request, res: Response) => Promise<unknown>) =>
    async (req: Request, res: Response, _next: NextFunction) => {
      try {
        await fn(req, res);
      } catch (e: any) {
        if (isAdminPermissionError(e)) {
          return res.status(503).json({
            error: "Serviço de ficheiros temporariamente indisponível neste ambiente.",
            code: "ADMIN_PERMISSION_DENIED",
          });
        }
        if (e && (e.code?.startsWith?.("auth/") || /token|expired|decode/i.test(String(e.message)))) {
          return res.status(401).json({ error: "Sessão inválida ou expirada.", code: "auth_invalid" });
        }
        console.error("[files] erro:", e?.message || e);
        return res.status(500).json({
          error: "Erro interno no servidor de ficheiros.",
          code: "file_server_error",
        });
      }
    };

  app.get("/api/files/status", readLimiter, handle(async (req, res) => {
    const who = await identify(req);
    if (!who.authenticated) return res.status(401).json({ error: "Sessão em falta." });
    if (!who.hasProfile || !who.active || !STAFF_ROLES.includes(who.role)) {
      return res.status(403).json({ error: "Sem permissão para consultar estado do armazenamento." });
    }
    const c = cfg();
    if (!c) {
      return res.json({
        configured: false,
        provider: "supabase",
        bucket: (env.SUPABASE_BUCKET || "amatec-files").trim(),
        reachable: false,
        bucketExists: false,
        missingVars: [
          ...(!normalizeSupabaseUrl(env.SUPABASE_URL) ? ["SUPABASE_URL"] : []),
          ...(!(env.SUPABASE_SERVICE_ROLE_KEY || "").trim() ? ["SUPABASE_SERVICE_ROLE_KEY"] : []),
        ],
      });
    }
    try {
      const check = await doFetch(`${c.url}/storage/v1/bucket/${encodeURIComponent(c.bucket)}`, {
        method: "GET",
        headers: buildSupabaseHeaders(c.key),
      });
      return res.json({
        configured: true,
        provider: "supabase",
        bucket: c.bucket,
        reachable: check.status !== 401 && check.status !== 403 && check.status < 500,
        bucketExists: check.ok,
        statusCode: check.status,
      });
    } catch (err: any) {
      return res.json({
        configured: true,
        provider: "supabase",
        bucket: c.bucket,
        reachable: false,
        bucketExists: false,
        error: err?.message || "Erro de rede ao contactar Supabase Storage",
      });
    }
  }));

  app.post("/api/files/upload", writeLimiter, handle(async (req, res) => {
    const c = cfg();
    if (!c) return res.status(503).json({ error: "Armazenamento de ficheiros não configurado.", code: "storage_not_configured" });

    const { path, contentType, dataBase64 } = (req.body || {}) as Record<string, unknown>;
    const safePath = validatePath(path);
    if (!safePath) return res.status(400).json({ error: "Caminho de destino inválido." });

    const normalizedType = normalizeContentType(contentType);
    if (!normalizedType) {
      return res.status(415).json({ error: "Tipo de ficheiro não permitido (JPG, PNG, WebP, PDF, DOCX ou JSON)." });
    }
    if (typeof dataBase64 !== "string" || !dataBase64) return res.status(400).json({ error: "Ficheiro em falta." });

    const who = await identify(req);
    const auth = authorize(safePath, who, "upload");
    if (auth) return res.status(auth.status).json({ error: auth.error });

    const cleanBase64 = dataBase64.includes(",") ? dataBase64.slice(dataBase64.indexOf(",") + 1) : dataBase64;
    const buf = Buffer.from(cleanBase64, "base64");
    if (buf.length === 0) return res.status(400).json({ error: "Ficheiro vazio." });
    if (buf.length > MAX_FILE_BYTES) {
      return res.status(413).json({ error: `Ficheiro demasiado grande (máximo ${MAX_FILE_BYTES / 1024 / 1024} MB).`, code: "file_too_large" });
    }
    if (!verifyMagicBytes(buf, normalizedType)) {
      return res.status(415).json({ error: "O conteúdo do ficheiro não corresponde ao tipo declarado.", code: "file_signature_mismatch" });
    }

    const result = await uploadAndSignSupabaseObject({
      baseUrl: c.url,
      key: c.key,
      bucket: c.bucket,
      safePath,
      contentType: normalizedType,
      buffer: buf,
      expiresIn: signedUrlSecondsFor(safePath),
      fetchImpl: doFetch,
    });

    if (result.ok) {
      return res.json({ url: result.url, path: safePath, provider: "supabase" });
    }
    const fail = result as { ok: false; status: number; error: string; code: string };
    return res.status(fail.status).json({ error: fail.error, code: fail.code });
  }));

  app.post("/api/files/signed-url", readLimiter, handle(async (req, res) => {
    const c = cfg();
    if (!c) return res.status(503).json({ error: "Armazenamento de ficheiros não configurado.", code: "storage_not_configured" });
    const safePath = validatePath((req.body || {}).path);
    if (!safePath) return res.status(400).json({ error: "Caminho inválido." });
    const who = await identify(req);
    let auth = authorize(safePath, who, "read");
    if (auth && auth.status === 403 && who.authenticated && who.hasProfile && who.active && deps.isOwnEmployeeRecord) {
      const own = OWN_EMPLOYEE_FILE.exec(safePath);
      if (own) {
        const ok = await deps
          .isOwnEmployeeRecord(own[1], {
            uid: who.uid,
            email: who.email,
            emailVerified: who.emailVerified,
            idToken: who.idToken,
          })
          .catch(() => false);
        if (ok) auth = null;
      }
    }
    if (auth) return res.status(auth.status).json({ error: auth.error });
    const expiresIn = 60 * 60; // 1 hora para leitura privada segura
    const sg = await doFetch(`${c.url}/storage/v1/object/sign/${encodeURIComponent(c.bucket)}/${encodePath(safePath)}`, {
      method: "POST",
      headers: buildSupabaseHeaders(c.key, { "Content-Type": "application/json" }),
      body: JSON.stringify({ expiresIn }),
    });
    if (!sg.ok) return res.status(502).json({ error: "Não foi possível gerar o acesso temporário ao ficheiro.", code: "supabase_sign_failed" });
    const sgJson = (await sg.json().catch(() => ({}))) as { signedURL?: string; signedUrl?: string };
    const url = resolveSignedUrl(c.url, sgJson.signedURL || sgJson.signedUrl);
    if (!url) return res.status(502).json({ error: "Resposta inválida do armazenamento.", code: "supabase_sign_empty" });
    return res.json({ url, path: safePath, expiresIn });
  }));

  app.delete("/api/files", writeLimiter, handle(async (req, res) => {
    const c = cfg();
    if (!c) return res.status(503).json({ error: "Armazenamento de ficheiros não configurado.", code: "storage_not_configured" });
    const safePath = validatePath((req.body || {}).path);
    if (!safePath) return res.status(400).json({ error: "Caminho inválido." });
    if (safePath.startsWith(PUBLIC_PREFIX)) return res.status(403).json({ error: "Pasta não permitida." });
    const who = await identify(req);
    const auth = authorize(safePath, who, "delete");
    if (auth) return res.status(auth.status).json({ error: auth.error });
    const r = await doFetch(`${c.url}/storage/v1/object/${encodeURIComponent(c.bucket)}/${encodePath(safePath)}`, {
      method: "DELETE",
      headers: buildSupabaseHeaders(c.key),
    });
    if (!r.ok && r.status !== 404) return res.status(502).json({ error: "Falha ao eliminar o ficheiro." });
    return res.json({ ok: true });
  }));
}

/**
 * Helper server-side para guardar anexos privados (ex: CVs submetidos pelo website Ama Tec Carreiras)
 * sem expor chaves nem abrir pastas públicas sem controlo.
 */
export async function uploadPrivateServerFile(params: {
  path: string;
  contentType: string;
  dataBase64: string;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}): Promise<{ path: string; signedUrl: string; sizeBytes: number }> {
  const env = params.env ?? process.env;
  const doFetch = params.fetchImpl ?? fetch;
  const url = normalizeSupabaseUrl(env.SUPABASE_URL);
  const key = (env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const bucket = (env.SUPABASE_BUCKET || "amatec-files").trim() || "amatec-files";

  if (!url || !key) {
    throw new Error("STORAGE_NOT_CONFIGURED");
  }
  const safePath = validatePath(params.path);
  if (!safePath) {
    throw new Error("INVALID_FILE_PATH");
  }
  const normalizedType = normalizeContentType(params.contentType);
  if (!normalizedType) {
    throw new Error("UNSUPPORTED_FILE_TYPE");
  }
  const cleanBase64 = params.dataBase64.includes(",")
    ? params.dataBase64.slice(params.dataBase64.indexOf(",") + 1)
    : params.dataBase64;
  const buf = Buffer.from(cleanBase64, "base64");
  if (buf.length === 0 || buf.length > MAX_FILE_BYTES) {
    throw new Error("INVALID_FILE_SIZE");
  }
  if (!verifyMagicBytes(buf, normalizedType)) {
    throw new Error("UNSUPPORTED_FILE_TYPE");
  }

  const res = await uploadAndSignSupabaseObject({
    baseUrl: url,
    key,
    bucket,
    safePath,
    contentType: normalizedType,
    buffer: buf,
    expiresIn: signedUrlSecondsFor(safePath),
    fetchImpl: doFetch,
  });
  if (res.ok) {
    return { path: safePath, signedUrl: res.url, sizeBytes: buf.length };
  }
  const fail = res as { ok: false; status: number; error: string; code: string };
  throw new Error(fail.code.toUpperCase());
}
