import React, { useState, useMemo } from "react";
import { ArrowLeft, Download } from "lucide-react";
import { Employee, Attendance } from "../types";

interface AttendanceViewProps {
  employees: Employee[];
  attendance: Attendance[];
  onSave: (data: any) => void;
  onBack: () => void;
  onExport: () => void;
}

export function AttendanceView({
  employees,
  attendance,
  onSave,
  onBack,
  onExport,
}: AttendanceViewProps) {
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0],
  );

  const dailyAttendance = useMemo(() => {
    return attendance.filter((a) => a.date === selectedDate);
  }, [attendance, selectedDate]);

  const handleMark = async (
    employeeId: string,
    employeeName: string,
    status: "present" | "absent" | "late" | "half_day",
  ) => {
    const existing = dailyAttendance.find((a) => a.employeeId === employeeId);

    const data = {
      employeeId,
      employeeName,
      date: selectedDate,
      status,
      createdAt: new Date().toISOString(),
    };

    if (existing) {
      onSave({ ...data, id: existing.id });
    } else {
      onSave(data);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 text-slate-400 hover:text-brand-accent transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <h2 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Controlo de Assiduidade
          </h2>
        </div>
        <button
          onClick={onExport}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20"
        >
          <Download size={14} /> Exportar Excel
        </button>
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
            className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-brand-accent/20"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {employees
          .filter((e) => e.status === "active")
          .map((emp) => {
            const record = dailyAttendance.find((a) => a.employeeId === emp.id);
            return (
              <div
                key={emp.id}
                className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm"
              >
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                      {emp.name}
                    </h3>
                    <p className="text-[10px] text-slate-400 uppercase font-black tracking-widest">
                      {emp.role}
                    </p>
                  </div>
                  {record && (
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[8px] font-black uppercase tracking-wider ${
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
                  )}
                </div>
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
