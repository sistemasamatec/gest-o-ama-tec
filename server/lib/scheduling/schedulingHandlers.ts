import { Resend } from "resend";
import {
  buildScheduleTeamSummary,
  buildStatusHistoryEntry,
  canTransitionScheduleStatus,
  checkScheduleAvailability,
  combineLuandaDateAndTime,
  computeEndIso,
  computeSlotLockKeys,
  generateScheduleCode,
  normalizePhoneDigits,
  normalizeScheduleStatus,
  suggestAlternativeSlotsAndTechnicians,
  COMPANY_TIMEZONE,
} from "../../../src/lib/schedulingUtils.ts";
import { canPerformAction } from "../../../src/utils/rbac.ts";
import type {
  Employee,
  LeaveRequest,
  ScheduleLifecycleStatus,
  ScheduleOrigin,
  ScheduleTeamMember,
  ServiceOrder,
  ServiceSchedule,
  TechnicianWorkBlock,
  UserRole,
} from "../../../src/types.ts";

export interface ServerOperator {
  uid: string;
  email?: string | null;
  name?: string | null;
  role: UserRole | string;
  companyId: string;
  branchId?: string | null;
}

export class SchedulingHttpError extends Error {
  statusCode: number;
  details?: Record<string, any>;

  constructor(statusCode: number, message: string, details?: Record<string, any>) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

function getNormalizedRole(role?: string | null): UserRole {
  const r = String(role || "tecnico").toLowerCase();
  if (
    r === "admin" ||
    r === "gerente" ||
    r === "financeiro" ||
    r === "caixa" ||
    r === "vendedor" ||
    r === "atendente" ||
    r === "tecnico" ||
    r === "rh" ||
    r === "gestor"
  ) {
    return r as UserRole;
  }
  return "tecnico";
}

function cleanFirestoreObject<T extends Record<string, any>>(obj: T): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      result[k] = v;
    }
  }
  return result;
}

async function loadAvailabilityContext(adminDb: any) {
  const [schedulesSnap, leavesSnap, blocksSnap, employeesSnap, ordersSnap] = await Promise.all([
    adminDb.collection("serviceSchedules").get(),
    adminDb.collection("leaveRequests").get(),
    adminDb.collection("schedule_blocks").get(),
    adminDb.collection("employees").get(),
    adminDb.collection("serviceOrders").where("status", "in", ["aberto", "diagnostico", "aprovacao", "reparacao", "teste"]).get().catch(() => ({ docs: [] })),
  ]);

  const schedules = schedulesSnap.docs.map((d: any) => ({ id: d.id, ...d.data() })) as ServiceSchedule[];
  const leaveRequests = leavesSnap.docs.map((d: any) => ({ id: d.id, ...d.data() })) as LeaveRequest[];
  const workBlocks = blocksSnap.docs.map((d: any) => ({ id: d.id, ...d.data() })) as TechnicianWorkBlock[];
  const employees = employeesSnap.docs.map((d: any) => ({ id: d.id, ...d.data() })) as Employee[];
  const serviceOrders = (ordersSnap.docs || []).map((d: any) => ({ id: d.id, ...d.data() })) as ServiceOrder[];

  return { schedules, leaveRequests, workBlocks, employees, serviceOrders };
}

export function getNotificationChannelStatus() {
  const emailConfigured = Boolean(process.env.RESEND_API_KEY);
  const whatsappConfigured = Boolean(
    process.env.WHATSAPP_API_KEY && process.env.WHATSAPP_PHONE_NUMBER_ID
  );
  const smsConfigured = Boolean(
    process.env.SMS_API_KEY || (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN)
  );

  return {
    inApp: {
      configured: true,
      provider: "Firestore Notifications",
      status: "operational",
    },
    email: {
      configured: emailConfigured,
      provider: "Resend",
      status: emailConfigured ? "operational" : "not_configured",
      missingEnvVars: emailConfigured ? [] : ["RESEND_API_KEY"],
      instructions: emailConfigured
        ? "Canal Email pronto para envio."
        : "Configure RESEND_API_KEY (e opcionalmente EMAIL_FROM) nas variáveis de ambiente do servidor.",
    },
    whatsapp: {
      configured: whatsappConfigured,
      provider: "Meta WhatsApp Cloud API",
      status: whatsappConfigured ? "operational" : "not_configured",
      missingEnvVars: [
        ...(!process.env.WHATSAPP_API_KEY ? ["WHATSAPP_API_KEY"] : []),
        ...(!process.env.WHATSAPP_PHONE_NUMBER_ID ? ["WHATSAPP_PHONE_NUMBER_ID"] : []),
      ],
      instructions: whatsappConfigured
        ? "Canal WhatsApp Cloud API ativo."
        : "Configure WHATSAPP_API_KEY e WHATSAPP_PHONE_NUMBER_ID para envio real via Meta WhatsApp Cloud API.",
    },
    sms: {
      configured: smsConfigured,
      provider: "SMS Gateway",
      status: smsConfigured ? "operational" : "not_configured",
      missingEnvVars: smsConfigured ? [] : ["SMS_API_KEY"],
      instructions: smsConfigured
        ? "Canal SMS ativo."
        : "Gateway SMS não configurado. Configure SMS_API_KEY ou Twilio no servidor.",
    },
  };
}

export async function dispatchScheduleNotificationServer(
  adminDb: any,
  params: {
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
) {
  const safeKey = String(params.idempotencyKey || `${params.eventType}_${params.scheduleId || Date.now()}`)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 120);
  const docId = `notif_${safeKey}`;
  const notifRef = adminDb.collection("notifications").doc(docId);

  const existing = await notifRef.get();
  if (existing.exists) {
    return {
      id: docId,
      alreadyDispatched: true,
      inAppSaved: true,
      channelResults: existing.data()?.channelResults || {},
    };
  }

  const nowIso = new Date().toISOString();
  const channelStatus = getNotificationChannelStatus();
  const requestedChannels = params.channels && params.channels.length > 0 ? params.channels : ["in_app"];
  const channelResults: Record<string, any> = {
    in_app: { status: "sent", sentAt: nowIso },
  };

  // Regra 8: Não encaminhar aprovações internas automaticamente para WhatsApp comercial
  const blockCommercialWa = Boolean(params.isInternalApproval && !params.allowCommercialWhatsApp);

  if (requestedChannels.includes("email")) {
    if (!params.recipientEmail) {
      channelResults.email = { status: "skipped", reason: "Destinatário sem email registado." };
    } else if (!channelStatus.email.configured) {
      channelResults.email = {
        status: "not_configured",
        missingEnvVars: channelStatus.email.missingEnvVars,
        reason: channelStatus.email.instructions,
      };
    } else {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const sendRes = await resend.emails.send({
          from: process.env.EMAIL_FROM || "Ama Tec 365 <onboarding@resend.dev>",
          to: params.recipientEmail,
          subject: params.title,
          html: `<div style="font-family:sans-serif;padding:16px"><h2>${params.title}</h2><p>${params.message}</p></div>`,
        });
        channelResults.email = sendRes.error
          ? { status: "failed", reason: sendRes.error.message }
          : { status: "sent", sentAt: nowIso, providerId: sendRes.data?.id };
      } catch (err: any) {
        channelResults.email = { status: "failed", reason: err?.message || "Erro ao enviar email" };
      }
    }
  }

  if (requestedChannels.includes("whatsapp")) {
    if (blockCommercialWa) {
      channelResults.whatsapp = {
        status: "blocked_policy",
        reason: "Aprovações internas são encaminhadas apenas aos destinatários internos autorizados.",
      };
    } else if (!params.recipientPhone) {
      channelResults.whatsapp = { status: "skipped", reason: "Destinatário sem contacto WhatsApp registado." };
    } else if (!channelStatus.whatsapp.configured) {
      channelResults.whatsapp = {
        status: "not_configured",
        missingEnvVars: channelStatus.whatsapp.missingEnvVars,
        reason: channelStatus.whatsapp.instructions,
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
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: formattedTo,
              type: "text",
              text: { body: `${params.title}\n\n${params.message}` },
            }),
          }
        );
        const json: any = await response.json().catch(() => ({}));
        if (!response.ok) {
          channelResults.whatsapp = {
            status: "failed",
            reason: json?.error?.message || `HTTP ${response.status}`,
          };
        } else {
          channelResults.whatsapp = {
            status: "sent",
            sentAt: nowIso,
            providerId: json?.messages?.[0]?.id || null,
          };
        }
      } catch (err: any) {
        channelResults.whatsapp = { status: "failed", reason: err?.message || "Erro WhatsApp" };
      }
    }
  }

  if (requestedChannels.includes("sms")) {
    channelResults.sms = {
      status: channelStatus.sms.configured ? "queued" : "not_configured",
      missingEnvVars: channelStatus.sms.missingEnvVars,
      reason: channelStatus.sms.instructions,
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
    createdAt: nowIso,
  });

  await notifRef.set(notifDoc);

  return {
    id: docId,
    alreadyDispatched: false,
    inAppSaved: true,
    channelResults,
  };
}

export async function checkAvailabilityServer(
  adminDb: any,
  payload: {
    scheduledDate: string;
    durationMinutes?: number;
    endDate?: string | null;
    technicianIds?: string[];
    excludeScheduleId?: string | null;
  }
) {
  const startIso = String(payload.scheduledDate || "").trim();
  if (!startIso || isNaN(Date.parse(startIso))) {
    throw new SchedulingHttpError(400, "Data e hora de início inválidas.");
  }

  const duration = Math.max(15, Number(payload.durationMinutes || 90));
  const endIso = payload.endDate && !isNaN(Date.parse(payload.endDate))
    ? payload.endDate
    : computeEndIso(startIso, duration);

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
    serviceOrders: context.serviceOrders,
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
    serviceOrders: context.serviceOrders,
  });

  return {
    ...result,
    ...suggestions,
  };
}

export async function createScheduleServer(
  adminDb: any,
  operator: ServerOperator,
  payload: Record<string, any>
) {
  const role = getNormalizedRole(operator.role);
  if (!canPerformAction(role, "create_schedule")) {
    throw new SchedulingHttpError(403, `O perfil '${role}' não tem permissão para criar agendamentos.`);
  }

  const requestedPriority = String(payload.priority || "normal").toLowerCase();
  if (requestedPriority === "urgente" && !canPerformAction(role, "set_urgent_schedule_priority")) {
    throw new SchedulingHttpError(403, "Apenas Administração ou Gerência pode definir prioridade 'Urgente'.");
  }

  // 1. Resolve or validate client
  let clientId = String(payload.clientId || "").trim();
  let clientData: any = null;

  if (clientId) {
    const clientSnap = await adminDb.collection("clients").doc(clientId).get();
    if (!clientSnap.exists) {
      throw new SchedulingHttpError(404, `Cliente '${clientId}' não encontrado.`);
    }
    clientData = clientSnap.data() || {};
  } else if (payload.newClient && typeof payload.newClient === "object") {
    const nc = payload.newClient;
    const ncName = String(nc.name || "").trim();
    const ncPhone = String(nc.phone || "").trim();
    if (!ncName || !ncPhone) {
      throw new SchedulingHttpError(400, "Nome e telefone do novo cliente são obrigatórios.");
    }
    const phoneDigits = normalizePhoneDigits(ncPhone);
    if (phoneDigits.length < 7) {
      throw new SchedulingHttpError(400, "Telefone do cliente inválido (mínimo 7 dígitos).");
    }

    // Deduplication by phoneNormalized / nif / email
    const existingSnap = await adminDb.collection("clients").where("phoneNormalized", "==", phoneDigits).limit(1).get();
    if (!existingSnap.empty) {
      const existingDoc = existingSnap.docs[0];
      clientId = existingDoc.id;
      clientData = existingDoc.data();
    } else {
      const nowClientIso = new Date().toISOString();
      const newClientPayload = cleanFirestoreObject({
        name: ncName,
        phone: ncPhone,
        phoneNormalized: phoneDigits,
        whatsapp: String(nc.whatsapp || ncPhone).trim(),
        email: String(nc.email || "").trim(),
        nif: String(nc.nif || "999999999").trim(),
        clientType: nc.clientType === "empresarial" ? "empresarial" : "singular",
        responsibleName: String(nc.responsibleName || "").trim().slice(0, 120) || undefined,
        province: String(nc.province || "Luanda").trim(),
        municipality: String(nc.municipality || "").trim(),
        neighborhood: String(nc.neighborhood || "Geral").trim(),
        address: String(nc.address || "").trim(),
        companyId: operator.companyId || "amatec",
        branchId: operator.branchId || null,
        createdAt: nowClientIso,
      });
      const newClientRef = await adminDb.collection("clients").add(newClientPayload);
      clientId = newClientRef.id;
      clientData = newClientPayload;
    }
  } else {
    throw new SchedulingHttpError(400, "É necessário selecionar um cliente existente ou registar um novo cliente.");
  }

  // 2. Date & Duration validation (Africa/Luanda GMT+1)
  let scheduledDateIso = String(payload.scheduledDate || "").trim();
  if (!scheduledDateIso && payload.datePart && payload.timePart) {
    scheduledDateIso = combineLuandaDateAndTime(String(payload.datePart), String(payload.timePart));
  }
  if (!scheduledDateIso || isNaN(Date.parse(scheduledDateIso))) {
    throw new SchedulingHttpError(400, "Data e hora previstas são obrigatórias e devem ser válidas.");
  }

  const durationMinutes = Math.max(15, Number(payload.durationMinutes || 90));
  const endDateIso =
    payload.endDate && !isNaN(Date.parse(payload.endDate)) && Date.parse(payload.endDate) > Date.parse(scheduledDateIso)
      ? String(payload.endDate)
      : computeEndIso(scheduledDateIso, durationMinutes);

  // 3. Validate and hydrate real technicians from `employees` collection
  const context = await loadAvailabilityContext(adminDb);
  const rawTeam: any[] = Array.isArray(payload.team) ? payload.team : [];
  const rawTechIds: string[] = Array.from(
    new Set(
      [
        ...(Array.isArray(payload.technicianIds) ? payload.technicianIds : []),
        ...rawTeam.map((m) => m?.id).filter(Boolean),
        payload.technicianId,
      ]
        .map((id) => String(id || "").trim())
        .filter(Boolean)
    )
  );

  if (rawTechIds.length > 0 && !canPerformAction(role, "assign_schedule_technician")) {
    throw new SchedulingHttpError(403, `O perfil '${role}' não tem permissão para atribuir técnicos.`);
  }

  const resolvedTeam: ScheduleTeamMember[] = [];
  for (let i = 0; i < rawTechIds.length; i++) {
    const tid = rawTechIds[i];
    const emp = context.employees.find((e) => e.id === tid);
    if (!emp) {
      throw new SchedulingHttpError(404, `Técnico '${tid}' não encontrado na base de funcionários do ERP.`);
    }
    if (emp.status && emp.status !== "active") {
      throw new SchedulingHttpError(400, `O funcionário '${emp.name}' não está ativo no momento.`);
    }
    const incomingMember = rawTeam.find((m) => m?.id === tid);
    const isResp = incomingMember?.isResponsible === true || (rawTeam.every((m) => !m?.isResponsible) && i === 0);
    resolvedTeam.push({
      id: emp.id,
      name: emp.name,
      role: incomingMember?.role || (isResp ? "Técnico Responsável" : "Técnico Auxiliar"),
      percentage: Number(incomingMember?.percentage ?? (i === 0 ? 100 : 0)),
      photoUrl: emp.photoUrl || undefined,
      specialty: emp.specialty || emp.specialties?.join(", ") || emp.role,
      isResponsible: isResp,
      assignmentRole: isResp ? "responsavel" : "membro",
    });
  }

  // Ensure single responsible if team non-empty
  if (resolvedTeam.length > 0 && !resolvedTeam.some((m) => m.isResponsible)) {
    resolvedTeam[0].isResponsible = true;
    resolvedTeam[0].assignmentRole = "responsavel";
  }

  const teamSummary = buildScheduleTeamSummary(resolvedTeam);

  // 4. Availability check before transaction
  const availability = checkScheduleAvailability({
    technicianIds: teamSummary.technicianIds,
    startIso: scheduledDateIso,
    endIso: endDateIso,
    schedules: context.schedules,
    leaveRequests: context.leaveRequests,
    workBlocks: context.workBlocks,
    employees: context.employees,
    serviceOrders: context.serviceOrders,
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
      serviceOrders: context.serviceOrders,
    });
    throw new SchedulingHttpError(409, "Conflito de disponibilidade detetado para o horário ou técnico selecionado.", {
      code: "AVAILABILITY_CONFLICT",
      conflicts: availability.conflicts,
      ...suggestions,
      limitations: availability.limitations,
    });
  }

  // 5. Determine initial status & optional linked Service Order validation
  const requestedStatus = normalizeScheduleStatus(payload.status);
  const initialStatus: ScheduleLifecycleStatus =
    requestedStatus === "rascunho"
      ? "rascunho"
      : teamSummary.technicianIds.length > 0 && payload.technicianAssignmentStatus === "confirmed"
        ? "tecnico_atribuido"
        : requestedStatus === "confirmado"
          ? "confirmado"
          : "pending";

  let linkedOrderId = payload.serviceOrderId ? String(payload.serviceOrderId).trim() : null;
  let linkedOrderNumber = payload.serviceOrderNumber ? String(payload.serviceOrderNumber).trim() : null;

  const year = new Date().getFullYear();
  const counterRef = adminDb.collection("counters").doc(`schedules_${year}`);
  const scheduleRef = adminDb.collection("serviceSchedules").doc();
  const auditRef = adminDb.collection("audit_logs").doc();
  const nowIso = new Date().toISOString();

  // Compute deterministic slot lock keys (only when not draft and not cancelled)
  const targetCompanyId = operator.companyId || clientData.companyId || "amatec";
  const slotKeys =
    initialStatus !== "rascunho" && teamSummary.technicianIds.length > 0
      ? computeSlotLockKeys(targetCompanyId, teamSummary.technicianIds, scheduledDateIso, endDateIso)
      : [];

  // Pre-resolve optional OS reference (supports both Firestore doc ID and osNumber like OS-ATPS2026/0038)
  let resolvedLinkedOrderId: string | null = null;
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
      const byNumSnap = await adminDb
        .collection("serviceOrders")
        .where("osNumber", "==", linkedOrderId)
        .limit(1)
        .get();
      if (!byNumSnap.empty) {
        resolvedLinkedOrderId = byNumSnap.docs[0].id;
      } else {
        throw new SchedulingHttpError(404, `Ordem de serviço vinculada '${linkedOrderId}' não encontrada.`);
      }
    }
  }

  const createdRecord = await adminDb.runTransaction(async (tx: any) => {
    // Verify slot locks inside transaction to prevent concurrent double-booking!
    for (const key of slotKeys) {
      const lockRef = adminDb.collection("schedule_slot_locks").doc(key);
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists) {
        const lockData = lockSnap.data() || {};
        if (lockData.scheduleId && lockData.scheduleId !== scheduleRef.id) {
          throw new SchedulingHttpError(409, "Conflito simultâneo: este técnico já possui marcação confirmada neste bloco horário.", {
            code: "CONCURRENT_SLOT_LOCK",
            conflictLockKey: key,
            existingScheduleId: lockData.scheduleId,
          });
        }
      }
    }

    // Optional OS reference check
    let osRef: any = null;
    if (resolvedLinkedOrderId) {
      osRef = adminDb.collection("serviceOrders").doc(resolvedLinkedOrderId);
      const osSnap = await tx.get(osRef);
      if (!osSnap.exists) {
        throw new SchedulingHttpError(404, `Ordem de serviço vinculada '${linkedOrderId}' não encontrada.`);
      }
      const osData = osSnap.data() || {};
      linkedOrderId = osSnap.id;
      linkedOrderNumber = osData.osNumber || linkedOrderNumber || osSnap.id;
    }

    // Atomic sequence counter for AG-YYYY/NNNN
    const counterSnap = await tx.get(counterRef);
    const nextSeq = counterSnap.exists ? Number(counterSnap.data()?.lastSeq || 0) + 1 : 1;
    tx.set(counterRef, { lastSeq: nextSeq }, { merge: true });

    const scheduleNumber = generateScheduleCode(nextSeq, year);
    const companyId = operator.companyId || clientData.companyId || "amatec";
    const branchId = payload.branchId !== undefined ? payload.branchId : operator.branchId || null;

    const defect = String(payload.defect || "").trim();
    const desiredService = String(payload.desiredService || payload.serviceType || "").trim();
    const deviceLabel =
      String(payload.device || "").trim() ||
      [payload.equipmentType, payload.equipmentBrand, payload.equipmentModel].filter(Boolean).join(" ").trim() ||
      desiredService ||
      "Serviço Técnico";

    const initialHistory = [
      buildStatusHistoryEntry({
        fromStatus: null,
        toStatus: initialStatus,
        changedByUid: operator.uid,
        changedByName: operator.name || operator.email || "Operador",
        changedByRole: role,
        reason: payload.origin === "ordem_servico" ? "Agendamento criado a partir de Ordem de Serviço" : "Agendamento criado",
        timestamp: nowIso,
      }),
    ];

    const scheduleDoc = cleanFirestoreObject({
      scheduleNumber,
      osNumber: linkedOrderNumber || scheduleNumber,
      clientId,
      clientName: clientData.name || payload.clientName || "Cliente",
      clientPhone: clientData.phone || clientData.whatsapp || payload.clientPhone || "",
      clientAltPhone: payload.clientAltPhone || clientData.whatsapp || "",
      clientEmail: clientData.email || payload.clientEmail || "",
      origin: (payload.origin || "agendamentos") as ScheduleOrigin,
      createdByUid: operator.uid,
      createdByName: operator.name || operator.email || "Operador",
      locationType: payload.locationType || "instalacoes_amatec",
      serviceCategory: payload.serviceCategory || "Assistência Técnica",
      serviceType: payload.serviceType || "reparacao",
      desiredService: desiredService || payload.serviceType || "Reparação Técnica",
      equipmentType: payload.equipmentType || "",
      equipmentBrand: payload.equipmentBrand || "",
      equipmentModel: payload.equipmentModel || "",
      equipmentSerial: payload.equipmentSerial || "",
      device: deviceLabel,
      defect: defect || "Diagnóstico técnico",
      priority: requestedPriority,
      photos: Array.isArray(payload.photos) ? payload.photos.slice(0, 6) : [],
      observations: String(payload.observations || "").trim(),
      specialInstructions: String(payload.specialInstructions || "").trim(),
      scheduledDate: scheduledDateIso,
      endDate: endDateIso,
      durationMinutes,
      timezone: COMPANY_TIMEZONE,
      location: String(payload.location || payload.addressDetails?.fullAddress || clientData.address || "Instalações Ama Tec").trim(),
      addressDetails: payload.addressDetails || {
        fullAddress: payload.location || clientData.address || "",
        neighborhood: clientData.neighborhood || "",
        municipality: clientData.municipality || "",
        province: clientData.province || "Luanda",
        landmark: "",
        coordinates: "",
        arrivalInstructions: "",
      },
      technicianId: teamSummary.technicianId,
      technicianName: teamSummary.technicianName,
      technicianIds: teamSummary.technicianIds,
      technicianNames: teamSummary.technicianNames,
      team: resolvedTeam,
      technicianAssignmentStatus:
        resolvedTeam.length > 0 && payload.technicianAssignmentStatus === "confirmed" ? "confirmed" : "provisional",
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
      updatedAt: nowIso,
    });

    tx.set(scheduleRef, scheduleDoc);

    // Acquire locks
    for (const key of slotKeys) {
      tx.set(adminDb.collection("schedule_slot_locks").doc(key), {
        scheduleId: scheduleRef.id,
        scheduleNumber,
        companyId,
        createdAt: nowIso,
      });
    }

    // Link back to OS if originated from OS (without altering closed/open work state)
    if (osRef) {
      tx.update(osRef, {
        linkedScheduleId: scheduleRef.id,
        linkedScheduleNumber: scheduleNumber,
        scheduledDate: scheduledDateIso,
        updatedAt: nowIso,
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
        serviceOrderId: linkedOrderId,
      },
      timestamp: nowIso,
      createdAt: nowIso,
    });

    return { id: scheduleRef.id, ...scheduleDoc };
  });

  // Idempotent notification dispatch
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
    companyId: createdRecord.companyId,
  }).catch(() => null);

  return createdRecord;
}

export async function updateScheduleServer(
  adminDb: any,
  operator: ServerOperator,
  scheduleId: string,
  payload: Record<string, any>
) {
  const role = getNormalizedRole(operator.role);
  const schedRef = adminDb.collection("serviceSchedules").doc(scheduleId);
  const snap = await schedRef.get();
  if (!snap.exists) {
    throw new SchedulingHttpError(404, "Agendamento não encontrado.");
  }
  const existing = { id: snap.id, ...snap.data() } as ServiceSchedule;

  // Permission validation
  const isAssignedTech = Boolean(
    existing.technicianId === operator.uid ||
      existing.technicianIds?.includes(operator.uid) ||
      existing.team?.some((m) => m.id === operator.uid)
  );
  const canEditGeneral = canPerformAction(role, "edit_schedule");
  const canTechStatusUpdate = role === "tecnico" && canPerformAction(role, "update_own_schedule_status") && isAssignedTech;

  if (!canEditGeneral && !canTechStatusUpdate) {
    throw new SchedulingHttpError(403, `O perfil '${role}' não tem permissão para alterar este agendamento.`);
  }

  if (role === "tecnico" && !canEditGeneral) {
    const allowedTechKeys = new Set(["status", "reason", "observations"]);
    const keys = Object.keys(payload);
    if (keys.some((k) => !allowedTechKeys.has(k))) {
      throw new SchedulingHttpError(403, "Técnico só pode atualizar o estado do atendimento e observações nos agendamentos atribuídos.");
    }
  }

  if (payload.priority === "urgente" && !canPerformAction(role, "set_urgent_schedule_priority")) {
    throw new SchedulingHttpError(403, "Apenas Administração ou Gerência pode definir prioridade 'Urgente'.");
  }

  // Transition check if status changes
  const nextStatus = payload.status ? normalizeScheduleStatus(payload.status) : normalizeScheduleStatus(existing.status);
  const isReschedule =
    Boolean(payload.scheduledDate && payload.scheduledDate !== existing.scheduledDate) ||
    Boolean(payload.durationMinutes && Number(payload.durationMinutes) !== Number(existing.durationMinutes || 90));

  if (isReschedule && !String(payload.reason || "").trim()) {
    throw new SchedulingHttpError(400, "É obrigatório indicar o motivo do reagendamento.");
  }

  if (payload.status && nextStatus !== normalizeScheduleStatus(existing.status)) {
    const check = canTransitionScheduleStatus(existing.status, nextStatus, role, isAssignedTech);
    if (!check.allowed) {
      throw new SchedulingHttpError(400, check.reason || "Transição de estado inválida.");
    }
  }

  const context = await loadAvailabilityContext(adminDb);

  let resolvedTeam: ScheduleTeamMember[] = existing.team || [];
  if (Array.isArray(payload.team) || Array.isArray(payload.technicianIds) || payload.technicianId !== undefined) {
    if (!canPerformAction(role, "assign_schedule_technician")) {
      throw new SchedulingHttpError(403, "Sem permissão para alterar atribuição de técnicos.");
    }
    const rawTeam: any[] = Array.isArray(payload.team) ? payload.team : [];
    const rawIds: string[] = Array.from(
      new Set(
        [
          ...(Array.isArray(payload.technicianIds) ? payload.technicianIds : []),
          ...rawTeam.map((m) => m?.id).filter(Boolean),
          payload.technicianId,
        ]
          .map((id) => String(id || "").trim())
          .filter(Boolean)
      )
    );
    resolvedTeam = rawIds.map((tid, idx) => {
      const emp = context.employees.find((e) => e.id === tid);
      if (!emp) {
        throw new SchedulingHttpError(404, `Técnico '${tid}' não encontrado na base de funcionários.`);
      }
      const incomingMember = rawTeam.find((m) => m?.id === tid);
      const isResp = incomingMember?.isResponsible === true || (rawTeam.every((m) => !m?.isResponsible) && idx === 0);
      return {
        id: emp.id,
        name: emp.name,
        role: incomingMember?.role || (isResp ? "Técnico Responsável" : "Técnico Auxiliar"),
        percentage: Number(incomingMember?.percentage ?? (idx === 0 ? 100 : 0)),
        photoUrl: emp.photoUrl || undefined,
        specialty: emp.specialty || emp.specialties?.join(", ") || emp.role,
        isResponsible: isResp,
        assignmentRole: isResp ? "responsavel" : "membro",
      };
    });
  }

  const teamSummary = buildScheduleTeamSummary(resolvedTeam);
  const nextStartIso = String(payload.scheduledDate || existing.scheduledDate);
  const nextDuration = Math.max(15, Number(payload.durationMinutes || existing.durationMinutes || 90));
  const nextEndIso =
    payload.endDate && !isNaN(Date.parse(payload.endDate))
      ? String(payload.endDate)
      : computeEndIso(nextStartIso, nextDuration);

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
      serviceOrders: context.serviceOrders,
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
        serviceOrders: context.serviceOrders,
      });
      throw new SchedulingHttpError(409, "Conflito de horário/disponibilidade ao atualizar o agendamento.", {
        code: "AVAILABILITY_CONFLICT",
        conflicts: avail.conflicts,
        ...suggestions,
      });
    }
  }

  const oldSlotKeys: string[] = Array.isArray((existing as any).slotLockKeys)
    ? (existing as any).slotLockKeys
    : [];
  const newSlotKeys =
    isActiveSchedule && teamSummary.technicianIds.length > 0
      ? computeSlotLockKeys(existing.companyId || operator.companyId || "amatec", teamSummary.technicianIds, nextStartIso, nextEndIso)
      : [];

  const nowIso = new Date().toISOString();
  const effectiveStatus: ScheduleLifecycleStatus =
    isReschedule && !payload.status ? "reagendado" : nextStatus;

  const historyEntry = buildStatusHistoryEntry({
    fromStatus: existing.status,
    toStatus: effectiveStatus,
    changedByUid: operator.uid,
    changedByName: operator.name || operator.email || "Operador",
    changedByRole: role,
    reason: payload.reason || (isReschedule ? "Data/hora alterada" : undefined),
    timestamp: nowIso,
  });

  const updatedRecord = await adminDb.runTransaction(async (tx: any) => {
    const keysToAcquire = newSlotKeys.filter((k) => !oldSlotKeys.includes(k));
    const keysToRelease = oldSlotKeys.filter((k) => !newSlotKeys.includes(k));

    for (const key of keysToAcquire) {
      const lockRef = adminDb.collection("schedule_slot_locks").doc(key);
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists && lockSnap.data()?.scheduleId !== scheduleId) {
        throw new SchedulingHttpError(409, "Conflito simultâneo detetado ao reservar novo horário.");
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
        createdAt: nowIso,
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
      technicianAssignmentStatus:
        payload.technicianAssignmentStatus ??
        (resolvedTeam.length > 0 ? existing.technicianAssignmentStatus || "confirmed" : "provisional"),
      rescheduledCount: isReschedule ? Number(existing.rescheduledCount || 0) + 1 : existing.rescheduledCount || 0,
      lastRescheduledAt: isReschedule ? nowIso : existing.lastRescheduledAt,
      lastRescheduledReason: isReschedule ? String(payload.reason || "") : existing.lastRescheduledReason,
      slotLockKeys: newSlotKeys,
      statusHistory: [...(existing.statusHistory || []), historyEntry],
      rescheduleRequest: payload.rescheduleRequest !== undefined ? payload.rescheduleRequest : existing.rescheduleRequest,
      cancelRequest: payload.cancelRequest !== undefined ? payload.cancelRequest : existing.cancelRequest,
      updatedAt: nowIso,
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
        reason: payload.reason || null,
      },
      timestamp: nowIso,
      createdAt: nowIso,
    });

    return { ...existing, ...updateDocData };
  });

  await dispatchScheduleNotificationServer(adminDb, {
    idempotencyKey: `sched_upd_${scheduleId}_${effectiveStatus}_${nowIso.slice(0, 16)}`,
    scheduleId,
    scheduleNumber: updatedRecord.scheduleNumber || updatedRecord.osNumber,
    eventType: isReschedule ? "schedule_rescheduled" : effectiveStatus === "concluido" ? "schedule_completed" : "schedule_status_changed",
    title: isReschedule
      ? `Agendamento Reagendado (${updatedRecord.scheduleNumber || updatedRecord.osNumber})`
      : `Estado Atualizado: ${updatedRecord.scheduleNumber || updatedRecord.osNumber}`,
    message: isReschedule
      ? `O agendamento de ${updatedRecord.clientName} foi reagendado para ${nextStartIso.slice(0, 16).replace("T", " ")}. Motivo: ${payload.reason}.`
      : `Estado atualizado para '${effectiveStatus}'.`,
    targetRoles: ["admin", "gerente", "atendente"],
    targetUserIds: teamSummary.technicianIds,
    clientId: updatedRecord.clientId,
    clientName: updatedRecord.clientName,
    channels: ["in_app"],
    companyId: updatedRecord.companyId,
  }).catch(() => null);

  return updatedRecord;
}

export async function cancelScheduleServer(
  adminDb: any,
  operator: ServerOperator,
  scheduleId: string,
  reason: string
) {
  const role = getNormalizedRole(operator.role);
  if (!canPerformAction(role, "cancel_schedule")) {
    throw new SchedulingHttpError(403, `O perfil '${role}' não tem permissão para cancelar agendamentos.`);
  }
  const cleanReason = String(reason || "").trim();
  if (!cleanReason) {
    throw new SchedulingHttpError(400, "O motivo do cancelamento é obrigatório.");
  }

  const schedRef = adminDb.collection("serviceSchedules").doc(scheduleId);
  const nowIso = new Date().toISOString();

  const cancelled = await adminDb.runTransaction(async (tx: any) => {
    const snap = await tx.get(schedRef);
    if (!snap.exists) {
      throw new SchedulingHttpError(404, "Agendamento não encontrado.");
    }
    const existing = { id: snap.id, ...snap.data() } as ServiceSchedule;
    const norm = normalizeScheduleStatus(existing.status);
    if (norm === "cancelled" || norm === "cancelado") {
      return existing;
    }
    if (norm === "concluido" || norm === "converted") {
      throw new SchedulingHttpError(400, "Não é possível cancelar um agendamento já concluído ou convertido em OS.");
    }

    const oldLockKeys: string[] = Array.isArray((existing as any).slotLockKeys)
      ? (existing as any).slotLockKeys
      : [];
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
      timestamp: nowIso,
    });

    const patch = {
      status: "cancelled",
      cancellationReason: cleanReason,
      cancelledAt: nowIso,
      cancelledBy: operator.name || operator.email || "Operador",
      cancelledByUid: operator.uid,
      slotLockKeys: [],
      statusHistory: [...(existing.statusHistory || []), historyEntry],
      updatedAt: nowIso,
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
        reason: cleanReason,
      },
      timestamp: nowIso,
      createdAt: nowIso,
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
    companyId: cancelled.companyId,
  }).catch(() => null);

  return cancelled;
}

export async function convertScheduleToOSServer(
  adminDb: any,
  operator: ServerOperator,
  scheduleId: string
) {
  const role = getNormalizedRole(operator.role);
  if (!canPerformAction(role, "convert_schedule_to_os")) {
    throw new SchedulingHttpError(403, `O perfil '${role}' não tem permissão para converter agendamentos em OS.`);
  }

  const schedRef = adminDb.collection("serviceSchedules").doc(scheduleId);
  const nowIso = new Date().toISOString();
  const year = new Date().getFullYear();
  const osCounterRef = adminDb.collection("counters").doc(`os_${year}`);

  return adminDb.runTransaction(async (tx: any) => {
    const schedSnap = await tx.get(schedRef);
    if (!schedSnap.exists) {
      throw new SchedulingHttpError(404, "Agendamento não encontrado.");
    }
    const sched = { id: schedSnap.id, ...schedSnap.data() } as ServiceSchedule;

    // Idempotência: Um agendamento não deve gerar ordens duplicadas
    if (sched.serviceOrderId) {
      const existingOsSnap = await tx.get(adminDb.collection("serviceOrders").doc(sched.serviceOrderId));
      if (existingOsSnap.exists) {
        return {
          alreadyExisted: true,
          serviceOrderId: sched.serviceOrderId,
          serviceOrderNumber: existingOsSnap.data()?.osNumber || sched.serviceOrderNumber || sched.osNumber,
          scheduleId,
        };
      }
    }

    const norm = normalizeScheduleStatus(sched.status);
    if (norm === "cancelled" || norm === "cancelado") {
      throw new SchedulingHttpError(400, "Não é possível gerar Ordem de Serviço a partir de um agendamento cancelado.");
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
      createdAt: nowIso,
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
      reportedDefect: sched.defect || "Diagnóstico técnico",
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
      updatedAt: nowIso,
    });

    const historyEntry = buildStatusHistoryEntry({
      fromStatus: sched.status,
      toStatus: "converted",
      changedByUid: operator.uid,
      changedByName: operator.name || operator.email || "Operador",
      changedByRole: role,
      reason: `Convertido na Ordem de Serviço ${osNumber}`,
      timestamp: nowIso,
    });

    tx.update(schedRef, {
      status: "converted",
      serviceOrderId: osRef.id,
      serviceOrderNumber: osNumber,
      osNumber,
      statusHistory: [...(sched.statusHistory || []), historyEntry],
      updatedAt: nowIso,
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
        osNumber,
      },
      timestamp: nowIso,
      createdAt: nowIso,
    });

    return {
      alreadyExisted: false,
      serviceOrderId: osRef.id,
      serviceOrderNumber: osNumber,
      scheduleId: sched.id,
    };
  });
}

export async function handlePortalScheduleRequestServer(
  adminDb: any,
  params: {
    scheduleId: string;
    requestType: "reschedule" | "cancel";
    reason: string;
    requestedDate?: string;
    requestedTime?: string;
    authenticatedClientId?: string | null;
    pinDigits?: string | null;
  }
) {
  const schedRef = adminDb.collection("serviceSchedules").doc(String(params.scheduleId || "").trim());
  const snap = await schedRef.get();
  if (!snap.exists) {
    throw new SchedulingHttpError(404, "Agendamento não encontrado.");
  }

  const sched = { id: snap.id, ...snap.data() } as ServiceSchedule;
  let authorized = false;

  if (params.authenticatedClientId && sched.clientId && sched.clientId === params.authenticatedClientId) {
    authorized = true;
  } else if (params.pinDigits && String(params.pinDigits).trim().length === 4) {
    const pin = String(params.pinDigits).trim();
    const digits = normalizePhoneDigits(sched.clientPhone || "");
    const last4 = digits.length >= 4 ? digits.slice(-4) : digits;
    if ((last4 && pin === last4) || (sched.accessCode && pin === sched.accessCode)) {
      authorized = true;
    }
  }

  if (!authorized) {
    throw new SchedulingHttpError(403, "Não autorizado a submeter pedido para este agendamento.");
  }

  const normStatus = normalizeScheduleStatus(sched.status);
  if (["cancelled", "cancelado", "concluido", "converted", "em_atendimento"].includes(normStatus)) {
    throw new SchedulingHttpError(
      400,
      `Não é possível pedir alteração quando o agendamento está no estado '${sched.status}'. Contacte a equipa Ama Tec.`
    );
  }

  const cleanReason = String(params.reason || "").trim();
  if (!cleanReason) {
    throw new SchedulingHttpError(400, "Por favor, informe o motivo do pedido.");
  }

  const nowIso = new Date().toISOString();
  const requestPayload = {
    status: "pending" as const,
    requestedAt: nowIso,
    requestedBy: "portal_cliente" as const,
    reason: cleanReason.slice(0, 500),
    ...(params.requestType === "reschedule"
      ? {
          requestedDate: String(params.requestedDate || "").slice(0, 40),
          requestedTime: String(params.requestedTime || "").slice(0, 10),
        }
      : {}),
  };

  const historyEntry = buildStatusHistoryEntry({
    fromStatus: sched.status,
    toStatus: sched.status,
    changedByUid: params.authenticatedClientId || `portal_client_${sched.clientId}`,
    changedByName: sched.clientName || "Cliente (Portal)",
    changedByRole: "client",
    reason:
      params.requestType === "reschedule"
        ? `Pedido de reagendamento pelo cliente: ${cleanReason}`
        : `Pedido de cancelamento pelo cliente: ${cleanReason}`,
    timestamp: nowIso,
  });

  await schedRef.update({
    ...(params.requestType === "reschedule"
      ? { rescheduleRequest: requestPayload }
      : { cancelRequest: requestPayload }),
    statusHistory: [...(sched.statusHistory || []), historyEntry],
    updatedAt: nowIso,
  });

  await dispatchScheduleNotificationServer(adminDb, {
    idempotencyKey: `portal_${params.requestType}_${sched.id}_${nowIso.slice(0, 16)}`,
    scheduleId: sched.id,
    scheduleNumber: sched.scheduleNumber || sched.osNumber,
    eventType: "portal_change_request",
    title:
      params.requestType === "reschedule"
        ? `Pedido de Reagendamento — ${sched.scheduleNumber || sched.osNumber}`
        : `Pedido de Cancelamento — ${sched.scheduleNumber || sched.osNumber}`,
    message: `O cliente ${sched.clientName} solicitou ${params.requestType === "reschedule" ? "reagendamento" : "cancelamento"}: "${cleanReason}".`,
    targetRoles: ["admin", "gerente", "atendente"],
    clientId: sched.clientId,
    clientName: sched.clientName,
    isInternalApproval: true,
    channels: ["in_app"],
    companyId: sched.companyId,
  }).catch(() => null);

  return {
    success: true,
    requestType: params.requestType,
    request: requestPayload,
  };
}
