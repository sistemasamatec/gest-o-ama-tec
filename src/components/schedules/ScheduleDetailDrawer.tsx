import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  FileText,
  History,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Trash2,
  User,
  Wrench,
  X,
} from "lucide-react";
import type {
  Client,
  Employee,
  LeaveRequest,
  ScheduleLifecycleStatus,
  ServiceOrder,
  ServiceSchedule,
  TechnicianWorkBlock,
} from "../../types";
import {
  COMPANY_TIMEZONE,
  LOCATION_TYPE_LABELS,
  ORIGIN_LABELS,
  checkScheduleAvailability,
  combineLuandaDateAndTime,
  computeEndIso,
  extractLuandaDateAndTime,
  getAllowedNextStatuses,
  getInitials,
  getScheduleStatusMeta,
  suggestAlternativeSlotsAndTechnicians,
} from "../../lib/schedulingUtils";
import {
  type ScheduleOperatorContext,
  type SchedulingDataContext,
  cancelScheduleUnified,
  convertScheduleToOSUnified,
  reviewPortalChangeRequest,
  updateScheduleUnified,
} from "../../services/schedulingService";
import { dispatchScheduleNotification } from "../../services/notificationService";
import { canPerformAction } from "../../utils/rbac";

interface ScheduleDetailDrawerProps {
  schedule: ServiceSchedule | null;
  onClose: () => void;
  operator: ScheduleOperatorContext;
  employees: Employee[];
  clients: Client[];
  schedules: ServiceSchedule[];
  leaveRequests: LeaveRequest[];
  workBlocks: TechnicianWorkBlock[];
  serviceOrders: ServiceOrder[];
  onEdit?: (schedule: ServiceSchedule) => void;
  onSyncGoogleCalendar?: (schedule: ServiceSchedule) => void;
  syncingGoogle?: boolean;
  onOpenOS?: (osId: string) => void;
  onScheduleUpdated?: (updated: ServiceSchedule) => void;
  showToast?: (message: string, type?: "success" | "error" | "warning" | "info") => void;
}

export function ScheduleDetailDrawer({
  schedule,
  onClose,
  operator,
  employees,
  clients,
  schedules,
  leaveRequests,
  workBlocks,
  serviceOrders,
  onEdit,
  onSyncGoogleCalendar,
  syncingGoogle = false,
  onOpenOS,
  onScheduleUpdated,
  showToast,
}: ScheduleDetailDrawerProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showRescheduleBox, setShowRescheduleBox] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("09:00");
  const [rescheduleDuration, setRescheduleDuration] = useState(90);
  const [rescheduleReason, setRescheduleReason] = useState("");

  const [showCancelBox, setShowCancelBox] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const [reviewNotes, setReviewNotes] = useState("");

  const dataContext: SchedulingDataContext = useMemo(
    () => ({
      clients,
      employees,
      schedules,
      leaveRequests,
      workBlocks,
      serviceOrders,
    }),
    [clients, employees, schedules, leaveRequests, workBlocks, serviceOrders]
  );

  const rescheduleStartIso = useMemo(() => {
    if (!rescheduleDate || !rescheduleTime) return "";
    return combineLuandaDateAndTime(rescheduleDate, rescheduleTime);
  }, [rescheduleDate, rescheduleTime]);

  const rescheduleAvailability = useMemo(() => {
    if (!schedule || !showRescheduleBox || !rescheduleStartIso) return null;
    const endIso = computeEndIso(rescheduleStartIso, rescheduleDuration);
    const techIds = schedule.technicianIds || (schedule.technicianId ? [schedule.technicianId] : []);
    const check = checkScheduleAvailability({
      technicianIds: techIds,
      startIso: rescheduleStartIso,
      endIso,
      excludeScheduleId: schedule.id,
      schedules,
      leaveRequests,
      workBlocks,
      employees,
      serviceOrders,
    });
    const sug = !check.ok
      ? suggestAlternativeSlotsAndTechnicians({
          requestedStartIso: rescheduleStartIso,
          durationMinutes: rescheduleDuration,
          technicianIds: techIds,
          excludeScheduleId: schedule.id,
          schedules,
          leaveRequests,
          workBlocks,
          employees,
          serviceOrders,
        })
      : { suggestedSlots: [], suggestedTechnicians: [] };
    return { ...check, ...sug };
  }, [schedule, showRescheduleBox, rescheduleStartIso, rescheduleDuration, schedules, leaveRequests, workBlocks, employees, serviceOrders]);

  const hydratedTeam = useMemo(() => {
    if (!schedule) return [];
    if (schedule.team && schedule.team.length > 0) {
      return schedule.team.map((m) => {
        const realEmp = employees.find((e) => e.id === m.id);
        return {
          ...m,
          name: realEmp?.name || m.name,
          photoUrl: realEmp?.photoUrl || m.photoUrl,
          specialty: realEmp?.specialty || m.specialty || realEmp?.role,
        };
      });
    }
    if (schedule.technicianId) {
      const realEmp = employees.find((e) => e.id === schedule.technicianId);
      if (realEmp) {
        return [
          {
            id: realEmp.id,
            name: realEmp.name,
            role: "Técnico Responsável",
            percentage: 100,
            photoUrl: realEmp.photoUrl,
            specialty: realEmp.specialty || realEmp.role,
            isResponsible: true,
          },
        ];
      }
    }
    return [];
  }, [schedule, employees]);

  if (!schedule) return null;

  const linkedClient = clients.find((c) => c.id === schedule.clientId);

  const statusMeta = getScheduleStatusMeta(schedule.status);
  const luandaDT = extractLuandaDateAndTime(schedule.scheduledDate || schedule.createdAt);
  const endLuandaDT = schedule.endDate ? extractLuandaDateAndTime(schedule.endDate) : null;

  const isAssignedTech = Boolean(
    schedule.technicianId === operator.uid ||
      schedule.technicianIds?.includes(operator.uid) ||
      schedule.team?.some((m) => m.id === operator.uid)
  );
  const canEdit = canPerformAction(operator.role, "edit_schedule");
  const canCancel = canPerformAction(operator.role, "cancel_schedule");
  const canConvertOS = canPerformAction(operator.role, "convert_schedule_to_os");
  const canTransition =
    canEdit || (operator.role === "tecnico" && canPerformAction(operator.role, "update_own_schedule_status") && isAssignedTech);

  const allowedNextStatuses = canTransition
    ? getAllowedNextStatuses(schedule.status, operator.role, isAssignedTech).filter((st) => st !== "cancelled")
    : [];

  const handleStatusTransition = async (next: ScheduleLifecycleStatus) => {
    setBusyAction(`status_${next}`);
    try {
      const updated = await updateScheduleUnified(
        schedule.id,
        { status: next, reason: `Estado alterado para ${getScheduleStatusMeta(next).label}` },
        operator,
        dataContext
      );
      showToast?.(`Estado atualizado para "${getScheduleStatusMeta(next).label}".`, "success");
      onScheduleUpdated?.(updated);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao atualizar estado.", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const openReschedulePanel = () => {
    setRescheduleDate(luandaDT.date);
    setRescheduleTime(luandaDT.time);
    setRescheduleDuration(schedule.durationMinutes || 90);
    setRescheduleReason("");
    setShowCancelBox(false);
    setShowRescheduleBox(true);
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleReason.trim()) {
      showToast?.("Indique o motivo do reagendamento.", "warning");
      return;
    }
    if (rescheduleAvailability && !rescheduleAvailability.ok) {
      showToast?.("Existe conflito de horário. Escolha uma alternativa disponível.", "error");
      return;
    }
    setBusyAction("reschedule");
    try {
      const updated = await updateScheduleUnified(
        schedule.id,
        {
          scheduledDate: rescheduleStartIso,
          endDate: computeEndIso(rescheduleStartIso, rescheduleDuration),
          durationMinutes: rescheduleDuration,
          status: "reagendado",
          reason: rescheduleReason.trim(),
        },
        operator,
        dataContext
      );
      showToast?.("Agendamento reagendado com sucesso.", "success");
      setShowRescheduleBox(false);
      onScheduleUpdated?.(updated);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao reagendar.", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) {
      showToast?.("Indique o motivo do cancelamento.", "warning");
      return;
    }
    setBusyAction("cancel");
    try {
      const updated = await cancelScheduleUnified(schedule.id, cancelReason.trim(), operator, schedule);
      showToast?.("Agendamento cancelado e horários libertados.", "success");
      setShowCancelBox(false);
      onScheduleUpdated?.(updated);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao cancelar agendamento.", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleConvertOS = async () => {
    if (schedule.serviceOrderId) {
      onOpenOS?.(schedule.serviceOrderId);
      onClose();
      return;
    }
    setBusyAction("convert");
    try {
      const result = await convertScheduleToOSUnified(schedule, operator);
      showToast?.(
        result.alreadyExisted
          ? `Ordem de Serviço ${result.serviceOrderNumber} já estava vinculada.`
          : `Ordem de Serviço ${result.serviceOrderNumber} criada com sucesso!`,
        "success"
      );
      onOpenOS?.(result.serviceOrderId);
      onClose();
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao gerar Ordem de Serviço.", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendReminder = async () => {
    setBusyAction("reminder");
    try {
      const res = await dispatchScheduleNotification({
        idempotencyKey: `reminder_${schedule.id}_${luandaDT.date}`,
        scheduleId: schedule.id,
        scheduleNumber: schedule.scheduleNumber || schedule.osNumber,
        eventType: "schedule_reminder",
        title: `Lembrete de Atendimento — ${schedule.scheduleNumber || schedule.osNumber}`,
        message: `Lembramos o agendamento de ${schedule.clientName} para ${luandaDT.date} às ${luandaDT.time} (${schedule.device}).`,
        targetRoles: ["admin", "gerente", "atendente"],
        targetUserIds: schedule.technicianIds || [],
        clientId: schedule.clientId,
        clientName: schedule.clientName,
        recipientEmail: schedule.clientEmail,
        recipientPhone: schedule.clientPhone,
        channels: ["in_app", "email", "whatsapp"],
        companyId: schedule.companyId,
      });

      const waStatus = res.channelResults?.whatsapp?.status;
      const emailStatus = res.channelResults?.email?.status;
      if (waStatus === "not_configured" || emailStatus === "not_configured") {
        showToast?.(
          "Lembrete registado no sistema. Canais externos (Email/WhatsApp) requerem chaves configuradas no servidor.",
          "info"
        );
      } else {
        showToast?.(
          res.alreadyDispatched ? "Lembrete já enviado anteriormente (idempotente)." : "Lembrete enviado com sucesso!",
          "success"
        );
      }
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao enviar lembrete.", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handlePortalDecision = async (type: "reschedule" | "cancel", decision: "approved" | "rejected") => {
    setBusyAction(`portal_${type}_${decision}`);
    try {
      const updated = await reviewPortalChangeRequest(
        schedule,
        type,
        decision,
        operator,
        dataContext,
        reviewNotes.trim() || undefined
      );
      showToast?.(
        decision === "approved" ? "Pedido do cliente aprovado e aplicado." : "Pedido do cliente recusado.",
        "success"
      );
      onScheduleUpdated?.(updated);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao processar pedido do portal.", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const hasPendingReschedule = schedule.rescheduleRequest?.status === "pending";
  const hasPendingCancel = schedule.cancelRequest?.status === "pending";

  return (
    <div className="fixed inset-0 z-[10000] bg-slate-950/65 backdrop-blur-sm flex items-center justify-end p-0 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border-l sm:border border-slate-200 dark:border-slate-800 sm:rounded-3xl shadow-2xl w-full max-w-xl h-full sm:h-auto sm:max-h-[94vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusMeta.badgeClass}`}>
                {statusMeta.label}
              </span>
              <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300">
                {schedule.scheduleNumber || schedule.osNumber || schedule.id}
              </span>
              {schedule.origin && (
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  • {ORIGIN_LABELS[schedule.origin] || schedule.origin}
                </span>
              )}
            </div>
            <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
              {schedule.clientName}
            </h3>
            {linkedClient?.responsibleName && (
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                Responsável: {linkedClient.responsibleName}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Fechar detalhes"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Pending Portal Requests */}
          {(hasPendingReschedule || hasPendingCancel) && canEdit && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-3">
              <p className="text-xs font-black uppercase text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <Bell size={14} /> Pedido Pendente do Portal do Cliente
              </p>
              {hasPendingReschedule && schedule.rescheduleRequest && (
                <div className="text-xs text-slate-800 dark:text-slate-200 space-y-1">
                  <p>
                    <strong>Pedido de Reagendamento:</strong> {schedule.rescheduleRequest.requestedDate} às{" "}
                    {schedule.rescheduleRequest.requestedTime || "09:00"}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400">Motivo: {schedule.rescheduleRequest.reason}</p>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => handlePortalDecision("reschedule", "approved")}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      Aprovar Reagendamento
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => handlePortalDecision("reschedule", "rejected")}
                      className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-red-200 text-red-600 text-xs font-bold"
                    >
                      Recusar
                    </button>
                  </div>
                </div>
              )}
              {hasPendingCancel && schedule.cancelRequest && (
                <div className="text-xs text-slate-800 dark:text-slate-200 space-y-1">
                  <p>
                    <strong>Pedido de Cancelamento:</strong> {schedule.cancelRequest.reason}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => handlePortalDecision("cancel", "approved")}
                      className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                    >
                      Aprovar Cancelamento
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => handlePortalDecision("cancel", "rejected")}
                      className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 text-slate-700 text-xs font-bold"
                    >
                      Recusar
                    </button>
                  </div>
                </div>
              )}
              <input
                type="text"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Nota de validação (opcional)..."
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 rounded-xl text-xs"
              />
            </div>
          )}

          {/* Core Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
              <p className="text-[10px] font-black uppercase text-slate-400 mb-1 flex items-center gap-1">
                <Clock size={12} /> Data & Horário ({COMPANY_TIMEZONE})
              </p>
              <p className="text-sm font-black text-slate-900 dark:text-white tabular-nums">
                {luandaDT.date} • {luandaDT.time}
                {endLuandaDT ? ` → ${endLuandaDT.time}` : ""}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Duração prevista: {schedule.durationMinutes || 90} min
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
              <p className="text-[10px] font-black uppercase text-slate-400 mb-1 flex items-center gap-1">
                <Phone size={12} /> Contactos do Cliente
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{schedule.clientPhone || "Sem telefone"}</p>
              {schedule.clientEmail && (
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{schedule.clientEmail}</p>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 sm:col-span-2">
              <p className="text-[10px] font-black uppercase text-slate-400 mb-1 flex items-center gap-1">
                <Wrench size={12} /> Serviço & Equipamento
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {schedule.desiredService || schedule.serviceType || "Assistência Técnica"} —{" "}
                {LOCATION_TYPE_LABELS[(schedule.locationType as any) || "instalacoes_amatec"] || "Atendimento"}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                {schedule.device} {schedule.equipmentSerial ? `• S/N: ${schedule.equipmentSerial}` : ""}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                {schedule.defect || "Sem descrição"}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 sm:col-span-2">
              <p className="text-[10px] font-black uppercase text-slate-400 mb-1 flex items-center gap-1">
                <MapPin size={12} /> Local do Atendimento
              </p>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {schedule.addressDetails?.fullAddress || schedule.location || "Instalações Ama Tec"}
              </p>
              {(schedule.addressDetails?.neighborhood || schedule.addressDetails?.municipality) && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {[schedule.addressDetails.neighborhood, schedule.addressDetails.municipality, schedule.addressDetails.province]
                    .filter(Boolean)
                    .join(" • ")}
                </p>
              )}
              {schedule.addressDetails?.arrivalInstructions && (
                <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1">
                  Instruções: {schedule.addressDetails.arrivalInstructions}
                </p>
              )}
            </div>
          </div>

          {/* Assigned Technicians */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1">
                <User size={12} /> Equipa Técnica Atribuída
              </p>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                {schedule.technicianAssignmentStatus === "confirmed" ? "Atribuição Confirmada" : "Atribuição Provisória"}
              </span>
            </div>
            {hydratedTeam.length === 0 ? (
              <p className="text-xs text-slate-500">Nenhum técnico atribuído.</p>
            ) : (
              <div className="space-y-2">
                {hydratedTeam.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center text-xs font-black text-slate-700 dark:text-slate-200">
                        {m.photoUrl ? (
                          <img src={m.photoUrl} alt={m.name} className="w-full h-full object-cover" />
                        ) : (
                          <span>{getInitials(m.name)}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{m.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {m.role} {m.specialty ? `• ${m.specialty}` : ""}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                      Part.: {m.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Lifecycle Transitions */}
          {allowedNextStatuses.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase text-slate-400">Avançar Estado do Atendimento</p>
              <div className="flex flex-wrap gap-2">
                {allowedNextStatuses.map((nextStatus) => {
                  const meta = getScheduleStatusMeta(nextStatus);
                  return (
                    <button
                      key={nextStatus}
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => handleStatusTransition(nextStatus)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 text-xs font-bold text-slate-800 dark:text-slate-200 transition-colors"
                    >
                      {busyAction === `status_${nextStatus}` ? "..." : `Marcar: ${meta.label}`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Reschedule Box */}
          {showRescheduleBox && (
            <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800 space-y-3">
              <p className="text-xs font-black uppercase text-indigo-700 dark:text-indigo-300">Reagendar Serviço</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                />
                <input
                  type="time"
                  value={rescheduleTime}
                  onChange={(e) => setRescheduleTime(e.target.value)}
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                />
                <input
                  type="number"
                  min={15}
                  step={15}
                  value={rescheduleDuration}
                  onChange={(e) => setRescheduleDuration(Math.max(15, Number(e.target.value || 60)))}
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                />
              </div>

              {rescheduleAvailability && !rescheduleAvailability.ok && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 space-y-2">
                  <p className="font-bold">Conflito detetado: {rescheduleAvailability.conflicts[0]?.reason}</p>
                  {rescheduleAvailability.suggestedSlots.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {rescheduleAvailability.suggestedSlots.map((slot, i) => {
                        const dt = extractLuandaDateAndTime(slot.startIso);
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              setRescheduleDate(dt.date);
                              setRescheduleTime(dt.time);
                            }}
                            className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-indigo-300 rounded-lg text-[11px] font-bold text-indigo-600"
                          >
                            {slot.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <input
                type="text"
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                placeholder="Motivo obrigatório do reagendamento..."
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busyAction === "reschedule"}
                  onClick={handleConfirmReschedule}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                >
                  Confirmar Reagendamento
                </button>
                <button
                  type="button"
                  onClick={() => setShowRescheduleBox(false)}
                  className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  Fechar
                </button>
              </div>
            </div>
          )}

          {/* Cancel Box */}
          {showCancelBox && (
            <div className="p-4 rounded-2xl bg-red-50/70 dark:bg-red-950/20 border border-red-200 dark:border-red-800 space-y-3">
              <p className="text-xs font-black uppercase text-red-700 dark:text-red-300">Cancelar Agendamento</p>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Motivo obrigatório do cancelamento..."
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 rounded-xl text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busyAction === "cancel"}
                  onClick={handleConfirmCancel}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                >
                  Confirmar Cancelamento
                </button>
                <button
                  type="button"
                  onClick={() => setShowCancelBox(false)}
                  className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  Voltar
                </button>
              </div>
            </div>
          )}

          {/* Audit History */}
          <div className="space-y-2">
            <p className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1">
              <History size={12} /> Histórico de Alterações
            </p>
            {schedule.statusHistory && schedule.statusHistory.length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {schedule.statusHistory.map((h, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {h.changedByName} {h.changedByRole ? `(${h.changedByRole})` : ""}
                      </span>
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {new Date(h.changedAt).toLocaleString("pt-PT")}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                      {h.fromStatus ? `${getScheduleStatusMeta(h.fromStatus).label} → ` : ""}
                      <strong>{getScheduleStatusMeta(h.toStatus).label}</strong>
                      {h.reason ? ` • ${h.reason}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Criado em {new Date(schedule.createdAt).toLocaleString("pt-PT")}
                {schedule.createdByName ? ` por ${schedule.createdByName}` : ""}.
              </p>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2">
          <div className="flex flex-wrap gap-2">
            {canEdit && onEdit && schedule.status !== "cancelled" && schedule.status !== "cancelado" && (
              <button
                type="button"
                onClick={() => onEdit(schedule)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
              >
                <Edit3 size={14} /> Editar
              </button>
            )}
            {canEdit && schedule.status !== "cancelled" && schedule.status !== "cancelado" && schedule.status !== "concluido" && (
              <button
                type="button"
                onClick={openReschedulePanel}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5"
              >
                <RefreshCw size={14} /> Reagendar
              </button>
            )}
            <button
              type="button"
              onClick={handleSendReminder}
              disabled={busyAction === "reminder"}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
            >
              <Bell size={14} /> Lembrete
            </button>
            {onSyncGoogleCalendar && (
              <button
                type="button"
                onClick={() => onSyncGoogleCalendar(schedule)}
                disabled={syncingGoogle}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <CalendarDays size={14} className={syncingGoogle ? "animate-spin" : ""} /> Google Calendar
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {canConvertOS && schedule.status !== "cancelled" && schedule.status !== "cancelado" && (
              <button
                type="button"
                onClick={handleConvertOS}
                disabled={busyAction === "convert"}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2"
              >
                {busyAction === "convert" ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : schedule.serviceOrderId ? (
                  <ExternalLink size={15} />
                ) : (
                  <ArrowRight size={15} />
                )}
                {schedule.serviceOrderId
                  ? `Abrir OS ${schedule.serviceOrderNumber || ""}`
                  : "Gerar Ordem de Serviço"}
              </button>
            )}
            {canCancel && schedule.status !== "cancelled" && schedule.status !== "cancelado" && schedule.status !== "concluido" && schedule.status !== "converted" && (
              <button
                type="button"
                onClick={() => {
                  setShowRescheduleBox(false);
                  setShowCancelBox(true);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs font-bold flex items-center gap-1.5"
              >
                <Trash2 size={14} /> Cancelar
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
