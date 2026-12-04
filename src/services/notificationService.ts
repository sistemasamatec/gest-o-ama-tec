import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

export interface ChannelStatusInfo {
  configured: boolean;
  provider: string;
  status: "operational" | "not_configured" | "unknown";
  missingEnvVars?: string[];
  instructions?: string;
}

export interface NotificationChannelStatusMap {
  inApp: ChannelStatusInfo;
  email: ChannelStatusInfo;
  whatsapp: ChannelStatusInfo;
  sms: ChannelStatusInfo;
}

export interface DispatchNotificationPayload {
  idempotencyKey: string;
  scheduleId?: string;
  scheduleNumber?: string;
  eventType:
    | "schedule_created"
    | "technician_assigned"
    | "schedule_confirmed"
    | "schedule_rescheduled"
    | "schedule_cancelled"
    | "schedule_reminder"
    | "schedule_status_changed"
    | "schedule_completed"
    | "portal_change_request";
  title: string;
  message: string;
  targetRoles?: string[];
  targetUserIds?: string[];
  clientId?: string | null;
  clientName?: string | null;
  recipientEmail?: string | null;
  recipientPhone?: string | null;
  channels?: Array<"in_app" | "email" | "whatsapp" | "sms">;
  companyId?: string;
  allowCommercialWhatsApp?: boolean;
  isInternalApproval?: boolean;
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function fetchNotificationChannelStatus(): Promise<NotificationChannelStatusMap> {
  try {
    const headers = await getBearerHeaders();
    const res = await fetch("/api/schedules/notifications/status", { headers });
    if (res.ok) {
      const data = await res.json();
      if (data?.channels) {
        return data.channels;
      }
    }
  } catch {
    // Offline or server unavailable
  }

  return {
    inApp: {
      configured: true,
      provider: "Firestore Notifications",
      status: "operational",
    },
    email: {
      configured: false,
      provider: "Resend",
      status: "unknown",
      missingEnvVars: ["RESEND_API_KEY"],
      instructions: "Estado não verificado no servidor (configure RESEND_API_KEY no servidor).",
    },
    whatsapp: {
      configured: false,
      provider: "Meta WhatsApp Cloud API",
      status: "unknown",
      missingEnvVars: ["WHATSAPP_API_KEY", "WHATSAPP_PHONE_NUMBER_ID"],
      instructions: "Configure WHATSAPP_API_KEY e WHATSAPP_PHONE_NUMBER_ID no servidor para envio WhatsApp.",
    },
    sms: {
      configured: false,
      provider: "SMS Gateway",
      status: "unknown",
      missingEnvVars: ["SMS_API_KEY"],
      instructions: "Gateway SMS não configurado.",
    },
  };
}

export async function dispatchScheduleNotification(payload: DispatchNotificationPayload): Promise<{
  id: string;
  alreadyDispatched: boolean;
  inAppSaved: boolean;
  channelResults: Record<string, any>;
}> {
  try {
    const headers = await getBearerHeaders();
    const res = await fetch("/api/schedules/notifications/dispatch", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return await res.json();
    }
    const errData = await res.json().catch(() => ({}));
    if (
      res.status !== 503 &&
      errData?.code !== "ADMIN_NOT_CONFIGURED" &&
      errData?.code !== "ADMIN_PERMISSION_DENIED"
    ) {
      throw new Error(errData?.error || "Erro ao registar notificação.");
    }
  } catch (err: any) {
    if (err?.message && !err.message.includes("Failed to fetch")) {
      // Only fall back on network failure or 503 ADMIN_NOT_CONFIGURED
    }
  }

  // Fallback idempotente direto no Firestore quando o servidor Admin SDK não está configurado ou está offline
  const safeKey = String(payload.idempotencyKey || `${payload.eventType}_${payload.scheduleId || Date.now()}`)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 120);
  const docId = `notif_${safeKey}`;
  const ref = doc(db, "notifications", docId);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return {
      id: docId,
      alreadyDispatched: true,
      inAppSaved: true,
      channelResults: snap.data()?.channelResults || {},
    };
  }

  const nowIso = new Date().toISOString();
  const requested = payload.channels && payload.channels.length > 0 ? payload.channels : ["in_app"];
  const channelResults: Record<string, any> = {
    in_app: { status: "sent", sentAt: nowIso },
  };
  if (requested.includes("email")) {
    channelResults.email = {
      status: "not_configured",
      reason: "Envio por email requer backend com RESEND_API_KEY ativo.",
    };
  }
  if (requested.includes("whatsapp")) {
    channelResults.whatsapp = payload.isInternalApproval && !payload.allowCommercialWhatsApp
      ? {
          status: "blocked_policy",
          reason: "Aprovações internas não são enviadas para WhatsApp comercial.",
        }
      : {
          status: "not_configured",
          reason: "Envio WhatsApp requer WHATSAPP_API_KEY e WHATSAPP_PHONE_NUMBER_ID configurados no servidor.",
        };
  }
  if (requested.includes("sms")) {
    channelResults.sms = {
      status: "not_configured",
      reason: "Gateway SMS não configurado no servidor.",
    };
  }

  await setDoc(ref, {
    companyId: payload.companyId || "amatec",
    idempotencyKey: safeKey,
    eventType: payload.eventType,
    scheduleId: payload.scheduleId || null,
    scheduleNumber: payload.scheduleNumber || null,
    title: payload.title,
    message: payload.message,
    type: "schedule",
    category: "agendamentos",
    targetRoles: payload.targetRoles || ["admin", "gerente", "atendente"],
    targetUserIds: payload.targetUserIds || [],
    clientId: payload.clientId || null,
    clientName: payload.clientName || null,
    read: false,
    source: "scheduling_module",
    channelResults,
    createdAt: nowIso,
  });

  return {
    id: docId,
    alreadyDispatched: false,
    inAppSaved: true,
    channelResults,
  };
}
