import React, { useState, useMemo, useEffect } from "react";
import { 
  Plus, Search, Calendar, FileText, CheckCircle, Clock, XCircle, 
  AlertCircle, RefreshCw, Trash2, Edit, QrCode, ExternalLink, 
  Copy, Check, Share2, Filter, Smartphone, Globe, MessageSquare, 
  Building2, Home, MapPin, Tag, Wrench, BarChart2, LayoutDashboard,
  Inbox
} from "lucide-react";
import { Booking, ServiceSchedule } from "../types";
import { QRCodeModal } from "./portal/QRCodeModal";
import { SchedulingDashboard } from "./portal/SchedulingDashboard";
import { BookingChannelReports } from "./portal/BookingChannelReports";

interface BookingsViewProps {
  bookings: Booking[];
  schedules?: ServiceSchedule[];
  darkMode: boolean;
  onAdd: (booking: Partial<Booking>) => void;
  onUpdateStatus: (id: string, status: Booking['status']) => void;
  onDelete: (id: string) => void;
  onEdit: (booking: Booking) => void;
  onConvertToOS?: (booking: Booking) => void;
  onEvolveToSchedule?: (booking: Booking) => void;
  onNavigateToSchedules?: () => void;
  loading?: boolean;
}

export function BookingsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Top Navigation & Subtabs Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800/80 p-4 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
        <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-900 p-1.5 rounded-2xl">
          <div className="h-8 w-36 bg-slate-200 dark:bg-slate-700 rounded-xl" />
          <div className="h-8 w-36 bg-slate-100 dark:bg-slate-800 rounded-xl" />
          <div className="h-8 w-36 bg-slate-100 dark:bg-slate-800 rounded-xl" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-28 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
          <div className="h-9 w-24 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
          <div className="h-9 w-40 bg-slate-200 dark:bg-slate-700 rounded-xl" />
        </div>
      </div>

      {/* Metrics Row Skeleton (6 cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 rounded-2xl p-4 shadow-sm space-y-2"
          >
            <div className="flex items-center justify-between">
              <div className="h-2.5 w-14 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="w-4 h-4 rounded bg-slate-100 dark:bg-slate-700" />
            </div>
            <div className="h-7 w-10 bg-slate-200 dark:bg-slate-700 rounded-lg" />
            <div className="h-2.5 w-20 bg-slate-100 dark:bg-slate-700/60 rounded" />
          </div>
        ))}
      </div>

      {/* Filter Bar Skeleton */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-7 w-20 bg-slate-200 dark:bg-slate-700/80 rounded-lg" />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-36 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
          <div className="h-8 w-56 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
        </div>
      </div>

      {/* Cards Grid Skeleton (6 cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 rounded-2xl p-5 shadow-sm space-y-4"
          >
            <div className="flex items-start justify-between">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-36 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="h-3 w-28 bg-slate-100 dark:bg-slate-700/60 rounded" />
              </div>
              <div className="h-6 w-20 bg-slate-100 dark:bg-slate-700 rounded-full" />
            </div>
            <div className="h-12 w-full bg-slate-50 dark:bg-slate-900/50 rounded-xl" />
            <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-slate-700/40">
              <div className="h-3 w-24 bg-slate-100 dark:bg-slate-700/60 rounded" />
              <div className="flex gap-1.5">
                <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700/60" />
                <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700/60" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BookingsView({
  bookings = [],
  schedules = [],
  darkMode,
  onAdd,
  onUpdateStatus,
  onDelete,
  onEdit,
  onConvertToOS,
  onEvolveToSchedule,
  onNavigateToSchedules,
  loading: propsLoading,
}: BookingsViewProps) {
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData = (bookings && bookings.length > 0) || (schedules && schedules.length > 0);

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fast fallback: dismiss skeleton after 250ms if bookings collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [bookings, schedules]);

  const isLoading = propsLoading !== undefined ? propsLoading : isInitialLoading;
  const [activeSubTab, setActiveSubTab] = useState<"inbox" | "dashboard" | "reports">("inbox");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);

  // Form states
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientWhatsapp, setClientWhatsapp] = useState("");
  const [serviceType, setServiceType] = useState("Reparação");
  const [description, setDescription] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState<Booking['status']>("pendente");
  const [source, setSource] = useState<Booking['source']>("manual");

  // Metrics calculation
  const metrics = useMemo(() => {
    const total = bookings.length;
    const pending = bookings.filter(b => b.status === "pendente" || b.status === "pending").length;
    const confirmed = bookings.filter(b => b.status === "confirmado" || b.status === "confirmed").length;
    const inProgress = bookings.filter(b => b.status === "em_andamento" || b.status === "in_progress").length;
    const completed = bookings.filter(b => b.status === "concluído" || b.status === "completed").length;
    const cancelled = bookings.filter(b => b.status === "cancelado" || b.status === "cancelled").length;
    return { total, pending, confirmed, inProgress, completed, cancelled };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    let result = [...bookings];
    if (search) {
      const s = search.toLowerCase();
      result = result.filter(
        (b) =>
          (b.clientName || "").toLowerCase().includes(s) ||
          (b.serviceType || "").toLowerCase().includes(s) ||
          (b.description || "").toLowerCase().includes(s) ||
          (b.clientPhone || "").toLowerCase().includes(s) ||
          (b.deviceBrand || "").toLowerCase().includes(s) ||
          (b.deviceModel || "").toLowerCase().includes(s)
      );
    }
    if (statusFilter !== "all") {
      result = result.filter((b) => {
        if (statusFilter === "pendente") return b.status === "pendente" || b.status === "pending";
        if (statusFilter === "confirmado") return b.status === "confirmado" || b.status === "confirmed";
        if (statusFilter === "em_andamento") return b.status === "em_andamento" || b.status === "in_progress";
        if (statusFilter === "concluído") return b.status === "concluído" || b.status === "completed";
        if (statusFilter === "cancelado") return b.status === "cancelado" || b.status === "cancelled";
        return b.status === statusFilter;
      });
    }
    if (sourceFilter !== "all") {
      result = result.filter((b) => (b.source || "web") === sourceFilter);
    }
    return result.sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  }, [bookings, search, statusFilter, sourceFilter]);

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "pendente":
      case "pending":
        return "Pendente";
      case "confirmado":
      case "confirmed":
        return "Confirmado";
      case "em_andamento":
      case "in_progress":
        return "Em Andamento";
      case "concluído":
      case "completed":
        return "Concluído";
      case "cancelado":
      case "cancelled":
        return "Cancelado";
      default:
        return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pendente":
      case "pending":
        return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
      case "confirmado":
      case "confirmed":
        return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400";
      case "em_andamento":
      case "in_progress":
        return "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400";
      case "concluído":
      case "completed":
        return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400";
      case "cancelado":
      case "cancelled":
        return "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400";
      default:
        return "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-400";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pendente":
      case "pending":
        return <Clock size={14} className="mr-1" />;
      case "confirmado":
      case "confirmed":
        return <Calendar size={14} className="mr-1" />;
      case "em_andamento":
      case "in_progress":
        return <RefreshCw size={14} className="mr-1 animate-spin" style={{ animationDuration: '3s' }} />;
      case "concluído":
      case "completed":
        return <CheckCircle size={14} className="mr-1" />;
      case "cancelado":
      case "cancelled":
        return <XCircle size={14} className="mr-1" />;
      default:
        return <AlertCircle size={14} className="mr-1" />;
    }
  };

  const getSourceBadge = (src?: string) => {
    switch (src) {
      case "whatsapp":
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"><MessageSquare size={10} /> WhatsApp</span>;
      case "qr_code":
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"><QrCode size={10} /> QR Code</span>;
      case "instagram":
      case "facebook":
      case "google":
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-pink-50 text-pink-700 dark:bg-pink-950/40 dark:text-pink-300 border border-pink-200 dark:border-pink-800"><Globe size={10} /> {src}</span>;
      case "portal":
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 border border-purple-200 dark:border-purple-800"><Globe size={10} /> Portal</span>;
      case "reception":
      case "manual":
      case "phone":
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"><Building2 size={10} /> {src === "reception" ? "Balcão" : src === "phone" ? "Telefone" : "Manual"}</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800"><Globe size={10} /> Web Direct</span>;
    }
  };

  const handleOpenAddModal = () => {
    setEditingBooking(null);
    setClientName("");
    setClientEmail("");
    setClientPhone("");
    setClientWhatsapp("");
    setServiceType("Reparação");
    setDescription("");
    setScheduledDate(new Date().toISOString().split("T")[0]);
    setPrice("");
    setStatus("pendente");
    setSource("manual");
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (booking: Booking) => {
    setEditingBooking(booking);
    setClientName(booking.clientName || "");
    setClientEmail(booking.clientEmail || "");
    setClientPhone(booking.clientPhone || "");
    setClientWhatsapp(booking.clientWhatsapp || "");
    setServiceType(booking.serviceType || "Reparação");
    setDescription(booking.description || "");
    setScheduledDate(booking.scheduledDate ? booking.scheduledDate.split("T")[0] : "");
    setPrice(booking.price ? booking.price.toString() : "");
    setStatus(booking.status || "pendente");
    setSource(booking.source || "manual");
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName || !scheduledDate) return;

    const data: Partial<Booking> = {
      clientName,
      clientEmail,
      clientPhone,
      clientWhatsapp,
      serviceType,
      description,
      scheduledDate,
      price: price ? parseFloat(price) : 0,
      status,
      source,
      updatedAt: new Date().toISOString(),
    };

    if (editingBooking) {
      onEdit({ ...editingBooking, ...data } as Booking);
    } else {
      onAdd({ ...data, createdAt: new Date().toISOString() });
    }
    setIsModalOpen(false);
  };

  if (isLoading) {
    return <BookingsSkeleton />;
  }

  return (
    <div className="space-y-6">
      
      {/* Top Navigation & Subtabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800/80 p-4 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1.5 rounded-2xl">
          <button
            onClick={() => setActiveSubTab("inbox")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
              activeSubTab === "inbox"
                ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <Inbox size={15} />
            Caixa de Entrada ({metrics.pending})
          </button>

          <button
            onClick={() => setActiveSubTab("dashboard")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
              activeSubTab === "dashboard"
                ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <LayoutDashboard size={15} />
            Dashboard Diário
          </button>

          <button
            onClick={() => setActiveSubTab("reports")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
              activeSubTab === "reports"
                ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <BarChart2 size={15} />
            Relatórios de Canal
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsQrModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 rounded-xl hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-xs font-black uppercase tracking-wider transition-all"
          >
            <QrCode size={15} />
            Gerar QR Code
          </button>

          <a
            href="/agendar"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-600 transition-all"
            title="Abrir página pública de agendamento"
          >
            <ExternalLink size={14} /> /agendar
          </a>

          <button
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-brand-600 to-indigo-600 text-white rounded-xl shadow-sm hover:shadow-md transition-all active:scale-95 text-xs font-black uppercase tracking-wider"
          >
            <Plus size={15} /> Novo Registo Manual
          </button>
        </div>
      </div>

      {/* Subtab: Dashboard Diário */}
      {activeSubTab === "dashboard" && (
        <SchedulingDashboard
          schedules={schedules}
          bookings={bookings}
          darkMode={darkMode}
          onNavigateToSchedules={onNavigateToSchedules}
          onNavigateToBookings={() => setActiveSubTab("inbox")}
        />
      )}

      {/* Subtab: Relatórios de Canal */}
      {activeSubTab === "reports" && (
        <BookingChannelReports
          bookings={bookings}
          darkMode={darkMode}
        />
      )}

      {/* Subtab: Caixa de Entrada (Pedidos) */}
      {activeSubTab === "inbox" && (
        <div className="space-y-6">
          {/* KPI Counters Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total</span>
                <FileText size={16} className="text-slate-400" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{metrics.total}</p>
              <span className="text-[10px] text-slate-500 font-medium">Pedidos Recebidos</span>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-900/40 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">Pendentes</span>
                <Clock size={16} className="text-amber-500" />
              </div>
              <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{metrics.pending}</p>
              <span className="text-[10px] text-slate-500 font-medium">Aguardam Triagem</span>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-900/40 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">Confirmados</span>
                <Calendar size={16} className="text-blue-500" />
              </div>
              <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">{metrics.confirmed}</p>
              <span className="text-[10px] text-slate-500 font-medium">Data Agendada</span>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-purple-200 dark:border-purple-900/40 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400">Em Curso</span>
                <RefreshCw size={16} className="text-purple-500" />
              </div>
              <p className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-1">{metrics.inProgress}</p>
              <span className="text-[10px] text-slate-500 font-medium">Na Oficina / Campo</span>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-900/40 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Concluídos</span>
                <CheckCircle size={16} className="text-emerald-500" />
              </div>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{metrics.completed}</p>
              <span className="text-[10px] text-slate-500 font-medium">Faturados</span>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Cancelados</span>
                <XCircle size={16} className="text-rose-400" />
              </div>
              <p className="text-2xl font-black text-slate-600 dark:text-slate-400 mt-1">{metrics.cancelled}</p>
              <span className="text-[10px] text-slate-500 font-medium">Arquivados</span>
            </div>
          </div>

          {/* Filter Bar (Status & Source) */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            
            {/* Status Pills */}
            <div className="flex flex-wrap items-center bg-slate-100 dark:bg-slate-800/90 p-1 rounded-xl text-xs font-bold">
              {["all", "pendente", "confirmado", "em_andamento", "concluído", "cancelado"].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg transition-all capitalize ${
                    statusFilter === st
                      ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm font-black"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  {st === "all" ? "Todos" : getStatusLabel(st)}
                </button>
              ))}
            </div>

            {/* Source Filter & Search input */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                <Filter size={13} className="text-slate-400" />
                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  className="bg-transparent font-bold text-slate-700 dark:text-slate-300 outline-none cursor-pointer"
                >
                  <option value="all">Todas as Origens</option>
                  <option value="web">Web Directo</option>
                  <option value="qr_code">QR Code</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="instagram">Instagram</option>
                  <option value="facebook">Facebook</option>
                  <option value="reception">Balcão / Recepção</option>
                  <option value="portal">Portal Cliente</option>
                  <option value="manual">Manual</option>
                </select>
              </div>

              <div className="relative flex-1 sm:w-64">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Pesquisar por cliente, telefone, avaria..."
                  className="w-full pl-9 pr-3.5 py-1.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium focus:ring-2 focus:ring-brand-500 outline-none text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* Bookings Card Grid */}
          {filteredBookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl text-center space-y-3 shadow-sm">
              <Calendar size={48} className="text-slate-300 dark:text-slate-600 animate-pulse" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Nenhum pedido de agendamento encontrado
              </p>
              <p className="text-xs text-slate-400 max-w-sm">
                Os novos pedidos submetidos via link público /agendar ou QR Code surgirão instantaneamente nesta caixa de entrada.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
              {filteredBookings.map((booking) => (
                <div
                  key={booking.id}
                  className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between h-full space-y-4"
                >
                  <div className="space-y-3">
                    
                    {/* Header Badge Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${getStatusColor(booking.status)}`}>
                          {getStatusIcon(booking.status)}
                          {getStatusLabel(booking.status)}
                        </span>
                        {getSourceBadge(booking.source)}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleOpenEditModal(booking)}
                          className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                          title="Editar Pedido"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm("Tem certeza que deseja apagar este pedido?")) {
                              onDelete(booking.id);
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
                          title="Apagar Pedido"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Client & Device Info */}
                    <div>
                      <h3 className="text-base font-black text-slate-900 dark:text-white line-clamp-1">
                        {booking.clientName}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        <span>{booking.clientPhone || "Sem telefone"}</span>
                        {booking.clientEmail && (
                          <>
                            <span>•</span>
                            <span className="truncate">{booking.clientEmail}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Device Details */}
                    {(booking.deviceBrand || booking.deviceModel || booking.deviceType) && (
                      <div className="p-2.5 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1">
                        <div className="flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                          <Smartphone size={13} className="text-slate-400" />
                          <span>{booking.deviceBrand} {booking.deviceModel}</span>
                          {booking.deviceType && <span className="text-slate-400">({booking.deviceType})</span>}
                        </div>
                        {booking.deviceProblem && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                            <span className="font-semibold">Avaria:</span> {booking.deviceProblem}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Problem / Description fallback */}
                    {!booking.deviceProblem && booking.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                        {booking.description}
                      </p>
                    )}

                    {/* Date and Preferred Time */}
                    <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-700/60">
                      <div className="flex items-center gap-1.5">
                        <Calendar size={13} className="text-brand-500" />
                        <span className="font-semibold">
                          {booking.scheduledDate ? new Date(booking.scheduledDate).toLocaleDateString("pt-PT") : "A definir"}
                        </span>
                      </div>
                      {booking.preferredTime && (
                        <div className="flex items-center gap-1 text-[11px] bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-md font-medium">
                          <Clock size={11} /> {booking.preferredTime}
                        </div>
                      )}
                    </div>

                  </div>

                  {/* Status update action buttons */}
                  <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {booking.convertedScheduleId ? (
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-xs font-bold rounded-lg">
                          <CheckCircle size={12} /> Convertido em Agendamento
                        </span>
                        {onNavigateToSchedules && (
                          <button
                            onClick={onNavigateToSchedules}
                            className="text-xs font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 hover:underline"
                          >
                            Ver na Agenda →
                          </button>
                        )}
                      </div>
                    ) : booking.status === "pendente" || booking.status === "pending" ? (
                      <>
                        {onEvolveToSchedule ? (
                          <button
                            onClick={() => onEvolveToSchedule(booking)}
                            className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 bg-gradient-to-r from-brand-600 to-indigo-600 text-white hover:opacity-95 rounded-lg text-xs font-bold shadow-sm transition-all"
                            title="Converter pedido em Agendamento (Fase A)"
                          >
                            <Calendar size={13} /> Agendar na Agenda
                          </button>
                        ) : (
                          <button
                            onClick={() => onUpdateStatus(booking.id, "confirmado")}
                            className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 rounded-lg text-xs font-bold transition-all"
                          >
                            <Check size={13} /> Confirmar
                          </button>
                        )}
                        <button
                          onClick={() => onUpdateStatus(booking.id, "cancelado")}
                          className="px-2.5 py-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg text-xs font-bold transition-all"
                          title="Recusar"
                        >
                          <XCircle size={14} />
                        </button>
                      </>
                    ) : booking.status === "confirmado" || booking.status === "confirmed" ? (
                      <button
                        onClick={() => onUpdateStatus(booking.id, "em_andamento")}
                        className="w-full inline-flex items-center justify-center gap-1 py-1.5 bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 hover:bg-purple-100 rounded-lg text-xs font-bold transition-all"
                      >
                        <RefreshCw size={13} /> Iniciar Serviço
                      </button>
                    ) : booking.status === "em_andamento" || booking.status === "in_progress" ? (
                      <button
                        onClick={() => onUpdateStatus(booking.id, "concluído")}
                        className="w-full inline-flex items-center justify-center gap-1 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 rounded-lg text-xs font-bold transition-all"
                      >
                        <CheckCircle size={13} /> Concluir Atendimento
                      </button>
                    ) : null}
                  </div>

                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* QR Code Client-Side Modal */}
      <QRCodeModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        darkMode={darkMode}
      />

      {/* Manual Booking Modal (Add / Edit) */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 dark:border-slate-700">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
              {editingBooking ? "Editar Pedido" : "Novo Pedido de Agendamento"}
            </h3>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Nome do Cliente *
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-700 text-sm focus:outline-none dark:text-white font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Telemóvel *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-700 text-sm focus:outline-none dark:text-white font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    WhatsApp
                  </label>
                  <input
                    type="text"
                    value={clientWhatsapp}
                    onChange={(e) => setClientWhatsapp(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-700 text-sm focus:outline-none dark:text-white font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Tipo de Serviço
                  </label>
                  <select
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-700 text-sm focus:outline-none dark:text-white font-medium"
                  >
                    <option value="Reparação">Reparação</option>
                    <option value="Manutenção">Manutenção</option>
                    <option value="Diagnóstico">Diagnóstico</option>
                    <option value="Instalação">Instalação</option>
                    <option value="Informática">Informática</option>
                    <option value="Outro">Outro</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Origem / Canal
                  </label>
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value as Booking['source'])}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-700 text-sm focus:outline-none dark:text-white font-medium"
                  >
                    <option value="manual">Manual / Balcão</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="phone">Telefone</option>
                    <option value="qr_code">QR Code</option>
                    <option value="web">Web Directo</option>
                    <option value="instagram">Instagram</option>
                    <option value="facebook">Facebook</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Data de Agendamento *
                </label>
                <input
                  type="date"
                  required
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-700 text-sm focus:outline-none dark:text-white font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Estado do Pedido
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as Booking['status'])}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-700 text-sm focus:outline-none dark:text-white font-medium"
                >
                  <option value="pendente">Pendente</option>
                  <option value="confirmado">Confirmado</option>
                  <option value="em_andamento">Em Andamento</option>
                  <option value="concluído">Concluído</option>
                  <option value="cancelado">Cancelado</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Descrição / Problema
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-700 text-sm focus:outline-none dark:text-white font-medium"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-50 hover:bg-slate-100 dark:bg-slate-700 dark:hover:bg-slate-600 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-gradient-to-r from-brand-600 to-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm hover:shadow-md transition-all active:scale-95"
                >
                  {editingBooking ? "Salvar Alterações" : "Criar Pedido"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
