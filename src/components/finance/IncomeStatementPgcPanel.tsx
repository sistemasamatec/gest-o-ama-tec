import React, { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  FileSpreadsheet,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type {
  CompanyInfo,
  Invoice,
  JournalEntry,
  Payroll,
  PGCAccount,
  SupplierInvoice,
  Transaction,
} from "../../types";
import { extractDateYmd } from "../../lib/accountingFase1";
import { computeIncomeStatementPGC } from "../../lib/accountingFase4";
import { exportToCSV } from "../../lib/utils";

interface IncomeStatementPgcPanelProps {
  invoices: Invoice[];
  supplierInvoices: SupplierInvoice[];
  transactions: Transaction[];
  payrolls: Payroll[];
  journalEntries: JournalEntry[];
  pgcAccounts: PGCAccount[];
  companyInfo: CompanyInfo;
  defaultPeriod?: string;
}

const fmtKz = (val: number) =>
  (Number(val) || 0).toLocaleString("pt-AO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const IncomeStatementPgcPanel: React.FC<IncomeStatementPgcPanelProps> = ({
  invoices,
  supplierInvoices,
  transactions,
  payrolls,
  journalEntries,
  pgcAccounts,
  companyInfo,
  defaultPeriod,
}) => {
  const currentYear = String(new Date().getFullYear());
  const [granularity, setGranularity] = useState<"anual" | "mensal" | "todos">(
    defaultPeriod && /^\d{4}-\d{2}$/.test(defaultPeriod) ? "mensal" : "anual",
  );
  const [selectedYear, setSelectedYear] = useState<string>(
    defaultPeriod && /^\d{4}/.test(defaultPeriod)
      ? defaultPeriod.slice(0, 4)
      : currentYear,
  );
  const [selectedMonth, setSelectedMonth] = useState<string>(
    defaultPeriod && /^\d{4}-\d{2}$/.test(defaultPeriod)
      ? defaultPeriod
      : new Date().toISOString().slice(0, 7),
  );

  const availableYears = useMemo(() => {
    const yrs = new Set<string>([currentYear, String(Number(currentYear) - 1)]);
    for (const inv of invoices || []) {
      const d = extractDateYmd(inv?.date);
      if (d && d.length >= 4) yrs.add(d.slice(0, 4));
    }
    for (const t of transactions || []) {
      const d = extractDateYmd(t?.date);
      if (d && d.length >= 4) yrs.add(d.slice(0, 4));
    }
    for (const si of supplierInvoices || []) {
      const d = extractDateYmd(si?.issueDate);
      if (d && d.length >= 4) yrs.add(d.slice(0, 4));
    }
    for (const je of journalEntries || []) {
      const d = extractDateYmd(je?.date);
      if (d && d.length >= 4) yrs.add(d.slice(0, 4));
    }
    return Array.from(yrs).sort().reverse();
  }, [currentYear, invoices, transactions, supplierInvoices, journalEntries]);

  const availableMonths = useMemo(() => {
    const mos = new Set<string>([new Date().toISOString().slice(0, 7)]);
    for (const inv of invoices || []) {
      const d = extractDateYmd(inv?.date);
      if (d && d.length >= 7) mos.add(d.slice(0, 7));
    }
    for (const t of transactions || []) {
      const d = extractDateYmd(t?.date);
      if (d && d.length >= 7) mos.add(d.slice(0, 7));
    }
    for (const si of supplierInvoices || []) {
      const d = extractDateYmd(si?.issueDate);
      if (d && d.length >= 7) mos.add(d.slice(0, 7));
    }
    for (const je of journalEntries || []) {
      const d = extractDateYmd(je?.date);
      if (d && d.length >= 7) mos.add(d.slice(0, 7));
    }
    return Array.from(mos).sort().reverse();
  }, [invoices, transactions, supplierInvoices, journalEntries]);

  const activePeriod =
    granularity === "todos"
      ? "todos"
      : granularity === "anual"
        ? selectedYear
        : selectedMonth;

  const dr = useMemo(
    () =>
      computeIncomeStatementPGC({
        invoices,
        supplierInvoices,
        transactions,
        payrolls,
        journalEntries,
        pgcAccounts,
        companyInfo,
        period: activePeriod,
      }),
    [
      invoices,
      supplierInvoices,
      transactions,
      payrolls,
      journalEntries,
      pgcAccounts,
      companyInfo,
      activePeriod,
    ],
  );

  const handleExportCsv = () => {
    const rows = dr.lines.map((line) => ({
      "Conta / Código PGC": line.code,
      Rubrica: line.label,
      [`Período (${dr.period}) (Kz)`]: line.amount,
      ...(dr.previousPeriod
        ? {
            [`Período Anterior (${dr.previousPeriod}) (Kz)`]:
              line.previousAmount ?? 0,
            "Variação (Kz)": line.varianceKz ?? 0,
            "Variação (%)":
              line.variancePct !== null ? `${line.variancePct.toFixed(1)}%` : "-",
          }
        : {}),
    }));
    exportToCSV(rows, `demonstracao_resultados_pgc_${dr.period}`);
  };

  return (
    <div className="bg-white dark:bg-slate-800 p-6 md:p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-5">
        <div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Demonstração de Resultados por Natureza (PGC)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
            Apuramento das Classes 6, 7 e 8 (Decreto 82/01) · Regime IVA{" "}
            {dr.regime.toUpperCase()} · {dr.taxCalculationRequiresReview ? "Imposto Industrial por validar" : "Imposto Industrial (" + dr.industrialTaxRate + "%)"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center bg-slate-100 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-700/80 p-1 rounded-xl">
            {(["anual", "mensal", "todos"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  granularity === g
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                {g === "anual" ? "Anual" : g === "mensal" ? "Mensal" : "Histórico"}
              </button>
            ))}
          </div>

          {granularity === "anual" && (
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  Exercício {yr}
                </option>
              ))}
            </select>
          )}

          {granularity === "mensal" && (
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none"
            >
              {availableMonths.map((mo) => (
                <option key={mo} value={mo}>
                  {mo}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-2 px-4 py-2 bg-brand-primary hover:bg-brand-accent text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-sm cursor-pointer"
          >
            <Download size={14} /> Exportar Excel / CSV
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
            Proveitos Operacionais (Cl. 7)
          </p>
          <p className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono">
            Kz {fmtKz(dr.totalProveitosOperacionais)}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
            Custos Operacionais (Cl. 6)
          </p>
          <p className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono">
            Kz {fmtKz(dr.totalCustosOperacionais)}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
            Resultado Operacional (EBIT)
          </p>
          <p
            className={`text-xl font-black mt-1 font-mono ${
              dr.resultadoOperacional >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            Kz {fmtKz(dr.resultadoOperacional)}
          </p>
          <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
            Margem Operacional: {dr.margemOperacionalPct.toFixed(1)}%
          </p>
        </div>

        <div
          className={`p-4 rounded-xl border ${
            dr.resultadoLiquido >= 0
              ? "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-900/50"
              : "bg-rose-50/60 dark:bg-rose-950/20 border-rose-200/70 dark:border-rose-900/50"
          }`}
        >
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">
            {dr.taxCalculationRequiresReview ? "Resultado antes do Imposto Industrial" : "Resultado Líquido (Conta 88)"}
          </p>
          <div className="flex items-center gap-2 mt-1">
            {dr.resultadoLiquido >= 0 ? (
              <TrendingUp size={18} className="text-emerald-600 dark:text-emerald-400" />
            ) : (
              <TrendingDown size={18} className="text-rose-600 dark:text-rose-400" />
            )}
            <p
              className={`text-xl font-black font-mono ${
                dr.resultadoLiquido >= 0
                  ? "text-emerald-700 dark:text-emerald-300"
                  : "text-rose-700 dark:text-rose-300"
              }`}
            >
              Kz {fmtKz(dr.resultadoLiquido)}
            </p>
          </div>
          <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
            Margem Líquida: {dr.margemLiquidaPct.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto no-scrollbar rounded-xl border border-slate-100 dark:border-slate-800">
        <table className="w-full text-left border-collapse min-w-[720px]">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black text-slate-400 uppercase tracking-wider bg-slate-50/60 dark:bg-slate-900/40">
              <th className="px-4 py-3.5 w-24">PGC</th>
              <th className="px-4 py-3.5">Rubrica / Natureza</th>
              <th className="px-4 py-3.5 text-right">
                {dr.period === "todos" ? "Acumulado (Kz)" : `${dr.period} (Kz)`}
              </th>
              {dr.previousPeriod && (
                <>
                  <th className="px-4 py-3.5 text-right">
                    {dr.previousPeriod} (Kz)
                  </th>
                  <th className="px-4 py-3.5 text-right">Variação (Kz / %)</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="text-xs divide-y divide-slate-100 dark:divide-slate-800/70">
            {dr.lines.map((line) => {
              const isFinal = line.code === "88";
              const isSub = line.isTotal && !isFinal;
              return (
                <tr
                  key={`${line.code}-${line.label}`}
                  className={
                    isFinal
                      ? "bg-slate-900 text-white dark:bg-slate-950 font-black"
                      : isSub
                        ? "bg-slate-50 dark:bg-slate-900/60 font-bold text-slate-900 dark:text-white"
                        : "hover:bg-slate-50/50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300"
                  }
                >
                  <td
                    className={`px-4 py-3 font-mono text-[11px] ${
                      isFinal
                        ? "text-slate-300"
                        : "text-slate-400 dark:text-slate-500 font-bold"
                    }`}
                  >
                    {line.code}
                  </td>
                  <td className="px-4 py-3">{line.label}</td>
                  <td
                    className={`px-4 py-3 text-right font-mono ${
                      isFinal
                        ? line.amount >= 0
                          ? "text-emerald-400"
                          : "text-rose-400"
                        : line.isDeduction && line.amount > 0
                          ? "text-rose-600 dark:text-rose-400"
                          : ""
                    }`}
                  >
                    {line.isDeduction && line.amount > 0 && !isFinal
                      ? `(${fmtKz(line.amount)})`
                      : fmtKz(line.amount)}
                  </td>

                  {dr.previousPeriod && (
                    <>
                      <td
                        className={`px-4 py-3 text-right font-mono ${
                          isFinal ? "text-slate-300" : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {line.isDeduction && (line.previousAmount || 0) > 0 && !isFinal
                          ? `(${fmtKz(line.previousAmount || 0)})`
                          : fmtKz(line.previousAmount || 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {line.varianceKz === null ? (
                          "—"
                        ) : (
                          <span
                            className={`inline-flex items-center justify-end gap-1 ${
                              line.varianceKz === 0
                                ? isFinal
                                  ? "text-slate-400"
                                  : "text-slate-400"
                                : (line.isDeduction ? line.varianceKz < 0 : line.varianceKz > 0)
                                  ? isFinal
                                    ? "text-emerald-400"
                                    : "text-emerald-600 dark:text-emerald-400"
                                  : isFinal
                                    ? "text-rose-400"
                                    : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {line.varianceKz > 0 ? (
                              <ArrowUpRight size={12} />
                            ) : line.varianceKz < 0 ? (
                              <ArrowDownRight size={12} />
                            ) : null}
                            {line.varianceKz >= 0 ? "+" : ""}
                            {fmtKz(line.varianceKz)}
                            {line.variancePct !== null
                              ? ` (${line.variancePct >= 0 ? "+" : ""}${line.variancePct.toFixed(1)}%)`
                              : ""}
                          </span>
                        )}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Note */}
      <div className="p-4 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-slate-800 flex items-start gap-3">
        <FileSpreadsheet size={16} className="text-brand-primary dark:text-sky-400 shrink-0 mt-0.5" />
        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
          Esta Demonstração de Resultados agrega automaticamente todas as faturas fiscais emitidas (excluindo pró-formas e anuladas), faturas de fornecedores, folhas salariais, transações de tesouraria e lançamentos manuais do Livro Diário (incluindo amortizações da conta 65), preservando o histórico mesmo após o encerramento anual do exercício.
        </p>
      </div>
    </div>
  );
};
