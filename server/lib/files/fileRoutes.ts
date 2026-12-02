/**
 * Envio de ficheiros para o Supabase Storage (bucket privado), através do servidor.
 * O telemóvel nunca vê a chave secreta: envia o ficheiro ao servidor, que valida o login
 * (Firebase) e o papel do utilizador e só depois guarda no bucket.
 *
 * Variáveis (Vercel): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_BUCKET
 */
import type { Express, Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";

export const MAX_FILE_BYTES = 3 * 1024 * 1024; // limite prático por pedido no Vercel (~4,5 MB com base64)
export const SIGNED_URL_SECONDS = 60 * 60 * 24 * 365; // links de leitura válidos 1 ano

export const ALLOWED_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/json",
];

const STAFF_ROLES = ["admin", "gerente", "gestor", "financeiro", "atendente", "tecnico", "caixa", "rh"];

/** Prefixos permitidos e quem os pode escrever. "authenticated" = qualquer utilizador com perfil. */
const PREFIX_RULES: { prefix: string; roles: string[] | "authenticated" }[] = [
  { prefix: "backups/", roles: ["admin", "gerente"] },
  { prefix: "employees/", roles: ["admin", "gerente", "rh"] },
  { prefix: "health_aso/", roles: ["admin", "gerente", "rh"] },
  { prefix: "health_epi/", roles: ["admin", "gerente", "rh"] },
  { prefix: "receipts/", roles: ["admin", "gerente", "financeiro", "caixa"] },
  { prefix: "payouts/", roles: ["admin", "gerente", "financeiro"] },
  { prefix: "internal-documents/", roles: STAFF_ROLES },
  { prefix: "stock/", roles: STAFF_ROLES },
  { prefix: "patrimony/", roles: STAFF_ROLES },
  { prefix: "partner_payments/", roles: "authenticated" },
  { prefix: "connect_listings/", roles: "authenticated" },
];

const PUBLIC_PREFIX = "client_requests/";

export type FileRouteDeps = {
  verifyIdToken: (token: string) => Promise<{ uid: string; email?: string }>;
  getUserProfile: (uid: string) => Promise<{ role?: string; active?: boolean; isSuperAdmin?: boolean } | null>;
  masterAdminEmails?: string[];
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

const encodePath = (p: string) => p.split("/").map(encodeURIComponent).join("/");

export function registerFileRoutes(app: Express, deps: FileRouteDeps) {
  const env = deps.env ?? process.env;
  const doFetch = deps.fetchImpl ?? fetch;

  const cfg = () => {
    const url = (env.SUPABASE_URL || "").replace(/\/+$/, "");
    const key = env.SUPABASE_SERVICE_ROLE_KEY || "";
    const bucket = env.SUPABASE_BUCKET || "amatec-files";
    return url && key ? { url, key, bucket } : null;
  };
  const sbHeaders = (key: string, extra: Record<string, string> = {}) => ({
    apikey: key,
    // Chaves antigas (JWT) também vão em Authorization; as novas "sb_secret_" só em apikey
    ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}),
    ...extra,
  });

  const limiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados envios. Tente mais tarde." },
  });

  /** Identifica o utilizador (se enviar token) e o seu papel. */
  const identify = async (req: Request) => {
    const h = req.headers.authorization;
    if (!h || !h.startsWith("Bearer ")) return { authenticated: false as const };
    const token = h.slice(7).trim();
    const decoded = await deps.verifyIdToken(token);
    const profile = await deps.getUserProfile(decoded.uid);
    const email = (decoded.email || "").toLowerCase();
    const isMaster = !!email && (deps.masterAdminEmails || []).includes(email);
    const role = isMaster || profile?.isSuperAdmin ? "admin" : String(profile?.role || "").toLowerCase();
    return {
      authenticated: true as const,
      uid: decoded.uid,
      role,
      hasProfile: !!profile || isMaster,
      active: profile?.active !== false,
    };
  };

  /** Devolve null se autorizado, ou o erro a responder. */
  const authorize = (path: string, who: Awaited<ReturnType<typeof identify>>): { status: number; error: string } | null => {
    if (path.startsWith(PUBLIC_PREFIX)) return null; // formulário público do portal
    if (!who.authenticated) return { status: 401, error: "Sessão em falta. Inicie sessão." };
    if (!who.hasProfile || !who.active) return { status: 403, error: "Utilizador sem permissão." };
    const rule = PREFIX_RULES.find((r) => path.startsWith(r.prefix));
    if (!rule) return { status: 403, error: "Pasta de destino não permitida." };
    if (rule.roles !== "authenticated" && !rule.roles.includes(who.role)) {
      return { status: 403, error: "O seu papel não pode enviar para esta pasta." };
    }
    return null;
  };

  const handle = (fn: (req: Request, res: Response) => Promise<unknown>) =>
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        await fn(req, res);
      } catch (e: any) {
        if (e && (e.code?.startsWith?.("auth/") || /token|expired|decode/i.test(String(e.message)))) {
          return res.status(401).json({ error: "Sessão inválida ou expirada." });
        }
        console.error("[files] erro:", e?.message || e);
        next(e);
      }
    };

  app.post("/api/files/upload", limiter, handle(async (req, res) => {
    const c = cfg();
    if (!c) return res.status(503).json({ error: "Armazenamento de ficheiros não configurado.", code: "storage_not_configured" });

    const { path, contentType, dataBase64 } = (req.body || {}) as Record<string, unknown>;
    const safePath = validatePath(path);
    if (!safePath) return res.status(400).json({ error: "Caminho de destino inválido." });
    if (typeof contentType !== "string" || !ALLOWED_CONTENT_TYPES.includes(contentType)) {
      return res.status(415).json({ error: "Tipo de ficheiro não permitido (JPG, PNG, WebP, PDF ou JSON)." });
    }
    if (typeof dataBase64 !== "string" || !dataBase64) return res.status(400).json({ error: "Ficheiro em falta." });

    const who = await identify(req);
    const auth = authorize(safePath, who);
    if (auth) return res.status(auth.status).json({ error: auth.error });

    const buf = Buffer.from(dataBase64, "base64");
    if (buf.length === 0) return res.status(400).json({ error: "Ficheiro vazio." });
    if (buf.length > MAX_FILE_BYTES) {
      return res.status(413).json({ error: `Ficheiro demasiado grande (máximo ${MAX_FILE_BYTES / 1024 / 1024} MB).`, code: "file_too_large" });
    }

    const up = await doFetch(`${c.url}/storage/v1/object/${encodeURIComponent(c.bucket)}/${encodePath(safePath)}`, {
      method: "POST",
      headers: sbHeaders(c.key, { "Content-Type": contentType, "x-upsert": "true" }),
      body: buf,
    });
    if (!up.ok) {
      console.error("[files] Supabase upload falhou:", up.status, (await up.text()).slice(0, 200));
      return res.status(502).json({ error: "Falha ao guardar o ficheiro. Tente novamente." });
    }

    const sg = await doFetch(`${c.url}/storage/v1/object/sign/${encodeURIComponent(c.bucket)}/${encodePath(safePath)}`, {
      method: "POST",
      headers: sbHeaders(c.key, { "Content-Type": "application/json" }),
      body: JSON.stringify({ expiresIn: SIGNED_URL_SECONDS }),
    });
    if (!sg.ok) {
      console.error("[files] Supabase sign falhou:", sg.status);
      return res.status(502).json({ error: "Ficheiro guardado, mas não foi possível gerar o link." });
    }
    const { signedURL } = (await sg.json()) as { signedURL?: string };
    if (!signedURL) return res.status(502).json({ error: "Resposta inválida do armazenamento." });
    const url = signedURL.startsWith("http") ? signedURL : `${c.url}/storage/v1${signedURL}`;
    return res.json({ url, path: safePath });
  }));

  app.delete("/api/files", limiter, handle(async (req, res) => {
    const c = cfg();
    if (!c) return res.status(503).json({ error: "Armazenamento de ficheiros não configurado.", code: "storage_not_configured" });
    const safePath = validatePath((req.body || {}).path);
    if (!safePath) return res.status(400).json({ error: "Caminho inválido." });
    if (safePath.startsWith(PUBLIC_PREFIX)) return res.status(403).json({ error: "Pasta não permitida." });
    const who = await identify(req);
    const auth = authorize(safePath, who);
    if (auth) return res.status(auth.status).json({ error: auth.error });
    const r = await doFetch(`${c.url}/storage/v1/object/${encodeURIComponent(c.bucket)}/${encodePath(safePath)}`, {
      method: "DELETE",
      headers: sbHeaders(c.key),
    });
    if (!r.ok && r.status !== 404) return res.status(502).json({ error: "Falha ao eliminar o ficheiro." });
    return res.json({ ok: true });
  }));
}
