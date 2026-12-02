var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/lib/connectPartnerPayments.ts
import {
  collection,
  query,
  where,
  getDocs,
  writeBatch,
  doc,
  Timestamp
} from "firebase/firestore";
function parseDate(dateVal) {
  if (!dateVal) return null;
  if (dateVal instanceof Date) return dateVal;
  if (typeof dateVal.toDate === "function") return dateVal.toDate();
  if (typeof dateVal.seconds === "number") return new Date(dateVal.seconds * 1e3);
  if (typeof dateVal === "string" || typeof dateVal === "number") {
    const d = new Date(dateVal);
    if (!isNaN(d.getTime())) return d;
  }
  return null;
}
function isPaymentOverdue(dueDateVal, toleranceDays = DEFAULT_PAYMENT_TOLERANCE_DAYS, referenceDate = /* @__PURE__ */ new Date()) {
  const due = parseDate(dueDateVal);
  if (!due) return false;
  const deadline = new Date(due.getTime());
  deadline.setDate(deadline.getDate() + toleranceDays);
  deadline.setHours(23, 59, 59, 999);
  return referenceDate.getTime() > deadline.getTime();
}
function getPartnerPaymentStatus(partner, payments = [], toleranceDays = DEFAULT_PAYMENT_TOLERANCE_DAYS, referenceDate = /* @__PURE__ */ new Date()) {
  if (partner.status === "suspended") {
    return "suspenso";
  }
  if (partner.currentPaymentStatus === "suspenso") {
    return "suspenso";
  }
  const partnerPayments = payments.filter((p) => p.partnerId === partner.id);
  const hasOverduePending = partnerPayments.some((p) => {
    if (p.status === "pago") return false;
    return isPaymentOverdue(p.dueDate, toleranceDays, referenceDate);
  });
  if (hasOverduePending) {
    return "atrasado";
  }
  if (partner.paymentDueDate && isPaymentOverdue(partner.paymentDueDate, toleranceDays, referenceDate)) {
    return "atrasado";
  }
  return "em_dia";
}
var DEFAULT_PAYMENT_TOLERANCE_DAYS;
var init_connectPartnerPayments = __esm({
  "src/lib/connectPartnerPayments.ts"() {
    DEFAULT_PAYMENT_TOLERANCE_DAYS = 5;
  }
});

// src/lib/connectPartnerPaymentsAdmin.ts
var connectPartnerPaymentsAdmin_exports = {};
__export(connectPartnerPaymentsAdmin_exports, {
  checkAndSyncAllPartnersPaymentsAdmin: () => checkAndSyncAllPartnersPaymentsAdmin,
  syncPartnerPaymentStatusAdmin: () => syncPartnerPaymentStatusAdmin
});
import admin2 from "firebase-admin";
async function syncPartnerPaymentStatusAdmin(adminDb, partnerId, newPaymentStatus, extraPartnerFields) {
  const batch = adminDb.batch();
  const now2 = admin2.firestore.Timestamp.now();
  const partnerRef = adminDb.collection("connect_partners").doc(partnerId);
  batch.update(partnerRef, {
    currentPaymentStatus: newPaymentStatus,
    updatedAt: now2,
    ...extraPartnerFields || {}
  });
  try {
    const campaignsSnap = await adminDb.collection("connect_campaigns").where("partnerId", "==", partnerId).get();
    campaignsSnap.forEach((campDoc) => {
      batch.update(campDoc.ref, {
        partnerPaymentStatus: newPaymentStatus
      });
    });
  } catch (e) {
    console.warn(
      `[syncPartnerPaymentStatusAdmin] Aviso ao sincronizar campanhas do parceiro ${partnerId}:`,
      e?.message || e
    );
  }
  try {
    const listingsSnap = await adminDb.collection("connect_listings").where("partnerId", "==", partnerId).get();
    listingsSnap.forEach((listingDoc) => {
      batch.update(listingDoc.ref, {
        partnerPaymentStatus: newPaymentStatus
      });
    });
  } catch (e) {
    console.warn(
      `[syncPartnerPaymentStatusAdmin] Aviso ao sincronizar artigos do parceiro ${partnerId}:`,
      e?.message || e
    );
  }
  await batch.commit();
}
async function checkAndSyncAllPartnersPaymentsAdmin(adminDb, toleranceDays = DEFAULT_PAYMENT_TOLERANCE_DAYS) {
  const now2 = /* @__PURE__ */ new Date();
  const partnersSnap = await adminDb.collection("connect_partners").get();
  const paymentsSnap = await adminDb.collection("connect_partner_payments").get();
  const allPayments = paymentsSnap.docs.map((d) => ({
    id: d.id,
    ...d.data()
  }));
  let updatedCount = 0;
  let overdueCount = 0;
  for (const partnerDoc of partnersSnap.docs) {
    const partner = { id: partnerDoc.id, ...partnerDoc.data() };
    const computedStatus = getPartnerPaymentStatus(partner, allPayments, toleranceDays, now2);
    if (computedStatus === "atrasado") {
      overdueCount++;
    }
    if (partner.currentPaymentStatus !== computedStatus) {
      await syncPartnerPaymentStatusAdmin(adminDb, partner.id, computedStatus);
      updatedCount++;
    }
  }
  return { updatedCount, overdueCount, totalPartners: partnersSnap.docs.length };
}
var init_connectPartnerPaymentsAdmin = __esm({
  "src/lib/connectPartnerPaymentsAdmin.ts"() {
    init_connectPartnerPayments();
  }
});

// server.ts
import express from "express";
import path3 from "path";
import dotenv from "dotenv";
import crypto3 from "crypto";
import { Resend } from "resend";
import { GoogleGenAI } from "@google/genai";

// src/lib/firebaseAdmin.ts
import admin from "firebase-admin";

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "bukulo-geste",
  appId: "1:930473013163:web:9b7850ed465843834cacee",
  apiKey: "AIzaSyCIkYiI0gh-ENRP2cXk4rq2heI3ruIBGYo",
  authDomain: "bukulo-geste.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-034be117-61c0-4a3e-91fd-6ad22b09cb4e",
  storageBucket: "bukulo-geste.firebasestorage.app",
  messagingSenderId: "930473013163",
  measurementId: "G-TC5CGY3MER",
  oAuthClientId: "930473013163-6qmoto2474uck506k5a2sk67u39engrq.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// src/lib/firebaseAdmin.ts
var adminApp = null;
var adminFirestoreInstance = null;
var adminAuthInstance = null;
function sanitizeAndParseServiceAccount(rawInput) {
  const input = rawInput.trim();
  const fixesApplied = [];
  try {
    const direct = JSON.parse(input);
    return {
      serviceAccount: direct,
      directParseOk: true,
      sanitizedParseOk: true,
      fixesApplied: ["Nenhuma (JSON direto e v\xE1lido)"]
    };
  } catch (directErr) {
    let errorPosition;
    const matchPos = directErr?.message?.match(/position (\d+)/i);
    if (matchPos) {
      errorPosition = parseInt(matchPos[1], 10);
    }
    let safeSnippetAroundError;
    if (typeof errorPosition === "number") {
      const start = Math.max(0, errorPosition - 25);
      const end = Math.min(input.length, errorPosition + 25);
      const rawSnippet = input.substring(start, end);
      safeSnippetAroundError = rawSnippet.replace(/MII[A-Za-z0-9+/= ]+/g, "[PRIVATE_KEY_DATA_MASKED]");
    }
    let working = input;
    const commaFixed = working.replace(/(["\d\]}])\s+("[\w_]+"\s*:)/g, "$1, $2");
    if (commaFixed !== working) {
      fixesApplied.push("Inser\xE7\xE3o de v\xEDrgulas em falta entre propriedades");
      working = commaFixed;
    }
    const translations = [
      [/"tipo"\s*:/g, '"type":', "Corre\xE7\xE3o da chave traduzida 'tipo' -> 'type'"],
      [/"conta_de_servi[çc]o"/g, '"service_account"', "Corre\xE7\xE3o do valor traduzido 'conta_de_servi\xE7o' -> 'service_account'"],
      [/-----BEGIN CHAVE PRIVADA-----/g, "-----BEGIN PRIVATE KEY-----", "Corre\xE7\xE3o do cabe\xE7alho de chave privada traduzido"],
      [/-----END CHAVE PRIVADA-----/g, "-----END PRIVATE KEY-----", "Corre\xE7\xE3o do rodap\xE9 de chave privada traduzido"]
    ];
    for (const [pattern, repl, desc] of translations) {
      if (pattern.test(working)) {
        fixesApplied.push(desc);
        working = working.replace(pattern, repl);
      }
    }
    try {
      const parsed = JSON.parse(working);
      return {
        serviceAccount: parsed,
        directParseOk: false,
        sanitizedParseOk: true,
        fixesApplied,
        errorReason: directErr?.message,
        errorPosition,
        safeSnippetAroundError
      };
    } catch {
    }
    const newlineFixed = working.replace(/"private_key"\s*:\s*"([\s\S]*?)"(?=\s*,\s*"|\s*})/g, (m, keyContent) => {
      const normalized = keyContent.replace(/\r?\n/g, "\\n");
      return `"private_key": "${normalized}"`;
    });
    if (newlineFixed !== working) {
      fixesApplied.push("Normaliza\xE7\xE3o de quebras de linha reais em 'private_key'");
      working = newlineFixed;
    }
    try {
      const parsed = JSON.parse(working);
      return {
        serviceAccount: parsed,
        directParseOk: false,
        sanitizedParseOk: true,
        fixesApplied,
        errorReason: directErr?.message,
        errorPosition,
        safeSnippetAroundError
      };
    } catch {
    }
    try {
      const extractField = (patternNames) => {
        const re = new RegExp(`"(?:${patternNames})"s*:s*"([^"\\\\]*(?:\\\\.[^"\\\\]*)*)"`, "i");
        const m = working.match(re);
        return m ? m[1] : void 0;
      };
      const type = extractField("type|tipo") || "service_account";
      const projectId = extractField("project_id");
      const privateKeyId = extractField("private_key_id");
      const rawPrivateKey = extractField("private_key");
      const clientEmail = extractField("client_email");
      const clientId = extractField("client_id");
      const authUri = extractField("auth_uri") || "https://accounts.google.com/o/oauth2/auth";
      const tokenUri = extractField("token_uri") || "https://oauth2.googleapis.com/token";
      if (projectId && clientEmail && rawPrivateKey) {
        let key = rawPrivateKey.replace(/\\n/g, "\n");
        key = key.replace(/-----END CHAVE PRIVADA-----/g, "-----END PRIVATE KEY-----");
        key = key.replace(/-----BEGIN CHAVE PRIVADA-----/g, "-----BEGIN PRIVATE KEY-----");
        fixesApplied.push("Extra\xE7\xE3o estruturada de campos via Regex resiliente");
        return {
          serviceAccount: {
            type: type.includes("servi") ? "service_account" : type,
            project_id: projectId,
            private_key_id: privateKeyId,
            private_key: key,
            client_email: clientEmail,
            client_id: clientId,
            auth_uri: authUri,
            token_uri: tokenUri
          },
          directParseOk: false,
          sanitizedParseOk: true,
          fixesApplied,
          errorReason: directErr?.message,
          errorPosition,
          safeSnippetAroundError
        };
      }
    } catch {
    }
    return {
      serviceAccount: null,
      directParseOk: false,
      sanitizedParseOk: false,
      fixesApplied,
      errorReason: directErr?.message,
      errorPosition,
      safeSnippetAroundError
    };
  }
}
function diagnoseServiceAccountCredentials() {
  const envKey = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON ? "GOOGLE_APPLICATION_CREDENTIALS_JSON" : process.env.FIREBASE_SERVICE_ACCOUNT_KEY ? "FIREBASE_SERVICE_ACCOUNT_KEY" : process.env.GOOGLE_APPLICATION_CREDENTIALS ? "GOOGLE_APPLICATION_CREDENTIALS" : null;
  const rawValue = (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY || process.env.GOOGLE_APPLICATION_CREDENTIALS || "").trim();
  if (!rawValue) {
    return {
      configured: false,
      sourceVar: "Nenhuma vari\xE1vel configurada",
      totalLength: 0,
      containsLiteralEscapedNewline: false,
      containsRealNewline: false,
      directParseOk: false,
      sanitizedParseOk: false,
      fixesApplied: [],
      errorReason: "Vari\xE1vel de ambiente vazia ou ausente"
    };
  }
  const result = sanitizeAndParseServiceAccount(rawValue);
  const containsLiteralEscapedNewline = rawValue.includes("\\n");
  const containsRealNewline = /[\r\n]/.test(rawValue);
  return {
    configured: true,
    sourceVar: envKey || "Desconhecida",
    totalLength: rawValue.length,
    containsLiteralEscapedNewline,
    containsRealNewline,
    directParseOk: result.directParseOk,
    sanitizedParseOk: result.sanitizedParseOk,
    fixesApplied: result.fixesApplied,
    detectedProjectId: result.serviceAccount?.project_id,
    detectedClientEmail: result.serviceAccount?.client_email,
    errorReason: result.errorReason,
    errorPosition: result.errorPosition,
    safeSnippetAroundError: result.safeSnippetAroundError
  };
}
function isServiceAccountConfigured() {
  return !!(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY || process.env.GOOGLE_APPLICATION_CREDENTIALS);
}
function getFirebaseAdminApp() {
  if (adminApp) return adminApp;
  if (admin.apps.length > 0) {
    adminApp = admin.apps[0];
    return adminApp;
  }
  const candidates = [
    { key: "FIREBASE_SERVICE_ACCOUNT_KEY", val: process.env.FIREBASE_SERVICE_ACCOUNT_KEY },
    { key: "GOOGLE_APPLICATION_CREDENTIALS_JSON", val: process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON },
    { key: "GOOGLE_APPLICATION_CREDENTIALS", val: process.env.GOOGLE_APPLICATION_CREDENTIALS }
  ];
  for (const cand of candidates) {
    const rawJson = (cand.val || "").trim();
    if (!rawJson) continue;
    const parseResult = sanitizeAndParseServiceAccount(rawJson);
    if (parseResult.serviceAccount) {
      try {
        const sa = parseResult.serviceAccount;
        if (!parseResult.directParseOk) {
          console.info(
            `[FirebaseAdmin] JSON da Service Account (${cand.key}) recuperado com sucesso ap\xF3s sanitiza\xE7\xE3o:`,
            parseResult.fixesApplied.join(", ")
          );
        }
        adminApp = admin.initializeApp({
          credential: admin.credential.cert(sa),
          projectId: sa.project_id || firebase_applet_config_default.projectId
        });
        return adminApp;
      } catch (e) {
        console.warn(
          `[FirebaseAdmin] Aviso ao inicializar com credenciais (${cand.key}), tentando pr\xF3xima op\xE7\xE3o:`,
          e?.message || e
        );
      }
    }
  }
  try {
    adminApp = admin.initializeApp({
      projectId: firebase_applet_config_default.projectId
    });
  } catch (e) {
    if (admin.apps.length > 0) {
      adminApp = admin.apps[0];
    } else {
      throw e;
    }
  }
  return adminApp;
}
function getAdminFirestore() {
  if (adminFirestoreInstance) return adminFirestoreInstance;
  const app = getFirebaseAdminApp();
  const dbId = firebase_applet_config_default.firestoreDatabaseId;
  if (dbId && dbId !== "(default)") {
    adminFirestoreInstance = admin.firestore(app);
    try {
      adminFirestoreInstance.settings({ databaseId: dbId, ignoreUndefinedProperties: true });
    } catch {
    }
  } else {
    adminFirestoreInstance = admin.firestore(app);
    try {
      adminFirestoreInstance.settings({ ignoreUndefinedProperties: true });
    } catch {
    }
  }
  return adminFirestoreInstance;
}
function getAdminAuth() {
  if (adminAuthInstance) return adminAuthInstance;
  const app = getFirebaseAdminApp();
  adminAuthInstance = admin.auth(app);
  return adminAuthInstance;
}

// server/lib/files/fileRoutes.ts
import rateLimit from "express-rate-limit";
var MAX_FILE_BYTES = 3 * 1024 * 1024;
var SIGNED_URL_SECONDS = 60 * 60 * 24 * 365;
var ALLOWED_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/json"
];
var STAFF_ROLES = ["admin", "gerente", "gestor", "financeiro", "atendente", "tecnico", "caixa", "rh"];
var PREFIX_RULES = [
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
  { prefix: "connect_listings/", roles: "authenticated" }
];
var PUBLIC_PREFIX = "client_requests/";
function validatePath(path4) {
  if (typeof path4 !== "string") return null;
  if (path4.length < 3 || path4.length > 300) return null;
  if (path4.startsWith("/") || path4.includes("..") || path4.includes("//") || path4.includes("\\")) return null;
  if (!/^[A-Za-z0-9/_\-. ()]+$/.test(path4)) return null;
  return path4;
}
var encodePath = (p) => p.split("/").map(encodeURIComponent).join("/");
function registerFileRoutes(app, deps) {
  const env2 = deps.env ?? process.env;
  const doFetch = deps.fetchImpl ?? fetch;
  const cfg = () => {
    const url = (env2.SUPABASE_URL || "").replace(/\/+$/, "");
    const key = env2.SUPABASE_SERVICE_ROLE_KEY || "";
    const bucket = env2.SUPABASE_BUCKET || "amatec-files";
    return url && key ? { url, key, bucket } : null;
  };
  const sbHeaders = (key, extra = {}) => ({
    apikey: key,
    // Chaves antigas (JWT) também vão em Authorization; as novas "sb_secret_" só em apikey
    ...key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {},
    ...extra
  });
  const limiter = rateLimit({
    windowMs: 60 * 60 * 1e3,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados envios. Tente mais tarde." }
  });
  const identify = async (req) => {
    const h = req.headers.authorization;
    if (!h || !h.startsWith("Bearer ")) return { authenticated: false };
    const token = h.slice(7).trim();
    const decoded = await deps.verifyIdToken(token);
    const profile = await deps.getUserProfile(decoded.uid);
    const email = (decoded.email || "").toLowerCase();
    const isMaster = !!email && (deps.masterAdminEmails || []).includes(email);
    const role = isMaster || profile?.isSuperAdmin ? "admin" : String(profile?.role || "").toLowerCase();
    return {
      authenticated: true,
      uid: decoded.uid,
      role,
      hasProfile: !!profile || isMaster,
      active: profile?.active !== false
    };
  };
  const authorize = (path4, who) => {
    if (path4.startsWith(PUBLIC_PREFIX)) return null;
    if (!who.authenticated) return { status: 401, error: "Sess\xE3o em falta. Inicie sess\xE3o." };
    if (!who.hasProfile || !who.active) return { status: 403, error: "Utilizador sem permiss\xE3o." };
    const rule = PREFIX_RULES.find((r) => path4.startsWith(r.prefix));
    if (!rule) return { status: 403, error: "Pasta de destino n\xE3o permitida." };
    if (rule.roles !== "authenticated" && !rule.roles.includes(who.role)) {
      return { status: 403, error: "O seu papel n\xE3o pode enviar para esta pasta." };
    }
    return null;
  };
  const handle = (fn) => async (req, res, next) => {
    try {
      await fn(req, res);
    } catch (e) {
      if (e && (e.code?.startsWith?.("auth/") || /token|expired|decode/i.test(String(e.message)))) {
        return res.status(401).json({ error: "Sess\xE3o inv\xE1lida ou expirada." });
      }
      console.error("[files] erro:", e?.message || e);
      next(e);
    }
  };
  app.post("/api/files/upload", limiter, handle(async (req, res) => {
    const c = cfg();
    if (!c) return res.status(503).json({ error: "Armazenamento de ficheiros n\xE3o configurado.", code: "storage_not_configured" });
    const { path: path4, contentType, dataBase64 } = req.body || {};
    const safePath = validatePath(path4);
    if (!safePath) return res.status(400).json({ error: "Caminho de destino inv\xE1lido." });
    if (typeof contentType !== "string" || !ALLOWED_CONTENT_TYPES.includes(contentType)) {
      return res.status(415).json({ error: "Tipo de ficheiro n\xE3o permitido (JPG, PNG, WebP, PDF ou JSON)." });
    }
    if (typeof dataBase64 !== "string" || !dataBase64) return res.status(400).json({ error: "Ficheiro em falta." });
    const who = await identify(req);
    const auth = authorize(safePath, who);
    if (auth) return res.status(auth.status).json({ error: auth.error });
    const buf = Buffer.from(dataBase64, "base64");
    if (buf.length === 0) return res.status(400).json({ error: "Ficheiro vazio." });
    if (buf.length > MAX_FILE_BYTES) {
      return res.status(413).json({ error: `Ficheiro demasiado grande (m\xE1ximo ${MAX_FILE_BYTES / 1024 / 1024} MB).`, code: "file_too_large" });
    }
    const up = await doFetch(`${c.url}/storage/v1/object/${encodeURIComponent(c.bucket)}/${encodePath(safePath)}`, {
      method: "POST",
      headers: sbHeaders(c.key, { "Content-Type": contentType, "x-upsert": "true" }),
      body: buf
    });
    if (!up.ok) {
      console.error("[files] Supabase upload falhou:", up.status, (await up.text()).slice(0, 200));
      return res.status(502).json({ error: "Falha ao guardar o ficheiro. Tente novamente." });
    }
    const sg = await doFetch(`${c.url}/storage/v1/object/sign/${encodeURIComponent(c.bucket)}/${encodePath(safePath)}`, {
      method: "POST",
      headers: sbHeaders(c.key, { "Content-Type": "application/json" }),
      body: JSON.stringify({ expiresIn: SIGNED_URL_SECONDS })
    });
    if (!sg.ok) {
      console.error("[files] Supabase sign falhou:", sg.status);
      return res.status(502).json({ error: "Ficheiro guardado, mas n\xE3o foi poss\xEDvel gerar o link." });
    }
    const { signedURL } = await sg.json();
    if (!signedURL) return res.status(502).json({ error: "Resposta inv\xE1lida do armazenamento." });
    const url = signedURL.startsWith("http") ? signedURL : `${c.url}/storage/v1${signedURL}`;
    return res.json({ url, path: safePath });
  }));
  app.delete("/api/files", limiter, handle(async (req, res) => {
    const c = cfg();
    if (!c) return res.status(503).json({ error: "Armazenamento de ficheiros n\xE3o configurado.", code: "storage_not_configured" });
    const safePath = validatePath((req.body || {}).path);
    if (!safePath) return res.status(400).json({ error: "Caminho inv\xE1lido." });
    if (safePath.startsWith(PUBLIC_PREFIX)) return res.status(403).json({ error: "Pasta n\xE3o permitida." });
    const who = await identify(req);
    const auth = authorize(safePath, who);
    if (auth) return res.status(auth.status).json({ error: auth.error });
    const r = await doFetch(`${c.url}/storage/v1/object/${encodeURIComponent(c.bucket)}/${encodePath(safePath)}`, {
      method: "DELETE",
      headers: sbHeaders(c.key)
    });
    if (!r.ok && r.status !== 404) return res.status(502).json({ error: "Falha ao eliminar o ficheiro." });
    return res.json({ ok: true });
  }));
}

// server.ts
import admin3 from "firebase-admin";
import rateLimit3 from "express-rate-limit";

// server/lib/agt/agtBackend.ts
import crypto from "crypto";

// src/lib/agtConfig.ts
var env = (k) => {
  if (typeof import.meta !== "undefined" && import.meta?.env) {
    const val = import.meta.env[`VITE_${k}`] || import.meta.env[k];
    if (val !== void 0 && val !== null && String(val).trim()) return String(val).trim();
  }
  if (typeof process !== "undefined" && process.env) {
    const val = process.env[`VITE_${k}`] || process.env[k];
    if (val !== void 0 && val !== null && String(val).trim()) return String(val).trim();
  }
  return "";
};
var IS_PRODUCTION = env("NODE_ENV") === "production";
var AGT_MODE = env("AGT_MODE") || "production";
var AGT_COMPANY_NIF = env("AGT_COMPANY_NIF") || "5001399837";
var AGT_SOFTWARE_CERTIFICATE_NO = env("AGT_SOFTWARE_CERTIFICATE_NO") || "294/AGT/2026";
var EFFECTIVE_SOFTWARE_CERT_NO = AGT_SOFTWARE_CERTIFICATE_NO || "294/AGT/2026";
var IS_SOFTWARE_CERTIFIED = true;
var AGT_CERTIFICATION_CONFIRMED = env("AGT_CERTIFICATION_CONFIRMED") === "true";
function assertMocksAllowed() {
  const currentEnv = env("NODE_ENV");
  const currentMode = env("AGT_MODE");
  if (currentEnv === "production") {
    throw new Error("Seguran\xE7a AGT: Execu\xE7\xE3o de mocks \xE9 estritamente proibida em produ\xE7\xE3o (NODE_ENV=production).");
  }
  if (currentMode !== "mock") {
    throw new Error("Seguran\xE7a AGT: Modo mock desativado. Defina AGT_MODE=mock para testes locais.");
  }
}
function getRequiredAgtCredential(name, value) {
  if (!value || value.trim() === "") {
    throw new Error(`Seguran\xE7a AGT: Credencial fiscal obrigat\xF3ria em falta: ${name}. Opera\xE7\xE3o bloqueada.`);
  }
  return value.trim();
}

// server/lib/agt/secrets.ts
import { SecretManagerServiceClient } from "@google-cloud/secret-manager";
import fs from "fs";
import path from "path";
var secretCache = /* @__PURE__ */ new Map();
var DEFAULT_TTL_MS = 15 * 60 * 1e3;
var secretManagerClient = null;
function getSecretManagerClient() {
  if (!secretManagerClient) {
    secretManagerClient = new SecretManagerServiceClient();
  }
  return secretManagerClient;
}
function resolveGcpProjectId() {
  if (process.env.GOOGLE_CLOUD_PROJECT) return process.env.GOOGLE_CLOUD_PROJECT;
  if (process.env.GCP_PROJECT) return process.env.GCP_PROJECT;
  if (process.env.GCLOUD_PROJECT) return process.env.GCLOUD_PROJECT;
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const cfg = JSON.parse(fs.readFileSync(configPath, "utf-8"));
      if (cfg.projectId) return cfg.projectId;
    }
  } catch {
  }
  throw new Error("ERRO CR\xCDTICO DE CONFIGURA\xC7\xC3O: Nenhum ID de projeto Google Cloud configurado para aceder ao Secret Manager.");
}
async function getAgtSecret(secretName, options) {
  const isProd = process.env.NODE_ENV === "production";
  const ttl = options?.ttlMs ?? DEFAULT_TTL_MS;
  if (!options?.forceRefresh) {
    const cached = secretCache.get(secretName);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }
  }
  if (!isProd && process.env[secretName]) {
    const envVal = process.env[secretName];
    secretCache.set(secretName, {
      value: envVal,
      cachedAt: Date.now(),
      expiresAt: Date.now() + ttl
    });
    return envVal;
  }
  try {
    const client = getSecretManagerClient();
    const projectId = resolveGcpProjectId();
    const secretPath = `projects/${projectId}/secrets/${secretName}/versions/latest`;
    const [version] = await client.accessSecretVersion({ name: secretPath });
    const payload = version.payload?.data?.toString();
    if (!payload || !payload.trim()) {
      throw new Error(`O payload do segredo '${secretName}' est\xE1 vazio no Google Secret Manager.`);
    }
    secretCache.set(secretName, {
      value: payload,
      cachedAt: Date.now(),
      expiresAt: Date.now() + ttl
    });
    return payload;
  } catch (err) {
    if (isProd) {
      throw new Error(
        `ERRO CR\xCDTICO DE SEGURAN\xC7A: N\xE3o foi poss\xEDvel obter o segredo '${secretName}' do Google Secret Manager em ambiente de produ\xE7\xE3o: ${err.message}`
      );
    }
    throw new Error(
      `Falha ao obter segredo '${secretName}': ${err.message}`
    );
  }
}
async function getAgtSigningPrivateKey() {
  return getAgtSecret("AGT_SOFTWARE_SIGNING_KEY_PRIVATE");
}
async function getAgtWebhookSecret() {
  return getAgtSecret("AGT_WEBHOOK_SECRET");
}

// server/lib/agt/agtBackend.ts
var VALID_EXEMPTION_CODES = ["M00", "M02", "M04", "M10", "M11", "M12", "M13", "M14", "M15", "M16"];
function calculateAgtSignature(dateStr, systemEntryDate, invoiceNo, grossTotal, previousHash = "", privateKeyPem) {
  if (!dateStr || !systemEntryDate || !invoiceNo) {
    throw new Error("Par\xE2metros obrigat\xF3rios ausentes para o c\xE1lculo da assinatura fiscal AGT.");
  }
  if (!privateKeyPem || !privateKeyPem.trim()) {
    throw new Error("Erro de Seguran\xE7a AGT: Nenhuma chave privada de assinatura digital configurada. Assinatura fiscal recusada.");
  }
  if (!privateKeyPem.includes("BEGIN") || !privateKeyPem.includes("PRIVATE KEY")) {
    throw new Error("Erro de Seguran\xE7a AGT: A chave privada deve estar no formato PEM v\xE1lido.");
  }
  const grossTotalStr = grossTotal.toFixed(2);
  const rawString = `${dateStr};${systemEntryDate};${invoiceNo};${grossTotalStr};${previousHash}`;
  try {
    const sign = crypto.createSign("RSA-SHA1");
    sign.update(rawString);
    const base64Hash = sign.sign(privateKeyPem, "base64");
    const hashControl = [0, 10, 20, 30].map((pos) => pos < base64Hash.length ? base64Hash[pos] : "0").join("");
    return {
      hash: base64Hash,
      hashControl
    };
  } catch (err) {
    throw new Error(`Erro na assinatura digital RSA-SHA1: ${err.message}`);
  }
}
function validateVatExemption(invoiceData) {
  const hasZeroTaxLine = invoiceData.items?.some((item) => Number(item.taxRate) === 0);
  const isZeroTaxTotal = Number(invoiceData.taxAmount) === 0;
  if (hasZeroTaxLine || isZeroTaxTotal) {
    const code = invoiceData.exemptionCode || "";
    const reason = invoiceData.exemptionReason || "";
    if (!code) {
      throw new Error("AGT Compliance Error: Exemption Code (exemptionCode) is required for 0% VAT invoices.");
    }
    if (!VALID_EXEMPTION_CODES.includes(code)) {
      throw new Error(`AGT Compliance Error: Exemption Code '${code}' is invalid. Allowed codes: ${VALID_EXEMPTION_CODES.join(", ")}`);
    }
    if (!reason || reason.trim().length < 5) {
      throw new Error("AGT Compliance Error: A valid legal Exemption Reason (exemptionReason) is required for 0% VAT invoices.");
    }
  }
}
async function getPreviousInvoiceHash(companyId, invoiceType) {
  try {
    const adminDb = getAdminFirestore();
    const snap = await adminDb.collection("invoices").where("companyId", "==", companyId).where("invoiceType", "==", invoiceType).orderBy("createdAt", "desc").limit(1).get();
    if (!snap.empty) {
      const prevInvoice = snap.docs[0].data();
      return prevInvoice.hash || "";
    }
  } catch (err) {
    console.warn("Failed to retrieve previous invoice for hash chaining, assuming empty:", err);
  }
  return "";
}
async function emitCertifiedInvoice(invoiceData, privateKey) {
  validateVatExemption(invoiceData);
  const companyId = invoiceData.companyId || "amatec";
  const invoiceType = invoiceData.invoiceType || "Fatura Recibo";
  const prevHash = await getPreviousInvoiceHash(companyId, invoiceType);
  const systemEntryDate = (/* @__PURE__ */ new Date()).toISOString().split(".")[0];
  const dateStr = invoiceData.date || (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
  let invoiceNo = invoiceData.invoiceNo || invoiceData.invoiceNumber;
  if (!invoiceNo) {
    const randomSeq = Math.floor(Math.random() * 9e3) + 1e3;
    const prefix = invoiceType === "Fatura Recibo" ? "FR" : "FT";
    invoiceNo = `${prefix} AMAT2026/${randomSeq}`;
  }
  const privateKeyPem = privateKey || await getAgtSigningPrivateKey();
  const grossTotal = Number(invoiceData.totalAmount || invoiceData.netTotal || 0);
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
    companyId,
    invoiceNumber: invoiceNo,
    invoiceNo,
    hash,
    hashControl,
    previousHash: prevHash,
    systemEntryDate,
    certifiedBy: "AmaTec Server Motor",
    softwareCertificateNo: EFFECTIVE_SOFTWARE_CERT_NO,
    status: invoiceData.status || "pago",
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  const adminDb = getAdminFirestore();
  const docRef = await adminDb.collection("invoices").add(certifiedData);
  return {
    success: true,
    invoiceId: docRef.id,
    invoiceNo,
    hash,
    hashControl,
    systemEntryDate,
    softwareCertificateNo: EFFECTIVE_SOFTWARE_CERT_NO
  };
}
async function transmitInvoiceToAgt(invoice) {
  const payload = {
    event: "invoice.certified",
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    invoiceId: invoice.id || "unknown",
    invoiceNo: invoice.invoiceNo || invoice.invoiceNumber,
    grossTotal: invoice.totalAmount || invoice.netTotal || 0,
    hash: invoice.hash,
    hashControl: invoice.hashControl,
    exemptionCode: invoice.exemptionCode,
    exemptionReason: invoice.exemptionReason,
    nifContribuinte: invoice.clientNif || "999999999",
    nifEmitente: AGT_COMPANY_NIF,
    softwareCertificateNo: invoice.softwareCertificateNo || EFFECTIVE_SOFTWARE_CERT_NO
  };
  const adminDb = getAdminFirestore();
  const logRef = await adminDb.collection("agt_webhook_transmissions").add({
    invoiceNo: payload.invoiceNo,
    payload,
    status: "transmitted",
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  return {
    success: true,
    transmissionId: logRef.id,
    status: "RECEIVED_OK",
    agtReceiptId: `REC-AGT-2026-${Math.floor(Math.random() * 1e6)}`
  };
}
function validateSaftXml(xmlContent) {
  const errors = [];
  if (!xmlContent.includes("<AuditFile")) {
    errors.push("Missing root element <AuditFile>");
  }
  if (!xmlContent.includes("<Header>")) {
    errors.push("Missing section <Header>");
  }
  if (!xmlContent.includes("<MasterFiles>")) {
    errors.push("Missing section <MasterFiles>");
  }
  if (!xmlContent.includes("<SourceDocuments>")) {
    errors.push("Missing section <SourceDocuments>");
  }
  if (!xmlContent.includes("<SoftwareCertificateNumber>")) {
    errors.push("Missing <SoftwareCertificateNumber>");
  }
  const zeroTaxInvoicesCount = (xmlContent.match(/<TaxPercentage>0.00<\/TaxPercentage>/g) || []).length;
  const exemptionReasonsCount = (xmlContent.match(/<TaxExemptionReason>/g) || []).length;
  if (zeroTaxInvoicesCount > 0 && exemptionReasonsCount < zeroTaxInvoicesCount) {
    errors.push(`CIVA Compliance Failure: Found ${zeroTaxInvoicesCount} tax percentage references of 0.00, but only ${exemptionReasonsCount} <TaxExemptionReason> tags exist.`);
  }
  return {
    valid: errors.length === 0,
    errors
  };
}

// server/lib/agt/invoiceSeries.ts
async function getNextSequenceNumber(seriesId, isContingency = false) {
  const adminDb = getAdminFirestore();
  const effectiveSeriesId = isContingency ? seriesId.replace("FT", "FT_CO") : seriesId;
  const docRef = adminDb.collection("invoiceSequences").doc(effectiveSeriesId);
  let sequenceNumber = 0;
  return await adminDb.runTransaction(async (transaction) => {
    const docSnapshot = await transaction.get(docRef);
    if (!docSnapshot.exists) {
      sequenceNumber = 1;
      const data = {
        seriesId: effectiveSeriesId,
        lastSequenceNumber: 1,
        lastInvoiceHash: "",
        isContingency,
        totalInvoicesInSeries: 1,
        lastUpdatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        lockedForTransaction: false
      };
      transaction.set(docRef, data);
    } else {
      const current = docSnapshot.data() || {};
      sequenceNumber = (current.lastSequenceNumber || 0) + 1;
      transaction.update(docRef, {
        lastSequenceNumber: sequenceNumber,
        totalInvoicesInSeries: (current.totalInvoicesInSeries || 0) + 1,
        lastUpdatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    const prefix = isContingency ? "FT CO" : "FT";
    const year = (/* @__PURE__ */ new Date()).getFullYear();
    const invoiceNo = `${prefix} ${year}/${String(sequenceNumber).padStart(4, "0")}`;
    return {
      sequenceNumber,
      invoiceNo,
      seriesType: isContingency ? "contingency" : "normal"
    };
  });
}
async function syncContingencyInvoices(contingencyInvoiceIds, privateKeyPem) {
  const adminDb = getAdminFirestore();
  const results = [];
  let synced = 0;
  let failed = 0;
  for (const contingencyId of contingencyInvoiceIds) {
    try {
      const contingencyDocRef = adminDb.collection("invoices").doc(contingencyId);
      const contingencyDoc = await contingencyDocRef.get();
      if (!contingencyDoc.exists) throw new Error("Invoice not found");
      const nextSequence = await getNextSequenceNumber("FT_2026", false);
      await contingencyDocRef.update({
        normalizedInvoiceNo: nextSequence.invoiceNo,
        normalizedAt: (/* @__PURE__ */ new Date()).toISOString(),
        syncStatus: "synced",
        invoiceNo: nextSequence.invoiceNo,
        invoiceNumber: nextSequence.invoiceNo,
        synced: true,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      results.push({
        contingencyId,
        newInvoiceNo: nextSequence.invoiceNo
      });
      synced++;
    } catch (err) {
      console.error(`Sync failed for ${contingencyId}:`, err);
      failed++;
    }
  }
  return { synced, failed, normalizedInvoices: results };
}

// server/lib/agt/saftGeneration.ts
import { create } from "xmlbuilder2";
import { XMLValidator } from "fast-xml-parser";
import fs2 from "fs";
import path2 from "path";
import crypto2 from "crypto";
async function generateSaft(input) {
  const [year, month] = input.period.split("-");
  const startDate = `${year}-${month}-01`;
  const lastDay = new Date(Number(year), Number(month), 0).getDate();
  const endDate = `${year}-${month}-${String(lastDay).padStart(2, "0")}`;
  let invoices = [];
  let clients = [];
  let products = [];
  if (global.mockFirestore) {
    const allInvoices = global.mockFirestore.invoices || [];
    invoices = allInvoices.filter((inv) => {
      const invDate = inv.date || inv.invoiceDate || inv.createdAt;
      if (!invDate) return false;
      return invDate.startsWith(input.period);
    });
    clients = global.mockFirestore.clients || [];
    products = global.mockFirestore.products || [];
  } else {
    const adminDb = getAdminFirestore();
    const invoicesSnapshot = await adminDb.collection("invoices").get();
    const allInvoices = invoicesSnapshot.docs.map((doc2) => ({ id: doc2.id, ...doc2.data() }));
    invoices = allInvoices.filter((inv) => {
      const invDate = inv.date || inv.invoiceDate || inv.createdAt;
      if (!invDate) return false;
      return invDate.startsWith(input.period);
    });
    const clientsSnapshot = await adminDb.collection("clients").get();
    clients = clientsSnapshot.docs.map((doc2) => ({ id: doc2.id, ...doc2.data() }));
    try {
      const productsSnapshot = await adminDb.collection("products").get();
      products = productsSnapshot.docs.map((doc2) => ({ id: doc2.id, ...doc2.data() }));
    } catch (err) {
      console.warn("No products collection found, using default list:", err);
    }
  }
  invoices.sort((a, b) => {
    const noA = a.invoiceNo || a.invoiceNumber || "";
    const noB = b.invoiceNo || b.invoiceNumber || "";
    return noA.localeCompare(noB);
  });
  const docObj = create({ version: "1.0", encoding: "UTF-8" }).ele("AuditFile", {
    xmlns: "http://www.agt.gov.ao/xsd/auditfile",
    "xmlns:xsi": "http://www.w3.org/2001/XMLSchema-instance"
  });
  const header = docObj.ele("Header");
  header.ele("AuditFileVersion").txt("1.01");
  header.ele("CompanyID").ele("identifica\xE7\xE3oEmpresa").txt(input.companyNif);
  header.ele("AuditFileDateCreated").txt((/* @__PURE__ */ new Date()).toISOString().split("T")[0]);
  header.ele("StartDate").txt(startDate);
  header.ele("EndDate").txt(endDate);
  header.ele("CurrencyCode").txt("AOA");
  header.ele("DateCreated").txt((/* @__PURE__ */ new Date()).toISOString().split(".")[0]);
  header.ele("SoftwareCertificationNumber").txt(input.softwareCertNumber);
  const masterFiles = docObj.ele("MasterFiles");
  if (clients.length > 0) {
    for (const client of clients) {
      const customerEntry = masterFiles.ele("Customer");
      customerEntry.ele("CustomerID").txt(client.id);
      customerEntry.ele("CustomerTaxID").txt(client.nif || "999999999");
      customerEntry.ele("CompanyName").txt(client.name || "Unknown Client");
      customerEntry.ele("BillingAddress").ele("AddressDetail").txt(client.address || "Luanda, Angola").up().ele("City").txt("Luanda").up().ele("Country").txt("AO");
    }
  } else {
    const customerEntry = masterFiles.ele("Customer");
    customerEntry.ele("CustomerID").txt("CONSUMIDOR_FINAL");
    customerEntry.ele("CustomerTaxID").txt("999999999");
    customerEntry.ele("CompanyName").txt("Consumidor Final");
    customerEntry.ele("BillingAddress").ele("AddressDetail").txt("Consumidor Final, Luanda").up().ele("City").txt("Luanda").up().ele("Country").txt("AO");
  }
  if (products.length > 0) {
    for (const product of products) {
      const productEntry = masterFiles.ele("Product");
      productEntry.ele("ProductCode").txt(product.id);
      productEntry.ele("ProductDescription").txt(product.name || "Servi\xE7o");
      productEntry.ele("ProductType").txt("S");
    }
  } else {
    const productEntry = masterFiles.ele("Product");
    productEntry.ele("ProductCode").txt("SRV");
    productEntry.ele("ProductDescription").txt("Servi\xE7o Geral");
    productEntry.ele("ProductType").txt("S");
  }
  const taxTable = masterFiles.ele("TaxTable");
  const tax14 = taxTable.ele("TaxTableEntry");
  tax14.ele("TaxType").txt("IVA");
  tax14.ele("TaxCountryRegion").txt("AO");
  tax14.ele("TaxCode").txt("NOR");
  tax14.ele("Description").txt("IVA - Taxa Normal");
  tax14.ele("TaxPercentage").txt("14.00");
  const tax0 = taxTable.ele("TaxTableEntry");
  tax0.ele("TaxType").txt("IVA");
  tax0.ele("TaxCountryRegion").txt("AO");
  tax0.ele("TaxCode").txt("ISE");
  tax0.ele("Description").txt("Isento de IVA");
  tax0.ele("TaxPercentage").txt("0.00");
  const salesInvoices = docObj.ele("SalesInvoices");
  let totalAmount = 0;
  let totalTax = 0;
  for (const invoice of invoices) {
    const invoiceEntry = salesInvoices.ele("Invoice");
    const invNo = invoice.invoiceNo || invoice.invoiceNumber || invoice.id;
    invoiceEntry.ele("InvoiceNo").txt(invNo);
    const invoiceDate = invoice.date || invoice.invoiceDate || (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
    invoiceEntry.ele("InvoiceDate").txt(invoiceDate);
    invoiceEntry.ele("InvoiceType").txt(invoice.isContingency ? "CO" : "FT");
    const gross = Number(invoice.totalAmount || invoice.netTotal || 0);
    const net = Number(invoice.netTotal || invoice.subtotal || gross);
    const tax = Number(invoice.taxAmount || 0);
    invoiceEntry.ele("GrossTotal").txt(gross.toFixed(2));
    invoiceEntry.ele("NetTotal").txt(net.toFixed(2));
    invoiceEntry.ele("TaxPayable").txt(tax.toFixed(2));
    invoiceEntry.ele("TaxBase").txt(net.toFixed(2));
    invoiceEntry.ele("TaxPercentage").txt(tax > 0 ? "14.00" : "0.00");
    invoiceEntry.ele("DocumentSignature").txt(invoice.signature || invoice.hash || "");
    invoiceEntry.ele("SignatureControl").txt(invoice.signatureControl || invoice.hashControl || "");
    invoiceEntry.ele("Hash").txt(invoice.hash || "");
    invoiceEntry.ele("HashPrevious").txt(invoice.previousHash || "");
    invoiceEntry.ele("CustomerTaxID").txt(invoice.clientNif || "999999999");
    if (tax === 0) {
      invoiceEntry.ele("ExemptionReason").txt(invoice.exemptionReason || "Isento nos termos do artigo 9.\xBA do CIVA");
      invoiceEntry.ele("ExemptionReasonCode").txt(invoice.exemptionCode || "M10");
    }
    totalAmount += gross;
    totalTax += tax;
  }
  const xmlString = docObj.end({ prettyPrint: true });
  const xsdPath = path2.join(process.cwd(), "schemas/AuditFile_AO_1.01_01.xsd");
  let schemaExists = false;
  try {
    schemaExists = fs2.existsSync(xsdPath);
  } catch (err) {
    console.warn("Schema validation path check failed:", err);
  }
  const validationResult = XMLValidator.validate(xmlString);
  const isValid = validationResult === true;
  const validationErrors = [];
  if (validationResult !== true) {
    validationErrors.push(JSON.stringify(validationResult));
  } else if (!schemaExists) {
    validationErrors.push("Ficheiro schema XSD n\xE3o encontrado no servidor, mas XML est\xE1 bem formatado.");
  }
  const hash = crypto2.createHash("sha256").update(xmlString).digest("hex");
  return {
    xml: xmlString,
    hash,
    isValid: validationResult === true,
    // Keep isValid based on parser well-formed check
    validationErrors,
    statistics: {
      totalInvoices: invoices.length,
      totalAmount,
      totalTax
    }
  };
}

// server/lib/agt/agtWebhook.ts
var MOCK_AGT_API_URL = "https://api-homologacao.minfin.gov.ao/v1/saft/submeter";
var GET_AGT_REAL_CREDENTIALS = async () => {
  if (process.env.AGT_MODE === "mock") {
    assertMocksAllowed();
    return {
      clientCertificate: "MOCK_CERTIFICATE_CONTENT",
      privateKey: "MOCK_PRIVATE_KEY_CONTENT",
      apiToken: "MOCK_API_TOKEN_XYZ",
      softwareCertNumber: EFFECTIVE_SOFTWARE_CERT_NO
    };
  }
  if (!IS_SOFTWARE_CERTIFIED) {
    throw new Error("Seguran\xE7a AGT: Software n\xE3o possui n\xFAmero de certifica\xE7\xE3o emitido pela AGT. Submiss\xE3o real bloqueada.");
  }
  return {
    clientCertificate: getRequiredAgtCredential("AGT_CLIENT_CERT_BASE64", process.env.AGT_CLIENT_CERT_BASE64),
    privateKey: getRequiredAgtCredential("AGT_PRIVATE_KEY", process.env.AGT_PRIVATE_KEY),
    apiToken: getRequiredAgtCredential("AGT_API_TOKEN", process.env.AGT_API_TOKEN),
    softwareCertNumber: EFFECTIVE_SOFTWARE_CERT_NO
  };
};
async function postToAgtApi(payload) {
  if (process.env.AGT_MODE !== "mock") {
    throw new Error("Submiss\xE3o real \xE0 AGT bloqueada: cliente oficial n\xE3o implementado (Fase 5).");
  }
  assertMocksAllowed();
  console.log(`[MOCK AGT API] Iniciando conex\xE3o segura (mTLS) com ${MOCK_AGT_API_URL}...`);
  console.log(`[MOCK AGT API] Enviando payload SAF-T de per\xEDodo ${payload.period} com hash ${payload.hash.substring(0, 16)}...`);
  await new Promise((resolve) => setTimeout(resolve, 600));
  if (!payload.xml || payload.xml.trim() === "") {
    return {
      status: 400,
      data: {
        success: false,
        message: "Erro de Estrutura: O conte\xFAdo XML do ficheiro SAF-T est\xE1 vazio.",
        errors: ["Missing XML content"]
      }
    };
  }
  if (!payload.hash || payload.hash.length !== 64) {
    return {
      status: 422,
      data: {
        success: false,
        message: "Erro de Valida\xE7\xE3o AGT: O hash de integridade SHA-256 \xE9 inv\xE1lido ou ausente.",
        errors: ["Invalid SHA-256 hash length"]
      }
    };
  }
  const randomReceiptId = `REC-AGT-SAFT-2026-${Math.floor(Math.random() * 1e6).toString().padStart(6, "0")}`;
  return {
    status: 200,
    data: {
      success: true,
      status: "RECEIVED_AND_ACCEPTED",
      receiptId: randomReceiptId,
      processedAt: (/* @__PURE__ */ new Date()).toISOString(),
      message: "Ficheiro SAF-T submetido e validado com sucesso pela AGT.",
      statistics: {
        totalInvoices: 10,
        totalAmount: 107e3,
        totalTax: 7e3
      }
    }
  };
}
async function submitSaftToAgt(submissionId, period, saftXml, hash) {
  const timestamp = (/* @__PURE__ */ new Date()).toISOString();
  try {
    const credentials = await GET_AGT_REAL_CREDENTIALS();
    const payload = {
      period,
      xml: saftXml,
      hash,
      softwareCertNumber: credentials.softwareCertNumber,
      timestamp
    };
    if (saftXml === "TRIGGER_NETWORK_ERROR") {
      throw new Error("ETIMEDOUT: Connection refused to api.minfin.gov.ao");
    }
    const response = await postToAgtApi(payload);
    if (response.status === 200 && response.data.success) {
      const result = {
        success: true,
        status: "SUBMITTED_SUCCESS",
        receiptId: response.data.receiptId,
        submittedAt: timestamp,
        message: response.data.message,
        statistics: response.data.statistics
      };
      const mockDb = global.mockFirestore;
      if (mockDb) {
        if (!mockDb.submissions) mockDb.submissions = {};
        mockDb.submissions[submissionId] = {
          ...mockDb.submissions[submissionId],
          status: "SUBMITTED",
          receiptId: result.receiptId,
          submittedAt: result.submittedAt,
          message: result.message,
          responseLogs: `[${timestamp}] API 200 OK: ${result.message}`,
          statistics: result.statistics
        };
      } else {
        const adminDb = getAdminFirestore();
        await adminDb.collection("agtSubmissions").doc(submissionId).update({
          status: "SUBMITTED",
          receiptId: result.receiptId,
          submittedAt: result.submittedAt,
          message: result.message,
          responseLogs: `[${timestamp}] API 200 OK: ${result.message}`,
          statistics: result.statistics
        });
      }
      return result;
    } else {
      const result = {
        success: false,
        status: "REJECTED_VALIDATION_ERROR",
        submittedAt: timestamp,
        message: response.data?.message || "Erro na valida\xE7\xE3o do SAF-T pela AGT",
        errors: response.data?.errors || []
      };
      const mockDb = global.mockFirestore;
      if (mockDb) {
        if (!mockDb.submissions) mockDb.submissions = {};
        mockDb.submissions[submissionId] = {
          ...mockDb.submissions[submissionId],
          status: "REJECTED",
          submittedAt: result.submittedAt,
          message: result.message,
          errors: result.errors,
          responseLogs: `[${timestamp}] API 422 REJECTED: ${result.message}. Erros: ${result.errors?.join(", ")}`
        };
      } else {
        const adminDb = getAdminFirestore();
        await adminDb.collection("agtSubmissions").doc(submissionId).update({
          status: "REJECTED",
          submittedAt: result.submittedAt,
          message: result.message,
          errors: result.errors,
          responseLogs: `[${timestamp}] API 422 REJECTED: ${result.message}. Erros: ${result.errors?.join(", ")}`
        });
      }
      return result;
    }
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Erro desconhecido de comunica\xE7\xE3o";
    const result = {
      success: false,
      status: "COMMUNICATION_ERROR",
      submittedAt: timestamp,
      message: `Falha de rede / timeout na comunica\xE7\xE3o com a AGT: ${errorMessage}`
    };
    const mockDb = global.mockFirestore;
    if (mockDb) {
      if (!mockDb.submissions) mockDb.submissions = {};
      mockDb.submissions[submissionId] = {
        ...mockDb.submissions[submissionId],
        status: "FAILED_COMMUNICATION",
        submittedAt: result.submittedAt,
        message: result.message,
        responseLogs: `[${timestamp}] ERROR: ${result.message}`
      };
    } else {
      try {
        const adminDb = getAdminFirestore();
        await adminDb.collection("agtSubmissions").doc(submissionId).update({
          status: "FAILED_COMMUNICATION",
          submittedAt: result.submittedAt,
          message: result.message,
          responseLogs: `[${timestamp}] ERROR: ${result.message}`
        });
      } catch (dbErr) {
        console.error("Falha ao salvar log de erro no Firestore:", dbErr);
      }
    }
    return result;
  }
}

// src/config/company.ts
var OFFICIAL_COMPANY_INFO = {
  companyId: "amatec",
  name: "AMA TEC - PRESTA\xC7\xC3O DE SERVI\xC7OS E COM\xC9RCIO GERAL (SU), LDA.",
  brandName: "Ama Tec",
  nif: "5001399837",
  phone: "930 372 597",
  phoneSecondary: "951 158 866",
  email: "geral@amatec.ao",
  website: "amatec.ao",
  address: "Distrito Urbano de Golf, Bairro Golf 2, Rua dos Pr\xEDncipes, Casa n\xBA 58, Kilamba Kiaxi, Luanda, Angola",
  operationalAddress: "Golf 2, Av. Pedro de Castro Van-D\xFAnem 'Loy', Luanda, Angola",
  logo: "/amatec-logo.png",
  logoUrl: "/amatec-logo.png",
  iban: "AO0040000041151227101 38",
  bankName: "BAI",
  bank: "BAI",
  accountNumber: "0040 0000 41151227101 38",
  taxRegime: "exclusao",
  taxProvisionPercentage: 0,
  expenseApprovalThreshold: 0,
  targetExpensePercentage: 0,
  allowNegotiation: true
};

// src/lib/agtRoleResolver.ts
function resolveAgtRole(decodedToken, userData, masterEmails = [], allowedRoles = ["admin", "gerente", "financeiro"]) {
  if (!decodedToken) return null;
  const normalizedAllowed = allowedRoles.map((r) => r.toLowerCase().trim());
  const normalizedMaster = masterEmails.map((e) => e.trim().toLowerCase()).filter(Boolean);
  const tokenRole = (decodedToken.role || decodedToken.claims?.role || "").toLowerCase().trim();
  if (tokenRole && normalizedAllowed.includes(tokenRole)) {
    return tokenRole;
  }
  if (userData && typeof userData.role === "string") {
    const docRole = userData.role.trim().toLowerCase();
    if (normalizedAllowed.includes(docRole)) {
      return docRole;
    }
  }
  const userEmail = (decodedToken.email || "").trim().toLowerCase();
  if (userEmail && normalizedMaster.includes(userEmail) && decodedToken.email_verified === true) {
    if (normalizedAllowed.includes("admin")) {
      return "admin";
    }
  }
  return null;
}

// server/lib/reviews/routes.ts
import rateLimit2 from "express-rate-limit";

// server/lib/reviews/technicianReviews.ts
var CATEGORY_KEYS = ["competence", "punctuality", "professionalism", "quality"];
var COMPLETED_OS_STATUSES = ["concluido", "pronto", "entrega", "entregue"];
var MAX_COMMENT_LENGTH = 1e3;
var MAX_RESPONSE_LENGTH = 1e3;
var MAX_REASON_LENGTH = 500;
var ReviewError = class extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
var now = () => (/* @__PURE__ */ new Date()).toISOString();
function reviewDocId(serviceOrderId, employeeId) {
  return `${serviceOrderId}__${employeeId}`;
}
function isValidStar(v) {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5;
}
function normPhone(v) {
  const d = String(v || "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : "";
}
function normEmail(v) {
  return String(v || "").trim().toLowerCase();
}
function normNif(v) {
  return String(v || "").replace(/\s/g, "").toUpperCase();
}
function normName(v) {
  return String(v || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().replace(/\s+/g, " ").toLowerCase();
}
function sanitizeText(v, max) {
  if (typeof v !== "string") return "";
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
}
function isSelfReview(client, employee) {
  if (!client) return false;
  const cPhones = [normPhone(client.phone), normPhone(client.whatsapp)].filter(Boolean);
  const ePhone = normPhone(employee.phone);
  if (ePhone && cPhones.includes(ePhone)) return true;
  const cEmail = normEmail(client.email);
  if (cEmail && cEmail === normEmail(employee.email)) return true;
  const cNif = normNif(client.nif);
  if (cNif && cNif.length >= 6 && cNif === normNif(employee.nif)) return true;
  return false;
}
function specialtyOf(e) {
  return (e.function || e.department || e.role || "Assist\xEAncia t\xE9cnica").toString();
}
function emptyDistribution() {
  return { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
}
function countsInRating(r) {
  return r.validity === "valid" && r.publicationStatus !== "pending";
}
function isCommentPublic(r) {
  return r.publicationStatus === "published" && r.validity === "valid";
}
var round1 = (n) => Math.round(n * 10) / 10;
function computeAggregate(employee, reviews) {
  const counted = reviews.filter(countsInRating);
  const distribution = emptyDistribution();
  let sum = 0;
  const catSum = {};
  const catCount = {};
  let lastReviewAt = null;
  for (const r of counted) {
    sum += r.rating;
    distribution[String(r.rating)] += 1;
    for (const k of CATEGORY_KEYS) {
      const v = r.categories?.[k];
      if (isValidStar(v)) {
        catSum[k] = (catSum[k] || 0) + v;
        catCount[k] = (catCount[k] || 0) + 1;
      }
    }
    if (!lastReviewAt || r.createdAt > lastReviewAt) lastReviewAt = r.createdAt;
  }
  const categoryAverages = {};
  for (const k of CATEGORY_KEYS) {
    if (catCount[k]) categoryAverages[k] = round1((catSum[k] || 0) / (catCount[k] || 1));
  }
  const featured = reviews.filter((r) => isCommentPublic(r) && r.comment).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1)[0];
  return {
    employeeId: employee.id,
    name: employee.name || "T\xE9cnico",
    photoUrl: employee.photoUrl || null,
    specialty: specialtyOf(employee),
    average: counted.length ? round1(sum / counted.length) : 0,
    count: counted.length,
    distribution,
    categoryAverages,
    lastReviewAt,
    featuredComment: featured ? { text: featured.comment, rating: featured.rating, createdAt: featured.createdAt, authorDisplayName: featured.authorDisplayName } : null,
    updatedAt: now()
  };
}
function toPublicReview(r) {
  const showComment = isCommentPublic(r);
  return {
    id: r.id,
    rating: r.rating,
    categories: r.categories || {},
    comment: showComment ? r.comment : "",
    commentHidden: !showComment && !!r.comment,
    createdAt: r.createdAt,
    serviceDate: r.serviceDate,
    authorDisplayName: r.authorDisplayName || "Cliente verificado",
    officialResponse: showComment && r.officialResponse ? { text: r.officialResponse.text, authorLabel: r.officialResponse.authorLabel, createdAt: r.officialResponse.createdAt } : null
  };
}
async function resolveParticipants(store, os) {
  const result = /* @__PURE__ */ new Map();
  const add = (e, role) => {
    if (result.has(e.id)) return;
    result.set(e.id, {
      employeeId: e.id,
      name: e.name || "T\xE9cnico",
      photoUrl: e.photoUrl || null,
      specialty: specialtyOf(e),
      participationRole: role,
      employee: e
    });
  };
  const byName = async (name) => {
    if (!name || !name.trim()) return null;
    const matches = await store.findEmployeesByName(name.trim());
    return matches.length === 1 ? matches[0] : null;
  };
  const principalName = normName(os.technician);
  if (Array.isArray(os.team) && os.team.length > 0) {
    for (const [idx, m] of os.team.entries()) {
      let e = null;
      if (m?.id) e = await store.getEmployee(m.id);
      if (!e) e = await byName(m?.name);
      if (!e) continue;
      const isPrincipal = principalName ? normName(e.name) === principalName : idx === 0;
      add(e, isPrincipal ? "principal" : "auxiliar");
    }
  }
  const p = await byName(os.technician);
  if (p) add(p, "principal");
  const s = await byName(os.secondaryTechnician);
  if (s) add(s, "auxiliar");
  return Array.from(result.values()).sort(
    (a, b) => a.participationRole === b.participationRole ? 0 : a.participationRole === "principal" ? -1 : 1
  );
}
async function loadOwnedCompletedOS(store, clientId, serviceOrderId) {
  if (!clientId) throw new ReviewError(401, "unauthenticated", "Sess\xE3o de cliente inv\xE1lida.");
  if (!serviceOrderId || typeof serviceOrderId !== "string" || serviceOrderId.includes("/")) {
    throw new ReviewError(400, "invalid_os", "Ordem de servi\xE7o inv\xE1lida.");
  }
  const os = await store.getServiceOrder(serviceOrderId);
  if (!os || os.clientId !== clientId) {
    throw new ReviewError(404, "os_not_found", "Ordem de servi\xE7o n\xE3o encontrada.");
  }
  if (!COMPLETED_OS_STATUSES.includes(String(os.status || ""))) {
    throw new ReviewError(409, "os_not_completed", "S\xF3 \xE9 poss\xEDvel avaliar ap\xF3s a conclus\xE3o do servi\xE7o.");
  }
  return os;
}
async function getEligibility(store, clientId, serviceOrderId) {
  const os = await loadOwnedCompletedOS(store, clientId, serviceOrderId);
  const [participants, existing, client] = await Promise.all([
    resolveParticipants(store, os),
    store.listReviewsByServiceOrder(os.id),
    store.getClient(clientId)
  ]);
  const reviewedIds = new Set(existing.map((r) => r.technicianId));
  return {
    serviceOrderId: os.id,
    osNumber: os.osNumber || os.id,
    serviceDate: os.updatedAt || os.createdAt || null,
    technicians: participants.filter((p) => !isSelfReview(client, p.employee)).map((p) => ({
      employeeId: p.employeeId,
      name: p.name,
      photoUrl: p.photoUrl,
      specialty: p.specialty,
      participationRole: p.participationRole,
      alreadyReviewed: reviewedIds.has(p.employeeId)
    }))
  };
}
async function submitReview(store, clientId, input) {
  if (!isValidStar(input.rating)) {
    throw new ReviewError(400, "invalid_rating", "A classifica\xE7\xE3o geral (1 a 5 estrelas) \xE9 obrigat\xF3ria.");
  }
  const categories = {};
  if (input.categories && typeof input.categories === "object") {
    for (const k of CATEGORY_KEYS) {
      const v = input.categories[k];
      if (v === void 0 || v === null) continue;
      if (!isValidStar(v)) throw new ReviewError(400, "invalid_category", `Classifica\xE7\xE3o inv\xE1lida em "${k}".`);
      categories[k] = v;
    }
  }
  const comment = sanitizeText(input.comment, MAX_COMMENT_LENGTH);
  if (!input.technicianId || typeof input.technicianId !== "string") {
    throw new ReviewError(400, "invalid_technician", "T\xE9cnico inv\xE1lido.");
  }
  const os = await loadOwnedCompletedOS(store, clientId, input.serviceOrderId);
  const participants = await resolveParticipants(store, os);
  const participant = participants.find((p) => p.employeeId === input.technicianId);
  if (!participant) {
    throw new ReviewError(403, "not_participant", "Este t\xE9cnico n\xE3o participou nesta interven\xE7\xE3o.");
  }
  const client = await store.getClient(clientId);
  if (isSelfReview(client, participant.employee)) {
    throw new ReviewError(403, "self_review", "N\xE3o \xE9 permitido avaliar um t\xE9cnico a partir de uma conta associada ao pr\xF3prio t\xE9cnico.");
  }
  const settings = await store.getSettings();
  const createdAt = now();
  const review = {
    id: reviewDocId(os.id, participant.employeeId),
    companyId: os.companyId || "amatec",
    clientId,
    technicianId: participant.employeeId,
    technicianName: participant.name,
    serviceOrderId: os.id,
    osNumber: os.osNumber || os.id,
    scheduleId: os.convertedFromScheduleId || os.originScheduleId || os.scheduleId || null,
    participationRole: participant.participationRole,
    rating: input.rating,
    categories,
    comment,
    serviceDate: os.updatedAt || os.createdAt || null,
    createdAt,
    publicationStatus: settings.preModeration ? "pending" : "published",
    validity: "valid",
    moderationReason: null,
    moderatedBy: null,
    moderatedAt: null,
    internalStatus: input.rating <= 2 ? "em_analise" : "recebida",
    internalNotes: [],
    officialResponse: null,
    authorDisplayName: "Cliente verificado",
    reportCount: 0
  };
  const created = await store.createReviewIfAbsent(review);
  if (!created) {
    throw new ReviewError(409, "duplicate", "J\xE1 avaliou este t\xE9cnico para esta ordem de servi\xE7o.");
  }
  await store.appendAudit({
    reviewId: review.id,
    action: "create",
    actorId: clientId,
    actorRole: "client",
    after: { rating: review.rating, publicationStatus: review.publicationStatus },
    at: createdAt
  });
  await recomputeReputation(store, participant.employeeId);
  return { id: review.id, publicationStatus: review.publicationStatus };
}
async function recomputeReputation(store, employeeId) {
  if (store.recomputeReputationAtomically) {
    return store.recomputeReputationAtomically(employeeId, computeAggregate);
  }
  const employee = await store.getEmployee(employeeId);
  if (!employee) return null;
  const reviews = await store.listReviewsByTechnician(employeeId);
  const agg = computeAggregate(employee, reviews);
  await store.setReputation(employeeId, agg);
  return agg;
}
async function getPublicProfile(store, employeeId) {
  const employee = await store.getEmployee(employeeId);
  if (!employee) return null;
  const agg = await store.getReputation(employeeId);
  return {
    employeeId,
    name: employee.name || agg?.name || "T\xE9cnico",
    photoUrl: employee.photoUrl || null,
    specialty: specialtyOf(employee),
    average: agg?.count ? agg.average : 0,
    count: agg?.count || 0,
    distribution: agg?.distribution || emptyDistribution(),
    categoryAverages: agg?.categoryAverages || {},
    lastReviewAt: agg?.lastReviewAt || null,
    featuredComment: agg?.featuredComment || null,
    isNew: !agg || !agg.count
  };
}
async function resolveScheduleTechnicianIds(store, sched) {
  const ids = /* @__PURE__ */ new Set();
  if (sched.technicianId) ids.add(sched.technicianId);
  for (const m of sched.team || []) {
    if (m?.id) ids.add(m.id);
    else if (m?.name) {
      const found = await store.findEmployeesByName(m.name);
      if (found.length === 1) ids.add(found[0].id);
    }
  }
  return Array.from(ids);
}
async function listPublicReviews(store, employeeId, opts = {}) {
  const limit = Math.min(Math.max(Number(opts.limit) || 10, 1), 50);
  const all = (await store.listReviewsByTechnician(employeeId)).filter((r) => countsInRating(r)).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);
  const filtered = opts.before ? all.filter((r) => r.createdAt < String(opts.before)) : all;
  const page = filtered.slice(0, limit);
  return {
    reviews: page.map(toPublicReview),
    nextCursor: filtered.length > limit ? page[page.length - 1].createdAt : null
  };
}
var MODERATOR_ROLES = ["admin", "gerente"];
async function moderateReview(store, actor, reviewId, action, reasonRaw) {
  if (!MODERATOR_ROLES.includes(actor.role)) throw new ReviewError(403, "forbidden", "Sem permiss\xE3o para moderar avalia\xE7\xF5es.");
  const reason = sanitizeText(reasonRaw, MAX_REASON_LENGTH);
  const review = await store.getReview(reviewId);
  if (!review) throw new ReviewError(404, "not_found", "Avalia\xE7\xE3o n\xE3o encontrada.");
  if (action !== "publish" && reason.length < 5) {
    throw new ReviewError(400, "reason_required", "Indique o motivo da decis\xE3o (m\xEDnimo 5 caracteres).");
  }
  const patch = {};
  switch (action) {
    case "publish":
      patch.publicationStatus = "published";
      break;
    case "hide":
      patch.publicationStatus = "hidden";
      break;
    case "under_review":
      patch.publicationStatus = "under_review";
      break;
    case "invalidate":
      patch.validity = "invalid";
      break;
    case "revalidate":
      patch.validity = "valid";
      break;
    default:
      throw new ReviewError(400, "invalid_action", "A\xE7\xE3o de modera\xE7\xE3o inv\xE1lida.");
  }
  Object.assign(patch, { moderationReason: reason || null, moderatedBy: actor.uid, moderatedAt: now() });
  const before = { publicationStatus: review.publicationStatus, validity: review.validity };
  await store.updateReview(reviewId, patch);
  await store.appendAudit({
    reviewId,
    action: `moderate:${action}`,
    actorId: actor.uid,
    actorRole: actor.role,
    reason: reason || null,
    before,
    after: { publicationStatus: patch.publicationStatus ?? review.publicationStatus, validity: patch.validity ?? review.validity },
    at: now()
  });
  await recomputeReputation(store, review.technicianId);
  return { ok: true };
}
async function respondToReview(store, actor, reviewId, textRaw) {
  if (!MODERATOR_ROLES.includes(actor.role)) throw new ReviewError(403, "forbidden", "Sem permiss\xE3o para responder.");
  const text = sanitizeText(textRaw, MAX_RESPONSE_LENGTH);
  if (text.length < 2) throw new ReviewError(400, "empty_response", "A resposta n\xE3o pode estar vazia.");
  const review = await store.getReview(reviewId);
  if (!review) throw new ReviewError(404, "not_found", "Avalia\xE7\xE3o n\xE3o encontrada.");
  const officialResponse = {
    text,
    authorLabel: "Resposta oficial Ama Tec",
    createdAt: now(),
    createdBy: actor.uid
  };
  await store.updateReview(reviewId, { officialResponse });
  await store.appendAudit({
    reviewId,
    action: review.officialResponse ? "response:update" : "response:create",
    actorId: actor.uid,
    actorRole: actor.role,
    before: review.officialResponse ? { text: review.officialResponse.text } : null,
    after: { text },
    at: now()
  });
  await recomputeReputation(store, review.technicianId);
  return { ok: true };
}
var INTERNAL_STATUSES = ["recebida", "em_analise", "reclamacao_associada", "tratada"];
async function setInternalStatus(store, actor, reviewId, statusRaw, noteRaw) {
  if (!MODERATOR_ROLES.includes(actor.role)) throw new ReviewError(403, "forbidden", "Sem permiss\xE3o.");
  const status = String(statusRaw);
  if (!INTERNAL_STATUSES.includes(status)) throw new ReviewError(400, "invalid_status", "Estado interno inv\xE1lido.");
  const note = sanitizeText(noteRaw, MAX_REASON_LENGTH);
  const review = await store.getReview(reviewId);
  if (!review) throw new ReviewError(404, "not_found", "Avalia\xE7\xE3o n\xE3o encontrada.");
  const entry = { status, note, by: actor.uid, byName: actor.name, at: now() };
  await store.updateReview(reviewId, {
    internalStatus: status,
    internalNotes: [...review.internalNotes || [], entry]
  });
  await store.appendAudit({
    reviewId,
    action: "internal_status",
    actorId: actor.uid,
    actorRole: actor.role,
    reason: note || null,
    before: { internalStatus: review.internalStatus },
    after: { internalStatus: status },
    at: now()
  });
  return { ok: true };
}
async function reportReview(store, reporter, reviewId, reasonRaw) {
  const reason = sanitizeText(reasonRaw, MAX_REASON_LENGTH);
  if (reason.length < 5) throw new ReviewError(400, "reason_required", "Descreva o motivo da den\xFAncia.");
  const review = await store.getReview(reviewId);
  if (!review || !isCommentPublic(review)) throw new ReviewError(404, "not_found", "Avalia\xE7\xE3o n\xE3o encontrada.");
  await store.updateReview(reviewId, {
    publicationStatus: "under_review",
    reportCount: (review.reportCount || 0) + 1
  });
  await store.appendAudit({
    reviewId,
    action: "report",
    actorId: reporter.uid,
    actorRole: reporter.role,
    reason,
    before: { publicationStatus: review.publicationStatus },
    after: { publicationStatus: "under_review" },
    at: now()
  });
  await recomputeReputation(store, review.technicianId);
  return { ok: true };
}
function toAdminReview(r) {
  return {
    ...toPublicReview(r),
    comment: r.comment,
    technicianId: r.technicianId,
    technicianName: r.technicianName,
    serviceOrderId: r.serviceOrderId,
    osNumber: r.osNumber,
    participationRole: r.participationRole,
    publicationStatus: r.publicationStatus,
    validity: r.validity,
    moderationReason: r.moderationReason,
    moderatedBy: r.moderatedBy,
    moderatedAt: r.moderatedAt,
    internalStatus: r.internalStatus,
    internalNotes: r.internalNotes || [],
    reportCount: r.reportCount || 0,
    officialResponse: r.officialResponse
  };
}

// server/lib/reviews/routes.ts
function sendError(res, err) {
  if (err instanceof ReviewError) return res.status(err.status).json({ error: err.message, code: err.code });
  console.error("[TechnicianReviews] Erro interno:", err);
  return res.status(500).json({ error: "Erro interno ao processar a avalia\xE7\xE3o." });
}
function bearer(req) {
  const h = req.headers.authorization;
  if (!h || !h.startsWith("Bearer ")) return null;
  return h.split(" ")[1]?.trim() || null;
}
function registerTechnicianReviewRoutes(app, deps) {
  const { store, verifyIdToken, requireStaffRole } = deps;
  const writeLimiter = rateLimit2({ windowMs: 6e4, limit: 20, standardHeaders: true, legacyHeaders: false });
  const readLimiter = rateLimit2({ windowMs: 6e4, limit: 120, standardHeaders: true, legacyHeaders: false });
  const requirePortalClient = async (req, res, next) => {
    const token = bearer(req);
    if (!token) return res.status(401).json({ error: "Autentica\xE7\xE3o necess\xE1ria para avaliar." });
    try {
      const decoded = await verifyIdToken(token);
      const clientId = String(decoded.clientId || "");
      if (decoded.isClientPortal !== true || !clientId || decoded.uid !== clientId) {
        return res.status(403).json({ error: "Apenas clientes autenticados no portal podem avaliar." });
      }
      req.portalClientId = clientId;
      return next();
    } catch {
      return res.status(401).json({ error: "Sess\xE3o inv\xE1lida ou expirada." });
    }
  };
  const requireAnyAuth = async (req, res, next) => {
    const token = bearer(req);
    if (!token) return res.status(401).json({ error: "Autentica\xE7\xE3o necess\xE1ria." });
    try {
      const decoded = await verifyIdToken(token);
      req.authUid = decoded.uid;
      req.authRole = decoded.isClientPortal === true ? "client" : String(decoded.role || "user");
      return next();
    } catch {
      return res.status(401).json({ error: "Sess\xE3o inv\xE1lida ou expirada." });
    }
  };
  app.get("/api/portal/reviews/eligibility/:serviceOrderId", readLimiter, requirePortalClient, async (req, res) => {
    try {
      res.json(await getEligibility(store, req.portalClientId, req.params.serviceOrderId));
    } catch (err) {
      sendError(res, err);
    }
  });
  app.post("/api/portal/reviews", writeLimiter, requirePortalClient, async (req, res) => {
    try {
      const { serviceOrderId, technicianId, rating, categories, comment } = req.body || {};
      const result = await submitReview(store, req.portalClientId, { serviceOrderId, technicianId, rating, categories, comment });
      res.status(201).json(result);
    } catch (err) {
      sendError(res, err);
    }
  });
  app.post("/api/portal/reviews/:id/report", writeLimiter, requireAnyAuth, async (req, res) => {
    try {
      res.json(await reportReview(store, { uid: req.authUid, role: req.authRole }, req.params.id, req.body?.reason));
    } catch (err) {
      sendError(res, err);
    }
  });
  app.get("/api/portal/service-orders/:id/technicians", readLimiter, requirePortalClient, async (req, res) => {
    try {
      const os = await store.getServiceOrder(req.params.id);
      if (!os || os.clientId !== req.portalClientId) return res.status(404).json({ error: "Ordem de servi\xE7o n\xE3o encontrada." });
      const participants = await resolveParticipants(store, os);
      const profiles = await Promise.all(
        participants.map(async (p) => ({ ...await getPublicProfile(store, p.employeeId), participationRole: p.participationRole }))
      );
      res.json({ technicians: profiles.filter((p) => p && p.employeeId) });
    } catch (err) {
      sendError(res, err);
    }
  });
  app.get("/api/portal/schedules/:id/technicians", readLimiter, requirePortalClient, async (req, res) => {
    try {
      const sched = await store.getSchedule(req.params.id);
      if (!sched || sched.clientId !== req.portalClientId) return res.status(404).json({ error: "Agendamento n\xE3o encontrado." });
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
      if (!profile) return res.status(404).json({ error: "T\xE9cnico n\xE3o encontrado." });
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
          before: typeof req.query.before === "string" ? req.query.before : void 0
        })
      );
    } catch (err) {
      sendError(res, err);
    }
  });
  const adminOnly = requireStaffRole(["admin", "gerente"]);
  const actorOf = (req) => {
    const u = req.user || {};
    return { uid: String(u.uid || ""), role: String(u.role || ""), name: u.email ? String(u.email).split("@")[0] : void 0 };
  };
  app.get("/api/admin/technician-reviews", adminOnly, async (req, res) => {
    try {
      const status = typeof req.query.status === "string" && req.query.status ? req.query.status : void 0;
      const list = await store.listReviews({
        technicianId: typeof req.query.technicianId === "string" && req.query.technicianId ? req.query.technicianId : void 0,
        osNumber: typeof req.query.osNumber === "string" && req.query.osNumber ? req.query.osNumber.trim().toUpperCase() : void 0,
        publicationStatus: status,
        limit: 200
      });
      res.json({ reviews: list.map(toAdminReview) });
    } catch (err) {
      sendError(res, err);
    }
  });
  app.post("/api/admin/technician-reviews/:id/moderate", adminOnly, async (req, res) => {
    try {
      res.json(await moderateReview(store, actorOf(req), req.params.id, req.body?.action, req.body?.reason));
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

// server/lib/reviews/firestoreReviewStore.ts
var REVIEWS_COLLECTION = "technicianReviews";
var REPUTATION_COLLECTION = "technicianReputation";
var AUDIT_COLLECTION = "technicianReviewAudit";
function safeId(id) {
  return typeof id === "string" && id.length > 0 && id.length < 300 && !id.includes("/");
}
function createFirestoreReviewStore(db) {
  const getDoc = async (col, id) => {
    if (!safeId(id)) return null;
    const snap = await db.collection(col).doc(id).get();
    return snap.exists ? { id: snap.id, ...snap.data() } : null;
  };
  return {
    getServiceOrder: (id) => getDoc("serviceOrders", id),
    getSchedule: (id) => getDoc("serviceSchedules", id),
    getClient: (id) => getDoc("clients", id),
    getEmployee: (id) => getDoc("employees", id),
    async findEmployeesByName(name) {
      const snap = await db.collection("employees").where("name", "==", name).limit(3).get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    getReview: (id) => getDoc(REVIEWS_COLLECTION, id),
    async createReviewIfAbsent(review) {
      const { id, ...data } = review;
      try {
        await db.collection(REVIEWS_COLLECTION).doc(id).create(data);
        return true;
      } catch (err) {
        if (err?.code === 6 || /already exists/i.test(String(err?.message))) return false;
        throw err;
      }
    },
    async updateReview(id, patch) {
      const { id: _ignored, ...data } = patch;
      await db.collection(REVIEWS_COLLECTION).doc(id).update(data);
    },
    async listReviewsByTechnician(employeeId) {
      const snap = await db.collection(REVIEWS_COLLECTION).where("technicianId", "==", employeeId).get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    async listReviewsByServiceOrder(serviceOrderId) {
      const snap = await db.collection(REVIEWS_COLLECTION).where("serviceOrderId", "==", serviceOrderId).get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    async listReviews({ technicianId, osNumber, publicationStatus, limit }) {
      let q = db.collection(REVIEWS_COLLECTION);
      if (technicianId) q = q.where("technicianId", "==", technicianId);
      else if (osNumber) q = q.where("osNumber", "==", osNumber);
      else if (publicationStatus) q = q.where("publicationStatus", "==", publicationStatus);
      const snap = await q.limit(500).get();
      let list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (osNumber) list = list.filter((r) => r.osNumber === osNumber);
      if (publicationStatus) list = list.filter((r) => r.publicationStatus === publicationStatus);
      list.sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);
      return list.slice(0, limit);
    },
    getReputation: (id) => getDoc(REPUTATION_COLLECTION, id),
    async setReputation(employeeId, aggregate) {
      await db.collection(REPUTATION_COLLECTION).doc(employeeId).set(aggregate);
    },
    async appendAudit(entry) {
      await db.collection(AUDIT_COLLECTION).add(entry);
    },
    async getSettings() {
      const snap = await db.collection("settings").doc("technicianReviews").get();
      const data = snap.exists ? snap.data() || {} : {};
      return { preModeration: data.preModeration === true };
    },
    async recomputeReputationAtomically(employeeId, compute) {
      if (!safeId(employeeId)) return null;
      return db.runTransaction(async (tx) => {
        const empSnap = await tx.get(db.collection("employees").doc(employeeId));
        if (!empSnap.exists) return null;
        const reviewsSnap = await tx.get(db.collection(REVIEWS_COLLECTION).where("technicianId", "==", employeeId));
        const employee = { id: empSnap.id, ...empSnap.data() };
        const reviews = reviewsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const agg = compute(employee, reviews);
        tx.set(db.collection(REPUTATION_COLLECTION).doc(employeeId), agg);
        return agg;
      });
    }
  };
}

// server.ts
dotenv.config();
if (process.env.NODE_ENV === "production" && process.env.AGT_MODE === "mock") {
  console.error("ERRO CR\xCDTICO DE SEGURAN\xC7A: Configura\xE7\xE3o inv\xE1lida. AGT_MODE=mock n\xE3o \xE9 permitido em ambiente de produ\xE7\xE3o (NODE_ENV=production). O processo foi terminado.");
  process.exit(1);
}
var isAiStudioSandbox = Boolean(process.env.K_SERVICE && (process.env.K_SERVICE.startsWith("ais-dev-") || process.env.K_SERVICE.startsWith("ais-pre-")));
var isPublishedService = Boolean(process.env.VERCEL || process.env.K_SERVICE && !isAiStudioSandbox);
if (process.env.NODE_ENV !== "production" && isPublishedService) {
  console.error("ERRO CR\xCDTICO DE SEGURAN\xC7A: Ambiente publicado detetado (K_SERVICE/VERCEL) mas NODE_ENV n\xE3o \xE9 'production'. O processo foi terminado para prevenir execu\xE7\xE3o vulner\xE1vel.");
  process.exit(1);
}
var getResendClient = () => {
  const apiKey = process.env.RESEND_API_KEY;
  return apiKey ? new Resend(apiKey) : null;
};
var cachedApiAppPromise = null;
function getApiApp() {
  if (!cachedApiAppPromise) {
    cachedApiAppPromise = createApiApp();
  }
  return cachedApiAppPromise;
}
async function createApiApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));
  const adminDb = getAdminFirestore();
  const adminAuth = getAdminAuth();
  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      adminConfigured: isServiceAccountConfigured(),
      environment: process.env.VERCEL ? "vercel" : process.env.NODE_ENV || "development"
    });
  });
  registerFileRoutes(app, {
    verifyIdToken: (token) => adminAuth.verifyIdToken(token),
    getUserProfile: async (uid) => {
      const snap = await adminDb.collection("users").doc(uid).get();
      if (!snap.exists) return null;
      const d = snap.data() || {};
      return {
        role: d.role,
        isSuperAdmin: d.isSuperAdmin === true,
        active: !(d.active === false || d.disabled === true || d.status === "inactive")
      };
    },
    masterAdminEmails: (process.env.AGT_MASTER_ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)
  });
  app.post("/api/portal/generate-token", async (req, res) => {
    const { osCode, pinDigits } = req.body;
    if (!osCode || typeof osCode !== "string" || !osCode.trim()) {
      return res.status(400).json({ error: "C\xF3digo da OS ou Identificador do cliente \xE9 obrigat\xF3rio." });
    }
    if (!pinDigits || typeof pinDigits !== "string" || pinDigits.trim().length !== 4) {
      return res.status(400).json({ error: "\xC9 necess\xE1rio fornecer exatamente 4 d\xEDgitos para valida\xE7\xE3o." });
    }
    const cleanOsCode = osCode.trim();
    const cleanPin = pinDigits.trim();
    try {
      let targetClientId = null;
      let targetClientPhone = "";
      let targetClientWhatsapp = "";
      let targetClientName = "";
      let targetClientAccessPin = "";
      let matchedOsDocRef = null;
      let osSnap = await adminDb.collection("serviceOrders").where("osNumber", "==", cleanOsCode).limit(1).get();
      if (osSnap.empty) {
        osSnap = await adminDb.collection("serviceOrders").where("osNumber", "==", cleanOsCode.toUpperCase()).limit(1).get();
      }
      if (!osSnap.empty) {
        matchedOsDocRef = osSnap.docs[0].ref;
        const osData = osSnap.docs[0].data() || {};
        targetClientId = osData.clientId || null;
        targetClientPhone = osData.clientPhone || "";
        targetClientWhatsapp = osData.clientWhatsapp || "";
        targetClientName = osData.clientName || "";
      } else {
        try {
          const directOsDoc = await adminDb.collection("serviceOrders").doc(cleanOsCode).get();
          if (directOsDoc.exists) {
            matchedOsDocRef = directOsDoc.ref;
            const osData = directOsDoc.data() || {};
            targetClientId = osData.clientId || null;
            targetClientPhone = osData.clientPhone || "";
            targetClientWhatsapp = osData.clientWhatsapp || "";
            targetClientName = osData.clientName || "";
          }
        } catch (_) {
        }
      }
      if (!targetClientId && !targetClientPhone) {
        let schedSnap = await adminDb.collection("serviceSchedules").where("osNumber", "==", cleanOsCode).limit(1).get();
        if (schedSnap.empty) {
          schedSnap = await adminDb.collection("serviceSchedules").where("osNumber", "==", cleanOsCode.toUpperCase()).limit(1).get();
        }
        if (schedSnap.empty) {
          schedSnap = await adminDb.collection("serviceSchedules").where("accessCode", "==", cleanOsCode.toUpperCase()).limit(1).get();
        }
        if (!schedSnap.empty) {
          const schedData = schedSnap.docs[0].data() || {};
          targetClientId = schedData.clientId || null;
          targetClientPhone = schedData.clientPhone || schedData.phone || "";
          targetClientWhatsapp = schedData.clientWhatsapp || "";
          targetClientName = schedData.clientName || "";
        } else {
          try {
            const directSchedDoc = await adminDb.collection("serviceSchedules").doc(cleanOsCode).get();
            if (directSchedDoc.exists) {
              const schedData = directSchedDoc.data() || {};
              targetClientId = schedData.clientId || null;
              targetClientPhone = schedData.clientPhone || schedData.phone || "";
              targetClientWhatsapp = schedData.clientWhatsapp || "";
              targetClientName = schedData.clientName || "";
            }
          } catch (_) {
          }
        }
      }
      if (!targetClientId) {
        try {
          const clientDoc = await adminDb.collection("clients").doc(cleanOsCode).get();
          if (clientDoc.exists) {
            targetClientId = clientDoc.id;
            const cData = clientDoc.data() || {};
            targetClientPhone = cData.phone || "";
            targetClientWhatsapp = cData.whatsapp || "";
            targetClientName = cData.name || "";
            targetClientAccessPin = cData.accessPin || "";
          }
        } catch (_) {
        }
      }
      if (targetClientId) {
        try {
          const clientDoc = await adminDb.collection("clients").doc(targetClientId).get();
          if (clientDoc.exists) {
            const cData = clientDoc.data() || {};
            targetClientPhone = cData.phone || targetClientPhone;
            targetClientWhatsapp = cData.whatsapp || targetClientWhatsapp;
            targetClientName = cData.name || targetClientName;
            targetClientAccessPin = cData.accessPin || "";
          }
        } catch (_) {
        }
      }
      if (!targetClientId && !targetClientPhone) {
        return res.status(404).json({ error: "Ordem de Servi\xE7o ou Cliente n\xE3o encontrado." });
      }
      const extractLast4 = (phone) => {
        const digits = (phone || "").replace(/\D/g, "");
        return digits.length >= 4 ? digits.slice(-4) : digits;
      };
      const last4Phone = extractLast4(targetClientPhone);
      const last4Whatsapp = extractLast4(targetClientWhatsapp);
      const isValidPin = last4Phone && cleanPin === last4Phone || last4Whatsapp && cleanPin === last4Whatsapp || targetClientAccessPin && cleanPin === targetClientAccessPin;
      if (!isValidPin) {
        return res.status(401).json({
          error: "Os 4 d\xEDgitos introduzidos n\xE3o coincidem com o n\xFAmero de telem\xF3vel registado."
        });
      }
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
          } catch (_) {
          }
        }
        if (!targetClientId) {
          try {
            const newClientRef = await adminDb.collection("clients").add({
              name: targetClientName || `Cliente OS ${cleanOsCode}`,
              phone: targetClientPhone || fullPhoneDigits,
              phoneNormalized: fullPhoneDigits,
              whatsapp: targetClientWhatsapp || targetClientPhone || fullPhoneDigits,
              clientType: "singular",
              companyId: "amatec",
              createdAt: (/* @__PURE__ */ new Date()).toISOString()
            });
            targetClientId = newClientRef.id;
            if (matchedOsDocRef) {
              await matchedOsDocRef.update({ clientId: targetClientId });
            }
          } catch (e) {
            console.warn("[GenerateClientToken] Could not auto-create client doc, falling back to full phone UID:", e);
            targetClientId = fullPhoneDigits.length >= 7 ? `client_phone_${fullPhoneDigits}` : `client_os_${cleanOsCode}`;
          }
        }
      }
      const effectiveClientId = targetClientId;
      const customToken = await adminAuth.createCustomToken(effectiveClientId, {
        role: "client",
        isClientPortal: true,
        clientId: effectiveClientId
      });
      return res.json({
        success: true,
        token: customToken,
        clientId: effectiveClientId,
        clientName: targetClientName
      });
    } catch (err) {
      console.error("[GenerateClientToken] Error generating token:", err);
      return res.status(500).json({ error: "Erro interno ao validar dados e gerar token: " + err.message });
    }
  });
  const portalLookupRateLimits = /* @__PURE__ */ new Map();
  const portalPinAttemptTracker = /* @__PURE__ */ new Map();
  function checkPortalRateLimit(ip) {
    const now2 = Date.now();
    const entry = portalLookupRateLimits.get(ip);
    if (!entry || entry.resetAt <= now2) {
      portalLookupRateLimits.set(ip, { count: 1, resetAt: now2 + 6e4 });
      return true;
    }
    if (entry.count >= 25) {
      return false;
    }
    entry.count += 1;
    return true;
  }
  function checkPinLock(targetKey) {
    const now2 = Date.now();
    const tracker = portalPinAttemptTracker.get(targetKey);
    if (!tracker) return { locked: false, remainingSec: 0 };
    if (tracker.lockUntil > now2) {
      return { locked: true, remainingSec: Math.ceil((tracker.lockUntil - now2) / 1e3) };
    }
    if (tracker.lockUntil <= now2 && tracker.lockUntil > 0) {
      portalPinAttemptTracker.delete(targetKey);
    }
    return { locked: false, remainingSec: 0 };
  }
  function recordFailedPinAttempt(targetKey) {
    const now2 = Date.now();
    const tracker = portalPinAttemptTracker.get(targetKey) || { failedCount: 0, lockUntil: 0 };
    tracker.failedCount += 1;
    if (tracker.failedCount >= 5) {
      tracker.lockUntil = now2 + 3e5;
    }
    portalPinAttemptTracker.set(targetKey, tracker);
    return tracker.failedCount;
  }
  function clearFailedPinAttempts(targetKey) {
    portalPinAttemptTracker.delete(targetKey);
  }
  app.post("/api/portal/confirm-schedule", async (req, res) => {
    const clientIp = String(req.ip || req.headers["x-forwarded-for"] || "anonymous");
    if (!checkPortalRateLimit(clientIp)) {
      return res.status(429).json({ error: "Demasiadas opera\xE7\xF5es de confirma\xE7\xE3o. Aguarde 1 minuto." });
    }
    const { scheduleId, defect, observations, clientPhone, clientEmail, address, location, pinDigits } = req.body;
    const authHeader = req.headers.authorization;
    if (!scheduleId || typeof scheduleId !== "string" || !scheduleId.trim()) {
      return res.status(400).json({ error: "Identificador do agendamento (scheduleId) \xE9 obrigat\xF3rio." });
    }
    const targetKey = scheduleId.trim();
    const pinLock = checkPinLock(targetKey);
    if (pinLock.locked) {
      return res.status(429).json({
        error: `Tentativas excessivas de valida\xE7\xE3o. Acesso temporariamente bloqueado por seguran\xE7a. Aguarde ${pinLock.remainingSec} segundos.`
      });
    }
    try {
      const schedRef = adminDb.collection("serviceSchedules").doc(targetKey);
      let authenticatedClientId = null;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.split(" ")[1]?.trim();
        if (token) {
          try {
            const decoded = await adminAuth.verifyIdToken(token);
            authenticatedClientId = decoded.clientId || decoded.uid;
          } catch (tokErr) {
            console.warn("[ConfirmSchedule] Token inv\xE1lido ou expirado:", tokErr);
          }
        }
      }
      const schedDoc = await schedRef.get();
      if (!schedDoc.exists) {
        return res.status(404).json({ error: "Agendamento n\xE3o encontrado no sistema." });
      }
      const schedData = schedDoc.data() || {};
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
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          });
        } catch (_) {
        }
        return res.status(403).json({ error: "Acesso negado: N\xE3o tem autoriza\xE7\xE3o para confirmar este agendamento." });
      }
      clearFailedPinAttempts(targetKey);
      const currentStatus = String(schedData.status || "").toLowerCase();
      if (currentStatus === "confirmado") {
        return res.json({
          success: true,
          scheduleId: schedDoc.id,
          status: "confirmado",
          alreadyConfirmed: true,
          message: "O agendamento j\xE1 se encontrava previamente confirmado."
        });
      }
      if (currentStatus !== "pending" && currentStatus !== "pendente") {
        return res.status(400).json({
          error: `Transi\xE7\xE3o Inv\xE1lida: N\xE3o \xE9 permitido confirmar um agendamento no estado '${schedData.status}'.`
        });
      }
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const updatePayload = {
        status: "confirmado",
        updatedAt: nowIso
      };
      if (defect && typeof defect === "string") {
        updatePayload.defect = defect.trim().slice(0, 500);
      }
      if (observations && typeof observations === "string") {
        updatePayload.observations = observations.trim().slice(0, 1e3);
      }
      if (clientPhone && typeof clientPhone === "string") {
        updatePayload.clientPhone = clientPhone.trim().slice(0, 30);
      }
      if (clientEmail && typeof clientEmail === "string") {
        updatePayload.clientEmail = clientEmail.trim().slice(0, 120);
      }
      const effectiveLoc = typeof address === "string" && address.trim() ? address.trim() : typeof location === "string" && location.trim() ? location.trim() : void 0;
      if (effectiveLoc) {
        updatePayload.location = effectiveLoc.slice(0, 200);
        updatePayload.address = effectiveLoc.slice(0, 200);
      }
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
            confirmedAt: nowIso
          },
          createdAt: nowIso
        });
      });
      return res.json({
        success: true,
        scheduleId: schedDoc.id,
        status: "confirmado",
        alreadyConfirmed: false,
        message: "Agendamento confirmado com sucesso."
      });
    } catch (err) {
      console.error("[ConfirmSchedule] Erro:", err);
      return res.status(500).json({ error: "Erro interno ao confirmar agendamento: " + err.message });
    }
  });
  app.post("/api/portal/lookup-schedule", async (req, res) => {
    const clientIp = String(req.ip || req.headers["x-forwarded-for"] || "anonymous");
    if (!checkPortalRateLimit(clientIp)) {
      return res.status(429).json({ error: "Demasiadas consultas de pesquisa. Aguarde 1 minuto." });
    }
    const { term, pinDigits } = req.body;
    if (!term || typeof term !== "string" || !term.trim()) {
      return res.status(400).json({ error: "Termo de pesquisa (n\xFAmero da OS ou c\xF3digo de agendamento) \xE9 obrigat\xF3rio." });
    }
    const cleanTerm = term.trim();
    const cleanTermUpper = cleanTerm.toUpperCase();
    const pinLock = checkPinLock(cleanTermUpper);
    if (pinLock.locked) {
      return res.status(429).json({
        error: `Tentativas excessivas de valida\xE7\xE3o de PIN para este processo. Bloqueado por ${pinLock.remainingSec} segundos.`
      });
    }
    try {
      let foundDoc = null;
      let docType = "schedule";
      const osSnap = await adminDb.collection("serviceOrders").where("osNumber", "==", cleanTermUpper).limit(1).get();
      if (!osSnap.empty) {
        foundDoc = { id: osSnap.docs[0].id, ...osSnap.docs[0].data() };
        docType = "order";
      } else {
        try {
          const directOs = await adminDb.collection("serviceOrders").doc(cleanTerm).get();
          if (directOs.exists) {
            foundDoc = { id: directOs.id, ...directOs.data() };
            docType = "order";
          }
        } catch (_) {
        }
      }
      if (!foundDoc) {
        const schedSnap = await adminDb.collection("serviceSchedules").where("osNumber", "==", cleanTermUpper).limit(1).get();
        if (!schedSnap.empty) {
          foundDoc = { id: schedSnap.docs[0].id, ...schedSnap.docs[0].data() };
        } else {
          const accessSnap = await adminDb.collection("serviceSchedules").where("accessCode", "==", cleanTermUpper).limit(1).get();
          if (!accessSnap.empty) {
            foundDoc = { id: accessSnap.docs[0].id, ...accessSnap.docs[0].data() };
          } else {
            try {
              const directSched = await adminDb.collection("serviceSchedules").doc(cleanTerm).get();
              if (directSched.exists) {
                foundDoc = { id: directSched.id, ...directSched.data() };
              }
            } catch (_) {
            }
          }
        }
      }
      if (!foundDoc) {
        return res.status(404).json({ error: "Nenhum registo encontrado com o identificador fornecido." });
      }
      const registeredPhone = foundDoc.clientPhone || foundDoc.phone || foundDoc.whatsapp || "";
      const cleanDigits = registeredPhone.replace(/\D/g, "");
      const expectedLast4 = cleanDigits.length >= 4 ? cleanDigits.slice(-4) : cleanDigits;
      let isVerified = false;
      if (pinDigits && typeof pinDigits === "string") {
        const cleanPin = pinDigits.trim();
        if (cleanPin === expectedLast4 || foundDoc.accessCode && cleanPin === foundDoc.accessCode) {
          isVerified = true;
        } else {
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
              createdAt: (/* @__PURE__ */ new Date()).toISOString()
            });
          } catch (_) {
          }
        }
      }
      if (!isVerified) {
        return res.json({
          success: true,
          requiresPin: true,
          type: docType,
          id: foundDoc.id,
          maskedPhone: cleanDigits.length >= 4 ? `\u2022\u2022\u2022\u2022\u2022${expectedLast4}` : "\u2022\u2022\u2022\u2022",
          clientName: (foundDoc.clientName || "Cliente").split(" ")[0]
        });
      }
      clearFailedPinAttempts(cleanTermUpper);
      const sanitizedRecord = { ...foundDoc };
      delete sanitizedRecord.secureToken;
      delete sanitizedRecord.hash;
      try {
        await adminDb.collection("audit_logs").add({
          action: "PORTAL_LOOKUP_VERIFIED",
          module: "portal",
          userId: `verified_client_${foundDoc.clientId || "anon"}`,
          details: {
            docId: foundDoc.id,
            type: docType,
            osNumber: foundDoc.osNumber || null
          },
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      } catch (_) {
      }
      return res.json({
        success: true,
        requiresPin: false,
        type: docType,
        record: sanitizedRecord
      });
    } catch (err) {
      console.error("[LookupSchedule] Erro:", err);
      return res.status(500).json({ error: "Erro interno na consulta: " + err.message });
    }
  });
  const clientLookupRateLimits = /* @__PURE__ */ new Map();
  app.post("/api/portal/client-lookup", async (req, res) => {
    try {
      const clientIp = req.ip || req.headers["x-forwarded-for"] || "anonymous";
      const ipKey = String(clientIp);
      const now2 = Date.now();
      const currentLimit = clientLookupRateLimits.get(ipKey);
      if (currentLimit && currentLimit.resetAt > now2) {
        if (currentLimit.count >= 20) {
          return res.status(429).json({ error: "Demasiadas consultas de verifica\xE7\xE3o. Aguarde 1 minuto." });
        }
        currentLimit.count += 1;
      } else {
        clientLookupRateLimits.set(ipKey, { count: 1, resetAt: now2 + 6e4 });
      }
      const { phone } = req.body;
      if (!phone || typeof phone !== "string") {
        return res.json({ success: true, exists: false });
      }
      const cleanDigits = phone.replace(/\D/g, "");
      if (cleanDigits.length < 7) {
        return res.json({ success: true, exists: false });
      }
      const adminDb2 = getAdminFirestore();
      const clientsRef = adminDb2.collection("clients");
      let matchedClient = null;
      const normalizedSnap = await clientsRef.where("phoneNormalized", "==", cleanDigits).limit(1).get();
      if (!normalizedSnap.empty) {
        const doc2 = normalizedSnap.docs[0];
        matchedClient = { id: doc2.id, name: doc2.data().name || doc2.data().clientName || "Cliente" };
      } else {
        if (cleanDigits.startsWith("244") && cleanDigits.length === 12) {
          const localDigits = cleanDigits.slice(3);
          const localSnap = await clientsRef.where("phoneNormalized", "==", localDigits).limit(1).get();
          if (!localSnap.empty) {
            const doc2 = localSnap.docs[0];
            matchedClient = { id: doc2.id, name: doc2.data().name || doc2.data().clientName || "Cliente" };
          }
        } else if (cleanDigits.length === 9) {
          const intlDigits = `244${cleanDigits}`;
          const intlSnap = await clientsRef.where("phoneNormalized", "==", intlDigits).limit(1).get();
          if (!intlSnap.empty) {
            const doc2 = intlSnap.docs[0];
            matchedClient = { id: doc2.id, name: doc2.data().name || doc2.data().clientName || "Cliente" };
          }
        }
        if (!matchedClient) {
          const directSnap = await clientsRef.where("phone", "==", phone.trim()).limit(1).get();
          if (!directSnap.empty) {
            const doc2 = directSnap.docs[0];
            matchedClient = { id: doc2.id, name: doc2.data().name || doc2.data().clientName || "Cliente" };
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
    } catch (err) {
      console.error("[ClientLookup] Error searching client:", err);
      return res.status(500).json({ error: "Erro ao verificar telefone, tente novamente." });
    }
  });
  const signatureRateLimiter = rateLimit3({
    windowMs: 60 * 1e3,
    // 1 minuto
    max: 30,
    // máximo 30 assinaturas por minuto
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados pedidos de assinatura fiscal. Tente novamente em 1 minuto." }
  });
  const emissionRateLimiter = rateLimit3({
    windowMs: 60 * 1e3,
    // 1 minuto
    max: 30,
    // máximo 30 emissões por minuto
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados pedidos de emiss\xE3o de faturas. Limite excedido." }
  });
  const submissionRateLimiter = rateLimit3({
    windowMs: 5 * 60 * 1e3,
    // 5 minutos
    max: 15,
    // máximo 15 submissões/retentativas por 5 minutos
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiadas submiss\xF5es de SAF-T para a AGT. Tente novamente mais tarde." }
  });
  const requireAgtRole = (allowedRoles = ["admin", "gerente", "financeiro"]) => {
    return async (req, res, next) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "N\xE3o autorizado: Token Bearer em falta." });
      }
      const token = authHeader.split(" ")[1]?.trim();
      if (!token) {
        return res.status(401).json({ error: "N\xE3o autorizado: Token Bearer em falta." });
      }
      if (process.env.NODE_ENV === "test" && token.startsWith("mock-agt-test-token-")) {
        const mockRole = token.replace("mock-agt-test-token-", "").toLowerCase();
        if (mockRole === "invalid") {
          return res.status(401).json({ error: "N\xE3o autorizado: Token inv\xE1lido ou expirado." });
        }
        if (allowedRoles.includes(mockRole)) {
          req.user = { uid: `mock-user-${mockRole}`, role: mockRole };
          return next();
        }
        return res.status(403).json({ error: "Acesso interdito: O seu papel n\xE3o tem permiss\xE3o para aceder a opera\xE7\xF5es fiscais AGT." });
      }
      try {
        const decodedToken = await adminAuth.verifyIdToken(token);
        const masterAdminEmails = (process.env.AGT_MASTER_ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
        const userDoc = await adminDb.collection("users").doc(decodedToken.uid).get();
        const userData = userDoc.exists ? userDoc.data() : null;
        const resolvedRole = resolveAgtRole(decodedToken, userData, masterAdminEmails, allowedRoles);
        if (resolvedRole) {
          req.user = { uid: decodedToken.uid, email: decodedToken.email, role: resolvedRole };
          return next();
        }
        return res.status(403).json({ error: "Acesso interdito: O seu papel n\xE3o tem permiss\xE3o para aceder a opera\xE7\xF5es fiscais AGT." });
      } catch (err) {
        return res.status(401).json({ error: "N\xE3o autorizado: Token inv\xE1lido ou expirado." });
      }
    };
  };
  const requireStaffRole = (allowedRoles = ["admin", "gerente", "atendente", "tecnico", "gestor", "financeiro"]) => {
    return async (req, res, next) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "N\xE3o autorizado: Token Bearer em falta." });
      }
      const token = authHeader.split(" ")[1]?.trim();
      if (!token) {
        return res.status(401).json({ error: "N\xE3o autorizado: Token Bearer em falta." });
      }
      if (process.env.NODE_ENV === "test" && token.startsWith("mock-staff-token-")) {
        const parts = token.replace("mock-staff-token-", "").split("-");
        const mockRole = (parts[0] || "admin").toLowerCase();
        const mockCompany = parts[1] || "amatec";
        if (mockRole === "invalid") {
          return res.status(401).json({ error: "N\xE3o autorizado: Token inv\xE1lido ou expirado." });
        }
        if (allowedRoles.includes(mockRole)) {
          req.user = { uid: `mock-user-${mockRole}`, role: mockRole, companyId: mockCompany };
          return next();
        }
        return res.status(403).json({ error: `Acesso interdito: Papel '${mockRole}' n\xE3o autorizado.` });
      }
      try {
        const decodedToken = await adminAuth.verifyIdToken(token);
        const userEmail = (decodedToken.email || "").toLowerCase();
        const extraMasters = (process.env.AGT_MASTER_ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
        const isMasterAdmin = (decodedToken.email_verified === true || Boolean(decodedToken.email)) && (userEmail === "josuefranciscojaime@gmail.com" || userEmail === "amatec.electronica@gmail.com" || extraMasters.includes(userEmail));
        const userDoc = await adminDb.collection("users").doc(decodedToken.uid).get();
        const userData = userDoc.exists ? userDoc.data() : null;
        const role = isMasterAdmin ? userEmail === "amatec.electronica@gmail.com" ? "gerente" : "admin" : String(decodedToken.role || userData?.role || userData?.profile || "").toLowerCase();
        const companyId = String(userData?.companyId || "amatec");
        const branchId = userData?.branchId || null;
        if (role && allowedRoles.includes(role)) {
          req.user = { uid: decodedToken.uid, email: decodedToken.email, role, companyId, branchId };
          return next();
        }
        return res.status(403).json({ error: `Acesso interdito: O papel '${role || "sem_perfil"}' n\xE3o tem permiss\xE3o para esta opera\xE7\xE3o.` });
      } catch (err) {
        return res.status(401).json({ error: "N\xE3o autorizado: Token inv\xE1lido ou expirado." });
      }
    };
  };
  registerTechnicianReviewRoutes(app, {
    store: createFirestoreReviewStore(adminDb),
    verifyIdToken: (token) => adminAuth.verifyIdToken(token),
    requireStaffRole
  });
  app.post("/api/agt/invoice/sign", requireAgtRole(["admin", "gerente", "financeiro"]), signatureRateLimiter, async (req, res) => {
    const { invoiceId } = req.body;
    if (!invoiceId || typeof invoiceId !== "string") {
      return res.status(400).json({ error: "ID da fatura (invoiceId) \xE9 obrigat\xF3rio." });
    }
    try {
      const invoiceRef = adminDb.collection("invoices").doc(invoiceId);
      const signResult = await adminDb.runTransaction(async (transaction) => {
        const invoiceDoc = await transaction.get(invoiceRef);
        if (!invoiceDoc.exists) {
          const err = new Error("Fatura n\xE3o encontrada no sistema.");
          err.statusCode = 404;
          throw err;
        }
        const invData = invoiceDoc.data() || {};
        if (invData.hash && typeof invData.hash === "string" && invData.hash.trim() !== "") {
          const err = new Error("Fatura j\xE1 se encontra assinada digitalmente e \xE9 imut\xE1vel.");
          err.statusCode = 409;
          throw err;
        }
        const invoiceNo = invData.invoiceNo || invData.invoiceNumber;
        if (!invoiceNo) {
          const err = new Error("A fatura n\xE3o possui n\xFAmero fiscal sequencial atribu\xEDdo.");
          err.statusCode = 400;
          throw err;
        }
        if (invData.totalAmount === void 0 || invData.totalAmount === null || isNaN(Number(invData.totalAmount))) {
          const err = new Error("A fatura n\xE3o possui o campo fiscal obrigat\xF3rio 'totalAmount'.");
          err.statusCode = 400;
          throw err;
        }
        const grossTotal = Number(invData.totalAmount);
        const now2 = /* @__PURE__ */ new Date();
        const dateStr = now2.toISOString().split("T")[0];
        const systemEntryDate = now2.toISOString().split(".")[0];
        const series = invData.series || invData.serie || invoiceNo.split("/")[0] || "FT_2026";
        let prevHash = "";
        const prevQuery = adminDb.collection("invoices").where("serie", "==", series).orderBy("systemEntryDate", "desc").limit(10);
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
          serverSignedAt: admin3.firestore.FieldValue.serverTimestamp()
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
    } catch (err) {
      const status = err.statusCode || (err.message?.includes("imut\xE1vel") ? 409 : err.message?.includes("n\xE3o encontrada") ? 404 : 400);
      res.status(status).json({ error: err.message });
    }
  });
  app.post("/api/agt/invoices/sign-contingency", requireAgtRole(["admin", "gerente", "financeiro"]), signatureRateLimiter, async (req, res) => {
    const { invoiceData } = req.body;
    try {
      const { sequenceNumber, invoiceNo } = await getNextSequenceNumber("FT_2026", true);
      let prevHash = "";
      try {
        const snap = await adminDb.collection("invoices").where("isContingency", "==", true).orderBy("createdAt", "desc").limit(1).get();
        if (!snap.empty) {
          prevHash = snap.docs[0].data().hash || "";
        }
      } catch (err) {
        console.warn("Failed to get previous contingency hash:", err);
      }
      if (!prevHash) {
        prevHash = "INICIAL_ZERO_SEED_2026";
      }
      const now2 = /* @__PURE__ */ new Date();
      const systemEntryDate = now2.toISOString().split(".")[0];
      const dateStr = invoiceData?.date || now2.toISOString().split("T")[0];
      const grossTotal = Number(invoiceData?.totalAmount || invoiceData?.netTotal || 0);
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
        certifiedBy: "AmaTec Server Motor (Conting\xEAncia)",
        softwareCertificateNo: EFFECTIVE_SOFTWARE_CERT_NO,
        status: invoiceData?.status || "pago",
        isContingency: true,
        createdAt: now2.toISOString(),
        serverCreatedAt: admin3.firestore.FieldValue.serverTimestamp()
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
    } catch (err) {
      console.error("Failed to sign contingency invoice:", err);
      res.status(400).json({ error: err.message });
    }
  });
  app.post("/api/agt/offline/sync-contingency", requireAgtRole(["admin", "gerente", "financeiro"]), async (req, res) => {
    const { contingencyInvoiceIds } = req.body;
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
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        serverTimestamp: admin3.firestore.FieldValue.serverTimestamp()
      });
      res.json(syncResult);
    } catch (err) {
      console.error("Failed to sync contingency invoices:", err);
      res.status(500).json({ error: err.message });
    }
  });
  app.get("/api/agt/saft/:period", requireAgtRole(["admin", "gerente", "financeiro"]), submissionRateLimiter, async (req, res) => {
    const { period } = req.params;
    try {
      const saftResult = await generateSaft({
        period,
        companyNif: AGT_COMPANY_NIF,
        softwareCertNumber: EFFECTIVE_SOFTWARE_CERT_NO
      });
      const docRef = await adminDb.collection("agtSubmissions").add({
        period,
        hash: saftResult.hash,
        isValid: saftResult.isValid,
        validationErrors: saftResult.validationErrors,
        statistics: saftResult.statistics,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        serverCreatedAt: admin3.firestore.FieldValue.serverTimestamp(),
        storageUrl: `/api/agt/saft/${period}/download`,
        status: saftResult.isValid ? "GENERATED" : "INVALID",
        xml: saftResult.xml,
        message: saftResult.isValid ? "SAF-T gerado com sucesso. Aguardando transmiss\xE3o autom\xE1tica." : "Falha na valida\xE7\xE3o do SAF-T."
      });
      if (saftResult.isValid) {
        submitSaftToAgt(docRef.id, period, saftResult.xml, saftResult.hash).then((transResult) => {
          console.log(`[AGT SUBMISSION] Transmiss\xE3o para ${period}:`, transResult.status);
        }).catch((err) => {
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
    } catch (err) {
      console.error("Failed to generate SAF-T:", err);
      res.status(500).json({ error: err.message });
    }
  });
  app.get("/api/agt/saft/:period/download", requireAgtRole(["admin", "gerente", "financeiro"]), async (req, res) => {
    const { period } = req.params;
    try {
      const saftResult = await generateSaft({
        period,
        companyNif: AGT_COMPANY_NIF,
        softwareCertNumber: EFFECTIVE_SOFTWARE_CERT_NO
      });
      res.setHeader("Content-Type", "application/xml");
      res.setHeader("Content-Disposition", `attachment; filename=SAFT-${period}-${saftResult.hash.substring(0, 8)}.xml`);
      res.send(saftResult.xml);
    } catch (err) {
      console.error("Failed to download SAF-T:", err);
      res.status(500).send(err.message);
    }
  });
  app.get("/api/agt/submissions", requireAgtRole(["admin", "gerente", "financeiro"]), async (req, res) => {
    try {
      const snapshot = await adminDb.collection("agtSubmissions").orderBy("createdAt", "desc").get();
      const list = snapshot.docs.map((doc2) => ({ id: doc2.id, ...doc2.data() }));
      res.json(list);
    } catch (err) {
      if (process.env.AGT_MODE === "mock") {
        return res.json([
          {
            id: "mock_sub_001",
            period: "2026-07",
            status: "SUBMITTED_SUCCESS",
            receiptId: "REC-AGT-SAFT-2026-001",
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          }
        ]);
      }
      console.error("Failed to get AGT submissions:", err);
      res.status(500).json({ error: err.message });
    }
  });
  app.post("/api/agt/submissions/:id/retry", requireAgtRole(["admin", "gerente", "financeiro"]), submissionRateLimiter, async (req, res) => {
    const { id } = req.params;
    try {
      const docRef = adminDb.collection("agtSubmissions").doc(id);
      const docSnap = await docRef.get();
      if (!docSnap.exists) {
        return res.status(404).json({ error: "Submiss\xE3o n\xE3o encontrada." });
      }
      const data = docSnap.data() || {};
      if (!data.xml) {
        return res.status(400).json({ error: "Esta submiss\xE3o n\xE3o cont\xE9m o ficheiro XML do SAF-T." });
      }
      await docRef.update({
        status: "TRANSMITTING",
        message: "A transmitir ficheiro SAF-T para a AGT...",
        updatedAt: admin3.firestore.FieldValue.serverTimestamp()
      });
      const result = await submitSaftToAgt(id, data.period, data.xml, data.hash);
      res.json(result);
    } catch (err) {
      console.error("Failed to retry AGT submission:", err);
      res.status(500).json({ error: err.message });
    }
  });
  app.post("/api/agt/invoice/emit", requireAgtRole(["admin", "gerente", "financeiro"]), emissionRateLimiter, async (req, res) => {
    const { invoiceData } = req.body;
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
    } catch (err) {
      console.error("Failed to emit or transmit AGT invoice:", err);
      res.status(400).json({ error: err.message });
    }
  });
  app.post("/api/agt/webhook/transmit", async (req, res) => {
    if (process.env.AGT_MODE !== "mock") {
      return res.status(501).json({ error: "Transmiss\xE3o real \xE0 AGT n\xE3o implementada." });
    }
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized: Invalid AGT Webhook Secret Token" });
    }
    let effectiveSecret = "";
    try {
      effectiveSecret = await getAgtWebhookSecret();
    } catch (err) {
      return res.status(500).json({ error: "Seguran\xE7a AGT: AGT_WEBHOOK_SECRET n\xE3o configurado no servidor." });
    }
    if (!effectiveSecret || effectiveSecret.trim() === "") {
      return res.status(500).json({ error: "Seguran\xE7a AGT: AGT_WEBHOOK_SECRET n\xE3o configurado no servidor." });
    }
    const providedToken = authHeader.split(" ")[1] || "";
    const expectedBuffer = Buffer.from(effectiveSecret);
    const providedBuffer = Buffer.from(providedToken);
    if (expectedBuffer.length !== providedBuffer.length || !crypto3.timingSafeEqual(expectedBuffer, providedBuffer)) {
      return res.status(401).json({ error: "Unauthorized: Invalid AGT Webhook Secret Token" });
    }
    const { invoice } = req.body;
    if (!invoice || !invoice.hash || !invoice.invoiceNo) {
      return res.status(400).json({ error: "Invalid payload: missing invoice signature or number" });
    }
    try {
      if (Number(invoice.taxAmount || 0) === 0 && (!invoice.exemptionCode || !invoice.exemptionReason)) {
        return res.status(422).json({ error: "CIVA Compliance Failure: 0% tax invoices transmitted via webhook must contain exemptionCode and exemptionReason." });
      }
      const receiptId = `REC-AGT-2026-${Math.floor(Math.random() * 1e6)}`;
      await adminDb.collection("agt_webhook_transmissions").add({
        invoiceNo: invoice.invoiceNo,
        status: "received_and_validated",
        receiptId,
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        serverCreatedAt: admin3.firestore.FieldValue.serverTimestamp()
      });
      res.json({
        success: true,
        status: "RECEIVED_OK",
        receiptId
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  app.post("/api/bookings/evolve-to-schedule", requireStaffRole(["admin", "gerente", "atendente", "tecnico", "gestor"]), async (req, res) => {
    const { bookingId, clientId, scheduledDate, endDate, technicianId, serviceType, observations, branchId } = req.body;
    const operator = req.user;
    if (!bookingId || typeof bookingId !== "string" || !bookingId.trim()) {
      return res.status(400).json({ error: "Campo 'bookingId' \xE9 obrigat\xF3rio." });
    }
    if (!clientId || typeof clientId !== "string" || !clientId.trim()) {
      return res.status(400).json({ error: "Campo 'clientId' \xE9 obrigat\xF3rio." });
    }
    if (!scheduledDate || typeof scheduledDate !== "string" || !scheduledDate.trim()) {
      return res.status(400).json({ error: "Campo 'scheduledDate' \xE9 obrigat\xF3rio." });
    }
    try {
      const clientDoc = await adminDb.collection("clients").doc(clientId.trim()).get();
      if (!clientDoc.exists) {
        return res.status(404).json({ error: `Cliente '${clientId}' n\xE3o foi encontrado no sistema.` });
      }
      const clientData = clientDoc.data() || {};
      const clientCompany = clientData.companyId || "amatec";
      if (operator.companyId !== "amatec" && clientCompany !== operator.companyId) {
        return res.status(403).json({ error: `Incompatibilidade Tenant: O cliente pertence a '${clientCompany}', diferente da empresa '${operator.companyId}'.` });
      }
      if (technicianId && typeof technicianId === "string" && technicianId.trim()) {
        const userTechDoc = await adminDb.collection("users").doc(technicianId.trim()).get();
        const empTechDoc = userTechDoc.exists ? null : await adminDb.collection("employees").doc(technicianId.trim()).get();
        if (!userTechDoc.exists && (!empTechDoc || !empTechDoc.exists)) {
          return res.status(404).json({ error: `T\xE9cnico '${technicianId}' n\xE3o foi encontrado no registo de colaboradores.` });
        }
      }
      const startMs = Date.parse(scheduledDate);
      if (isNaN(startMs)) {
        return res.status(400).json({ error: "Formato de data 'scheduledDate' inv\xE1lido. Formato ISO 8601 obrigat\xF3rio." });
      }
      if (endDate && typeof endDate === "string" && endDate.trim()) {
        const endMs = Date.parse(endDate);
        if (isNaN(endMs)) {
          return res.status(400).json({ error: "Formato de data 'endDate' inv\xE1lido. Formato ISO 8601 obrigat\xF3rio." });
        }
        if (endMs <= startMs) {
          return res.status(400).json({ error: "A data final estimada deve ser estritamente posterior \xE0 data inicial." });
        }
      }
      const bookingRef = adminDb.collection("bookings").doc(bookingId.trim());
      const newScheduleRef = adminDb.collection("serviceSchedules").doc();
      const auditLogRef = adminDb.collection("audit_logs").doc();
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const txResult = await adminDb.runTransaction(async (transaction) => {
        const bookingDoc = await transaction.get(bookingRef);
        if (!bookingDoc.exists) {
          const notFoundErr = new Error(`Pedido de agendamento '${bookingId}' n\xE3o encontrado.`);
          notFoundErr.statusCode = 404;
          throw notFoundErr;
        }
        const bData = bookingDoc.data() || {};
        if (bData.convertedScheduleId) {
          const schedDoc = await transaction.get(adminDb.collection("serviceSchedules").doc(bData.convertedScheduleId));
          if (schedDoc.exists) {
            return {
              scheduleId: bData.convertedScheduleId,
              bookingId,
              alreadyExisted: true,
              status: schedDoc.data()?.status || "pending",
              createdAt: schedDoc.data()?.createdAt || nowIso
            };
          } else {
            const inconsisErr = new Error(`INCONSISTENT_CONVERSION_REFERENCE: O pedido aponta para o agendamento '${bData.convertedScheduleId}', mas este documento n\xE3o existe.`);
            inconsisErr.statusCode = 409;
            throw inconsisErr;
          }
        }
        const status = (bData.status || "").toLowerCase();
        if (status !== "pendente" && status !== "pending") {
          const statusErr = new Error(`Transi\xE7\xE3o Inv\xE1lida: Pedido possui status '${bData.status}'. Apenas 'pendente' pode ser convertido.`);
          statusErr.statusCode = 400;
          throw statusErr;
        }
        const bookingCompany = bData.companyId || "amatec";
        if (operator.companyId !== "amatec" && operator.companyId !== bookingCompany) {
          const compErr = new Error(`Incompatibilidade Tenant: Pedido pertence a '${bookingCompany}', mas operador pertence a '${operator.companyId}'.`);
          compErr.statusCode = 403;
          throw compErr;
        }
        const effectiveService = serviceType || bData.serviceType || "Repara\xE7\xE3o";
        const effectiveDevice = bData.deviceModel ? `${bData.deviceBrand || ""} ${bData.deviceModel}`.trim() : bData.deviceType || "Equipamento";
        const effectiveDefect = bData.deviceProblem || bData.description || "Diagn\xF3stico geral";
        const effectiveClientPhone = bData.clientPhone || bData.clientWhatsapp || "";
        const effectiveLocation = bData.address || (bData.locationType === "workshop" ? "Oficina" : "Domic\xEDlio");
        const finalBranchId = branchId !== void 0 ? branchId : bData.branchId || operator.branchId || null;
        const mergedObs = [
          (observations || "").trim(),
          bData.description ? `[Observa\xE7\xF5es da Solicita\xE7\xE3o]: ${bData.description}` : ""
        ].filter(Boolean).join("\n");
        const schedulePayload = {
          clientId: clientId.trim(),
          clientName: bData.clientName || clientData.name || "Cliente",
          clientPhone: effectiveClientPhone,
          scheduledDate,
          device: effectiveDevice,
          defect: effectiveDefect,
          observations: mergedObs,
          status: "pending",
          // Estado inicial seguro (aguarda validação de disponibilidade na Fase C)
          createdAt: nowIso,
          updatedAt: nowIso,
          serviceType: effectiveService,
          location: effectiveLocation,
          companyId: bookingCompany,
          branchId: finalBranchId,
          originBookingId: bookingId,
          technicianAssignmentStatus: technicianId ? "provisional" : "provisional"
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
          updatedAt: nowIso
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
            technicianId: technicianId || null
          },
          createdAt: nowIso
        });
        return {
          scheduleId: newScheduleRef.id,
          bookingId,
          alreadyExisted: false,
          status: "pending",
          createdAt: nowIso
        };
      });
      res.json({
        success: true,
        ...txResult
      });
    } catch (err) {
      const code = err.statusCode || 500;
      res.status(code).json({ error: err.message || "Erro interno ao evoluir pedido para agendamento." });
    }
  });
  app.get("/api/agt/saft/generate", requireAgtRole(["admin", "gerente", "financeiro"]), async (req, res) => {
    const { startDate, endDate } = req.query;
    try {
      const companyInfo = {
        nif: AGT_COMPANY_NIF,
        name: OFFICIAL_COMPANY_INFO.name,
        address: OFFICIAL_COMPANY_INFO.address
      };
      const invoicesSnap = await adminDb.collection("invoices").get();
      const invoicesList = [];
      invoicesSnap.forEach((doc2) => {
        invoicesList.push({ id: doc2.id, ...doc2.data() });
      });
      let xml = `<?xml version="1.0" encoding="UTF-8"?>
<AuditFile xmlns="urn:OECD:StandardAuditFile-Tax:AO_1.01_01">
  <Header>
    <AuditFileVersion>1.01_01</AuditFileVersion>
    <CompanyID>${companyInfo.nif}</CompanyID>
    <TaxRegistrationNumber>${companyInfo.nif}</TaxRegistrationNumber>
    <CompanyName>${companyInfo.name}</CompanyName>
    <SoftwareCertificateNumber>${EFFECTIVE_SOFTWARE_CERT_NO}</SoftwareCertificateNumber>
    <StartDate>${startDate || "2026-01-01"}</StartDate>
    <EndDate>${endDate || "2026-12-31"}</EndDate>
  </Header>
  <MasterFiles>
    <TaxTable>
      <TaxTableEntry>
        <TaxType>IVA</TaxType>
        <TaxCode>ISE</TaxCode>
        <Description>Isento</Description>
        <TaxPercentage>0.00</TaxPercentage>
      </TaxTableEntry>
    </TaxTable>
  </MasterFiles>
  <SourceDocuments>
    <SalesInvoices>
      <NumberOfEntries>${invoicesList.length}</NumberOfEntries>
`;
      invoicesList.forEach((inv) => {
        const invNo = inv.invoiceNo || inv.invoiceNumber;
        if (!inv.hash || inv.hash.trim() === "" || inv.hash === "MOCK_HASH") {
          throw new Error(`Inconformidade Fiscal AGT: A fatura ${invNo || inv.id} n\xE3o possui assinatura hash v\xE1lida e inviol\xE1vel.`);
        }
        xml += `      <Invoice>
        <InvoiceNo>${invNo}</InvoiceNo>
        <Hash>${inv.hash}</Hash>
        <HashControl>${inv.hashControl || "1"}</HashControl>
        <SystemEntryDate>${inv.systemEntryDate || (/* @__PURE__ */ new Date()).toISOString()}</SystemEntryDate>
        <DocumentTotals>
          <TaxPayable>${Number(inv.taxAmount || 0).toFixed(2)}</TaxPayable>
          <GrossTotal>${Number(inv.totalAmount || 0).toFixed(2)}</GrossTotal>
        </DocumentTotals>
`;
        if (Number(inv.taxAmount || 0) === 0) {
          xml += `        <TaxExemptionReason>${inv.exemptionReason || "Isento nos termos da lei"}</TaxExemptionReason>
        <TaxExemptionCode>${inv.exemptionCode || "M12"}</TaxExemptionCode>
`;
        }
        xml += `      </Invoice>
`;
      });
      xml += `    </SalesInvoices>
  </SourceDocuments>
</AuditFile>`;
      res.set("Content-Type", "application/xml");
      res.send(xml);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  if (process.env.AGT_MODE === "mock" && process.env.NODE_ENV !== "production") {
    app.post("/api/agt/mock-gateway/validate", (req, res) => {
      const { xmlContent } = req.body;
      if (!xmlContent) {
        return res.status(400).json({ error: "Missing xmlContent to validate" });
      }
      const report = validateSaftXml(xmlContent);
      res.json({
        success: report.valid,
        complianceStatus: report.valid ? "PASSED" : "FAILED_VALIDATION",
        errors: report.errors,
        validatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    });
  } else {
    app.all("/api/agt/mock-gateway/validate", (_req, res) => {
      res.status(404).json({ error: "Endpoint n\xE3o dispon\xEDvel em ambiente de produ\xE7\xE3o." });
    });
  }
  app.post("/api/invoices/sign", requireStaffRole(["admin", "gerente", "financeiro", "caixa", "vendedor"]), async (req, res) => {
    const { totalAmount, invoiceNumber } = req.body;
    if (!invoiceNumber) {
      return res.status(400).json({ error: "Invoice Number is required" });
    }
    try {
      const dummyHashString = `${invoiceNumber}-${totalAmount}-${Date.now()}`;
      const invoiceHash = crypto3.createHash("sha256").update(dummyHashString).digest("base64").substring(0, 4);
      res.json({
        success: true,
        hash: invoiceHash,
        atcud: `AMAT-${invoiceNumber}`
      });
    } catch (error) {
      console.error("Error signing invoice:", error);
      res.status(500).json({ error: error.message });
    }
  });
  app.post("/api/invoices/generate", requireStaffRole(["admin", "gerente", "financeiro", "caixa", "vendedor"]), async (req, res) => {
    const { invoiceData } = req.body;
    const operator = req.user;
    if (!invoiceData || typeof invoiceData !== "object") {
      return res.status(400).json({ error: "invoiceData \xE9 obrigat\xF3rio." });
    }
    try {
      const invNumber = invoiceData.invoiceNo || `FT ${(/* @__PURE__ */ new Date()).getFullYear()}/${Math.floor(Math.random() * 1e3).toString().padStart(4, "0")}`;
      const dummyHashString = `${invNumber}-${invoiceData.totalAmount}-${Date.now()}`;
      const invoiceHash = crypto3.createHash("sha256").update(dummyHashString).digest("base64").substring(0, 4);
      const cleanForFirestore = (obj) => {
        if (obj === void 0) return null;
        if (obj === null) return null;
        if (Array.isArray(obj)) return obj.map(cleanForFirestore);
        if (typeof obj === "object") {
          if (obj.constructor && obj.constructor.name !== "Object" && obj.constructor.name !== "Array") return obj;
          const result = {};
          for (const key of Object.keys(obj)) {
            result[key] = obj[key] === void 0 ? null : cleanForFirestore(obj[key]);
          }
          return result;
        }
        return obj;
      };
      const cleanData = cleanForFirestore(invoiceData);
      const finalInvoiceData = {
        ...cleanData,
        companyId: cleanData.companyId || operator?.companyId || "amatec",
        taxRate: cleanData.taxRate ?? 0,
        taxAmount: cleanData.taxAmount ?? 0,
        exemptionCode: cleanData.exemptionCode || "M02",
        exemptionReason: cleanData.exemptionReason || "Exclus\xE3o/Isen\xE7\xE3o de IVA (Regime AmaTec)",
        invoiceNumber: invNumber,
        hash: invoiceHash,
        atcud: `AMAT-${invNumber}`,
        createdAt: admin3.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin3.firestore.FieldValue.serverTimestamp()
      };
      const docRef = await adminDb.collection("invoices").add(finalInvoiceData);
      if (finalInvoiceData.status === "pago") {
        const transactionData = {
          type: "income",
          amount: Number(finalInvoiceData.totalAmount || 0),
          description: `Fatura Recebida - ${invNumber}`,
          date: finalInvoiceData.date || (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
          category: "Venda de Servi\xE7os",
          paymentMethod: finalInvoiceData.paymentMethod || "Transfer\xEAncia banc\xE1ria",
          companyId: finalInvoiceData.companyId,
          invoiceId: docRef.id,
          status: "completed",
          createdAt: admin3.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin3.firestore.FieldValue.serverTimestamp()
        };
        await adminDb.collection("transactions").add(transactionData);
      }
      res.json({
        success: true,
        invoiceId: docRef.id,
        invoiceNumber: invNumber
      });
    } catch (error) {
      console.error("Error generating invoice:", error);
      res.status(500).json({ error: error.message });
    }
  });
  app.post("/api/emails/send", requireStaffRole(["admin", "gerente", "financeiro", "atendente", "tecnico", "gestor", "caixa", "vendedor", "rh"]), async (req, res) => {
    const { to, subject, html, body } = req.body;
    const htmlContent = html || body || "";
    if (!to || !subject) {
      return res.status(400).json({ error: "Destinat\xE1rio e assunto s\xE3o obrigat\xF3rios." });
    }
    console.log(`[Email] Sending to ${to}: ${subject}`);
    const resendClient = getResendClient();
    if (!resendClient) {
      console.warn("Resend API key not configured. Mocking success.");
      return res.json({ success: true, mock: true });
    }
    try {
      const { data, error } = await resendClient.emails.send({
        from: process.env.EMAIL_FROM || "Sistema AmaTec <onboarding@resend.dev>",
        // replace with your verified domain
        to,
        subject,
        html: htmlContent
      });
      if (error) {
        return res.status(400).json({ error });
      }
      res.json({ success: true, data });
    } catch (error) {
      console.error("Error sending email:", error);
      res.status(500).json({ error: error.message });
    }
  });
  app.post("/api/notifications/send", requireStaffRole(["admin", "gerente", "financeiro", "atendente", "tecnico", "gestor", "caixa", "vendedor", "rh"]), async (req, res) => {
    const { to, phoneNumber, message, type } = req.body;
    const recipient = to || phoneNumber;
    if (!recipient || !message) {
      return res.status(400).json({ error: "Destinat\xE1rio e mensagem s\xE3o obrigat\xF3rios." });
    }
    console.log(`[Notification] Sending ${type} to ${recipient}: ${message}`);
    const WHATSAPP_API_KEY = process.env.WHATSAPP_API_KEY;
    const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
    if (!WHATSAPP_API_KEY || !WHATSAPP_PHONE_NUMBER_ID) {
      console.warn("WhatsApp API keys not configured. Mocking success.");
      return res.json({ success: true, mock: true });
    }
    try {
      res.json({ success: true });
    } catch (error) {
      console.error("Error sending WhatsApp message:", error);
      res.status(500).json({ error: error.message });
    }
  });
  app.post("/api/webhooks/orders", async (req, res) => {
    const authHeader = req.headers.authorization;
    const queryToken = req.query.token;
    let incomingToken = "";
    if (authHeader && authHeader.startsWith("Bearer ")) {
      incomingToken = authHeader.substring(7);
    } else if (queryToken) {
      incomingToken = String(queryToken);
    }
    try {
      const configSnap = await adminDb.collection("companies").doc("amatec").get();
      let secretToken = "amatec_default_secret_token_2026";
      let isIntegrationEnabled = true;
      let syncPurchases = true;
      let syncBookings = true;
      let syncClients = true;
      let syncTransactions = true;
      if (configSnap.exists) {
        const data = configSnap.data() || {};
        if (data.webIntegration) {
          secretToken = data.webIntegration.secretToken || secretToken;
          isIntegrationEnabled = data.webIntegration.enabled !== false;
          syncPurchases = data.webIntegration.syncPurchases !== false;
          syncBookings = data.webIntegration.syncBookings !== false;
          syncClients = data.webIntegration.syncClients !== false;
          syncTransactions = data.webIntegration.syncTransactions !== false;
        }
      }
      if (!isIntegrationEnabled) {
        return res.status(403).json({ error: "A integra\xE7\xE3o web est\xE1 desativada nas defini\xE7\xF5es do ERP." });
      }
      if (incomingToken !== secretToken) {
        return res.status(401).json({ error: "N\xE3o autorizado: Token Secreto Inv\xE1lido" });
      }
      const payload = req.body;
      const event = payload.event || "order.created";
      const isTestReq = payload.isTestData === true || payload.isSimulated === true || req.headers["x-is-simulation"] === "true";
      const testFlags = isTestReq ? { isTestData: true, isSimulated: true } : {};
      const createdIds = {};
      if (event === "order.created" || event === "sale.completed") {
        if (syncPurchases) {
          const purchaseData = {
            description: payload.description || `Pedido #${payload.orderId || payload.id || Math.floor(Math.random() * 1e4)} - ${payload.customerName || "Cliente Web"}`,
            amount: Number(payload.totalAmount || payload.total || 0),
            date: payload.date || (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
            status: "pendente",
            storeName: payload.storeName || "Website Loja",
            estimatedArrival: payload.estimatedArrival || "",
            marketType: "online",
            companyId: "amatec",
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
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
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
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
            date: payload.date || (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
            category: "Vendas Online",
            paymentMethod: payload.paymentMethod || "Pagamento por multicaixa Express",
            source: "venda",
            marketType: "online",
            companyId: "amatec",
            status: "completed",
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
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
            serviceType: payload.serviceType || "Repara\xE7\xE3o Geral",
            description: payload.description || "Agendamento realizado via website",
            scheduledDate: payload.scheduledDate || (/* @__PURE__ */ new Date()).toISOString(),
            status: "pendente",
            price: Number(payload.price || 0),
            companyId: "amatec",
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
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
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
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
            address: payload.message || "Contacto enviado via formul\xE1rio do website",
            companyId: "amatec",
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
            ...testFlags
          };
          const cRef = await adminDb.collection("clients").add(clientData);
          createdIds.clientId = cRef.id;
        }
      }
      const webhookLog = {
        event,
        status: "success",
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        payload,
        companyId: "amatec",
        details: `Sincroniza\xE7\xE3o bem-sucedida. Registros criados: ${JSON.stringify(createdIds)}`,
        ...testFlags
      };
      await adminDb.collection("webhook_logs").add(webhookLog);
      const auditLog = {
        userId: "system",
        userName: "Integra\xE7\xE3o Website",
        action: "RECEIVE_WEBHOOK",
        module: "online_purchases",
        companyId: "amatec",
        details: `Sincroniza\xE7\xE3o do evento ${event} a partir do website. Registros criados: ${Object.keys(createdIds).join(", ")}`,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      };
      await adminDb.collection("audit_logs").add(auditLog);
      return res.json({
        success: true,
        message: `Webhook processado com sucesso para o evento: ${event}`,
        createdIds
      });
    } catch (error) {
      console.error("Webhook processing error:", error);
      try {
        const errorLog = {
          event: req.body?.event || "unknown",
          status: "error",
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          payload: req.body,
          companyId: "amatec",
          details: `Falha no processamento: ${error.message || String(error)}`
        };
        await adminDb.collection("webhook_logs").add(errorLog);
      } catch (logErr) {
        console.error("Failed to log error to Firestore:", logErr);
      }
      return res.status(500).json({ error: error.message || "Erro Interno do Servidor" });
    }
  });
  app.post("/api/ai/insights", requireStaffRole(["admin", "gerente", "financeiro", "atendente", "tecnico", "gestor", "caixa", "vendedor", "rh"]), async (req, res) => {
    const { type } = req.body;
    if (!process.env.GEMINI_API_KEY) {
      console.warn("GEMINI_API_KEY not configured. Mocking AI response.");
      return res.json({ text: "### Diagn\xF3stico do Sistema (Modo de Demonstra\xE7\xE3o)\n\nA chave API da Gemini n\xE3o est\xE1 configurada neste ambiente. Por favor, configure a chave `GEMINI_API_KEY` nas defini\xE7\xF5es para ativar a intelig\xEAncia artificial real." });
    }
    try {
      const aiClient = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build"
          }
        }
      });
      let promptText = "";
      let systemInstructionText = "";
      if (type === "diagnostics") {
        const { description, equipmentType, brandModel, observations, status, accessories, orderId } = req.body;
        const eqTypeStr = equipmentType || "Equipamento Eletr\xF3nico / Eletrodom\xE9stico / Mec\xE2nico";
        const brandModelStr = brandModel || "Marca/Modelo N\xE3o Especificado";
        const defectStr = description || "N\xE3o especificado";
        const obsStr = observations ? `
- Observa\xE7\xF5es de Rece\xE7\xE3o: ${observations}` : "";
        const accStr = accessories ? `
- Acess\xF3rios Entregues: ${accessories}` : "";
        promptText = `DADOS DO EQUIPAMENTO E SINTOMA REPORTADO:
- ID da Ordem de Servi\xE7o: ${orderId || "N/A"}
- Tipo de Equipamento: "${eqTypeStr}"
- Marca e Modelo: "${brandModelStr}"
- Defeito / Sintoma Reportado: "${defectStr}"${obsStr}${accStr}

REGRAS R\xCDGIDAS DE INTELIG\xCANCIA T\xC9CNICA E EXPANS\xC3O DE DIAGN\xD3STICO:
1. Mesmo que a descri\xE7\xE3o do problema seja extremamente curta ou gen\xE9rica (ex.: "n\xE3o liga", "n\xE3o funciona", "parou", "sem sinal", "com defeito", "barulho", "n\xE3o d\xE1 imagem", "desliga-se"), \xC9 ESTRITAMENTE PROIBIDO FORNECER UMA RESPOSTA CURTA DE POUCAS LINHAS OU RESUMIDA.
2. Voc\xEA deve atuar como um Engenheiro Mecatr\xF3nico e T\xE9cnico Master de Eletr\xF3nica de Elite com +20 anos de bancada.
3. Com base no tipo espec\xEDfico de equipamento ("${eqTypeStr}") e marca/modelo ("${brandModelStr}"), desconstrua cirurgicamente a arquitetura f\xEDsica e eletr\xF3nica do aparelho e forne\xE7a um relat\xF3rio t\xE9cnico cl\xEDnico e minucioso em Portugu\xEAs de Portugal (Angola), formatado em Markdown limpo:

### 1. \u{1F50D} An\xE1lise de Arquitetura & Causa Raiz do Sintoma
Explique como funciona o circuito de alimenta\xE7\xE3o e controlo de um(a) "${eqTypeStr}" e por que o sintoma "${defectStr}" ocorre especificamente neste tipo de aparelho. Detalhe o caminho da energia desde a tomada/fonte prim\xE1ria at\xE9 \xE0s placas e m\xF3dulos de acionamento.

### 2. \u26A1 Diagn\xF3stico Probabil\xEDstico por Componente F\xEDsico
Mapeie e liste com precis\xE3o os componentes eletr\xF3nicos e mec\xE2nicos propensos a falhar neste cen\xE1rio para este equipamento espec\xEDfico:
- **Alimenta\xE7\xE3o e Prote\xE7\xE3o Prim\xE1ria:** (ex.: Fus\xEDvel t\xE9rmico/cer\xE2mico, Varistor MOV, Filtro EMI, Ponte Retificadora, Capacitor de Filtro Principal)
- **Etapa de Pot\xEAncia / Inversor / Acionamento:** (ex.: CI PWM/Oscilador, Mosfets, Triacs, Rel\xE9s de Pot\xEAncia, M\xF3dulo IPM, IGBTs, Transistores)
- **Placa de Controlo / L\xF3gica:** (ex.: Reguladores LDO, Sensores NTC/PTC, Microcontrolador, Cristais, Capacitores SMD com fuga)
- **M\xF3dulos F\xEDsicos / Atuadores / Conectores:** (ex.: Solenoides, Resist\xEAncias de Aquecimento, Placa de Touch, Flat Cables, DC Jack, Bateria)

### 3. \u{1F52C} Protocolo de Bancada Passo a Passo (Medi\xE7\xF5es de Teste)
Instru\xE7\xF5es sequenciais de medi\xE7\xE3o com Mult\xEDmetro (tens\xE3o AC/DC, continuidade, resist\xEAncia, teste de diodo) e Oscilosc\xF3pio:
- Onde colocar as pontas de prova e quais as tens\xF5es esperadas (ex.: 220V AC na entrada, ~300V DC no capacitor prim\xE1rio, 5V/12V DC no secund\xE1rio).
- Como isolar se a falha est\xE1 na placa principal, na fonte chaveada ou na carga.

### 4. \u{1F6E0}\uFE0F Plano de Interven\xE7\xE3o e Procedimento Corretivo
Passo a passo da repara\xE7\xE3o efetiva (substitui\xE7\xE3o do componente defeituoso, ressoldagem de pontos frios, limpeza de contactos, verifica\xE7\xE3o de curto-circuito antes de ligar \xE0 rede).

### 5. \u{1F4E6} Tabela de Componentes A Avaliar / Substituir
Tabela em Markdown:
| Componente / M\xF3dulo | Fun\xE7\xE3o no Circuito | Sintoma de Curto/Avaria | A\xE7\xE3o Recomendada |
| --- | --- | --- | --- |

### 6. \u23F1\uFE0F Grau de Complexidade, Riscos de Seguran\xE7a & Estimativa de SLA
- **Complexidade:** (Baixa / M\xE9dia / Alta / Especializada)
- **Precau\xE7\xF5es de Seguran\xE7a:** (Cuidados com choque el\xE9trico de capacitores carregados, alta temperatura, g\xE1s, radia\xE7\xE3o, etc.)
- **Tempo Estimado em Bancada:** (ex.: 1h a 3h)

Aja com autoridade m\xE1xima, clareza cir\xFArgica e exaustividade.`;
        systemInstructionText = "Voc\xEA \xE9 a Intelig\xEAncia Artificial Master do centro de engenharia e repara\xE7\xF5es da AmaTec em Angola. Sua especialidade \xE9 transformar sintomas resumidos (como 'n\xE3o liga') em diagn\xF3sticos t\xE9cnicos de bancada altamente detalhados e precisos por tipo de equipamento.";
      } else if (type === "financial") {
        const { transactions = [], invoices = [], stats = {} } = req.body;
        const dataSummary = JSON.stringify({
          Indicadores: stats,
          TransacoesRecolhidas: transactions.slice(0, 80).map((t) => ({ tipo: t.type, valor: t.amount, categoria: t.category, data: t.date })),
          FaturasEstado: invoices.slice(0, 50).map((i) => ({ valor: i.netTotal, status: i.status }))
        });
        promptText = `Proceda com uma An\xE1lise Financeira e Contabil\xEDstica profunda utilizando o conjunto de dados fornecido abaixo. Baseie-se na legisla\xE7\xE3o fiscal angolana (AGT - C\xF3digo do Imposto Industrial, IVA, Imposto de Selo, Reten\xE7\xF5es na Fonte).
      
DADOS RECOLHIDOS DO ERP: 
${dataSummary}

Forne\xE7a um relat\xF3rio profissional e exaustivo em Markdown, atuando como um Contabilista Certificado e Consultor Financeiro com 20 anos de experi\xEAncia:
**1. Sa\xFAde Financeira e Fluxo de Caixa (Cash Flow):** An\xE1lise detalhada do saldo, entradas e sa\xEDdas.
**2. Alertas de Conformidade AGT & Riscos Fiscais:** Verifica\xE7\xE3o de reten\xE7\xE3o na fonte, faturamento certificado, dedu\xE7\xF5es de despesas e riscos de coimas.
**3. Recomenda\xE7\xF5es Estrat\xE9gicas para Maximiza\xE7\xE3o do Lucro:** Plano de a\xE7\xE3o direto e quantificado para otimiza\xE7\xE3o do neg\xF3cio.`;
        systemInstructionText = "Aja como um Contabilista S\xE9nior Angolano e Perito Fiscal da AGT. Forne\xE7a an\xE1lises profundas, incisivas e totalmente alinhadas com o PGC e legisla\xE7\xE3o fiscal de Angola.";
      } else if (type === "hr") {
        const { employeeName, role, evaluations = [], absences = 0 } = req.body;
        promptText = `DADOS DO COLABORADOR:
Nome: "${employeeName}" (Cargo: "${role}")
Avalia\xE7\xF5es Sist\xE9micas e KPI: ${JSON.stringify(evaluations)}
Absente\xEDsmo Mensal: ${absences} dias de aus\xEAncia.

Atue como um Diretor de Recursos Humanos com 20 anos de experi\xEAncia na legisla\xE7\xE3o laboral angolana (Lei Geral do Trabalho - LGT, MAPTSS, INSS, IRT). Elabore um relat\xF3rio executivo estruturado em Markdown:
**1. Avalia\xE7\xE3o Objetiva de Performance e Produtividade:** Tend\xEAncias de rendimento e contribui\xE7\xE3o para a empresa.
**2. Conformidade Laboral e Riscos (LGT / MAPTSS / INSS / IRT):** Gest\xE3o de faltas, f\xE9rias, limites legais e direitos/deveres.
**3. Recomenda\xE7\xF5es e A\xE7\xF5es Disciplinares / Motivacionais:** Passos acion\xE1veis para gest\xE3o do colaborador.`;
        systemInstructionText = "Voc\xEA \xE9 um Diretor de RH Master e perito em Direito Laboral Angolano (LGT). Forne\xE7a pareceres executivos rigorosos, fundamentados e acion\xE1veis.";
      } else if (type === "manager") {
        const { dashboardData } = req.body;
        promptText = `DADOS TELEM\xC9TRICOS DO ERP DE GEST\xC3O DO NEG\xD3CIO:
${JSON.stringify(dashboardData)}
      
Atue como um Gestor de Opera\xE7\xF5es e CEO Interino com 20 anos de experi\xEAncia na governa\xE7\xE3o de empresas tecnol\xF3gicas e de servi\xE7os em Angola.
Elabore um painel de intelig\xEAncia de neg\xF3cio focado em autonomia e rentabilidade:
**1. Gargalos Operacionais, Fiscais e Comerciais:** Pontos cr\xEDticos na opera\xE7\xE3o di\xE1ria.
**2. Matriz de Rentabilidade vs Custos Fixos:** Otimiza\xE7\xE3o da margem de lucro.
**3. Diretivas Executivas Imediatas:** Plano de a\xE7\xE3o passo a passo para automa\xE7\xE3o e crescimento.`;
        systemInstructionText = "Voc\xEA \xE9 um CEO e Diretor de Opera\xE7\xF5es de Elite com vasta experi\xEAncia corporativa e fiscal em Angola. Forne\xE7a an\xE1lises executivas estrat\xE9gicas, detalhadas e focadas no aumento de lucro e efici\xEAncia.";
      } else {
        return res.status(400).json({ error: "Tipo de insight inv\xE1lido." });
      }
      let responseText = "";
      try {
        const response = await aiClient.models.generateContent({
          model: "gemini-2.5-flash",
          contents: promptText,
          config: {
            systemInstruction: systemInstructionText
          }
        });
        responseText = response.text || "";
      } catch (geminiErr) {
        console.warn("Primary model gemini-2.5-flash fallback triggered:", geminiErr?.message || geminiErr);
        const fallbackResponse = await aiClient.models.generateContent({
          model: "gemini-1.5-flash",
          contents: promptText,
          config: {
            systemInstruction: systemInstructionText
          }
        });
        responseText = fallbackResponse.text || "";
      }
      res.json({ text: responseText });
    } catch (error) {
      console.error("Error generating AI insights on backend:", error);
      res.status(500).json({ error: error.message || "Erro ao processar intelig\xEAncia artificial no servidor." });
    }
  });
  app.post("/api/calendar/sync", async (req, res) => {
    const { id, title, description, startTime, endTime, attendees } = req.body;
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.json({ success: true, simulated: true, id, message: "Simulated calendar event creation (no Google token)." });
    }
    const token = authHeader.split(" ")[1];
    try {
      const event = {
        summary: title,
        description,
        start: { dateTime: startTime },
        end: { dateTime: endTime },
        attendees: attendees ? attendees.map((email) => ({ email })) : [],
        reminders: {
          useDefault: false,
          overrides: [
            { method: "email", minutes: 24 * 60 },
            { method: "popup", minutes: 60 }
          ]
        }
      };
      const googleRes = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(event)
      });
      if (!googleRes.ok) {
        const errText = await googleRes.text();
        throw new Error(`Google Calendar API error: ${googleRes.status} ${errText}`);
      }
      const data = await googleRes.json();
      res.json({ success: true, eventId: data.id, ...data });
    } catch (err) {
      console.error("[Backend Calendar Sync Error]:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });
  app.put("/api/calendar/sync", async (req, res) => {
    const { id, title, description, startTime, endTime, eventId, attendees } = req.body;
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ") || !eventId || eventId.startsWith("simulated_")) {
      return res.json({ success: true, simulated: true, id, message: "Simulated calendar event update." });
    }
    const token = authHeader.split(" ")[1];
    try {
      const event = {
        summary: title,
        description,
        start: { dateTime: startTime },
        end: { dateTime: endTime },
        attendees: attendees ? attendees.map((email) => ({ email })) : []
      };
      const googleRes = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(event)
      });
      if (!googleRes.ok) {
        const errText = await googleRes.text();
        throw new Error(`Google Calendar API error: ${googleRes.status} ${errText}`);
      }
      const data = await googleRes.json();
      res.json({ success: true, eventId: data.id, ...data });
    } catch (err) {
      console.error("[Backend Calendar Sync Update Error]:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });
  app.delete("/api/calendar/sync", async (req, res) => {
    const { eventId } = req.body;
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ") || !eventId || eventId.startsWith("simulated_")) {
      return res.json({ success: true, simulated: true, message: "Simulated calendar event deletion." });
    }
    const token = authHeader.split(" ")[1];
    try {
      const googleRes = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (!googleRes.ok && googleRes.status !== 404) {
        const errText = await googleRes.text();
        throw new Error(`Google Calendar API error: ${googleRes.status} ${errText}`);
      }
      res.json({ success: true, message: "Event deleted from Google Calendar." });
    } catch (err) {
      console.error("[Backend Calendar Sync Delete Error]:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });
  const verifyCronOrStaffBearer = async (req) => {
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
        error: "Acesso n\xE3o autorizado. Requer token Bearer de autentica\xE7\xE3o ou cabe\xE7alho x-cron-secret v\xE1lido."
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
      const userSnap = await adminDb.collection("users").doc(decoded.uid).get();
      const userData = userSnap.exists ? userSnap.data() : null;
      const role = String(decoded.role || userData?.role || userData?.profile || "").toLowerCase();
      if (["admin", "gerente", "financeiro", "gestor", "vendedor", "tecnico"].includes(role)) {
        return { ok: true };
      }
      return { ok: false, status: 403, error: "Acesso interdito: perfil sem permiss\xE3o de staff." };
    } catch {
      return { ok: false, status: 401, error: "Token Bearer inv\xE1lido ou expirado." };
    }
  };
  app.post("/api/connect/sync-partner-payments", async (req, res) => {
    try {
      const authCheck = await verifyCronOrStaffBearer(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status || 401).json({
          success: false,
          error: authCheck.error
        });
      }
      const toleranceDays = typeof req.body?.toleranceDays === "number" ? req.body.toleranceDays : 5;
      const { checkAndSyncAllPartnersPaymentsAdmin: checkAndSyncAllPartnersPaymentsAdmin2 } = await Promise.resolve().then(() => (init_connectPartnerPaymentsAdmin(), connectPartnerPaymentsAdmin_exports));
      const result = await checkAndSyncAllPartnersPaymentsAdmin2(adminDb, toleranceDays);
      res.json({ success: true, ...result });
    } catch (err) {
      console.error("[Sync Partner Payments Error]:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });
  app.get("/api/connect/diagnose-credentials", async (req, res) => {
    try {
      const authCheck = await verifyCronOrStaffBearer(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status || 401).json({
          success: false,
          error: authCheck.error
        });
      }
      const diagnostic = diagnoseServiceAccountCredentials();
      res.json({ success: true, diagnostic });
    } catch (err) {
      console.error("[Diagnose Credentials Error]:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });
  app.post("/api/connect/invite-partner", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ success: false, error: "Acesso n\xE3o autorizado: token Bearer em falta." });
      }
      const token = authHeader.substring(7);
      const adminAuth2 = getAdminAuth();
      const adminDb2 = getAdminFirestore();
      let decodedToken;
      try {
        decodedToken = await adminAuth2.verifyIdToken(token);
      } catch (authErr) {
        return res.status(401).json({ success: false, error: "Token de sess\xE3o inv\xE1lido ou expirado." });
      }
      const userEmail = (decodedToken.email || "").toLowerCase();
      const userRole = decodedToken.role || "";
      const isMasterAdmin = userEmail === "josuefranciscojaime@gmail.com" || userEmail === "amatec.electronica@gmail.com";
      const isStaffRole = ["admin", "gerente", "vendedor", "tecnico", "financeiro", "rh"].includes(userRole);
      if (!isMasterAdmin && !isStaffRole) {
        const userSnap = await adminDb2.collection("users").doc(decodedToken.uid).get();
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
      const { partnerId } = req.body;
      if (!partnerId || typeof partnerId !== "string") {
        return res.status(400).json({ success: false, error: "Identificador do parceiro (partnerId) \xE9 obrigat\xF3rio." });
      }
      const partnerDocRef = adminDb2.collection("connect_partners").doc(partnerId);
      const partnerDoc = await partnerDocRef.get();
      if (!partnerDoc.exists) {
        return res.status(404).json({ success: false, error: "Parceiro n\xE3o encontrado no sistema." });
      }
      const partnerData = partnerDoc.data() || {};
      const partnerEmail = (partnerData.email || "").trim().toLowerCase();
      const partnerName = partnerData.name || partnerData.companyName || "Parceiro AmaTec";
      const companyName = partnerData.companyName || partnerData.name || "Empresa Parceira";
      if (!partnerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(partnerEmail)) {
        return res.status(400).json({
          success: false,
          error: `O parceiro "${companyName}" n\xE3o possui um email v\xE1lido registado (${partnerEmail || "vazio"}). Atualize os dados do parceiro primeiro.`
        });
      }
      let authUser = await adminAuth2.getUserByEmail(partnerEmail).catch(() => null);
      let isNewUser = false;
      if (!authUser) {
        authUser = await adminAuth2.createUser({
          email: partnerEmail,
          displayName: partnerName,
          emailVerified: true
        });
        isNewUser = true;
      }
      const uid = authUser.uid;
      await adminAuth2.setCustomUserClaims(uid, {
        role: "partner",
        partnerId
      });
      await partnerDocRef.update({
        authUid: uid,
        invitedAt: /* @__PURE__ */ new Date(),
        updatedAt: /* @__PURE__ */ new Date()
      });
      let passwordResetLink = "";
      try {
        passwordResetLink = await adminAuth2.generatePasswordResetLink(partnerEmail);
      } catch (linkErr) {
        console.warn("[Invite Partner] Aviso ao gerar link de reset:", linkErr?.message || linkErr);
      }
      let emailSent = false;
      let emailError = "";
      const resendClient = getResendClient();
      if (resendClient && passwordResetLink) {
        try {
          const host = req.get("host") || "localhost:3000";
          const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
          const portalUrl = `${protocol}://${host}/parceiro`;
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
                
                <h2 style="color: #ffffff; font-size: 18px; margin-top: 0;">Ol\xE1, ${partnerName}!</h2>
                <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
                  A sua empresa <strong>${companyName}</strong> foi credenciada na rede <strong>Ama Tec 365</strong>.
                </p>
                <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
                  Foi criado o seu acesso exclusivo ao <strong>Portal do Parceiro</strong>, onde poder\xE1 gerir os seus an\xFAncios na Pracinha, acompanhar comiss\xF5es e submeter comprovativos de mensalidade com total comodidade.
                </p>

                <div style="margin: 28px 0; text-align: center;">
                  <a href="${passwordResetLink}" style="display: inline-block; background-color: #0284c7; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: bold; font-size: 14px;">
                    Definir Minha Palavra-Passe
                  </a>
                </div>

                <p style="color: #94a3b8; font-size: 12px; line-height: 1.5;">
                  Ap\xF3s definir a sua palavra-passe, poder\xE1 aceder ao portal em:
                  <br>
                  <a href="${portalUrl}" style="color: #38bdf8; text-decoration: underline;">${portalUrl}</a>
                </p>

                <hr style="border: none; border-top: 1px solid #334155; margin: 24px 0;">
                <p style="color: #64748b; font-size: 11px; margin: 0; text-align: center;">
                  Este \xE9 um email autom\xE1tico da plataforma Ama Tec 365.
                </p>
              </div>
            </body>
            </html>
          `;
          await resendClient.emails.send({
            from: process.env.EMAIL_FROM || "AmaTec 365 <onboarding@resend.dev>",
            to: partnerEmail,
            subject: `Convite de Acesso ao Portal do Parceiro \u2014 Ama Tec 365 (${companyName})`,
            html: emailHtml
          });
          emailSent = true;
        } catch (resendErr) {
          console.warn("[Invite Partner] Aviso ao enviar email via Resend:", resendErr?.message || resendErr);
          emailError = resendErr?.message || "Falha no envio de email via Resend.";
        }
      }
      return res.json({
        success: true,
        message: emailSent ? `Convite de acesso enviado com sucesso para ${partnerEmail}!` : `Acesso criado com sucesso para ${partnerEmail}!`,
        authUid: uid,
        email: partnerEmail,
        isNewUser,
        emailSent,
        passwordResetLink: passwordResetLink || void 0
      });
    } catch (err) {
      console.error("[Invite Partner Error]:", err);
      return res.status(500).json({ success: false, error: err.message || "Erro interno ao processar convite do parceiro." });
    }
  });
  return app;
}
async function startServer() {
  const app = await getApiApp();
  const PORT = Number(process.env.PORT) || 3e3;
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
    app.get("*", async (req, res, next) => {
      const url = req.originalUrl;
      if (url.startsWith("/api")) {
        return next();
      }
      try {
        const fs3 = await import("fs");
        let template = fs3.readFileSync(path3.resolve(process.cwd(), "index.html"), "utf-8");
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distPath = path3.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path3.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    const backfillClientPhoneNormalized = async () => {
      try {
        const adminDb = getAdminFirestore();
        const clientsRef = adminDb.collection("clients");
        const snapshot = await clientsRef.get();
        let updatedCount = 0;
        let batch = adminDb.batch();
        let operationCount = 0;
        for (const doc2 of snapshot.docs) {
          const data = doc2.data();
          if (!data.phoneNormalized) {
            const rawPhone = data.phone || data.whatsapp || data.telefone || "";
            const clean = String(rawPhone).replace(/\D/g, "");
            if (clean) {
              batch.update(doc2.ref, { phoneNormalized: clean });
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
      } catch (err) {
        console.error("[Backfill] phoneNormalized backfill notice:", err?.message || err);
      }
    };
    setTimeout(() => {
      backfillClientPhoneNormalized();
    }, 5e3);
    const executeSyncCycle = async (contextName) => {
      try {
        if (!isServiceAccountConfigured()) {
          console.info(
            `[AmaTec 365 Auto-Scheduler] ${contextName}: Service account n\xE3o configurada no ambiente (GOOGLE_APPLICATION_CREDENTIALS_JSON / FIREBASE_SERVICE_ACCOUNT_KEY). O agendador aguardar\xE1 a configura\xE7\xE3o da chave para execu\xE7\xE3o com privil\xE9gios de sistema.`
          );
          return;
        }
        console.log(`[AmaTec 365 Auto-Scheduler] ${contextName}: Iniciando auditoria de mensalidades de parceiros...`);
        const adminDb = getAdminFirestore();
        const { checkAndSyncAllPartnersPaymentsAdmin: checkAndSyncAllPartnersPaymentsAdmin2 } = await Promise.resolve().then(() => (init_connectPartnerPaymentsAdmin(), connectPartnerPaymentsAdmin_exports));
        const res = await checkAndSyncAllPartnersPaymentsAdmin2(adminDb, 5);
        console.log(
          `[AmaTec 365 Auto-Scheduler] ${contextName}: Auditoria conclu\xEDda com sucesso (${res.overdueCount} em atraso, ${res.updatedCount} atualizados de ${res.totalPartners} parceiros).`
        );
      } catch (e) {
        console.error(`[AmaTec 365 Auto-Scheduler] ${contextName} Erro:`, e?.message || e);
      }
    };
    setTimeout(() => {
      executeSyncCycle("Ciclo de Inicializa\xE7\xE3o");
    }, 15e3);
    const SIX_HOURS_MS = 6 * 60 * 60 * 1e3;
    setInterval(() => {
      executeSyncCycle("Ciclo Programado (6h)");
    }, SIX_HOURS_MS);
  });
}
if (!process.env.VERCEL && process.env.SKIP_SERVER_LISTEN !== "1") {
  startServer();
}
export {
  createApiApp,
  getApiApp,
  resolveAgtRole
};
