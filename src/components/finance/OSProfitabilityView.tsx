import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Download,
  Search,
  TrendingDown,
  TrendingUp,
  Users,
  Wrench,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import * as XLSX from "../../lib/xlsxCompat";
import type {
  Client,
  Employee,
  Invoice,
  ServiceOrder,
  StockItem,
  Transaction,
} from "../../types";
import {
  aggregateProfitabilityByCategory,
  aggregateProfitabilityByClient,
  aggregateProfitabilityByMonth,
  aggregateProfitabilityByOS,
  aggregateProfitabilityByTechnician,
  getProfitabilityAlerts,
  summarizeProfitability,
} from "../../lib/osProfitability";
import { KpiCard } from "../../ui/KpiCard";
import { Card } from "../../ui/Card";

interface OSProfitabilityViewProps {
  orders: ServiceOrder[];
  stock: StockItem[];
  invoices: Invoice[];
  transactions: Transaction[];
  employees: Employee[];
  clients: Client[];
  onSelectOrder?: (orderId: string) => void;
}

type DimensionTab = "os" | "technicians" | "categories" | "clients" | "monthly" | "alerts";

const fmtKz = (v: number): string =>
  `Kz ${Math.round(Number(v) || 0).toLocaleString("pt-PT")}`;

export function OSProfitabilityView({
  orders,
  stock,
  invoices,
  transactions,
  employees,
  clients,
  onSelectOrder,
}: OSProfitabilityViewProps) {
  const [dimension, setDimension] = useState<DimensionTab>("os");
  const [searchQuery, setSearchQuery] = useState("");
  const [monthFilter, setMonthFilter] = useState<string>("todos");

  const allMetrics = useMemo(
    () =>
      aggregateProfitabilityByOS(orders, {
        stock,
        invoices,
        transactions,
        clients,
      }),
    [orders, stock, invoices, transactions, clients],
  );

  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    allMetrics.forEach((m) => {
      if (m.monthKey && m.monthKey !== "Sem Data") months.add(m.monthKey);
    });
    return Array.from(months).sort().reverse();
  }, [allMetrics]);

  const filteredMetrics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allMetrics.filter((m) => {
      if (monthFilter !== "todos" && m.monthKey !== monthFilter) return false;
      if (!q) return true;
      return (
        m.osNumber.toLowerCase().includes(q) ||
        m.clientName.toLowerCase().includes(q) ||
        m.equipmentType.toLowerCase().includes(q)
      );
    });
  }, [allMetrics, monthFilter, searchQuery]);

  const summary = useMemo(() => summarizeProfitability(filteredMetrics), [filteredMetrics]);
  const byTechnician = useMemo(
    () => aggregateProfitabilityByTechnician(filteredMetrics, employees),
    [filteredMetrics, employees],
  );
  const byCategory = useMemo(
    () => aggregateProfitabilityByCategory(filteredMetrics),
    [filteredMetrics],
  );
  const byClient = useMemo(
    () => aggregateProfitabilityByClient(filteredMetrics),
    [filteredMetrics],
  );
  const byMonth = useMemo(
    () => aggregateProfitabilityByMonth(filteredMetrics),
    [filteredMetrics],
  );
  const alerts = useMemo(() => getProfitabilityAlerts(filteredMetrics), [filteredMetrics]);

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const osRows = filteredMetrics.map((m) => ({
      "OS #": m.osNumber,
      Cliente: m.clientName,
      Equipamento: m.equipmentType,
      Estado: m.status,
      "Receita Líquida (Kz)": Math.round(m.netRevenue),
      "Faturado (Kz)": Math.round(m.invoicedAmount),
      "Recebido (Kz)": Math.round(m.receivedAmount),
      "Custo Directo (Kz)": Math.round(m.directCosts.totalDirectCost),
      "Custo Indirecto (Kz)": Math.round(m.indirectCosts.totalIndirectCost),
      "Custo Total (Kz)": Math.round(m.totalCost),
      "Margem Contribuição (Kz)": Math.round(m.contributionMargin),
      "Resultado Operacional (Kz)": Math.round(m.operatingResult),
      "Rentabilidade (%)": Number(m.marginPercent.toFixed(1)),
      Alerta: m.isLoss ? "Prejuízo" : m.isLowMargin ? "Margem Baixa" : "OK",
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(osRows), "Rentabilidade OS");

    const techRows = byTechnician.map((t) => ({
      Técnico: t.label,
      "OS Participadas": t.orderCount,
      "Receita Rateada (Kz)": Math.round(t.netRevenue),
      "Custo Rateado (Kz)": Math.round(t.totalCost),
      "Resultado (Kz)": Math.round(t.operatingResult),
      "Margem (%)": Number(t.marginPercent.toFixed(1)),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(techRows), "Por Técnico");

    XLSX.writeFile(wb, `Rentabilidade_OS_${monthFilter}.xlsx`);
  };

  const renderGroupTable = (rows: typeof byTechnician, entityLabel: string) => (
    <div className="overflow-x-auto">
      <table className="w-full text-xs text-left tabular-nums">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400">
            <th className="py-3 px-3">{entityLabel}</th>
            <th className="py-3 px-3 text-right">OS</th>
            <th className="py-3 px-3 text-right">Receita Líq.</th>
            <th className="py-3 px-3 text-right">Recebido</th>
            <th className="py-3 px-3 text-right">Custo Total</th>
            <th className="py-3 px-3 text-right">Resultado</th>
            <th className="py-3 px-3 text-right">Margem %</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((r) => (
            <tr key={r.key} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
              <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-100">
                {r.label}
                {r.lossOrdersCount > 0 && (
                  <span className="ml-2 text-[10px] font-bold text-red-500">
                    ({r.lossOrdersCount} prejuízo)
                  </span>
                )}
              </td>
              <td className="py-3 px-3 text-right">{r.orderCount}</td>
              <td className="py-3 px-3 text-right font-semibold">{fmtKz(r.netRevenue)}</td>
              <td className="py-3 px-3 text-right text-slate-500">{fmtKz(r.receivedAmount)}</td>
              <td className="py-3 px-3 text-right text-rose-600 dark:text-rose-400">
                {fmtKz(r.totalCost)}
              </td>
              <td
                className={`py-3 px-3 text-right font-black ${
                  r.operatingResult >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {fmtKz(r.operatingResult)}
              </td>
              <td className="py-3 px-3 text-right font-bold">{r.marginPercent.toFixed(1)}%</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} className="py-8 text-center text-slate-400">
                Sem registos para os filtros seleccionados.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Filters & Export */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Centro de Rentabilidade por Ordem de Serviço
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Controlo económico real por OS (custos de aquisição de peças, mão de obra, rateio e receita recebida)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Pesquisar OS, cliente, equipamento..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 outline-none focus:border-brand-accent"
            />
          </div>
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="todos">Todos os Meses</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
          >
            <Download size={14} /> Exportar Excel
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Receita Líquida (OS)"
          subtitle={`Faturado: ${fmtKz(summary.totalInvoicedAmount)} • Recebido: ${fmtKz(summary.totalReceivedAmount)}`}
          value={fmtKz(summary.totalNetRevenue)}
          icon={<TrendingUp size={18} className="text-emerald-500" />}
        />
        <KpiCard
          title="Custo Total Apurado"
          subtitle={`Directos: ${fmtKz(summary.totalDirectCost)} • Indirectos: ${fmtKz(summary.totalIndirectCost)}`}
          value={fmtKz(summary.totalCost)}
          icon={<Wrench size={18} className="text-rose-500" />}
        />
        <KpiCard
          title="Resultado Operacional"
          subtitle={`Margem Contribuição: ${fmtKz(summary.totalContributionMargin)}`}
          value={fmtKz(summary.totalOperatingResult)}
          icon={<BarChart3 size={18} className="text-indigo-500" />}
        />
        <KpiCard
          title="Rentabilidade Média"
          subtitle={`${summary.lossOrdersCount} prejuízo • ${summary.lowMarginOrdersCount} margem baixa`}
          value={`${summary.averageMarginPercent.toFixed(1)}%`}
          icon={
            summary.lossOrdersCount > 0 ? (
              <AlertTriangle size={18} className="text-amber-500" />
            ) : (
              <Users size={18} className="text-teal-500" />
            )
          }
        />
      </div>

      {/* Dimension Selector */}
      <div className="flex flex-wrap gap-1.5 bg-white dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 w-fit">
        {(
          [
            { id: "os", label: `Por OS (${filteredMetrics.length})` },
            { id: "technicians", label: "Por Técnico" },
            { id: "categories", label: "Por Categoria" },
            { id: "clients", label: "Por Cliente" },
            { id: "monthly", label: "Evolução Mensal" },
            { id: "alerts", label: `Alertas (${alerts.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setDimension(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
              dimension === t.id
                ? "bg-brand-accent text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card>
        {dimension === "os" && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400">
                  <th className="py-3 px-3">OS</th>
                  <th className="py-3 px-3">Cliente</th>
                  <th className="py-3 px-3">Equipamento</th>
                  <th className="py-3 px-3 text-right">Orçado</th>
                  <th className="py-3 px-3 text-right">Receita Líq.</th>
                  <th className="py-3 px-3 text-right">Faturado / Recebido</th>
                  <th className="py-3 px-3 text-right">Custo Total</th>
                  <th className="py-3 px-3 text-right">Marg. Contrib.</th>
                  <th className="py-3 px-3 text-right">Resultado</th>
                  <th className="py-3 px-3 text-right">Margem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMetrics.map((m) => (
                  <tr
                    key={m.orderId}
                    onClick={() => onSelectOrder?.(m.orderId)}
                    className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                      onSelectOrder ? "cursor-pointer" : ""
                    }`}
                  >
                    <td className="py-3 px-3 font-bold text-indigo-600 dark:text-indigo-400">
                      {m.osNumber}
                    </td>
                    <td className="py-3 px-3 font-semibold">{m.clientName}</td>
                    <td className="py-3 px-3 text-slate-500">{m.equipmentType}</td>
                    <td className="py-3 px-3 text-right text-slate-500">
                      {fmtKz(m.budgetComparison.budgetedRevenue)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold">{fmtKz(m.netRevenue)}</td>
                    <td className="py-3 px-3 text-right text-slate-500">
                      {fmtKz(m.invoicedAmount)} / {fmtKz(m.receivedAmount)}
                    </td>
                    <td className="py-3 px-3 text-right text-rose-600 dark:text-rose-400">
                      {fmtKz(m.totalCost)}
                    </td>
                    <td className="py-3 px-3 text-right">{fmtKz(m.contributionMargin)}</td>
                    <td
                      className={`py-3 px-3 text-right font-black ${
                        m.operatingResult >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {fmtKz(m.operatingResult)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] ${
                          m.isLoss
                            ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                            : m.isLowMargin
                              ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                        }`}
                      >
                        {m.marginPercent.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                ))}
                {filteredMetrics.length === 0 && (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-slate-400">
                      Nenhuma Ordem de Serviço encontrada.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {dimension === "technicians" && renderGroupTable(byTechnician, "Técnico (Rateado)")}
        {dimension === "categories" && renderGroupTable(byCategory, "Categoria de Equipamento")}
        {dimension === "clients" && renderGroupTable(byClient, "Cliente")}

        {dimension === "monthly" && (
          <div className="space-y-6">
            {byMonth.length > 0 && (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byMonth}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(val: any) => fmtKz(Number(val))} />
                    <Legend />
                    <Bar dataKey="netRevenue" name="Receita Líquida" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="totalCost" name="Custo Total" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="operatingResult" name="Resultado" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            {renderGroupTable(byMonth, "Mês")}
          </div>
        )}

        {dimension === "alerts" && (
          <div className="space-y-3">
            {alerts.length === 0 ? (
              <p className="text-center py-8 text-xs text-slate-400">
                Nenhuma Ordem de Serviço com prejuízo ou margem abaixo de 15%.
              </p>
            ) : (
              alerts.map((m) => (
                <div
                  key={m.orderId}
                  onClick={() => onSelectOrder?.(m.orderId)}
                  className="p-4 rounded-2xl border border-rose-200/70 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:border-rose-400"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400">
                      {m.isLoss ? <TrendingDown size={18} /> : <AlertTriangle size={18} />}
                    </div>
                    <div>
                      <p className="text-xs font-black text-slate-900 dark:text-white">
                        {m.osNumber} • {m.clientName} ({m.equipmentType})
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {m.isLoss
                          ? "Prejuízo operacional: o custo total excede a receita líquida."
                          : "Margem operacional reduzida (<15%). Rever preço ou custos aplicados."}
                      </p>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <p
                      className={`text-sm font-black ${
                        m.operatingResult < 0 ? "text-red-600" : "text-amber-600"
                      }`}
                    >
                      {fmtKz(m.operatingResult)} ({m.marginPercent.toFixed(1)}%)
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Receita {fmtKz(m.netRevenue)} • Custo {fmtKz(m.totalCost)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
