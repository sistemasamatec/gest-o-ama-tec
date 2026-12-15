import React, { useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  MapPin,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { collection, doc } from "firebase/firestore";
import * as XLSX from "../../lib/xlsxCompat";
import {
  syncAddDoc as addDoc,
  syncDeleteDoc as deleteDoc,
  syncUpdateDoc as updateDoc,
} from "../../lib/syncOperations";
import { db } from "../../firebase";
import { Card } from "../../ui/Card";
import { Badge } from "../../ui/Badge";
import {
  Attendance,
  AttendanceWorkMode,
  Employee,
  HRSettings,
  HRTraining,
  LeaveRequest,
  ServiceOrder,
  ServiceSchedule,
  WorkSchedule,
} from "../../types";
import {
  classifyDailyAttendance,
  GeoAttendanceLogLike,
  isEmployeeActiveStatus,
} from "../../lib/hrManagement";
import { DEFAULT_HR_SETTINGS } from "../../constants/payrollRules";

interface HRWorkSchedulesViewProps {
  workSchedules: WorkSchedule[];
  employees: Employee[];
  attendance: Attendance[];
  geoLogs?: GeoAttendanceLogLike[];
  leaveRequests?: LeaveRequest[];
  serviceSchedules?: ServiceSchedule[];
  serviceOrders?: ServiceOrder[];
  trainings?: HRTraining[];
  hrSettings?: Partial<HRSettings>;
  branchId?: string | null;
  showToast?: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
}

const WEEKDAY_LABELS = [
  { day: 1, label: "Seg" },
  { day: 2, label: "Ter" },
  { day: 3, label: "Qua" },
  { day: 4, label: "Qui" },
  { day: 5, label: "Sex" },
  { day: 6, label: "Sáb" },
  { day: 0, label: "Dom" },
];

const WORK_MODE_LABELS: Record<AttendanceWorkMode, string> = {
  sede: "Sede / Oficina",
  campo_os: "Campo / OS",
  externo: "Externo GPS",
  justificada: "Ausência / Justif.",
  ferias: "Em Férias",
  formacao: "Em Formação",
  folga: "Folga de Escala",
};

export const HRWorkSchedulesView: React.FC<HRWorkSchedulesViewProps> = ({
  workSchedules,
  employees,
  attendance,
  geoLogs = [],
  leaveRequests = [],
  serviceSchedules = [],
  serviceOrders = [],
  trainings = [],
  hrSettings = DEFAULT_HR_SETTINGS,
  branchId,
  showToast,
}) => {
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  // Schedule CRUD modal
  const [showModal, setShowModal] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<WorkSchedule | null>(null);
  const [form, setForm] = useState({
    name: "",
    type: "fixo" as WorkSchedule["type"],
    startTime: "08:00",
    endTime: "17:00",
    breakMinutes: 60,
    dailyHours: 8,
    weeklyDays: [1, 2, 3, 4, 5],
    toleranceMinutes: 15,
    isDefault: false,
    active: true,
  });

  // Attendance manual adjustment modal
  const [adjustTarget, setAdjustTarget] = useState<{
    employee: Employee;
    currentStatus: "present" | "absent" | "late" | "half_day";
    workMode: AttendanceWorkMode;
    overtimeHours: string;
    lateMinutes: string;
    notes: string;
    existingId?: string;
  } | null>(null);

  const activeEmployees = useMemo(
    () =>
      employees.filter((e) => {
        if (!isEmployeeActiveStatus(e.status)) return false;
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          e.name.toLowerCase().includes(q) ||
          (e.department || "").toLowerCase().includes(q) ||
          (e.function || "").toLowerCase().includes(q)
        );
      }),
    [employees, search],
  );

  const dailyMatrix = useMemo(() => {
    const defaultSchedule = workSchedules.find((w) => w.isDefault);
    return activeEmployees.map((emp) => {
      const empSchedule =
        workSchedules.find((w) => w.id === emp.workScheduleId) || defaultSchedule;
      const existingManual = attendance.find(
        (a) => a.employeeId === emp.id && String(a.date).slice(0, 10) === selectedDate,
      );
      const classified = classifyDailyAttendance({
        employee: emp,
        date: selectedDate,
        manualAttendance: attendance,
        geoLogs,
        leaveRequests,
        serviceSchedules,
        serviceOrders,
        trainings,
        workSchedule: empSchedule,
        settings: hrSettings,
      });
      return {
        employee: emp,
        schedule: empSchedule,
        existingManual,
        classified,
      };
    });
  }, [
    activeEmployees,
    workSchedules,
    attendance,
    selectedDate,
    geoLogs,
    leaveRequests,
    serviceSchedules,
    serviceOrders,
    trainings,
    hrSettings,
  ]);

  const summary = useMemo(() => {
    let sede = 0;
    let campo = 0;
    let absent = 0;
    let late = 0;
    dailyMatrix.forEach(({ classified }) => {
      if (classified.workMode === "campo_os" || classified.workMode === "externo") {
        campo += 1;
      } else if (classified.workMode === "sede") {
        sede += 1;
      }
      if (classified.status === "absent") absent += 1;
      if (classified.status === "late") late += 1;
    });
    return { sede, campo, absent, late, total: dailyMatrix.length };
  }, [dailyMatrix]);

  const openNewSchedule = () => {
    setEditingSchedule(null);
    setForm({
      name: "",
      type: "fixo",
      startTime: "08:00",
      endTime: "17:00",
      breakMinutes: 60,
      dailyHours: 8,
      weeklyDays: [1, 2, 3, 4, 5],
      toleranceMinutes: 15,
      isDefault: workSchedules.length === 0,
      active: true,
    });
    setShowModal(true);
  };

  const openEditSchedule = (w: WorkSchedule) => {
    setEditingSchedule(w);
    setForm({
      name: w.name,
      type: w.type,
      startTime: w.startTime,
      endTime: w.endTime,
      breakMinutes: w.breakMinutes,
      dailyHours: w.dailyHours,
      weeklyDays: w.weeklyDays || [1, 2, 3, 4, 5],
      toleranceMinutes: w.toleranceMinutes,
      isDefault: Boolean(w.isDefault),
      active: w.active !== false,
    });
    setShowModal(true);
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showToast?.("Indique o nome da escala/horário.", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        type: form.type,
        startTime: form.startTime,
        endTime: form.endTime,
        breakMinutes: Number(form.breakMinutes) || 0,
        dailyHours: Number(form.dailyHours) || 8,
        weeklyDays: form.weeklyDays,
        toleranceMinutes: Number(form.toleranceMinutes) || 15,
        isDefault: form.isDefault,
        active: form.active,
        branchId: branchId || "",
        updatedAt: new Date().toISOString(),
      };
      if (editingSchedule) {
        await updateDoc(doc(db, "work_schedules", editingSchedule.id), payload);
        showToast?.("Horário atualizado com sucesso!", "success");
      } else {
        await addDoc(collection(db, "work_schedules"), {
          ...payload,
          createdAt: new Date().toISOString(),
        });
        showToast?.("Horário criado com sucesso!", "success");
      }
      setShowModal(false);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar horário.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSchedule = async (w: WorkSchedule) => {
    try {
      await deleteDoc(doc(db, "work_schedules", w.id));
      showToast?.(`Horário "${w.name}" eliminado.`, "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao eliminar horário.", "error");
    }
  };

  const handleSaveAttendanceAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setSaving(true);
    try {
      const overtimeMinutes = Math.round((Number(adjustTarget.overtimeHours) || 0) * 60);
      const lateMinutes = Math.round(Number(adjustTarget.lateMinutes) || 0);
      const payload = {
        employeeId: adjustTarget.employee.id,
        employeeName: adjustTarget.employee.name,
        userId: adjustTarget.employee.userId || "",
        employeeUserId: adjustTarget.employee.userId || "",
        date: selectedDate,
        status: adjustTarget.currentStatus,
        workMode: adjustTarget.workMode,
        source: "manual" as const,
        overtimeMinutes,
        lateMinutes,
        isJustified:
          adjustTarget.workMode === "justificada" ||
          adjustTarget.workMode === "ferias",
        notes: adjustTarget.notes.trim(),
        branchId: branchId || "",
        updatedAt: new Date().toISOString(),
      };
      if (adjustTarget.existingId) {
        await updateDoc(doc(db, "attendance", adjustTarget.existingId), payload);
      } else {
        await addDoc(collection(db, "attendance"), {
          ...payload,
          createdAt: new Date().toISOString(),
        });
      }
      showToast?.(
        `Assiduidade de ${adjustTarget.employee.name} atualizada.`,
        "success",
      );
      setAdjustTarget(null);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar assiduidade.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSyncFieldPresenceBatch = async () => {
    const candidates = dailyMatrix.filter(
      (row) =>
        !row.existingManual &&
        (row.classified.source === "auto_os" || row.classified.source === "geo") &&
        row.classified.status !== "absent",
    );
    if (candidates.length === 0) {
      showToast?.(
        "Todos os registos automáticos de OS/GPS desta data já estão consolidados.",
        "info",
      );
      return;
    }
    setSaving(true);
    try {
      for (const row of candidates) {
        await addDoc(collection(db, "attendance"), {
          employeeId: row.employee.id,
          employeeName: row.employee.name,
          userId: row.employee.userId || "",
          employeeUserId: row.employee.userId || "",
          date: selectedDate,
          status: row.classified.status,
          workMode: row.classified.workMode,
          source: row.classified.source,
          checkIn: row.classified.checkIn || "",
          checkOut: row.classified.checkOut || "",
          workedMinutes: row.classified.workedMinutes,
          overtimeMinutes: row.classified.overtimeMinutes,
          lateMinutes: row.classified.lateMinutes,
          serviceOrderId: row.classified.serviceOrderId || "",
          osNumber: row.classified.osNumber || "",
          scheduleId: row.classified.scheduleId || "",
          notes: row.classified.reason,
          branchId: branchId || "",
          createdAt: new Date().toISOString(),
        });
      }
      showToast?.(
        `${candidates.length} presença(s) de Sede/Campo consolidadas para ${selectedDate}.`,
        "success",
      );
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao consolidar presenças.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleExportMatrixExcel = () => {
    const rows = dailyMatrix.map(({ employee, schedule, classified }) => ({
      Data: selectedDate,
      Colaborador: employee.name,
      Departamento: employee.department || "Geral",
      Escala: schedule?.name || "Padrão",
      Estado: classified.status,
      Modo_Trabalho: WORK_MODE_LABELS[classified.workMode] || classified.workMode,
      Origem: classified.source,
      Entrada: classified.checkIn || "-",
      Saida: classified.checkOut || "-",
      OS_Associada: classified.osNumber || "-",
      Horas_Trabalhadas: (classified.workedMinutes / 60).toFixed(1),
      Atraso_Min: classified.lateMinutes,
      Horas_Extras_Min: classified.overtimeMinutes,
      Motivo: classified.reason,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Assiduidade_Consolidada");
    XLSX.writeFile(wb, `Assiduidade_Sede_Campo_${selectedDate}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Assiduidade Unificada (Sede + Campo / OS) & Horários
          </h2>
          <p className="text-xs font-medium text-slate-500">
            Técnicos em atendimento externo com OS ou agendamento ativo são contabilizados em serviço sem penalização falsa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none tabular-nums"
          />
          <button
            onClick={handleSyncFieldPresenceBatch}
            disabled={saving}
            className="px-3.5 py-2 rounded-xl bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-brand-600 transition-colors disabled:opacity-50"
          >
            <CheckCircle2 size={14} /> Consolidar Ponto OS / GPS
          </button>
          <button
            onClick={handleExportMatrixExcel}
            className="px-3.5 py-2 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-500/20"
          >
            <Download size={14} /> Exportar Mapa
          </button>
          <button
            onClick={openNewSchedule}
            className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-slate-800"
          >
            <Plus size={14} /> Novo Horário
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Equipa Ativa</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {summary.total}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Na Sede / Oficina</p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {summary.sede}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Em Campo / OS Externa</p>
          <p className="text-2xl font-black text-brand-500 mt-1 tabular-nums">
            {summary.campo}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Atrasos Detetados</p>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            {summary.late}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Sem Registo / Falta</p>
          <p className="text-2xl font-black text-red-600 dark:text-red-400 mt-1 tabular-nums">
            {summary.absent}
          </p>
        </Card>
      </div>

      {/* Work Schedules Strip */}
      <Card
        title="Horários e Escalas de Trabalho"
        subtitle="Turnos fixos, equipas técnicas de campo e tolerâncias aplicáveis"
      >
        {workSchedules.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">
            Nenhuma escala personalizada criada — o sistema usa a escala padrão (08:00–17:00, 8h/dia, Seg–Sex, tolerância 15 min).
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {workSchedules.map((w) => (
              <div
                key={w.id}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 flex items-start justify-between gap-2 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Clock size={14} className="text-brand-500" />
                    <span className="font-black text-slate-900 dark:text-white">
                      {w.name}
                    </span>
                    {w.isDefault && <Badge variant="info">Padrão</Badge>}
                  </div>
                  <p className="text-slate-500 mt-1 tabular-nums">
                    {w.startTime} – {w.endTime} • {w.dailyHours}h/dia • Tolerância {w.toleranceMinutes}m
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5 uppercase font-bold">
                    {w.type} •{" "}
                    {WEEKDAY_LABELS.filter((d) => (w.weeklyDays || []).includes(d.day))
                      .map((d) => d.label)
                      .join(", ")}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditSchedule(w)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-brand-500"
                  >
                    <Edit3 size={13} />
                  </button>
                  <button
                    onClick={() => handleDeleteSchedule(w)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-500"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Consolidated Daily Attendance Table */}
      <Card
        title={`Mapa Diário Consolidado (${selectedDate})`}
        subtitle="Combina registo manual, ponto GPS (GeoTimeTracking), férias/formação e OS externas"
      >
        <div className="mb-4 relative max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar colaborador..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs outline-none"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/60 text-slate-400 uppercase text-[10px] font-black">
                <th className="py-2.5 pr-4">Colaborador</th>
                <th className="py-2.5 pr-4">Estado</th>
                <th className="py-2.5 pr-4">Modo / Local</th>
                <th className="py-2.5 pr-4">OS / GPS</th>
                <th className="py-2.5 pr-4">Horas / Extra / Atraso</th>
                <th className="py-2.5 pr-4">Origem</th>
                <th className="py-2.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {dailyMatrix.map(({ employee, classified, existingManual }) => (
                <tr key={employee.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                  <td className="py-3 pr-4">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {employee.name}
                    </p>
                    <p className="text-[10px] text-slate-400 uppercase">
                      {employee.function || employee.role} • {employee.department || "Geral"}
                    </p>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge
                      variant={
                        classified.status === "present"
                          ? "success"
                          : classified.status === "late"
                            ? "warning"
                            : classified.status === "half_day"
                              ? "info"
                              : "error"
                      }
                    >
                      {classified.status === "present"
                        ? "Presente"
                        : classified.status === "late"
                          ? "Atraso"
                          : classified.status === "half_day"
                            ? "Meio Dia"
                            : "Falta"}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4 font-bold">
                    <span className="inline-flex items-center gap-1">
                      {classified.workMode === "campo_os" ? (
                        <Wrench size={12} className="text-brand-500" />
                      ) : classified.workMode === "externo" ? (
                        <MapPin size={12} className="text-indigo-500" />
                      ) : null}
                      {WORK_MODE_LABELS[classified.workMode]}
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    {classified.osNumber ? (
                      <Badge variant="info">OS {classified.osNumber}</Badge>
                    ) : classified.checkIn ? (
                      <span className="tabular-nums text-slate-600 dark:text-slate-300">
                        {classified.checkIn} → {classified.checkOut || "..."}
                      </span>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>
                  <td className="py-3 pr-4 tabular-nums">
                    <span>{(classified.workedMinutes / 60).toFixed(1)}h</span>
                    {classified.overtimeMinutes > 0 && (
                      <span className="ml-2 text-emerald-600 font-bold">
                        +{(classified.overtimeMinutes / 60).toFixed(1)}h extra
                      </span>
                    )}
                    {classified.lateMinutes > 0 && (
                      <span className="ml-2 text-amber-600 font-bold">
                        {classified.lateMinutes}m atraso
                      </span>
                    )}
                  </td>
                  <td className="py-3 pr-4 text-[11px] text-slate-500 max-w-[220px] truncate" title={classified.reason}>
                    {classified.reason}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      onClick={() =>
                        setAdjustTarget({
                          employee,
                          currentStatus: classified.status,
                          workMode: classified.workMode,
                          overtimeHours: (classified.overtimeMinutes / 60).toFixed(1),
                          lateMinutes: String(classified.lateMinutes || 0),
                          notes: existingManual?.notes || classified.reason,
                          existingId: existingManual?.id,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-brand-500/10 hover:text-brand-500 font-bold"
                    >
                      Ajustar / Extras
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Work Schedule Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black uppercase text-slate-900 dark:text-white">
                {editingSchedule ? "Editar Escala / Horário" : "Nova Escala / Horário"}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveSchedule} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Nome da Escala *
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Ex: Equipa Técnica Campo"
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Tipo
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm((p) => ({ ...p, type: e.target.value as any }))}
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                  >
                    <option value="fixo">Fixo (Sede)</option>
                    <option value="campo">Equipa de Campo (OS)</option>
                    <option value="turnos">Turnos</option>
                    <option value="flexivel">Flexível</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">Entrada</label>
                  <input
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
                    className="w-full mt-1 p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">Saída</label>
                  <input
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))}
                    className="w-full mt-1 p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">Horas/Dia</label>
                  <input
                    type="number"
                    step="0.5"
                    value={form.dailyHours}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, dailyHours: Number(e.target.value) }))
                    }
                    className="w-full mt-1 p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Tolerância (m)
                  </label>
                  <input
                    type="number"
                    value={form.toleranceMinutes}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, toleranceMinutes: Number(e.target.value) }))
                    }
                    className="w-full mt-1 p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px] block mb-1.5">
                  Dias de Trabalho
                </label>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAY_LABELS.map((d) => {
                    const checked = form.weeklyDays.includes(d.day);
                    return (
                      <button
                        type="button"
                        key={d.day}
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            weeklyDays: checked
                              ? p.weeklyDays.filter((x) => x !== d.day)
                              : [...p.weeklyDays, d.day],
                          }))
                        }
                        className={`px-3 py-1.5 rounded-lg font-bold border ${
                          checked
                            ? "bg-brand-500 text-white border-brand-500"
                            : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500"
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className="flex items-center gap-2 font-bold">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.checked }))}
                />
                Definir como escala padrão da empresa
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-brand-500 text-white font-bold hover:bg-brand-600"
                >
                  Guardar Escala
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Attendance Manual Adjustment Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase text-slate-900 dark:text-white">
                Ajustar Assiduidade — {adjustTarget.employee.name}
              </h3>
              <button onClick={() => setAdjustTarget(null)} className="text-slate-400">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveAttendanceAdjustment} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">Estado</label>
                  <select
                    value={adjustTarget.currentStatus}
                    onChange={(e) =>
                      setAdjustTarget((p) =>
                        p ? { ...p, currentStatus: e.target.value as any } : null,
                      )
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="present">Presente</option>
                    <option value="late">Atraso</option>
                    <option value="half_day">Meio Dia</option>
                    <option value="absent">Falta</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Modo / Enquadramento
                  </label>
                  <select
                    value={adjustTarget.workMode}
                    onChange={(e) =>
                      setAdjustTarget((p) =>
                        p ? { ...p, workMode: e.target.value as any } : null,
                      )
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="sede">Sede / Oficina</option>
                    <option value="campo_os">Campo / OS Externa</option>
                    <option value="externo">Externo</option>
                    <option value="justificada">Falta Justificada</option>
                    <option value="ferias">Férias</option>
                    <option value="formacao">Formação</option>
                    <option value="folga">Folga</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Horas Extras (h)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={adjustTarget.overtimeHours}
                    onChange={(e) =>
                      setAdjustTarget((p) =>
                        p ? { ...p, overtimeHours: e.target.value } : null,
                      )
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Atraso (min)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={adjustTarget.lateMinutes}
                    onChange={(e) =>
                      setAdjustTarget((p) =>
                        p ? { ...p, lateMinutes: e.target.value } : null,
                      )
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Justificativa / Nota
                </label>
                <textarea
                  rows={2}
                  value={adjustTarget.notes}
                  onChange={(e) =>
                    setAdjustTarget((p) => (p ? { ...p, notes: e.target.value } : null))
                  }
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-brand-500 text-white font-bold hover:bg-brand-600"
                >
                  Confirmar Registo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
