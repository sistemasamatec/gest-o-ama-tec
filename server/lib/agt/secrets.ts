import { SecretManagerServiceClient } from "@google-cloud/secret-manager";
import fs from "fs";
import path from "path";

export type AgtSecretName =
  | "AGT_SOFTWARE_SIGNING_KEY_PRIVATE"
  | "AGT_SOFTWARE_SIGNING_KEY_PUBLIC"
  | "AGT_WEBHOOK_SECRET"
  | "AGT_API_TOKEN"
  | "AGT_CLIENT_CERT_BASE64";

export const VALID_AGT_SECRET_NAMES: AgtSecretName[] = [
  "AGT_SOFTWARE_SIGNING_KEY_PRIVATE",
  "AGT_SOFTWARE_SIGNING_KEY_PUBLIC",
  "AGT_WEBHOOK_SECRET",
  "AGT_API_TOKEN",
  "AGT_CLIENT_CERT_BASE64",
];

interface SecretCacheEntry {
  value: string;
  cachedAt: number;
  expiresAt: number;
}

const secretCache = new Map<AgtSecretName, SecretCacheEntry>();
const DEFAULT_TTL_MS = 15 * 60 * 1000; // 15 minutos de TTL

let secretManagerClient: SecretManagerServiceClient | null = null;

function getSecretManagerClient(): SecretManagerServiceClient {
  if (!secretManagerClient) {
    secretManagerClient = new SecretManagerServiceClient();
  }
  return secretManagerClient;
}

function resolveGcpProjectId(): string {
  if (process.env.GOOGLE_CLOUD_PROJECT) return process.env.GOOGLE_CLOUD_PROJECT;
  if (process.env.GCP_PROJECT) return process.env.GCP_PROJECT;
  if (process.env.GCLOUD_PROJECT) return process.env.GCLOUD_PROJECT;

  // Fallback para config do Firebase se disponível
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const cfg = JSON.parse(fs.readFileSync(configPath, "utf-8"));
      if (cfg.projectId) return cfg.projectId;
    }
  } catch {
    // Ignorar erro de leitura de ficheiro
  }

  throw new Error("ERRO CRÍTICO DE CONFIGURAÇÃO: Nenhum ID de projeto Google Cloud configurado para aceder ao Secret Manager.");
}

/**
 * Obtém um segredo com gestão de cache em memória, TTL e integração Google Secret Manager.
 * 
 * Regras Estritas de Segurança:
 * 1. Em produção (NODE_ENV === "production"):
 *    - OBRIGATÓRIO ler do Google Secret Manager.
 *    - Variáveis de ambiente (process.env) NÃO são permitidas como fallback.
 *    - Falha de acesso ou ausência do segredo no Secret Manager lança erro crítico explícito.
 * 2. Em desenvolvimento / teste (NODE_ENV !== "production"):
 *    - Permite process.env como override de desenvolvimento/teste.
 *    - Se não estiver em process.env, tenta Secret Manager.
 */
export async function getAgtSecret(
  secretName: AgtSecretName,
  options?: { forceRefresh?: boolean; ttlMs?: number }
): Promise<string> {
  const isProd = process.env.NODE_ENV === "production";
  const ttl = options?.ttlMs ?? DEFAULT_TTL_MS;

  // 1. Verificar cache em memória se não foi forçado o refresh
  if (!options?.forceRefresh) {
    const cached = secretCache.get(secretName);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }
  }

  // 2. Ambiente não-produção: permite variável de ambiente (process.env)
  if (!isProd && process.env[secretName]) {
    const envVal = process.env[secretName]!;
    secretCache.set(secretName, {
      value: envVal,
      cachedAt: Date.now(),
      expiresAt: Date.now() + ttl,
    });
    return envVal;
  }

  // 3. Em produção ou quando não está em env: consulta Google Secret Manager
  try {
    const client = getSecretManagerClient();
    const projectId = resolveGcpProjectId();
    const secretPath = `projects/${projectId}/secrets/${secretName}/versions/latest`;

    const [version] = await client.accessSecretVersion({ name: secretPath });
    const payload = version.payload?.data?.toString();

    if (!payload || !payload.trim()) {
      throw new Error(`O payload do segredo '${secretName}' está vazio no Google Secret Manager.`);
    }

    secretCache.set(secretName, {
      value: payload,
      cachedAt: Date.now(),
      expiresAt: Date.now() + ttl,
    });

    return payload;
  } catch (err: any) {
    if (isProd) {
      throw new Error(
        `ERRO CRÍTICO DE SEGURANÇA: Não foi possível obter o segredo '${secretName}' do Google Secret Manager em ambiente de produção: ${err.message}`
      );
    }
    throw new Error(
      `Falha ao obter segredo '${secretName}': ${err.message}`
    );
  }
}

/**
 * Utilitários específicos tipados para acesso aos segredos AGT
 */
export async function getAgtSigningPrivateKey(): Promise<string> {
  return getAgtSecret("AGT_SOFTWARE_SIGNING_KEY_PRIVATE");
}

export async function getAgtSigningPublicKey(): Promise<string> {
  return getAgtSecret("AGT_SOFTWARE_SIGNING_KEY_PUBLIC");
}

export async function getAgtWebhookSecret(): Promise<string> {
  return getAgtSecret("AGT_WEBHOOK_SECRET");
}

export async function getAgtApiToken(): Promise<string> {
  return getAgtSecret("AGT_API_TOKEN");
}

export async function getAgtClientCert(): Promise<string> {
  return getAgtSecret("AGT_CLIENT_CERT_BASE64");
}

/**
 * Utilitário para limpar a cache em memória (usado em rotações de segredos e testes)
 */
export function clearAgtSecretCache(): void {
  secretCache.clear();
}

/**
 * Utilitário exclusivo para testes para injetar segredo em memória (proibido em produção)
 */
export function injectMockSecretForTesting(secretName: AgtSecretName, value: string): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Tentativa ilegal de injetar mock secret em ambiente de produção.");
  }
  secretCache.set(secretName, {
    value,
    cachedAt: Date.now(),
    expiresAt: Date.now() + DEFAULT_TTL_MS,
  });
}
