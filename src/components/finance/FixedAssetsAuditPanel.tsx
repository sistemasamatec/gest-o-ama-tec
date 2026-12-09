import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type {
  AccountingPeriodLock,
  CompanyInfo,
  FinancialAccount,
  FiscalYearClosing,
  InventoryItem,
  Invoice,
  JournalEntry,
  JournalEntryLine,
  Payroll,
  PGCAccount,
  SupplierInvoice,
  Transaction,
} from "../../types";
import { findClosedPeriodLock } from "../../lib/accountingFase2";
import { mergePgcChartOfAccounts } from "../../lib/accountingFase3";
import {
  buildAmortizationJournalLines,
  buildFiscalMaps,
  computeFixedAssetSchedule,
  runAccountingComplianceAudit,
} from "../../lib/accountingFase4";
import { exportToCSV } from "../../lib/utils";

interface FixedAssetsAuditPanelProps {
  invoices: Invoice[];
  supplierInvoices: SupplierInvoice[];
  transactions: Transaction[];
  payrolls: Payroll[];
  financialAccounts: FinancialAccount[];
  inventoryItems: InventoryItem[];
  journalEntries: JournalEntry[];
  pgcAccounts: PGCAccount[];
  accountingPeriods: AccountingPeriodLock[];
  fiscalYearClosings: FiscalYearClosing[];
  companyInfo: CompanyInfo;
  selectedPeriod: string;
  onCreateJournalEntry?: (payload: {
    date: string;
    description: string;
    documentRef?: string;
    lines: JournalEntryLine[];
  }) => Promise<void>;
  onNavigateTab?: (tab: string) => void;
}

const fmtKz = (val: number) =>
  (Number(val) || 0).toLocaleString("pt-AO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const FixedAssetsAuditPanel: React.FC<FixedAssetsAuditPanelProps> = ({
  invoices,
  supplierInvoices,
  transactions,
  payrolls,
  financialAccounts,
  inventoryItems,
  journalEntries,
  pgcAccounts,
  accountingPeriods,
  fiscalYearClosings,
  companyInfo,
  selectedPeriod,
  onCreateJournalEntry,
  onNavigateTab,
}) => {
  const [subView, setSubView] = useState<"auditoria" | "imobilizado" | "mapas">(
    "auditoria",
  );
  const defaultMonth =
    selectedPeriod && /^\d{4}-\d{2}$/.test(selectedPeriod)
      ? selectedPeriod
      : new Date().toISOString().slice(0, 7);
  const [amortPeriod, setAmortPeriod] = useState<string>(defaultMonth);
  const [postingAmort, setPostingAmort] = useState(false);

  const chart = useMemo(() => mergePgcChartOfAccounts(pgcAccounts), [pgcAccounts]);

  const audit = useMemo(
    () =>
      runAccountingComplianceAudit({
        invoices,
        supplierInvoices,
        transactions,
        payrolls,
        financialAccounts,
        inventoryItems,
        journalEntries,
        pgcAccounts,
        accountingPeriods,
        fiscalYearClosings,
        companyInfo,
        period: selectedPeriod || defaultMonth,
      }),
    [
      invoices,
      supplierInvoices,
      transactions,
      payrolls,
      financialAccounts,
      inventoryItems,
      journalEntries,
      pgcAccounts,
      accountingPeriods,
      fiscalYearClosings,
      companyInfo,
      selectedPeriod,
      defaultMonth,
    ],
  );

  const schedule = useMemo(
    () =>
      computeFixedAssetSchedule({
        inventoryItems,
        journalEntries,
        period: amortPeriod,
      }),
    [inventoryItems, journalEntries, amortPeriod],
  );

  const fiscalMaps = useMemo(
    () =>
      buildFiscalMaps({
        supplierInvoices,
        transactions,
        period: selectedPeriod || "todos",
      }),
    [supplierInvoices, transactions, selectedPeriod],
  );

  const isAmortPeriodLocked = useMemo(() => {
    if (!/^\d{4}-\d{2}$/.test(amortPeriod)) return false;
    if (findClosedPeriodLock(`${amortPeriod}-01`, accountingPeriods)) return true;
    const yr = amortPeriod.slice(0, 4);
    return (fiscalYearClosings || []).some(
      (c) => c.year === yr && c.status === "closed",
    );
  }, [amortPeriod, accountingPeriods, fiscalYearClosings]);

  const handlePostAmortization = async () => {
    if (!onCreateJournalEntry || !schedule.isMonthly) return;
    if (schedule.totalPeriodDepreciation <= 0 || schedule.alreadyPostedInJournal) return;
    const lines = buildAmortizationJournalLines({
      schedule,
      chartOfAccounts: chart,
    });
    if (lines.length < 2) return;

    const [yr, mo] = amortPeriod.split("-").map((n) => parseInt(n, 10));
    const lastDay = new Date(yr, mo, 0).getDate();
    const postingDate = `${amortPeriod}-${String(lastDay).padStart(2, "0")}`;

    setPostingAmort(true);
    try {
      await onCreateJournalEntry({
        date: postingDate,
        description: `Amortização e Reintegração do Imobilizado (${amortPeriod})`,
        documentRef: `AMORT-${amortPeriod}`,
        lines,
      });
    } finally {
      setPostingAmort(false);
    }
  };

  const handleExportAssetsCsv = () => {
    const rows = schedule.rows.map((r) => ({
      Código: r.code,
      "Descrição do Bem": r.name,
      Categoria: r.category,
      "Conta PGC": r.pgcAccountCode,
      "Data Aquisição": r.acquisitionDate,
      "Valor de Aquisição (Kz)": r.acquisitionCost,
      "Vida Útil (Anos)": r.usefulLifeYears,
      "Taxa Anual (%)": r.annualRatePct,
      [`Amortização ${schedule.period} (Kz)`]: r.periodDepreciation,
      "Amortização Acumulada (Kz)": r.accumulatedDepreciation,
      "Valor Líquido Contab. (Kz)": r.netBookValue,
    }));
    exportToCSV(rows, `mapa_imobilizado_amortizacoes_${schedule.period}`);
  };

  const handleExportWithholdingCsv = () => {
    const rows = fiscalMaps.withholdingMap.map((r) => ({
      Data: r.date,
      Documento: r.documentNumber,
      Entidade: r.supplierName,
      NIF: r.supplierNif || "SEM NIF",
      Tipo: r.taxType,
      "Base Tributável (Kz)": r.baseAmount,
      "Taxa (%)": r.ratePct,
      "Valor Retido (Kz)": r.withheldAmount,
    }));
    exportToCSV(rows, `mapa_retencoes_agt_${selectedPeriod || "todos"}`);
  };

  const handleExportSupplierVatCsv = () => {
    const rows = fiscalMaps.supplierVatMap.map((r) => ({
      Data: r.issueDate,
      "N.º Fatura": r.invoiceNumber,
      Fornecedor: r.supplierName,
      NIF: r.supplierNif || "-",
      Natureza: r.expenseNature,
      "Base Tributável (Kz)": r.baseAmount,
      "IVA (%)": r.vatRate,
      "IVA Dedutível (Kz)": r.vatDeductibleAmount,
      "Retenção 6.5% (Kz)": r.retentionAmount,
      "Total Documento (Kz)": r.totalAmount,
      Estado: r.status,
    }));
    exportToCSV(rows, `mapa_fornecedores_iva_${selectedPeriod || "todos"}`);
  };

  return (
    <div className="bg-white dark:bg-slate-800 p-6 md:p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
      {/* Header + Subview Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-5">
        <div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Auditoria Contabilística, Imobilizado & Mapas AGT
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
            Pré-auditoria de conformidade fiscal, amortizações da Classe 1 e mapas oficiais de retenções/fornecedores
          </p>
        </div>

        <div className="flex items-center bg-slate-100 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-700/80 p-1 rounded-xl w-max">
          {(
            [
              { id: "auditoria", label: "Auditoria & Conciliação" },
              { id: "imobilizado", label: "Imobilizado & Amortizações" },
              { id: "mapas", label: "Mapas Fiscais AGT" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubView(item.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                subView === item.id
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUBVIEW 1: AUDITORIA & CONCILIAÇÃO */}
      {subView === "auditoria" && (
        <div className="space-y-6">
          {/* Top Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Índice de Conformidade
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span
                  className={`text-2xl font-black font-mono ${
                    audit.score >= 85
                      ? "text-emerald-600 dark:text-emerald-400"
                      : audit.score >= 60
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {audit.score}%
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  {audit.conformeCount}/{audit.checks.length} conformes
                </span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Saldo Contas Operacionais
              </p>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono">
                Kz {fmtKz(audit.treasuryBalance)}
              </p>
              <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                Bancos e Caixas ativos
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Saldo Razão Contas 43 + 45
              </p>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono">
                Kz {fmtKz(audit.ledgerCashBankBalance)}
              </p>
              <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                Diferença: Kz {fmtKz(audit.treasuryDifference)}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Alertas Detetados
              </p>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono">
                {audit.criticalCount} críticos · {audit.warningCount} avisos
              </p>
              <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                Período analisado: {audit.period}
              </p>
            </div>
          </div>

          {/* Diagnostic Checklist */}
          <div className="space-y-3">
            {audit.checks.map((chk) => {
              const Icon =
                chk.severity === "conforme"
                  ? CheckCircle2
                  : chk.severity === "critico"
                    ? XCircle
                    : AlertTriangle;
              const borderCls =
                chk.severity === "conforme"
                  ? "border-emerald-200/70 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-950/10"
                  : chk.severity === "critico"
                    ? "border-rose-200 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/15"
                    : "border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/15";
              const iconCls =
                chk.severity === "conforme"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : chk.severity === "critico"
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-amber-600 dark:text-amber-400";

              return (
                <div
                  key={chk.id}
                  className={`p-4 rounded-xl border ${borderCls} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                >
                  <div className="flex items-start gap-3">
                    <Icon size={18} className={`${iconCls} shrink-0 mt-0.5`} />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {chk.title}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-[11px] font-semibold text-slate-500">
                          {chk.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                        {chk.summary}
                      </p>
                      {chk.actionHint && (
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
                          Recomendação: {chk.actionHint}
                        </p>
                      )}
                    </div>
                  </div>

                  {chk.targetTab && chk.severity !== "conforme" && (
                    <button
                      type="button"
                      onClick={() => {
                        if (chk.targetTab === "imobilizado") {
                          setSubView("imobilizado");
                        } else if (onNavigateTab) {
                          onNavigateTab(chk.targetTab);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-brand-primary rounded-lg text-[11px] font-bold text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer transition-colors"
                    >
                      Verificar <ExternalLink size={12} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBVIEW 2: IMOBILIZADO & AMORTIZAÇÕES */}
      {subView === "imobilizado" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 dark:bg-slate-900/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <Building2 size={18} className="text-brand-primary dark:text-sky-400" />
              <div>
                <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                  Mapa de Reintegrações e Amortizações (Classe 1 PGC)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Taxas baseadas na tabela fiscal angolana (Decreto Presidencial 207/15) sobre bens de Património e Ferramentas
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="month"
                value={amortPeriod}
                onChange={(e) => setAmortPeriod(e.target.value)}
                className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none"
              />

              <button
                type="button"
                onClick={handleExportAssetsCsv}
                disabled={schedule.rows.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 disabled:opacity-50 rounded-xl text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Download size={13} /> Exportar Mapa
              </button>

              {onCreateJournalEntry && (
                <button
                  type="button"
                  onClick={handlePostAmortization}
                  disabled={
                    postingAmort ||
                    schedule.alreadyPostedInJournal ||
                    schedule.totalPeriodDepreciation <= 0 ||
                    isAmortPeriodLocked
                  }
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                    schedule.alreadyPostedInJournal
                      ? "bg-emerald-600 text-white opacity-90 cursor-default"
                      : isAmortPeriodLocked
                        ? "bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-not-allowed"
                        : "bg-brand-primary hover:bg-brand-accent text-white shadow-sm cursor-pointer disabled:opacity-50"
                  }`}
                >
                  {isAmortPeriodLocked ? (
                    <>
                      <Lock size={13} /> Período Fechado
                    </>
                  ) : schedule.alreadyPostedInJournal ? (
                    <>
                      <CheckCircle2 size={13} /> Contabilizado ({schedule.postedEntryNumber || "Diário"})
                    </>
                  ) : postingAmort ? (
                    "A contabilizar..."
                  ) : (
                    <>
                      <ShieldCheck size={13} /> Contabilizar D 65 / C 18
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* KPIs Imobilizado */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Valor Bruto (Contas 11/12)
              </p>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono">
                Kz {fmtKz(schedule.totalAcquisitionCost)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {schedule.rows.length} bem(ns) depreciável(eis)
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Quota do Período ({schedule.period})
              </p>
              <p className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-1 font-mono">
                Kz {fmtKz(schedule.totalPeriodDepreciation)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Custo conta 65 no mês
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Amortização Acumulada (18)
              </p>
              <p className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1 font-mono">
                Kz {fmtKz(schedule.totalAccumulatedDepreciation)}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Valor Líquido Contabilístico
              </p>
              <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1 font-mono">
                Kz {fmtKz(schedule.totalNetBookValue)}
              </p>
            </div>
          </div>

          {schedule.rows.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500">
              Não existem bens de património ou ferramentas com valor de aquisição registado em Inventário Interno.
            </div>
          ) : (
            <div className="overflow-x-auto no-scrollbar rounded-xl border border-slate-100 dark:border-slate-800">
              <table className="w-full text-left border-collapse min-w-[860px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black text-slate-400 uppercase tracking-wider bg-slate-50/60 dark:bg-slate-900/40">
                    <th className="px-4 py-3">Código / Bem</th>
                    <th className="px-4 py-3">PGC</th>
                    <th className="px-4 py-3">Aquisição</th>
                    <th className="px-4 py-3 text-right">Valor Bruto</th>
                    <th className="px-4 py-3 text-right">Taxa / Vida</th>
                    <th className="px-4 py-3 text-right">Amort. Período</th>
                    <th className="px-4 py-3 text-right">Amort. Acum.</th>
                    <th className="px-4 py-3 text-right">Valor Líquido</th>
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-slate-100 dark:divide-slate-800/60">
                  {schedule.rows.map((row) => (
                    <tr
                      key={row.itemId}
                      className="hover:bg-slate-50/40 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {row.code} — {row.name}
                        </p>
                        <p className="text-[11px] text-slate-500">{row.category}</p>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-600 dark:text-slate-300">
                        {row.pgcAccountCode}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                        {row.acquisitionDate}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {fmtKz(row.acquisitionCost)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-600 dark:text-slate-400">
                        {row.annualRatePct.toFixed(1)}% · {row.usefulLifeYears}a
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {fmtKz(row.periodDepreciation)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-amber-600 dark:text-amber-400">
                        {fmtKz(row.accumulatedDepreciation)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {fmtKz(row.netBookValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBVIEW 3: MAPAS FISCAIS AGT */}
      {subView === "mapas" && (
        <div className="space-y-8">
          {/* Mapa de Retenções na Fonte */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  Mapa de Retenções na Fonte (6.5% Prestadores & IPU 15%)
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Período: {selectedPeriod || "todos"} · Total retido a entregar:{" "}
                  <strong className="text-slate-900 dark:text-white">
                    Kz {fmtKz(fiscalMaps.totalWithheld)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportWithholdingCsv}
                disabled={fiscalMaps.withholdingMap.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-brand-primary hover:bg-brand-accent disabled:opacity-50 text-white rounded-xl text-[10px] font-black uppercase tracking-wider cursor-pointer"
              >
                <FileSpreadsheet size={13} /> Exportar Mapa Retenções
              </button>
            </div>

            {fiscalMaps.withholdingMap.length === 0 ? (
              <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500">
                Sem retenções na fonte registadas neste período.
              </div>
            ) : (
              <div className="overflow-x-auto no-scrollbar rounded-xl border border-slate-100 dark:border-slate-800">
                <table className="w-full text-left border-collapse min-w-[760px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black text-slate-400 uppercase tracking-wider bg-slate-50/60 dark:bg-slate-900/40">
                      <th className="px-4 py-3">Data</th>
                      <th className="px-4 py-3">Documento</th>
                      <th className="px-4 py-3">Entidade / Prestador</th>
                      <th className="px-4 py-3">NIF</th>
                      <th className="px-4 py-3">Imposto</th>
                      <th className="px-4 py-3 text-right">Base (Kz)</th>
                      <th className="px-4 py-3 text-right">Taxa</th>
                      <th className="px-4 py-3 text-right">Retido (Kz)</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs divide-y divide-slate-100 dark:divide-slate-800/60">
                    {fiscalMaps.withholdingMap.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          {r.date}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                          {r.documentNumber}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                          {r.supplierName}
                        </td>
                        <td
                          className={`px-4 py-3 font-mono ${
                            r.missingNif
                              ? "text-rose-600 dark:text-rose-400 font-bold"
                              : "text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {r.supplierNif || "NIF em falta"}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                          {r.taxType}
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          {fmtKz(r.baseAmount)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          {r.ratePct}%
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                          {fmtKz(r.withheldAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Mapa Recapitulativo de Fornecedores */}
          <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-700">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  Mapa Recapitulativo de Fornecedores & IVA Dedutível
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Base tributável: <strong>Kz {fmtKz(fiscalMaps.totalSupplierBase)}</strong> · IVA dedutível apurado:{" "}
                  <strong>Kz {fmtKz(fiscalMaps.totalSupplierVatDeductible)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportSupplierVatCsv}
                disabled={fiscalMaps.supplierVatMap.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white rounded-xl text-[10px] font-black uppercase tracking-wider cursor-pointer"
              >
                <Download size={13} /> Exportar Mapa Fornecedores
              </button>
            </div>

            {fiscalMaps.supplierVatMap.length === 0 ? (
              <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500">
                Sem faturas de fornecedores registadas neste período.
              </div>
            ) : (
              <div className="overflow-x-auto no-scrollbar rounded-xl border border-slate-100 dark:border-slate-800">
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black text-slate-400 uppercase tracking-wider bg-slate-50/60 dark:bg-slate-900/40">
                      <th className="px-4 py-3">Data</th>
                      <th className="px-4 py-3">Fatura</th>
                      <th className="px-4 py-3">Fornecedor</th>
                      <th className="px-4 py-3">NIF</th>
                      <th className="px-4 py-3 text-right">Base (Kz)</th>
                      <th className="px-4 py-3 text-right">IVA Ded. (Kz)</th>
                      <th className="px-4 py-3 text-right">Retenção (Kz)</th>
                      <th className="px-4 py-3 text-right">Total (Kz)</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs divide-y divide-slate-100 dark:divide-slate-800/60">
                    {fiscalMaps.supplierVatMap.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          {r.issueDate}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                          {r.invoiceNumber}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                          {r.supplierName}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                          {r.supplierNif || "-"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          {fmtKz(r.baseAmount)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                          {fmtKz(r.vatDeductibleAmount)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-amber-600 dark:text-amber-400">
                          {fmtKz(r.retentionAmount)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {fmtKz(r.totalAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
