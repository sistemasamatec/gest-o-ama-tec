import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  runTransaction,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import type {
  Client,
  Employee,
  LeaveRequest,
  ScheduleLifecycleStatus,
  ScheduleOrigin,
  ScheduleServiceTypeConfig,
  ScheduleTeamMember,
  ServiceOrder,
  ServiceSchedule,
  TechnicianWorkBlock,
  UserRole,
} from "../types";
import {
  COMPANY_TIMEZONE,
  buildScheduleTeamSummary,
  buildStatusHistoryEntry,
  canTransitionScheduleStatus,
  checkScheduleAvailability,
  combineLuandaDateAndTime,
  computeEndIso,
  computeSlotLockKeys,
  findDuplicateClient,
  generateScheduleCode,
  normalizePhoneDigits,
  normalizeScheduleStatus,
  suggestAlternativeSlotsAndTechnicians,
} from "../lib/schedulingUtils";
import { canPerformAction } from "../utils/rbac";
import { dispatchScheduleNotification } from "./notificationService";
import { sanitizePhoneForStorage } from "../lib/utils";

export class SchedulingServiceError extends Error {
  statusCode: number;
  details?: Record<string, any>;

  constructor(message: string, statusCode = 400, details?: Record<string, any>) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export interface ScheduleOperatorContext {
  uid: string;
  name?: string | null;
  email?: string | null;
  role: UserRole;
  companyId?: string;
  branchId?: string | null;
}

export interface SchedulingDataContext {
  clients: Client[];
  employees: Employee[];
  schedules: ServiceSchedule[];
  leaveRequests: LeaveRequest[];
  workBlocks: TechnicianWorkBlock[];
  serviceOrders: ServiceOrder[];
}

export interface CreateScheduleInput {
  clientId?: string;
  newClient?: {
    name: string;
    phone: string;
    whatsapp?: string;
    email?: string;
    nif?: string;
    clientType?: "singular" | "empresarial";
    responsibleName?: string;
    province?: string;
    municipality?: string;
    neighborhood?: string;
    address?: string;
  };
  origin: ScheduleOrigin;
  locationType: "domicilio" | "instalacoes_amatec" | "instalacoes_cliente" | "recolha_entrega";
  serviceCategory?: string;
  serviceType: string;
  desiredService?: string;
  equipmentType?: string;
  equipmentBrand?: string;
  equipmentModel?: string;
  equipmentSerial?: string;
  device?: string;
  defect: string;
  priority: "baixa" | "normal" | "alta" | "urgente";
  photos?: string[];
  observations?: string;
  specialInstructions?: string;
  scheduledDate?: string;
  datePart?: string;
  timePart?: string;
  durationMinutes?: number;
  endDate?: string;
  location?: string;
  addressDetails?: {
    fullAddress?: string;
    neighborhood?: string;
    municipality?: string;
    province?: string;
    landmark?: string;
    coordinates?: string;
    arrivalInstructions?: string;
  };
  team?: ScheduleTeamMember[];
  technicianId?: string;
  technicianIds?: string[];
  technicianAssignmentStatus?: "provisional" | "confirmed";
  status?: ScheduleLifecycleStatus;
  serviceOrderId?: string;
  serviceOrderNumber?: string;
  originBookingId?: string;
  availabilityOverrideReason?: string;
  channels?: Array<"in_app" | "email" | "whatsapp" | "sms">;
}

function cleanUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export async function callSchedulingBackend(
  url: string,
  method: "POST" | "PATCH",
  body: Record<string, any>
): Promise<{ fallback: boolean; data?: any }> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { fallback: true };
  }

  try {
    if (!auth.currentUser && typeof (auth as any).authStateReady === "function") {
      await (auth as any).authStateReady().catch(() => undefined);
    }

    const doRequest = async (forceRefresh: boolean) => {
      const token = await auth.currentUser?.getIdToken(forceRefresh).catch(() => null);
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      return { res, json };
    };

    let { res, json } = await doRequest(false);

    if (res.status === 401 && auth.currentUser) {
      ({ res, json } = await doRequest(true));
    }

    if (res.ok) {
      return { fallback: false, data: json };
    }

    if (
      res.status === 503 &&
      (json?.code === "ADMIN_NOT_CONFIGURED" || json?.code === "ADMIN_PERMISSION_DENIED")
    ) {
      return { fallback: true };
    }

    // Qualquer erro de negócio, RBAC, validação ou conflito vindo do servidor deve ser propagado imediatamente!
    throw new SchedulingServiceError(json?.error || `Erro HTTP ${res.status}`, res.status, json);
  } catch (err: any) {
    if (err instanceof SchedulingServiceError) throw err;
    // Erro de rede -> fallback offline/client transaction
    return { fallback: true };
  }
}

export async function resolveOrCreateClient(
  input: NonNullable<CreateScheduleInput["newClient"]>,
  clients: Client[],
  operator: ScheduleOperatorContext
): Promise<{ client: Client; created: boolean }> {
  const existing = findDuplicateClient(
    { phone: input.phone, nif: input.nif, email: input.email },
    clients
  );
  if (existing) {
    return { client: existing, created: false };
  }

  const nowIso = new Date().toISOString();
  const sanitizedPhone = sanitizePhoneForStorage(input.phone);
  const sanitizedWhatsapp = sanitizePhoneForStorage(input.whatsapp || input.phone);
  const phoneDigits = normalizePhoneDigits(sanitizedPhone);
  const newClientPayload = cleanUndefined({
    name: input.name.trim(),
    phone: sanitizedPhone,
    phoneNormalized: phoneDigits,
    whatsapp: sanitizedWhatsapp,
    email: (input.email || "").trim(),
    nif: (input.nif || "999999999").trim(),
    clientType: input.clientType || "singular",
    responsibleName: (input.responsibleName || "").trim().slice(0, 120) || undefined,
    province: input.province || "Luanda",
    municipality: input.municipality || "",
    neighborhood: input.neighborhood || "Geral",
    address: input.address || "",
    companyId: operator.companyId || "amatec",
    branchId: operator.branchId || null,
    createdAt: nowIso,
  });

  const docRef = await addDoc(collection(db, "clients"), newClientPayload);
  return {
    client: { id: docRef.id, ...(newClientPayload as any) },
    created: true,
  };
}

export async function checkAvailabilityWithSuggestions(
  params: {
    scheduledDate: string;
    durationMinutes: number;
    technicianIds: string[];
    excludeScheduleId?: string | null;
  },
  context: SchedulingDataContext
) {
  const endIso = computeEndIso(params.scheduledDate, params.durationMinutes);

  const backend = await callSchedulingBackend("/api/schedules/check-availability", "POST", {
    scheduledDate: params.scheduledDate,
    durationMinutes: params.durationMinutes,
    endDate: endIso,
    technicianIds: params.technicianIds,
    excludeScheduleId: params.excludeScheduleId || null,
  });

  if (!backend.fallback && backend.data) {
    return backend.data;
  }

  const availability = checkScheduleAvailability({
    technicianIds: params.technicianIds,
    startIso: params.scheduledDate,
    endIso,
    excludeScheduleId: params.excludeScheduleId || null,
    schedules: context.schedules,
    leaveRequests: context.leaveRequests,
    workBlocks: context.workBlocks,
    employees: context.employees,
    serviceOrders: context.serviceOrders,
  });

  const suggestions = suggestAlternativeSlotsAndTechnicians({
    requestedStartIso: params.scheduledDate,
    durationMinutes: params.durationMinutes,
    technicianIds: params.technicianIds,
    excludeScheduleId: params.excludeScheduleId || null,
    schedules: context.schedules,
    leaveRequests: context.leaveRequests,
    workBlocks: context.workBlocks,
    employees: context.employees,
    serviceOrders: context.serviceOrders,
  });

  return {
    ...availability,
    ...suggestions,
  };
}

export async function createScheduleUnified(
  input: CreateScheduleInput,
  operator: ScheduleOperatorContext,
  context: SchedulingDataContext
): Promise<ServiceSchedule> {
  if (!canPerformAction(operator.role, "create_schedule")) {
    throw new SchedulingServiceError("Não tem permissão para criar agendamentos.", 403);
  }
  if (input.priority === "urgente" && !canPerformAction(operator.role, "set_urgent_schedule_priority")) {
    throw new SchedulingServiceError("Apenas Administração ou Gerência pode definir prioridade Urgente.", 403);
  }

  const scheduledDateIso =
    input.scheduledDate ||
    (input.datePart && input.timePart ? combineLuandaDateAndTime(input.datePart, input.timePart) : "");
  if (!scheduledDateIso || isNaN(Date.parse(scheduledDateIso))) {
    throw new SchedulingServiceError("Data e hora previstas inválidas.", 400);
  }

  const durationMinutes = Math.max(15, Number(input.durationMinutes || 90));
  const endDateIso =
    input.endDate && !isNaN(Date.parse(input.endDate))
      ? input.endDate
      : computeEndIso(scheduledDateIso, durationMinutes);

  // Deduplicate/create client locally first if newClient passed without clientId so clientId is deterministic
  let effectiveClientId = input.clientId;
  let clientRecord = context.clients.find((c) => c.id === effectiveClientId);
  if (!effectiveClientId && input.newClient) {
    const res = await resolveOrCreateClient(input.newClient, context.clients, operator);
    effectiveClientId = res.client.id;
    clientRecord = res.client;
  }
  if (!effectiveClientId || !clientRecord) {
    throw new SchedulingServiceError("Selecione ou registe um cliente válido.", 400);
  }

  // Hydrate real employees
  const rawTeam = input.team || [];
  const rawIds = Array.from(
    new Set(
      [
        ...(input.technicianIds || []),
        ...rawTeam.map((m) => m.id),
        input.technicianId,
      ].filter(Boolean) as string[]
    )
  );

  const hydratedTeam: ScheduleTeamMember[] = rawIds.map((id, idx) => {
    const emp = context.employees.find((e) => e.id === id);
    if (!emp) {
      throw new SchedulingServiceError("Técnico selecionado não encontrado no cadastro de funcionários.", 404);
    }
    const existingMember = rawTeam.find((m) => m.id === id);
    const isResp = existingMember?.isResponsible === true || (rawTeam.every((m) => !m.isResponsible) && idx === 0);
    return {
      id: emp.id,
      name: emp.name,
      role: existingMember?.role || (isResp ? "Técnico Responsável" : "Técnico Auxiliar"),
      percentage: Number(existingMember?.percentage ?? (idx === 0 ? 100 : 0)),
      photoUrl: emp.photoUrl || undefined,
      specialty: emp.specialty || emp.specialties?.join(", ") || emp.role,
      isResponsible: isResp,
      assignmentRole: isResp ? "responsavel" : "membro",
    };
  });

  const payload = {
    ...input,
    clientId: effectiveClientId,
    scheduledDate: scheduledDateIso,
    endDate: endDateIso,
    durationMinutes,
    team: hydratedTeam,
    technicianIds: hydratedTeam.map((m) => m.id),
    technicianId: hydratedTeam.find((m) => m.isResponsible)?.id || hydratedTeam[0]?.id,
  };

  // 1. Tentar criação autoritativa via API do servidor
  const backend = await callSchedulingBackend("/api/schedules", "POST", payload);
  if (!backend.fallback && backend.data?.schedule) {
    return backend.data.schedule as ServiceSchedule;
  }

  // 2. Fallback transacional atómico no Firestore (mesma lógica de locks e contadores)
  const teamSummary = buildScheduleTeamSummary(hydratedTeam);
  const avail = checkScheduleAvailability({
    technicianIds: teamSummary.technicianIds,
    startIso: scheduledDateIso,
    endIso: endDateIso,
    schedules: context.schedules,
    leaveRequests: context.leaveRequests,
    workBlocks: context.workBlocks,
    employees: context.employees,
    serviceOrders: context.serviceOrders,
  });

  if (!avail.ok) {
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
    throw new SchedulingServiceError(
      "Conflito de horário ou ausência detetada para a equipa selecionada.",
      409,
      { conflicts: avail.conflicts, ...suggestions, limitations: avail.limitations }
    );
  }

  const requestedStatus = normalizeScheduleStatus(input.status);
  const initialStatus: ScheduleLifecycleStatus =
    requestedStatus === "rascunho"
      ? "rascunho"
      : teamSummary.technicianIds.length > 0 && input.technicianAssignmentStatus === "confirmed"
        ? "tecnico_atribuido"
        : requestedStatus === "confirmado"
          ? "confirmado"
          : "pending";

  const companyId = operator.companyId || (clientRecord as any).companyId || "amatec";
  const slotKeys =
    initialStatus !== "rascunho" && teamSummary.technicianIds.length > 0
      ? computeSlotLockKeys(companyId, teamSummary.technicianIds, scheduledDateIso, endDateIso)
      : [];

  const year = new Date().getFullYear();
  const counterRef = doc(db, "counters", `schedules_${year}`);
  const schedRef = doc(collection(db, "serviceSchedules"));
  const nowIso = new Date().toISOString();

  const created = await runTransaction(db, async (tx) => {
    for (const key of slotKeys) {
      const lockRef = doc(db, "schedule_slot_locks", key);
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists() && lockSnap.data()?.scheduleId !== schedRef.id) {
        throw new SchedulingServiceError("Conflito simultâneo: este técnico já possui agendamento neste horário.", 409);
      }
    }

    const counterSnap = await tx.get(counterRef);
    const nextSeq = counterSnap.exists() ? Number(counterSnap.data()?.lastSeq || 0) + 1 : 1;
    tx.set(counterRef, { lastSeq: nextSeq });

    const scheduleNumber = generateScheduleCode(nextSeq, year);
    const deviceLabel =
      input.device?.trim() ||
      [input.equipmentType, input.equipmentBrand, input.equipmentModel].filter(Boolean).join(" ").trim() ||
      input.desiredService ||
      input.serviceType ||
      "Serviço Técnico";

    const docPayload = cleanUndefined({
      scheduleNumber,
      osNumber: input.serviceOrderNumber || scheduleNumber,
      clientId: effectiveClientId,
      clientName: clientRecord!.name,
      clientPhone: clientRecord!.phone || clientRecord!.whatsapp || "",
      clientAltPhone: clientRecord!.whatsapp || "",
      clientEmail: clientRecord!.email || "",
      origin: input.origin || "agendamentos",
      createdByUid: operator.uid,
      createdByName: operator.name || operator.email || "Operador",
      locationType: input.locationType,
      serviceCategory: input.serviceCategory || "Assistência Técnica",
      serviceType: input.serviceType || "reparacao",
      desiredService: input.desiredService || input.serviceType,
      equipmentType: input.equipmentType || "",
      equipmentBrand: input.equipmentBrand || "",
      equipmentModel: input.equipmentModel || "",
      equipmentSerial: input.equipmentSerial || "",
      device: deviceLabel,
      defect: input.defect.trim(),
      priority: input.priority || "normal",
      photos: (input.photos || []).slice(0, 6),
      observations: (input.observations || "").trim(),
      specialInstructions: (input.specialInstructions || "").trim(),
      scheduledDate: scheduledDateIso,
      endDate: endDateIso,
      durationMinutes,
      timezone: COMPANY_TIMEZONE,
      location: input.location || input.addressDetails?.fullAddress || clientRecord!.address || "Instalações Ama Tec",
      addressDetails: input.addressDetails || {
        fullAddress: clientRecord!.address || "",
        neighborhood: clientRecord!.neighborhood || "",
        municipality: (clientRecord as any).municipality || "",
        province: clientRecord!.province || "Luanda",
      },
      technicianId: teamSummary.technicianId,
      technicianName: teamSummary.technicianName,
      technicianIds: teamSummary.technicianIds,
      technicianNames: teamSummary.technicianNames,
      team: hydratedTeam,
      technicianAssignmentStatus:
        hydratedTeam.length > 0 && input.technicianAssignmentStatus === "confirmed" ? "confirmed" : "provisional",
      status: initialStatus,
      statusHistory: [
        buildStatusHistoryEntry({
          fromStatus: null,
          toStatus: initialStatus,
          changedByUid: operator.uid,
          changedByName: operator.name || operator.email || "Operador",
          changedByRole: operator.role,
          reason: "Agendamento criado",
          timestamp: nowIso,
        }),
      ],
      serviceOrderId: input.serviceOrderId || null,
      serviceOrderNumber: input.serviceOrderNumber || null,
      originBookingId: input.originBookingId || null,
      slotLockKeys: slotKeys,
      rescheduledCount: 0,
      companyId,
      branchId: operator.branchId || null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    tx.set(schedRef, docPayload);

    for (const key of slotKeys) {
      tx.set(doc(db, "schedule_slot_locks", key), {
        scheduleId: schedRef.id,
        scheduleNumber,
        companyId,
        createdAt: nowIso,
      });
    }

    if (input.serviceOrderId) {
      tx.update(doc(db, "serviceOrders", input.serviceOrderId), {
        linkedScheduleId: schedRef.id,
        linkedScheduleNumber: scheduleNumber,
        scheduledDate: scheduledDateIso,
        updatedAt: nowIso,
      });
    }

    tx.set(doc(collection(db, "audit_logs")), {
      action: "CREATE_SCHEDULE",
      module: "schedules",
      userId: operator.uid,
      userName: operator.name || operator.email || "Operador",
      companyId,
      details: {
        scheduleId: schedRef.id,
        scheduleNumber,
        clientId: effectiveClientId,
        origin: input.origin,
      },
      timestamp: nowIso,
      createdAt: nowIso,
    });

    return { id: schedRef.id, ...(docPayload as any) } as ServiceSchedule;
  });

  await dispatchScheduleNotification({
    idempotencyKey: `sched_created_${created.id}`,
    scheduleId: created.id,
    scheduleNumber: created.scheduleNumber,
    eventType: "schedule_created",
    title: `Novo Agendamento ${created.scheduleNumber}`,
    message: `${created.clientName} agendado para ${created.scheduledDate.slice(0, 16).replace("T", " ")} (${created.device}).`,
    targetRoles: ["admin", "gerente", "atendente"],
    targetUserIds: created.technicianIds || [],
    clientId: created.clientId,
    clientName: created.clientName,
    recipientEmail: created.clientEmail,
    recipientPhone: created.clientPhone,
    channels: input.channels || ["in_app"],
    companyId,
  }).catch(() => null);

  return created;
}

export async function updateScheduleUnified(
  scheduleId: string,
  updates: Partial<ServiceSchedule> & { reason?: string },
  operator: ScheduleOperatorContext,
  context: SchedulingDataContext
): Promise<ServiceSchedule> {
  const existing = context.schedules.find((s) => s.id === scheduleId);
  if (!existing) {
    throw new SchedulingServiceError("Agendamento não encontrado.", 404);
  }

  const backend = await callSchedulingBackend(`/api/schedules/${scheduleId}`, "PATCH", updates as any);
  if (!backend.fallback && backend.data?.schedule) {
    return backend.data.schedule as ServiceSchedule;
  }

  // Fallback cliente com validação RBAC & transações atómicas
  const isAssignedTech = Boolean(
    existing.technicianId === operator.uid ||
      existing.technicianIds?.includes(operator.uid) ||
      existing.team?.some((m) => m.id === operator.uid)
  );
  const canEditGeneral = canPerformAction(operator.role, "edit_schedule");
  const canTechUpdate = operator.role === "tecnico" && canPerformAction(operator.role, "update_own_schedule_status") && isAssignedTech;

  if (!canEditGeneral && !canTechUpdate) {
    throw new SchedulingServiceError("Sem permissão para editar este agendamento.", 403);
  }

  const isReschedule =
    Boolean(updates.scheduledDate && updates.scheduledDate !== existing.scheduledDate) ||
    Boolean(updates.durationMinutes && Number(updates.durationMinutes) !== Number(existing.durationMinutes || 90));

  if (isReschedule && !String(updates.reason || "").trim()) {
    throw new SchedulingServiceError("Informe o motivo do reagendamento.", 400);
  }

  const targetStatus = updates.status ? normalizeScheduleStatus(updates.status) : normalizeScheduleStatus(existing.status);
  if (updates.status && targetStatus !== normalizeScheduleStatus(existing.status)) {
    const tr = canTransitionScheduleStatus(existing.status, targetStatus, operator.role, isAssignedTech);
    if (!tr.allowed) {
      throw new SchedulingServiceError(tr.reason || "Transição de estado inválida.", 400);
    }
  }

  const nextTeam = updates.team ?? existing.team ?? [];
  const teamSummary = buildScheduleTeamSummary(nextTeam);
  const nextStart = updates.scheduledDate || existing.scheduledDate;
  const nextDuration = Number(updates.durationMinutes || existing.durationMinutes || 90);
  const nextEnd = updates.endDate || computeEndIso(nextStart, nextDuration);
  const effectiveStatus: ScheduleLifecycleStatus =
    isReschedule && !updates.status ? "reagendado" : targetStatus;
  const isActive = effectiveStatus !== "cancelled" && effectiveStatus !== "cancelado" && effectiveStatus !== "rascunho";

  if (isActive && (isReschedule || teamSummary.technicianIds.length > 0)) {
    const avail = checkScheduleAvailability({
      technicianIds: teamSummary.technicianIds,
      startIso: nextStart,
      endIso: nextEnd,
      excludeScheduleId: scheduleId,
      schedules: context.schedules,
      leaveRequests: context.leaveRequests,
      workBlocks: context.workBlocks,
      employees: context.employees,
      serviceOrders: context.serviceOrders,
    });
    if (!avail.ok) {
      const suggestions = suggestAlternativeSlotsAndTechnicians({
        requestedStartIso: nextStart,
        durationMinutes: nextDuration,
        technicianIds: teamSummary.technicianIds,
        excludeScheduleId: scheduleId,
        schedules: context.schedules,
        leaveRequests: context.leaveRequests,
        workBlocks: context.workBlocks,
        employees: context.employees,
        serviceOrders: context.serviceOrders,
      });
      throw new SchedulingServiceError("Conflito de horário/disponibilidade.", 409, {
        conflicts: avail.conflicts,
        ...suggestions,
      });
    }
  }

  const oldLockKeys = Array.isArray((existing as any).slotLockKeys) ? ((existing as any).slotLockKeys as string[]) : [];
  const newLockKeys =
    isActive && teamSummary.technicianIds.length > 0
      ? computeSlotLockKeys(existing.companyId || operator.companyId || "amatec", teamSummary.technicianIds, nextStart, nextEnd)
      : [];
  const nowIso = new Date().toISOString();

  const historyEntry = buildStatusHistoryEntry({
    fromStatus: existing.status,
    toStatus: effectiveStatus,
    changedByUid: operator.uid,
    changedByName: operator.name || operator.email || "Operador",
    changedByRole: operator.role,
    reason: updates.reason || (isReschedule ? "Reagendamento" : undefined),
    timestamp: nowIso,
  });

  const merged = await runTransaction(db, async (tx) => {
    const toAcquire = newLockKeys.filter((k) => !oldLockKeys.includes(k));
    const toRelease = oldLockKeys.filter((k) => !newLockKeys.includes(k));

    for (const k of toAcquire) {
      const lockSnap = await tx.get(doc(db, "schedule_slot_locks", k));
      if (lockSnap.exists() && lockSnap.data()?.scheduleId !== scheduleId) {
        throw new SchedulingServiceError("Horário reservado simultaneamente por outro agendamento.", 409);
      }
    }
    for (const k of toRelease) {
      tx.delete(doc(db, "schedule_slot_locks", k));
    }
    for (const k of toAcquire) {
      tx.set(doc(db, "schedule_slot_locks", k), {
        scheduleId,
        scheduleNumber: existing.scheduleNumber || existing.osNumber || scheduleId,
        companyId: existing.companyId || operator.companyId || "amatec",
        createdAt: nowIso,
      });
    }

    const patch = cleanUndefined({
      ...updates,
      scheduledDate: nextStart,
      endDate: nextEnd,
      durationMinutes: nextDuration,
      status: effectiveStatus,
      technicianId: teamSummary.technicianId,
      technicianName: teamSummary.technicianName,
      technicianIds: teamSummary.technicianIds,
      technicianNames: teamSummary.technicianNames,
      team: nextTeam,
      slotLockKeys: newLockKeys,
      rescheduledCount: isReschedule ? Number(existing.rescheduledCount || 0) + 1 : existing.rescheduledCount || 0,
      lastRescheduledAt: isReschedule ? nowIso : existing.lastRescheduledAt,
      lastRescheduledReason: isReschedule ? updates.reason : existing.lastRescheduledReason,
      statusHistory: [...(existing.statusHistory || []), historyEntry],
      updatedAt: nowIso,
    });
    delete patch.reason;

    tx.update(doc(db, "serviceSchedules", scheduleId), patch);
    return { ...existing, ...patch } as ServiceSchedule;
  });

  await dispatchScheduleNotification({
    idempotencyKey: `sched_upd_${scheduleId}_${effectiveStatus}_${nowIso.slice(0, 16)}`,
    scheduleId,
    scheduleNumber: merged.scheduleNumber || merged.osNumber,
    eventType: isReschedule ? "schedule_rescheduled" : effectiveStatus === "concluido" ? "schedule_completed" : "schedule_status_changed",
    title: isReschedule
      ? `Agendamento Reagendado (${merged.scheduleNumber || merged.osNumber})`
      : `Estado Atualizado (${merged.scheduleNumber || merged.osNumber})`,
    message: isReschedule
      ? `Agendamento de ${merged.clientName} reagendado para ${nextStart.slice(0, 16).replace("T", " ")}.`
      : `Estado alterado para ${effectiveStatus}.`,
    targetRoles: ["admin", "gerente", "atendente"],
    targetUserIds: teamSummary.technicianIds,
    clientId: merged.clientId,
    clientName: merged.clientName,
    companyId: merged.companyId,
  }).catch(() => null);

  return merged;
}

export async function cancelScheduleUnified(
  scheduleId: string,
  reason: string,
  operator: ScheduleOperatorContext,
  existing?: ServiceSchedule
): Promise<ServiceSchedule> {
  if (!canPerformAction(operator.role, "cancel_schedule")) {
    throw new SchedulingServiceError("Não tem permissão para cancelar agendamentos.", 403);
  }
  const cleanReason = String(reason || "").trim();
  if (!cleanReason) {
    throw new SchedulingServiceError("O motivo do cancelamento é obrigatório.", 400);
  }

  const backend = await callSchedulingBackend(`/api/schedules/${scheduleId}/cancel`, "POST", {
    reason: cleanReason,
  });
  if (!backend.fallback && backend.data?.schedule) {
    return backend.data.schedule as ServiceSchedule;
  }

  const nowIso = new Date().toISOString();
  const schedRef = doc(db, "serviceSchedules", scheduleId);
  const cancelled = await runTransaction(db, async (tx) => {
    const snap = await tx.get(schedRef);
    const data = (snap.exists() ? { id: snap.id, ...snap.data() } : existing) as ServiceSchedule | undefined;
    if (!data) throw new SchedulingServiceError("Agendamento não encontrado.", 404);

    const oldLocks = Array.isArray((data as any).slotLockKeys) ? ((data as any).slotLockKeys as string[]) : [];
    for (const k of oldLocks) {
      tx.delete(doc(db, "schedule_slot_locks", k));
    }

    const historyEntry = buildStatusHistoryEntry({
      fromStatus: data.status,
      toStatus: "cancelled",
      changedByUid: operator.uid,
      changedByName: operator.name || operator.email || "Operador",
      changedByRole: operator.role,
      reason: cleanReason,
      timestamp: nowIso,
    });

    const patch = {
      status: "cancelled" as const,
      cancellationReason: cleanReason,
      cancelledAt: nowIso,
      cancelledBy: operator.name || operator.email || "Operador",
      cancelledByUid: operator.uid,
      slotLockKeys: [],
      statusHistory: [...(data.statusHistory || []), historyEntry],
      updatedAt: nowIso,
    };
    tx.update(schedRef, patch);
    return { ...data, ...patch } as ServiceSchedule;
  });

  await dispatchScheduleNotification({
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
    companyId: cancelled.companyId,
  }).catch(() => null);

  return cancelled;
}

export async function convertScheduleToOSUnified(
  schedule: ServiceSchedule,
  operator: ScheduleOperatorContext
): Promise<{ alreadyExisted: boolean; serviceOrderId: string; serviceOrderNumber: string }> {
  if (!canPerformAction(operator.role, "convert_schedule_to_os")) {
    throw new SchedulingServiceError("Sem permissão para converter agendamentos em OS.", 403);
  }

  if (schedule.serviceOrderId) {
    return {
      alreadyExisted: true,
      serviceOrderId: schedule.serviceOrderId,
      serviceOrderNumber: schedule.serviceOrderNumber || schedule.osNumber || schedule.serviceOrderId,
    };
  }

  const backend = await callSchedulingBackend(`/api/schedules/${schedule.id}/convert-to-os`, "POST", {});
  if (!backend.fallback && backend.data) {
    return {
      alreadyExisted: Boolean(backend.data.alreadyExisted),
      serviceOrderId: backend.data.serviceOrderId,
      serviceOrderNumber: backend.data.serviceOrderNumber,
    };
  }

  const nowIso = new Date().toISOString();
  const year = new Date().getFullYear();
  const osCounterRef = doc(db, "counters", `os_${year}`);
  const schedRef = doc(db, "serviceSchedules", schedule.id);

  return runTransaction(db, async (tx) => {
    const schedSnap = await tx.get(schedRef);
    if (!schedSnap.exists()) throw new SchedulingServiceError("Agendamento não encontrado.", 404);
    const liveSched = { id: schedSnap.id, ...schedSnap.data() } as ServiceSchedule;

    if (liveSched.serviceOrderId) {
      return {
        alreadyExisted: true,
        serviceOrderId: liveSched.serviceOrderId,
        serviceOrderNumber: liveSched.serviceOrderNumber || liveSched.osNumber || liveSched.serviceOrderId,
      };
    }

    const counterSnap = await tx.get(osCounterRef);
    const nextSeq = counterSnap.exists() ? Number(counterSnap.data()?.lastSeq || 0) + 1 : 1;
    tx.set(osCounterRef, { lastSeq: nextSeq });

    const osNumber = `OS-${year}/${String(nextSeq).padStart(4, "0")}`;
    const eqRef = doc(collection(db, "equipment"));
    const osRef = doc(collection(db, "serviceOrders"));

    tx.set(eqRef, {
      clientId: liveSched.clientId,
      type: liveSched.equipmentType || liveSched.device || "Equipamento",
      brand: liveSched.equipmentBrand || "N/A",
      model: liveSched.equipmentModel || liveSched.device || "Geral",
      serialNumber: liveSched.equipmentSerial || "",
      condition: "Agendado",
      accessories: "",
      companyId: liveSched.companyId || operator.companyId || "amatec",
      createdAt: nowIso,
    });

    tx.set(osRef, {
      osNumber,
      scheduleId: liveSched.id,
      scheduleNumber: liveSched.scheduleNumber || liveSched.osNumber || null,
      secureToken: liveSched.secureToken || null,
      accessCode: liveSched.accessCode || null,
      clientId: liveSched.clientId,
      clientName: liveSched.clientName,
      clientPhone: liveSched.clientPhone || "",
      equipmentId: eqRef.id,
      equipmentType: liveSched.equipmentType || liveSched.device || "Equipamento",
      brand: liveSched.equipmentBrand || "",
      model: liveSched.equipmentModel || "",
      serialNumber: liveSched.equipmentSerial || "",
      equipmentCondition: "agendado",
      reportedDefect: liveSched.defect || "Diagnóstico técnico",
      observations: liveSched.observations || "",
      status: "aberto",
      priority: liveSched.priority === "urgente" || liveSched.priority === "alta" ? "alta" : "normal",
      technicianId: liveSched.technicianId || null,
      technician: liveSched.technicianName || "",
      team: liveSched.team || [],
      budget: 0,
      companyId: liveSched.companyId || operator.companyId || "amatec",
      branchId: liveSched.branchId || operator.branchId || null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    const historyEntry = buildStatusHistoryEntry({
      fromStatus: liveSched.status,
      toStatus: "converted",
      changedByUid: operator.uid,
      changedByName: operator.name || operator.email || "Operador",
      changedByRole: operator.role,
      reason: `Convertido na Ordem de Serviço ${osNumber}`,
      timestamp: nowIso,
    });

    tx.update(schedRef, {
      status: "converted",
      serviceOrderId: osRef.id,
      serviceOrderNumber: osNumber,
      osNumber,
      statusHistory: [...(liveSched.statusHistory || []), historyEntry],
      updatedAt: nowIso,
    });

    return {
      alreadyExisted: false,
      serviceOrderId: osRef.id,
      serviceOrderNumber: osNumber,
    };
  });
}

export async function reviewPortalChangeRequest(
  schedule: ServiceSchedule,
  requestType: "reschedule" | "cancel",
  decision: "approved" | "rejected",
  operator: ScheduleOperatorContext,
  context: SchedulingDataContext,
  reviewNotes?: string
) {
  if (!canPerformAction(operator.role, "edit_schedule")) {
    throw new SchedulingServiceError("Sem permissão para validar pedidos de alteração.", 403);
  }

  const nowIso = new Date().toISOString();
  if (requestType === "cancel" && decision === "approved") {
    const cancelled = await cancelScheduleUnified(
      schedule.id,
      reviewNotes || schedule.cancelRequest?.reason || "Pedido de cancelamento do cliente aprovado.",
      operator,
      schedule
    );
    await updateDoc(doc(db, "serviceSchedules", schedule.id), {
      cancelRequest: {
        ...schedule.cancelRequest,
        status: "approved",
        reviewedByUid: operator.uid,
        reviewedByName: operator.name || operator.email || "Gestor",
        reviewedAt: nowIso,
        reviewNotes: reviewNotes || "",
      },
    });
    return cancelled;
  }

  if (requestType === "reschedule" && decision === "approved" && schedule.rescheduleRequest?.requestedDate) {
    const timeStr = schedule.rescheduleRequest.requestedTime || "09:00";
    const newIso = combineLuandaDateAndTime(schedule.rescheduleRequest.requestedDate, timeStr);
    const updated = await updateScheduleUnified(
      schedule.id,
      {
        scheduledDate: newIso,
        status: "reagendado",
        reason: reviewNotes || `Reagendamento solicitado pelo cliente: ${schedule.rescheduleRequest.reason}`,
        rescheduleRequest: {
          ...schedule.rescheduleRequest,
          status: "approved",
          reviewedByUid: operator.uid,
          reviewedByName: operator.name || operator.email || "Gestor",
          reviewedAt: nowIso,
          reviewNotes: reviewNotes || "",
        },
      },
      operator,
      context
    );
    return updated;
  }

  // Rejected
  const fieldKey = requestType === "reschedule" ? "rescheduleRequest" : "cancelRequest";
  const currentReq = requestType === "reschedule" ? schedule.rescheduleRequest : schedule.cancelRequest;
  return updateScheduleUnified(
    schedule.id,
    {
      [fieldKey]: {
        ...currentReq,
        status: "rejected",
        reviewedByUid: operator.uid,
        reviewedByName: operator.name || operator.email || "Gestor",
        reviewedAt: nowIso,
        reviewNotes: reviewNotes || "Pedido recusado pela gestão.",
      },
      reason: `Pedido de ${requestType === "reschedule" ? "reagendamento" : "cancelamento"} recusado: ${reviewNotes || "Sem observação"}`,
    } as any,
    operator,
    context
  );
}

export async function saveServiceTypeConfig(
  config: ScheduleServiceTypeConfig,
  companyId = "amatec"
) {
  const ref = doc(db, "schedule_service_types", config.id);
  await setDoc(
    ref,
    cleanUndefined({
      ...config,
      companyId,
      updatedAt: new Date().toISOString(),
    }),
    { merge: true }
  );
}

export async function saveWorkBlock(
  block: Omit<TechnicianWorkBlock, "id"> & { id?: string },
  companyId = "amatec"
) {
  const payload = cleanUndefined({
    ...block,
    companyId,
    createdAt: block.createdAt || new Date().toISOString(),
  });
  if (block.id) {
    await setDoc(doc(db, "schedule_blocks", block.id), payload, { merge: true });
    return block.id;
  }
  const ref = await addDoc(collection(db, "schedule_blocks"), payload);
  return ref.id;
}

export async function deleteWorkBlock(id: string) {
  await deleteDoc(doc(db, "schedule_blocks", id));
}
