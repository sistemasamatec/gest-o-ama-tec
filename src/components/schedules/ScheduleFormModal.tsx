import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Star,
  User,
  UserPlus,
  Users,
  Wrench,
  X,
} from "lucide-react";
import type {
  Client,
  Employee,
  LeaveRequest,
  ScheduleLifecycleStatus,
  ScheduleLocationType,
  ScheduleOrigin,
  ScheduleServiceTypeConfig,
  ScheduleTeamMember,
  ServiceOrder,
  ServiceSchedule,
  TechnicianWorkBlock,
} from "../../types";
import {
  COMPANY_TIMEZONE,
  DEFAULT_SERVICE_TYPE_CONFIGS,
  LOCATION_TYPE_LABELS,
  checkScheduleAvailability,
  combineLuandaDateAndTime,
  computeEndIso,
  extractLuandaDateAndTime,
  findDuplicateClient,
  getInitials,
  suggestAlternativeSlotsAndTechnicians,
} from "../../lib/schedulingUtils";
import {
  type ScheduleOperatorContext,
  type SchedulingDataContext,
  createScheduleUnified,
  resolveOrCreateClient,
  updateScheduleUnified,
} from "../../services/schedulingService";
import { canPerformAction } from "../../utils/rbac";
import { isValidPhoneNumber, sanitizePhoneForStorage } from "../../lib/utils";

interface ScheduleFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  origin: ScheduleOrigin;
  operator: ScheduleOperatorContext;
  clients: Client[];
  employees: Employee[];
  schedules: ServiceSchedule[];
  leaveRequests: LeaveRequest[];
  workBlocks: TechnicianWorkBlock[];
  serviceOrders: ServiceOrder[];
  serviceTypeConfigs?: ScheduleServiceTypeConfig[];
  initialClient?: Client | null;
  initialOrder?: ServiceOrder | null;
  editingSchedule?: ServiceSchedule | null;
  onSaved?: (schedule: ServiceSchedule) => void;
  showToast?: (message: string, type?: "success" | "error" | "warning" | "info") => void;
}

const STEPS = [
  { id: 1, label: "Cliente" },
  { id: 2, label: "Serviço" },
  { id: 3, label: "Data & Hora" },
  { id: 4, label: "Equipa" },
  { id: 5, label: "Localização" },
  { id: 6, label: "Resumo" },
] as const;

export function ScheduleFormModal({
  isOpen,
  onClose,
  origin,
  operator,
  clients,
  employees,
  schedules,
  leaveRequests,
  workBlocks,
  serviceOrders,
  serviceTypeConfigs,
  initialClient,
  initialOrder,
  editingSchedule,
  onSaved,
  showToast,
}: ScheduleFormModalProps) {
  const effectiveServiceTypes = useMemo(
    () => (serviceTypeConfigs && serviceTypeConfigs.length > 0 ? serviceTypeConfigs : DEFAULT_SERVICE_TYPE_CONFIGS),
    [serviceTypeConfigs]
  );

  const canUrgent = canPerformAction(operator.role, "set_urgent_schedule_priority");
  const canAssignTech = canPerformAction(operator.role, "assign_schedule_technician");
  const canSeePrivateContacts = canPerformAction(operator.role, "view_hr");

  const activeEmployees = useMemo(
    () =>
      employees.filter((e) => !e.status || e.status === "active"),
    [employees]
  );

  const [step, setStep] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  // Step 1: Client
  const [clientMode, setClientMode] = useState<"existing" | "new">("existing");
  const [clientSearch, setClientSearch] = useState("");
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [newClientName, setNewClientName] = useState("");
  const [newClientPhone, setNewClientPhone] = useState("");
  const [newClientWhatsapp, setNewClientWhatsapp] = useState("");
  const [newClientEmail, setNewClientEmail] = useState("");
  const [newClientNif, setNewClientNif] = useState("");
  const [newClientType, setNewClientType] = useState<"singular" | "empresarial">("singular");
  const [newClientResponsibleName, setNewClientResponsibleName] = useState("");
  const [newClientAddress, setNewClientAddress] = useState("");
  const [newClientNeighborhood, setNewClientNeighborhood] = useState("");
  const [newClientMunicipality, setNewClientMunicipality] = useState("");

  // Step 2: Service & Equipment
  const [locationType, setLocationType] = useState<ScheduleLocationType>("instalacoes_amatec");
  const [serviceType, setServiceType] = useState<string>(effectiveServiceTypes[0]?.id || "reparacao");
  const [serviceCategory, setServiceCategory] = useState<string>(effectiveServiceTypes[0]?.category || "Reparação");
  const [desiredService, setDesiredService] = useState<string>(effectiveServiceTypes[0]?.name || "Reparação Técnica");
  const [equipmentType, setEquipmentType] = useState("");
  const [equipmentBrand, setEquipmentBrand] = useState("");
  const [equipmentModel, setEquipmentModel] = useState("");
  const [equipmentSerial, setEquipmentSerial] = useState("");
  const [defect, setDefect] = useState("");
  const [priority, setPriority] = useState<"baixa" | "normal" | "alta" | "urgente">("normal");
  const [photos, setPhotos] = useState<string[]>([]);
  const [observations, setObservations] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");

  // Step 3: Date & Time
  const [datePart, setDatePart] = useState<string>(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });
  const [timePart, setTimePart] = useState<string>("09:00");
  const [durationMinutes, setDurationMinutes] = useState<number>(90);
  const [rescheduleReason, setRescheduleReason] = useState("");

  // Step 4: Team
  const [team, setTeam] = useState<ScheduleTeamMember[]>([]);
  const [technicianAssignmentStatus, setTechnicianAssignmentStatus] = useState<"provisional" | "confirmed">("confirmed");

  // Step 5: Location
  const [fullAddress, setFullAddress] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [municipality, setMunicipality] = useState("");
  const [province, setProvince] = useState("Luanda");
  const [landmark, setLandmark] = useState("");
  const [coordinates, setCoordinates] = useState("");
  const [arrivalInstructions, setArrivalInstructions] = useState("");

  // Step 6: Initial status
  const [targetStatus, setTargetStatus] = useState<ScheduleLifecycleStatus>("pending");

  // Initialize from props when opened
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg("");
    setNewClientResponsibleName("");

    if (editingSchedule) {
      const luandaDT = extractLuandaDateAndTime(editingSchedule.scheduledDate || editingSchedule.createdAt);
      setClientMode("existing");
      setSelectedClientId(editingSchedule.clientId || "");
      setLocationType((editingSchedule.locationType as ScheduleLocationType) || "instalacoes_amatec");
      setServiceType(editingSchedule.serviceType || "reparacao");
      setServiceCategory(editingSchedule.serviceCategory || "Reparação");
      setDesiredService(editingSchedule.desiredService || editingSchedule.serviceType || "");
      setEquipmentType(editingSchedule.equipmentType || "");
      setEquipmentBrand(editingSchedule.equipmentBrand || "");
      setEquipmentModel(editingSchedule.equipmentModel || "");
      setEquipmentSerial(editingSchedule.equipmentSerial || "");
      setDefect(editingSchedule.defect || "");
      setPriority((editingSchedule.priority as any) || "normal");
      setPhotos(editingSchedule.photos || []);
      setObservations(editingSchedule.observations || "");
      setSpecialInstructions(editingSchedule.specialInstructions || "");
      setDatePart(luandaDT.date);
      setTimePart(luandaDT.time);
      setDurationMinutes(editingSchedule.durationMinutes || 90);
      setTeam(editingSchedule.team || []);
      setTechnicianAssignmentStatus(editingSchedule.technicianAssignmentStatus || "confirmed");
      setFullAddress(editingSchedule.addressDetails?.fullAddress || editingSchedule.location || "");
      setNeighborhood(editingSchedule.addressDetails?.neighborhood || "");
      setMunicipality(editingSchedule.addressDetails?.municipality || "");
      setProvince(editingSchedule.addressDetails?.province || "Luanda");
      setLandmark(editingSchedule.addressDetails?.landmark || "");
      const rawCoords = editingSchedule.addressDetails?.coordinates;
      setCoordinates(
        typeof rawCoords === "string"
          ? rawCoords
          : rawCoords && typeof rawCoords === "object"
            ? `${rawCoords.lat}, ${rawCoords.lng}`
            : ""
      );
      setArrivalInstructions(editingSchedule.addressDetails?.arrivalInstructions || "");
      setTargetStatus((editingSchedule.status as ScheduleLifecycleStatus) || "pending");
      setRescheduleReason("");
      setStep(1);
      return;
    }

    const baseClient =
      initialClient ||
      (initialOrder ? clients.find((c) => c.id === initialOrder.clientId) || null : null);

    if (baseClient) {
      setClientMode("existing");
      setSelectedClientId(baseClient.id);
      setFullAddress(baseClient.address || "");
      setNeighborhood(baseClient.neighborhood || "");
      setMunicipality((baseClient as any).municipality || "");
      setProvince(baseClient.province || "Luanda");
      setStep(2);
    } else {
      setClientMode("existing");
      setSelectedClientId("");
      setFullAddress("");
      setNeighborhood("");
      setMunicipality("");
      setProvince("Luanda");
      setStep(1);
    }

    if (initialOrder) {
      setEquipmentType(initialOrder.equipmentType || "");
      setEquipmentBrand(initialOrder.brand || "");
      setEquipmentModel(initialOrder.model || "");
      setEquipmentSerial(initialOrder.serialNumber || "");
      setDefect(initialOrder.reportedDefect || initialOrder.problem || "");
      setObservations(initialOrder.observations || "");
      setPriority(
        initialOrder.priority === "alta" || initialOrder.priority === "urgente"
          ? canUrgent && initialOrder.priority === "urgente"
            ? "urgente"
            : "alta"
          : "normal"
      );
      if (initialOrder.team && initialOrder.team.length > 0) {
        setTeam(
          initialOrder.team.map((m, idx) => ({
            ...m,
            isResponsible: idx === 0,
            assignmentRole: idx === 0 ? "responsavel" : "membro",
          }))
        );
      } else {
        setTeam([]);
      }
    } else {
      setEquipmentType("");
      setEquipmentBrand("");
      setEquipmentModel("");
      setEquipmentSerial("");
      setDefect("");
      setObservations("");
      setSpecialInstructions("");
      setPhotos([]);
      setPriority("normal");
      setTeam([]);
    }

    const defaultCfg = effectiveServiceTypes[0];
    if (defaultCfg) {
      setServiceType(defaultCfg.id);
      setServiceCategory(defaultCfg.category);
      setDesiredService(defaultCfg.name);
      setDurationMinutes(defaultCfg.defaultDurationMinutes);
    }

    const nowLuanda = extractLuandaDateAndTime(new Date().toISOString());
    setDatePart(nowLuanda.date);
    setTimePart("09:00");
    setTargetStatus("pending");
    setTechnicianAssignmentStatus("confirmed");
  }, [isOpen, editingSchedule, initialClient, initialOrder, clients, effectiveServiceTypes, canUrgent]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || null,
    [clients, selectedClientId]
  );

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients.slice(0, 30);
    return clients
      .filter(
        (c) =>
          c.name?.toLowerCase().includes(q) ||
          c.phone?.toLowerCase().includes(q) ||
          c.whatsapp?.toLowerCase().includes(q) ||
          c.nif?.toLowerCase().includes(q) ||
          c.responsibleName?.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [clients, clientSearch]);

  const duplicateClientMatch = useMemo(() => {
    if (clientMode !== "new") return null;
    if (!newClientPhone && !newClientNif && !newClientEmail) return null;
    return findDuplicateClient(
      { phone: newClientPhone, nif: newClientNif, email: newClientEmail },
      clients
    );
  }, [clientMode, newClientPhone, newClientNif, newClientEmail, clients]);

  const scheduledDateIso = useMemo(
    () => combineLuandaDateAndTime(datePart, timePart),
    [datePart, timePart]
  );
  const endDateIso = useMemo(
    () => computeEndIso(scheduledDateIso, durationMinutes),
    [scheduledDateIso, durationMinutes]
  );
  const endTimeDisplay = useMemo(
    () => extractLuandaDateAndTime(endDateIso).time,
    [endDateIso]
  );

  const selectedTechIds = useMemo(() => team.map((m) => m.id), [team]);

  const availability = useMemo(() => {
    return checkScheduleAvailability({
      technicianIds: selectedTechIds,
      startIso: scheduledDateIso,
      endIso: endDateIso,
      excludeScheduleId: editingSchedule?.id || null,
      schedules,
      leaveRequests,
      workBlocks,
      employees,
      serviceOrders,
    });
  }, [selectedTechIds, scheduledDateIso, endDateIso, editingSchedule?.id, schedules, leaveRequests, workBlocks, employees, serviceOrders]);

  const suggestions = useMemo(() => {
    if (availability.ok && selectedTechIds.length > 0) {
      return { suggestedSlots: [], suggestedTechnicians: [] };
    }
    return suggestAlternativeSlotsAndTechnicians({
      requestedStartIso: scheduledDateIso,
      durationMinutes,
      technicianIds: selectedTechIds,
      excludeScheduleId: editingSchedule?.id || null,
      schedules,
      leaveRequests,
      workBlocks,
      employees,
      serviceOrders,
    });
  }, [availability.ok, selectedTechIds, scheduledDateIso, durationMinutes, editingSchedule?.id, schedules, leaveRequests, workBlocks, employees, serviceOrders]);

  const perEmployeeAvailability = useMemo(() => {
    const map: Record<string, ReturnType<typeof checkScheduleAvailability>> = {};
    for (const emp of activeEmployees) {
      map[emp.id] = checkScheduleAvailability({
        technicianIds: [emp.id],
        startIso: scheduledDateIso,
        endIso: endDateIso,
        excludeScheduleId: editingSchedule?.id || null,
        schedules,
        leaveRequests,
        workBlocks,
        employees,
        serviceOrders,
      });
    }
    return map;
  }, [activeEmployees, scheduledDateIso, endDateIso, editingSchedule?.id, schedules, leaveRequests, workBlocks, employees, serviceOrders]);

  if (!isOpen) return null;

  const handleSelectClient = (client: Client) => {
    setSelectedClientId(client.id);
    if (!fullAddress) setFullAddress(client.address || "");
    if (!neighborhood) setNeighborhood(client.neighborhood || "");
    if (!municipality) setMunicipality((client as any).municipality || "");
    if (!province) setProvince(client.province || "Luanda");
  };

  const handleServiceTypeChange = (typeId: string) => {
    setServiceType(typeId);
    const cfg = effectiveServiceTypes.find((c) => c.id === typeId);
    if (cfg) {
      setServiceCategory(cfg.category);
      setDesiredService(cfg.name);
      setDurationMinutes(cfg.defaultDurationMinutes);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4 - photos.length);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setPhotos((prev) => [...prev.slice(0, 3), reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  };

  const toggleEmployeeInTeam = (emp: Employee) => {
    if (!canAssignTech) return;
    setTeam((prev) => {
      const exists = prev.some((m) => m.id === emp.id);
      if (exists) {
        const filtered = prev.filter((m) => m.id !== emp.id);
        if (filtered.length > 0 && !filtered.some((m) => m.isResponsible)) {
          filtered[0] = { ...filtered[0], isResponsible: true, assignmentRole: "responsavel" };
        }
        return filtered;
      }
      const isFirst = prev.length === 0;
      return [
        ...prev,
        {
          id: emp.id,
          name: emp.name,
          role: isFirst ? "Técnico Responsável" : "Técnico Auxiliar",
          percentage: isFirst ? 100 : 0,
          photoUrl: emp.photoUrl || undefined,
          specialty: emp.specialty || emp.specialties?.join(", ") || emp.role,
          isResponsible: isFirst,
          assignmentRole: isFirst ? "responsavel" : "membro",
        },
      ];
    });
  };

  const setResponsibleTech = (techId: string) => {
    setTeam((prev) =>
      prev.map((m) => ({
        ...m,
        isResponsible: m.id === techId,
        assignmentRole: m.id === techId ? "responsavel" : "membro",
        role: m.id === techId ? "Técnico Responsável" : m.role === "Técnico Responsável" ? "Técnico Auxiliar" : m.role,
      }))
    );
  };

  const handleUseBrowserGeo = () => {
    if (!navigator.geolocation) {
      showToast?.("Geolocalização não suportada neste dispositivo.", "warning");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoordinates(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`);
        showToast?.("Coordenadas capturadas com sucesso.", "success");
      },
      () => {
        showToast?.("Não foi possível obter a localização atual.", "warning");
      }
    );
  };

  const validateStep = (targetStep: number): string | null => {
    if (targetStep > 1) {
      if (clientMode === "existing" && !selectedClientId) {
        return "Selecione um cliente existente ou registe um novo cliente.";
      }
      if (clientMode === "new") {
        if (!newClientName.trim() || !newClientPhone.trim()) {
          return "Nome e telefone são obrigatórios para registar um novo cliente.";
        }
        if (!isValidPhoneNumber(newClientPhone)) {
          return "Telefone inválido (Ex: +244 924 509 164 ou 922018397).";
        }
        if (newClientWhatsapp.trim() && !isValidPhoneNumber(newClientWhatsapp)) {
          return "WhatsApp inválido (Ex: +244 924 509 164 ou 922018397).";
        }
      }
    }
    if (targetStep > 2) {
      if (!defect.trim()) {
        return "Descreva o defeito relatado ou o serviço pretendido.";
      }
    }
    if (targetStep > 3) {
      if (!datePart || !timePart || durationMinutes < 15) {
        return "Indique uma data, hora de início e duração válida (mín. 15 min).";
      }
      if (editingSchedule && editingSchedule.scheduledDate !== scheduledDateIso && !rescheduleReason.trim()) {
        return "Indique o motivo da alteração da data/hora.";
      }
    }
    return null;
  };

  const goToStep = (next: number) => {
    if (next > step) {
      const err = validateStep(next);
      if (err) {
        setErrorMsg(err);
        return;
      }
    }
    setErrorMsg("");
    setStep(next);
  };

  const handleSubmit = async () => {
    for (let s = 2; s <= 4; s++) {
      const err = validateStep(s);
      if (err) {
        setErrorMsg(err);
        setStep(s - 1);
        return;
      }
    }

    if (!availability.ok) {
      setErrorMsg("Existem conflitos de disponibilidade no horário/técnicos escolhidos. Escolha uma alternativa sugerida.");
      setStep(3);
      return;
    }

    setSubmitting(true);
    setErrorMsg("");

    const dataContext: SchedulingDataContext = {
      clients,
      employees,
      schedules,
      leaveRequests,
      workBlocks,
      serviceOrders,
    };

    try {
      let effectiveClientId = selectedClientId;
      if (clientMode === "new") {
        const cleanPhone = sanitizePhoneForStorage(newClientPhone);
        const cleanWhatsapp = sanitizePhoneForStorage(newClientWhatsapp) || cleanPhone;
        const res = await resolveOrCreateClient(
          {
            name: newClientName.trim(),
            phone: cleanPhone,
            whatsapp: cleanWhatsapp,
            email: newClientEmail.trim(),
            nif: newClientNif.trim() || "999999999",
            clientType: newClientType,
            responsibleName:
              newClientType === "empresarial"
                ? newClientResponsibleName.trim().slice(0, 120) || undefined
                : undefined,
            address: newClientAddress.trim() || fullAddress.trim(),
            neighborhood: newClientNeighborhood.trim() || neighborhood.trim(),
            municipality: newClientMunicipality.trim() || municipality.trim(),
            province,
          },
          clients,
          operator
        );
        effectiveClientId = res.client.id;
        if (!res.created) {
          showToast?.(`Cliente existente identificado (${res.client.name}) para evitar duplicação.`, "info");
        }
      }

      const deviceSummary =
        [equipmentType, equipmentBrand, equipmentModel].filter(Boolean).join(" ").trim() ||
        desiredService ||
        "Serviço Técnico";

      const locationSummary =
        locationType === "instalacoes_amatec"
          ? fullAddress.trim() || "Instalações Ama Tec"
          : fullAddress.trim() || neighborhood.trim() || municipality.trim() || LOCATION_TYPE_LABELS[locationType];

      let saved: ServiceSchedule;
      if (editingSchedule) {
        saved = await updateScheduleUnified(
          editingSchedule.id,
          {
            locationType,
            serviceCategory,
            serviceType,
            desiredService,
            equipmentType,
            equipmentBrand,
            equipmentModel,
            equipmentSerial,
            device: deviceSummary,
            defect: defect.trim(),
            priority,
            photos,
            observations: observations.trim(),
            specialInstructions: specialInstructions.trim(),
            scheduledDate: scheduledDateIso,
            endDate: endDateIso,
            durationMinutes,
            location: locationSummary,
            addressDetails: {
              fullAddress: fullAddress.trim(),
              neighborhood: neighborhood.trim(),
              municipality: municipality.trim(),
              province: province.trim() || "Luanda",
              landmark: landmark.trim(),
              coordinates: coordinates.trim(),
              arrivalInstructions: arrivalInstructions.trim(),
            },
            team,
            technicianAssignmentStatus: team.length > 0 ? technicianAssignmentStatus : "provisional",
            reason: rescheduleReason.trim() || "Edição de agendamento",
          },
          operator,
          dataContext
        );
        showToast?.("Agendamento atualizado com sucesso!", "success");
      } else {
        saved = await createScheduleUnified(
          {
            clientId: effectiveClientId,
            origin,
            locationType,
            serviceCategory,
            serviceType,
            desiredService,
            equipmentType,
            equipmentBrand,
            equipmentModel,
            equipmentSerial,
            device: deviceSummary,
            defect: defect.trim(),
            priority,
            photos,
            observations: observations.trim(),
            specialInstructions: specialInstructions.trim(),
            scheduledDate: scheduledDateIso,
            endDate: endDateIso,
            durationMinutes,
            location: locationSummary,
            addressDetails: {
              fullAddress: fullAddress.trim(),
              neighborhood: neighborhood.trim(),
              municipality: municipality.trim(),
              province: province.trim() || "Luanda",
              landmark: landmark.trim(),
              coordinates: coordinates.trim(),
              arrivalInstructions: arrivalInstructions.trim(),
            },
            team,
            technicianAssignmentStatus: team.length > 0 ? technicianAssignmentStatus : "provisional",
            status: targetStatus,
            serviceOrderId: initialOrder?.id,
            serviceOrderNumber: initialOrder?.osNumber,
          },
          operator,
          dataContext
        );
        showToast?.(`Agendamento ${saved.scheduleNumber || saved.osNumber || ""} criado com sucesso!`, "success");
      }

      onSaved?.(saved);
      onClose();
    } catch (err: any) {
      const msg = err?.message || "Erro ao guardar agendamento.";
      setErrorMsg(msg);
      showToast?.(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[10000] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
              {editingSchedule ? `Editar Agendamento ${editingSchedule.scheduleNumber || editingSchedule.osNumber || ""}` : "Novo Agendamento Técnico"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fuso horário: {COMPANY_TIMEZONE} (GMT+1) • Origem: {origin}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Stepper */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
          <div className="flex items-center gap-2 min-w-max">
            {STEPS.map((s) => {
              const isActive = step === s.id;
              const isDone = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goToStep(s.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all min-h-[40px] ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-sm"
                      : isDone
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                        : "bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black bg-black/10 dark:bg-white/10">
                    {isDone ? <Check size={12} /> : s.id}
                  </span>
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-bold text-red-700 dark:text-red-300 flex items-start gap-2.5">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1: CLIENTE */}
          {step === 1 && (
            <div className="space-y-4">
              {!editingSchedule && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setClientMode("existing")}
                    className={`flex-1 min-w-[160px] min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition-all ${
                      clientMode === "existing"
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <Search size={15} /> Selecionar Cliente Existente
                  </button>
                  <button
                    type="button"
                    onClick={() => setClientMode("new")}
                    className={`flex-1 min-w-[160px] min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition-all ${
                      clientMode === "new"
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <UserPlus size={15} /> Registar Novo Cliente
                  </button>
                </div>
              )}

              {clientMode === "existing" ? (
                <div className="space-y-3">
                  <div className="relative">
                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="Pesquisar cliente por nome, telefone ou NIF..."
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                    />
                  </div>

                  {selectedClient && (
                    <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase text-indigo-600 dark:text-indigo-400">
                          Cliente Selecionado
                        </p>
                        <p className="text-sm font-black text-slate-900 dark:text-white">{selectedClient.name}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {selectedClient.phone} {selectedClient.email ? `• ${selectedClient.email}` : ""}
                        </p>
                      </div>
                      <CheckCircle2 className="text-indigo-600 dark:text-indigo-400 shrink-0" size={20} />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                    {filteredClients.map((c) => {
                      const active = c.id === selectedClientId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleSelectClient(c)}
                          className={`p-3.5 rounded-2xl border text-left transition-all min-h-[60px] ${
                            active
                              ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40"
                              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-indigo-300"
                          }`}
                        >
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{c.name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {c.phone || "Sem telefone"} {c.neighborhood ? `• ${c.neighborhood}` : ""}
                          </p>
                        </button>
                      );
                    })}
                    {filteredClients.length === 0 && (
                      <p className="col-span-full text-center text-xs text-slate-500 py-6">
                        Nenhum cliente encontrado. Utilize "Registar Novo Cliente".
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {duplicateClientMatch && (
                    <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs text-amber-800 dark:text-amber-300">
                        <p className="font-black">Cliente já registado encontrado:</p>
                        <p>{duplicateClientMatch.name} ({duplicateClientMatch.phone})</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setClientMode("existing");
                          handleSelectClient(duplicateClientMatch);
                        }}
                        className="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shrink-0"
                      >
                        Usar este cliente
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        {newClientType === "empresarial"
                          ? "Nome da Empresa *"
                          : "Nome Completo / Empresa *"}
                      </label>
                      <input
                        type="text"
                        value={newClientName}
                        onChange={(e) => setNewClientName(e.target.value)}
                        placeholder={
                          newClientType === "empresarial"
                            ? "Ex: Empresa ABC, Lda."
                            : "Ex: João Manuel"
                        }
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Telefone Principal *
                      </label>
                      <input
                        type="tel"
                        value={newClientPhone}
                        onChange={(e) => setNewClientPhone(e.target.value)}
                        placeholder="Ex: +244 924 509 164 ou 922018397"
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Contacto Alternativo / WhatsApp
                      </label>
                      <input
                        type="tel"
                        value={newClientWhatsapp}
                        onChange={(e) => setNewClientWhatsapp(e.target.value)}
                        placeholder="Ex: +244 924 509 164 ou 922018397"
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        value={newClientEmail}
                        onChange={(e) => setNewClientEmail(e.target.value)}
                        placeholder="cliente@email.com"
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Tipo de Cliente
                      </label>
                      <select
                        value={newClientType}
                        onChange={(e) => setNewClientType(e.target.value as any)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                      >
                        <option value="singular">Singular</option>
                        <option value="empresarial">Empresarial</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        NIF
                      </label>
                      <input
                        type="text"
                        value={newClientNif}
                        onChange={(e) => setNewClientNif(e.target.value)}
                        placeholder="999999999"
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    {newClientType === "empresarial" && (
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                          Nome do Responsável
                        </label>
                        <input
                          type="text"
                          maxLength={120}
                          value={newClientResponsibleName}
                          onChange={(e) => setNewClientResponsibleName(e.target.value)}
                          placeholder="Ex: João Manuel"
                          className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Bairro
                      </label>
                      <input
                        type="text"
                        value={newClientNeighborhood}
                        onChange={(e) => setNewClientNeighborhood(e.target.value)}
                        placeholder="Ex: Maianga"
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Município
                      </label>
                      <input
                        type="text"
                        value={newClientMunicipality}
                        onChange={(e) => setNewClientMunicipality(e.target.value)}
                        placeholder="Ex: Luanda / Talatona / Viana"
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Morada
                      </label>
                      <input
                        type="text"
                        value={newClientAddress}
                        onChange={(e) => setNewClientAddress(e.target.value)}
                        placeholder="Rua, casa nº, prédio..."
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: SERVIÇO & EQUIPAMENTO */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Tipo de Atendimento *
                  </label>
                  <select
                    value={locationType}
                    onChange={(e) => setLocationType(e.target.value as ScheduleLocationType)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  >
                    {Object.entries(LOCATION_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Tipo de Serviço (define duração padrão) *
                  </label>
                  <select
                    value={serviceType}
                    onChange={(e) => handleServiceTypeChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  >
                    {effectiveServiceTypes.map((cfg) => (
                      <option key={cfg.id} value={cfg.id}>
                        {cfg.name} ({cfg.defaultDurationMinutes} min)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Categoria do Serviço
                  </label>
                  <input
                    type="text"
                    value={serviceCategory}
                    onChange={(e) => setServiceCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Prioridade
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  >
                    <option value="baixa">Baixa</option>
                    <option value="normal">Normal</option>
                    <option value="alta">Alta</option>
                    <option value="urgente" disabled={!canUrgent}>
                      Urgente {!canUrgent ? "(Requer Gerência/Admin)" : ""}
                    </option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Tipo de Equipamento
                  </label>
                  <input
                    type="text"
                    value={equipmentType}
                    onChange={(e) => setEquipmentType(e.target.value)}
                    placeholder="Ex: Laptop, TV, AC..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Marca
                  </label>
                  <input
                    type="text"
                    value={equipmentBrand}
                    onChange={(e) => setEquipmentBrand(e.target.value)}
                    placeholder="Ex: HP, Samsung..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Modelo
                  </label>
                  <input
                    type="text"
                    value={equipmentModel}
                    onChange={(e) => setEquipmentModel(e.target.value)}
                    placeholder="Ex: ProBook 450"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Número de Série
                  </label>
                  <input
                    type="text"
                    value={equipmentSerial}
                    onChange={(e) => setEquipmentSerial(e.target.value)}
                    placeholder="S/N (opcional)"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Serviço Pretendido
                </label>
                <input
                  type="text"
                  value={desiredService}
                  onChange={(e) => setDesiredService(e.target.value)}
                  placeholder="Ex: Instalação, revisão, diagnóstico..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Defeito Relatado / Descrição Técnica *
                </label>
                <textarea
                  value={defect}
                  onChange={(e) => setDefect(e.target.value)}
                  rows={3}
                  placeholder="Descreva os sintomas ou necessidade reportada pelo cliente..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Observações Internas
                  </label>
                  <textarea
                    value={observations}
                    onChange={(e) => setObservations(e.target.value)}
                    rows={2}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Instruções Especiais para a Equipa
                  </label>
                  <textarea
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    rows={2}
                    placeholder="Ex: Levar kit de solda ou peças específicas..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white resize-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  Fotografias do Equipamento / Avaria (opcional, máx. 4)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {photos.map((src, i) => (
                    <div key={i} className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                      <img src={src} alt={`Foto ${i + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute top-1 right-1 w-5 h-5 bg-black/70 text-white rounded-full flex items-center justify-center"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                  {photos.length < 4 && (
                    <label className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center text-slate-400 hover:text-indigo-500 hover:border-indigo-400 cursor-pointer transition-colors">
                      <Camera size={20} />
                      <span className="text-[10px] font-bold mt-1">Anexar</span>
                      <input type="file" accept="image/*" multiple onChange={handlePhotoUpload} className="hidden" />
                    </label>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: DATA & HORA + DISPONIBILIDADE */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Data Prevista *
                  </label>
                  <input
                    type="date"
                    value={datePart}
                    onChange={(e) => setDatePart(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Hora de Início ({COMPANY_TIMEZONE}) *
                  </label>
                  <input
                    type="time"
                    value={timePart}
                    onChange={(e) => setTimePart(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Duração Prevista (min)
                  </label>
                  <input
                    type="number"
                    min={15}
                    step={15}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Math.max(15, Number(e.target.value || 60)))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white tabular-nums"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    Conclusão estimada: <strong>{endTimeDisplay}</strong> (GMT+1)
                  </p>
                </div>
              </div>

              {editingSchedule && editingSchedule.scheduledDate !== scheduledDateIso && (
                <div>
                  <label className="block text-xs font-bold text-amber-600 dark:text-amber-400 mb-1">
                    Motivo da Alteração de Horário *
                  </label>
                  <input
                    type="text"
                    value={rescheduleReason}
                    onChange={(e) => setRescheduleReason(e.target.value)}
                    placeholder="Indique o motivo do reagendamento..."
                    className="w-full px-3.5 py-2.5 bg-amber-50/50 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-800 rounded-xl text-sm text-slate-900 dark:text-white"
                  />
                </div>
              )}

              {/* Availability Feedback */}
              {selectedTechIds.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
                  <Info size={16} className="text-indigo-500 shrink-0 mt-0.5" />
                  <span>
                    Nenhum técnico atribuído ainda. Poderá atribuir no próximo passo e verificar conflitos em tempo real.
                  </span>
                </div>
              ) : availability.ok ? (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5">
                  <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black">Horário disponível para a equipa selecionada.</p>
                    {availability.limitations.map((lim, i) => (
                      <p key={i} className="text-[11px] opacity-85 mt-1">• {lim}</p>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 space-y-3">
                  <div className="flex items-start gap-2.5 text-red-700 dark:text-red-300 text-xs">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <div>
                      <p className="font-black">Conflito de Disponibilidade Detetado</p>
                      <ul className="list-disc pl-4 mt-1 space-y-0.5">
                        {availability.conflicts.map((c, idx) => (
                          <li key={idx}>
                            <strong>{c.technicianName}</strong>: {c.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {suggestions.suggestedSlots.length > 0 && (
                    <div>
                      <p className="text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                        Horários Alternativos Livres:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {suggestions.suggestedSlots.map((slot, i) => {
                          const dt = extractLuandaDateAndTime(slot.startIso);
                          return (
                            <button
                              key={i}
                              type="button"
                              onClick={() => {
                                setDatePart(dt.date);
                                setTimePart(dt.time);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-700 text-xs font-bold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 transition-colors"
                            >
                              {slot.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {suggestions.suggestedTechnicians.length > 0 && (
                    <div>
                      <p className="text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                        Técnicos Livres neste Horário:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {suggestions.suggestedTechnicians.map((tech) => (
                          <button
                            key={tech.id}
                            type="button"
                            onClick={() =>
                              setTeam([
                                {
                                  id: tech.id,
                                  name: tech.name,
                                  role: "Técnico Responsável",
                                  percentage: 100,
                                  photoUrl: tech.photoUrl,
                                  specialty: tech.specialty || tech.role,
                                  isResponsible: true,
                                  assignmentRole: "responsavel",
                                },
                              ])
                            }
                            className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 transition-colors"
                          >
                            Substituir por {tech.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* STEP 4: EQUIPA TÉCNICA (BASE REAL `employees`) */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">
                    Selecionar Equipa Técnica ({activeEmployees.length} funcionários ativos)
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Fotografias e especialidades carregadas em tempo real da base de funcionários. Participação (%) refere-se apenas à divisão técnica do serviço.
                  </p>
                </div>
                <select
                  value={technicianAssignmentStatus}
                  onChange={(e) => setTechnicianAssignmentStatus(e.target.value as any)}
                  className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  <option value="confirmed">Atribuição Confirmada</option>
                  <option value="provisional">Atribuição Provisória (ocultar nome no portal até confirmar)</option>
                </select>
              </div>

              {!canAssignTech && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                  O seu perfil não possui permissão para alterar atribuições técnicas.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
                {activeEmployees.map((emp) => {
                  const selected = team.some((m) => m.id === emp.id);
                  const empAvail = perEmployeeAvailability[emp.id];
                  const isBusy = empAvail && !empAvail.ok;

                  return (
                    <div
                      key={emp.id}
                      onClick={() => canAssignTech && toggleEmployeeInTeam(emp)}
                      className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                        canAssignTech ? "cursor-pointer" : "opacity-60"
                      } ${
                        selected
                          ? "border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/30"
                          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:border-indigo-300"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 overflow-hidden shrink-0 flex items-center justify-center font-black text-xs text-slate-700 dark:text-slate-200">
                          {emp.photoUrl ? (
                            <img src={emp.photoUrl} alt={emp.name} className="w-full h-full object-cover" />
                          ) : (
                            <span>{getInitials(emp.name)}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{emp.name}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {emp.specialty || emp.role || "Técnico"}
                          </p>
                          {canSeePrivateContacts && emp.phone && (
                            <p className="text-[10px] text-slate-400 font-mono">{emp.phone}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isBusy
                              ? "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300"
                              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                          }`}
                        >
                          {isBusy ? "Ocupado / Ausente" : "Disponível"}
                        </span>
                        {selected && (
                          <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                            <Check size={12} /> Selecionado
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {team.length > 0 && (
                <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <p className="text-xs font-black uppercase text-slate-500 dark:text-slate-400">
                    Equipa Selecionada & Função
                  </p>
                  {team.map((member) => (
                    <div
                      key={member.id}
                      className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => setResponsibleTech(member.id)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase flex items-center gap-1 ${
                            member.isResponsible
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                              : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                          title="Definir como técnico responsável"
                        >
                          <Star size={11} /> {member.isResponsible ? "Responsável" : "Membro"}
                        </button>
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{member.name}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={member.role}
                          onChange={(e) =>
                            setTeam((prev) =>
                              prev.map((m) => (m.id === member.id ? { ...m, role: e.target.value } : m))
                            )
                          }
                          className="w-36 px-2 py-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                          placeholder="Função"
                        />
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={member.percentage}
                            onChange={(e) =>
                              setTeam((prev) =>
                                prev.map((m) =>
                                  m.id === member.id ? { ...m, percentage: Number(e.target.value || 0) } : m
                                )
                              )
                            }
                            className="w-14 px-2 py-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-right tabular-nums text-slate-900 dark:text-white"
                            title="Participação Técnica (%)"
                          />
                          <span className="text-xs text-slate-500">%</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP 5: LOCALIZAÇÃO */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Morada Completa do Atendimento
                  </label>
                  <input
                    type="text"
                    value={fullAddress}
                    onChange={(e) => setFullAddress(e.target.value)}
                    placeholder="Rua, avenida, edifício, piso..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Bairro
                  </label>
                  <input
                    type="text"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    placeholder="Ex: Alvalade, Talatona..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Município
                  </label>
                  <input
                    type="text"
                    value={municipality}
                    onChange={(e) => setMunicipality(e.target.value)}
                    placeholder="Ex: Luanda, Viana, Belas..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Província
                  </label>
                  <input
                    type="text"
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Ponto de Referência
                  </label>
                  <input
                    type="text"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="Ex: Próximo à rotunda ou supermercado..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Coordenadas GPS (quando disponíveis)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={coordinates}
                      onChange={(e) => setCoordinates(e.target.value)}
                      placeholder="-8.8383, 13.2344"
                      className="flex-1 px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleUseBrowserGeo}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-1.5 shrink-0"
                    >
                      <MapPin size={14} /> Obter GPS
                    </button>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Instruções para Chegar ao Local
                  </label>
                  <textarea
                    value={arrivalInstructions}
                    onChange={(e) => setArrivalInstructions(e.target.value)}
                    rows={2}
                    placeholder="Portão azul, contactar à chegada..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white resize-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 6: RESUMO & CONFIRMAÇÃO */}
          {step === 6 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                  <p className="text-[10px] font-black uppercase text-slate-400">Cliente</p>
                  <p className="text-sm font-black text-slate-900 dark:text-white">
                    {clientMode === "new" ? newClientName : selectedClient?.name}
                  </p>
                  {(clientMode === "new"
                    ? newClientType === "empresarial" && newClientResponsibleName.trim()
                    : selectedClient?.responsibleName) && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Resp.:{" "}
                      {clientMode === "new"
                        ? newClientResponsibleName.trim()
                        : selectedClient?.responsibleName}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {clientMode === "new" ? newClientPhone : selectedClient?.phone}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                  <p className="text-[10px] font-black uppercase text-slate-400">Data, Hora e Duração</p>
                  <p className="text-sm font-black text-slate-900 dark:text-white tabular-nums">
                    {datePart} • {timePart} → {endTimeDisplay}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {durationMinutes} minutos ({COMPANY_TIMEZONE})
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                  <p className="text-[10px] font-black uppercase text-slate-400">Serviço & Equipamento</p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {desiredService} ({LOCATION_TYPE_LABELS[locationType]})
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {[equipmentType, equipmentBrand, equipmentModel].filter(Boolean).join(" ") || "Sem aparelho detalhado"}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{defect}</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                  <p className="text-[10px] font-black uppercase text-slate-400">Equipa Técnica</p>
                  {team.length > 0 ? (
                    <div className="space-y-1">
                      {team.map((m) => (
                        <p key={m.id} className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {m.name} — {m.role} ({m.percentage}%)
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">Por atribuir (Pendente)</p>
                  )}
                </div>
              </div>

              {!editingSchedule && (
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Estado Inicial do Agendamento
                  </label>
                  <select
                    value={targetStatus}
                    onChange={(e) => setTargetStatus(e.target.value as ScheduleLifecycleStatus)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white"
                  >
                    <option value="pending">Pendente de Confirmação</option>
                    <option value="confirmado">Confirmado</option>
                    <option value="rascunho">Guardar como Rascunho</option>
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-950/50">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep(step - 1) : onClose())}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            {step > 1 ? "Anterior" : "Cancelar"}
          </button>

          {step < 6 ? (
            <button
              type="button"
              onClick={() => goToStep(step + 1)}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider transition-colors shadow-sm"
            >
              Continuar
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-colors shadow-sm"
            >
              {submitting ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
              {editingSchedule ? "Guardar Alterações" : "Confirmar Agendamento"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
