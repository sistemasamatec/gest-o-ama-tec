import React, { useState, useMemo } from "react";
import { ArrowLeft, Download, Sparkles, Wrench } from "lucide-react";
import {
  Employee,
  Attendance,
  ServiceOrder,
  ServiceSchedule,
  LeaveRequest,
  WorkSchedule,
} from "../types";
import {
  classifyDailyAttendance,
  GeoAttendanceLogLike,
  isEmployeeActiveStatus,
} from "../lib/hrManagement";

interface AttendanceViewProps {
  employees: Employee[];
  attendance: Attendance[];
  serviceOrders?: ServiceOrder[];
  serviceSchedules?: ServiceSchedule[];
  geoLogs?: GeoAttendanceLogLike[];
  leaveRequests?: LeaveRequest[];
  workSchedules?: WorkSchedule[];
  onSave: (data: any) => void;
  onBack: () => void;
  onExport: () => void;
}

export function AttendanceView({
  employees,
  attendance,
  serviceOrders = [],
  serviceSchedules = [],
  geoLogs = [],
  leaveRequests = [],
  workSchedules = [],
  onSave,
  onBack,
  onExport,
}: AttendanceViewProps) {
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0],
  );

  const dailyAttendance = useMemo(() => {
    return attendance.filter((a) => String(a.date).slice(0, 10) === selectedDate);
  }, [attendance, selectedDate]);

  const activeEmployees = useMemo(
    () => employees.filter((e) => isEmployeeActiveStatus(e.status)),
    [employees],
  );

  const classifiedMap = useMemo(() => {
    const map: Record<string, ReturnType<typeof classifyDailyAttendance>> = {};
    const defaultSchedule = workSchedules.find((w) => w.isDefault);
    activeEmployees.forEach((emp) => {
      const sched = workSchedules.find((w) => w.id === emp.workScheduleId) || defaultSchedule;
      map[emp.id] = classifyDailyAttendance({
        employee: emp,
        date: selectedDate,
        manualAttendance: attendance,
        geoLogs,
        leaveRequests,
        serviceSchedules,
        serviceOrders,
        workSchedule: sched,
      });
    });
    return map;
  }, [
    activeEmployees,
    attendance,
    geoLogs,
    leaveRequests,
    serviceSchedules,
    serviceOrders,
    workSchedules,
    selectedDate,
  ]);

  const handleMark = async (
    employeeId: string,
    employeeName: string,
    status: "present" | "absent" | "late" | "half_day",
  ) => {
    const existing = dailyAttendance.find((a) => a.employeeId === employeeId);
    const hint = classifiedMap[employeeId];

    const data = {
      employeeId,
      employeeName,
      date: selectedDate,
      status,
      workMode:
        status === "absent"
          ? "justificada"
          : hint?.workMode === "campo_os" || hint?.workMode === "externo"
            ? hint.workMode
            : "sede",
      source: "manual" as const,
      osNumber: hint?.osNumber || existing?.osNumber || "",
      serviceOrderId: hint?.serviceOrderId || existing?.serviceOrderId || "",
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (existing) {
      onSave({ ...data, id: existing.id });
    } else {
      onSave(data);
    }
  };

  const handleApplyAutoField = () => {
    activeEmployees.forEach((emp) => {
      const existing = dailyAttendance.find((a) => a.employeeId === emp.id);
      if (existing) return;
      const hint = classifiedMap[emp.id];
      if (hint && hint.status !== "absent" && hint.workMode !== "folga") {
        onSave({
          employeeId: emp.id,
          employeeName: emp.name,
          userId: emp.userId || "",
          date: selectedDate,
          status: hint.status,
          workMode: hint.workMode,
          source: hint.source,
          checkIn: hint.checkIn || "",
          checkOut: hint.checkOut || "",
          workedMinutes: hint.workedMinutes,
          overtimeMinutes: hint.overtimeMinutes,
          lateMinutes: hint.lateMinutes,
          serviceOrderId: hint.serviceOrderId || "",
          osNumber: hint.osNumber || "",
          notes: hint.reason,
          createdAt: new Date().toISOString(),
        });
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 text-slate-400 hover:text-brand-accent transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <h2 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Controlo de Assiduidade (Sede & Campo)
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleApplyAutoField}
            className="flex items-center gap-2 px-4 py-2 bg-brand-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-brand-600 transition-all shadow-lg shadow-brand-500/20"
          >
            <Sparkles size={14} /> Consolidar Campo / GPS
          </button>
          <button
            onClick={onExport}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20"
          >
            <Download size={14} /> Exportar Excel
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 p-4 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
            Selecionar Data
          </p>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-brand-accent/20 tabular-nums"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {activeEmployees.map((emp) => {
          const record = dailyAttendance.find((a) => a.employeeId === emp.id);
          const hint = classifiedMap[emp.id];
          return (
            <div
              key={emp.id}
              className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm truncate">
                    {emp.name}
                  </h3>
                  <p className="text-[10px] text-slate-400 uppercase font-black tracking-widest truncate">
                    {emp.function || emp.role}
                  </p>
                </div>
                {record ? (
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[8px] font-black uppercase tracking-wider shrink-0 ${
                      record.status === "present"
                        ? "bg-emerald-100 text-emerald-600"
                        : record.status === "absent"
                          ? "bg-red-100 text-red-600"
                          : "bg-amber-100 text-amber-600"
                    }`}
                  >
                    {record.status === "present"
                      ? "Presente"
                      : record.status === "absent"
                        ? "Falta"
                        : record.status === "late"
                          ? "Atraso"
                          : "Meio Dia"}
                  </span>
                ) : hint && hint.workMode === "campo_os" ? (
                  <span className="px-2 py-0.5 rounded-lg text-[8px] font-black uppercase tracking-wider bg-brand-500/10 text-brand-500 flex items-center gap-1 shrink-0">
                    <Wrench size={10} /> Campo OS
                  </span>
                ) : hint && hint.workMode === "ferias" ? (
                  <span className="px-2 py-0.5 rounded-lg text-[8px] font-black uppercase tracking-wider bg-amber-100 text-amber-700 shrink-0">
                    Férias
                  </span>
                ) : null}
              </div>

              {(record?.osNumber || hint?.osNumber || hint?.checkIn) && (
                <div className="text-[10px] font-bold text-slate-500 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-1.5 rounded-lg flex items-center justify-between">
                  <span className="truncate">
                    {record?.osNumber || hint?.osNumber
                      ? `OS ${record?.osNumber || hint?.osNumber}`
                      : hint?.reason}
                  </span>
                  {hint?.checkIn && (
                    <span className="tabular-nums text-slate-400 ml-2">
                      {hint.checkIn}
                    </span>
                  )}
                </div>
              )}

              <div className="grid grid-cols-4 gap-2">
                <button
                  onClick={() => handleMark(emp.id, emp.name, "present")}
                  className={`py-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all ${
                    record?.status === "present"
                      ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/20"
                      : "bg-slate-50 dark:bg-slate-900 text-slate-400 hover:bg-emerald-50"
                  }`}
                >
                  Presente
                </button>
                <button
                  onClick={() => handleMark(emp.id, emp.name, "absent")}
                  className={`py-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all ${
                    record?.status === "absent"
                      ? "bg-red-500 text-white shadow-lg shadow-red-500/20"
                      : "bg-slate-50 dark:bg-slate-900 text-slate-400 hover:bg-red-50"
                  }`}
                >
                  Falta
                </button>
                <button
                  onClick={() => handleMark(emp.id, emp.name, "late")}
                  className={`py-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all ${
                    record?.status === "late"
                      ? "bg-amber-500 text-white shadow-lg shadow-amber-500/20"
                      : "bg-slate-50 dark:bg-slate-900 text-slate-400 hover:bg-amber-50"
                  }`}
                >
                  Atraso
                </button>
                <button
                  onClick={() => handleMark(emp.id, emp.name, "half_day")}
                  className={`py-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all ${
                    record?.status === "half_day"
                      ? "bg-indigo-500 text-white shadow-lg shadow-indigo-500/20"
                      : "bg-slate-50 dark:bg-slate-900 text-slate-400 hover:bg-indigo-50"
                  }`}
                >
                  Meio Dia
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
