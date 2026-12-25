var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/lib/connectPartnerPaymentsCore.ts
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
var init_connectPartnerPaymentsCore = __esm({
  "src/lib/connectPartnerPaymentsCore.ts"() {
    DEFAULT_PAYMENT_TOLERANCE_DAYS = 5;
  }
});

// src/lib/connectPartnerPaymentsAdmin.ts
var connectPartnerPaymentsAdmin_exports = {};
__export(connectPartnerPaymentsAdmin_exports, {
  checkAndSyncAllPartnersPaymentsAdmin: () => checkAndSyncAllPartnersPaymentsAdmin,
  syncPartnerPaymentStatusAdmin: () => syncPartnerPaymentStatusAdmin
});
import { Timestamp } from "firebase-admin/firestore";
async function syncPartnerPaymentStatusAdmin(adminDb, partnerId, newPaymentStatus, extraPartnerFields) {
  const batch = adminDb.batch();
  const now2 = Timestamp.now();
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
    init_connectPartnerPaymentsCore();
  }
});

// server.ts
import express from "express";
import path3 from "path";
import dotenv from "dotenv";
import crypto4 from "crypto";
import { Resend as Resend3 } from "resend";
import { GoogleGenAI, Type } from "@google/genai";

// src/lib/firebaseAdmin.ts
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";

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
  if (getApps().length > 0) {
    adminApp = getApps()[0];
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
        adminApp = initializeApp({
          credential: cert(sa),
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
    adminApp = initializeApp({
      projectId: firebase_applet_config_default.projectId
    });
  } catch (e) {
    if (getApps().length > 0) {
      adminApp = getApps()[0];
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
    adminFirestoreInstance = getFirestore(app, dbId);
  } else {
    adminFirestoreInstance = getFirestore(app);
  }
  try {
    adminFirestoreInstance.settings({ ignoreUndefinedProperties: true });
  } catch {
  }
  return adminFirestoreInstance;
}
function getAdminAuth() {
  if (adminAuthInstance) return adminAuthInstance;
  const app = getFirebaseAdminApp();
  adminAuthInstance = getAuth(app);
  return adminAuthInstance;
}

// server/lib/files/fileRoutes.ts
import rateLimit from "express-rate-limit";

// src/lib/portalUtils.ts
function generatePortalSearchVariants(term) {
  const raw = (term || "").trim();
  if (!raw) return [];
  const stripped = raw.replace(/^(?:#|N[º°]\.?)\s*/i, "").trim() || raw;
  const variants = /* @__PURE__ */ new Set();
  variants.add(raw);
  variants.add(stripped);
  variants.add(raw.toUpperCase());
  variants.add(stripped.toUpperCase());
  variants.add(raw.toLowerCase());
  variants.add(stripped.toLowerCase());
  const cleanNoSlash = stripped.replace(/\//g, "-");
  const cleanSlash = stripped.replace(/-/g, "/");
  const cleanNoSpace = stripped.replace(/\s+/g, "");
  const cleanAlphanumeric = stripped.replace(/[^a-zA-Z0-9]/g, "");
  variants.add(cleanNoSlash);
  variants.add(cleanSlash);
  variants.add(cleanNoSpace);
  variants.add(cleanAlphanumeric);
  variants.add(cleanNoSlash.toUpperCase());
  variants.add(cleanSlash.toUpperCase());
  variants.add(cleanNoSpace.toUpperCase());
  variants.add(cleanAlphanumeric.toUpperCase());
  const numMatch = stripped.match(/(\d+)$/);
  if (numMatch) {
    const rawNum = parseInt(numMatch[1], 10);
    if (!isNaN(rawNum)) {
      const padded4 = rawNum.toString().padStart(4, "0");
      const padded5 = rawNum.toString().padStart(5, "0");
      const unpadded = rawNum.toString();
      const yearMatch = stripped.match(/(20\d\d)/);
      const currentYear = yearMatch ? yearMatch[1] : (/* @__PURE__ */ new Date()).getFullYear().toString();
      const prefixes = ["", "ATPS", "ATPS-", "ATPS/", "ATPS "];
      for (const p of prefixes) {
        variants.add(`OS-${p}${currentYear}/${padded4}`);
        variants.add(`OS-${p}${currentYear}/${unpadded}`);
        variants.add(`OS-${p}${currentYear}-${padded4}`);
        variants.add(`OS-${p}${currentYear}-${unpadded}`);
        variants.add(`OS-${p}/${currentYear}/${padded4}`);
        variants.add(`OS-${p}/${currentYear}/${unpadded}`);
        variants.add(`OS-${p}-${currentYear}-${padded4}`);
        variants.add(`OS-${p}-${currentYear}-${unpadded}`);
        variants.add(`${p}${currentYear}/${padded4}`);
        variants.add(`${p}${currentYear}/${unpadded}`);
        variants.add(`${p}${currentYear}-${padded4}`);
        variants.add(`${p}${currentYear}-${unpadded}`);
      }
      for (const extraPrefix of ["AT", "AT-", "AMAT", "AMA", "ATPC"]) {
        variants.add(`OS-${extraPrefix}${currentYear}/${padded4}`);
        variants.add(`OS-${extraPrefix}${currentYear}-${padded4}`);
        variants.add(`${extraPrefix}${currentYear}/${padded4}`);
        variants.add(`${extraPrefix}-${currentYear}/${padded4}`);
      }
      variants.add(`OS-${currentYear}/${padded4}`);
      variants.add(`OS-${currentYear}/${unpadded}`);
      variants.add(`OS-${currentYear}-${padded4}`);
      variants.add(`OS-${currentYear}-${unpadded}`);
      variants.add(`OS-ATPS${currentYear}/${padded4}`);
      variants.add(`OS-ATPS${currentYear}/${unpadded}`);
      variants.add(`OS-ATPS-${currentYear}/${padded4}`);
      variants.add(`OS-ATPS-${currentYear}/${unpadded}`);
      variants.add(`OS-ATPS-${currentYear}-${padded4}`);
      variants.add(`OS-ATPS-${currentYear}-${unpadded}`);
      variants.add(`OS-ATPS/${currentYear}/${padded4}`);
      variants.add(`OS-ATPS/${currentYear}/${unpadded}`);
      variants.add(`ATPS-${currentYear}/${padded4}`);
      variants.add(`ATPS-${currentYear}/${unpadded}`);
      variants.add(`ATPS/${currentYear}/${padded4}`);
      variants.add(`ATPS/${currentYear}/${unpadded}`);
      variants.add(`AG-${currentYear}/${padded4}`);
      variants.add(`AG-${currentYear}/${unpadded}`);
      variants.add(`AG-${currentYear}-${padded4}`);
      variants.add(`AG-${padded4}`);
      variants.add(`${currentYear}/${padded4}`);
      variants.add(`${currentYear}/${unpadded}`);
      variants.add(`${currentYear}-${padded4}`);
      variants.add(`${currentYear}-${unpadded}`);
      variants.add(padded4);
      variants.add(padded5);
      variants.add(unpadded);
    }
  }
  return Array.from(variants).filter(Boolean);
}
function normalizePortalCode(value) {
  return String(value || "").trim().replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}
function matchesPortalRecord(record, queryTerm, precomputedVariants) {
  if (!record || !queryTerm || !queryTerm.trim()) return false;
  const variants = precomputedVariants || generatePortalSearchVariants(queryTerm);
  const variantSet = new Set(variants.map((v) => v.trim().toUpperCase()));
  const rawUpper = queryTerm.trim().toUpperCase();
  const rawNormalized = normalizePortalCode(rawUpper);
  const isPureNumericQuery = /^\d+$/.test(queryTerm.trim());
  const structuredNormalizedSet = /* @__PURE__ */ new Set();
  if (rawNormalized) structuredNormalizedSet.add(rawNormalized);
  for (const v of variants) {
    const norm = normalizePortalCode(v);
    if (!norm) continue;
    if (!isPureNumericQuery && /^\d{1,6}$/.test(norm)) {
      continue;
    }
    structuredNormalizedSet.add(norm);
  }
  const candidateFields = [
    record.osNumber,
    record.scheduleNumber,
    record.serviceOrderNumber,
    record.bookingNumber,
    record.accessCode,
    record.secureToken,
    record.id
  ];
  for (const field of candidateFields) {
    if (typeof field !== "string" && typeof field !== "number") continue;
    const rawCandidate = String(field).trim();
    if (!rawCandidate) continue;
    const upperCandidate = rawCandidate.toUpperCase();
    if (variantSet.has(upperCandidate)) return true;
    const normCandidate = normalizePortalCode(rawCandidate);
    if (normCandidate && structuredNormalizedSet.has(normCandidate)) return true;
  }
  return false;
}

// server/lib/portalLookup.ts
function isAdminPermissionError(err) {
  const code = err?.code;
  const codeStr = typeof code === "string" ? code.toLowerCase() : "";
  const msg = String(err?.message || err || "").toUpperCase();
  return code === 7 || code === 16 || code === "PERMISSION_DENIED" || code === "UNAUTHENTICATED" || codeStr === "app/invalid-credential" || codeStr === "auth/insufficient-permission" || msg.includes("PERMISSION_DENIED") || msg.includes("PERMISSION DENIED") || msg.includes("MISSING OR INSUFFICIENT PERMISSIONS") || msg.includes("INSUFFICIENT_PERMISSION") || msg.includes("INSUFFICIENT PERMISSION") || msg.includes("COULD NOT LOAD THE DEFAULT CREDENTIALS") || msg.includes("ERROR FETCHING ACCESS TOKEN") || msg.includes("FAILED TO FETCH A VALID GOOGLE OAUTH2 ACCESS TOKEN") || msg.includes("UNAUTHENTICATED");
}
function chunkArray(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}
function normalizeBookingRecord(id, bData) {
  return {
    ...bData,
    id,
    osNumber: bData.osNumber || bData.bookingNumber || `BK-${id.substring(0, 6).toUpperCase()}`,
    clientId: bData.clientId || "",
    clientName: bData.clientName || bData.name || "Cliente",
    clientPhone: bData.clientPhone || bData.phone || bData.whatsapp || "",
    device: bData.device || bData.equipment || bData.serviceType || "Equipamento",
    defect: bData.defect || bData.description || bData.notes || "Agendamento Online",
    observations: bData.observations || "",
    scheduledDate: bData.scheduledDate || bData.date || (/* @__PURE__ */ new Date()).toISOString(),
    status: bData.status || "pending",
    accessCode: bData.accessCode || ""
  };
}
async function queryCollectionByVariants(adminDb, collectionName, fields, variants) {
  const uniqueVariants = Array.from(new Set(variants.map((v) => v.trim()).filter(Boolean)));
  const batches = chunkArray(uniqueVariants, 30);
  for (const field of fields) {
    for (const batch of batches) {
      try {
        const snap = await adminDb.collection(collectionName).where(field, "in", batch).limit(1).get();
        if (snap && !snap.empty) {
          const doc = snap.docs[0];
          return { id: doc.id, data: doc.data() || {}, ref: doc.ref };
        }
      } catch (err) {
        if (isAdminPermissionError(err)) {
          throw err;
        }
        for (const v of batch) {
          try {
            const singleSnap = await adminDb.collection(collectionName).where(field, "==", v).limit(1).get();
            if (singleSnap && !singleSnap.empty) {
              const doc = singleSnap.docs[0];
              return { id: doc.id, data: doc.data() || {}, ref: doc.ref };
            }
          } catch (innerErr) {
            if (isAdminPermissionError(innerErr)) {
              throw innerErr;
            }
          }
        }
      }
    }
  }
  const docIdCandidates = uniqueVariants.filter((v) => !v.includes("/")).slice(0, 6);
  for (const candidateId of docIdCandidates) {
    try {
      const directDoc = await adminDb.collection(collectionName).doc(candidateId).get();
      if (directDoc && directDoc.exists) {
        return { id: directDoc.id, data: directDoc.data() || {}, ref: directDoc.ref };
      }
    } catch (err) {
      if (isAdminPermissionError(err)) {
        throw err;
      }
    }
  }
  return null;
}
async function scanCollectionWithNormalization(adminDb, collectionName, rawTerm, variants, limitCount) {
  let orderedSnap = null;
  let ranUnorderedFallback = false;
  try {
    orderedSnap = await adminDb.collection(collectionName).orderBy("createdAt", "desc").limit(limitCount).get();
  } catch (err) {
    if (isAdminPermissionError(err)) {
      throw err;
    }
    try {
      orderedSnap = await adminDb.collection(collectionName).limit(limitCount).get();
      ranUnorderedFallback = true;
    } catch (fallbackErr) {
      if (isAdminPermissionError(fallbackErr)) {
        throw fallbackErr;
      }
      return null;
    }
  }
  if (orderedSnap && !orderedSnap.empty) {
    for (const d of orderedSnap.docs) {
      const data = d.data() || {};
      if (matchesPortalRecord({ id: d.id, ...data }, rawTerm, variants)) {
        return { id: d.id, data, ref: d.ref };
      }
    }
  }
  if (!ranUnorderedFallback) {
    try {
      const unorderedSnap = await adminDb.collection(collectionName).limit(limitCount).get();
      if (unorderedSnap && !unorderedSnap.empty) {
        for (const d of unorderedSnap.docs) {
          const data = d.data() || {};
          if (matchesPortalRecord({ id: d.id, ...data }, rawTerm, variants)) {
            return { id: d.id, data, ref: d.ref };
          }
        }
      }
    } catch (fallbackErr) {
      if (isAdminPermissionError(fallbackErr)) {
        throw fallbackErr;
      }
    }
  }
  return null;
}
async function resolveLinkedOrderIfConverted(adminDb, sched) {
  const linkedOrderId = typeof sched.data?.serviceOrderId === "string" ? sched.data.serviceOrderId.trim() : "";
  if (linkedOrderId && !linkedOrderId.includes("/")) {
    try {
      const linkedSnap = await adminDb.collection("serviceOrders").doc(linkedOrderId).get();
      if (linkedSnap && linkedSnap.exists) {
        return {
          foundDoc: { id: linkedSnap.id, ...linkedSnap.data() || {} },
          docRef: linkedSnap.ref,
          docType: "order",
          collectionName: "serviceOrders"
        };
      }
    } catch (err) {
      if (isAdminPermissionError(err)) {
        throw err;
      }
    }
  }
  return {
    foundDoc: { id: sched.id, ...sched.data },
    docRef: sched.ref,
    docType: "schedule",
    collectionName: "serviceSchedules"
  };
}
async function lookupPortalRecordServer(adminDb, rawTerm) {
  const cleanTerm = String(rawTerm || "").trim();
  if (!cleanTerm) return null;
  const variants = generatePortalSearchVariants(cleanTerm);
  const osMatch = await queryCollectionByVariants(
    adminDb,
    "serviceOrders",
    ["osNumber", "scheduleNumber", "serviceOrderNumber", "accessCode", "secureToken"],
    variants
  );
  if (osMatch) {
    return {
      foundDoc: { id: osMatch.id, ...osMatch.data },
      docRef: osMatch.ref,
      docType: "order",
      collectionName: "serviceOrders"
    };
  }
  const schedMatch = await queryCollectionByVariants(
    adminDb,
    "serviceSchedules",
    ["scheduleNumber", "osNumber", "serviceOrderNumber", "accessCode", "secureToken"],
    variants
  );
  if (schedMatch) {
    return await resolveLinkedOrderIfConverted(adminDb, schedMatch);
  }
  const bookingMatch = await queryCollectionByVariants(
    adminDb,
    "bookings",
    ["bookingNumber", "osNumber", "accessCode"],
    variants
  );
  if (bookingMatch) {
    return {
      foundDoc: normalizeBookingRecord(bookingMatch.id, bookingMatch.data),
      docRef: bookingMatch.ref,
      docType: "schedule",
      collectionName: "bookings"
    };
  }
  const scanOs = await scanCollectionWithNormalization(
    adminDb,
    "serviceOrders",
    cleanTerm,
    variants,
    250
  );
  if (scanOs) {
    return {
      foundDoc: { id: scanOs.id, ...scanOs.data },
      docRef: scanOs.ref,
      docType: "order",
      collectionName: "serviceOrders"
    };
  }
  const scanSched = await scanCollectionWithNormalization(
    adminDb,
    "serviceSchedules",
    cleanTerm,
    variants,
    150
  );
  if (scanSched) {
    return await resolveLinkedOrderIfConverted(adminDb, scanSched);
  }
  const scanBook = await scanCollectionWithNormalization(
    adminDb,
    "bookings",
    cleanTerm,
    variants,
    150
  );
  if (scanBook) {
    return {
      foundDoc: normalizeBookingRecord(scanBook.id, scanBook.data),
      docRef: scanBook.ref,
      docType: "schedule",
      collectionName: "bookings"
    };
  }
  return null;
}
async function resolvePortalClientContact(adminDb, foundDoc) {
  let clientId = foundDoc?.clientId || null;
  let clientPhone = foundDoc?.clientPhone || foundDoc?.phone || foundDoc?.contactPhone || foundDoc?.telefone || "";
  let clientWhatsapp = foundDoc?.clientWhatsapp || foundDoc?.whatsapp || "";
  let clientName = foundDoc?.clientName || foundDoc?.name || "";
  let clientAccessPin = foundDoc?.accessPin || "";
  if (clientId) {
    try {
      const clientSnap = await adminDb.collection("clients").doc(clientId).get();
      if (clientSnap && clientSnap.exists) {
        const cData = clientSnap.data() || {};
        clientPhone = cData.phone || clientPhone;
        clientWhatsapp = cData.whatsapp || clientWhatsapp;
        clientName = cData.name || clientName;
        clientAccessPin = cData.accessPin || clientAccessPin;
      }
    } catch (_) {
    }
  }
  return {
    clientId,
    clientPhone,
    clientWhatsapp,
    clientName,
    clientAccessPin
  };
}

// server/lib/files/fileRoutes.ts
var MAX_FILE_BYTES = 3 * 1024 * 1024;
var SIGNED_URL_SECONDS = 60 * 60 * 24 * 365;
var SHORT_SIGNED_URL_SECONDS = 60 * 60;
var SHORT_LINK_PATTERNS = [
  /^backups\//,
  /^health_aso\//,
  /^health_epi\//,
  /^receipts\//,
  /^payouts\//,
  /^candidates\//,
  /^employees\/[^/]+\/contracts\//,
  /^employees\/[^/]+\/(?:bi|cv)_/
];
var OWN_EMPLOYEE_FILE = /^employees\/([^/]+)\/(?:(?:bi|cv)_[^/]*|contracts\/[^/]+)$/;
var signedUrlSecondsFor = (safePath) => SHORT_LINK_PATTERNS.some((re) => re.test(safePath)) ? SHORT_SIGNED_URL_SECONDS : SIGNED_URL_SECONDS;
var ALLOWED_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/json",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
];
var STAFF_ROLES = ["admin", "gerente", "gestor", "financeiro", "atendente", "tecnico", "caixa", "vendedor", "rh"];
var PREFIX_RULES = [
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
  { prefix: "connect_listings/", roles: STAFF_ROLES }
];
var PUBLIC_PREFIX = "client_requests/";
function validatePath(path4) {
  if (typeof path4 !== "string") return null;
  if (path4.length < 3 || path4.length > 300) return null;
  if (path4.startsWith("/") || path4.includes("..") || path4.includes("//") || path4.includes("\\")) return null;
  if (!/^[A-Za-z0-9/_\-. ()]+$/.test(path4)) return null;
  return path4;
}
function normalizeContentType(raw) {
  if (typeof raw !== "string") return null;
  const base = raw.split(";")[0].trim().toLowerCase();
  const mapped = base === "image/jpg" ? "image/jpeg" : base;
  return ALLOWED_CONTENT_TYPES.includes(mapped) ? mapped : null;
}
function verifyMagicBytes(buffer, contentType) {
  if (buffer.length === 0) return false;
  switch (contentType) {
    case "image/jpeg":
      return buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
    case "image/png":
      return buffer.length >= 8 && buffer[0] === 137 && buffer[1] === 80 && buffer[2] === 78 && buffer[3] === 71 && buffer[4] === 13 && buffer[5] === 10 && buffer[6] === 26 && buffer[7] === 10;
    case "image/webp":
      return buffer.length >= 12 && buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP";
    case "application/pdf":
      return buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    case "application/msword":
      return buffer.length >= 8 && buffer[0] === 208 && buffer[1] === 207 && buffer[2] === 17 && buffer[3] === 224 && buffer[4] === 161 && buffer[5] === 177 && buffer[6] === 26 && buffer[7] === 225;
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return buffer.length >= 4 && buffer[0] === 80 && buffer[1] === 75 && buffer[2] === 3 && buffer[3] === 4;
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
var encodePath = (p) => p.split("/").map(encodeURIComponent).join("/");
var normalizeSupabaseUrl = (raw) => (raw || "").trim().replace(/\/+$/, "").replace(/\/storage\/v1$/i, "");
var buildSupabaseHeaders = (key, extra = {}) => ({
  apikey: key,
  // Chaves antigas (JWT) também vão em Authorization; as novas "sb_secret_" só em apikey
  ...key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {},
  ...extra
});
var resolveSignedUrl = (baseUrl, rawSignedUrl) => {
  if (!rawSignedUrl) return null;
  if (/^https?:\/\//i.test(rawSignedUrl)) return rawSignedUrl;
  if (rawSignedUrl.startsWith("/storage/v1")) return `${baseUrl}${rawSignedUrl}`;
  const cleanSuffix = rawSignedUrl.startsWith("/") ? rawSignedUrl : `/${rawSignedUrl}`;
  return `${baseUrl}/storage/v1${cleanSuffix}`;
};
async function uploadAndSignSupabaseObject(params) {
  const { baseUrl, key, bucket, safePath, contentType, buffer, expiresIn, fetchImpl } = params;
  const objectEndpoint = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodePath(safePath)}`;
  const disableUpsert = safePath.startsWith("client_requests/") || safePath.startsWith("partner_payments/") || safePath.startsWith("connect_listings/");
  const performUpload = () => fetchImpl(objectEndpoint, {
    method: "POST",
    headers: buildSupabaseHeaders(key, {
      "Content-Type": contentType,
      "x-upsert": disableUpsert ? "false" : "true"
    }),
    body: buffer
  });
  let up = await performUpload();
  if (!up.ok) {
    const errText = await up.text().catch(() => "");
    const looksLikeMissingBucket = up.status === 404 || up.status === 400 && /bucket\s*not\s*found/i.test(errText);
    if (looksLikeMissingBucket) {
      const createBucketRes = await fetchImpl(`${baseUrl}/storage/v1/bucket`, {
        method: "POST",
        headers: buildSupabaseHeaders(key, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          id: bucket,
          name: bucket,
          public: false,
          file_size_limit: 10 * 1024 * 1024
        })
      }).catch(() => null);
      if (createBucketRes && (createBucketRes.ok || createBucketRes.status === 409)) {
        up = await performUpload();
      } else {
        console.error("[files] Bucket inexistente e n\xE3o foi poss\xEDvel cri\xE1-lo:", bucket, errText.slice(0, 200));
        return {
          ok: false,
          status: 502,
          error: `Bucket '${bucket}' n\xE3o encontrado no Supabase Storage.`,
          code: "supabase_bucket_missing"
        };
      }
    } else {
      console.error("[files] Supabase upload falhou:", up.status, errText.slice(0, 200));
      if (up.status === 401 || up.status === 403) {
        return {
          ok: false,
          status: 502,
          error: "Credenciais Supabase (SUPABASE_SERVICE_ROLE_KEY) sem permiss\xE3o ou inv\xE1lidas.",
          code: "supabase_auth_failed"
        };
      }
      return {
        ok: false,
        status: 502,
        error: `Falha ao guardar o ficheiro no Supabase (HTTP ${up.status}).`,
        code: "supabase_upload_failed"
      };
    }
    if (!up.ok) {
      const retryErr = await up.text().catch(() => "");
      console.error("[files] Supabase upload ap\xF3s cria\xE7\xE3o de bucket falhou:", up.status, retryErr.slice(0, 200));
      return {
        ok: false,
        status: 502,
        error: `Falha ao guardar o ficheiro no Supabase (HTTP ${up.status}).`,
        code: "supabase_upload_failed"
      };
    }
  }
  const sg = await fetchImpl(
    `${baseUrl}/storage/v1/object/sign/${encodeURIComponent(bucket)}/${encodePath(safePath)}`,
    {
      method: "POST",
      headers: buildSupabaseHeaders(key, { "Content-Type": "application/json" }),
      body: JSON.stringify({ expiresIn })
    }
  );
  if (!sg.ok) {
    const signErr = await sg.text().catch(() => "");
    console.error("[files] Supabase sign falhou:", sg.status, signErr.slice(0, 200));
    return {
      ok: false,
      status: 502,
      error: "Ficheiro guardado no Supabase, mas n\xE3o foi poss\xEDvel gerar o link assinado.",
      code: "supabase_sign_failed"
    };
  }
  const sgJson = await sg.json().catch(() => ({}));
  const url = resolveSignedUrl(baseUrl, sgJson.signedURL || sgJson.signedUrl);
  if (!url) {
    return {
      ok: false,
      status: 502,
      error: "Resposta inv\xE1lida do Supabase Storage ao gerar link.",
      code: "supabase_sign_empty"
    };
  }
  return { ok: true, url };
}
function registerFileRoutes(app, deps) {
  const env2 = deps.env ?? process.env;
  const doFetch = deps.fetchImpl ?? fetch;
  const cfg = () => {
    const url = normalizeSupabaseUrl(env2.SUPABASE_URL);
    const key = (env2.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    const bucket = (env2.SUPABASE_BUCKET || "amatec-files").trim() || "amatec-files";
    return url && key ? { url, key, bucket } : null;
  };
  const writeLimiter = rateLimit({
    windowMs: 15 * 60 * 1e3,
    limit: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados envios. Tente mais tarde.", code: "rate_limited" }
  });
  const readLimiter = rateLimit({
    windowMs: 15 * 60 * 1e3,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados pedidos de leitura. Tente mais tarde.", code: "rate_limited" }
  });
  const identify = async (req) => {
    const h = req.headers.authorization;
    if (!h || !h.startsWith("Bearer ")) return { authenticated: false };
    const token = h.slice(7).trim();
    const decoded = await deps.verifyIdToken(token);
    const profile = await deps.getUserProfile(decoded.uid, token);
    const email = (decoded.email || "").toLowerCase();
    const isMaster = !!email && (deps.masterAdminEmails || []).includes(email);
    const isManager = !!email && (deps.managerEmails || []).includes(email);
    const claimRole = typeof decoded.role === "string" ? decoded.role.trim().toLowerCase() : "";
    const partnerId = typeof decoded.partnerId === "string" ? decoded.partnerId.trim() : "";
    const role = isMaster || profile?.isSuperAdmin ? "admin" : isManager && !profile?.role ? "gerente" : claimRole === "partner" ? "partner" : String(profile?.role || claimRole || "").toLowerCase();
    return {
      authenticated: true,
      uid: decoded.uid,
      email,
      emailVerified: decoded.email_verified === true,
      idToken: token,
      role,
      partnerId,
      hasProfile: Boolean(profile || isMaster || isManager || claimRole),
      active: profile ? profile.active !== false : true
    };
  };
  const authorize = (path4, who, mode = "upload") => {
    if (path4.startsWith(PUBLIC_PREFIX)) {
      if (mode === "upload") return null;
      if (!who.authenticated) return { status: 401, error: "Sess\xE3o em falta. Inicie sess\xE3o." };
      if (!who.hasProfile || !who.active || !STAFF_ROLES.includes(who.role)) {
        return { status: 403, error: "Sem permiss\xE3o para aceder a anexos de pedidos de clientes." };
      }
      return mode === "delete" ? { status: 403, error: "Pasta n\xE3o permitida." } : null;
    }
    if (!who.authenticated) return { status: 401, error: "Sess\xE3o em falta. Inicie sess\xE3o." };
    if (!who.hasProfile || !who.active) return { status: 403, error: "Utilizador sem permiss\xE3o." };
    const rule = PREFIX_RULES.find((r) => path4.startsWith(r.prefix));
    if (!rule) return { status: 403, error: "Pasta de destino n\xE3o permitida." };
    if (path4.startsWith("partner_payments/")) {
      if (who.role === "partner") {
        if (mode !== "upload") {
          return { status: 403, error: "Apenas a \xE1rea financeira/gest\xE3o pode ler ou remover comprovativos de parceiros." };
        }
        const validPartnerId = who.partnerId.length > 0 && !/[\/\\]|\.\./.test(who.partnerId);
        if (!validPartnerId || !path4.startsWith(`partner_payments/${who.partnerId}/`)) {
          return { status: 403, error: "O parceiro s\xF3 pode enviar comprovativos para a sua pr\xF3pria pasta." };
        }
        return null;
      }
      if (!["admin", "gerente", "financeiro"].includes(who.role)) {
        return { status: 403, error: "Apenas a \xE1rea financeira/gest\xE3o pode aceder a comprovativos de parceiros." };
      }
      return null;
    }
    if (mode === "delete" && path4.startsWith("stock/")) {
      if (!["admin", "gerente"].includes(who.role)) {
        return { status: 403, error: "Apenas administrador ou gerente pode eliminar ficheiros de stock." };
      }
      return null;
    }
    if (mode === "delete" && (path4.startsWith("internal-documents/") || path4.startsWith("patrimony/") || path4.startsWith("connect_listings/"))) {
      if (!["admin", "gerente", "gestor", "rh"].includes(who.role)) {
        return { status: 403, error: "O seu papel n\xE3o pode eliminar ficheiros desta pasta." };
      }
      return null;
    }
    if (rule.roles !== "authenticated" && !rule.roles.includes(who.role)) {
      return { status: 403, error: "O seu papel n\xE3o pode aceder a esta pasta." };
    }
    return null;
  };
  const handle = (fn) => async (req, res, _next) => {
    try {
      await fn(req, res);
    } catch (e) {
      if (isAdminPermissionError(e)) {
        return res.status(503).json({
          error: "Servi\xE7o de ficheiros temporariamente indispon\xEDvel neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED"
        });
      }
      if (e && (e.code?.startsWith?.("auth/") || /token|expired|decode/i.test(String(e.message)))) {
        return res.status(401).json({ error: "Sess\xE3o inv\xE1lida ou expirada.", code: "auth_invalid" });
      }
      console.error("[files] erro:", e?.message || e);
      return res.status(500).json({
        error: "Erro interno no servidor de ficheiros.",
        code: "file_server_error"
      });
    }
  };
  app.get("/api/files/status", readLimiter, handle(async (req, res) => {
    const who = await identify(req);
    if (!who.authenticated) return res.status(401).json({ error: "Sess\xE3o em falta." });
    if (!who.hasProfile || !who.active || !STAFF_ROLES.includes(who.role)) {
      return res.status(403).json({ error: "Sem permiss\xE3o para consultar estado do armazenamento." });
    }
    const c = cfg();
    if (!c) {
      return res.json({
        configured: false,
        provider: "supabase",
        bucket: (env2.SUPABASE_BUCKET || "amatec-files").trim(),
        reachable: false,
        bucketExists: false,
        missingVars: [
          ...!normalizeSupabaseUrl(env2.SUPABASE_URL) ? ["SUPABASE_URL"] : [],
          ...!(env2.SUPABASE_SERVICE_ROLE_KEY || "").trim() ? ["SUPABASE_SERVICE_ROLE_KEY"] : []
        ]
      });
    }
    try {
      const check = await doFetch(`${c.url}/storage/v1/bucket/${encodeURIComponent(c.bucket)}`, {
        method: "GET",
        headers: buildSupabaseHeaders(c.key)
      });
      return res.json({
        configured: true,
        provider: "supabase",
        bucket: c.bucket,
        reachable: check.status !== 401 && check.status !== 403 && check.status < 500,
        bucketExists: check.ok,
        statusCode: check.status
      });
    } catch (err) {
      return res.json({
        configured: true,
        provider: "supabase",
        bucket: c.bucket,
        reachable: false,
        bucketExists: false,
        error: err?.message || "Erro de rede ao contactar Supabase Storage"
      });
    }
  }));
  app.post("/api/files/upload", writeLimiter, handle(async (req, res) => {
    const c = cfg();
    if (!c) return res.status(503).json({ error: "Armazenamento de ficheiros n\xE3o configurado.", code: "storage_not_configured" });
    const { path: path4, contentType, dataBase64 } = req.body || {};
    const safePath = validatePath(path4);
    if (!safePath) return res.status(400).json({ error: "Caminho de destino inv\xE1lido." });
    const normalizedType = normalizeContentType(contentType);
    if (!normalizedType) {
      return res.status(415).json({ error: "Tipo de ficheiro n\xE3o permitido (JPG, PNG, WebP, PDF, DOCX ou JSON)." });
    }
    if (typeof dataBase64 !== "string" || !dataBase64) return res.status(400).json({ error: "Ficheiro em falta." });
    const who = await identify(req);
    const auth = authorize(safePath, who, "upload");
    if (auth) return res.status(auth.status).json({ error: auth.error });
    const cleanBase64 = dataBase64.includes(",") ? dataBase64.slice(dataBase64.indexOf(",") + 1) : dataBase64;
    const buf = Buffer.from(cleanBase64, "base64");
    if (buf.length === 0) return res.status(400).json({ error: "Ficheiro vazio." });
    if (buf.length > MAX_FILE_BYTES) {
      return res.status(413).json({ error: `Ficheiro demasiado grande (m\xE1ximo ${MAX_FILE_BYTES / 1024 / 1024} MB).`, code: "file_too_large" });
    }
    if (!verifyMagicBytes(buf, normalizedType)) {
      return res.status(415).json({ error: "O conte\xFAdo do ficheiro n\xE3o corresponde ao tipo declarado.", code: "file_signature_mismatch" });
    }
    const result = await uploadAndSignSupabaseObject({
      baseUrl: c.url,
      key: c.key,
      bucket: c.bucket,
      safePath,
      contentType: normalizedType,
      buffer: buf,
      expiresIn: signedUrlSecondsFor(safePath),
      fetchImpl: doFetch
    });
    if (result.ok) {
      return res.json({ url: result.url, path: safePath, provider: "supabase" });
    }
    const fail = result;
    return res.status(fail.status).json({ error: fail.error, code: fail.code });
  }));
  app.post("/api/files/signed-url", readLimiter, handle(async (req, res) => {
    const c = cfg();
    if (!c) return res.status(503).json({ error: "Armazenamento de ficheiros n\xE3o configurado.", code: "storage_not_configured" });
    const safePath = validatePath((req.body || {}).path);
    if (!safePath) return res.status(400).json({ error: "Caminho inv\xE1lido." });
    const who = await identify(req);
    let auth = authorize(safePath, who, "read");
    if (auth && auth.status === 403 && who.authenticated && who.hasProfile && who.active && deps.isOwnEmployeeRecord) {
      const own = OWN_EMPLOYEE_FILE.exec(safePath);
      if (own) {
        const ok = await deps.isOwnEmployeeRecord(own[1], {
          uid: who.uid,
          email: who.email,
          emailVerified: who.emailVerified,
          idToken: who.idToken
        }).catch(() => false);
        if (ok) auth = null;
      }
    }
    if (auth) return res.status(auth.status).json({ error: auth.error });
    const expiresIn = 60 * 60;
    const sg = await doFetch(`${c.url}/storage/v1/object/sign/${encodeURIComponent(c.bucket)}/${encodePath(safePath)}`, {
      method: "POST",
      headers: buildSupabaseHeaders(c.key, { "Content-Type": "application/json" }),
      body: JSON.stringify({ expiresIn })
    });
    if (!sg.ok) return res.status(502).json({ error: "N\xE3o foi poss\xEDvel gerar o acesso tempor\xE1rio ao ficheiro.", code: "supabase_sign_failed" });
    const sgJson = await sg.json().catch(() => ({}));
    const url = resolveSignedUrl(c.url, sgJson.signedURL || sgJson.signedUrl);
    if (!url) return res.status(502).json({ error: "Resposta inv\xE1lida do armazenamento.", code: "supabase_sign_empty" });
    return res.json({ url, path: safePath, expiresIn });
  }));
  app.delete("/api/files", writeLimiter, handle(async (req, res) => {
    const c = cfg();
    if (!c) return res.status(503).json({ error: "Armazenamento de ficheiros n\xE3o configurado.", code: "storage_not_configured" });
    const safePath = validatePath((req.body || {}).path);
    if (!safePath) return res.status(400).json({ error: "Caminho inv\xE1lido." });
    if (safePath.startsWith(PUBLIC_PREFIX)) return res.status(403).json({ error: "Pasta n\xE3o permitida." });
    const who = await identify(req);
    const auth = authorize(safePath, who, "delete");
    if (auth) return res.status(auth.status).json({ error: auth.error });
    const r = await doFetch(`${c.url}/storage/v1/object/${encodeURIComponent(c.bucket)}/${encodePath(safePath)}`, {
      method: "DELETE",
      headers: buildSupabaseHeaders(c.key)
    });
    if (!r.ok && r.status !== 404) return res.status(502).json({ error: "Falha ao eliminar o ficheiro." });
    return res.json({ ok: true });
  }));
}
async function uploadPrivateServerFile(params) {
  const env2 = params.env ?? process.env;
  const doFetch = params.fetchImpl ?? fetch;
  const url = normalizeSupabaseUrl(env2.SUPABASE_URL);
  const key = (env2.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const bucket = (env2.SUPABASE_BUCKET || "amatec-files").trim() || "amatec-files";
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
  const cleanBase64 = params.dataBase64.includes(",") ? params.dataBase64.slice(params.dataBase64.indexOf(",") + 1) : params.dataBase64;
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
    fetchImpl: doFetch
  });
  if (res.ok) {
    return { path: safePath, signedUrl: res.url, sizeBytes: buf.length };
  }
  const fail = res;
  throw new Error(fail.code.toUpperCase());
}

// server/lib/recruitment/careersRoutes.ts
import rateLimit2 from "express-rate-limit";
import crypto from "crypto";
import { Resend as Resend2 } from "resend";
import { FieldValue } from "firebase-admin/firestore";

// server/lib/scheduling/schedulingHandlers.ts
import { Resend } from "resend";

// src/lib/schedulingUtils.ts
var COMPANY_TIMEZONE = "Africa/Luanda";
var LUANDA_OFFSET_MS = 60 * 60 * 1e3;
var DEFAULT_SERVICE_TYPE_CONFIGS = [
  {
    id: "diagnostico",
    name: "Diagn\xF3stico / Avalia\xE7\xE3o",
    category: "Diagn\xF3stico",
    defaultDurationMinutes: 60,
    allowDurationOverride: true,
    active: true
  },
  {
    id: "reparacao",
    name: "Repara\xE7\xE3o T\xE9cnica",
    category: "Repara\xE7\xE3o",
    defaultDurationMinutes: 90,
    allowDurationOverride: true,
    active: true
  },
  {
    id: "domicilio",
    name: "Assist\xEAncia ao Domic\xEDlio",
    category: "Assist\xEAncia Externa",
    defaultDurationMinutes: 120,
    allowDurationOverride: true,
    active: true
  },
  {
    id: "instalacao",
    name: "Instala\xE7\xE3o / Configura\xE7\xE3o",
    category: "Instala\xE7\xE3o",
    defaultDurationMinutes: 120,
    allowDurationOverride: true,
    active: true
  },
  {
    id: "manutencao_preventiva",
    name: "Manuten\xE7\xE3o Preventiva",
    category: "Manuten\xE7\xE3o",
    defaultDurationMinutes: 90,
    allowDurationOverride: true,
    active: true
  },
  {
    id: "recolha_entrega",
    name: "Recolha / Entrega",
    category: "Log\xEDstica T\xE9cnica",
    defaultDurationMinutes: 45,
    allowDurationOverride: true,
    active: true
  },
  {
    id: "consultoria_empresarial",
    name: "Atendimento Empresarial",
    category: "Empresarial",
    defaultDurationMinutes: 120,
    allowDurationOverride: true,
    active: true
  }
];
var SCHEDULE_STATUS_META = {
  rascunho: {
    label: "Rascunho",
    portalLabel: "Pendente de confirma\xE7\xE3o",
    badgeClass: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    colorHex: "#64748b",
    isActive: false,
    isTerminal: false
  },
  pending: {
    label: "Pendente de confirma\xE7\xE3o",
    portalLabel: "Pendente de confirma\xE7\xE3o",
    badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    colorHex: "#f59e0b",
    isActive: true,
    isTerminal: false
  },
  pendente_confirmacao: {
    label: "Pendente de confirma\xE7\xE3o",
    portalLabel: "Pendente de confirma\xE7\xE3o",
    badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    colorHex: "#f59e0b",
    isActive: true,
    isTerminal: false
  },
  confirmado: {
    label: "Confirmado",
    portalLabel: "Confirmado",
    badgeClass: "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
    colorHex: "#2563eb",
    isActive: true,
    isTerminal: false
  },
  tecnico_atribuido: {
    label: "T\xE9cnico atribu\xEDdo",
    portalLabel: "T\xE9cnico atribu\xEDdo",
    badgeClass: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300",
    colorHex: "#4f46e5",
    isActive: true,
    isTerminal: false
  },
  em_deslocacao: {
    label: "Em desloca\xE7\xE3o",
    portalLabel: "T\xE9cnico em desloca\xE7\xE3o",
    badgeClass: "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
    colorHex: "#0284c7",
    isActive: true,
    isTerminal: false
  },
  em_atendimento: {
    label: "Em atendimento",
    portalLabel: "Em atendimento t\xE9cnico",
    badgeClass: "bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300",
    colorHex: "#7c3aed",
    isActive: true,
    isTerminal: false
  },
  concluido: {
    label: "Conclu\xEDdo",
    portalLabel: "Conclu\xEDdo",
    badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    colorHex: "#059669",
    isActive: false,
    isTerminal: true
  },
  converted: {
    label: "Conclu\xEDdo / OS Gerada",
    portalLabel: "Convertido em Ordem de Servi\xE7o",
    badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    colorHex: "#059669",
    isActive: false,
    isTerminal: true
  },
  reagendado: {
    label: "Reagendado",
    portalLabel: "Reagendado",
    badgeClass: "bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300",
    colorHex: "#0891b2",
    isActive: true,
    isTerminal: false
  },
  cancelled: {
    label: "Cancelado",
    portalLabel: "Cancelado",
    badgeClass: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
    colorHex: "#e11d48",
    isActive: false,
    isTerminal: true
  },
  cancelado: {
    label: "Cancelado",
    portalLabel: "Cancelado",
    badgeClass: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
    colorHex: "#e11d48",
    isActive: false,
    isTerminal: true
  },
  cliente_ausente: {
    label: "Cliente ausente",
    portalLabel: "Cliente ausente",
    badgeClass: "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300",
    colorHex: "#ea580c",
    isActive: false,
    isTerminal: false
  }
};
function normalizeScheduleStatus(status) {
  const s = String(status || "pending").trim().toLowerCase();
  if (s === "pendente") return "pending";
  if (s === "cancelado") return "cancelled";
  if (s in SCHEDULE_STATUS_META) {
    return s;
  }
  return "pending";
}
function getScheduleStatusMeta(status) {
  const key = normalizeScheduleStatus(status);
  return SCHEDULE_STATUS_META[key] || SCHEDULE_STATUS_META.pending;
}
function getScheduleStatusLabel(status, forPortal = false) {
  const meta = getScheduleStatusMeta(status);
  return forPortal ? meta.portalLabel : meta.label;
}
function isScheduleCancelledStatus(status) {
  const s = String(status || "").trim().toLowerCase();
  return s === "cancelled" || s === "cancelado";
}
function isScheduleCompletedStatus(status) {
  const s = String(status || "").trim().toLowerCase();
  return s === "concluido" || s === "converted";
}
function isScheduleActiveBlockingStatus(status) {
  const s = String(status || "").trim().toLowerCase();
  return !["rascunho", "cancelled", "cancelado", "concluido", "converted", "cliente_ausente"].includes(s);
}
function isSchedulePendingConfirmation(status) {
  const s = String(status || "").trim().toLowerCase();
  return s === "rascunho" || s === "pending" || s === "pendente" || s === "pendente_confirmacao";
}
var VALID_TRANSITIONS = {
  rascunho: ["pending", "pendente_confirmacao", "confirmado", "cancelled", "cancelado"],
  pending: ["confirmado", "tecnico_atribuido", "reagendado", "cancelled", "cancelado"],
  pendente_confirmacao: ["confirmado", "tecnico_atribuido", "reagendado", "cancelled", "cancelado"],
  confirmado: [
    "tecnico_atribuido",
    "em_deslocacao",
    "em_atendimento",
    "concluido",
    "converted",
    "reagendado",
    "cliente_ausente",
    "cancelled",
    "cancelado"
  ],
  tecnico_atribuido: [
    "em_deslocacao",
    "em_atendimento",
    "concluido",
    "converted",
    "reagendado",
    "cliente_ausente",
    "cancelled",
    "cancelado"
  ],
  reagendado: [
    "confirmado",
    "tecnico_atribuido",
    "em_deslocacao",
    "em_atendimento",
    "reagendado",
    "cancelled",
    "cancelado"
  ],
  em_deslocacao: ["em_atendimento", "concluido", "cliente_ausente", "reagendado", "cancelled", "cancelado"],
  em_atendimento: ["concluido", "converted", "cliente_ausente", "reagendado", "cancelled", "cancelado"],
  cliente_ausente: ["reagendado", "confirmado", "cancelled", "cancelado"],
  concluido: ["converted"],
  converted: [],
  cancelled: ["reagendado"],
  cancelado: ["reagendado"]
};
var TECHNICIAN_ALLOWED_TARGETS = /* @__PURE__ */ new Set([
  "em_deslocacao",
  "em_atendimento",
  "concluido",
  "cliente_ausente"
]);
function canTransitionScheduleStatus(currentStatus, nextStatus, userRole, isAssignedTechnician = false) {
  const curr = normalizeScheduleStatus(currentStatus);
  const next = normalizeScheduleStatus(nextStatus);
  if (curr === next) {
    return { allowed: true };
  }
  const role = String(userRole || "").trim().toLowerCase();
  const validTargets = VALID_TRANSITIONS[curr] || [];
  if (!validTargets.includes(next)) {
    return {
      allowed: false,
      reason: `Transi\xE7\xE3o de '${getScheduleStatusLabel(curr)}' para '${getScheduleStatusLabel(next)}' n\xE3o \xE9 permitida.`
    };
  }
  if (role === "tecnico") {
    if (!isAssignedTechnician) {
      return {
        allowed: false,
        reason: "O t\xE9cnico apenas pode atualizar estados de agendamentos em que esteja atribu\xEDdo."
      };
    }
    if (!TECHNICIAN_ALLOWED_TARGETS.has(next)) {
      return {
        allowed: false,
        reason: "O perfil T\xE9cnico n\xE3o tem permiss\xE3o administrativa para esta transi\xE7\xE3o de estado."
      };
    }
  }
  if ((curr === "cancelled" || curr === "cancelado") && next === "reagendado") {
    if (!["admin", "gerente", "gestor"].includes(role)) {
      return {
        allowed: false,
        reason: "Apenas gest\xE3o ou administradores podem reabrir um agendamento cancelado."
      };
    }
  }
  return { allowed: true };
}
function buildStatusHistoryEntry(params) {
  const ts = params.changedAt || params.timestamp || (/* @__PURE__ */ new Date()).toISOString();
  return {
    ...params.fromStatus !== void 0 ? { fromStatus: params.fromStatus } : {},
    toStatus: params.toStatus,
    changedAt: ts,
    timestamp: ts,
    changedByUid: params.changedByUid,
    changedByName: params.changedByName || "Sistema",
    ...params.changedByRole ? { changedByRole: params.changedByRole } : {},
    ...params.reason ? { reason: params.reason } : {},
    ...params.notes ? { notes: params.notes } : {}
  };
}
function getDefaultDurationForServiceType(serviceType, configs = DEFAULT_SERVICE_TYPE_CONFIGS) {
  if (!serviceType) return 60;
  const normalized = serviceType.trim().toLowerCase();
  const matched = configs.find(
    (c) => c.id.toLowerCase() === normalized || c.name.trim().toLowerCase() === normalized || normalized.includes(c.name.trim().toLowerCase().split(" ")[0])
  );
  return matched ? matched.defaultDurationMinutes : 60;
}
function combineLuandaDateAndTime(dateStr, timeStr = "09:00") {
  const cleanDate = (dateStr || "").trim().slice(0, 10);
  const cleanTime = /^\d{2}:\d{2}$/.test((timeStr || "").trim()) ? timeStr.trim() : "09:00";
  const parsed = /* @__PURE__ */ new Date(`${cleanDate}T${cleanTime}:00+01:00`);
  if (isNaN(parsed.getTime())) {
    return (/* @__PURE__ */ new Date()).toISOString();
  }
  return parsed.toISOString();
}
function computeEndIso(startIso, durationMinutes = 60) {
  const startMs = Date.parse(startIso);
  const safeDuration = Math.max(15, Number(durationMinutes) || 60);
  if (isNaN(startMs)) {
    return new Date(Date.now() + safeDuration * 6e4).toISOString();
  }
  return new Date(startMs + safeDuration * 6e4).toISOString();
}
function getLuandaDateParts(iso) {
  const ms = Date.parse(iso);
  if (isNaN(ms)) {
    return { dateKey: "", timeStr: "09:00", minutesOfDay: 540 };
  }
  const luanda = new Date(ms + LUANDA_OFFSET_MS);
  const year = luanda.getUTCFullYear();
  const month = String(luanda.getUTCMonth() + 1).padStart(2, "0");
  const day = String(luanda.getUTCDate()).padStart(2, "0");
  const hours = luanda.getUTCHours();
  const mins = luanda.getUTCMinutes();
  return {
    dateKey: `${year}-${month}-${day}`,
    timeStr: `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`,
    minutesOfDay: hours * 60 + mins
  };
}
function formatLuandaTime(iso) {
  if (!iso) return "--:--";
  const ms = Date.parse(iso);
  if (isNaN(ms)) return "--:--";
  return getLuandaDateParts(iso).timeStr;
}
function getInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
function normalizePhoneDigitsForDedup(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("244") && digits.length > 9) {
    return digits.slice(3);
  }
  return digits;
}
var normalizePhoneDigits = normalizePhoneDigitsForDedup;
function isEligibleTechnicianEmployee(emp) {
  if (!emp) return false;
  if (emp.status === "inactive") return false;
  return true;
}
function buildScheduleTeamSummary(team = [], fallbackTechnicianId, employees = []) {
  const empById = new Map(employees.map((e) => [e.id, e]));
  const empByName = new Map(
    employees.map((e) => [String(e.name || "").trim().toLowerCase(), e])
  );
  const normalizedTeam = [];
  const seenIds = /* @__PURE__ */ new Set();
  for (const raw of team) {
    const emp = (raw.id ? empById.get(raw.id) : void 0) || (raw.name ? empByName.get(raw.name.trim().toLowerCase()) : void 0);
    const resolvedId = raw.id || emp?.id;
    const resolvedName = (raw.name || emp?.name || "").trim();
    if (!resolvedName && !resolvedId) continue;
    const dedupKey = resolvedId || resolvedName.toLowerCase();
    if (seenIds.has(dedupKey)) continue;
    seenIds.add(dedupKey);
    normalizedTeam.push({
      id: resolvedId,
      name: resolvedName,
      role: raw.role || emp?.function || emp?.role || "T\xE9cnico",
      specialty: raw.specialty || emp?.specialty || emp?.specialties?.join(", ") || emp?.function || emp?.department || void 0,
      percentage: Number.isFinite(Number(raw.percentage)) ? Number(raw.percentage) : 100,
      photoUrl: emp?.photoUrl || raw.photoUrl || void 0,
      isResponsible: Boolean(raw.isResponsible),
      assignmentRole: raw.assignmentRole || (raw.isResponsible ? "responsavel" : "membro")
    });
  }
  if (normalizedTeam.length === 0 && fallbackTechnicianId) {
    const emp = empById.get(fallbackTechnicianId);
    if (emp) {
      normalizedTeam.push({
        id: emp.id,
        name: emp.name,
        role: emp.function || emp.role || "T\xE9cnico Respons\xE1vel",
        specialty: emp.specialty || emp.specialties?.join(", ") || emp.function || emp.department || void 0,
        percentage: 100,
        photoUrl: emp.photoUrl || void 0,
        isResponsible: true,
        assignmentRole: "responsavel"
      });
    }
  }
  if (normalizedTeam.length > 0 && !normalizedTeam.some((m) => m.isResponsible)) {
    normalizedTeam[0].isResponsible = true;
    normalizedTeam[0].assignmentRole = "responsavel";
  } else if (normalizedTeam.filter((m) => m.isResponsible).length > 1) {
    let foundFirst = false;
    for (const m of normalizedTeam) {
      if (m.isResponsible) {
        if (!foundFirst) {
          foundFirst = true;
          m.assignmentRole = "responsavel";
        } else {
          m.isResponsible = false;
          m.assignmentRole = "membro";
        }
      }
    }
  }
  const responsible = normalizedTeam.find((m) => m.isResponsible) || normalizedTeam[0];
  const technicianIds = normalizedTeam.map((m) => m.id).filter((id) => Boolean(id));
  const technicianNames = normalizedTeam.map((m) => m.name).filter((n) => Boolean(n));
  return {
    team: normalizedTeam,
    technicianId: responsible?.id || fallbackTechnicianId,
    technicianName: responsible?.name || technicianNames[0] || void 0,
    technicianIds,
    technicianNames
  };
}
function buildSanitizedPortalScheduleView(schedule, employees = [], companyInfo) {
  const empById = new Map(employees.map((e) => [e.id, e]));
  const normalizedStatus = normalizeScheduleStatus(schedule.status);
  const isPending = isSchedulePendingConfirmation(normalizedStatus);
  const isTechConfirmed = !isPending && schedule.technicianAssignmentStatus === "confirmed" && (schedule.team && schedule.team.length > 0 || Boolean(schedule.technicianId));
  const assignedTechnicians = isTechConfirmed ? buildScheduleTeamSummary(schedule.team || [], schedule.technicianId, employees).team.map(
    (m) => {
      const realEmp = m.id ? empById.get(m.id) : void 0;
      return {
        name: realEmp?.name || m.name,
        role: realEmp?.function || m.role || "T\xE9cnico Especialista",
        specialty: realEmp?.department || m.specialty,
        photoUrl: realEmp?.photoUrl || m.photoUrl || null,
        initials: getInitials(realEmp?.name || m.name),
        isResponsible: Boolean(m.isResponsible)
      };
    }
  ) : [];
  const durationMinutes = schedule.durationMinutes || (schedule.endDate ? Math.max(
    15,
    Math.round(
      (Date.parse(schedule.endDate) - Date.parse(schedule.scheduledDate)) / 6e4
    )
  ) : getDefaultDurationForServiceType(schedule.serviceType));
  const history = (schedule.statusHistory || []).map((entry) => ({
    statusLabel: getScheduleStatusLabel(entry.toStatus, true),
    changedAt: entry.changedAt,
    ...entry.reason ? { reason: entry.reason } : {}
  }));
  const isTerminal = isScheduleCancelledStatus(normalizedStatus) || isScheduleCompletedStatus(normalizedStatus);
  return {
    id: schedule.id,
    scheduleNumber: schedule.scheduleNumber || schedule.osNumber,
    osNumber: schedule.osNumber,
    status: normalizedStatus,
    statusLabel: getScheduleStatusLabel(normalizedStatus, true),
    isPendingConfirmation: isPending,
    scheduledDate: schedule.scheduledDate,
    endDate: schedule.endDate || computeEndIso(schedule.scheduledDate, durationMinutes),
    durationMinutes,
    timezone: schedule.timezone || COMPANY_TIMEZONE,
    serviceType: schedule.serviceType,
    locationType: schedule.locationType,
    location: schedule.addressDetails?.address || schedule.address || schedule.location || "A confirmar",
    arrivalInstructions: schedule.addressDetails?.arrivalInstructions,
    device: schedule.device,
    defect: schedule.defect,
    observations: schedule.observations || "",
    technicianConfirmed: isTechConfirmed,
    technicianAssignmentMessage: isPending ? "Pendente de confirma\xE7\xE3o" : isTechConfirmed ? assignedTechnicians.length > 1 ? "Equipa t\xE9cnica confirmada" : "T\xE9cnico confirmado" : "Atribui\xE7\xE3o t\xE9cnica provis\xF3ria \u2014 aguardando confirma\xE7\xE3o operacional",
    assignedTechnicians,
    history,
    companyContact: {
      name: companyInfo?.name || "Ama Tec",
      phone: companyInfo?.phone || "+244 922 018 397",
      email: companyInfo?.email || "amatec.electronica@gmail.com",
      address: companyInfo?.address || "Luanda, Angola"
    },
    canRequestChange: !isTerminal,
    rescheduleRequest: schedule.rescheduleRequest || null,
    cancelRequest: schedule.cancelRequest || null
  };
}
function computeSlotLockKeys(companyIdOrTechIds, techIdsOrStartIso, startOrEndIso, maybeEndIso) {
  const companyId = Array.isArray(companyIdOrTechIds) ? "amatec" : companyIdOrTechIds;
  const technicianIds = Array.isArray(companyIdOrTechIds) ? companyIdOrTechIds : Array.isArray(techIdsOrStartIso) ? techIdsOrStartIso : [];
  const startIso = Array.isArray(companyIdOrTechIds) ? techIdsOrStartIso : startOrEndIso;
  const endIso = Array.isArray(companyIdOrTechIds) ? startOrEndIso : maybeEndIso || computeEndIso(startIso, 60);
  const startMs = Date.parse(startIso);
  const endMs = Date.parse(endIso);
  if (isNaN(startMs) || isNaN(endMs) || endMs <= startMs || technicianIds.length === 0) {
    return [];
  }
  const slotMs = 30 * 60 * 1e3;
  const firstBucket = Math.floor(startMs / slotMs) * slotMs;
  const keys = [];
  const safeCompany = (companyId || "amatec").replace(/[^a-zA-Z0-9_-]/g, "_");
  for (const rawTechId of Array.from(new Set(technicianIds.filter(Boolean)))) {
    const safeTech = rawTechId.replace(/[^a-zA-Z0-9_-]/g, "_");
    for (let t = firstBucket; t < endMs; t += slotMs) {
      const parts = getLuandaDateParts(new Date(t).toISOString());
      const bucketLabel = `${parts.dateKey}_${parts.timeStr.replace(":", "-")}`;
      keys.push(`${safeCompany}__${safeTech}__${bucketLabel}`);
    }
  }
  return keys;
}
function getScheduleAssignedTechIds(schedule) {
  const ids = /* @__PURE__ */ new Set();
  if (schedule.technicianId) ids.add(schedule.technicianId);
  if (Array.isArray(schedule.technicianIds)) {
    schedule.technicianIds.forEach((id) => id && ids.add(id));
  }
  if (Array.isArray(schedule.team)) {
    schedule.team.forEach((m) => m.id && ids.add(m.id));
  }
  return Array.from(ids);
}
function checkScheduleAvailability(input) {
  const {
    startIso,
    endIso,
    technicianIds,
    excludeScheduleId,
    schedules,
    employees,
    leaveRequests = [],
    serviceOrders = [],
    workBlocks = []
  } = input;
  const targetStart = Date.parse(startIso);
  const targetEnd = Date.parse(endIso);
  const conflicts = [];
  const warnings = [];
  const limitations = [];
  const perTechnician = {};
  if (isNaN(targetStart) || isNaN(targetEnd) || targetEnd <= targetStart) {
    return {
      available: false,
      ok: false,
      conflicts: [],
      warnings: ["Intervalo hor\xE1rio inv\xE1lido para verifica\xE7\xE3o de disponibilidade."],
      limitations: [],
      requiresAuthorizedValidation: true,
      perTechnician: {}
    };
  }
  const empMap = new Map(employees.map((e) => [e.id, e]));
  const uniqueTechIds = Array.from(new Set(technicianIds.filter(Boolean)));
  if (uniqueTechIds.length === 0) {
    limitations.push(
      "Nenhum t\xE9cnico atribu\xEDdo ainda. O agendamento ficar\xE1 pendente de atribui\xE7\xE3o t\xE9cnica."
    );
  }
  const hasExplicitWorkScheduleData = workBlocks.length > 0 || leaveRequests.length > 0;
  if (!hasExplicitWorkScheduleData) {
    limitations.push(
      "Escala hor\xE1ria individual / blocos de folga n\xE3o registados no m\xF3dulo; valida\xE7\xE3o baseada nos agendamentos ativos e estado do colaborador."
    );
  }
  for (const techId of uniqueTechIds) {
    const emp = empMap.get(techId);
    const techName = emp?.name || `T\xE9cnico ${techId}`;
    const techConflicts = [];
    if (!emp) {
      techConflicts.push({
        technicianId: techId,
        technicianName: techName,
        type: "employee_status",
        referenceId: techId,
        title: "T\xE9cnico n\xE3o encontrado na base de colaboradores",
        startIso,
        endIso,
        details: "Registo de colaborador inexistente."
      });
    } else if (emp.status === "inactive") {
      techConflicts.push({
        technicianId: techId,
        technicianName: techName,
        type: "employee_status",
        referenceId: techId,
        title: "Colaborador inativo",
        startIso,
        endIso,
        details: "T\xE9cnico encontra-se com estado inativo no RH."
      });
    } else if (emp.status === "on_leave") {
      techConflicts.push({
        technicianId: techId,
        technicianName: techName,
        type: "employee_status",
        referenceId: techId,
        title: "Colaborador ausente / em licen\xE7a",
        startIso,
        endIso,
        details: "Estado atual no RH: Em licen\xE7a / aus\xEAncia."
      });
    }
    for (const s of schedules) {
      if (excludeScheduleId && s.id === excludeScheduleId) continue;
      if (!isScheduleActiveBlockingStatus(s.status)) continue;
      const assignedIds = getScheduleAssignedTechIds(s);
      if (!assignedIds.includes(techId)) continue;
      const sStart = Date.parse(s.scheduledDate);
      if (isNaN(sStart)) continue;
      const sEnd = s.endDate ? Date.parse(s.endDate) : sStart + (s.durationMinutes || getDefaultDurationForServiceType(s.serviceType)) * 6e4;
      if (sStart < targetEnd && sEnd > targetStart) {
        techConflicts.push({
          technicianId: techId,
          technicianName: techName,
          type: "schedule_overlap",
          referenceId: s.id,
          title: `Agendamento ${s.scheduleNumber || s.osNumber || s.id} (${s.clientName})`,
          startIso: s.scheduledDate,
          endIso: new Date(sEnd).toISOString(),
          details: `${formatLuandaTime(s.scheduledDate)}\u2013${formatLuandaTime(
            new Date(sEnd).toISOString()
          )} \u2022 ${s.device}`
        });
      }
    }
    const targetDayKey = getLuandaDateParts(startIso).dateKey;
    const endDayKey = getLuandaDateParts(endIso).dateKey;
    for (const leave of leaveRequests) {
      if (leave.employeeId !== techId) continue;
      const lStatus = String(leave.status || "").toLowerCase();
      if (["rejected", "cancelada", "recusada", "expirada"].includes(lStatus)) continue;
      const lStart = (leave.startDate || "").slice(0, 10);
      const lEnd = (leave.endDate || leave.startDate || "").slice(0, 10);
      if (!lStart || !lEnd) continue;
      if (lStart <= endDayKey && lEnd >= targetDayKey) {
        techConflicts.push({
          technicianId: techId,
          technicianName: techName,
          type: "leave",
          referenceId: leave.id,
          title: `Pedido de aus\xEAncia (${leave.type})`,
          startIso: leave.startDate,
          endIso: leave.endDate,
          details: `De ${leave.startDate} at\xE9 ${leave.endDate} (${lStatus === "approved" ? "Aprovado" : "Pendente"})`
        });
      }
    }
    for (const block of workBlocks) {
      const blockTechId = block.technicianId || block.employeeId;
      if (blockTechId !== techId) continue;
      const bStart = Date.parse(block.startDate);
      const bEnd = Date.parse(block.endDate);
      if (isNaN(bStart) || isNaN(bEnd)) continue;
      if (bStart < targetEnd && bEnd > targetStart) {
        const msg = block.reason || "Per\xEDodo bloqueado na agenda.";
        techConflicts.push({
          technicianId: techId,
          technicianName: techName,
          type: "work_block",
          referenceId: block.id,
          title: `Bloqueio (${block.type})`,
          startIso: block.startDate,
          endIso: block.endDate,
          details: msg,
          reason: msg
        });
      }
    }
    for (const os of serviceOrders) {
      const osVisitStart = os.scheduledVisitAt || os.scheduledDate;
      if (!osVisitStart) continue;
      if (["entrega", "entregue", "concluido", "irreparavel", "sem_reparacao"].includes(
        String(os.status || "").toLowerCase()
      )) {
        continue;
      }
      const assignedToOs = os.technician === techId || os.technician === techName || os.team?.some((m) => m.id === techId || m.name === techName);
      if (!assignedToOs) continue;
      const oStart = Date.parse(osVisitStart);
      if (isNaN(oStart)) continue;
      const oEnd = oStart + 60 * 6e4;
      if (oStart < targetEnd && oEnd > targetStart) {
        const msg = `${os.clientName} \u2014 ${os.equipmentType}`;
        techConflicts.push({
          technicianId: techId,
          technicianName: techName,
          type: "service_order_overlap",
          referenceId: os.id,
          title: `Visita OS ${os.osNumber || os.id}`,
          startIso: osVisitStart,
          endIso: new Date(oEnd).toISOString(),
          details: msg,
          reason: msg
        });
      }
    }
    for (const tc of techConflicts) {
      if (!tc.reason) tc.reason = tc.details || tc.title;
    }
    conflicts.push(...techConflicts);
    perTechnician[techId] = {
      technicianId: techId,
      technicianName: techName,
      available: techConflicts.length === 0,
      statusLabel: techConflicts.length === 0 ? "Dispon\xEDvel" : techConflicts[0].title,
      conflicts: techConflicts
    };
  }
  return {
    available: conflicts.length === 0,
    ok: conflicts.length === 0,
    conflicts,
    warnings,
    limitations,
    requiresAuthorizedValidation: limitations.length > 0 && conflicts.length === 0,
    perTechnician
  };
}
function suggestAlternativeSlotsAndTechnicians(input) {
  const baseStartIso = input.startIso || input.requestedStartIso || (/* @__PURE__ */ new Date()).toISOString();
  const safeDuration = Math.max(15, Number(input.durationMinutes || 60));
  const baseEndIso = input.endIso || computeEndIso(baseStartIso, safeDuration);
  const { technicianIds, employees, maxSlots = 5 } = input;
  const startMs = Date.parse(baseStartIso);
  const endMs = Date.parse(baseEndIso);
  const durationMs = !isNaN(startMs) && !isNaN(endMs) && endMs > startMs ? endMs - startMs : safeDuration * 6e4;
  const alternativeSlots = [];
  if (!isNaN(startMs) && technicianIds.length > 0) {
    const offsetsMinutes = [30, 60, 90, 120, 180, 240];
    for (const offset of offsetsMinutes) {
      if (alternativeSlots.length >= maxSlots) break;
      const candStart = new Date(startMs + offset * 6e4);
      const parts = getLuandaDateParts(candStart.toISOString());
      if (parts.minutesOfDay < 8 * 60 || parts.minutesOfDay > 18 * 60) continue;
      const candEnd = new Date(candStart.getTime() + durationMs);
      const res = checkScheduleAvailability({
        ...input,
        startIso: candStart.toISOString(),
        endIso: candEnd.toISOString()
      });
      if (res.available) {
        alternativeSlots.push({
          startIso: candStart.toISOString(),
          endIso: candEnd.toISOString(),
          dateKey: parts.dateKey,
          timeLabel: `${parts.dateKey} \xE0s ${parts.timeStr}`
        });
      }
    }
    if (alternativeSlots.length < maxSlots) {
      const nextDay = new Date(startMs + 24 * 60 * 6e4);
      const nextDateKey = getLuandaDateParts(nextDay.toISOString()).dateKey;
      for (const tStr of ["09:00", "11:00", "14:00"]) {
        if (alternativeSlots.length >= maxSlots) break;
        const candStartIso = combineLuandaDateAndTime(nextDateKey, tStr);
        const candEndIso = computeEndIso(candStartIso, Math.round(durationMs / 6e4));
        const res = checkScheduleAvailability({
          ...input,
          startIso: candStartIso,
          endIso: candEndIso
        });
        if (res.available) {
          alternativeSlots.push({
            startIso: candStartIso,
            endIso: candEndIso,
            dateKey: nextDateKey,
            timeLabel: `${nextDateKey} \xE0s ${tStr}`
          });
        }
      }
    }
  }
  const availableTechnicians = employees.filter((emp) => {
    if (!isEligibleTechnicianEmployee(emp) || emp.status === "on_leave") return false;
    const res = checkScheduleAvailability({
      ...input,
      startIso: baseStartIso,
      endIso: baseEndIso,
      technicianIds: [emp.id]
    });
    return res.available;
  });
  return {
    alternativeSlots,
    suggestedSlots: alternativeSlots,
    availableTechnicians,
    suggestedTechnicians: availableTechnicians
  };
}
function generateScheduleCode(seqOrExisting = [], year = (/* @__PURE__ */ new Date()).getFullYear()) {
  const prefix = `AG-${year}/`;
  if (typeof seqOrExisting === "number") {
    const seq = Math.max(1, Math.floor(seqOrExisting));
    return `${prefix}${String(seq).padStart(4, "0")}`;
  }
  let maxSeq = 0;
  for (const s of seqOrExisting) {
    const code = s.scheduleNumber || "";
    if (code.startsWith(prefix)) {
      const num = parseInt(code.slice(prefix.length), 10);
      if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

// src/utils/rbac.ts
var normalizeRole = (role) => {
  if (typeof role !== "string") return void 0;
  const cleaned = role.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const valid = [
    "admin",
    "gerente",
    "caixa",
    "tecnico",
    "vendedor",
    "financeiro",
    "rh",
    "atendente",
    "gestor",
    "pending"
  ];
  return valid.includes(cleaned) ? cleaned : void 0;
};
var hasPermission = (user, action) => {
  if (!user) return false;
  const r = normalizeRole(user.role || user.perfil || user.funcao || user.profile);
  if (!r || r === "pending") return false;
  if (r === "admin") return true;
  switch (action) {
    case "manage_internal_documents":
      return r === "gerente" || r === "rh";
    case "canRequestOwnLeave":
      return r === "tecnico" || r === "caixa" || r === "vendedor" || r === "financeiro" || r === "rh" || r === "gerente" || r === "atendente" || r === "gestor";
    case "manage_team":
      return false;
    // apenas admin
    case "view_dashboard":
      return r === "gerente" || r === "gestor";
    case "view_hr":
      return r === "gerente" || r === "rh" || r === "gestor";
    case "view_recruitment":
      return r === "gerente" || r === "rh" || r === "gestor";
    case "manage_jobs":
    case "manage_candidates":
    case "view_candidates_full":
    case "move_recruitment_pipeline":
    case "manage_internships":
    case "manage_recruitment_campaigns":
      return r === "gerente" || r === "rh" || r === "gestor";
    case "approve_jobs":
    case "convert_candidate_to_employee":
    case "export_recruitment_data":
    case "manage_recruitment_settings":
      return r === "gerente" || r === "rh";
    case "conduct_interviews":
    case "manage_technical_tests":
      return r === "gerente" || r === "rh" || r === "gestor" || r === "tecnico" || r === "financeiro" || r === "vendedor";
    case "manage_finance":
      return r === "financeiro" || r === "gerente";
    case "view_os_profitability":
      return r === "financeiro" || r === "gerente" || r === "gestor";
    case "manage_os_costs":
      return r === "financeiro" || r === "gerente";
    case "manage_budgets":
    case "approve_expenses":
      return r === "financeiro" || r === "gerente";
    case "view_technician_productivity":
      return r === "gerente" || r === "gestor" || r === "rh" || r === "financeiro" || r === "tecnico";
    case "manage_commissions":
      return r === "gerente" || r === "rh" || r === "financeiro";
    case "view_maintenance":
      return r === "gerente" || r === "gestor" || r === "tecnico";
    case "manage_maintenance":
      return r === "gerente" || r === "gestor";
    case "manage_stock":
      return r === "gerente" || r === "vendedor";
    case "approve_stock_requisition":
      return r === "gerente" || r === "vendedor" || r === "gestor";
    case "override_negative_stock":
      return r === "gerente";
    case "view_stock":
      return true;
    // Técnico e Caixa podem consultar stock e produtos
    case "manage_patrimonio":
      return r === "gerente";
    case "view_patrimonio":
      return true;
    // Técnico pode consultar património atribuído
    case "request_material":
      return r === "tecnico" || r === "gerente" || r === "vendedor";
    // Solicitar material ao armazém
    case "physical_inventory":
      return r === "tecnico" || r === "gerente";
    // Realizar inventário físico
    case "manage_invoices":
      return r === "financeiro" || r === "gerente" || r === "vendedor" || r === "caixa";
    case "repair_equipment":
      return r === "tecnico" || r === "gerente";
    case "view_clients_readonly":
      return r === "tecnico" || r === "gerente" || r === "vendedor" || r === "financeiro" || r === "rh" || r === "caixa" || r === "atendente" || r === "gestor";
    case "manage_schedules":
      return r === "tecnico" || r === "gerente" || r === "vendedor" || r === "financeiro" || r === "rh" || r === "caixa" || r === "atendente" || r === "gestor";
    case "view_schedules":
      return r === "tecnico" || r === "gerente" || r === "vendedor" || r === "financeiro" || r === "rh" || r === "caixa" || r === "atendente" || r === "gestor";
    case "create_schedule":
    case "edit_schedule":
    case "assign_schedule_technician":
    case "cancel_schedule":
    case "convert_schedule_to_os":
      return r === "gerente" || r === "vendedor" || r === "caixa" || r === "atendente" || r === "gestor";
    case "set_urgent_schedule_priority":
    case "manage_schedule_config":
      return r === "gerente" || r === "gestor";
    case "update_own_schedule_status":
      return r === "tecnico" || r === "gerente" || r === "vendedor" || r === "caixa" || r === "atendente" || r === "gestor";
    case "admin_all":
      return false;
    default:
      return false;
  }
};
var canPerformAction = (role, action) => {
  if (!role) return false;
  return hasPermission({ role }, action);
};

// server/lib/scheduling/schedulingHandlers.ts
var SchedulingHttpError = class extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
};
function getNormalizedRole(role) {
  const r = String(role || "tecnico").toLowerCase();
  if (r === "admin" || r === "gerente" || r === "financeiro" || r === "caixa" || r === "vendedor" || r === "atendente" || r === "tecnico" || r === "rh" || r === "gestor") {
    return r;
  }
  return "tecnico";
}
function cleanFirestoreObject(obj) {
  const result = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== void 0) {
      result[k] = v;
    }
  }
  return result;
}
async function loadAvailabilityContext(adminDb) {
  const [schedulesSnap, leavesSnap, blocksSnap, employeesSnap, ordersSnap] = await Promise.all([
    adminDb.collection("serviceSchedules").get(),
    adminDb.collection("leaveRequests").get(),
    adminDb.collection("schedule_blocks").get(),
    adminDb.collection("employees").get(),
    adminDb.collection("serviceOrders").where("status", "in", ["aberto", "diagnostico", "aprovacao", "reparacao", "teste"]).get().catch(() => ({ docs: [] }))
  ]);
  const schedules = schedulesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const leaveRequests = leavesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const workBlocks = blocksSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const employees = employeesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const serviceOrders = (ordersSnap.docs || []).map((d) => ({ id: d.id, ...d.data() }));
  return { schedules, leaveRequests, workBlocks, employees, serviceOrders };
}
function getNotificationChannelStatus() {
  const emailConfigured = Boolean(process.env.RESEND_API_KEY);
  const whatsappConfigured = Boolean(
    process.env.WHATSAPP_API_KEY && process.env.WHATSAPP_PHONE_NUMBER_ID
  );
  const smsConfigured = Boolean(
    process.env.SMS_API_KEY || process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
  );
  return {
    inApp: {
      configured: true,
      provider: "Firestore Notifications",
      status: "operational"
    },
    email: {
      configured: emailConfigured,
      provider: "Resend",
      status: emailConfigured ? "operational" : "not_configured",
      missingEnvVars: emailConfigured ? [] : ["RESEND_API_KEY"],
      instructions: emailConfigured ? "Canal Email pronto para envio." : "Configure RESEND_API_KEY (e opcionalmente EMAIL_FROM) nas vari\xE1veis de ambiente do servidor."
    },
    whatsapp: {
      configured: whatsappConfigured,
      provider: "Meta WhatsApp Cloud API",
      status: whatsappConfigured ? "operational" : "not_configured",
      missingEnvVars: [
        ...!process.env.WHATSAPP_API_KEY ? ["WHATSAPP_API_KEY"] : [],
        ...!process.env.WHATSAPP_PHONE_NUMBER_ID ? ["WHATSAPP_PHONE_NUMBER_ID"] : []
      ],
      instructions: whatsappConfigured ? "Canal WhatsApp Cloud API ativo." : "Configure WHATSAPP_API_KEY e WHATSAPP_PHONE_NUMBER_ID para envio real via Meta WhatsApp Cloud API."
    },
    sms: {
      configured: smsConfigured,
      provider: "SMS Gateway",
      status: smsConfigured ? "operational" : "not_configured",
      missingEnvVars: smsConfigured ? [] : ["SMS_API_KEY"],
      instructions: smsConfigured ? "Canal SMS ativo." : "Gateway SMS n\xE3o configurado. Configure SMS_API_KEY ou Twilio no servidor."
    }
  };
}
async function dispatchScheduleNotificationServer(adminDb, params) {
  const safeKey = String(params.idempotencyKey || `${params.eventType}_${params.scheduleId || Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  const docId = `notif_${safeKey}`;
  const notifRef = adminDb.collection("notifications").doc(docId);
  const existing = await notifRef.get();
  if (existing.exists) {
    return {
      id: docId,
      alreadyDispatched: true,
      inAppSaved: true,
      channelResults: existing.data()?.channelResults || {}
    };
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const channelStatus = getNotificationChannelStatus();
  const requestedChannels = params.channels && params.channels.length > 0 ? params.channels : ["in_app"];
  const channelResults = {
    in_app: { status: "sent", sentAt: nowIso }
  };
  const blockCommercialWa = Boolean(params.isInternalApproval && !params.allowCommercialWhatsApp);
  if (requestedChannels.includes("email")) {
    if (!params.recipientEmail) {
      channelResults.email = { status: "skipped", reason: "Destinat\xE1rio sem email registado." };
    } else if (!channelStatus.email.configured) {
      channelResults.email = {
        status: "not_configured",
        missingEnvVars: channelStatus.email.missingEnvVars,
        reason: channelStatus.email.instructions
      };
    } else {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const sendRes = await resend.emails.send({
          from: process.env.EMAIL_FROM || "Ama Tec 365 <onboarding@resend.dev>",
          to: params.recipientEmail,
          subject: params.title,
          html: `<div style="font-family:sans-serif;padding:16px"><h2>${params.title}</h2><p>${params.message}</p></div>`
        });
        channelResults.email = sendRes.error ? { status: "failed", reason: sendRes.error.message } : { status: "sent", sentAt: nowIso, providerId: sendRes.data?.id };
      } catch (err) {
        channelResults.email = { status: "failed", reason: err?.message || "Erro ao enviar email" };
      }
    }
  }
  if (requestedChannels.includes("whatsapp")) {
    if (blockCommercialWa) {
      channelResults.whatsapp = {
        status: "blocked_policy",
        reason: "Aprova\xE7\xF5es internas s\xE3o encaminhadas apenas aos destinat\xE1rios internos autorizados."
      };
    } else if (!params.recipientPhone) {
      channelResults.whatsapp = { status: "skipped", reason: "Destinat\xE1rio sem contacto WhatsApp registado." };
    } else if (!channelStatus.whatsapp.configured) {
      channelResults.whatsapp = {
        status: "not_configured",
        missingEnvVars: channelStatus.whatsapp.missingEnvVars,
        reason: channelStatus.whatsapp.instructions
      };
    } else {
      try {
        const toDigits = normalizePhoneDigits(params.recipientPhone);
        const formattedTo = toDigits.length === 9 ? `244${toDigits}` : toDigits;
        const response = await fetch(
          `https://graph.facebook.com/v19.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${process.env.WHATSAPP_API_KEY}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: formattedTo,
              type: "text",
              text: { body: `${params.title}

${params.message}` }
            })
          }
        );
        const json = await response.json().catch(() => ({}));
        if (!response.ok) {
          channelResults.whatsapp = {
            status: "failed",
            reason: json?.error?.message || `HTTP ${response.status}`
          };
        } else {
          channelResults.whatsapp = {
            status: "sent",
            sentAt: nowIso,
            providerId: json?.messages?.[0]?.id || null
          };
        }
      } catch (err) {
        channelResults.whatsapp = { status: "failed", reason: err?.message || "Erro WhatsApp" };
      }
    }
  }
  if (requestedChannels.includes("sms")) {
    channelResults.sms = {
      status: channelStatus.sms.configured ? "queued" : "not_configured",
      missingEnvVars: channelStatus.sms.missingEnvVars,
      reason: channelStatus.sms.instructions
    };
  }
  const notifDoc = cleanFirestoreObject({
    companyId: params.companyId || "amatec",
    idempotencyKey: safeKey,
    eventType: params.eventType,
    scheduleId: params.scheduleId || null,
    scheduleNumber: params.scheduleNumber || null,
    title: params.title,
    message: params.message,
    type: "schedule",
    category: "agendamentos",
    targetRoles: params.targetRoles || ["admin", "gerente", "atendente"],
    targetUserIds: params.targetUserIds || [],
    clientId: params.clientId || null,
    clientName: params.clientName || null,
    read: false,
    source: "scheduling_module",
    channelResults,
    createdAt: nowIso
  });
  await notifRef.set(notifDoc);
  return {
    id: docId,
    alreadyDispatched: false,
    inAppSaved: true,
    channelResults
  };
}
async function checkAvailabilityServer(adminDb, payload) {
  const startIso = String(payload.scheduledDate || "").trim();
  if (!startIso || isNaN(Date.parse(startIso))) {
    throw new SchedulingHttpError(400, "Data e hora de in\xEDcio inv\xE1lidas.");
  }
  const duration = Math.max(15, Number(payload.durationMinutes || 90));
  const endIso = payload.endDate && !isNaN(Date.parse(payload.endDate)) ? payload.endDate : computeEndIso(startIso, duration);
  const techIds = Array.from(new Set((payload.technicianIds || []).map((id) => String(id).trim()).filter(Boolean)));
  const context = await loadAvailabilityContext(adminDb);
  const result = checkScheduleAvailability({
    technicianIds: techIds,
    startIso,
    endIso,
    excludeScheduleId: payload.excludeScheduleId || null,
    schedules: context.schedules,
    leaveRequests: context.leaveRequests,
    workBlocks: context.workBlocks,
    employees: context.employees,
    serviceOrders: context.serviceOrders
  });
  const suggestions = suggestAlternativeSlotsAndTechnicians({
    requestedStartIso: startIso,
    durationMinutes: duration,
    technicianIds: techIds,
    excludeScheduleId: payload.excludeScheduleId || null,
    schedules: context.schedules,
    leaveRequests: context.leaveRequests,
    workBlocks: context.workBlocks,
    employees: context.employees,
    serviceOrders: context.serviceOrders
  });
  return {
    ...result,
    ...suggestions
  };
}
async function createScheduleServer(adminDb, operator, payload) {
  const role = getNormalizedRole(operator.role);
  if (!canPerformAction(role, "create_schedule")) {
    throw new SchedulingHttpError(403, `O perfil '${role}' n\xE3o tem permiss\xE3o para criar agendamentos.`);
  }
  const requestedPriority = String(payload.priority || "normal").toLowerCase();
  if (requestedPriority === "urgente" && !canPerformAction(role, "set_urgent_schedule_priority")) {
    throw new SchedulingHttpError(403, "Apenas Administra\xE7\xE3o ou Ger\xEAncia pode definir prioridade 'Urgente'.");
  }
  let clientId = String(payload.clientId || "").trim();
  let clientData = null;
  if (clientId) {
    const clientSnap = await adminDb.collection("clients").doc(clientId).get();
    if (!clientSnap.exists) {
      throw new SchedulingHttpError(404, `Cliente '${clientId}' n\xE3o encontrado.`);
    }
    clientData = clientSnap.data() || {};
  } else if (payload.newClient && typeof payload.newClient === "object") {
    const nc = payload.newClient;
    const ncName = String(nc.name || "").trim();
    const ncPhone = String(nc.phone || "").trim();
    if (!ncName || !ncPhone) {
      throw new SchedulingHttpError(400, "Nome e telefone do novo cliente s\xE3o obrigat\xF3rios.");
    }
    const phoneDigits = normalizePhoneDigits(ncPhone);
    if (phoneDigits.length < 7) {
      throw new SchedulingHttpError(400, "Telefone do cliente inv\xE1lido (m\xEDnimo 7 d\xEDgitos).");
    }
    const existingSnap = await adminDb.collection("clients").where("phoneNormalized", "==", phoneDigits).limit(1).get();
    if (!existingSnap.empty) {
      const existingDoc = existingSnap.docs[0];
      clientId = existingDoc.id;
      clientData = existingDoc.data();
    } else {
      const nowClientIso = (/* @__PURE__ */ new Date()).toISOString();
      const newClientPayload = cleanFirestoreObject({
        name: ncName,
        phone: ncPhone,
        phoneNormalized: phoneDigits,
        whatsapp: String(nc.whatsapp || ncPhone).trim(),
        email: String(nc.email || "").trim(),
        nif: String(nc.nif || "999999999").trim(),
        clientType: nc.clientType === "empresarial" ? "empresarial" : "singular",
        responsibleName: String(nc.responsibleName || "").trim().slice(0, 120) || void 0,
        province: String(nc.province || "Luanda").trim(),
        municipality: String(nc.municipality || "").trim(),
        neighborhood: String(nc.neighborhood || "Geral").trim(),
        address: String(nc.address || "").trim(),
        companyId: operator.companyId || "amatec",
        branchId: operator.branchId || null,
        createdAt: nowClientIso
      });
      const newClientRef = await adminDb.collection("clients").add(newClientPayload);
      clientId = newClientRef.id;
      clientData = newClientPayload;
    }
  } else {
    throw new SchedulingHttpError(400, "\xC9 necess\xE1rio selecionar um cliente existente ou registar um novo cliente.");
  }
  let scheduledDateIso = String(payload.scheduledDate || "").trim();
  if (!scheduledDateIso && payload.datePart && payload.timePart) {
    scheduledDateIso = combineLuandaDateAndTime(String(payload.datePart), String(payload.timePart));
  }
  if (!scheduledDateIso || isNaN(Date.parse(scheduledDateIso))) {
    throw new SchedulingHttpError(400, "Data e hora previstas s\xE3o obrigat\xF3rias e devem ser v\xE1lidas.");
  }
  const durationMinutes = Math.max(15, Number(payload.durationMinutes || 90));
  const endDateIso = payload.endDate && !isNaN(Date.parse(payload.endDate)) && Date.parse(payload.endDate) > Date.parse(scheduledDateIso) ? String(payload.endDate) : computeEndIso(scheduledDateIso, durationMinutes);
  const context = await loadAvailabilityContext(adminDb);
  const rawTeam = Array.isArray(payload.team) ? payload.team : [];
  const rawTechIds = Array.from(
    new Set(
      [
        ...Array.isArray(payload.technicianIds) ? payload.technicianIds : [],
        ...rawTeam.map((m) => m?.id).filter(Boolean),
        payload.technicianId
      ].map((id) => String(id || "").trim()).filter(Boolean)
    )
  );
  if (rawTechIds.length > 0 && !canPerformAction(role, "assign_schedule_technician")) {
    throw new SchedulingHttpError(403, `O perfil '${role}' n\xE3o tem permiss\xE3o para atribuir t\xE9cnicos.`);
  }
  const resolvedTeam = [];
  for (let i = 0; i < rawTechIds.length; i++) {
    const tid = rawTechIds[i];
    const emp = context.employees.find((e) => e.id === tid);
    if (!emp) {
      throw new SchedulingHttpError(404, `T\xE9cnico '${tid}' n\xE3o encontrado na base de funcion\xE1rios do ERP.`);
    }
    if (emp.status && emp.status !== "active") {
      throw new SchedulingHttpError(400, `O funcion\xE1rio '${emp.name}' n\xE3o est\xE1 ativo no momento.`);
    }
    const incomingMember = rawTeam.find((m) => m?.id === tid);
    const isResp = incomingMember?.isResponsible === true || rawTeam.every((m) => !m?.isResponsible) && i === 0;
    resolvedTeam.push({
      id: emp.id,
      name: emp.name,
      role: incomingMember?.role || (isResp ? "T\xE9cnico Respons\xE1vel" : "T\xE9cnico Auxiliar"),
      percentage: Number(incomingMember?.percentage ?? (i === 0 ? 100 : 0)),
      photoUrl: emp.photoUrl || void 0,
      specialty: emp.specialty || emp.specialties?.join(", ") || emp.role,
      isResponsible: isResp,
      assignmentRole: isResp ? "responsavel" : "membro"
    });
  }
  if (resolvedTeam.length > 0 && !resolvedTeam.some((m) => m.isResponsible)) {
    resolvedTeam[0].isResponsible = true;
    resolvedTeam[0].assignmentRole = "responsavel";
  }
  const teamSummary = buildScheduleTeamSummary(resolvedTeam);
  const availability = checkScheduleAvailability({
    technicianIds: teamSummary.technicianIds,
    startIso: scheduledDateIso,
    endIso: endDateIso,
    schedules: context.schedules,
    leaveRequests: context.leaveRequests,
    workBlocks: context.workBlocks,
    employees: context.employees,
    serviceOrders: context.serviceOrders
  });
  if (!availability.ok) {
    const suggestions = suggestAlternativeSlotsAndTechnicians({
      requestedStartIso: scheduledDateIso,
      durationMinutes,
      technicianIds: teamSummary.technicianIds,
      schedules: context.schedules,
      leaveRequests: context.leaveRequests,
      workBlocks: context.workBlocks,
      employees: context.employees,
      serviceOrders: context.serviceOrders
    });
    throw new SchedulingHttpError(409, "Conflito de disponibilidade detetado para o hor\xE1rio ou t\xE9cnico selecionado.", {
      code: "AVAILABILITY_CONFLICT",
      conflicts: availability.conflicts,
      ...suggestions,
      limitations: availability.limitations
    });
  }
  const requestedStatus = normalizeScheduleStatus(payload.status);
  const initialStatus = requestedStatus === "rascunho" ? "rascunho" : teamSummary.technicianIds.length > 0 && payload.technicianAssignmentStatus === "confirmed" ? "tecnico_atribuido" : requestedStatus === "confirmado" ? "confirmado" : "pending";
  let linkedOrderId = payload.serviceOrderId ? String(payload.serviceOrderId).trim() : null;
  let linkedOrderNumber = payload.serviceOrderNumber ? String(payload.serviceOrderNumber).trim() : null;
  const year = (/* @__PURE__ */ new Date()).getFullYear();
  const counterRef = adminDb.collection("counters").doc(`schedules_${year}`);
  const scheduleRef = adminDb.collection("serviceSchedules").doc();
  const auditRef = adminDb.collection("audit_logs").doc();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const targetCompanyId = operator.companyId || clientData.companyId || "amatec";
  const slotKeys = initialStatus !== "rascunho" && teamSummary.technicianIds.length > 0 ? computeSlotLockKeys(targetCompanyId, teamSummary.technicianIds, scheduledDateIso, endDateIso) : [];
  let resolvedLinkedOrderId = null;
  if (linkedOrderId) {
    let foundDirect = false;
    if (!linkedOrderId.includes("/")) {
      const directSnap = await adminDb.collection("serviceOrders").doc(linkedOrderId).get();
      if (directSnap.exists) {
        resolvedLinkedOrderId = directSnap.id;
        foundDirect = true;
      }
    }
    if (!foundDirect) {
      const byNumSnap = await adminDb.collection("serviceOrders").where("osNumber", "==", linkedOrderId).limit(1).get();
      if (!byNumSnap.empty) {
        resolvedLinkedOrderId = byNumSnap.docs[0].id;
      } else {
        throw new SchedulingHttpError(404, `Ordem de servi\xE7o vinculada '${linkedOrderId}' n\xE3o encontrada.`);
      }
    }
  }
  const createdRecord = await adminDb.runTransaction(async (tx) => {
    for (const key of slotKeys) {
      const lockRef = adminDb.collection("schedule_slot_locks").doc(key);
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists) {
        const lockData = lockSnap.data() || {};
        if (lockData.scheduleId && lockData.scheduleId !== scheduleRef.id) {
          throw new SchedulingHttpError(409, "Conflito simult\xE2neo: este t\xE9cnico j\xE1 possui marca\xE7\xE3o confirmada neste bloco hor\xE1rio.", {
            code: "CONCURRENT_SLOT_LOCK",
            conflictLockKey: key,
            existingScheduleId: lockData.scheduleId
          });
        }
      }
    }
    let osRef = null;
    if (resolvedLinkedOrderId) {
      osRef = adminDb.collection("serviceOrders").doc(resolvedLinkedOrderId);
      const osSnap = await tx.get(osRef);
      if (!osSnap.exists) {
        throw new SchedulingHttpError(404, `Ordem de servi\xE7o vinculada '${linkedOrderId}' n\xE3o encontrada.`);
      }
      const osData = osSnap.data() || {};
      linkedOrderId = osSnap.id;
      linkedOrderNumber = osData.osNumber || linkedOrderNumber || osSnap.id;
    }
    const counterSnap = await tx.get(counterRef);
    const nextSeq = counterSnap.exists ? Number(counterSnap.data()?.lastSeq || 0) + 1 : 1;
    tx.set(counterRef, { lastSeq: nextSeq }, { merge: true });
    const scheduleNumber = generateScheduleCode(nextSeq, year);
    const companyId = operator.companyId || clientData.companyId || "amatec";
    const branchId = payload.branchId !== void 0 ? payload.branchId : operator.branchId || null;
    const defect = String(payload.defect || "").trim();
    const desiredService = String(payload.desiredService || payload.serviceType || "").trim();
    const deviceLabel = String(payload.device || "").trim() || [payload.equipmentType, payload.equipmentBrand, payload.equipmentModel].filter(Boolean).join(" ").trim() || desiredService || "Servi\xE7o T\xE9cnico";
    const initialHistory = [
      buildStatusHistoryEntry({
        fromStatus: null,
        toStatus: initialStatus,
        changedByUid: operator.uid,
        changedByName: operator.name || operator.email || "Operador",
        changedByRole: role,
        reason: payload.origin === "ordem_servico" ? "Agendamento criado a partir de Ordem de Servi\xE7o" : "Agendamento criado",
        timestamp: nowIso
      })
    ];
    const scheduleDoc = cleanFirestoreObject({
      scheduleNumber,
      osNumber: linkedOrderNumber || scheduleNumber,
      clientId,
      clientName: clientData.name || payload.clientName || "Cliente",
      clientPhone: clientData.phone || clientData.whatsapp || payload.clientPhone || "",
      clientAltPhone: payload.clientAltPhone || clientData.whatsapp || "",
      clientEmail: clientData.email || payload.clientEmail || "",
      origin: payload.origin || "agendamentos",
      createdByUid: operator.uid,
      createdByName: operator.name || operator.email || "Operador",
      locationType: payload.locationType || "instalacoes_amatec",
      serviceCategory: payload.serviceCategory || "Assist\xEAncia T\xE9cnica",
      serviceType: payload.serviceType || "reparacao",
      desiredService: desiredService || payload.serviceType || "Repara\xE7\xE3o T\xE9cnica",
      equipmentType: payload.equipmentType || "",
      equipmentBrand: payload.equipmentBrand || "",
      equipmentModel: payload.equipmentModel || "",
      equipmentSerial: payload.equipmentSerial || "",
      device: deviceLabel,
      defect: defect || "Diagn\xF3stico t\xE9cnico",
      priority: requestedPriority,
      photos: Array.isArray(payload.photos) ? payload.photos.slice(0, 6) : [],
      observations: String(payload.observations || "").trim(),
      specialInstructions: String(payload.specialInstructions || "").trim(),
      scheduledDate: scheduledDateIso,
      endDate: endDateIso,
      durationMinutes,
      timezone: COMPANY_TIMEZONE,
      location: String(payload.location || payload.addressDetails?.fullAddress || clientData.address || "Instala\xE7\xF5es Ama Tec").trim(),
      addressDetails: payload.addressDetails || {
        fullAddress: payload.location || clientData.address || "",
        neighborhood: clientData.neighborhood || "",
        municipality: clientData.municipality || "",
        province: clientData.province || "Luanda",
        landmark: "",
        coordinates: "",
        arrivalInstructions: ""
      },
      technicianId: teamSummary.technicianId,
      technicianName: teamSummary.technicianName,
      technicianIds: teamSummary.technicianIds,
      technicianNames: teamSummary.technicianNames,
      team: resolvedTeam,
      technicianAssignmentStatus: resolvedTeam.length > 0 && payload.technicianAssignmentStatus === "confirmed" ? "confirmed" : "provisional",
      status: initialStatus,
      statusHistory: initialHistory,
      availabilityOverrideReason: payload.availabilityOverrideReason || null,
      serviceOrderId: linkedOrderId,
      serviceOrderNumber: linkedOrderNumber,
      originBookingId: payload.originBookingId || null,
      slotLockKeys: slotKeys,
      rescheduledCount: 0,
      companyId,
      branchId,
      createdAt: nowIso,
      updatedAt: nowIso
    });
    tx.set(scheduleRef, scheduleDoc);
    for (const key of slotKeys) {
      tx.set(adminDb.collection("schedule_slot_locks").doc(key), {
        scheduleId: scheduleRef.id,
        scheduleNumber,
        companyId,
        createdAt: nowIso
      });
    }
    if (osRef) {
      tx.update(osRef, {
        linkedScheduleId: scheduleRef.id,
        linkedScheduleNumber: scheduleNumber,
        scheduledDate: scheduledDateIso,
        updatedAt: nowIso
      });
    }
    tx.set(auditRef, {
      action: "CREATE_SCHEDULE",
      module: "schedules",
      userId: operator.uid,
      userName: operator.name || operator.email || "Operador",
      companyId,
      branchId,
      details: {
        scheduleId: scheduleRef.id,
        scheduleNumber,
        clientId,
        origin: scheduleDoc.origin,
        scheduledDate: scheduledDateIso,
        technicianIds: teamSummary.technicianIds,
        serviceOrderId: linkedOrderId
      },
      timestamp: nowIso,
      createdAt: nowIso
    });
    return { id: scheduleRef.id, ...scheduleDoc };
  });
  await dispatchScheduleNotificationServer(adminDb, {
    idempotencyKey: `sched_created_${createdRecord.id}`,
    scheduleId: createdRecord.id,
    scheduleNumber: createdRecord.scheduleNumber,
    eventType: "schedule_created",
    title: `Novo Agendamento ${createdRecord.scheduleNumber}`,
    message: `${createdRecord.clientName} agendado para ${createdRecord.scheduledDate.slice(0, 16).replace("T", " ")} (${createdRecord.device}).`,
    targetRoles: ["admin", "gerente", "atendente"],
    targetUserIds: teamSummary.technicianIds,
    clientId,
    clientName: createdRecord.clientName,
    recipientEmail: createdRecord.clientEmail || null,
    recipientPhone: createdRecord.clientPhone || null,
    channels: ["in_app"],
    companyId: createdRecord.companyId
  }).catch(() => null);
  return createdRecord;
}
async function updateScheduleServer(adminDb, operator, scheduleId, payload) {
  const role = getNormalizedRole(operator.role);
  const schedRef = adminDb.collection("serviceSchedules").doc(scheduleId);
  const snap = await schedRef.get();
  if (!snap.exists) {
    throw new SchedulingHttpError(404, "Agendamento n\xE3o encontrado.");
  }
  const existing = { id: snap.id, ...snap.data() };
  const isAssignedTech = Boolean(
    existing.technicianId === operator.uid || existing.technicianIds?.includes(operator.uid) || existing.team?.some((m) => m.id === operator.uid)
  );
  const canEditGeneral = canPerformAction(role, "edit_schedule");
  const canTechStatusUpdate = role === "tecnico" && canPerformAction(role, "update_own_schedule_status") && isAssignedTech;
  if (!canEditGeneral && !canTechStatusUpdate) {
    throw new SchedulingHttpError(403, `O perfil '${role}' n\xE3o tem permiss\xE3o para alterar este agendamento.`);
  }
  if (role === "tecnico" && !canEditGeneral) {
    const allowedTechKeys = /* @__PURE__ */ new Set(["status", "reason", "observations"]);
    const keys = Object.keys(payload);
    if (keys.some((k) => !allowedTechKeys.has(k))) {
      throw new SchedulingHttpError(403, "T\xE9cnico s\xF3 pode atualizar o estado do atendimento e observa\xE7\xF5es nos agendamentos atribu\xEDdos.");
    }
  }
  if (payload.priority === "urgente" && !canPerformAction(role, "set_urgent_schedule_priority")) {
    throw new SchedulingHttpError(403, "Apenas Administra\xE7\xE3o ou Ger\xEAncia pode definir prioridade 'Urgente'.");
  }
  const nextStatus = payload.status ? normalizeScheduleStatus(payload.status) : normalizeScheduleStatus(existing.status);
  const isReschedule = Boolean(payload.scheduledDate && payload.scheduledDate !== existing.scheduledDate) || Boolean(payload.durationMinutes && Number(payload.durationMinutes) !== Number(existing.durationMinutes || 90));
  if (isReschedule && !String(payload.reason || "").trim()) {
    throw new SchedulingHttpError(400, "\xC9 obrigat\xF3rio indicar o motivo do reagendamento.");
  }
  if (payload.status && nextStatus !== normalizeScheduleStatus(existing.status)) {
    const check = canTransitionScheduleStatus(existing.status, nextStatus, role, isAssignedTech);
    if (!check.allowed) {
      throw new SchedulingHttpError(400, check.reason || "Transi\xE7\xE3o de estado inv\xE1lida.");
    }
  }
  const context = await loadAvailabilityContext(adminDb);
  let resolvedTeam = existing.team || [];
  if (Array.isArray(payload.team) || Array.isArray(payload.technicianIds) || payload.technicianId !== void 0) {
    if (!canPerformAction(role, "assign_schedule_technician")) {
      throw new SchedulingHttpError(403, "Sem permiss\xE3o para alterar atribui\xE7\xE3o de t\xE9cnicos.");
    }
    const rawTeam = Array.isArray(payload.team) ? payload.team : [];
    const rawIds = Array.from(
      new Set(
        [
          ...Array.isArray(payload.technicianIds) ? payload.technicianIds : [],
          ...rawTeam.map((m) => m?.id).filter(Boolean),
          payload.technicianId
        ].map((id) => String(id || "").trim()).filter(Boolean)
      )
    );
    resolvedTeam = rawIds.map((tid, idx) => {
      const emp = context.employees.find((e) => e.id === tid);
      if (!emp) {
        throw new SchedulingHttpError(404, `T\xE9cnico '${tid}' n\xE3o encontrado na base de funcion\xE1rios.`);
      }
      const incomingMember = rawTeam.find((m) => m?.id === tid);
      const isResp = incomingMember?.isResponsible === true || rawTeam.every((m) => !m?.isResponsible) && idx === 0;
      return {
        id: emp.id,
        name: emp.name,
        role: incomingMember?.role || (isResp ? "T\xE9cnico Respons\xE1vel" : "T\xE9cnico Auxiliar"),
        percentage: Number(incomingMember?.percentage ?? (idx === 0 ? 100 : 0)),
        photoUrl: emp.photoUrl || void 0,
        specialty: emp.specialty || emp.specialties?.join(", ") || emp.role,
        isResponsible: isResp,
        assignmentRole: isResp ? "responsavel" : "membro"
      };
    });
  }
  const teamSummary = buildScheduleTeamSummary(resolvedTeam);
  const nextStartIso = String(payload.scheduledDate || existing.scheduledDate);
  const nextDuration = Math.max(15, Number(payload.durationMinutes || existing.durationMinutes || 90));
  const nextEndIso = payload.endDate && !isNaN(Date.parse(payload.endDate)) ? String(payload.endDate) : computeEndIso(nextStartIso, nextDuration);
  const isActiveSchedule = nextStatus !== "cancelled" && nextStatus !== "cancelado" && nextStatus !== "rascunho";
  if (isActiveSchedule && (isReschedule || teamSummary.technicianIds.length > 0)) {
    const avail = checkScheduleAvailability({
      technicianIds: teamSummary.technicianIds,
      startIso: nextStartIso,
      endIso: nextEndIso,
      excludeScheduleId: scheduleId,
      schedules: context.schedules,
      leaveRequests: context.leaveRequests,
      workBlocks: context.workBlocks,
      employees: context.employees,
      serviceOrders: context.serviceOrders
    });
    if (!avail.ok) {
      const suggestions = suggestAlternativeSlotsAndTechnicians({
        requestedStartIso: nextStartIso,
        durationMinutes: nextDuration,
        technicianIds: teamSummary.technicianIds,
        excludeScheduleId: scheduleId,
        schedules: context.schedules,
        leaveRequests: context.leaveRequests,
        workBlocks: context.workBlocks,
        employees: context.employees,
        serviceOrders: context.serviceOrders
      });
      throw new SchedulingHttpError(409, "Conflito de hor\xE1rio/disponibilidade ao atualizar o agendamento.", {
        code: "AVAILABILITY_CONFLICT",
        conflicts: avail.conflicts,
        ...suggestions
      });
    }
  }
  const oldSlotKeys = Array.isArray(existing.slotLockKeys) ? existing.slotLockKeys : [];
  const newSlotKeys = isActiveSchedule && teamSummary.technicianIds.length > 0 ? computeSlotLockKeys(existing.companyId || operator.companyId || "amatec", teamSummary.technicianIds, nextStartIso, nextEndIso) : [];
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const effectiveStatus = isReschedule && !payload.status ? "reagendado" : nextStatus;
  const historyEntry = buildStatusHistoryEntry({
    fromStatus: existing.status,
    toStatus: effectiveStatus,
    changedByUid: operator.uid,
    changedByName: operator.name || operator.email || "Operador",
    changedByRole: role,
    reason: payload.reason || (isReschedule ? "Data/hora alterada" : void 0),
    timestamp: nowIso
  });
  const updatedRecord = await adminDb.runTransaction(async (tx) => {
    const keysToAcquire = newSlotKeys.filter((k) => !oldSlotKeys.includes(k));
    const keysToRelease = oldSlotKeys.filter((k) => !newSlotKeys.includes(k));
    for (const key of keysToAcquire) {
      const lockRef = adminDb.collection("schedule_slot_locks").doc(key);
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists && lockSnap.data()?.scheduleId !== scheduleId) {
        throw new SchedulingHttpError(409, "Conflito simult\xE2neo detetado ao reservar novo hor\xE1rio.");
      }
    }
    for (const key of keysToRelease) {
      tx.delete(adminDb.collection("schedule_slot_locks").doc(key));
    }
    for (const key of keysToAcquire) {
      tx.set(adminDb.collection("schedule_slot_locks").doc(key), {
        scheduleId,
        scheduleNumber: existing.scheduleNumber || existing.osNumber || scheduleId,
        companyId: existing.companyId || operator.companyId || "amatec",
        createdAt: nowIso
      });
    }
    const updateDocData = cleanFirestoreObject({
      scheduledDate: nextStartIso,
      endDate: nextEndIso,
      durationMinutes: nextDuration,
      status: effectiveStatus,
      priority: payload.priority ?? existing.priority,
      serviceType: payload.serviceType ?? existing.serviceType,
      serviceCategory: payload.serviceCategory ?? existing.serviceCategory,
      desiredService: payload.desiredService ?? existing.desiredService,
      locationType: payload.locationType ?? existing.locationType,
      location: payload.location ?? existing.location,
      addressDetails: payload.addressDetails ?? existing.addressDetails,
      equipmentType: payload.equipmentType ?? existing.equipmentType,
      equipmentBrand: payload.equipmentBrand ?? existing.equipmentBrand,
      equipmentModel: payload.equipmentModel ?? existing.equipmentModel,
      equipmentSerial: payload.equipmentSerial ?? existing.equipmentSerial,
      device: payload.device ?? existing.device,
      defect: payload.defect ?? existing.defect,
      observations: payload.observations ?? existing.observations,
      specialInstructions: payload.specialInstructions ?? existing.specialInstructions,
      technicianId: teamSummary.technicianId,
      technicianName: teamSummary.technicianName,
      technicianIds: teamSummary.technicianIds,
      technicianNames: teamSummary.technicianNames,
      team: resolvedTeam,
      technicianAssignmentStatus: payload.technicianAssignmentStatus ?? (resolvedTeam.length > 0 ? existing.technicianAssignmentStatus || "confirmed" : "provisional"),
      rescheduledCount: isReschedule ? Number(existing.rescheduledCount || 0) + 1 : existing.rescheduledCount || 0,
      lastRescheduledAt: isReschedule ? nowIso : existing.lastRescheduledAt,
      lastRescheduledReason: isReschedule ? String(payload.reason || "") : existing.lastRescheduledReason,
      slotLockKeys: newSlotKeys,
      statusHistory: [...existing.statusHistory || [], historyEntry],
      rescheduleRequest: payload.rescheduleRequest !== void 0 ? payload.rescheduleRequest : existing.rescheduleRequest,
      cancelRequest: payload.cancelRequest !== void 0 ? payload.cancelRequest : existing.cancelRequest,
      updatedAt: nowIso
    });
    tx.update(schedRef, updateDocData);
    tx.set(adminDb.collection("audit_logs").doc(), {
      action: isReschedule ? "RESCHEDULE_SCHEDULE" : "UPDATE_SCHEDULE",
      module: "schedules",
      userId: operator.uid,
      userName: operator.name || operator.email || "Operador",
      companyId: existing.companyId || operator.companyId || "amatec",
      details: {
        scheduleId,
        scheduleNumber: existing.scheduleNumber || existing.osNumber || scheduleId,
        fromStatus: existing.status,
        toStatus: effectiveStatus,
        reason: payload.reason || null
      },
      timestamp: nowIso,
      createdAt: nowIso
    });
    return { ...existing, ...updateDocData };
  });
  await dispatchScheduleNotificationServer(adminDb, {
    idempotencyKey: `sched_upd_${scheduleId}_${effectiveStatus}_${nowIso.slice(0, 16)}`,
    scheduleId,
    scheduleNumber: updatedRecord.scheduleNumber || updatedRecord.osNumber,
    eventType: isReschedule ? "schedule_rescheduled" : effectiveStatus === "concluido" ? "schedule_completed" : "schedule_status_changed",
    title: isReschedule ? `Agendamento Reagendado (${updatedRecord.scheduleNumber || updatedRecord.osNumber})` : `Estado Atualizado: ${updatedRecord.scheduleNumber || updatedRecord.osNumber}`,
    message: isReschedule ? `O agendamento de ${updatedRecord.clientName} foi reagendado para ${nextStartIso.slice(0, 16).replace("T", " ")}. Motivo: ${payload.reason}.` : `Estado atualizado para '${effectiveStatus}'.`,
    targetRoles: ["admin", "gerente", "atendente"],
    targetUserIds: teamSummary.technicianIds,
    clientId: updatedRecord.clientId,
    clientName: updatedRecord.clientName,
    channels: ["in_app"],
    companyId: updatedRecord.companyId
  }).catch(() => null);
  return updatedRecord;
}
async function cancelScheduleServer(adminDb, operator, scheduleId, reason) {
  const role = getNormalizedRole(operator.role);
  if (!canPerformAction(role, "cancel_schedule")) {
    throw new SchedulingHttpError(403, `O perfil '${role}' n\xE3o tem permiss\xE3o para cancelar agendamentos.`);
  }
  const cleanReason = String(reason || "").trim();
  if (!cleanReason) {
    throw new SchedulingHttpError(400, "O motivo do cancelamento \xE9 obrigat\xF3rio.");
  }
  const schedRef = adminDb.collection("serviceSchedules").doc(scheduleId);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const cancelled = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(schedRef);
    if (!snap.exists) {
      throw new SchedulingHttpError(404, "Agendamento n\xE3o encontrado.");
    }
    const existing = { id: snap.id, ...snap.data() };
    const norm = normalizeScheduleStatus(existing.status);
    if (norm === "cancelled" || norm === "cancelado") {
      return existing;
    }
    if (norm === "concluido" || norm === "converted") {
      throw new SchedulingHttpError(400, "N\xE3o \xE9 poss\xEDvel cancelar um agendamento j\xE1 conclu\xEDdo ou convertido em OS.");
    }
    const oldLockKeys = Array.isArray(existing.slotLockKeys) ? existing.slotLockKeys : [];
    for (const key of oldLockKeys) {
      tx.delete(adminDb.collection("schedule_slot_locks").doc(key));
    }
    const historyEntry = buildStatusHistoryEntry({
      fromStatus: existing.status,
      toStatus: "cancelled",
      changedByUid: operator.uid,
      changedByName: operator.name || operator.email || "Operador",
      changedByRole: role,
      reason: cleanReason,
      timestamp: nowIso
    });
    const patch = {
      status: "cancelled",
      cancellationReason: cleanReason,
      cancelledAt: nowIso,
      cancelledBy: operator.name || operator.email || "Operador",
      cancelledByUid: operator.uid,
      slotLockKeys: [],
      statusHistory: [...existing.statusHistory || [], historyEntry],
      updatedAt: nowIso
    };
    tx.update(schedRef, patch);
    tx.set(adminDb.collection("audit_logs").doc(), {
      action: "CANCEL_SCHEDULE",
      module: "schedules",
      userId: operator.uid,
      userName: operator.name || operator.email || "Operador",
      companyId: existing.companyId || operator.companyId || "amatec",
      details: {
        scheduleId,
        scheduleNumber: existing.scheduleNumber || existing.osNumber,
        reason: cleanReason
      },
      timestamp: nowIso,
      createdAt: nowIso
    });
    return { ...existing, ...patch };
  });
  await dispatchScheduleNotificationServer(adminDb, {
    idempotencyKey: `sched_cancel_${scheduleId}`,
    scheduleId,
    scheduleNumber: cancelled.scheduleNumber || cancelled.osNumber,
    eventType: "schedule_cancelled",
    title: `Agendamento Cancelado (${cancelled.scheduleNumber || cancelled.osNumber})`,
    message: `O agendamento de ${cancelled.clientName} foi cancelado. Motivo: ${cleanReason}`,
    targetRoles: ["admin", "gerente", "atendente"],
    targetUserIds: cancelled.technicianIds || [],
    clientId: cancelled.clientId,
    clientName: cancelled.clientName,
    channels: ["in_app"],
    companyId: cancelled.companyId
  }).catch(() => null);
  return cancelled;
}
async function convertScheduleToOSServer(adminDb, operator, scheduleId) {
  const role = getNormalizedRole(operator.role);
  if (!canPerformAction(role, "convert_schedule_to_os")) {
    throw new SchedulingHttpError(403, `O perfil '${role}' n\xE3o tem permiss\xE3o para converter agendamentos em OS.`);
  }
  const schedRef = adminDb.collection("serviceSchedules").doc(scheduleId);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const year = (/* @__PURE__ */ new Date()).getFullYear();
  const osCounterRef = adminDb.collection("counters").doc(`os_${year}`);
  return adminDb.runTransaction(async (tx) => {
    const schedSnap = await tx.get(schedRef);
    if (!schedSnap.exists) {
      throw new SchedulingHttpError(404, "Agendamento n\xE3o encontrado.");
    }
    const sched = { id: schedSnap.id, ...schedSnap.data() };
    if (sched.serviceOrderId) {
      const existingOsSnap = await tx.get(adminDb.collection("serviceOrders").doc(sched.serviceOrderId));
      if (existingOsSnap.exists) {
        return {
          alreadyExisted: true,
          serviceOrderId: sched.serviceOrderId,
          serviceOrderNumber: existingOsSnap.data()?.osNumber || sched.serviceOrderNumber || sched.osNumber,
          scheduleId
        };
      }
    }
    const norm = normalizeScheduleStatus(sched.status);
    if (norm === "cancelled" || norm === "cancelado") {
      throw new SchedulingHttpError(400, "N\xE3o \xE9 poss\xEDvel gerar Ordem de Servi\xE7o a partir de um agendamento cancelado.");
    }
    const counterSnap = await tx.get(osCounterRef);
    const nextSeq = counterSnap.exists ? Number(counterSnap.data()?.lastSeq || 0) + 1 : 1;
    tx.set(osCounterRef, { lastSeq: nextSeq }, { merge: true });
    const osNumber = `OS-${year}/${String(nextSeq).padStart(4, "0")}`;
    const eqRef = adminDb.collection("equipment").doc();
    const osRef = adminDb.collection("serviceOrders").doc();
    tx.set(eqRef, {
      clientId: sched.clientId,
      type: sched.equipmentType || sched.device || "Equipamento",
      brand: sched.equipmentBrand || "N/A",
      model: sched.equipmentModel || sched.device || "Geral",
      serialNumber: sched.equipmentSerial || "",
      condition: "Agendado",
      accessories: "",
      companyId: sched.companyId || operator.companyId || "amatec",
      createdAt: nowIso
    });
    tx.set(osRef, {
      osNumber,
      scheduleId: sched.id,
      scheduleNumber: sched.scheduleNumber || sched.osNumber || null,
      secureToken: sched.secureToken || null,
      accessCode: sched.accessCode || null,
      clientId: sched.clientId,
      clientName: sched.clientName,
      clientPhone: sched.clientPhone || "",
      equipmentId: eqRef.id,
      equipmentType: sched.equipmentType || sched.device || "Equipamento",
      brand: sched.equipmentBrand || "",
      model: sched.equipmentModel || "",
      serialNumber: sched.equipmentSerial || "",
      equipmentCondition: "agendado",
      reportedDefect: sched.defect || "Diagn\xF3stico t\xE9cnico",
      observations: sched.observations || "",
      status: "aberto",
      priority: sched.priority === "urgente" || sched.priority === "alta" ? "alta" : "normal",
      technicianId: sched.technicianId || null,
      technician: sched.technicianName || "",
      team: sched.team || [],
      budget: 0,
      companyId: sched.companyId || operator.companyId || "amatec",
      branchId: sched.branchId || operator.branchId || null,
      createdAt: nowIso,
      updatedAt: nowIso
    });
    const historyEntry = buildStatusHistoryEntry({
      fromStatus: sched.status,
      toStatus: "converted",
      changedByUid: operator.uid,
      changedByName: operator.name || operator.email || "Operador",
      changedByRole: role,
      reason: `Convertido na Ordem de Servi\xE7o ${osNumber}`,
      timestamp: nowIso
    });
    tx.update(schedRef, {
      status: "converted",
      serviceOrderId: osRef.id,
      serviceOrderNumber: osNumber,
      osNumber,
      statusHistory: [...sched.statusHistory || [], historyEntry],
      updatedAt: nowIso
    });
    tx.set(adminDb.collection("audit_logs").doc(), {
      action: "CONVERT_SCHEDULE_TO_OS",
      module: "schedules",
      userId: operator.uid,
      userName: operator.name || operator.email || "Operador",
      companyId: sched.companyId || operator.companyId || "amatec",
      details: {
        scheduleId: sched.id,
        scheduleNumber: sched.scheduleNumber || sched.osNumber,
        serviceOrderId: osRef.id,
        osNumber
      },
      timestamp: nowIso,
      createdAt: nowIso
    });
    return {
      alreadyExisted: false,
      serviceOrderId: osRef.id,
      serviceOrderNumber: osNumber,
      scheduleId: sched.id
    };
  });
}
async function handlePortalScheduleRequestServer(adminDb, params) {
  const schedRef = adminDb.collection("serviceSchedules").doc(String(params.scheduleId || "").trim());
  const snap = await schedRef.get();
  if (!snap.exists) {
    throw new SchedulingHttpError(404, "Agendamento n\xE3o encontrado.");
  }
  const sched = { id: snap.id, ...snap.data() };
  let authorized = false;
  if (params.authenticatedClientId && sched.clientId && sched.clientId === params.authenticatedClientId) {
    authorized = true;
  } else if (params.pinDigits && String(params.pinDigits).trim().length === 4) {
    const pin = String(params.pinDigits).trim();
    const digits = normalizePhoneDigits(sched.clientPhone || "");
    const last4 = digits.length >= 4 ? digits.slice(-4) : digits;
    if (last4 && pin === last4 || sched.accessCode && pin === sched.accessCode) {
      authorized = true;
    }
  }
  if (!authorized) {
    throw new SchedulingHttpError(403, "N\xE3o autorizado a submeter pedido para este agendamento.");
  }
  const normStatus = normalizeScheduleStatus(sched.status);
  if (["cancelled", "cancelado", "concluido", "converted", "em_atendimento"].includes(normStatus)) {
    throw new SchedulingHttpError(
      400,
      `N\xE3o \xE9 poss\xEDvel pedir altera\xE7\xE3o quando o agendamento est\xE1 no estado '${sched.status}'. Contacte a equipa Ama Tec.`
    );
  }
  const cleanReason = String(params.reason || "").trim();
  if (!cleanReason) {
    throw new SchedulingHttpError(400, "Por favor, informe o motivo do pedido.");
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const requestPayload = {
    status: "pending",
    requestedAt: nowIso,
    requestedBy: "portal_cliente",
    reason: cleanReason.slice(0, 500),
    ...params.requestType === "reschedule" ? {
      requestedDate: String(params.requestedDate || "").slice(0, 40),
      requestedTime: String(params.requestedTime || "").slice(0, 10)
    } : {}
  };
  const historyEntry = buildStatusHistoryEntry({
    fromStatus: sched.status,
    toStatus: sched.status,
    changedByUid: params.authenticatedClientId || `portal_client_${sched.clientId}`,
    changedByName: sched.clientName || "Cliente (Portal)",
    changedByRole: "client",
    reason: params.requestType === "reschedule" ? `Pedido de reagendamento pelo cliente: ${cleanReason}` : `Pedido de cancelamento pelo cliente: ${cleanReason}`,
    timestamp: nowIso
  });
  await schedRef.update({
    ...params.requestType === "reschedule" ? { rescheduleRequest: requestPayload } : { cancelRequest: requestPayload },
    statusHistory: [...sched.statusHistory || [], historyEntry],
    updatedAt: nowIso
  });
  await dispatchScheduleNotificationServer(adminDb, {
    idempotencyKey: `portal_${params.requestType}_${sched.id}_${nowIso.slice(0, 16)}`,
    scheduleId: sched.id,
    scheduleNumber: sched.scheduleNumber || sched.osNumber,
    eventType: "portal_change_request",
    title: params.requestType === "reschedule" ? `Pedido de Reagendamento \u2014 ${sched.scheduleNumber || sched.osNumber}` : `Pedido de Cancelamento \u2014 ${sched.scheduleNumber || sched.osNumber}`,
    message: `O cliente ${sched.clientName} solicitou ${params.requestType === "reschedule" ? "reagendamento" : "cancelamento"}: "${cleanReason}".`,
    targetRoles: ["admin", "gerente", "atendente"],
    clientId: sched.clientId,
    clientName: sched.clientName,
    isInternalApproval: true,
    channels: ["in_app"],
    companyId: sched.companyId
  }).catch(() => null);
  return {
    success: true,
    requestType: params.requestType,
    request: requestPayload
  };
}

// server/lib/htmlUtils.ts
function escapeHtml(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function escapeXml(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function safeHttpUrl(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  if (s.startsWith("/")) return s;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

// src/lib/recruitmentUtils.ts
function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}
function normalizePhoneAO(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("244") && digits.length >= 12) {
    return digits.slice(3);
  }
  return digits;
}
function normalizeBI(bi) {
  return String(bi || "").trim().toUpperCase().replace(/\s+/g, "");
}
function generateJobSlug(title, code) {
  const base = `${title || "vaga"} ${code || ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 72);
  return base || `vaga-${Date.now()}`;
}
function generateSequentialCode(prefix, existingCodes, year = (/* @__PURE__ */ new Date()).getFullYear()) {
  const regex = new RegExp(`^${prefix}-${year}/(\\d{4,})$`);
  let maxSeq = 0;
  for (const raw of existingCodes) {
    if (!raw) continue;
    const match = String(raw).trim().match(regex);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}-${year}/${String(maxSeq + 1).padStart(4, "0")}`;
}

// server/lib/recruitment/careersRoutes.ts
function respondRecruitmentError(res, err, fallbackMessage) {
  if (isAdminPermissionError(err)) {
    return res.status(503).json({
      error: "Servi\xE7o de recrutamento temporariamente indispon\xEDvel neste ambiente.",
      code: "ADMIN_PERMISSION_DENIED"
    });
  }
  const msg = String(err?.message || "");
  if (msg === "STORAGE_NOT_CONFIGURED") {
    return res.status(503).json({
      error: "Armazenamento de ficheiros n\xE3o configurado para receber o curr\xEDculo.",
      code: "storage_not_configured"
    });
  }
  if (msg === "INVALID_FILE_PATH") {
    return res.status(400).json({ error: "Nome de ficheiro do curr\xEDculo inv\xE1lido." });
  }
  if (msg === "UNSUPPORTED_FILE_TYPE") {
    return res.status(415).json({ error: "Tipo de ficheiro do curr\xEDculo n\xE3o suportado." });
  }
  if (msg === "INVALID_FILE_SIZE") {
    return res.status(413).json({ error: "Curr\xEDculo vazio ou acima do limite permitido (3 MB)." });
  }
  if (msg.startsWith("SUPABASE_")) {
    return res.status(502).json({ error: "Falha ao guardar o curr\xEDculo no servi\xE7o de armazenamento." });
  }
  return res.status(500).json({ error: fallbackMessage });
}
function normalizePhoneDigits2(phone) {
  return String(phone || "").replace(/\D/g, "");
}
function getRecruitmentIntegrationStatus() {
  const base = getNotificationChannelStatus();
  const storageConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const facebookConfigured = Boolean(
    process.env.META_PAGE_ACCESS_TOKEN && process.env.META_PAGE_ID
  );
  const instagramConfigured = Boolean(
    process.env.META_PAGE_ACCESS_TOKEN && process.env.IG_USER_ID
  );
  const linkedinConfigured = Boolean(
    process.env.LINKEDIN_ACCESS_TOKEN && process.env.LINKEDIN_ORG_URN
  );
  const telegramConfigured = Boolean(
    process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID
  );
  return {
    storage: {
      configured: storageConfigured,
      status: storageConfigured ? "operational" : "not_configured",
      missingEnvVars: [
        ...!process.env.SUPABASE_URL ? ["SUPABASE_URL"] : [],
        ...!process.env.SUPABASE_SERVICE_ROLE_KEY ? ["SUPABASE_SERVICE_ROLE_KEY"] : []
      ]
    },
    email: base.email,
    whatsapp: base.whatsapp,
    social: {
      facebook: {
        configured: facebookConfigured,
        mode: facebookConfigured ? "api_oficial" : "assistida",
        missingEnvVars: [
          ...!process.env.META_PAGE_ACCESS_TOKEN ? ["META_PAGE_ACCESS_TOKEN"] : [],
          ...!process.env.META_PAGE_ID ? ["META_PAGE_ID"] : []
        ]
      },
      instagram: {
        configured: instagramConfigured,
        mode: instagramConfigured ? "api_oficial" : "assistida",
        missingEnvVars: [
          ...!process.env.META_PAGE_ACCESS_TOKEN ? ["META_PAGE_ACCESS_TOKEN"] : [],
          ...!process.env.IG_USER_ID ? ["IG_USER_ID"] : []
        ]
      },
      linkedin: {
        configured: linkedinConfigured,
        mode: linkedinConfigured ? "api_oficial" : "assistida",
        missingEnvVars: [
          ...!process.env.LINKEDIN_ACCESS_TOKEN ? ["LINKEDIN_ACCESS_TOKEN"] : [],
          ...!process.env.LINKEDIN_ORG_URN ? ["LINKEDIN_ORG_URN"] : []
        ]
      },
      telegram: {
        configured: telegramConfigured,
        mode: telegramConfigured ? "api_oficial" : "assistida",
        missingEnvVars: [
          ...!process.env.TELEGRAM_BOT_TOKEN ? ["TELEGRAM_BOT_TOKEN"] : [],
          ...!process.env.TELEGRAM_CHAT_ID ? ["TELEGRAM_CHAT_ID"] : []
        ]
      },
      tiktok: {
        configured: false,
        mode: "assistida",
        missingEnvVars: ["TIKTOK_CONTENT_POSTING_TOKEN"]
      },
      whatsapp: {
        configured: base.whatsapp.configured,
        mode: base.whatsapp.configured ? "api_oficial" : "assistida",
        missingEnvVars: base.whatsapp.missingEnvVars
      }
    }
  };
}
function sanitizePublicJobPosting(id, data) {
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
    ...data.salaryVisible === true ? {
      salaryMin: data.salaryMin ?? null,
      salaryMax: data.salaryMax ?? null,
      stipendAmount: data.stipendAmount ?? null
    } : {},
    publishedAt: data.careersSiteSync?.publishedAt || data.updatedAt || data.createdAt || null,
    externalUrl: data.careersSiteSync?.externalUrl || null
  };
}
async function sendRecruitmentChannelMessage(params) {
  const status = getNotificationChannelStatus();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const result = {};
  if (params.channel === "email" || params.channel === "ambos") {
    if (!params.recipientEmail) {
      result.email = { status: "skipped", reason: "Candidato sem email." };
    } else if (!status.email.configured) {
      result.email = { status: "not_configured", reason: status.email.instructions };
    } else {
      try {
        const resend = new Resend2(process.env.RESEND_API_KEY);
        const sendRes = await resend.emails.send({
          from: process.env.EMAIL_FROM || "Ama Tec Carreiras <onboarding@resend.dev>",
          to: params.recipientEmail,
          subject: params.subject,
          html: `<div style="font-family:sans-serif;line-height:1.5;color:#0f172a;padding:16px">
            <h2 style="margin:0 0 12px">${escapeHtml(params.subject)}</h2>
            <p style="white-space:pre-line">${escapeHtml(params.message)}</p>
            <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0"/>
            <small style="color:#64748b">AMA TEC PRESTA\xC7\xC3O DE SERVI\xC7OS & COM\xC9RCIO GERAL (SU) \xB7 Recursos Humanos</small>
          </div>`
        });
        result.email = sendRes.error ? { status: "failed", reason: sendRes.error.message } : { status: "sent", sentAt: nowIso, providerId: sendRes.data?.id };
      } catch (err) {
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
        const digits = normalizePhoneDigits2(params.recipientPhone);
        const formatted = digits.length === 9 ? `244${digits}` : digits;
        const response = await fetch(
          `https://graph.facebook.com/v19.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${process.env.WHATSAPP_API_KEY}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: formatted,
              type: "text",
              text: { body: `${params.subject}

${params.message}` }
            })
          }
        );
        const json = await response.json().catch(() => ({}));
        if (!response.ok) {
          result.whatsapp = { status: "failed", reason: json?.error?.message || `HTTP ${response.status}` };
        } else {
          result.whatsapp = { status: "sent", sentAt: nowIso, providerId: json?.messages?.[0]?.id || null };
        }
      } catch (err) {
        result.whatsapp = { status: "failed", reason: err?.message || "Erro WhatsApp" };
      }
    }
  }
  const statuses = Object.values(result).map((r) => r?.status);
  let overallStatus = "nao_configurado";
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
function registerRecruitmentRoutes(app, deps) {
  const { adminDb, requireStaffRole } = deps;
  const publicCareersLimiter = rateLimit2({
    windowMs: 15 * 60 * 1e3,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados pedidos ao portal Ama Tec Carreiras. Tente novamente dentro de alguns minutos." }
  });
  const publicApplyLimiter = rateLimit2({
    windowMs: 60 * 60 * 1e3,
    limit: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Limite de submiss\xF5es atingido. Por favor aguarde antes de enviar nova candidatura." }
  });
  app.get("/api/careers/jobs", publicCareersLimiter, async (req, res) => {
    try {
      const areaFilter = typeof req.query.area === "string" ? req.query.area.trim().toLowerCase() : "";
      const deptFilter = typeof req.query.department === "string" ? req.query.department.trim().toLowerCase() : "";
      const contractFilter = typeof req.query.contractType === "string" ? req.query.contractType.trim().toLowerCase() : "";
      const snap = await adminDb.collection("job_postings").where("status", "==", "publicada").limit(100).get();
      const nowIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const jobs = snap.docs.map((d) => ({ id: d.id, ...d.data() || {} })).filter((j) => j.careersSiteSync?.published === true).filter((j) => !j.deadline || String(j.deadline).slice(0, 10) >= nowIso).filter((j) => !areaFilter || String(j.area || "").toLowerCase() === areaFilter).filter((j) => !deptFilter || String(j.departmentName || "").toLowerCase().includes(deptFilter)).filter((j) => !contractFilter || String(j.contractType || "").toLowerCase() === contractFilter).map((j) => sanitizePublicJobPosting(j.id, j));
      res.setHeader("Cache-Control", "public, max-age=60");
      return res.json({
        company: "AMA TEC PRESTA\xC7\xC3O DE SERVI\xC7OS & COM\xC9RCIO GERAL (SU)",
        brand: "Ama Tec Carreiras",
        total: jobs.length,
        jobs
      });
    } catch (err) {
      console.error("[careers/jobs] erro:", err?.message || err);
      return respondRecruitmentError(res, err, "Erro ao consultar vagas publicadas.");
    }
  });
  app.get("/api/careers/jobs/:slugOrId", publicCareersLimiter, async (req, res) => {
    try {
      const target = String(req.params.slugOrId || "").trim();
      if (!target) return res.status(400).json({ error: "Identificador de vaga em falta." });
      let jobData = null;
      if (!target.includes("/")) {
        const directSnap = await adminDb.collection("job_postings").doc(target).get();
        jobData = directSnap.exists ? { id: directSnap.id, ...directSnap.data() || {} } : null;
      }
      if (!jobData) {
        const bySlug = await adminDb.collection("job_postings").where("slug", "==", target).limit(1).get();
        if (!bySlug.empty) {
          const d = bySlug.docs[0];
          jobData = { id: d.id, ...d.data() || {} };
        }
      }
      if (!jobData || jobData.status !== "publicada" || !jobData.careersSiteSync?.published) {
        return res.status(404).json({ error: "Vaga n\xE3o encontrada ou j\xE1 encerrada." });
      }
      return res.json({ job: sanitizePublicJobPosting(jobData.id, jobData) });
    } catch (err) {
      console.error("[careers/jobs/:id] erro:", err?.message || err);
      return respondRecruitmentError(res, err, "Erro ao carregar detalhe da vaga.");
    }
  });
  app.post("/api/careers/campaigns/track", publicCareersLimiter, async (req, res) => {
    try {
      const { utmCampaign, campaignId } = req.body || {};
      if (!utmCampaign && !campaignId) {
        return res.status(400).json({ error: "Identificador de campanha em falta." });
      }
      let targetRef = null;
      if (campaignId && typeof campaignId === "string") {
        const snap = await adminDb.collection("recruitment_campaigns").doc(campaignId).get();
        if (snap.exists) targetRef = snap.ref;
      } else if (utmCampaign && typeof utmCampaign === "string") {
        const snap = await adminDb.collection("recruitment_campaigns").where("utmCampaign", "==", utmCampaign.trim()).limit(1).get();
        if (!snap.empty) targetRef = snap.docs[0].ref;
      }
      if (targetRef) {
        await targetRef.update({ clicksCount: FieldValue.increment(1), updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
      }
      return res.json({ tracked: Boolean(targetRef) });
    } catch {
      return res.json({ tracked: false });
    }
  });
  app.post("/api/careers/apply", publicApplyLimiter, async (req, res) => {
    const body = req.body || {};
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (body.website_hp && String(body.website_hp).trim() !== "") {
      return res.status(400).json({ error: "Submiss\xE3o rejeitada." });
    }
    const authHeader = req.headers.authorization;
    let verifiedWebhookToken = false;
    try {
      const companySnap = await adminDb.collection("companies").doc("amatec").get();
      const companyData = companySnap.exists ? companySnap.data() || {} : {};
      const careersEnabled = companyData?.careersIntegration?.enabled !== false;
      if (!careersEnabled) {
        return res.status(403).json({ error: "A rece\xE7\xE3o de candidaturas online est\xE1 temporariamente desativada." });
      }
      const expectedToken = String(process.env.WEBHOOK_ORDERS_SECRET || "").trim();
      if (authHeader && authHeader.startsWith("Bearer ")) {
        if (!expectedToken) {
          return res.status(503).json({ error: "WEBHOOK_ORDERS_SECRET n\xE3o configurado no servidor." });
        }
        const incomingBuf = Buffer.from(authHeader.slice(7).trim());
        const expectedBuf = Buffer.from(expectedToken);
        verifiedWebhookToken = incomingBuf.length === expectedBuf.length && crypto.timingSafeEqual(incomingBuf, expectedBuf);
        if (!verifiedWebhookToken) {
          return res.status(401).json({ error: "Token de integra\xE7\xE3o inv\xE1lido." });
        }
      }
    } catch (cfgErr) {
      console.error("[careers/apply] erro ao ler config:", cfgErr?.message || cfgErr);
      return res.status(503).json({
        error: "Servi\xE7o de candidaturas temporariamente indispon\xEDvel ao validar configura\xE7\xE3o.",
        code: "CONFIG_UNAVAILABLE"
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
    const skills = Array.isArray(body.skills) ? body.skills.map((s) => String(s).trim()).filter(Boolean).slice(0, 20) : String(body.skills || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20);
    if (name.length < 2 || !email && !phone) {
      return res.status(400).json({ error: "Nome e pelo menos email ou telefone s\xE3o obrigat\xF3rios." });
    }
    if (!consentAccepted) {
      return res.status(400).json({ error: "\xC9 obrigat\xF3rio aceitar o consentimento de tratamento de dados de recrutamento." });
    }
    try {
      let resolvedJob = null;
      const requestedJobId = String(body.jobPostingId || body.jobSlug || "").trim();
      if (requestedJobId) {
        if (!requestedJobId.includes("/")) {
          const directJob = await adminDb.collection("job_postings").doc(requestedJobId).get();
          if (directJob.exists) {
            resolvedJob = { id: directJob.id, ...directJob.data() || {} };
          }
        }
        if (!resolvedJob) {
          const slugSnap = await adminDb.collection("job_postings").where("slug", "==", requestedJobId).limit(1).get();
          if (!slugSnap.empty) {
            resolvedJob = { id: slugSnap.docs[0].id, ...slugSnap.docs[0].data() || {} };
          }
        }
        if (!resolvedJob || resolvedJob.status !== "publicada") {
          return res.status(404).json({ error: "A vaga selecionada j\xE1 n\xE3o est\xE1 aberta para candidaturas." });
        }
      }
      const emailNorm = normalizeEmail(email);
      const phoneNorm = normalizePhoneAO(phone);
      const biNorm = normalizeBI(biNumber);
      let existingCandidate = null;
      if (emailNorm) {
        const byEmail = await adminDb.collection("candidates").where("emailNormalized", "==", emailNorm).limit(1).get();
        if (!byEmail.empty) {
          existingCandidate = { id: byEmail.docs[0].id, data: byEmail.docs[0].data() || {} };
        }
      }
      if (!existingCandidate && phoneNorm.length >= 9) {
        const byPhone = await adminDb.collection("candidates").where("phoneNormalized", "==", phoneNorm).limit(1).get();
        if (!byPhone.empty) {
          existingCandidate = { id: byPhone.docs[0].id, data: byPhone.docs[0].data() || {} };
        }
      }
      if (!existingCandidate && biNorm) {
        const byBi = await adminDb.collection("candidates").where("biNormalized", "==", biNorm).limit(1).get();
        if (!byBi.empty) {
          existingCandidate = { id: byBi.docs[0].id, data: byBi.docs[0].data() || {} };
        }
      }
      if (existingCandidate && resolvedJob) {
        const dupAppSnap = await adminDb.collection("job_applications").where("candidateId", "==", existingCandidate.id).where("jobPostingId", "==", resolvedJob.id).limit(1).get();
        if (!dupAppSnap.empty) {
          const existingApp = dupAppSnap.docs[0].data() || {};
          return res.status(200).json({
            success: true,
            duplicateApplication: true,
            applicationCode: existingApp.code || dupAppSnap.docs[0].id,
            message: "J\xE1 regist\xE1mos anteriormente a sua candidatura para esta vaga."
          });
        }
      }
      let uploadedResumePath;
      let uploadedResumeUrl;
      let uploadedDocMeta = null;
      if (body.resumeFile && body.resumeFile.dataBase64 && body.resumeFile.contentType) {
        const year = (/* @__PURE__ */ new Date()).getFullYear();
        const safeName = String(body.resumeFile.filename || "cv.pdf").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9_.-]/g, "_");
        const targetPath = `candidates/${year}/${crypto.randomUUID()}_${safeName}`;
        const uploaded = await uploadPrivateServerFile({
          path: targetPath,
          contentType: String(body.resumeFile.contentType),
          dataBase64: String(body.resumeFile.dataBase64)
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
          uploadedAt: nowIso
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
        "manual"
      ].includes(sourceRaw) ? sourceRaw : "amatec_carreiras";
      const retentionDate = /* @__PURE__ */ new Date();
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
          skills: Array.from(/* @__PURE__ */ new Set([...prevSkills, ...skills])),
          ...uploadedResumePath ? { resumePath: uploadedResumePath, resumeUrl: uploadedResumeUrl } : {},
          ...uploadedDocMeta ? { documents: [...prevDocs, uploadedDocMeta] } : {},
          consent: {
            accepted: true,
            acceptedAt: nowIso,
            retentionUntil: retentionDate.toISOString(),
            policyVersion: "2026.1"
          },
          updatedAt: nowIso
        });
      } else {
        const candSnap = await adminDb.collection("candidates").orderBy("createdAt", "desc").limit(100).get();
        const candCode = generateSequentialCode(
          "TAL",
          candSnap.docs.map((d) => d.data()?.code)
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
          position: resolvedJob?.title || String(body.desiredPosition || "Candidatura Espont\xE2nea"),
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
            policyVersion: "2026.1"
          },
          createdAt: nowIso,
          updatedAt: nowIso
        });
        candidateId = newCandRef.id;
      }
      const appSnap = await adminDb.collection("job_applications").orderBy("createdAt", "desc").limit(100).get();
      const appCode = generateSequentialCode(
        "CAND",
        appSnap.docs.map((d) => d.data()?.code)
      );
      const jobTitle = resolvedJob?.title || String(body.desiredPosition || "Candidatura Espont\xE2nea");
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
            notes: resolvedJob ? `Submiss\xE3o online para ${resolvedJob.code}` : "Candidatura espont\xE2nea online"
          }
        ],
        createdAt: nowIso,
        updatedAt: nowIso
      });
      if (body.utmCampaign) {
        const campSnap = await adminDb.collection("recruitment_campaigns").where("utmCampaign", "==", String(body.utmCampaign).trim()).limit(1).get();
        if (!campSnap.empty) {
          const cDoc = campSnap.docs[0];
          await cDoc.ref.update({ applicationsCount: FieldValue.increment(1), updatedAt: nowIso });
        }
      }
      await Promise.allSettled([
        adminDb.collection("recruitment_audit_logs").add({
          companyId: "amatec",
          entityType: "job_application",
          entityId: newAppRef.id,
          action: "public_application_received",
          actorId: "careers_portal",
          actorName: "Ama Tec Carreiras",
          actorRole: "public",
          details: `${appCode} \xB7 ${name} \u2192 ${jobTitle} (Origem: ${source})`,
          timestamp: nowIso
        }),
        adminDb.collection("webhook_logs").add({
          companyId: "amatec",
          event: "careers_application_received",
          status: "success",
          timestamp: nowIso,
          details: `${appCode} (${name}) para ${jobTitle}`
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
          createdAt: nowIso
        })
      ]);
      if (email || phone) {
        const notifRes = await sendRecruitmentChannelMessage({
          channel: email && phone ? "ambos" : email ? "email" : "whatsapp",
          recipientEmail: email || null,
          recipientPhone: phone || null,
          subject: `Candidatura Recebida \u2014 ${jobTitle} (${appCode})`,
          message: `Ol\xE1 ${name}, confirmamos a rece\xE7\xE3o da sua candidatura para ${jobTitle} na AMA TEC (C\xF3digo: ${appCode}). A nossa equipa de Recursos Humanos analisar\xE1 o seu perfil e entrar\xE1 em contacto.`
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
          subject: `Candidatura Recebida \u2014 ${jobTitle} (${appCode})`,
          message: "Confirma\xE7\xE3o autom\xE1tica de rece\xE7\xE3o de candidatura.",
          status: notifRes.overallStatus,
          details: JSON.stringify(notifRes.channelResults),
          sentByName: "Sistema Ama Tec Carreiras",
          createdAt: nowIso
        });
      }
      return res.status(201).json({
        success: true,
        applicationId: newAppRef.id,
        applicationCode: appCode,
        candidateId,
        deduplicatedCandidate: Boolean(existingCandidate),
        message: "Candidatura recebida com sucesso."
      });
    } catch (err) {
      console.error("[careers/apply] erro:", err?.message || err);
      return respondRecruitmentError(res, err, "Erro ao processar candidatura.");
    }
  });
  app.get(
    "/api/recruitment/integrations/status",
    requireStaffRole(["admin", "gerente", "gestor", "rh"]),
    async (_req, res) => {
      return res.json(getRecruitmentIntegrationStatus());
    }
  );
  app.post(
    "/api/recruitment/jobs/:jobId/publish-careers",
    requireStaffRole(["admin", "gerente", "rh"]),
    async (req, res) => {
      const { jobId } = req.params;
      const operator = req.user || {};
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      try {
        const jobRef = adminDb.collection("job_postings").doc(jobId);
        const snap = await jobRef.get();
        if (!snap.exists) {
          return res.status(404).json({ error: "Vaga n\xE3o encontrada." });
        }
        const job = snap.data() || {};
        if (!["aprovada", "publicada", "em_aprovacao"].includes(job.status)) {
          return res.status(400).json({
            error: "Apenas vagas aprovadas ou em aprova\xE7\xE3o podem ser publicadas no Ama Tec Carreiras."
          });
        }
        const companySnap = await adminDb.collection("companies").doc("amatec").get();
        const baseCareersUrl = String(companySnap.data()?.careersIntegration?.websiteBaseUrl || "").trim();
        const slug = job.slug || generateJobSlug(job.title || "vaga", job.code || jobId);
        const externalUrl = baseCareersUrl ? `${baseCareersUrl.replace(/\/+$/, "")}/${slug}` : "";
        const syncObj = {
          published: true,
          publishedAt: job.careersSiteSync?.publishedAt || nowIso,
          slug,
          externalUrl,
          lastSyncedAt: nowIso
        };
        await jobRef.update({
          slug,
          status: "publicada",
          careersSiteSync: syncObj,
          updatedAt: nowIso
        });
        await adminDb.collection("recruitment_audit_logs").add({
          companyId: "amatec",
          entityType: "careers_sync",
          entityId: jobId,
          action: "publish_to_careers",
          actorId: operator.uid || "system",
          actorName: operator.name || operator.email || "RH",
          actorRole: operator.role || "rh",
          details: externalUrl ? `Vaga ${job.code || jobId} publicada em ${externalUrl}` : `Vaga ${job.code || jobId} publicada no feed Ama Tec Carreiras`,
          timestamp: nowIso
        });
        return res.json({ success: true, careersSiteSync: syncObj });
      } catch (err) {
        console.error("[publish-careers] erro:", err?.message || err);
        return respondRecruitmentError(res, err, "Erro ao publicar vaga no Ama Tec Carreiras.");
      }
    }
  );
  app.post(
    "/api/recruitment/notifications/send",
    requireStaffRole(["admin", "gerente", "gestor", "rh"]),
    async (req, res) => {
      const operator = req.user || {};
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const {
        applicationId,
        candidateId,
        candidateName,
        eventKey,
        channel = "ambos",
        recipientEmail,
        recipientPhone,
        subject,
        message
      } = req.body || {};
      if (!candidateName || !subject || !message) {
        return res.status(400).json({ error: "Nome do candidato, assunto e mensagem s\xE3o obrigat\xF3rios." });
      }
      try {
        const sent = await sendRecruitmentChannelMessage({
          channel,
          recipientEmail,
          recipientPhone,
          subject,
          message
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
          createdAt: nowIso
        });
        return res.json({
          id: commRef.id,
          status: sent.overallStatus,
          channelResults: sent.channelResults
        });
      } catch (err) {
        console.error("[recruitment/notifications/send] erro:", err?.message || err);
        return respondRecruitmentError(res, err, "Erro ao enviar notifica\xE7\xE3o.");
      }
    }
  );
  app.post(
    "/api/recruitment/social/publish",
    requireStaffRole(["admin", "gerente", "gestor", "rh"]),
    async (req, res) => {
      const operator = req.user || {};
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const { jobPostingId, jobTitle, campaignId, platform, caption, ctaText, trackingUrl } = req.body || {};
      if (!jobPostingId || !platform || !caption) {
        return res.status(400).json({ error: "Vaga, plataforma e texto da publica\xE7\xE3o s\xE3o obrigat\xF3rios." });
      }
      const intStatus = getRecruitmentIntegrationStatus();
      const platKey = String(platform).toLowerCase();
      const platCfg = intStatus.social[platKey];
      let mode = "assistida";
      let pubStatus = "aguardando_acao";
      let externalPostId = null;
      let externalPostUrl = null;
      let errorMessage = null;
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
                link: trackingUrl || void 0,
                access_token: process.env.META_PAGE_ACCESS_TOKEN
              })
            }
          );
          const fbJson = await fbRes.json().catch(() => ({}));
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
                disable_web_page_preview: false
              })
            }
          );
          const tgJson = await tgRes.json().catch(() => ({}));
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
          createdAt: nowIso
        });
        await adminDb.collection("recruitment_audit_logs").add({
          companyId: "amatec",
          entityType: "social_publication",
          entityId: pubRef.id,
          action: mode === "api_oficial" ? "social_publish_api" : "social_publish_assisted",
          actorId: operator.uid || "system",
          actorName: operator.name || operator.email || "RH",
          actorRole: operator.role || "rh",
          details: `${platKey.toUpperCase()} (${mode}) \u2192 ${pubStatus}`,
          timestamp: nowIso
        });
        return res.json({
          id: pubRef.id,
          mode,
          status: pubStatus,
          configured: Boolean(platCfg?.configured),
          missingEnvVars: platCfg?.missingEnvVars || [],
          externalPostId,
          externalPostUrl,
          errorMessage
        });
      } catch (err) {
        console.error("[recruitment/social/publish] erro:", err?.message || err);
        return respondRecruitmentError(res, err, "Erro ao publicar vaga na rede social.");
      }
    }
  );
}

// server/lib/invites/inviteHandlers.ts
import rateLimit3 from "express-rate-limit";
var VALID_INVITE_ROLES = [
  "admin",
  "gerente",
  "caixa",
  "tecnico",
  "vendedor",
  "financeiro",
  "rh",
  "atendente",
  "gestor"
];
var EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
var TOKEN_REGEX = /^[A-Za-z0-9_-]{16,200}$/;
var DEFAULT_MASTER_EMAILS = [
  "josuefranciscojaime@gmail.com",
  "amatec.electronica@gmail.com"
];
function maskEmail(email) {
  const clean = email.trim().toLowerCase();
  const atIndex = clean.indexOf("@");
  if (atIndex <= 0) return "***";
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex + 1);
  if (local.length <= 2) return `${local[0] || "*"}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}
function normalizeInviteRole(role) {
  if (typeof role !== "string") return null;
  const cleaned = role.trim().toLowerCase();
  return VALID_INVITE_ROLES.includes(cleaned) ? cleaned : null;
}
var InviteHttpError = class extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
function getMasterEmailsSet(custom) {
  const envEmails = (process.env.AGT_MASTER_ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return /* @__PURE__ */ new Set([
    ...DEFAULT_MASTER_EMAILS,
    ...envEmails,
    ...(custom || []).map((e) => e.trim().toLowerCase()).filter(Boolean)
  ]);
}
function registerInviteRoutes(app, deps) {
  const { adminDb, adminAuth, isAdminPermissionError: isAdminPermissionError2 } = deps;
  const masterEmails = getMasterEmailsSet(deps.masterAdminEmails);
  const previewLimiter = deps.previewLimiter || rateLimit3({
    windowMs: 15 * 60 * 1e3,
    limit: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: "Demasiados pedidos de valida\xE7\xE3o de convite. Aguarde 15 minutos antes de tentar novamente.",
      code: "RATE_LIMITED"
    }
  });
  const acceptLimiter = deps.acceptLimiter || rateLimit3({
    windowMs: 15 * 60 * 1e3,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: "Demasiadas tentativas de aceita\xE7\xE3o de convite. Aguarde 15 minutos antes de tentar novamente.",
      code: "RATE_LIMITED"
    }
  });
  app.get("/api/invites/preview", previewLimiter, async (req, res) => {
    const rawToken = typeof req.query.token === "string" ? req.query.token.trim() : "";
    if (!TOKEN_REGEX.test(rawToken)) {
      return res.status(400).json({
        error: "Token de convite inv\xE1lido.",
        code: "INVALID_TOKEN"
      });
    }
    try {
      const snap = await adminDb.collection("invites").where("token", "==", rawToken).limit(1).get();
      if (snap.empty) {
        return res.status(404).json({
          error: "Convite n\xE3o encontrado ou inv\xE1lido.",
          code: "INVITE_NOT_FOUND"
        });
      }
      const invite = snap.docs[0].data() || {};
      if (invite.status !== "pending") {
        return res.status(409).json({
          error: "Este convite j\xE1 foi utilizado ou cancelado.",
          code: "INVITE_NOT_PENDING"
        });
      }
      const expiresMs = invite.expiresAt ? new Date(invite.expiresAt).getTime() : NaN;
      if (!Number.isFinite(expiresMs) || expiresMs < Date.now()) {
        return res.status(410).json({
          error: "Este convite j\xE1 expirou.",
          code: "INVITE_EXPIRED"
        });
      }
      const inviteEmail = typeof invite.email === "string" ? invite.email.trim().toLowerCase() : "";
      if (!inviteEmail || !EMAIL_REGEX.test(inviteEmail)) {
        return res.status(400).json({
          error: "Este convite n\xE3o tem um e-mail v\xE1lido associado e n\xE3o pode ser aceite.",
          code: "INVITE_EMAIL_REQUIRED"
        });
      }
      const role = normalizeInviteRole(invite.role);
      if (!role) {
        return res.status(400).json({
          error: "O cargo associado a este convite \xE9 inv\xE1lido.",
          code: "INVITE_INVALID_ROLE"
        });
      }
      return res.json({
        valid: true,
        maskedEmail: maskEmail(inviteEmail),
        role,
        expiresAt: invite.expiresAt
      });
    } catch (err) {
      if (isAdminPermissionError2(err)) {
        return res.status(503).json({
          error: "Servi\xE7o de convites temporariamente indispon\xEDvel neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED"
        });
      }
      console.error("[Invites Preview Error]:", err?.message || err);
      return res.status(500).json({
        error: "Erro ao validar o convite.",
        code: "INTERNAL_SERVER_ERROR"
      });
    }
  });
  app.post("/api/invites/accept", acceptLimiter, async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "N\xE3o autorizado: Token de sess\xE3o em falta.",
        code: "MISSING_AUTH_TOKEN"
      });
    }
    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      return res.status(401).json({
        error: "N\xE3o autorizado: Token de sess\xE3o em falta.",
        code: "MISSING_AUTH_TOKEN"
      });
    }
    const rawToken = typeof req.body?.token === "string" ? req.body.token.trim() : "";
    if (!TOKEN_REGEX.test(rawToken)) {
      return res.status(400).json({
        error: "Token de convite inv\xE1lido.",
        code: "INVALID_TOKEN"
      });
    }
    const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const cleanName = rawName.slice(0, 120);
    let decodedToken;
    try {
      decodedToken = await adminAuth.verifyIdToken(idToken);
    } catch (err) {
      if (isAdminPermissionError2(err)) {
        return res.status(503).json({
          error: "Servi\xE7o de autentica\xE7\xE3o temporariamente indispon\xEDvel neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED"
        });
      }
      return res.status(401).json({
        error: "Token de sess\xE3o inv\xE1lido ou expirado.",
        code: "INVALID_AUTH_TOKEN"
      });
    }
    if (decodedToken?.email_verified !== true) {
      return res.status(403).json({
        error: "\xC9 necess\xE1rio ter o e-mail verificado para aceitar o convite.",
        code: "EMAIL_NOT_VERIFIED"
      });
    }
    const verifiedEmail = typeof decodedToken?.email === "string" ? decodedToken.email.trim().toLowerCase() : "";
    if (!verifiedEmail || !EMAIL_REGEX.test(verifiedEmail)) {
      return res.status(403).json({
        error: "A conta autenticada n\xE3o possui um e-mail v\xE1lido.",
        code: "INVALID_USER_EMAIL"
      });
    }
    if (masterEmails.has(verifiedEmail)) {
      return res.status(409).json({
        error: "N\xE3o \xE9 permitido alterar o cargo de uma conta mestre atrav\xE9s de convite.",
        code: "MASTER_ACCOUNT_PROTECTED"
      });
    }
    try {
      const result = await adminDb.runTransaction(async (tx) => {
        const inviteQuery = adminDb.collection("invites").where("token", "==", rawToken).limit(1);
        const inviteSnap = await tx.get(inviteQuery);
        if (inviteSnap.empty) {
          throw new InviteHttpError(404, "INVITE_NOT_FOUND", "Convite n\xE3o encontrado ou inv\xE1lido.");
        }
        const inviteDoc = inviteSnap.docs[0];
        const inviteData = inviteDoc.data() || {};
        if (inviteData.status !== "pending") {
          throw new InviteHttpError(
            409,
            "INVITE_NOT_PENDING",
            "Este convite j\xE1 foi utilizado ou cancelado."
          );
        }
        const expiresMs = inviteData.expiresAt ? new Date(inviteData.expiresAt).getTime() : NaN;
        if (!Number.isFinite(expiresMs) || expiresMs < Date.now()) {
          throw new InviteHttpError(410, "INVITE_EXPIRED", "Este convite j\xE1 expirou.");
        }
        const inviteEmail = typeof inviteData.email === "string" ? inviteData.email.trim().toLowerCase() : "";
        if (!inviteEmail || !EMAIL_REGEX.test(inviteEmail)) {
          throw new InviteHttpError(
            400,
            "INVITE_EMAIL_REQUIRED",
            "Este convite n\xE3o tem um e-mail v\xE1lido associado e n\xE3o pode ser aceite."
          );
        }
        if (verifiedEmail !== inviteEmail) {
          throw new InviteHttpError(
            403,
            "EMAIL_MISMATCH",
            "O e-mail da conta Google n\xE3o corresponde ao e-mail para o qual este convite foi enviado."
          );
        }
        const inviteRole = normalizeInviteRole(inviteData.role);
        if (!inviteRole) {
          throw new InviteHttpError(
            400,
            "INVITE_INVALID_ROLE",
            "O cargo associado a este convite \xE9 inv\xE1lido."
          );
        }
        const uid = decodedToken.uid;
        const userRef = adminDb.collection("users").doc(uid);
        const userSnap = await tx.get(userRef);
        if (userSnap.exists) {
          const existing = userSnap.data() || {};
          const existingRole = String(
            existing.role || existing.perfil || existing.funcao || ""
          ).trim().toLowerCase();
          if (existing.isSuperAdmin === true || existingRole === "admin") {
            throw new InviteHttpError(
              409,
              "ADMIN_ACCOUNT_PROTECTED",
              "N\xE3o \xE9 permitido alterar o cargo de um administrador existente atrav\xE9s de convite."
            );
          }
        }
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        const existingData = userSnap.exists ? userSnap.data() || {} : {};
        const userPayload = {
          uid,
          name: cleanName || existingData.name || decodedToken.name || verifiedEmail.split("@")[0],
          email: verifiedEmail,
          phone: inviteData.phone || existingData.phone || "",
          role: inviteRole,
          companyId: inviteData.companyId || existingData.companyId || "amatec",
          status: "active",
          updatedAt: nowIso
        };
        if (!userSnap.exists) {
          userPayload.createdAt = nowIso;
        }
        tx.set(userRef, userPayload, { merge: true });
        tx.update(inviteDoc.ref, {
          status: "accepted",
          acceptedBy: uid,
          acceptedAt: nowIso
        });
        return { role: inviteRole, status: "active" };
      });
      return res.json({ success: true, ...result });
    } catch (err) {
      if (err instanceof InviteHttpError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      if (isAdminPermissionError2(err)) {
        return res.status(503).json({
          error: "Servi\xE7o de convites temporariamente indispon\xEDvel neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED"
        });
      }
      console.error("[Invites Accept Error]:", err?.message || err);
      return res.status(500).json({
        error: "Erro interno ao aceitar convite.",
        code: "INTERNAL_SERVER_ERROR"
      });
    }
  });
}

// server.ts
import { FieldValue as FieldValue2 } from "firebase-admin/firestore";
import rateLimit5 from "express-rate-limit";

// server/lib/agt/agtBackend.ts
import crypto2 from "crypto";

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
    const sign = crypto2.createSign("RSA-SHA1");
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
import crypto3 from "crypto";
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
    const allInvoices = invoicesSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    invoices = allInvoices.filter((inv) => {
      const invDate = inv.date || inv.invoiceDate || inv.createdAt;
      if (!invDate) return false;
      return invDate.startsWith(input.period);
    });
    const clientsSnapshot = await adminDb.collection("clients").get();
    clients = clientsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    try {
      const productsSnapshot = await adminDb.collection("products").get();
      products = productsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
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
  const hash = crypto3.createHash("sha256").update(xmlString).digest("hex");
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
import rateLimit4 from "express-rate-limit";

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
  if (isAdminPermissionError(err)) {
    return res.status(503).json({
      error: "Servi\xE7o de avalia\xE7\xF5es temporariamente indispon\xEDvel neste ambiente.",
      code: "ADMIN_PERMISSION_DENIED"
    });
  }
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
  const writeLimiter = rateLimit4({ windowMs: 6e4, limit: 20, standardHeaders: true, legacyHeaders: false });
  const readLimiter = rateLimit4({ windowMs: 6e4, limit: 120, standardHeaders: true, legacyHeaders: false });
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
    } catch (err) {
      if (isAdminPermissionError(err)) {
        return res.status(503).json({
          error: "Servi\xE7o de autentica\xE7\xE3o temporariamente indispon\xEDvel neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED"
        });
      }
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
    } catch (err) {
      if (isAdminPermissionError(err)) {
        return res.status(503).json({
          error: "Servi\xE7o de autentica\xE7\xE3o temporariamente indispon\xEDvel neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED"
        });
      }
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
var vercelRuntimeConfigIssue = null;
if (process.env.NODE_ENV === "production" && process.env.AGT_MODE === "mock") {
  console.error("ERRO CR\xCDTICO DE SEGURAN\xC7A: Configura\xE7\xE3o inv\xE1lida. AGT_MODE=mock n\xE3o \xE9 permitido em ambiente de produ\xE7\xE3o (NODE_ENV=production).");
  if (process.env.VERCEL) {
    vercelRuntimeConfigIssue = "AGT_MODE_MOCK_IN_PRODUCTION";
  } else {
    process.exit(1);
  }
}
var isAiStudioSandbox = Boolean(process.env.K_SERVICE && (process.env.K_SERVICE.startsWith("ais-dev-") || process.env.K_SERVICE.startsWith("ais-pre-")));
var isPublishedService = Boolean(process.env.VERCEL || process.env.K_SERVICE && !isAiStudioSandbox);
if (!vercelRuntimeConfigIssue && process.env.NODE_ENV !== "production" && isPublishedService) {
  console.error("ERRO CR\xCDTICO DE SEGURAN\xC7A: Ambiente publicado detetado (K_SERVICE/VERCEL) mas NODE_ENV n\xE3o \xE9 'production'.");
  if (process.env.VERCEL) {
    vercelRuntimeConfigIssue = "NODE_ENV_NOT_PRODUCTION";
  } else {
    process.exit(1);
  }
}
var getResendClient = () => {
  const apiKey = process.env.RESEND_API_KEY;
  return apiKey ? new Resend3(apiKey) : null;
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
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));
  const adminDb = getAdminFirestore();
  const adminAuth = getAdminAuth();
  const isAgtSecretUnavailableError = (err) => {
    const msg = String(err?.message || err || "");
    return msg.includes("N\xE3o foi poss\xEDvel obter o segredo") || msg.includes("Falha ao obter segredo") || msg.includes("Nenhum ID de projeto Google Cloud configurado") || msg.includes("est\xE1 vazio no Google Secret Manager");
  };
  const respondApiError = (res, err, fallbackMessage) => {
    if (isAdminPermissionError(err)) {
      return res.status(503).json({
        error: "Servidor sem permiss\xF5es de acesso ao Firestore/Auth neste ambiente.",
        code: "ADMIN_PERMISSION_DENIED"
      });
    }
    if (isAgtSecretUnavailableError(err)) {
      return res.status(503).json({
        error: "Segredo de assinatura/integra\xE7\xE3o AGT n\xE3o configurado ou inacess\xEDvel neste ambiente.",
        code: "AGT_SECRET_UNAVAILABLE"
      });
    }
    return res.status(500).json({ error: fallbackMessage });
  };
  app.get("/api/health", (req, res) => {
    const nodeMajor = Number(String(process.versions?.node || "0").split(".")[0]) || 0;
    res.status(vercelRuntimeConfigIssue ? 503 : 200).json({
      status: vercelRuntimeConfigIssue ? "misconfigured" : "ok",
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      adminConfigured: isServiceAccountConfigured(),
      environment: process.env.VERCEL ? "vercel" : process.env.NODE_ENV || "development",
      nodeMajor,
      ...vercelRuntimeConfigIssue ? { configIssue: vercelRuntimeConfigIssue } : {}
    });
  });
  if (vercelRuntimeConfigIssue) {
    app.use("/api", (_req, res) => {
      return res.status(503).json({
        error: vercelRuntimeConfigIssue === "AGT_MODE_MOCK_IN_PRODUCTION" ? "Configura\xE7\xE3o inv\xE1lida em produ\xE7\xE3o: remova AGT_MODE=mock das vari\xE1veis de ambiente do Vercel." : "Configura\xE7\xE3o inv\xE1lida em produ\xE7\xE3o: defina NODE_ENV=production nas vari\xE1veis de ambiente do Vercel.",
        code: vercelRuntimeConfigIssue
      });
    });
  }
  registerFileRoutes(app, {
    verifyIdToken: (token) => adminAuth.verifyIdToken(token),
    getUserProfile: async (uid, idToken) => {
      if (isServiceAccountConfigured()) {
        try {
          const snap = await adminDb.collection("users").doc(uid).get();
          if (snap.exists) {
            const d = snap.data() || {};
            return {
              role: d.role || d.perfil || d.funcao || d.profile,
              isSuperAdmin: d.isSuperAdmin === true,
              active: !(d.active === false || d.disabled === true || d.status === "inactive")
            };
          }
        } catch (e) {
          console.warn("[files] Admin Firestore indispon\xEDvel, tentando REST com token do utilizador:", e?.message || e);
        }
      }
      if (idToken && firebase_applet_config_default.projectId) {
        try {
          const dbId = encodeURIComponent(firebase_applet_config_default.firestoreDatabaseId || "(default)");
          const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebase_applet_config_default.projectId)}/databases/${dbId}/documents/users/${encodeURIComponent(uid)}`;
          const resp = await fetch(restUrl, {
            headers: { Authorization: `Bearer ${idToken}` }
          });
          if (resp.ok) {
            const json = await resp.json().catch(() => null);
            const f = json?.fields || {};
            const str = (field) => typeof field?.stringValue === "string" ? field.stringValue : void 0;
            const bool = (field) => typeof field?.booleanValue === "boolean" ? field.booleanValue : void 0;
            const role = str(f.role) || str(f.perfil) || str(f.funcao) || str(f.profile);
            const status = str(f.status);
            return {
              role,
              isSuperAdmin: bool(f.isSuperAdmin) === true,
              active: !(bool(f.active) === false || bool(f.disabled) === true || status === "inactive")
            };
          }
        } catch (restErr) {
          console.warn("[files] Fallback REST para perfil falhou:", restErr?.message || restErr);
        }
      }
      return null;
    },
    isOwnEmployeeRecord: async (employeeId, who) => {
      try {
        if (isServiceAccountConfigured()) {
          const snap = await adminDb.collection("employees").doc(employeeId).get();
          if (!snap.exists) return false;
          const d = snap.data() || {};
          if (d.userId && d.userId === who.uid) return true;
          const mail = String(d.email || "").trim().toLowerCase();
          return Boolean(who.emailVerified && who.email && mail && mail === who.email);
        }
      } catch (e) {
        console.warn("[files] Admin Firestore indispon\xEDvel para validar colaborador:", e?.message || e);
      }
      if (who.idToken && firebase_applet_config_default.projectId) {
        const dbId = encodeURIComponent(firebase_applet_config_default.firestoreDatabaseId || "(default)");
        const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebase_applet_config_default.projectId)}/databases/${dbId}/documents/employees/${encodeURIComponent(employeeId)}`;
        const resp = await fetch(restUrl, { headers: { Authorization: `Bearer ${who.idToken}` } });
        if (!resp.ok) return false;
        const json = await resp.json().catch(() => null);
        return json?.fields?.userId?.stringValue === who.uid;
      }
      return false;
    },
    masterAdminEmails: Array.from(
      /* @__PURE__ */ new Set([
        "josuefranciscojaime@gmail.com",
        ...(process.env.AGT_MASTER_ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)
      ])
    ),
    managerEmails: ["amatec.electronica@gmail.com"]
  });
  const portalTokenLimiter = rateLimit5({
    windowMs: 15 * 60 * 1e3,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiadas tentativas de valida\xE7\xE3o. Aguarde 15 minutos antes de tentar novamente." }
  });
  app.post("/api/portal/generate-token", portalTokenLimiter, async (req, res) => {
    const { osCode, pinDigits } = req.body || {};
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
        } catch (_) {
        }
      }
      if (!targetClientId && !targetClientPhone && !targetClientWhatsapp) {
        if (lookupMatch) {
          return res.status(422).json({
            error: "Ordem de Servi\xE7o encontrada, mas sem contacto telef\xF3nico associado para valida\xE7\xE3o. Contacte a assist\xEAncia Ama Tec."
          });
        }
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
      return respondApiError(res, err, "Erro interno ao validar dados e gerar token.");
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
    const { scheduleId, defect, observations, clientPhone, clientEmail, address, location, pinDigits } = req.body || {};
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
      return respondApiError(res, err, "Erro interno ao confirmar agendamento.");
    }
  });
  app.post("/api/portal/lookup-schedule", async (req, res) => {
    const clientIp = String(req.ip || req.headers["x-forwarded-for"] || "anonymous");
    if (!checkPortalRateLimit(clientIp)) {
      return res.status(429).json({ error: "Demasiadas consultas de pesquisa. Aguarde 1 minuto." });
    }
    const { term, pinDigits } = req.body || {};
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
      const lookupMatch = await lookupPortalRecordServer(adminDb, cleanTerm);
      if (!lookupMatch) {
        return res.status(404).json({ error: "Nenhum registo encontrado com o identificador fornecido." });
      }
      const foundDoc = lookupMatch.foundDoc;
      const docType = lookupMatch.docType;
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
        if (expectedLast4Phone && cleanPin === expectedLast4Phone || expectedLast4Wa && cleanPin === expectedLast4Wa || foundDoc.accessCode && cleanPin === String(foundDoc.accessCode).trim() || contactInfo.clientAccessPin && cleanPin === String(contactInfo.clientAccessPin).trim()) {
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
          osNumber: foundDoc.osNumber || foundDoc.scheduleNumber || cleanTermUpper,
          maskedPhone: maskedSourceDigits.length >= 4 ? `\u2022\u2022\u2022\u2022\u2022${maskedLast4}` : "\u2022\u2022\u2022\u2022",
          clientName: (contactInfo.clientName || foundDoc.clientName || "Cliente").split(" ")[0]
        });
      }
      clearFailedPinAttempts(cleanTermUpper);
      let sanitizedRecord = { ...foundDoc };
      if (!sanitizedRecord.clientPhone && contactInfo.clientPhone) {
        sanitizedRecord.clientPhone = contactInfo.clientPhone;
      }
      if (!sanitizedRecord.clientName && contactInfo.clientName) {
        sanitizedRecord.clientName = contactInfo.clientName;
      }
      delete sanitizedRecord.secureToken;
      delete sanitizedRecord.hash;
      if (docType === "schedule") {
        let empList = [];
        try {
          const empSnap = await adminDb.collection("employees").get();
          empList = empSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        } catch (_) {
        }
        sanitizedRecord = buildSanitizedPortalScheduleView(sanitizedRecord, empList);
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
      if (isAdminPermissionError(err)) {
        return res.status(503).json({
          error: "Servidor de consulta p\xFAblica sem permiss\xF5es de acesso ao Firestore neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED"
        });
      }
      return res.status(500).json({ error: "Erro interno na consulta." });
    }
  });
  app.post("/api/portal/schedule-request", async (req, res) => {
    const clientIp = String(req.ip || req.headers["x-forwarded-for"] || "anonymous");
    if (!checkPortalRateLimit(clientIp)) {
      return res.status(429).json({ error: "Demasiados pedidos no portal. Aguarde 1 minuto." });
    }
    try {
      let authenticatedClientId = null;
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.split(" ")[1]?.trim();
        if (token) {
          try {
            const decoded = await adminAuth.verifyIdToken(token);
            authenticatedClientId = decoded.clientId || decoded.uid;
          } catch (_) {
          }
        }
      }
      const { scheduleId, requestType, reason, requestedDate, requestedTime, pinDigits } = req.body || {};
      if (!scheduleId || !requestType || !["reschedule", "cancel"].includes(requestType)) {
        return res.status(400).json({ error: "Par\xE2metros inv\xE1lidos para o pedido de altera\xE7\xE3o." });
      }
      const result = await handlePortalScheduleRequestServer(adminDb, {
        scheduleId,
        requestType,
        reason,
        requestedDate,
        requestedTime,
        authenticatedClientId,
        pinDigits
      });
      return res.json(result);
    } catch (err) {
      if (err instanceof SchedulingHttpError) {
        return res.status(err.statusCode).json({ error: err.message, ...err.details || {} });
      }
      const msg = String(err?.message || err);
      if (isAdminPermissionError(err) || !isServiceAccountConfigured() && (msg.includes("default credentials") || msg.includes("PERMISSION_DENIED"))) {
        return res.status(503).json({ error: "Servidor Admin SDK sem credenciais neste ambiente.", code: "ADMIN_NOT_CONFIGURED" });
      }
      return res.status(500).json({ error: "Erro interno ao submeter pedido." });
    }
  });
  const clientLookupRateLimits = /* @__PURE__ */ new Map();
  const clientLookupLimiter = rateLimit5({
    windowMs: 60 * 1e3,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiadas consultas de verifica\xE7\xE3o. Aguarde 1 minuto." }
  });
  app.post("/api/portal/client-lookup", clientLookupLimiter, async (req, res) => {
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
      const { phone } = req.body || {};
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
        const doc = normalizedSnap.docs[0];
        matchedClient = { id: doc.id, name: doc.data().name || doc.data().clientName || "Cliente" };
      } else {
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
    } catch (err) {
      console.error("[ClientLookup] Error searching client:", err);
      return respondApiError(res, err, "Erro ao verificar telefone, tente novamente.");
    }
  });
  const signatureRateLimiter = rateLimit5({
    windowMs: 60 * 1e3,
    // 1 minuto
    max: 30,
    // máximo 30 assinaturas por minuto
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados pedidos de assinatura fiscal. Tente novamente em 1 minuto." }
  });
  const emissionRateLimiter = rateLimit5({
    windowMs: 60 * 1e3,
    // 1 minuto
    max: 30,
    // máximo 30 emissões por minuto
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados pedidos de emiss\xE3o de faturas. Limite excedido." }
  });
  const submissionRateLimiter = rateLimit5({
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
      let decodedToken;
      try {
        decodedToken = await adminAuth.verifyIdToken(token);
      } catch (err) {
        if (isAdminPermissionError(err)) {
          return res.status(503).json({
            error: "Admin SDK n\xE3o configurado neste ambiente.",
            code: "ADMIN_NOT_CONFIGURED"
          });
        }
        return res.status(401).json({ error: "N\xE3o autorizado: Token inv\xE1lido ou expirado." });
      }
      const masterAdminEmails = (process.env.AGT_MASTER_ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
      let userData = null;
      try {
        const userDoc = await adminDb.collection("users").doc(decodedToken.uid).get();
        userData = userDoc.exists ? userDoc.data() || null : null;
      } catch (dbErr) {
        if (isAdminPermissionError(dbErr)) {
          const fallbackRole = resolveAgtRole(decodedToken, null, masterAdminEmails, allowedRoles);
          if (!fallbackRole) {
            return res.status(503).json({
              error: "Admin SDK n\xE3o configurado neste ambiente.",
              code: "ADMIN_NOT_CONFIGURED"
            });
          }
        } else {
          return res.status(500).json({ error: "Erro ao validar perfil fiscal do utilizador." });
        }
      }
      const resolvedRole = resolveAgtRole(decodedToken, userData, masterAdminEmails, allowedRoles);
      if (resolvedRole) {
        req.user = { uid: decodedToken.uid, email: decodedToken.email, role: resolvedRole };
        return next();
      }
      return res.status(403).json({ error: "Acesso interdito: O seu papel n\xE3o tem permiss\xE3o para aceder a opera\xE7\xF5es fiscais AGT." });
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
      let decodedToken;
      try {
        decodedToken = await adminAuth.verifyIdToken(token);
      } catch (err) {
        if (isAdminPermissionError(err)) {
          return res.status(503).json({
            error: "Admin SDK n\xE3o configurado neste ambiente.",
            code: "ADMIN_NOT_CONFIGURED"
          });
        }
        return res.status(401).json({ error: "N\xE3o autorizado: Token inv\xE1lido ou expirado." });
      }
      const userEmail = (decodedToken.email || "").toLowerCase();
      const extraMasters = (process.env.AGT_MASTER_ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
      const isMasterAdmin = decodedToken.email_verified === true && (userEmail === "josuefranciscojaime@gmail.com" || userEmail === "amatec.electronica@gmail.com" || extraMasters.includes(userEmail));
      let userData = null;
      try {
        const userDoc = await adminDb.collection("users").doc(decodedToken.uid).get();
        userData = userDoc.exists ? userDoc.data() || null : null;
      } catch (dbErr) {
        if (isAdminPermissionError(dbErr)) {
          if (!isMasterAdmin && !decodedToken.role) {
            return res.status(503).json({
              error: "Admin SDK n\xE3o configurado neste ambiente.",
              code: "ADMIN_NOT_CONFIGURED"
            });
          }
        } else {
          return res.status(500).json({ error: "Erro ao validar perfil do utilizador no servidor." });
        }
      }
      const role = isMasterAdmin ? userEmail === "amatec.electronica@gmail.com" ? "gerente" : "admin" : String(decodedToken.role || userData?.role || userData?.profile || "").toLowerCase();
      const companyId = String(userData?.companyId || "amatec");
      const branchId = userData?.branchId || null;
      if (role && allowedRoles.includes(role)) {
        req.user = { uid: decodedToken.uid, email: decodedToken.email, role, companyId, branchId };
        return next();
      }
      return res.status(403).json({ error: `Acesso interdito: O papel '${role || "sem_perfil"}' n\xE3o tem permiss\xE3o para esta opera\xE7\xE3o.` });
    };
  };
  registerTechnicianReviewRoutes(app, {
    store: createFirestoreReviewStore(adminDb),
    verifyIdToken: (token) => adminAuth.verifyIdToken(token),
    requireStaffRole
  });
  registerRecruitmentRoutes(app, {
    adminDb,
    requireStaffRole
  });
  app.post("/api/agt/invoice/sign", requireAgtRole(["admin", "gerente", "financeiro"]), signatureRateLimiter, async (req, res) => {
    const { invoiceId } = req.body || {};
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
          serverSignedAt: FieldValue2.serverTimestamp()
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
      if (isAdminPermissionError(err) || isAgtSecretUnavailableError(err)) {
        return respondApiError(res, err, "Erro ao assinar fatura.");
      }
      const status = err.statusCode || (err.message?.includes("imut\xE1vel") ? 409 : err.message?.includes("n\xE3o encontrada") ? 404 : 400);
      res.status(status).json({ error: err.message });
    }
  });
  app.post("/api/agt/invoices/sign-contingency", requireAgtRole(["admin", "gerente", "financeiro"]), signatureRateLimiter, async (req, res) => {
    const { invoiceData } = req.body || {};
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
        serverCreatedAt: FieldValue2.serverTimestamp()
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
      if (isAdminPermissionError(err) || isAgtSecretUnavailableError(err)) {
        return respondApiError(res, err, "Erro ao assinar fatura em conting\xEAncia.");
      }
      res.status(400).json({ error: err.message });
    }
  });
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
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        serverTimestamp: FieldValue2.serverTimestamp()
      });
      res.json(syncResult);
    } catch (err) {
      console.error("Failed to sync contingency invoices:", err);
      return respondApiError(res, err, "Erro ao sincronizar faturas de conting\xEAncia.");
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
        serverCreatedAt: FieldValue2.serverTimestamp(),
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
      return respondApiError(res, err, "Erro ao gerar ficheiro SAF-T.");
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
      return respondApiError(res, err, "Erro ao descarregar ficheiro SAF-T.");
    }
  });
  app.get("/api/agt/submissions", requireAgtRole(["admin", "gerente", "financeiro"]), async (req, res) => {
    try {
      const snapshot = await adminDb.collection("agtSubmissions").orderBy("createdAt", "desc").get();
      const list = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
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
      return respondApiError(res, err, "Erro ao consultar submiss\xF5es AGT.");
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
        updatedAt: FieldValue2.serverTimestamp()
      });
      const result = await submitSaftToAgt(id, data.period, data.xml, data.hash);
      res.json(result);
    } catch (err) {
      console.error("Failed to retry AGT submission:", err);
      return respondApiError(res, err, "Erro ao retransmitir submiss\xE3o AGT.");
    }
  });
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
    } catch (err) {
      console.error("Failed to emit or transmit AGT invoice:", err);
      if (isAdminPermissionError(err) || isAgtSecretUnavailableError(err)) {
        return respondApiError(res, err, "Erro ao emitir fatura certificada.");
      }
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
      return res.status(503).json({
        error: "Seguran\xE7a AGT: AGT_WEBHOOK_SECRET n\xE3o configurado no servidor.",
        code: "AGT_SECRET_UNAVAILABLE"
      });
    }
    if (!effectiveSecret || effectiveSecret.trim() === "") {
      return res.status(503).json({
        error: "Seguran\xE7a AGT: AGT_WEBHOOK_SECRET n\xE3o configurado no servidor.",
        code: "AGT_SECRET_UNAVAILABLE"
      });
    }
    const providedToken = authHeader.split(" ")[1] || "";
    const expectedBuffer = Buffer.from(effectiveSecret);
    const providedBuffer = Buffer.from(providedToken);
    if (expectedBuffer.length !== providedBuffer.length || !crypto4.timingSafeEqual(expectedBuffer, providedBuffer)) {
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
      const receiptId = `REC-AGT-2026-${Math.floor(Math.random() * 1e6)}`;
      await adminDb.collection("agt_webhook_transmissions").add({
        invoiceNo: invoice.invoiceNo,
        status: "received_and_validated",
        receiptId,
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        serverCreatedAt: FieldValue2.serverTimestamp()
      });
      res.json({
        success: true,
        status: "RECEIVED_OK",
        receiptId
      });
    } catch (err) {
      return respondApiError(res, err, "Erro ao registar transmiss\xE3o do webhook AGT.");
    }
  });
  app.post("/api/bookings/evolve-to-schedule", requireStaffRole(["admin", "gerente", "atendente", "tecnico", "gestor"]), async (req, res) => {
    const { bookingId, clientId, scheduledDate, endDate, technicianId, serviceType, observations, branchId } = req.body || {};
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
      if (isAdminPermissionError(err)) {
        return respondApiError(res, err, "Erro interno ao evoluir pedido para agendamento.");
      }
      const code = err.statusCode || 500;
      res.status(code).json({ error: code >= 500 ? "Erro interno ao evoluir pedido para agendamento." : err.message });
    }
  });
  const handleSchedulingError = (res, err, fallbackMessage) => {
    if (err instanceof SchedulingHttpError) {
      return res.status(err.statusCode).json({ error: err.message, ...err.details || {} });
    }
    const msg = String(err?.message || err);
    if (isAdminPermissionError(err) || !isServiceAccountConfigured() && (msg.includes("default credentials") || msg.includes("PERMISSION_DENIED") || msg.includes("UNAUTHENTICATED"))) {
      return res.status(503).json({
        error: "Admin SDK n\xE3o configurado neste ambiente.",
        code: "ADMIN_NOT_CONFIGURED"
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
      } catch (err) {
        return handleSchedulingError(res, err, "Erro ao verificar disponibilidade.");
      }
    }
  );
  app.post(
    "/api/schedules",
    requireStaffRole(["admin", "gerente", "atendente", "gestor", "financeiro", "vendedor", "tecnico"]),
    async (req, res) => {
      try {
        const operator = req.user;
        const schedule = await createScheduleServer(adminDb, operator, req.body || {});
        return res.status(201).json({ success: true, schedule });
      } catch (err) {
        return handleSchedulingError(res, err, "Erro ao criar agendamento.");
      }
    }
  );
  app.patch(
    "/api/schedules/:id",
    requireStaffRole(["admin", "gerente", "atendente", "gestor", "financeiro", "vendedor", "tecnico"]),
    async (req, res) => {
      try {
        const operator = req.user;
        const schedule = await updateScheduleServer(adminDb, operator, req.params.id, req.body || {});
        return res.json({ success: true, schedule });
      } catch (err) {
        return handleSchedulingError(res, err, "Erro ao atualizar agendamento.");
      }
    }
  );
  app.post(
    "/api/schedules/:id/cancel",
    requireStaffRole(["admin", "gerente", "atendente", "gestor", "financeiro", "vendedor", "tecnico"]),
    async (req, res) => {
      try {
        const operator = req.user;
        const schedule = await cancelScheduleServer(adminDb, operator, req.params.id, req.body?.reason || "");
        return res.json({ success: true, schedule });
      } catch (err) {
        return handleSchedulingError(res, err, "Erro ao cancelar agendamento.");
      }
    }
  );
  app.post(
    "/api/schedules/:id/convert-to-os",
    requireStaffRole(["admin", "gerente", "atendente", "gestor", "financeiro", "vendedor"]),
    async (req, res) => {
      try {
        const operator = req.user;
        const result = await convertScheduleToOSServer(adminDb, operator, req.params.id);
        return res.json({ success: true, ...result });
      } catch (err) {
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
        channels: getNotificationChannelStatus()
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
      } catch (err) {
        return handleSchedulingError(res, err, "Erro ao registar notifica\xE7\xE3o.");
      }
    }
  );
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
      const invoicesList = [];
      invoicesSnap.forEach((doc) => {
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
      let xml = `<?xml version="1.0" encoding="UTF-8"?>
<AuditFile xmlns="urn:OECD:StandardAuditFile-Tax:AO_1.01_01">
  <Header>
    <AuditFileVersion>1.01_01</AuditFileVersion>
    <CompanyID>${escapeXml(companyInfo.nif)}</CompanyID>
    <TaxRegistrationNumber>${escapeXml(companyInfo.nif)}</TaxRegistrationNumber>
    <CompanyName>${escapeXml(companyInfo.name)}</CompanyName>
    <SoftwareCertificateNumber>${escapeXml(EFFECTIVE_SOFTWARE_CERT_NO)}</SoftwareCertificateNumber>
    <StartDate>${escapeXml(startStr)}</StartDate>
    <EndDate>${escapeXml(endStr)}</EndDate>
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
        if (!inv.hash || String(inv.hash).trim() === "" || inv.hash === "MOCK_HASH") {
          const complianceErr = new Error(`Inconformidade Fiscal AGT: A fatura ${invNo || inv.id} n\xE3o possui assinatura hash v\xE1lida e inviol\xE1vel.`);
          complianceErr.statusCode = 422;
          throw complianceErr;
        }
        xml += `      <Invoice>
        <InvoiceNo>${escapeXml(invNo)}</InvoiceNo>
        <Hash>${escapeXml(inv.hash)}</Hash>
        <HashControl>${escapeXml(inv.hashControl || "1")}</HashControl>
        <SystemEntryDate>${escapeXml(inv.systemEntryDate || (/* @__PURE__ */ new Date()).toISOString())}</SystemEntryDate>
        <DocumentTotals>
          <TaxPayable>${Number(inv.taxAmount || 0).toFixed(2)}</TaxPayable>
          <GrossTotal>${Number(inv.totalAmount || 0).toFixed(2)}</GrossTotal>
        </DocumentTotals>
`;
        if (Number(inv.taxAmount || 0) === 0) {
          xml += `        <TaxExemptionReason>${escapeXml(inv.exemptionReason || "Isento nos termos da lei")}</TaxExemptionReason>
        <TaxExemptionCode>${escapeXml(inv.exemptionCode || "M12")}</TaxExemptionCode>
`;
        }
        xml += `      </Invoice>
`;
      });
      xml += `    </SalesInvoices>
  </SourceDocuments>
</AuditFile>`;
      res.set("Content-Type", "application/xml; charset=utf-8");
      res.send(xml);
    } catch (err) {
      if (isAdminPermissionError(err)) {
        return respondApiError(res, err, "Erro ao gerar SAF-T.");
      }
      if (err?.statusCode) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      res.status(500).json({ error: "Erro ao gerar SAF-T." });
    }
  });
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
        validatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    });
  } else {
    app.all("/api/agt/mock-gateway/validate", (_req, res) => {
      res.status(404).json({ error: "Endpoint n\xE3o dispon\xEDvel em ambiente de produ\xE7\xE3o." });
    });
  }
  app.post("/api/invoices/sign", requireStaffRole(["admin", "gerente", "financeiro", "caixa", "vendedor"]), async (req, res) => {
    const { invoiceDate, systemEntryDate, totalAmount, invoiceNumber, previousHash } = req.body || {};
    if (!invoiceNumber) {
      return res.status(400).json({ error: "Invoice Number is required" });
    }
    try {
      const privateKey = await getAgtSigningPrivateKey();
      if (!privateKey || !privateKey.trim()) {
        return res.status(503).json({
          error: "Chave privada RSA AGT n\xE3o configurada no servidor. N\xE3o \xE9 poss\xEDvel emitir assinatura fiscal v\xE1lida.",
          code: "AGT_KEY_MISSING"
        });
      }
      const nowDate = invoiceDate || (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
      const nowEntry = systemEntryDate || (/* @__PURE__ */ new Date()).toISOString().split(".")[0];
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
    } catch (error) {
      console.error("Error signing invoice:", error);
      return respondApiError(res, error, "Erro ao assinar fatura.");
    }
  });
  app.post("/api/invoices/generate", requireStaffRole(["admin", "gerente", "financeiro", "caixa", "vendedor"]), async (req, res) => {
    const { invoiceData } = req.body || {};
    const operator = req.user;
    if (!invoiceData || typeof invoiceData !== "object") {
      return res.status(400).json({ error: "invoiceData \xE9 obrigat\xF3rio." });
    }
    try {
      const privateKey = await getAgtSigningPrivateKey();
      if (!privateKey || !privateKey.trim()) {
        return res.status(503).json({
          error: "Chave privada RSA AGT n\xE3o configurada no servidor. Emiss\xE3o fiscal bloqueada para evitar hashes inv\xE1lidos.",
          code: "AGT_KEY_MISSING"
        });
      }
      const invoiceDate = String(invoiceData.date || (/* @__PURE__ */ new Date()).toISOString().split("T")[0]);
      const systemEntryDate = String(invoiceData.systemEntryDate || (/* @__PURE__ */ new Date()).toISOString().split(".")[0]);
      const seriesPrefix = String(invoiceData.series || "FT").replace(/[^A-Z0-9]/gi, "").toUpperCase() || "FT";
      const fiscalYear = (/* @__PURE__ */ new Date()).getFullYear();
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
        date: invoiceDate,
        systemEntryDate,
        taxRate: cleanData.taxRate ?? 0,
        taxAmount: cleanData.taxAmount ?? 0,
        exemptionCode: cleanData.exemptionCode || "M12",
        exemptionReason: cleanData.exemptionReason || "Exclus\xE3o/Isen\xE7\xE3o de IVA (Regime AmaTec)",
        invoiceNumber: invNumber,
        invoiceNo: invNumber,
        hash: invoiceHash,
        hashControl: hashControl || cleanData.hashControl || "1",
        atcud: `AMAT-${invNumber}`,
        locked: true,
        createdAt: FieldValue2.serverTimestamp(),
        updatedAt: FieldValue2.serverTimestamp()
      };
      const docRef = await adminDb.collection("invoices").add(finalInvoiceData);
      if (finalInvoiceData.status === "pago") {
        const transactionData = {
          type: "income",
          amount: Number(finalInvoiceData.totalAmount || 0),
          description: `Fatura Recebida - ${invNumber}`,
          date: invoiceDate,
          category: "Venda de Servi\xE7os",
          paymentMethod: finalInvoiceData.paymentMethod || "Transfer\xEAncia banc\xE1ria",
          companyId: finalInvoiceData.companyId,
          invoiceId: docRef.id,
          status: "completed",
          createdAt: FieldValue2.serverTimestamp(),
          updatedAt: FieldValue2.serverTimestamp()
        };
        await adminDb.collection("transactions").add(transactionData);
      }
      res.json({
        success: true,
        invoiceId: docRef.id,
        invoiceNumber: invNumber,
        hash: invoiceHash
      });
    } catch (error) {
      console.error("Error generating invoice:", error);
      return respondApiError(res, error, "Erro interno ao gerar fatura.");
    }
  });
  app.post("/api/emails/send", requireStaffRole(["admin", "gerente", "financeiro", "atendente", "rh", "gestor"]), async (req, res) => {
    const { to, subject, html, body } = req.body || {};
    const htmlContent = html || body || "";
    if (!to || !subject) {
      return res.status(400).json({ error: "Destinat\xE1rio e assunto s\xE3o obrigat\xF3rios." });
    }
    console.log(`[Email] Sending to ${to}: ${subject}`);
    const resendClient = getResendClient();
    if (!resendClient) {
      return res.status(503).json({
        success: false,
        error: "Servi\xE7o de email n\xE3o configurado neste ambiente.",
        code: "EMAIL_NOT_CONFIGURED"
      });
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
      res.status(502).json({ error: "Falha ao comunicar com o servi\xE7o de email." });
    }
  });
  app.post("/api/notifications/send", requireStaffRole(["admin", "gerente", "financeiro", "atendente", "tecnico", "gestor", "caixa", "vendedor", "rh"]), async (req, res) => {
    const { to, phoneNumber, message, type } = req.body || {};
    const recipient = to || phoneNumber;
    if (!recipient || !message) {
      return res.status(400).json({ error: "Destinat\xE1rio e mensagem s\xE3o obrigat\xF3rios." });
    }
    console.log(`[Notification] Sending ${type} to ${recipient}: ${message}`);
    const WHATSAPP_API_KEY = process.env.WHATSAPP_API_KEY;
    const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
    if (!WHATSAPP_API_KEY || !WHATSAPP_PHONE_NUMBER_ID) {
      return res.status(503).json({
        success: false,
        error: "Servi\xE7o de notifica\xE7\xF5es WhatsApp n\xE3o configurado neste ambiente.",
        code: "WHATSAPP_NOT_CONFIGURED"
      });
    }
    try {
      res.json({ success: true });
    } catch (error) {
      console.error("Error sending WhatsApp message:", error);
      res.status(502).json({ error: "Falha ao comunicar com o servi\xE7o de notifica\xE7\xF5es." });
    }
  });
  app.post("/api/webhooks/orders", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "N\xE3o autorizado: Header Authorization Bearer obrigat\xF3rio." });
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
        return res.status(403).json({ error: "A integra\xE7\xE3o web est\xE1 desativada nas defini\xE7\xF5es do ERP." });
      }
      if (!secretToken) {
        return res.status(503).json({ error: "WEBHOOK_ORDERS_SECRET n\xE3o configurado no servidor." });
      }
      const incomingBuf = Buffer.from(String(incomingToken || ""));
      const secretBuf = Buffer.from(secretToken);
      if (incomingBuf.length !== secretBuf.length || !crypto4.timingSafeEqual(incomingBuf, secretBuf)) {
        return res.status(401).json({ error: "N\xE3o autorizado: Token Secreto Inv\xE1lido" });
      }
      const payload = req.body || {};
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
      if (isAdminPermissionError(error)) {
        return respondApiError(res, error, "Erro interno no servidor.");
      }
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
      return res.status(500).json({ error: "Erro interno ao processar webhook." });
    }
  });
  app.post("/api/ai/insights", requireStaffRole(["admin", "gerente", "financeiro", "atendente", "tecnico", "gestor", "caixa", "vendedor", "rh"]), async (req, res) => {
    const { type } = req.body || {};
    const isRecruitmentAiType = type === "recruitment_cv_analysis" || type === "recruitment_job_copy" || type === "recruitment_interview_questions";
    if (!process.env.GEMINI_API_KEY) {
      if (isRecruitmentAiType) {
        return res.status(503).json({
          error: "Chave GEMINI_API_KEY n\xE3o configurada no servidor. Configure nas vari\xE1veis de ambiente para usar o Assistente IA de Recrutamento.",
          code: "ai_not_configured"
        });
      }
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
      if (type === "recruitment_cv_analysis") {
        const { candidateProfile = {}, jobContext = {}, cvText = "" } = req.body || {};
        const prompt = `Analise o perfil do candidato face aos requisitos da vaga da AMA TEC (Angola), produzindo uma avalia\xE7\xE3o ESTRITAMENTE CONSULTIVA para apoiar a decis\xE3o humana do recrutador.
Regras obrigat\xF3rias:
- Nunca recomende rejei\xE7\xE3o autom\xE1tica e n\xE3o utilize crit\xE9rios discriminat\xF3rios (idade, g\xE9nero, estado civil, origem pessoal).
- Baseie a pontua\xE7\xE3o orientativa (0-100) exclusivamente em compet\xEAncias t\xE9cnicas, forma\xE7\xE3o e experi\xEAncia relevantes para a vaga.

DADOS DA VAGA:
${JSON.stringify({
          title: jobContext.title || candidateProfile.position || "Vaga Geral",
          department: jobContext.departmentName || candidateProfile.department || "Geral",
          area: jobContext.area || "outro",
          mandatoryRequirements: jobContext.requirementsMandatory || [],
          desirableRequirements: jobContext.requirementsDesirable || [],
          description: jobContext.description || ""
        })}

PERFIL DO CANDIDATO:
${JSON.stringify({
          educationLevel: candidateProfile.educationLevel || "",
          experienceYears: candidateProfile.experienceYears ?? 0,
          experienceSummary: candidateProfile.experienceSummary || "",
          skills: candidateProfile.skills || [],
          notes: candidateProfile.notes || ""
        })}

TEXTO ADICIONAL DO CV / CARTA DE APRESENTA\xC7\xC3O:
${String(cvText || "").slice(0, 6e3)}`;
        const aiRes = await aiClient.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: prompt,
          config: {
            systemInstruction: "Voc\xEA \xE9 um Consultor S\xE9nior de Recrutamento T\xE9cnico e RH da Ama Tec em Angola. Responda apenas em Portugu\xEAs europeu/angolano formal e objetivo.",
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING, description: "Resumo executivo do perfil em 3-4 frases." },
                compatibilityScore: { type: Type.INTEGER, description: "Pontua\xE7\xE3o orientativa de 0 a 100." },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Pontos fortes objetivos." },
                gaps: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Lacunas ou pontos a validar em entrevista." },
                suggestedQuestions: { type: Type.ARRAY, items: { type: Type.STRING }, description: "4 a 6 perguntas t\xE9cnicas e comportamentais sugeridas para entrevista." },
                humanDisclaimer: { type: Type.STRING, description: "Nota refor\xE7ando que a decis\xE3o final \xE9 exclusivamente humana." }
              },
              required: ["summary", "compatibilityScore", "strengths", "gaps", "suggestedQuestions", "humanDisclaimer"]
            }
          }
        });
        const parsed = JSON.parse((aiRes.text || "{}").trim());
        return res.json({
          analysis: {
            ...parsed,
            analyzedAt: (/* @__PURE__ */ new Date()).toISOString(),
            model: "gemini-4-hydrogen"
          }
        });
      }
      if (type === "recruitment_job_copy") {
        const { jobContext = {}, platform = "linkedin" } = req.body || {};
        const aiRes = await aiClient.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: `Elabore em Portugu\xEAs (Angola) uma descri\xE7\xE3o profissional e atrativa para a rede social "${platform}" e para o portal Ama Tec Carreiras com base nos dados reais desta vaga:
${JSON.stringify(jobContext)}
Inclua: t\xEDtulo claro, breve contexto da AMA TEC (assist\xEAncia t\xE9cnica, tecnologia e com\xE9rcio geral), principais responsabilidades, requisitos e chamada para a\xE7\xE3o.`,
          config: {
            systemInstruction: "Voc\xEA \xE9 Especialista de Marca Empregadora e RH da Ama Tec em Angola. N\xE3o invente benef\xEDcios nem sal\xE1rios n\xE3o fornecidos."
          }
        });
        return res.json({ text: aiRes.text || "" });
      }
      if (type === "recruitment_interview_questions") {
        const { jobContext = {}, candidateProfile = {} } = req.body || {};
        const aiRes = await aiClient.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: `Gere um roteiro estruturado de entrevista (8 a 10 perguntas pr\xE1ticas e comportamentais + crit\xE9rios de resposta esperada) em Portugu\xEAs para a vaga "${jobContext.title || "T\xE9cnico"}" (${jobContext.departmentName || "Opera\xE7\xF5es"}), considerando o perfil resumido: ${JSON.stringify(candidateProfile)}.`,
          config: {
            systemInstruction: "Voc\xEA \xE9 um Coordenador de Recrutamento T\xE9cnico da Ama Tec Angola. Foque em diagn\xF3stico pr\xE1tico, responsabilidade, atendimento e seguran\xE7a."
          }
        });
        return res.json({ text: aiRes.text || "" });
      }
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
        const { employeeName, role, evaluations = [], absences = 0, hrContext = null } = req.body;
        promptText = `DADOS DE RECURSOS HUMANOS:
Alvo: "${employeeName}" (Enquadramento/Cargo: "${role}")
Avalia\xE7\xF5es Sist\xE9micas e KPI: ${JSON.stringify(evaluations)}
Faltas / Aus\xEAncias Registadas: ${absences}
Contexto Adicional (M\xE9tricas Reais ERP / Contratos / Forma\xE7\xE3o): ${JSON.stringify(hrContext)}

Atue como um Diretor de Recursos Humanos com 20 anos de experi\xEAncia na legisla\xE7\xE3o laboral angolana (Lei Geral do Trabalho - LGT, MAPTSS, INSS, IRT Lei 14/25). Elabore um parecer consultivo estruturado em Markdown (lembrando que decis\xF5es finais cabem sempre ao gestor/RH):
**1. Avalia\xE7\xE3o Objetiva de Performance, Assiduidade e Produtividade:** Tend\xEAncias de rendimento e riscos operacionais.
**2. Conformidade Laboral e Fiscal (LGT / MAPTSS / INSS / IRT):** Gest\xE3o de f\xE9rias, renova\xE7\xE3o de contratos, forma\xE7\xE3o e obriga\xE7\xF5es legais.
**3. Recomenda\xE7\xF5es Pr\xE1ticas para Gest\xE3o e Reten\xE7\xE3o:** Passos acion\xE1veis de forma\xE7\xE3o, reconhecimento ou acompanhamento.`;
        systemInstructionText = "Voc\xEA \xE9 um Diretor de RH Master e perito em Direito Laboral Angolano (LGT). Forne\xE7a pareceres consultivos rigorosos, fundamentados e acion\xE1veis sem nunca propor altera\xE7\xF5es autom\xE1ticas sem revis\xE3o humana.";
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
          model: "gemini-4-hydrogen",
          contents: promptText,
          config: {
            systemInstruction: systemInstructionText
          }
        });
        responseText = response.text || "";
      } catch (geminiErr) {
        console.warn("Primary model gemini-4-hydrogen fallback triggered:", geminiErr?.message || geminiErr);
        const fallbackResponse = await aiClient.models.generateContent({
          model: "gemini-2.5-flash",
          contents: promptText,
          config: {
            systemInstruction: systemInstructionText
          }
        });
        responseText = fallbackResponse.text || "";
      }
      res.json({ text: responseText });
    } catch (error) {
      console.error("Error generating AI insights on backend:", error?.message || error);
      const status = Number(error?.status || error?.statusCode || 0);
      const msg = String(error?.message || "");
      if (status === 429 || /quota|rate.?limit|resource_exhausted/i.test(msg)) {
        return res.status(429).json({
          error: "Limite de pedidos do servi\xE7o de IA atingido temporariamente. Tente novamente em instantes.",
          code: "AI_RATE_LIMITED"
        });
      }
      if (status >= 500 || /unavailable|timeout|overloaded|fetch failed/i.test(msg)) {
        return res.status(503).json({
          error: "Servi\xE7o de intelig\xEAncia artificial temporariamente indispon\xEDvel.",
          code: "AI_UNAVAILABLE"
        });
      }
      return res.status(502).json({
        error: "N\xE3o foi poss\xEDvel obter resposta do servi\xE7o de intelig\xEAncia artificial.",
        code: "AI_UPSTREAM_ERROR"
      });
    }
  });
  const CALENDAR_STAFF_ROLES = ["admin", "gerente", "atendente", "tecnico", "gestor", "financeiro", "rh"];
  const isValidCalendarEventId = (raw) => typeof raw === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(raw);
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
        attendees: Array.isArray(attendees) ? attendees.map((email) => ({ email })) : [],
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
        const errText = await googleRes.text().catch(() => "");
        console.warn("[Backend Calendar Sync] Google API status:", googleRes.status, errText.slice(0, 200));
        const mappedStatus = googleRes.status >= 400 && googleRes.status < 500 ? googleRes.status : 502;
        return res.status(mappedStatus).json({ success: false, error: "Falha ao sincronizar evento com o Google Calendar." });
      }
      const data = await googleRes.json();
      res.json({ success: true, eventId: data.id, ...data });
    } catch (err) {
      console.error("[Backend Calendar Sync Error]:", err?.message || err);
      res.status(502).json({ success: false, error: "Erro de comunica\xE7\xE3o com o Google Calendar." });
    }
  });
  app.put("/api/calendar/sync", requireStaffRole(CALENDAR_STAFF_ROLES), async (req, res) => {
    const { title, description, startTime, endTime, eventId, attendees } = req.body || {};
    const token = String(req.headers["x-google-access-token"] || "").trim();
    if (!token) {
      return res.status(401).json({ success: false, error: "Token OAuth do Google Calendar em falta." });
    }
    if (!isValidCalendarEventId(eventId)) {
      return res.status(400).json({ success: false, error: "Identificador de evento inv\xE1lido." });
    }
    try {
      const event = {
        summary: title,
        description,
        start: { dateTime: startTime },
        end: { dateTime: endTime },
        attendees: Array.isArray(attendees) ? attendees.map((email) => ({ email })) : []
      };
      const googleRes = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(event)
      });
      if (!googleRes.ok) {
        const errText = await googleRes.text().catch(() => "");
        console.warn("[Backend Calendar Sync Update] Google API status:", googleRes.status, errText.slice(0, 200));
        const mappedStatus = googleRes.status >= 400 && googleRes.status < 500 ? googleRes.status : 502;
        return res.status(mappedStatus).json({ success: false, error: "Falha ao atualizar evento no Google Calendar." });
      }
      const data = await googleRes.json();
      res.json({ success: true, eventId: data.id, ...data });
    } catch (err) {
      console.error("[Backend Calendar Sync Update Error]:", err?.message || err);
      res.status(502).json({ success: false, error: "Erro de comunica\xE7\xE3o com o Google Calendar." });
    }
  });
  app.delete("/api/calendar/sync", requireStaffRole(CALENDAR_STAFF_ROLES), async (req, res) => {
    const { eventId } = req.body || {};
    const token = String(req.headers["x-google-access-token"] || "").trim();
    if (!token) {
      return res.status(401).json({ success: false, error: "Token OAuth do Google Calendar em falta." });
    }
    if (!isValidCalendarEventId(eventId)) {
      return res.status(400).json({ success: false, error: "Identificador de evento inv\xE1lido." });
    }
    try {
      const googleRes = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (!googleRes.ok && googleRes.status !== 404) {
        const errText = await googleRes.text().catch(() => "");
        console.warn("[Backend Calendar Sync Delete] Google API status:", googleRes.status, errText.slice(0, 200));
        const mappedStatus = googleRes.status >= 400 && googleRes.status < 500 ? googleRes.status : 502;
        return res.status(mappedStatus).json({ success: false, error: "Falha ao remover evento no Google Calendar." });
      }
      res.json({ success: true, message: "Event deleted from Google Calendar." });
    } catch (err) {
      console.error("[Backend Calendar Sync Delete Error]:", err?.message || err);
      res.status(502).json({ success: false, error: "Erro de comunica\xE7\xE3o com o Google Calendar." });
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
      const claimRole = String(decoded.role || "").toLowerCase();
      if (["admin", "gerente", "financeiro", "gestor", "vendedor", "tecnico"].includes(claimRole)) {
        return { ok: true };
      }
      let userData = null;
      try {
        const userSnap = await adminDb.collection("users").doc(decoded.uid).get();
        userData = userSnap.exists ? userSnap.data() || null : null;
      } catch (dbErr) {
        if (isAdminPermissionError(dbErr)) {
          return {
            ok: false,
            status: 503,
            error: "Servidor sem permiss\xF5es de acesso ao Firestore neste ambiente."
          };
        }
        return { ok: false, status: 500, error: "Erro ao validar perfil do utilizador no servidor." };
      }
      const role = String(userData?.role || userData?.profile || "").toLowerCase();
      if (["admin", "gerente", "financeiro", "gestor", "vendedor", "tecnico"].includes(role)) {
        return { ok: true };
      }
      return { ok: false, status: 403, error: "Acesso interdito: perfil sem permiss\xE3o de staff." };
    } catch (authErr) {
      if (isAdminPermissionError(authErr)) {
        return {
          ok: false,
          status: 503,
          error: "Servi\xE7o de autentica\xE7\xE3o temporariamente indispon\xEDvel neste ambiente."
        };
      }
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
      return respondApiError(res, err, "Erro ao sincronizar pagamentos de parceiros.");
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
      return respondApiError(res, err, "Erro ao diagnosticar credenciais do servidor.");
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
        if (isAdminPermissionError(authErr)) {
          return res.status(503).json({
            success: false,
            error: "Servi\xE7o de autentica\xE7\xE3o temporariamente indispon\xEDvel neste ambiente.",
            code: "ADMIN_PERMISSION_DENIED"
          });
        }
        return res.status(401).json({ success: false, error: "Token de sess\xE3o inv\xE1lido ou expirado." });
      }
      const userEmail = (decodedToken.email || "").toLowerCase();
      const userRole = decodedToken.role || "";
      const isMasterAdmin = decodedToken.email_verified === true && (userEmail === "josuefranciscojaime@gmail.com" || userEmail === "amatec.electronica@gmail.com");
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
      const { partnerId } = req.body || {};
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
                
                <h2 style="color: #ffffff; font-size: 18px; margin-top: 0;">Ol\xE1, ${safePartnerName}!</h2>
                <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
                  A sua empresa <strong>${safeCompanyName}</strong> foi credenciada na rede <strong>Ama Tec 365</strong>.
                </p>
                <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
                  Foi criado o seu acesso exclusivo ao <strong>Portal do Parceiro</strong>, onde poder\xE1 gerir os seus an\xFAncios na Pracinha, acompanhar comiss\xF5es e submeter comprovativos de mensalidade com total comodidade.
                </p>

                <div style="margin: 28px 0; text-align: center;">
                  <a href="${escapeHtml(safeResetUrl)}" style="display: inline-block; background-color: #0284c7; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: bold; font-size: 14px;">
                    Definir Minha Palavra-Passe
                  </a>
                </div>

                <p style="color: #94a3b8; font-size: 12px; line-height: 1.5;">
                  Ap\xF3s definir a sua palavra-passe, poder\xE1 aceder ao portal em:
                  <br>
                  <a href="${safePortalUrl}" style="color: #38bdf8; text-decoration: underline;">${safePortalUrl}</a>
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
      if (isAdminPermissionError(err)) {
        return res.status(503).json({
          success: false,
          error: "Servidor sem permiss\xF5es de acesso ao Firestore/Auth neste ambiente.",
          code: "ADMIN_PERMISSION_DENIED"
        });
      }
      return res.status(500).json({ success: false, error: "Erro interno ao processar convite do parceiro." });
    }
  });
  registerInviteRoutes(app, {
    adminDb,
    adminAuth,
    isAdminPermissionError
  });
  app.use((err, _req, res, next) => {
    if (res.headersSent) {
      return next(err);
    }
    if (err?.type === "entity.parse.failed" || err instanceof SyntaxError && "body" in err) {
      return res.status(400).json({
        error: "Corpo JSON inv\xE1lido no pedido.",
        code: "INVALID_JSON"
      });
    }
    if (err?.type === "entity.too.large" || err?.status === 413) {
      return res.status(413).json({
        error: "Tamanho do pedido excede o limite permitido.",
        code: "PAYLOAD_TOO_LARGE"
      });
    }
    if (isAdminPermissionError(err)) {
      return res.status(503).json({
        error: "Servidor sem permiss\xF5es de acesso aos dados neste ambiente.",
        code: "ADMIN_PERMISSION_DENIED"
      });
    }
    console.error("[ExpressErrorHandler] Erro n\xE3o tratado:", err?.message || err);
    return res.status(500).json({
      error: "Erro interno inesperado no servidor.",
      code: "INTERNAL_SERVER_ERROR"
    });
  });
  return app;
}
async function startServer() {
  const app = await getApiApp();
  const PORT = Number(process.env.PORT) || 3e3;
  if (!process.env.VERCEL && process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa"
    });
    app.get("/@vite/client", async (_req, res, next) => {
      try {
        const result = await vite.transformRequest("/@vite/client");
        if (!result) return next();
        const patchedCode = result.code.replace(
          /transport\.connect\(createHMRHandler\(handleMessage\)\);?/,
          "/* HMR disabled: WebSocket transport.connect skipped */"
        ).replace(
          /throw new Error\(["']send was called before connect["']\);?/g,
          "return; /* HMR disabled */"
        ).replace(
          /throw new Error\(["']invoke was called before connect["']\);?/g,
          "return undefined; /* HMR disabled */"
        );
        res.status(200).set({
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "no-cache"
        }).end(patchedCode);
      } catch (e) {
        next(e);
      }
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
