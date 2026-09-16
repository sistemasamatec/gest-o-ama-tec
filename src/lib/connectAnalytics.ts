import { Timestamp, collection, addDoc, doc, updateDoc, increment } from "firebase/firestore";
import { db } from "../firebase";

export interface ConnectAttribution {
  campaignId: string;
  timestamp: number;
}

export interface CampaignEvent {
  id?: string;
  campaignId: string;
  type: "impression" | "click";
  surface: string;
  sessionId: string;
  timestamp: Timestamp;
}

export const CONNECT_ATTRIBUTION_KEY = "connect_attribution";
export const CONNECT_SESSION_KEY = "connect_session_id";
export const ATTRIBUTION_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 horas em milissegundos

/**
 * Obtém ou inicializa um identificador de sessão persistente no sessionStorage
 */
export function getOrCreateSessionId(): string {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return `sess_${Math.random().toString(36).substring(2, 11)}`;
  }
  let sid = window.sessionStorage.getItem(CONNECT_SESSION_KEY);
  if (!sid) {
    sid = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    window.sessionStorage.setItem(CONNECT_SESSION_KEY, sid);
  }
  return sid;
}

/**
 * Grava a atribuição da campanha no sessionStorage
 */
export function setConnectAttribution(campaignId: string, timestamp: number = Date.now()): void {
  if (typeof window === "undefined" || !window.sessionStorage || !campaignId) return;
  try {
    const data: ConnectAttribution = {
      campaignId,
      timestamp,
    };
    window.sessionStorage.setItem(CONNECT_ATTRIBUTION_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn("[connectAnalytics] Erro ao gravar atribuição no sessionStorage:", err);
  }
}

/**
 * Lê e valida a atribuição no sessionStorage.
 * Se tiver mais de 24 horas ou estiver corrompida, limpa a chave e devolve null.
 */
export function getConnectAttribution(maxAgeMs: number = ATTRIBUTION_MAX_AGE_MS): string | null {
  if (typeof window === "undefined" || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(CONNECT_ATTRIBUTION_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as ConnectAttribution;
    if (!parsed || !parsed.campaignId || typeof parsed.timestamp !== "number") {
      clearConnectAttribution();
      return null;
    }

    const now = Date.now();
    const age = now - parsed.timestamp;

    // Se o timestamp for no futuro ou tiver mais de 24 horas, é inválido
    if (age < 0 || age > maxAgeMs) {
      clearConnectAttribution();
      return null;
    }

    return parsed.campaignId;
  } catch (err) {
    console.warn("[connectAnalytics] Erro ao analisar atribuição:", err);
    clearConnectAttribution();
    return null;
  }
}

/**
 * Remove a atribuição ativa da sessão
 */
export function clearConnectAttribution(): void {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    window.sessionStorage.removeItem(CONNECT_ATTRIBUTION_KEY);
  } catch {}
}

/**
 * Regista um evento de campanha ('impression' | 'click')
 * Ao ser 'click', grava automaticamente a atribuição na sessionStorage (válida por 24h).
 */
export async function recordCampaignEvent(
  campaignId: string,
  type: "impression" | "click",
  surface: string = "portal",
  customSessionId?: string
): Promise<void> {
  if (!campaignId) return;

  // 1. Ao clicar num anúncio, gravar atribuição na sessão
  if (type === "click") {
    setConnectAttribution(campaignId);
  }

  const sessionId = customSessionId || getOrCreateSessionId();

  // 2. Registar evento na coleção connect_campaign_events
  try {
    await addDoc(collection(db, "connect_campaign_events"), {
      campaignId,
      type,
      surface,
      sessionId,
      timestamp: Timestamp.now(),
    });

    // 3. Atualizar contadores na própria campanha se acessível
    try {
      const campRef = doc(db, "connect_campaigns", campaignId);
      if (type === "impression") {
        await updateDoc(campRef, { impressionsCount: increment(1) });
      } else if (type === "click") {
        await updateDoc(campRef, { clicksCount: increment(1) });
      }
    } catch {
      // Falha silenciosa caso o documento ainda não exista ou não tenha permissão de update
    }
  } catch (err) {
    console.warn(`[connectAnalytics] Falha ao registar evento ${type} da campanha ${campaignId}:`, err);
  }
}

/**
 * Calcula a contagem de pedidos e leads gerados atribuídos a uma campanha
 */
export function countAttributedOrders(
  campaignId: string,
  clientRequests: Array<{ sourceCampaignId?: string | null }>,
  connectLeads: Array<{ sourceCampaignId?: string | null }>
): { clientRequestsCount: number; leadsCount: number; totalOrders: number } {
  if (!campaignId) {
    return { clientRequestsCount: 0, leadsCount: 0, totalOrders: 0 };
  }

  const clientRequestsCount = clientRequests.filter(
    (req) => req.sourceCampaignId === campaignId
  ).length;

  const leadsCount = connectLeads.filter(
    (lead) => lead.sourceCampaignId === campaignId
  ).length;

  return {
    clientRequestsCount,
    leadsCount,
    totalOrders: clientRequestsCount + leadsCount,
  };
}
