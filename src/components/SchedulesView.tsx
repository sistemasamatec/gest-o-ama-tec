import React, { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  LayoutGrid,
  List,
  Map,
  MapPin,
  Plus,
  Search,
  Settings,
  TrendingUp,
  User as UserIcon,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  AppNotification,
  AppUser,
  Client,
  Employee,
  LeaveRequest,
  ScheduleServiceTypeConfig,
  ServiceOrder,
  ServiceSchedule,
  TechnicianWorkBlock,
} from "../types";
import { googleSignIn, getAccessToken } from "../contexts/AuthContext";
import { createCalendarEvent } from "../lib/googleCalendar";
import { Card } from "../ui/Card";
import { DenseTable } from "../ui/DenseTable";
import {
  COMPANY_TIMEZONE,
  DEFAULT_SERVICE_TYPE_CONFIGS,
  extractLuandaDateAndTime,
  getInitials,
  getScheduleStatusMeta,
  normalizeScheduleStatus,
  SCHEDULE_STATUS_META,
} from "../lib/schedulingUtils";
import { canPerformAction } from "../utils/rbac";
import {
  fetchNotificationChannelStatus,
  type NotificationChannelStatusMap,
} from "../services/notificationService";
import type { ScheduleOperatorContext } from "../services/schedulingService";
import { ScheduleFormModal } from "./schedules/ScheduleFormModal";
import { ScheduleDetailDrawer } from "./schedules/ScheduleDetailDrawer";
import { ScheduleConfigModal } from "./schedules/ScheduleConfigModal";

// Fix Leaflet icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

interface SchedulesViewProps {
  schedules: ServiceSchedule[];
  employees?: Employee[];
  clients?: Client[];
  leaveRequests?: LeaveRequest[];
  workBlocks?: TechnicianWorkBlock[];
  serviceOrders?: ServiceOrder[];
  serviceTypeConfigs?: ScheduleServiceTypeConfig[];
  notifications?: AppNotification[];
  currentUser?: AppUser | null;
  onConvertToOS?: (schedule: ServiceSchedule) => void;
  onCancel?: (id: string) => void;
  onUpdateSchedule?: (id: string, updates: Partial<ServiceSchedule>) => void;
  onOpenOS?: (osId: string) => void;
  showToast?: (message: string, type?: "success" | "error" | "warning" | "info") => void;
  loading?: boolean;
}

export function SchedulesSkeleton() {
  return (
    <div className="space-y-6 max-w-[1600px] mx-auto animate-pulse">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-2">
          <div className="h-7 w-64 bg-slate-200 dark:bg-slate-700 rounded-xl" />
          <div className="h-3.5 w-80 max-w-full bg-slate-100 dark:bg-slate-700/60 rounded" />
        </div>
        <div className="flex gap-2">
          <div className="h-10 w-36 bg-slate-200 dark:bg-slate-700 rounded-xl" />
          <div className="h-10 w-44 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
        </div>
      </div>
      <div className="h-12 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/60 dark:border-slate-700/60" />
      <div className="h-96 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/60 dark:border-slate-700/60" />
    </div>
  );
}

const DAY_HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // 07:00 - 20:00

export function SchedulesView({
  schedules,
  employees = [],
  clients = [],
  leaveRequests = [],
  workBlocks = [],
  serviceOrders = [],
  serviceTypeConfigs = [],
  notifications = [],
  currentUser,
  onOpenOS,
  showToast,
  loading: propsLoading,
}: SchedulesViewProps) {
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  useEffect(() => {
    if (schedules && schedules.length > 0) {
      setIsInitialLoading(false);
      return;
    }
    const timer = setTimeout(() => setIsInitialLoading(false), 250);
    return () => clearTimeout(timer);
  }, [schedules]);

  const isLoading = propsLoading !== undefined ? propsLoading : isInitialLoading;

  const operator: ScheduleOperatorContext = useMemo(
    () => ({
      uid: currentUser?.uid || currentUser?.id || "system",
      name: currentUser?.name || (currentUser as any)?.displayName || currentUser?.email || "Operador",
      email: currentUser?.email || null,
      role: (currentUser?.role || "tecnico") as any,
      companyId: currentUser?.companyId || "amatec",
      branchId: currentUser?.branchId || null,
    }),
    [currentUser]
  );

  const canCreate = canPerformAction(operator.role, "create_schedule");
  const canConfig = canPerformAction(operator.role, "manage_schedule_config");

  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<"day" | "week" | "month" | "list">("month");
  const [servicesActiveTab, setServicesActiveTab] = useState<"schedules" | "charts" | "map" | "notifications">("schedules");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("active");
  const [selectedTech, setSelectedTech] = useState<string>("all");
  const [filterPriority, setFilterPriority] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterStartDate, setFilterStartDate] = useState<string>("");
  const [filterEndDate, setFilterEndDate] = useState<string>("");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(false);

  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [selectedSchedule, setSelectedSchedule] = useState<ServiceSchedule | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<ServiceSchedule | null>(null);
  const [configOpen, setConfigOpen] = useState(false);

  const [channelStatus, setChannelStatus] = useState<NotificationChannelStatusMap | null>(null);
  useEffect(() => {
    if (servicesActiveTab === "notifications") {
      fetchNotificationChannelStatus().then(setChannelStatus).catch(() => null);
    }
  }, [servicesActiveTab]);

  // Keep selectedSchedule synced with real-time snapshot updates
  useEffect(() => {
    if (!selectedSchedule) return;
    const latest = schedules.find((s) => s.id === selectedSchedule.id);
    if (latest) setSelectedSchedule(latest);
  }, [schedules, selectedSchedule?.id]);

  const effectiveServiceTypes = useMemo(
    () => (serviceTypeConfigs.length > 0 ? serviceTypeConfigs : DEFAULT_SERVICE_TYPE_CONFIGS),
    [serviceTypeConfigs]
  );

  const nextPeriod = () => {
    if (viewMode === "month") setCurrentDate(addMonths(currentDate, 1));
    else if (viewMode === "week") setCurrentDate(addDays(currentDate, 7));
    else setCurrentDate(addDays(currentDate, 1));
  };

  const prevPeriod = () => {
    if (viewMode === "month") setCurrentDate(subMonths(currentDate, 1));
    else if (viewMode === "week") setCurrentDate(subDays(currentDate, 7));
    else setCurrentDate(subDays(currentDate, 1));
  };

  const today = () => setCurrentDate(new Date());

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schedules
      .filter((s) => {
        const normStatus = normalizeScheduleStatus(s.status);
        const statusLabel = getScheduleStatusMeta(s.status).label.toLowerCase();
        const techNames = [
          s.technicianName,
          ...(s.technicianNames || []),
          ...(s.team?.map((m) => m.name) || []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        const matchesSearch =
          !q ||
          s.clientName?.toLowerCase().includes(q) ||
          s.clientPhone?.toLowerCase().includes(q) ||
          s.device?.toLowerCase().includes(q) ||
          s.scheduleNumber?.toLowerCase().includes(q) ||
          s.osNumber?.toLowerCase().includes(q) ||
          s.serviceOrderNumber?.toLowerCase().includes(q) ||
          techNames.includes(q) ||
          statusLabel.includes(q) ||
          normStatus.includes(q);

        let matchesStatus = true;
        if (statusFilter === "active") {
          matchesStatus = !["cancelled", "cancelado", "concluido", "converted"].includes(normStatus);
        } else if (statusFilter !== "all") {
          matchesStatus = normStatus === statusFilter;
        }

        const matchesTech =
          selectedTech === "all" ||
          s.technicianId === selectedTech ||
          s.technicianIds?.includes(selectedTech) ||
          Boolean(s.team?.some((m) => m.id === selectedTech));

        const matchesPriority =
          filterPriority === "all" || (s.priority || "normal").toLowerCase() === filterPriority;

        const matchesType =
          filterType === "all" || (s.serviceType || "").toLowerCase() === filterType.toLowerCase();

        let matchesDate = true;
        const schedMs = new Date(s.scheduledDate || s.createdAt).getTime();
        if (filterStartDate) {
          matchesDate = matchesDate && schedMs >= new Date(`${filterStartDate}T00:00:00`).getTime();
        }
        if (filterEndDate) {
          matchesDate = matchesDate && schedMs <= new Date(`${filterEndDate}T23:59:59`).getTime();
        }

        return matchesSearch && matchesStatus && matchesTech && matchesPriority && matchesType && matchesDate;
      })
      .sort((a, b) => new Date(a.scheduledDate || a.createdAt).getTime() - new Date(b.scheduledDate || b.createdAt).getTime());
  }, [schedules, search, statusFilter, selectedTech, filterPriority, filterType, filterStartDate, filterEndDate]);

  const pendingRequestsCount = useMemo(
    () =>
      schedules.filter(
        (s) => s.rescheduleRequest?.status === "pending" || s.cancelRequest?.status === "pending"
      ).length,
    [schedules]
  );

  const syncWithGoogle = async (schedule: ServiceSchedule) => {
    if (!window.confirm(`Deseja adicionar o agendamento de "${schedule.clientName}" ao seu Google Calendar?`)) {
      return;
    }
    try {
      setSyncingId(schedule.id);
      let token = (await getAccessToken()) || "";
      if (!token) {
        const result = await googleSignIn();
        token = result?.accessToken || "";
      }
      if (!token) throw new Error("Não foi possível obter o token da conta Google.");
      await createCalendarEvent(schedule);
      showToast ? showToast("Sincronizado com Google Calendar!", "success") : toast.success("Sincronizado com Google Calendar!");
    } catch (error: any) {
      showToast ? showToast(error?.message || "Erro ao sincronizar.", "error") : toast.error(error?.message || "Erro ao sincronizar.");
    } finally {
      setSyncingId(null);
    }
  };

  // --- VIEWS ---
  const renderDayView = () => {
    const daySchedules = filtered.filter((s) => isSameDay(new Date(s.scheduledDate || s.createdAt), currentDate));
    return (
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-800/80">
          <div>
            <p className="text-xs font-black uppercase text-slate-800 dark:text-white">
              {format(currentDate, "EEEE, d 'de' MMMM yyyy", { locale: ptBR })}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {daySchedules.length} {daySchedules.length === 1 ? "agendamento" : "agendamentos"} neste dia
            </p>
          </div>
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setEditingSchedule(null);
                setFormOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1"
            >
              <Plus size={14} /> Agendar
            </button>
          )}
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
          {DAY_HOURS.map((hour) => {
            const hourStr = String(hour).padStart(2, "0");
            const slotItems = daySchedules.filter((s) => {
              const dt = extractLuandaDateAndTime(s.scheduledDate || s.createdAt);
              return dt.time.startsWith(hourStr);
            });
            return (
              <div key={hour} className="flex min-h-[68px]">
                <div className="w-20 shrink-0 py-3 px-3 border-r border-slate-100 dark:border-slate-700/60 text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                  {hourStr}:00
                </div>
                <div className="flex-1 p-2 flex flex-wrap gap-2">
                  {slotItems.map((s) => {
                    const meta = getScheduleStatusMeta(s.status);
                    const dt = extractLuandaDateAndTime(s.scheduledDate || s.createdAt);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSchedule(s)}
                        className="text-left p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 transition-all min-w-[220px] flex-1 max-w-md"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            {dt.time} • {s.scheduleNumber || s.osNumber}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                        </div>
                        <p className="text-xs font-black text-slate-900 dark:text-white truncate">{s.clientName}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {s.device} {s.technicianName ? `• ${s.technicianName}` : "• Técnico pendente"}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderWeekView = () => {
    const start = startOfWeek(currentDate, { weekStartsOn: 1 });
    const end = endOfWeek(currentDate, { weekStartsOn: 1 });
    const days: Date[] = [];
    let d = start;
    while (d <= end) {
      days.push(d);
      d = addDays(d, 1);
    }

    return (
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 shadow-sm overflow-x-auto">
        <div className="min-w-[780px] grid grid-cols-7 divide-x divide-slate-100 dark:divide-slate-700">
          {days.map((dayItem) => {
            const isTodayDay = isSameDay(dayItem, new Date());
            const daySchedules = filtered.filter((s) => isSameDay(new Date(s.scheduledDate || s.createdAt), dayItem));
            return (
              <div key={dayItem.toISOString()} className="min-h-[420px] flex flex-col">
                <div className="p-2.5 text-center border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
                  <p className="text-[10px] font-black uppercase text-slate-400">
                    {format(dayItem, "EEE", { locale: ptBR })}
                  </p>
                  <p className={`text-sm font-black ${isTodayDay ? "text-indigo-600 dark:text-indigo-400" : "text-slate-900 dark:text-white"}`}>
                    {format(dayItem, "d MMM", { locale: ptBR })}
                  </p>
                </div>
                <div className="p-2 space-y-2 flex-1">
                  {daySchedules.length === 0 ? (
                    <p className="text-[10px] text-slate-400 text-center pt-4">Livre</p>
                  ) : (
                    daySchedules.map((s) => {
                      const meta = getScheduleStatusMeta(s.status);
                      const dt = extractLuandaDateAndTime(s.scheduledDate || s.createdAt);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSelectedSchedule(s)}
                          className="w-full text-left p-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 transition-all space-y-1"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                              {dt.time}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${meta.badgeClass}`}>
                              {meta.label}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{s.clientName}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{s.device}</p>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderMonthView = () => {
    const start = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
    const days: Date[] = [];
    let d = start;
    while (d <= end) {
      days.push(d);
      d = addDays(d, 1);
    }

    return (
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 shadow-sm overflow-x-auto">
        <div className="min-w-[700px]">
          <div className="grid grid-cols-7 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
            {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((lbl) => (
              <div key={lbl} className="py-2 text-center text-[10px] font-black uppercase tracking-widest text-slate-500">
                {lbl}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 auto-rows-[120px]">
            {days.map((dayItem, idx) => {
              const isTodayDay = isSameDay(dayItem, new Date());
              const isCurrMonth = isSameMonth(dayItem, currentDate);
              const daySchedules = filtered.filter((s) => isSameDay(new Date(s.scheduledDate || s.createdAt), dayItem));

              return (
                <div
                  key={idx}
                  className={`border-r border-b border-slate-100 dark:border-slate-700/50 p-1.5 flex flex-col ${
                    !isCurrMonth ? "bg-slate-50/40 dark:bg-slate-900/20 opacity-50" : ""
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center ${
                        isTodayDay ? "bg-indigo-600 text-white" : "text-slate-500"
                      }`}
                    >
                      {format(dayItem, "d")}
                    </span>
                    {daySchedules.length > 0 && (
                      <span className="text-[9px] font-bold text-slate-400 tabular-nums">{daySchedules.length}</span>
                    )}
                  </div>
                  <div className="space-y-1 overflow-y-auto flex-1 pr-0.5">
                    {daySchedules.map((s) => {
                      const meta = getScheduleStatusMeta(s.status);
                      const dt = extractLuandaDateAndTime(s.scheduledDate || s.createdAt);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSelectedSchedule(s)}
                          className={`w-full text-left text-[10px] px-1.5 py-1 rounded-lg truncate font-bold transition-all hover:brightness-95 ${meta.badgeClass}`}
                          title={`${dt.time} • ${s.clientName} • ${s.device}`}
                        >
                          {dt.time} {s.clientName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderListView = () => {
    return (
      <Card
        title="Agendamentos Consolidados"
        subtitle={`${filtered.length} ${filtered.length === 1 ? "agendamento encontrado" : "agendamentos encontrados"}`}
      >
        {filtered.length === 0 ? (
          <div className="text-center py-12 space-y-2">
            <Calendar size={32} className="mx-auto text-slate-300 dark:text-slate-600" />
            <p className="font-bold text-slate-600 dark:text-slate-400">Nenhum agendamento encontrado.</p>
          </div>
        ) : (
          <DenseTable
            data={filtered}
            columns={[
              {
                header: "Código",
                accessor: (row: ServiceSchedule) => (
                  <button
                    type="button"
                    onClick={() => setSelectedSchedule(row)}
                    className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline text-left"
                  >
                    {row.scheduleNumber || row.osNumber || row.id.slice(0, 8)}
                  </button>
                ),
                sortKey: "scheduleNumber",
              },
              {
                header: "Cliente",
                accessor: (row: ServiceSchedule) => (
                  <div className="cursor-pointer" onClick={() => setSelectedSchedule(row)}>
                    <p className="font-bold text-slate-900 dark:text-white text-xs">{row.clientName}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">{row.clientPhone || "Sem telefone"}</p>
                  </div>
                ),
                sortKey: "clientName",
              },
              {
                header: "Serviço / Equipamento",
                accessor: (row: ServiceSchedule) => (
                  <div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{row.device}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[200px]">{row.defect}</p>
                  </div>
                ),
                sortKey: "device",
              },
              {
                header: "Data & Hora",
                accessor: (row: ServiceSchedule) => {
                  const dt = extractLuandaDateAndTime(row.scheduledDate || row.createdAt);
                  return (
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                      {dt.date} {dt.time} ({row.durationMinutes || 90}m)
                    </span>
                  );
                },
                sortKey: "scheduledDate",
              },
              {
                header: "Equipa Técnica",
                accessor: (row: ServiceSchedule) => {
                  const teamList = row.team && row.team.length > 0 ? row.team : [];
                  if (teamList.length === 0) {
                    const tech = row.technicianId ? employees.find((e) => e.id === row.technicianId) : null;
                    return <span className="text-xs text-slate-500">{tech?.name || "Por atribuir"}</span>;
                  }
                  return (
                    <div className="flex items-center gap-1.5">
                      {teamList.slice(0, 2).map((m) => {
                        const emp = employees.find((e) => e.id === m.id);
                        const photo = emp?.photoUrl || m.photoUrl;
                        return (
                          <div key={m.id} className="flex items-center gap-1">
                            <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden flex items-center justify-center text-[9px] font-black text-slate-700 dark:text-slate-200 shrink-0">
                              {photo ? (
                                <img src={photo} alt={m.name} className="w-full h-full object-cover" />
                              ) : (
                                <span>{getInitials(m.name)}</span>
                              )}
                            </div>
                            <span className="text-xs text-slate-700 dark:text-slate-300 truncate max-w-[90px]">
                              {m.name}
                            </span>
                          </div>
                        );
                      })}
                      {teamList.length > 2 && (
                        <span className="text-[10px] font-bold text-slate-400">+{teamList.length - 2}</span>
                      )}
                    </div>
                  );
                },
                sortKey: "technicianName",
              },
              {
                header: "Estado",
                accessor: (row: ServiceSchedule) => {
                  const meta = getScheduleStatusMeta(row.status);
                  return (
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeClass}`}>
                      {meta.label}
                    </span>
                  );
                },
                sortKey: "status",
              },
              {
                header: "Ações",
                accessor: (row: ServiceSchedule) => (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedSchedule(row)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-indigo-50 text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      Gerir
                    </button>
                    {row.serviceOrderId && onOpenOS && (
                      <button
                        type="button"
                        onClick={() => onOpenOS(row.serviceOrderId!)}
                        className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                        title={`Abrir ${row.serviceOrderNumber || "OS"}`}
                      >
                        <ExternalLink size={14} />
                      </button>
                    )}
                  </div>
                ),
                sortKey: "id",
              },
            ]}
          />
        )}
      </Card>
    );
  };

  // --- ANALYTICS TAB (100% REAL DATA) ---
  const renderChartsTab = () => {
    const statusGroups = [
      { name: "Pendente", value: schedules.filter((s) => ["pending", "pendente_confirmacao", "rascunho"].includes(normalizeScheduleStatus(s.status))).length, color: "#eab308" },
      { name: "Confirmado / Em Curso", value: schedules.filter((s) => ["confirmado", "tecnico_atribuido", "em_deslocacao", "em_atendimento", "reagendado"].includes(normalizeScheduleStatus(s.status))).length, color: "#3b82f6" },
      { name: "Concluído / OS", value: schedules.filter((s) => ["concluido", "converted"].includes(normalizeScheduleStatus(s.status))).length, color: "#10b981" },
      { name: "Cancelado / Ausente", value: schedules.filter((s) => ["cancelled", "cancelado", "cliente_ausente"].includes(normalizeScheduleStatus(s.status))).length, color: "#f43f5e" },
    ];

    const techWorkload = employees
      .filter((e) => !e.status || e.status === "active")
      .map((emp) => ({
        name: emp.name.split(" ")[0],
        agendamentos: schedules.filter(
          (s) => s.technicianId === emp.id || s.technicianIds?.includes(emp.id) || s.team?.some((m) => m.id === emp.id)
        ).length,
      }))
      .slice(0, 10);

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 shadow-sm">
          <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider mb-4">
            Distribuição Real de Agendamentos por Estado ({schedules.length} total)
          </h4>
          {schedules.length === 0 ? (
            <p className="text-xs text-slate-500 py-12 text-center">Sem dados de agendamentos suficientes.</p>
          ) : (
            <div className="h-64 flex flex-col sm:flex-row items-center gap-4">
              <div className="w-full sm:w-1/2 h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusGroups} cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={4} dataKey="value">
                      {statusGroups.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {statusGroups.map((g) => (
                  <div key={g.name} className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: g.color }} />
                    <span>{g.name}: <strong className="tabular-nums">{g.value}</strong></span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 shadow-sm">
          <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider mb-4">
            Carga Real por Técnico (Funcionários Ativos)
          </h4>
          {techWorkload.length === 0 ? (
            <p className="text-xs text-slate-500 py-12 text-center">Sem técnicos ativos registados.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={techWorkload}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis allowDecimals={false} fontSize={11} />
                  <Tooltip />
                  <Bar dataKey="agendamentos" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    );
  };

  // --- MAP TAB (REAL COORDINATES ONLY, NO FAKE TELEMETRY) ---
  const renderMapTab = () => {
    const luandaCenter: [number, number] = [-8.8308, 13.2436];
    const geoSchedules = schedules
      .map((s) => {
        const raw = s.addressDetails?.coordinates;
        if (raw && typeof raw === "object" && "lat" in raw && "lng" in raw) {
          const lat = Number(raw.lat);
          const lng = Number(raw.lng);
          if (!isNaN(lat) && !isNaN(lng) && (lat !== 0 || lng !== 0)) {
            return { schedule: s, lat, lng };
          }
          return null;
        }
        const parts = String(raw || "").split(",").map((p) => Number(p.trim()));
        if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1]) && (parts[0] !== 0 || parts[1] !== 0)) {
          return { schedule: s, lat: parts[0], lng: parts[1] };
        }
        return null;
      })
      .filter(Boolean) as Array<{ schedule: ServiceSchedule; lat: number; lng: number }>;

    return (
      <div className="space-y-4">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase flex items-center gap-2">
                <MapPin size={16} className="text-indigo-500" /> Mapa Real de Atendimentos ({COMPANY_TIMEZONE})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mostra apenas agendamentos reais com coordenadas GPS autorizadas e preenchidas.
              </p>
            </div>
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
              {geoSchedules.length} atendimentos georreferenciados
            </span>
          </div>

          <div className="h-96 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
            <MapContainer center={luandaCenter} zoom={12} style={{ height: "100%", width: "100%" }}>
              <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {geoSchedules.map(({ schedule, lat, lng }) => (
                <Marker key={schedule.id} position={[lat, lng]}>
                  <Popup>
                    <div className="text-xs space-y-1">
                      <p className="font-bold">{schedule.scheduleNumber || schedule.osNumber} • {schedule.clientName}</p>
                      <p>{schedule.addressDetails?.fullAddress || schedule.location}</p>
                      <p className="text-indigo-600 font-semibold">{getScheduleStatusMeta(schedule.status).label}</p>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </div>
      </div>
    );
  };

  // --- NOTIFICATIONS TAB (HONEST CHANNEL STATUS & REAL LOGS) ---
  const renderNotificationsTab = () => {
    const schedNotifications = notifications
      .filter((n) => n.category === "agendamentos" || n.type === "schedule" || n.source === "scheduling_module")
      .slice(0, 30);

    return (
      <div className="space-y-5">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 shadow-sm space-y-4">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase">
              Estado Real dos Canais de Notificação
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Os envios seguem idempotência por evento e nunca simulam entregas externas quando não configuradas.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {channelStatus &&
              Object.entries(channelStatus).map(([key, info]) => (
                <div
                  key={key}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase text-slate-800 dark:text-white">{info.provider}</span>
                    {info.configured ? (
                      <CheckCircle2 size={15} className="text-emerald-500" />
                    ) : (
                      <AlertTriangle size={15} className="text-amber-500" />
                    )}
                  </div>
                  <p className={`text-[11px] font-bold ${info.configured ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                    {info.configured ? "Configurado e Ativo" : "Não Configurado"}
                  </p>
                  {info.instructions && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{info.instructions}</p>
                  )}
                </div>
              ))}
          </div>
        </div>

        <Card
          title="Registo Real de Notificações de Agendamentos"
          subtitle={`${schedNotifications.length} notificações registadas`}
        >
          {schedNotifications.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              Nenhuma notificação de agendamento registada ainda.
            </p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {schedNotifications.map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{n.title}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                    {n.createdAt ? new Date(n.createdAt).toLocaleString("pt-PT") : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    );
  };

  if (isLoading) {
    return <SchedulesSkeleton />;
  }

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
            Agendamentos Técnicos
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
            Gestão de agenda em {COMPANY_TIMEZONE} (GMT+1) • Validação de disponibilidade e ciclo de vida
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setEditingSchedule(null);
                setFormOpen(true);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-sm transition-colors"
            >
              <Plus size={16} /> Novo Agendamento
            </button>
          )}

          {canConfig && (
            <button
              type="button"
              onClick={() => setConfigOpen(true)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-1.5"
            >
              <Settings size={15} /> Configurar
            </button>
          )}

          {servicesActiveTab === "schedules" && (
            <div className="flex bg-white dark:bg-slate-800 p-1 rounded-xl shadow-sm border border-slate-200/70 dark:border-slate-700/70 ml-auto lg:ml-0">
              {(
                [
                  { id: "day", label: "Dia", icon: Clock },
                  { id: "week", label: "Semana", icon: Calendar },
                  { id: "month", label: "Mês", icon: LayoutGrid },
                  { id: "list", label: "Lista", icon: List },
                ] as const
              ).map((v) => {
                const Icon = v.icon;
                const active = viewMode === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setViewMode(v.id)}
                    className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                      active
                        ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    <Icon size={14} /> <span className="hidden sm:inline">{v.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Pending Portal Change Requests Alert */}
      {pendingRequestsCount > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-300">
          <span className="font-bold flex items-center gap-2">
            <Bell size={15} /> Existem {pendingRequestsCount} pedidos de reagendamento/cancelamento pendentes do Portal do Cliente.
          </span>
          <button
            type="button"
            onClick={() => {
              setViewMode("list");
              setStatusFilter("active");
            }}
            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold text-[11px]"
          >
            Rever na Lista
          </button>
        </div>
      )}

      {/* Module Subtabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 pb-px overflow-x-auto gap-1">
        <button
          type="button"
          onClick={() => setServicesActiveTab("schedules")}
          className={`flex items-center gap-2 px-4 py-2.5 border-b-2 text-xs font-black uppercase tracking-wider whitespace-nowrap ${
            servicesActiveTab === "schedules"
              ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <CalendarDays size={14} /> Agenda & Calendário
        </button>
        <button
          type="button"
          onClick={() => setServicesActiveTab("charts")}
          className={`flex items-center gap-2 px-4 py-2.5 border-b-2 text-xs font-black uppercase tracking-wider whitespace-nowrap ${
            servicesActiveTab === "charts"
              ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <TrendingUp size={14} /> Estatísticas Reais
        </button>
        <button
          type="button"
          onClick={() => setServicesActiveTab("map")}
          className={`flex items-center gap-2 px-4 py-2.5 border-b-2 text-xs font-black uppercase tracking-wider whitespace-nowrap ${
            servicesActiveTab === "map"
              ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <Map size={14} /> Mapa de Atendimentos
        </button>
        <button
          type="button"
          onClick={() => setServicesActiveTab("notifications")}
          className={`flex items-center gap-2 px-4 py-2.5 border-b-2 text-xs font-black uppercase tracking-wider whitespace-nowrap ${
            servicesActiveTab === "notifications"
              ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <Bell size={14} /> Notificações & Canais
        </button>
      </div>

      {servicesActiveTab === "charts" && renderChartsTab()}
      {servicesActiveTab === "map" && renderMapTab()}
      {servicesActiveTab === "notifications" && renderNotificationsTab()}

      {servicesActiveTab === "schedules" && (
        <>
          {/* Filter and Control Bar */}
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200/70 dark:border-slate-700/70">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={prevPeriod}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-300"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={today}
                className="min-h-[40px] px-3 py-1.5 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-xs font-black uppercase text-slate-700 dark:text-slate-200"
              >
                Hoje
              </button>
              <button
                type="button"
                onClick={nextPeriod}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-300"
              >
                <ChevronRight size={18} />
              </button>
              <span className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight ml-2">
                {viewMode === "month"
                  ? format(currentDate, "MMMM yyyy", { locale: ptBR })
                  : viewMode === "week"
                    ? `Semana de ${format(startOfWeek(currentDate, { weekStartsOn: 1 }), "d MMM", { locale: ptBR })}`
                    : viewMode === "day"
                      ? format(currentDate, "d MMM yyyy", { locale: ptBR })
                      : "Todos"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[210px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                <input
                  type="text"
                  placeholder="Cliente, telefone, técnico, número ou estado..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full min-h-[42px] pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-500"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-[42px] px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <option value="active">Ativos / Em Curso</option>
                <option value="all">Todos os Estados</option>
                {Object.entries(SCHEDULE_STATUS_META)
                  .filter(([k]) => !["pendente_confirmacao", "cancelado"].includes(k))
                  .map(([k, meta]) => (
                    <option key={k} value={k}>
                      {meta.label}
                    </option>
                  ))}
              </select>

              {employees.length > 0 && (
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                  <select
                    value={selectedTech}
                    onChange={(e) => setSelectedTech(e.target.value)}
                    className="min-h-[42px] pl-8 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    <option value="all">Todos os Técnicos</option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                className={`min-h-[42px] px-3 py-2 border rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                  showAdvancedFilters
                    ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-300"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                <Filter size={14} /> Filtros
              </button>
            </div>
          </div>

          <AnimatePresence>
            {showAdvancedFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Tipo de Serviço</label>
                    <select
                      value={filterType}
                      onChange={(e) => setFilterType(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                    >
                      <option value="all">Todos</option>
                      {effectiveServiceTypes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Prioridade</label>
                    <select
                      value={filterPriority}
                      onChange={(e) => setFilterPriority(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                    >
                      <option value="all">Todas</option>
                      <option value="baixa">Baixa</option>
                      <option value="normal">Normal</option>
                      <option value="alta">Alta</option>
                      <option value="urgente">Urgente</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Data De</label>
                    <input
                      type="date"
                      value={filterStartDate}
                      onChange={(e) => setFilterStartDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Data Até</label>
                    <input
                      type="date"
                      value={filterEndDate}
                      onChange={(e) => setFilterEndDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                    />
                  </div>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-xs font-bold text-slate-500">
                    {filtered.length} resultados
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("active");
                      setSelectedTech("all");
                      setFilterPriority("all");
                      setFilterType("all");
                      setFilterStartDate("");
                      setFilterEndDate("");
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    Limpar Filtros
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {viewMode === "day" && renderDayView()}
          {viewMode === "week" && renderWeekView()}
          {viewMode === "month" && renderMonthView()}
          {viewMode === "list" && renderListView()}
        </>
      )}

      {/* Modals & Drawers */}
      <ScheduleFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingSchedule(null);
        }}
        origin="agendamentos"
        operator={operator}
        clients={clients}
        employees={employees}
        schedules={schedules}
        leaveRequests={leaveRequests}
        workBlocks={workBlocks}
        serviceOrders={serviceOrders}
        serviceTypeConfigs={serviceTypeConfigs}
        editingSchedule={editingSchedule}
        onSaved={(saved) => setSelectedSchedule(saved)}
        showToast={showToast}
      />

      <ScheduleDetailDrawer
        schedule={selectedSchedule}
        onClose={() => setSelectedSchedule(null)}
        operator={operator}
        employees={employees}
        clients={clients}
        schedules={schedules}
        leaveRequests={leaveRequests}
        workBlocks={workBlocks}
        serviceOrders={serviceOrders}
        onEdit={(sched) => {
          setSelectedSchedule(null);
          setEditingSchedule(sched);
          setFormOpen(true);
        }}
        onSyncGoogleCalendar={syncWithGoogle}
        syncingGoogle={syncingId === selectedSchedule?.id}
        onOpenOS={onOpenOS}
        onScheduleUpdated={(updated) => setSelectedSchedule(updated)}
        showToast={showToast}
      />

      <ScheduleConfigModal
        isOpen={configOpen}
        onClose={() => setConfigOpen(false)}
        employees={employees}
        serviceTypeConfigs={serviceTypeConfigs}
        workBlocks={workBlocks}
        companyId={operator.companyId}
        showToast={showToast}
      />
    </div>
  );
}
