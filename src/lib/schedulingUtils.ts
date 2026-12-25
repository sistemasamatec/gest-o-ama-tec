import {
  Client,
  CompanyInfo,
  Employee,
  LeaveRequest,
  ScheduleLifecycleStatus,
  ScheduleLocationType,
  ScheduleOrigin,
  ScheduleServiceTypeConfig,
  ScheduleStatusHistoryEntry,
  ScheduleTeamMember,
  ServiceOrder,
  ServiceSchedule,
  TechnicianWorkBlock,
} from "../types";

export const COMPANY_TIMEZONE = "Africa/Luanda"; // GMT+1 (UTC+01:00)
export const LUANDA_OFFSET_MS = 60 * 60 * 1000;

export const DEFAULT_SERVICE_TYPE_CONFIGS: ScheduleServiceTypeConfig[] = [
  {
    id: "diagnostico",
    name: "Diagnóstico / Avaliação",
    category: "Diagnóstico",
    defaultDurationMinutes: 60,
    allowDurationOverride: true,
    active: true,
  },
  {
    id: "reparacao",
    name: "Reparação Técnica",
    category: "Reparação",
    defaultDurationMinutes: 90,
    allowDurationOverride: true,
    active: true,
  },
  {
    id: "domicilio",
    name: "Assistência ao Domicílio",
    category: "Assistência Externa",
    defaultDurationMinutes: 120,
    allowDurationOverride: true,
    active: true,
  },
  {
    id: "instalacao",
    name: "Instalação / Configuração",
    category: "Instalação",
    defaultDurationMinutes: 120,
    allowDurationOverride: true,
    active: true,
  },
  {
    id: "manutencao_preventiva",
    name: "Manutenção Preventiva",
    category: "Manutenção",
    defaultDurationMinutes: 90,
    allowDurationOverride: true,
    active: true,
  },
  {
    id: "recolha_entrega",
    name: "Recolha / Entrega",
    category: "Logística Técnica",
    defaultDurationMinutes: 45,
    allowDurationOverride: true,
    active: true,
  },
  {
    id: "consultoria_empresarial",
    name: "Atendimento Empresarial",
    category: "Empresarial",
    defaultDurationMinutes: 120,
    allowDurationOverride: true,
    active: true,
  },
];

export const LOCATION_TYPE_LABELS: Record<ScheduleLocationType, string> = {
  domicilio: "Ao Domicílio",
  instalacoes_amatec: "Nas Instalações da Ama Tec",
  instalacoes_cliente: "Nas Instalações do Cliente Empresarial",
  recolha_entrega: "Recolha / Entrega",
};

export const ORIGIN_LABELS: Record<ScheduleOrigin, string> = {
  agendamentos: "Módulo Agendamentos",
  clientes: "Registo de Cliente",
  ordem_servico: "Ordem de Serviço",
  atendente: "Atendente / Receção",
  portal_cliente: "Portal do Cliente",
  bookings: "Pedidos do Site",
};

export const SCHEDULE_STATUS_META: Record<
  string,
  {
    label: string;
    portalLabel: string;
    badgeClass: string;
    colorHex: string;
    isActive: boolean;
    isTerminal: boolean;
  }
> = {
  rascunho: {
    label: "Rascunho",
    portalLabel: "Pendente de confirmação",
    badgeClass: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    colorHex: "#64748b",
    isActive: false,
    isTerminal: false,
  },
  pending: {
    label: "Pendente de confirmação",
    portalLabel: "Pendente de confirmação",
    badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    colorHex: "#f59e0b",
    isActive: true,
    isTerminal: false,
  },
  pendente_confirmacao: {
    label: "Pendente de confirmação",
    portalLabel: "Pendente de confirmação",
    badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    colorHex: "#f59e0b",
    isActive: true,
    isTerminal: false,
  },
  confirmado: {
    label: "Confirmado",
    portalLabel: "Confirmado",
    badgeClass: "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
    colorHex: "#2563eb",
    isActive: true,
    isTerminal: false,
  },
  tecnico_atribuido: {
    label: "Técnico atribuído",
    portalLabel: "Técnico atribuído",
    badgeClass: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300",
    colorHex: "#4f46e5",
    isActive: true,
    isTerminal: false,
  },
  em_deslocacao: {
    label: "Em deslocação",
    portalLabel: "Técnico em deslocação",
    badgeClass: "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
    colorHex: "#0284c7",
    isActive: true,
    isTerminal: false,
  },
  em_atendimento: {
    label: "Em atendimento",
    portalLabel: "Em atendimento técnico",
    badgeClass: "bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300",
    colorHex: "#7c3aed",
    isActive: true,
    isTerminal: false,
  },
  concluido: {
    label: "Concluído",
    portalLabel: "Concluído",
    badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    colorHex: "#059669",
    isActive: false,
    isTerminal: true,
  },
  converted: {
    label: "Concluído / OS Gerada",
    portalLabel: "Convertido em Ordem de Serviço",
    badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    colorHex: "#059669",
    isActive: false,
    isTerminal: true,
  },
  reagendado: {
    label: "Reagendado",
    portalLabel: "Reagendado",
    badgeClass: "bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300",
    colorHex: "#0891b2",
    isActive: true,
    isTerminal: false,
  },
  cancelled: {
    label: "Cancelado",
    portalLabel: "Cancelado",
    badgeClass: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
    colorHex: "#e11d48",
    isActive: false,
    isTerminal: true,
  },
  cancelado: {
    label: "Cancelado",
    portalLabel: "Cancelado",
    badgeClass: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
    colorHex: "#e11d48",
    isActive: false,
    isTerminal: true,
  },
  cliente_ausente: {
    label: "Cliente ausente",
    portalLabel: "Cliente ausente",
    badgeClass: "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300",
    colorHex: "#ea580c",
    isActive: false,
    isTerminal: false,
  },
};

export function normalizeScheduleStatus(status?: string | null): ScheduleLifecycleStatus {
  const s = String(status || "pending").trim().toLowerCase();
  if (s === "pendente") return "pending";
  if (s === "cancelado") return "cancelled";
  if (s in SCHEDULE_STATUS_META) {
    return s as ScheduleLifecycleStatus;
  }
  return "pending";
}

export function getScheduleStatusMeta(status?: string | null) {
  const key = normalizeScheduleStatus(status);
  return SCHEDULE_STATUS_META[key] || SCHEDULE_STATUS_META.pending;
}

export function getScheduleStatusLabel(status?: string | null, forPortal = false): string {
  const meta = getScheduleStatusMeta(status);
  return forPortal ? meta.portalLabel : meta.label;
}

export function isScheduleCancelledStatus(status?: string | null): boolean {
  const s = String(status || "").trim().toLowerCase();
  return s === "cancelled" || s === "cancelado";
}

export function isScheduleCompletedStatus(status?: string | null): boolean {
  const s = String(status || "").trim().toLowerCase();
  return s === "concluido" || s === "converted";
}

export function isScheduleActiveBlockingStatus(status?: string | null): boolean {
  const s = String(status || "").trim().toLowerCase();
  return !["rascunho", "cancelled", "cancelado", "concluido", "converted", "cliente_ausente"].includes(s);
}

export function isSchedulePendingConfirmation(status?: string | null): boolean {
  const s = String(status || "").trim().toLowerCase();
  return s === "rascunho" || s === "pending" || s === "pendente" || s === "pendente_confirmacao";
}

const VALID_TRANSITIONS: Record<string, string[]> = {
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
    "cancelado",
  ],
  tecnico_atribuido: [
    "em_deslocacao",
    "em_atendimento",
    "concluido",
    "converted",
    "reagendado",
    "cliente_ausente",
    "cancelled",
    "cancelado",
  ],
  reagendado: [
    "confirmado",
    "tecnico_atribuido",
    "em_deslocacao",
    "em_atendimento",
    "reagendado",
    "cancelled",
    "cancelado",
  ],
  em_deslocacao: ["em_atendimento", "concluido", "cliente_ausente", "reagendado", "cancelled", "cancelado"],
  em_atendimento: ["concluido", "converted", "cliente_ausente", "reagendado", "cancelled", "cancelado"],
  cliente_ausente: ["reagendado", "confirmado", "cancelled", "cancelado"],
  concluido: ["converted"],
  converted: [],
  cancelled: ["reagendado"],
  cancelado: ["reagendado"],
};

const TECHNICIAN_ALLOWED_TARGETS = new Set([
  "em_deslocacao",
  "em_atendimento",
  "concluido",
  "cliente_ausente",
]);

export function canTransitionScheduleStatus(
  currentStatus: string | undefined | null,
  nextStatus: string,
  userRole?: string,
  isAssignedTechnician = false
): { allowed: boolean; reason?: string } {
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
      reason: `Transição de '${getScheduleStatusLabel(curr)}' para '${getScheduleStatusLabel(next)}' não é permitida.`,
    };
  }

  if (role === "tecnico") {
    if (!isAssignedTechnician) {
      return {
        allowed: false,
        reason: "O técnico apenas pode atualizar estados de agendamentos em que esteja atribuído.",
      };
    }
    if (!TECHNICIAN_ALLOWED_TARGETS.has(next)) {
      return {
        allowed: false,
        reason: "O perfil Técnico não tem permissão administrativa para esta transição de estado.",
      };
    }
  }

  if ((curr === "cancelled" || curr === "cancelado") && next === "reagendado") {
    if (!["admin", "gerente", "gestor"].includes(role)) {
      return {
        allowed: false,
        reason: "Apenas gestão ou administradores podem reabrir um agendamento cancelado.",
      };
    }
  }

  return { allowed: true };
}

export function getAllowedNextStatuses(
  currentStatus: string | undefined | null,
  userRole?: string,
  isAssignedTechnician = false
): ScheduleLifecycleStatus[] {
  const curr = normalizeScheduleStatus(currentStatus);
  const targets = VALID_TRANSITIONS[curr] || [];
  return targets.filter(
    (t) => canTransitionScheduleStatus(curr, t, userRole, isAssignedTechnician).allowed
  ) as ScheduleLifecycleStatus[];
}

export function buildStatusHistoryEntry(params: {
  fromStatus?: string | null;
  toStatus: string;
  changedByUid: string;
  changedByName: string;
  changedByRole?: string;
  reason?: string;
  notes?: string;
  changedAt?: string;
  timestamp?: string;
}): ScheduleStatusHistoryEntry {
  const ts = params.changedAt || params.timestamp || new Date().toISOString();
  return {
    ...(params.fromStatus !== undefined ? { fromStatus: params.fromStatus } : {}),
    toStatus: params.toStatus,
    changedAt: ts,
    timestamp: ts,
    changedByUid: params.changedByUid,
    changedByName: params.changedByName || "Sistema",
    ...(params.changedByRole ? { changedByRole: params.changedByRole } : {}),
    ...(params.reason ? { reason: params.reason } : {}),
    ...(params.notes ? { notes: params.notes } : {}),
  };
}

export function getDefaultDurationForServiceType(
  serviceType?: string,
  configs: ScheduleServiceTypeConfig[] = DEFAULT_SERVICE_TYPE_CONFIGS
): number {
  if (!serviceType) return 60;
  const normalized = serviceType.trim().toLowerCase();
  const matched = configs.find(
    (c) =>
      c.id.toLowerCase() === normalized ||
      c.name.trim().toLowerCase() === normalized ||
      normalized.includes(c.name.trim().toLowerCase().split(" ")[0])
  );
  return matched ? matched.defaultDurationMinutes : 60;
}

/**
 * Combina data (YYYY-MM-DD) e hora (HH:mm) no fuso de Angola (+01:00) e devolve ISO UTC consistente.
 */
export function combineLuandaDateAndTime(dateStr: string, timeStr = "09:00"): string {
  const cleanDate = (dateStr || "").trim().slice(0, 10);
  const cleanTime = /^\d{2}:\d{2}$/.test((timeStr || "").trim())
    ? timeStr.trim()
    : "09:00";
  const parsed = new Date(`${cleanDate}T${cleanTime}:00+01:00`);
  if (isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

export function computeEndIso(startIso: string, durationMinutes = 60): string {
  const startMs = Date.parse(startIso);
  const safeDuration = Math.max(15, Number(durationMinutes) || 60);
  if (isNaN(startMs)) {
    return new Date(Date.now() + safeDuration * 60000).toISOString();
  }
  return new Date(startMs + safeDuration * 60000).toISOString();
}

export function getLuandaDateParts(iso: string): {
  dateKey: string;
  timeStr: string;
  minutesOfDay: number;
} {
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
    minutesOfDay: hours * 60 + mins,
  };
}

export function formatLuandaDate(iso?: string): string {
  if (!iso) return "---";
  const ms = Date.parse(iso);
  if (isNaN(ms)) return iso;
  try {
    return new Intl.DateTimeFormat("pt-PT", {
      timeZone: COMPANY_TIMEZONE,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(ms));
  } catch {
    return getLuandaDateParts(iso).dateKey;
  }
}

export function formatLuandaTime(iso?: string): string {
  if (!iso) return "--:--";
  const ms = Date.parse(iso);
  if (isNaN(ms)) return "--:--";
  return getLuandaDateParts(iso).timeStr;
}

export function extractLuandaDateAndTime(iso?: string): {
  date: string;
  time: string;
  datePart: string;
  timePart: string;
  dateKey: string;
  timeStr: string;
  minutesOfDay: number;
} {
  const parts = getLuandaDateParts(iso || new Date().toISOString());
  return {
    date: parts.dateKey,
    time: parts.timeStr,
    datePart: parts.dateKey,
    timePart: parts.timeStr,
    dateKey: parts.dateKey,
    timeStr: parts.timeStr,
    minutesOfDay: parts.minutesOfDay,
  };
}

export function getInitials(name?: string): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function normalizePhoneDigitsForDedup(phone?: string): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("244") && digits.length > 9) {
    return digits.slice(3);
  }
  return digits;
}

export const normalizePhoneDigits = normalizePhoneDigitsForDedup;

export function findDuplicateClient(
  arg1: Client[] | { phone?: string; whatsapp?: string; nif?: string; email?: string },
  arg2: Client[] | { phone?: string; whatsapp?: string; nif?: string; email?: string }
): Client | null {
  const clients = Array.isArray(arg1) ? arg1 : (Array.isArray(arg2) ? arg2 : []);
  const candidate = Array.isArray(arg1) ? (arg2 as any) : (arg1 as any);
  const targetPhone = normalizePhoneDigitsForDedup(candidate?.phone || candidate?.whatsapp);
  const targetWhatsapp = normalizePhoneDigitsForDedup(candidate?.whatsapp || candidate?.phone);
  const targetNif = String(candidate?.nif || "").trim().toUpperCase();
  const targetEmail = String(candidate?.email || "").trim().toLowerCase();

  for (const c of clients) {
    if (targetNif && c.nif && c.nif.trim().toUpperCase() === targetNif) {
      return c;
    }
    if (targetEmail && c.email && c.email.trim().toLowerCase() === targetEmail) {
      return c;
    }
    const cPhone = normalizePhoneDigitsForDedup(c.phone);
    const cWhatsapp = normalizePhoneDigitsForDedup(c.whatsapp);
    if (targetPhone && targetPhone.length >= 6) {
      if (
        (cPhone && (cPhone === targetPhone || cPhone.endsWith(targetPhone.slice(-9)))) ||
        (cWhatsapp && (cWhatsapp === targetPhone || cWhatsapp.endsWith(targetPhone.slice(-9))))
      ) {
        return c;
      }
    }
    if (targetWhatsapp && targetWhatsapp.length >= 6) {
      if (
        (cPhone && cPhone === targetWhatsapp) ||
        (cWhatsapp && cWhatsapp === targetWhatsapp)
      ) {
        return c;
      }
    }
  }
  return null;
}

export function isEligibleTechnicianEmployee(emp: Employee): boolean {
  if (!emp) return false;
  if (emp.status === "inactive") return false;
  return true;
}

export function buildScheduleTeamSummary(
  team: ScheduleTeamMember[] = [],
  fallbackTechnicianId?: string,
  employees: Employee[] = []
): {
  team: ScheduleTeamMember[];
  technicianId?: string;
  technicianName?: string;
  technicianIds: string[];
  technicianNames: string[];
} {
  const empById = new Map(employees.map((e) => [e.id, e]));
  const empByName = new Map(
    employees.map((e) => [String(e.name || "").trim().toLowerCase(), e])
  );

  const normalizedTeam: ScheduleTeamMember[] = [];
  const seenIds = new Set<string>();

  for (const raw of team) {
    const emp =
      (raw.id ? empById.get(raw.id) : undefined) ||
      (raw.name ? empByName.get(raw.name.trim().toLowerCase()) : undefined);
    const resolvedId = raw.id || emp?.id;
    const resolvedName = (raw.name || emp?.name || "").trim();
    if (!resolvedName && !resolvedId) continue;

    const dedupKey = resolvedId || resolvedName.toLowerCase();
    if (seenIds.has(dedupKey)) continue;
    seenIds.add(dedupKey);

    normalizedTeam.push({
      id: resolvedId,
      name: resolvedName,
      role: raw.role || emp?.function || emp?.role || "Técnico",
      specialty: raw.specialty || emp?.specialty || emp?.specialties?.join(", ") || emp?.function || emp?.department || undefined,
      percentage: Number.isFinite(Number(raw.percentage)) ? Number(raw.percentage) : 100,
      photoUrl: emp?.photoUrl || raw.photoUrl || undefined,
      isResponsible: Boolean(raw.isResponsible),
      assignmentRole: raw.assignmentRole || (raw.isResponsible ? "responsavel" : "membro"),
    });
  }

  if (normalizedTeam.length === 0 && fallbackTechnicianId) {
    const emp = empById.get(fallbackTechnicianId);
    if (emp) {
      normalizedTeam.push({
        id: emp.id,
        name: emp.name,
        role: emp.function || emp.role || "Técnico Responsável",
        specialty: emp.specialty || emp.specialties?.join(", ") || emp.function || emp.department || undefined,
        percentage: 100,
        photoUrl: emp.photoUrl || undefined,
        isResponsible: true,
        assignmentRole: "responsavel",
      });
    }
  }

  // Ensure exactly one responsible technician when there is at least one member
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
  const technicianIds = normalizedTeam
    .map((m) => m.id)
    .filter((id): id is string => Boolean(id));
  const technicianNames = normalizedTeam
    .map((m) => m.name)
    .filter((n): n is string => Boolean(n));

  return {
    team: normalizedTeam,
    technicianId: responsible?.id || fallbackTechnicianId,
    technicianName: responsible?.name || technicianNames[0] || undefined,
    technicianIds,
    technicianNames,
  };
}

export interface SanitizedPortalTechnician {
  name: string;
  role: string;
  specialty?: string;
  photoUrl?: string | null;
  initials: string;
  isResponsible: boolean;
}

export interface SanitizedPortalScheduleView {
  id: string;
  scheduleNumber?: string;
  osNumber?: string;
  status: ScheduleLifecycleStatus;
  statusLabel: string;
  isPendingConfirmation: boolean;
  scheduledDate: string;
  endDate?: string;
  durationMinutes: number;
  timezone: string;
  serviceType?: string;
  locationType?: ScheduleLocationType;
  location?: string;
  arrivalInstructions?: string;
  device: string;
  defect: string;
  observations: string;
  technicianConfirmed: boolean;
  technicianAssignmentMessage: string;
  assignedTechnicians: SanitizedPortalTechnician[];
  history: { statusLabel: string; changedAt: string; reason?: string }[];
  companyContact: {
    name: string;
    phone: string;
    email: string;
    address: string;
  };
  canRequestChange: boolean;
  rescheduleRequest?: ServiceSchedule["rescheduleRequest"];
  cancelRequest?: ServiceSchedule["cancelRequest"];
}

export function buildSanitizedPortalScheduleView(
  schedule: ServiceSchedule,
  employees: Employee[] = [],
  companyInfo?: Partial<CompanyInfo> | null
): SanitizedPortalScheduleView {
  const empById = new Map(employees.map((e) => [e.id, e]));
  const normalizedStatus = normalizeScheduleStatus(schedule.status);
  const isPending = isSchedulePendingConfirmation(normalizedStatus);
  const isTechConfirmed =
    !isPending &&
    schedule.technicianAssignmentStatus === "confirmed" &&
    ((schedule.team && schedule.team.length > 0) || Boolean(schedule.technicianId));

  const assignedTechnicians: SanitizedPortalTechnician[] = isTechConfirmed
    ? buildScheduleTeamSummary(schedule.team || [], schedule.technicianId, employees).team.map(
        (m) => {
          const realEmp = m.id ? empById.get(m.id) : undefined;
          return {
            name: realEmp?.name || m.name,
            role: realEmp?.function || m.role || "Técnico Especialista",
            specialty: realEmp?.department || m.specialty,
            photoUrl: realEmp?.photoUrl || m.photoUrl || null,
            initials: getInitials(realEmp?.name || m.name),
            isResponsible: Boolean(m.isResponsible),
          };
        }
      )
    : [];

  const durationMinutes =
    schedule.durationMinutes ||
    (schedule.endDate
      ? Math.max(
          15,
          Math.round(
            (Date.parse(schedule.endDate) - Date.parse(schedule.scheduledDate)) / 60000
          )
        )
      : getDefaultDurationForServiceType(schedule.serviceType));

  const history = (schedule.statusHistory || []).map((entry) => ({
    statusLabel: getScheduleStatusLabel(entry.toStatus, true),
    changedAt: entry.changedAt,
    ...(entry.reason ? { reason: entry.reason } : {}),
  }));

  const isTerminal =
    isScheduleCancelledStatus(normalizedStatus) || isScheduleCompletedStatus(normalizedStatus);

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
    location:
      schedule.addressDetails?.address ||
      schedule.address ||
      schedule.location ||
      "A confirmar",
    arrivalInstructions: schedule.addressDetails?.arrivalInstructions,
    device: schedule.device,
    defect: schedule.defect,
    observations: schedule.observations || "",
    technicianConfirmed: isTechConfirmed,
    technicianAssignmentMessage: isPending
      ? "Pendente de confirmação"
      : isTechConfirmed
        ? assignedTechnicians.length > 1
          ? "Equipa técnica confirmada"
          : "Técnico confirmado"
        : "Atribuição técnica provisória — aguardando confirmação operacional",
    assignedTechnicians,
    history,
    companyContact: {
      name: companyInfo?.name || "Ama Tec",
      phone: companyInfo?.phone || "+244 922 018 397",
      email: companyInfo?.email || "amatec.electronica@gmail.com",
      address: companyInfo?.address || "Luanda, Angola",
    },
    canRequestChange: !isTerminal,
    rescheduleRequest: schedule.rescheduleRequest || null,
    cancelRequest: schedule.cancelRequest || null,
  };
}

export function computeSlotLockKeys(
  companyIdOrTechIds: string | string[],
  techIdsOrStartIso: string[] | string,
  startOrEndIso: string,
  maybeEndIso?: string
): string[] {
  const companyId = Array.isArray(companyIdOrTechIds) ? "amatec" : companyIdOrTechIds;
  const technicianIds = Array.isArray(companyIdOrTechIds)
    ? companyIdOrTechIds
    : (Array.isArray(techIdsOrStartIso) ? techIdsOrStartIso : []);
  const startIso = Array.isArray(companyIdOrTechIds)
    ? (techIdsOrStartIso as string)
    : startOrEndIso;
  const endIso = Array.isArray(companyIdOrTechIds)
    ? startOrEndIso
    : (maybeEndIso || computeEndIso(startIso, 60));

  const startMs = Date.parse(startIso);
  const endMs = Date.parse(endIso);
  if (isNaN(startMs) || isNaN(endMs) || endMs <= startMs || technicianIds.length === 0) {
    return [];
  }

  const slotMs = 30 * 60 * 1000;
  const firstBucket = Math.floor(startMs / slotMs) * slotMs;
  const keys: string[] = [];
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

export interface AvailabilityConflict {
  technicianId: string;
  technicianName: string;
  type: "schedule_overlap" | "leave" | "work_block" | "employee_status" | "service_order_overlap";
  referenceId: string;
  title: string;
  startIso: string;
  endIso: string;
  details: string;
  reason?: string;
}

export interface TechnicianAvailabilitySummary {
  technicianId: string;
  technicianName: string;
  available: boolean;
  statusLabel: string;
  conflicts: AvailabilityConflict[];
}

export interface AvailabilityCheckResult {
  available: boolean;
  ok: boolean;
  conflicts: AvailabilityConflict[];
  warnings: string[];
  limitations: string[];
  requiresAuthorizedValidation: boolean;
  perTechnician: Record<string, TechnicianAvailabilitySummary>;
}

export interface CheckScheduleAvailabilityInput {
  startIso: string;
  endIso: string;
  technicianIds: string[];
  excludeScheduleId?: string | null;
  schedules: ServiceSchedule[];
  employees: Employee[];
  leaveRequests?: LeaveRequest[];
  serviceOrders?: ServiceOrder[];
  workBlocks?: TechnicianWorkBlock[];
}

export function getScheduleAssignedTechIds(schedule: ServiceSchedule): string[] {
  const ids = new Set<string>();
  if (schedule.technicianId) ids.add(schedule.technicianId);
  if (Array.isArray(schedule.technicianIds)) {
    schedule.technicianIds.forEach((id) => id && ids.add(id));
  }
  if (Array.isArray(schedule.team)) {
    schedule.team.forEach((m) => m.id && ids.add(m.id));
  }
  return Array.from(ids);
}

export function checkScheduleAvailability(
  input: CheckScheduleAvailabilityInput
): AvailabilityCheckResult {
  const {
    startIso,
    endIso,
    technicianIds,
    excludeScheduleId,
    schedules,
    employees,
    leaveRequests = [],
    serviceOrders = [],
    workBlocks = [],
  } = input;

  const targetStart = Date.parse(startIso);
  const targetEnd = Date.parse(endIso);
  const conflicts: AvailabilityConflict[] = [];
  const warnings: string[] = [];
  const limitations: string[] = [];
  const perTechnician: Record<string, TechnicianAvailabilitySummary> = {};

  if (isNaN(targetStart) || isNaN(targetEnd) || targetEnd <= targetStart) {
    return {
      available: false,
      ok: false,
      conflicts: [],
      warnings: ["Intervalo horário inválido para verificação de disponibilidade."],
      limitations: [],
      requiresAuthorizedValidation: true,
      perTechnician: {},
    };
  }

  const empMap = new Map(employees.map((e) => [e.id, e]));
  const uniqueTechIds = Array.from(new Set(technicianIds.filter(Boolean)));

  if (uniqueTechIds.length === 0) {
    limitations.push(
      "Nenhum técnico atribuído ainda. O agendamento ficará pendente de atribuição técnica."
    );
  }

  const hasExplicitWorkScheduleData = workBlocks.length > 0 || leaveRequests.length > 0;
  if (!hasExplicitWorkScheduleData) {
    limitations.push(
      "Escala horária individual / blocos de folga não registados no módulo; validação baseada nos agendamentos ativos e estado do colaborador."
    );
  }

  for (const techId of uniqueTechIds) {
    const emp = empMap.get(techId);
    const techName = emp?.name || `Técnico ${techId}`;
    const techConflicts: AvailabilityConflict[] = [];

    if (!emp) {
      techConflicts.push({
        technicianId: techId,
        technicianName: techName,
        type: "employee_status",
        referenceId: techId,
        title: "Técnico não encontrado na base de colaboradores",
        startIso,
        endIso,
        details: "Registo de colaborador inexistente.",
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
        details: "Técnico encontra-se com estado inativo no RH.",
      });
    } else if (emp.status === "on_leave") {
      techConflicts.push({
        technicianId: techId,
        technicianName: techName,
        type: "employee_status",
        referenceId: techId,
        title: "Colaborador ausente / em licença",
        startIso,
        endIso,
        details: "Estado atual no RH: Em licença / ausência.",
      });
    }

    // 1. Overlapping serviceSchedules
    for (const s of schedules) {
      if (excludeScheduleId && s.id === excludeScheduleId) continue;
      if (!isScheduleActiveBlockingStatus(s.status)) continue;
      const assignedIds = getScheduleAssignedTechIds(s);
      if (!assignedIds.includes(techId)) continue;

      const sStart = Date.parse(s.scheduledDate);
      if (isNaN(sStart)) continue;
      const sEnd = s.endDate
        ? Date.parse(s.endDate)
        : sStart + (s.durationMinutes || getDefaultDurationForServiceType(s.serviceType)) * 60000;

      if (sStart < targetEnd && sEnd > targetStart) {
        techConflicts.push({
          technicianId: techId,
          technicianName: techName,
          type: "schedule_overlap",
          referenceId: s.id,
          title: `Agendamento ${s.scheduleNumber || s.osNumber || s.id} (${s.clientName})`,
          startIso: s.scheduledDate,
          endIso: new Date(sEnd).toISOString(),
          details: `${formatLuandaTime(s.scheduledDate)}–${formatLuandaTime(
            new Date(sEnd).toISOString()
          )} • ${s.device}`,
        });
      }
    }

    // 2. Leave Requests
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
          title: `Pedido de ausência (${leave.type})`,
          startIso: leave.startDate,
          endIso: leave.endDate,
          details: `De ${leave.startDate} até ${leave.endDate} (${
            lStatus === "approved" ? "Aprovado" : "Pendente"
          })`,
        });
      }
    }

    // 3. Explicit Work Blocks
    for (const block of workBlocks) {
      const blockTechId = block.technicianId || block.employeeId;
      if (blockTechId !== techId) continue;
      const bStart = Date.parse(block.startDate);
      const bEnd = Date.parse(block.endDate);
      if (isNaN(bStart) || isNaN(bEnd)) continue;
      if (bStart < targetEnd && bEnd > targetStart) {
        const msg = block.reason || "Período bloqueado na agenda.";
        techConflicts.push({
          technicianId: techId,
          technicianName: techName,
          type: "work_block",
          referenceId: block.id,
          title: `Bloqueio (${block.type})`,
          startIso: block.startDate,
          endIso: block.endDate,
          details: msg,
          reason: msg,
        });
      }
    }

    // 4. Scheduled Field Service Orders (when OS has explicit scheduled visit timestamps)
    for (const os of serviceOrders) {
      const osVisitStart = (os as any).scheduledVisitAt || (os as any).scheduledDate;
      if (!osVisitStart) continue;
      if (
        ["entrega", "entregue", "concluido", "irreparavel", "sem_reparacao"].includes(
          String(os.status || "").toLowerCase()
        )
      ) {
        continue;
      }
      const assignedToOs =
        os.technician === techId ||
        os.technician === techName ||
        os.team?.some((m) => m.id === techId || m.name === techName);
      if (!assignedToOs) continue;

      const oStart = Date.parse(osVisitStart);
      if (isNaN(oStart)) continue;
      const oEnd = oStart + 60 * 60000;
      if (oStart < targetEnd && oEnd > targetStart) {
        const msg = `${os.clientName} — ${os.equipmentType}`;
        techConflicts.push({
          technicianId: techId,
          technicianName: techName,
          type: "service_order_overlap",
          referenceId: os.id,
          title: `Visita OS ${os.osNumber || os.id}`,
          startIso: osVisitStart,
          endIso: new Date(oEnd).toISOString(),
          details: msg,
          reason: msg,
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
      statusLabel:
        techConflicts.length === 0
          ? "Disponível"
          : techConflicts[0].title,
      conflicts: techConflicts,
    };
  }

  return {
    available: conflicts.length === 0,
    ok: conflicts.length === 0,
    conflicts,
    warnings,
    limitations,
    requiresAuthorizedValidation: limitations.length > 0 && conflicts.length === 0,
    perTechnician,
  };
}

export interface AlternativeSlotSuggestion {
  startIso: string;
  endIso: string;
  dateKey: string;
  timeLabel: string;
}

export interface AlternativeSuggestions {
  alternativeSlots: AlternativeSlotSuggestion[];
  suggestedSlots: AlternativeSlotSuggestion[];
  availableTechnicians: Employee[];
  suggestedTechnicians: Employee[];
}

export function suggestAlternativeSlotsAndTechnicians(
  input: Omit<CheckScheduleAvailabilityInput, "startIso" | "endIso"> & {
    startIso?: string;
    endIso?: string;
    requestedStartIso?: string;
    durationMinutes?: number;
    maxSlots?: number;
  }
): AlternativeSuggestions {
  const baseStartIso = input.startIso || input.requestedStartIso || new Date().toISOString();
  const safeDuration = Math.max(15, Number(input.durationMinutes || 60));
  const baseEndIso = input.endIso || computeEndIso(baseStartIso, safeDuration);
  const { technicianIds, employees, maxSlots = 5 } = input;
  const startMs = Date.parse(baseStartIso);
  const endMs = Date.parse(baseEndIso);
  const durationMs = !isNaN(startMs) && !isNaN(endMs) && endMs > startMs ? endMs - startMs : safeDuration * 60000;

  const alternativeSlots: AlternativeSlotSuggestion[] = [];

  if (!isNaN(startMs) && technicianIds.length > 0) {
    const offsetsMinutes = [30, 60, 90, 120, 180, 240];
    for (const offset of offsetsMinutes) {
      if (alternativeSlots.length >= maxSlots) break;
      const candStart = new Date(startMs + offset * 60000);
      const parts = getLuandaDateParts(candStart.toISOString());
      if (parts.minutesOfDay < 8 * 60 || parts.minutesOfDay > 18 * 60) continue;
      const candEnd = new Date(candStart.getTime() + durationMs);
      const res = checkScheduleAvailability({
        ...input,
        startIso: candStart.toISOString(),
        endIso: candEnd.toISOString(),
      });
      if (res.available) {
        alternativeSlots.push({
          startIso: candStart.toISOString(),
          endIso: candEnd.toISOString(),
          dateKey: parts.dateKey,
          timeLabel: `${parts.dateKey} às ${parts.timeStr}`,
        });
      }
    }

    // Also try next business day 09:00 and 11:00 Luanda time if still needed
    if (alternativeSlots.length < maxSlots) {
      const nextDay = new Date(startMs + 24 * 60 * 60000);
      const nextDateKey = getLuandaDateParts(nextDay.toISOString()).dateKey;
      for (const tStr of ["09:00", "11:00", "14:00"]) {
        if (alternativeSlots.length >= maxSlots) break;
        const candStartIso = combineLuandaDateAndTime(nextDateKey, tStr);
        const candEndIso = computeEndIso(candStartIso, Math.round(durationMs / 60000));
        const res = checkScheduleAvailability({
          ...input,
          startIso: candStartIso,
          endIso: candEndIso,
        });
        if (res.available) {
          alternativeSlots.push({
            startIso: candStartIso,
            endIso: candEndIso,
            dateKey: nextDateKey,
            timeLabel: `${nextDateKey} às ${tStr}`,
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
      technicianIds: [emp.id],
    });
    return res.available;
  });

  return {
    alternativeSlots,
    suggestedSlots: alternativeSlots,
    availableTechnicians,
    suggestedTechnicians: availableTechnicians,
  };
}

export function generateScheduleCode(
  seqOrExisting: number | Pick<ServiceSchedule, "scheduleNumber" | "osNumber">[] = [],
  year = new Date().getFullYear()
): string {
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
