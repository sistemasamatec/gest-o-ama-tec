import admin from "firebase-admin";
import type { Firestore as AdminFirestore } from "firebase-admin/firestore";
import type { Auth as AdminAuth } from "firebase-admin/auth";
import firebaseConfig from "../../firebase-applet-config.json";

let adminApp: admin.app.App | null = null;
let adminFirestoreInstance: AdminFirestore | null = null;
let adminAuthInstance: AdminAuth | null = null;

/**
 * Interface com os resultados da auditoria de diagnóstico de credenciais (segura para logs e API)
 */
export interface ServiceAccountDiagnosticResult {
  configured: boolean;
  sourceVar: string;
  totalLength: number;
  containsLiteralEscapedNewline: boolean;
  containsRealNewline: boolean;
  directParseOk: boolean;
  sanitizedParseOk: boolean;
  fixesApplied: string[];
  detectedProjectId?: string;
  detectedClientEmail?: string;
  errorReason?: string;
  errorPosition?: number;
  safeSnippetAroundError?: string;
}

/**
 * Sanitiza e recupera uma string de Service Account que possa ter sofrido:
 * - Falta de vírgulas entre propriedades
 * - Tradução automática do browser ("tipo", "conta_de_serviço", "CHAVE PRIVADA")
 * - Formatação corrompida de quebras de linha em "private_key"
 */
export function sanitizeAndParseServiceAccount(rawInput: string): {
  serviceAccount: any | null;
  directParseOk: boolean;
  sanitizedParseOk: boolean;
  fixesApplied: string[];
  errorReason?: string;
  errorPosition?: number;
  safeSnippetAroundError?: string;
} {
  const input = rawInput.trim();
  const fixesApplied: string[] = [];

  // 1. Teste de Parse Direto
  try {
    const direct = JSON.parse(input);
    return {
      serviceAccount: direct,
      directParseOk: true,
      sanitizedParseOk: true,
      fixesApplied: ["Nenhuma (JSON direto e válido)"],
    };
  } catch (directErr: any) {
    let errorPosition: number | undefined;
    const matchPos = directErr?.message?.match(/position (\d+)/i);
    if (matchPos) {
      errorPosition = parseInt(matchPos[1], 10);
    }

    // Criar snippet seguro ao redor do erro (mascarando chaves privadas)
    let safeSnippetAroundError: string | undefined;
    if (typeof errorPosition === "number") {
      const start = Math.max(0, errorPosition - 25);
      const end = Math.min(input.length, errorPosition + 25);
      const rawSnippet = input.substring(start, end);
      safeSnippetAroundError = rawSnippet.replace(/MII[A-Za-z0-9+/= ]+/g, "[PRIVATE_KEY_DATA_MASKED]");
    }

    let working = input;

    // 2. Correção de falta de vírgulas entre propriedades: e.g. "url"   "client_x509_cert_url":
    const commaFixed = working.replace(/(["\d\]}])\s+("[\w_]+"\s*:)/g, "$1, $2");
    if (commaFixed !== working) {
      fixesApplied.push("Inserção de vírgulas em falta entre propriedades");
      working = commaFixed;
    }

    // 3. Correção de traduções automáticas do browser
    const translations: [RegExp, string, string][] = [
      [/"tipo"\s*:/g, "\"type\":", "Correção da chave traduzida 'tipo' -> 'type'"],
      [/"conta_de_servi[çc]o"/g, "\"service_account\"", "Correção do valor traduzido 'conta_de_serviço' -> 'service_account'"],
      [/-----BEGIN CHAVE PRIVADA-----/g, "-----BEGIN PRIVATE KEY-----", "Correção do cabeçalho de chave privada traduzido"],
      [/-----END CHAVE PRIVADA-----/g, "-----END PRIVATE KEY-----", "Correção do rodapé de chave privada traduzido"],
    ];

    for (const [pattern, repl, desc] of translations) {
      if (pattern.test(working)) {
        fixesApplied.push(desc);
        working = working.replace(pattern, repl);
      }
    }

    // 4. Tentativa de parse após vírgulas e traduções
    try {
      const parsed = JSON.parse(working);
      return {
        serviceAccount: parsed,
        directParseOk: false,
        sanitizedParseOk: true,
        fixesApplied,
        errorReason: directErr?.message,
        errorPosition,
        safeSnippetAroundError,
      };
    } catch {
      // Continuar para recuperação de quebras de linha
    }

    // 5. Normalização de quebras de linha reais dentro do campo private_key
    const newlineFixed = working.replace(/"private_key"\s*:\s*"([\s\S]*?)"(?=\s*,\s*"|\s*})/g, (m, keyContent) => {
      const normalized = keyContent.replace(/\r?\n/g, "\\n");
      return `"private_key": "${normalized}"`;
    });

    if (newlineFixed !== working) {
      fixesApplied.push("Normalização de quebras de linha reais em 'private_key'");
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
        safeSnippetAroundError,
      };
    } catch {
      // Continuar para extração por Regex
    }

    // 6. Fallback final: Extração resiliente de campos por Expressões Regulares
    try {
      const extractField = (patternNames: string) => {
        const re = new RegExp(`"(?:${patternNames})"\s*:\s*"([^"\\\\]*(?:\\\\.[^"\\\\]*)*)"`, "i");
        const m = working.match(re);
        return m ? m[1] : undefined;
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

        fixesApplied.push("Extração estruturada de campos via Regex resiliente");
        return {
          serviceAccount: {
            type: type.includes("servi") ? "service_account" : type,
            project_id: projectId,
            private_key_id: privateKeyId,
            private_key: key,
            client_email: clientEmail,
            client_id: clientId,
            auth_uri: authUri,
            token_uri: tokenUri,
          },
          directParseOk: false,
          sanitizedParseOk: true,
          fixesApplied,
          errorReason: directErr?.message,
          errorPosition,
          safeSnippetAroundError,
        };
      }
    } catch {
      // Ignorar e devolver falha estruturada
    }

    return {
      serviceAccount: null,
      directParseOk: false,
      sanitizedParseOk: false,
      fixesApplied,
      errorReason: directErr?.message,
      errorPosition,
      safeSnippetAroundError,
    };
  }
}

/**
 * Realiza um diagnóstico aprofundado às credenciais configuradas para detetar
 * anomalias de formatação, traduções acidentais ou falta de vírgulas.
 */
export function diagnoseServiceAccountCredentials(): ServiceAccountDiagnosticResult {
  const envKey = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON
    ? "GOOGLE_APPLICATION_CREDENTIALS_JSON"
    : process.env.FIREBASE_SERVICE_ACCOUNT_KEY
      ? "FIREBASE_SERVICE_ACCOUNT_KEY"
      : process.env.GOOGLE_APPLICATION_CREDENTIALS
        ? "GOOGLE_APPLICATION_CREDENTIALS"
        : null;

  const rawValue = (
    process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON ||
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    ""
  ).trim();

  if (!rawValue) {
    return {
      configured: false,
      sourceVar: "Nenhuma variável configurada",
      totalLength: 0,
      containsLiteralEscapedNewline: false,
      containsRealNewline: false,
      directParseOk: false,
      sanitizedParseOk: false,
      fixesApplied: [],
      errorReason: "Variável de ambiente vazia ou ausente",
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
    safeSnippetAroundError: result.safeSnippetAroundError,
  };
}

/**
 * Verifica se existem credenciais explícitas de service account configuradas no ambiente.
 */
export function isServiceAccountConfigured(): boolean {
  return !!(
    process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON ||
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS
  );
}

/**
 * Obtém ou inicializa o app Firebase Admin de forma segura (sem vazar credenciais em logs)
 */
export function getFirebaseAdminApp(): admin.app.App {
  if (adminApp) return adminApp;

  if (admin.apps.length > 0) {
    adminApp = admin.apps[0]!;
    return adminApp;
  }

  const rawJson = (
    process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON ||
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
    ""
  ).trim();
  const envKey = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON
    ? "GOOGLE_APPLICATION_CREDENTIALS_JSON"
    : "FIREBASE_SERVICE_ACCOUNT_KEY";

  if (rawJson) {
    const parseResult = sanitizeAndParseServiceAccount(rawJson);

    if (parseResult.serviceAccount) {
      try {
        const sa = parseResult.serviceAccount;
        if (!parseResult.directParseOk) {
          console.info(
            `[FirebaseAdmin] JSON da Service Account (${envKey}) recuperado com sucesso após sanitização:`,
            parseResult.fixesApplied.join(", ")
          );
        }
        adminApp = admin.initializeApp({
          credential: admin.credential.cert(sa),
          projectId: sa.project_id || firebaseConfig.projectId,
        });
        return adminApp;
      } catch (e: any) {
        console.warn(
          `[FirebaseAdmin] Aviso ao inicializar com credenciais (${envKey}), tentando ADC:`,
          e?.message || e
        );
      }
    } else {
      console.warn(
        `[FirebaseAdmin] AVISO: Não foi possível processar a chave da Service Account (${envKey}, Posição ${parseResult.errorPosition ?? "?"}: ${parseResult.errorReason ?? "Erro de sintaxe"}). ` +
        `O agendador autónomo permanecerá em pausa até que uma chave JSON válida seja gerada e colada nas definições.`
      );
    }
  }

  // Fallback para Application Default Credentials (GCP / Cloud Run / ficheiro GOOGLE_APPLICATION_CREDENTIALS)
  try {
    adminApp = admin.initializeApp({
      projectId: firebaseConfig.projectId,
    });
  } catch (e: any) {
    // Se já estiver inicializado
    if (admin.apps.length > 0) {
      adminApp = admin.apps[0]!;
    } else {
      throw e;
    }
  }

  return adminApp;
}

/**
 * Obtém a instância de Firestore do Admin SDK ligada à base de dados correta do projeto.
 * Por executar através do Admin SDK com Service Account / ADC, tem privilégios totais e não
 * é bloqueada pelas firestore.rules.
 */
export function getAdminFirestore(): AdminFirestore {
  if (adminFirestoreInstance) return adminFirestoreInstance;

  const app = getFirebaseAdminApp();
  const dbId = firebaseConfig.firestoreDatabaseId;

  if (dbId && dbId !== "(default)") {
    adminFirestoreInstance = admin.firestore(app);
    try {
      adminFirestoreInstance.settings({ databaseId: dbId, ignoreUndefinedProperties: true });
    } catch {
      // Se já tiver sido configurado
    }
  } else {
    adminFirestoreInstance = admin.firestore(app);
    try {
      adminFirestoreInstance.settings({ ignoreUndefinedProperties: true });
    } catch {
      // Ignorar se já configurado
    }
  }

  return adminFirestoreInstance;
}

/**
 * Obtém a instância de Auth do Admin SDK
 */
export function getAdminAuth(): AdminAuth {
  if (adminAuthInstance) return adminAuthInstance;
  const app = getFirebaseAdminApp();
  adminAuthInstance = admin.auth(app);
  return adminAuthInstance;
}

