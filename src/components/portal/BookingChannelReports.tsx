import React, { useState, useMemo } from "react";
import { 
  BarChart2, PieChart as PieIcon, TrendingUp, Calendar, 
  MessageSquare, QrCode, Globe, Building2, Smartphone, 
  Filter, CheckCircle, Clock, XCircle, ArrowUpRight
} from "lucide-react";
import { Booking } from "../../types";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, Cell, PieChart, Pie, Legend 
} from "recharts";
import { 
  subDays, startOfMonth, startOfYear, isAfter, parseISO 
} from "date-fns";

interface BookingChannelReportsProps {
  bookings: Booking[];
  darkMode?: boolean;
}

type PeriodFilter = "today" | "7days" | "month" | "year" | "all";

const CHANNEL_COLORS: Record<string, string> = {
  qr_code: "#6366f1", // Indigo
  whatsapp: "#10b981", // Emerald
  web: "#3b82f6", // Blue
  reception: "#f59e0b", // Amber
  instagram: "#ec4899", // Pink
  facebook: "#8b5cf6", // Purple
  phone: "#06b6d4", // Cyan
  portal: "#a855f7", // Purple light
  manual: "#64748b", // Slate
  other: "#94a3b8"
};

const CHANNEL_LABELS: Record<string, string> = {
  qr_code: "QR Code",
  whatsapp: "WhatsApp",
  web: "Web Directo",
  reception: "Balcão / Loja",
  instagram: "Instagram",
  facebook: "Facebook",
  phone: "Telefone",
  portal: "Portal Cliente",
  manual: "Manual / ERP",
  other: "Outro"
};

export function BookingChannelReports({
  bookings = [],
  darkMode = false
}: BookingChannelReportsProps) {
  const [period, setPeriod] = useState<PeriodFilter>("month");

  // Filtro de período em memória
  const filteredBookings = useMemo(() => {
    const now = new Date();
    return bookings.filter((b) => {
      if (!b.createdAt) return period === "all";
      try {
        const d = typeof b.createdAt === "string" ? parseISO(b.createdAt) : new Date(b.createdAt);
        if (period === "today") {
          return d.toDateString() === now.toDateString();
        } else if (period === "7days") {
          return isAfter(d, subDays(now, 7));
        } else if (period === "month") {
          return isAfter(d, startOfMonth(now));
        } else if (period === "year") {
          return isAfter(d, startOfYear(now));
        }
        return true;
      } catch {
        return true;
      }
    });
  }, [bookings, period]);

  // Agregação por canal / origem
  const channelData = useMemo(() => {
    const map: Record<string, { count: number; confirmedCount: number; revenue: number }> = {};

    filteredBookings.forEach((b) => {
      const src = b.source || (b.channel ? "qr_code" : "web");
      const key = CHANNEL_LABELS[src] ? src : "other";

      if (!map[key]) {
        map[key] = { count: 0, confirmedCount: 0, revenue: 0 };
      }
      map[key].count += 1;
      
      const isConverted = 
        b.status === "confirmado" || 
        b.status === "confirmed" || 
        b.status === "concluído" || 
        b.status === "completed" || 
        b.status === "em_andamento" || 
        b.status === "in_progress";

      if (isConverted) {
        map[key].confirmedCount += 1;
      }

      if (b.price) {
        map[key].revenue += Number(b.price) || 0;
      }
    });

    const totalCount = filteredBookings.length || 1;

    return Object.entries(map).map(([key, val]) => {
      const conversionRate = val.count > 0 ? Math.round((val.confirmedCount / val.count) * 100) : 0;
      const sharePercentage = Math.round((val.count / totalCount) * 100);

      return {
        id: key,
        name: CHANNEL_LABELS[key] || key,
        count: val.count,
        confirmedCount: val.confirmedCount,
        conversionRate,
        sharePercentage,
        revenue: val.revenue,
        color: CHANNEL_COLORS[key] || "#64748b"
      };
    }).sort((a, b) => b.count - a.count);
  }, [filteredBookings]);

  // Totalizadores globais do período
  const totalStats = useMemo(() => {
    const total = filteredBookings.length;
    const converted = filteredBookings.filter(b => 
      b.status === "confirmado" || b.status === "confirmed" || b.status === "concluído" || b.status === "completed"
    ).length;
    const globalRate = total > 0 ? Math.round((converted / total) * 100) : 0;
    const topChannel = channelData.length > 0 ? channelData[0].name : "Nenhum";

    return { total, converted, globalRate, topChannel };
  }, [filteredBookings, channelData]);

  return (
    <div className="space-y-6 animate-fadeIn">
      
      {/* Header & Period Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-sm">
        <div>
          <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wider">
            Relatório de Performance por Canal
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Origem e taxa de conversão de agendamentos (QR Code, WhatsApp, Web Directo, Balcão)
          </p>
        </div>

        {/* Period Pills */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-2xl text-xs font-bold">
          {[
            { id: "today", label: "Hoje" },
            { id: "7days", label: "7 Dias" },
            { id: "month", label: "Este Mês" },
            { id: "year", label: "Este Ano" },
            { id: "all", label: "Total" }
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setPeriod(item.id as PeriodFilter)}
              className={`px-3 py-1.5 rounded-xl transition-all ${
                period === item.id
                  ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm font-black"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-sm space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total de Pedidos</span>
          <p className="text-3xl font-black text-slate-900 dark:text-white">{totalStats.total}</p>
          <p className="text-[11px] text-slate-500 font-medium">Registados no período</p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-indigo-100 dark:border-indigo-900/40 shadow-sm space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Canal Principal</span>
          <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 truncate">{totalStats.topChannel}</p>
          <p className="text-[11px] text-slate-500 font-medium">Maior volume de leads</p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-emerald-100 dark:border-emerald-900/40 shadow-sm space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Taxa de Conversão</span>
          <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{totalStats.globalRate}%</p>
          <p className="text-[11px] text-slate-500 font-medium">{totalStats.converted} convertidos na agenda</p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-sm space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Origens Ativas</span>
          <p className="text-3xl font-black text-slate-900 dark:text-white">{channelData.length}</p>
          <p className="text-[11px] text-slate-500 font-medium">Canais com atividade</p>
        </div>

      </div>

      {/* Visual Charts & Table Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Bar Chart: Leads by Channel */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Volume de Pedidos por Canal
            </h4>
            <span className="text-xs text-slate-400">Total vs Convertidos</span>
          </div>

          {channelData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-slate-400 text-xs font-bold border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
              Sem dados no período selecionado
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={channelData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip 
                    contentStyle={{ 
                      borderRadius: "16px", 
                      backgroundColor: darkMode ? "#1e293b" : "#ffffff",
                      borderColor: darkMode ? "#334155" : "#e2e8f0",
                      fontSize: "12px",
                      fontWeight: "bold"
                    }} 
                  />
                  <Bar dataKey="count" name="Total de Pedidos" radius={[6, 6, 0, 0]}>
                    {channelData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Detailed Breakdown Table */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-sm space-y-4">
          <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
            Desempenho Detalhado
          </h4>

          {channelData.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs font-bold">
              Nenhum registo no período selecionado.
            </div>
          ) : (
            <div className="space-y-3">
              {channelData.map((item) => (
                <div 
                  key={item.id}
                  className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{item.name}</span>
                    </div>
                    <span className="text-xs font-black text-slate-900 dark:text-white">{item.count} pedidos</span>
                  </div>

                  {/* Progress Bar for Conversion */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-500 font-medium">
                      <span>Conversão: {item.conversionRate}%</span>
                      <span>{item.confirmedCount} confirmados</span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                      <div 
                        className="h-full rounded-full transition-all duration-500" 
                        style={{ width: `${item.conversionRate}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
