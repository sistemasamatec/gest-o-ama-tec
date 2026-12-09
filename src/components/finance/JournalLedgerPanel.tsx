import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Lock,
  Plus,
  Search,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import type {
  AccountingPeriodLock,
  CompanyInfo,
  FiscalYearClosing,
  Invoice,
  JournalEntry,
  JournalEntryLine,
  Payroll,
  PGCAccount,
  SupplierInvoice,
  Transaction,
} from "../../types";
import {
  buildAutomaticJournalEntries,
  buildUnifiedJournal,
  computeGeneralLedgerAccount,
  mergePgcChartOfAccounts,
  validateJournalEntryLines,
} from "../../lib/accountingFase3";
import { findClosedPeriodLock } from "../../lib/accountingFase2";
import { exportToCSV } from "../../lib/utils";

interface JournalLedgerPanelProps {
  mode: "diario" | "razao";
  invoices: Invoice[];
  supplierInvoices: SupplierInvoice[];
  transactions: Transaction[];
  payrolls: Payroll[];
  companyInfo: CompanyInfo;
  pgcAccounts: PGCAccount[];
  journalEntries: JournalEntry[];
  accountingPeriods: AccountingPeriodLock[];
  fiscalYearClosings: FiscalYearClosing[];
  selectedPeriod: string;
  onCreateJournalEntry?: (payload: {
    date: string;
    description: string;
    documentRef?: string;
    lines: JournalEntryLine[];
  }) => Promise<void>;
  onReverseJournalEntry?: (entry: JournalEntry, reason: string) => Promise<void>;
}

const SOURCE_LABELS: Record<JournalEntry["sourceType"], { label: string; cls: string }> = {
  manual: {
    label: "Manual / Ajuste",
    cls: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-300",
  },
  invoice: {
    label: "Faturação",
    cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300",
  },
  supplier_invoice: {
    label: "Fatura Fornecedor",
    cls: "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300",
  },
  transaction: {
    label: "Tesouraria",
    cls: "bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-300",
  },
  payroll: {
    label: "Salários",
    cls: "bg-purple-50 text-purple-700 dark:bg-purple-950/30 dark:text-purple-300",
  },
  year_end_closing: {
    label: "Fecho Anual",
    cls: "bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900",
  },
  reversal: {
    label: "Estorno",
    cls: "bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300",
  },
};

const fmtKz = (val: number) =>
  (Number(val) || 0).toLocaleString("pt-AO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const JournalLedgerPanel: React.FC<JournalLedgerPanelProps> = ({
  mode,
  invoices,
  supplierInvoices,
  transactions,
  payrolls,
  companyInfo,
  pgcAccounts,
  journalEntries,
  accountingPeriods,
  fiscalYearClosings,
  selectedPeriod,
  onCreateJournalEntry,
  onReverseJournalEntry,
}) => {
  const [subView, setSubView] = useState<"diario" | "razao">(mode);
  useEffect(() => {
    setSubView(mode);
  }, [mode]);

  const [periodFilter, setPeriodFilter] = useState<string>(selectedPeriod || "todos");
  useEffect(() => {
    if (selectedPeriod) setPeriodFilter(selectedPeriod);
  }, [selectedPeriod]);

  const [originFilter, setOriginFilter] = useState<"todos" | "automaticos" | "manuais">("todos");
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [selectedAccountCode, setSelectedAccountCode] = useState<string>("43");

  // New Entry Modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [entryDesc, setEntryDesc] = useState("");
  const [entryDocRef, setEntryDocRef] = useState("");
  const [lines, setLines] = useState<JournalEntryLine[]>([
    { accountCode: "62", accountName: "Fornecimentos e Serv. Terceiros", debit: 0, credit: 0 },
    { accountCode: "43", accountName: "Depósitos em Bancos", debit: 0, credit: 0 },
  ]);
  const [savingEntry, setSavingEntry] = useState(false);

  // Reversal Modal
  const [reverseTarget, setReverseTarget] = useState<JournalEntry | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [reversing, setReversing] = useState(false);

  const chart = useMemo(() => mergePgcChartOfAccounts(pgcAccounts), [pgcAccounts]);
  const activeAccounts = useMemo(
    () => chart.filter((a) => a.active !== false),
    [chart],
  );

  const automaticEntries = useMemo(
    () =>
      buildAutomaticJournalEntries({
        invoices,
        supplierInvoices,
        transactions,
        payrolls,
        companyInfo,
        chartOfAccounts: chart,
      }),
    [invoices, supplierInvoices, transactions, payrolls, companyInfo, chart],
  );

  const allUnifiedEntries = useMemo(
    () =>
      buildUnifiedJournal({
        manualEntries: journalEntries,
        automaticEntries,
        period: "todos",
        includeAnnulled: true,
      }),
    [journalEntries, automaticEntries],
  );

  const periodOptions = useMemo(() => {
    const months = new Set<string>();
    for (const e of allUnifiedEntries) {
      if (e.period && /^\d{4}-\d{2}$/.test(e.period)) {
        months.add(e.period);
      }
    }
    return Array.from(months).sort().reverse();
  }, [allUnifiedEntries]);

  const filteredJournal = useMemo(() => {
    const q = search.trim().toLowerCase();
    return buildUnifiedJournal({
      manualEntries: journalEntries,
      automaticEntries,
      period: periodFilter,
      includeAnnulled: true,
    })
      .filter((e) => {
        if (originFilter === "automaticos" && !e.isAutomatic) return false;
        if (originFilter === "manuais" && e.isAutomatic) return false;
        if (!q) return true;
        return (
          e.entryNumber.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          (e.documentRef || "").toLowerCase().includes(q) ||
          e.lines.some(
            (l) =>
              l.accountCode.toLowerCase().includes(q) ||
              l.accountName.toLowerCase().includes(q),
          )
        );
      })
      .slice()
      .reverse();
  }, [journalEntries, automaticEntries, periodFilter, originFilter, search]);

  const journalTotals = useMemo(() => {
    let debit = 0;
    let credit = 0;
    let postedCount = 0;
    for (const e of filteredJournal) {
      if (e.status === "anulado") continue;
      postedCount += 1;
      debit += Number(e.totalDebit) || 0;
      credit += Number(e.totalCredit) || 0;
    }
    return {
      postedCount,
      debit: Math.round(debit * 100) / 100,
      credit: Math.round(credit * 100) / 100,
    };
  }, [filteredJournal]);

  const ledgerResult = useMemo(
    () =>
      computeGeneralLedgerAccount({
        accountCode: selectedAccountCode,
        chartOfAccounts: chart,
        unifiedEntries: allUnifiedEntries,
        period: periodFilter,
      }),
    [selectedAccountCode, chart, allUnifiedEntries, periodFilter],
  );

  // Modal validation state
  const entryPeriodLock = useMemo(() => {
    const mLock = findClosedPeriodLock(entryDate, accountingPeriods);
    if (mLock) return `Período ${mLock.period} está fechado.`;
    const yr = entryDate.slice(0, 4);
    const yLock = fiscalYearClosings.find((c) => c.year === yr && c.status === "closed");
    if (yLock) return `Exercício fiscal ${yLock.year} encontra-se encerrado.`;
    return null;
  }, [entryDate, accountingPeriods, fiscalYearClosings]);

  const draftValidation = useMemo(
    () => validateJournalEntryLines(lines, chart),
    [lines, chart],
  );

  const draftSums = useMemo(() => {
    const d = lines.reduce((s, l) => s + Math.max(0, Number(l.debit) || 0), 0);
    const c = lines.reduce((s, l) => s + Math.max(0, Number(l.credit) || 0), 0);
    return {
      debit: Math.round(d * 100) / 100,
      credit: Math.round(c * 100) / 100,
      diff: Math.round((d - c) * 100) / 100,
    };
  }, [lines]);

  const handleUpdateLine = (idx: number, patch: Partial<JournalEntryLine>) => {
    setLines((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if (patch.accountCode !== undefined) {
          const found = chart.find((a) => a.code === patch.accountCode);
          if (found) next.accountName = found.name;
        }
        if (patch.debit !== undefined && Number(patch.debit) > 0) {
          next.credit = 0;
        }
        if (patch.credit !== undefined && Number(patch.credit) > 0) {
          next.debit = 0;
        }
        return next;
      }),
    );
  };

  const handleBalanceLastLine = () => {
    if (lines.length < 2 || Math.abs(draftSums.diff) < 0.01) return;
    const lastIdx = lines.length - 1;
    setLines((prev) =>
      prev.map((row, i) => {
        if (i !== lastIdx) return row;
        const withoutLastD = draftSums.debit - (Number(row.debit) || 0);
        const withoutLastC = draftSums.credit - (Number(row.credit) || 0);
        const delta = Math.round((withoutLastD - withoutLastC) * 100) / 100;
        if (delta > 0) {
          return { ...row, debit: 0, credit: delta };
        }
        if (delta < 0) {
          return { ...row, debit: Math.abs(delta), credit: 0 };
        }
        return row;
      }),
    );
  };

  const handleSubmitNewEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateJournalEntry || entryPeriodLock || !draftValidation.valid) return;
    setSavingEntry(true);
    try {
      await onCreateJournalEntry({
        date: entryDate,
        description: entryDesc.trim(),
        documentRef: entryDocRef.trim(),
        lines: draftValidation.normalizedLines,
      });
      setShowNewModal(false);
      setEntryDesc("");
      setEntryDocRef("");
      setLines([
        { accountCode: "62", accountName: "Fornecimentos e Serv. Terceiros", debit: 0, credit: 0 },
        { accountCode: "43", accountName: "Depósitos em Bancos", debit: 0, credit: 0 },
      ]);
    } finally {
      setSavingEntry(false);
    }
  };

  const handleConfirmReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTarget || !onReverseJournalEntry) return;
    setReversing(true);
    try {
      await onReverseJournalEntry(reverseTarget, reverseReason);
      setReverseTarget(null);
      setReverseReason("");
    } finally {
      setReversing(false);
    }
  };

  const handleExportJournal = () => {
    const flatRows: Record<string, any>[] = [];
    for (const entry of filteredJournal) {
      for (const line of entry.lines) {
        flatRows.push({
          "Nº Diário": entry.entryNumber,
          Data: entry.date,
          Período: entry.period,
          Origem: SOURCE_LABELS[entry.sourceType]?.label || entry.sourceType,
          Estado: entry.status === "anulado" ? "Anulado" : "Registado",
          Documento: entry.documentRef || "-",
          Descrição: entry.description,
          "Código PGC": line.accountCode,
          "Conta PGC": line.accountName,
          "Débito (Kz)": line.debit || 0,
          "Crédito (Kz)": line.credit || 0,
        });
      }
    }
    exportToCSV(flatRows, `livro_diario_${periodFilter}`);
  };

  const handleExportLedger = () => {
    const rows = ledgerResult.rows.map((r) => ({
      Data: r.date,
      "Nº Diário": r.entryNumber,
      Documento: r.documentRef || "-",
      Descrição: r.description,
      "Débito (Kz)": r.debit,
      "Crédito (Kz)": r.credit,
      "Saldo Progressivo (Kz)": r.runningBalance,
    }));
    exportToCSV(rows, `razao_conta_${selectedAccountCode}_${periodFilter}`);
  };

  return (
    <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
      {/* Header & Switch */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-5">
        <div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
            <BookOpen size={20} className="text-brand-primary" />
            {subView === "diario"
              ? "Livro Diário (Partida Dobrada)"
              : "Razão Geral (Movimentos por Conta)"}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {subView === "diario"
              ? "Registo cronológico unificado de lançamentos automáticos operacionais e lançamentos manuais/ajustes."
              : "Extrato analítico de movimentos e saldo progressivo de cada conta do Plano Geral de Contas."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/70 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setSubView("diario")}
              className={`px-3.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all ${
                subView === "diario"
                  ? "bg-white dark:bg-slate-800 text-brand-primary shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Livro Diário
            </button>
            <button
              type="button"
              onClick={() => setSubView("razao")}
              className={`px-3.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all ${
                subView === "razao"
                  ? "bg-white dark:bg-slate-800 text-brand-primary shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Razão Geral
            </button>
          </div>

          <button
            type="button"
            onClick={subView === "diario" ? handleExportJournal : handleExportLedger}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-black uppercase tracking-wider transition-colors"
          >
            <Download size={14} /> Excel
          </button>

          {onCreateJournalEntry && (
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-primary hover:bg-brand-accent text-white text-[11px] font-black uppercase tracking-wider shadow-md shadow-brand-primary/20 transition-colors"
            >
              <Plus size={14} /> Novo Lançamento
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">
            Período
          </label>
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:border-brand-primary"
          >
            <option value="todos">Todo o Histórico</option>
            {periodOptions.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {subView === "diario" ? (
          <>
            <div>
              <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">
                Origem do Lançamento
              </label>
              <select
                value={originFilter}
                onChange={(e) => setOriginFilter(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:border-brand-primary"
              >
                <option value="todos">Todos (Automáticos + Manuais)</option>
                <option value="automaticos">Apenas Automáticos (ERP)</option>
                <option value="manuais">Apenas Manuais / Fecho / Estornos</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">
                Pesquisar no Diário
              </label>
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Nº diário, descrição, documento ou código PGC..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold outline-none focus:border-brand-primary"
                />
              </div>
            </div>
          </>
        ) : (
          <div className="sm:col-span-3">
            <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">
              Conta Contabilística (PGC)
            </label>
            <select
              value={selectedAccountCode}
              onChange={(e) => setSelectedAccountCode(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:border-brand-primary"
            >
              {chart.map((acc) => (
                <option key={acc.code} value={acc.code}>
                  {acc.code} — {acc.name} ({acc.balanceType === "devedor" ? "Devedora" : "Credora"})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* DIÁRIO CONTENT */}
      {subView === "diario" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
              <p className="text-[10px] font-black uppercase text-slate-400">Lançamentos Ativos</p>
              <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                {journalTotals.postedCount}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
              <p className="text-[10px] font-black uppercase text-slate-400">Total Débitos</p>
              <p className="text-lg font-black text-indigo-600 dark:text-indigo-400 mt-0.5">
                Kz {fmtKz(journalTotals.debit)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
              <p className="text-[10px] font-black uppercase text-slate-400">Total Créditos</p>
              <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                Kz {fmtKz(journalTotals.credit)}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredJournal.map((entry) => {
              const isExpanded = Boolean(expandedIds[entry.id]);
              const badge = SOURCE_LABELS[entry.sourceType] || SOURCE_LABELS.manual;
              const isAnnulled = entry.status === "anulado";
              return (
                <div
                  key={entry.id}
                  className={`rounded-2xl border transition-colors ${
                    isAnnulled
                      ? "bg-rose-50/40 dark:bg-rose-950/10 border-rose-200/70 dark:border-rose-900/40 opacity-75"
                      : "bg-slate-50/50 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-700"
                  }`}
                >
                  <div
                    onClick={() =>
                      setExpandedIds((p) => ({ ...p, [entry.id]: !p[entry.id] }))
                    }
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        className="mt-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                      >
                        {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-black text-slate-900 dark:text-white">
                            {entry.entryNumber}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {entry.date}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${badge.cls}`}>
                            {badge.label}
                          </span>
                          {isAnnulled && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-rose-600 text-white">
                              Estornado / Anulado
                            </span>
                          )}
                        </div>
                        <p className={`text-xs font-bold mt-1 ${isAnnulled ? "line-through text-slate-500" : "text-slate-800 dark:text-slate-100"}`}>
                          {entry.description}
                        </p>
                        {entry.annulReason && (
                          <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">
                            Motivo do estorno: {entry.annulReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pl-7 sm:pl-0">
                      <div className="text-right">
                        <p className="text-[10px] uppercase font-black text-slate-400">
                          Valor (D = C)
                        </p>
                        <p className="text-sm font-black font-mono text-slate-900 dark:text-white">
                          Kz {fmtKz(entry.totalDebit)}
                        </p>
                      </div>
                      {!entry.isAutomatic &&
                        entry.status === "posted" &&
                        entry.sourceType === "manual" &&
                        onReverseJournalEntry && (
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setReverseTarget(entry);
                              setReverseReason("");
                            }}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 text-[10px] font-black uppercase flex items-center gap-1"
                            title="Estornar lançamento (gera contra-lançamento)"
                          >
                            <Undo2 size={12} /> Estornar
                          </button>
                        )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-1 border-t border-slate-200/60 dark:border-slate-700/70">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="text-[10px] uppercase text-slate-400 font-black border-b border-slate-200/60 dark:border-slate-700">
                              <th className="py-2 pr-3">Conta PGC</th>
                              <th className="py-2 pr-3">Descrição da Linha</th>
                              <th className="py-2 text-right">Débito (Kz)</th>
                              <th className="py-2 text-right">Crédito (Kz)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {entry.lines.map((line, i) => (
                              <tr key={`${entry.id}_${i}`}>
                                <td className="py-2 pr-3 font-semibold text-slate-800 dark:text-slate-200">
                                  <span className="font-mono text-brand-primary mr-1.5">
                                    {line.accountCode}
                                  </span>
                                  {line.accountName}
                                </td>
                                <td className="py-2 pr-3 text-slate-500">
                                  {line.description || "-"}
                                </td>
                                <td className="py-2 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                  {line.debit > 0 ? fmtKz(line.debit) : "-"}
                                </td>
                                <td className="py-2 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                  {line.credit > 0 ? fmtKz(line.credit) : "-"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {filteredJournal.length === 0 && (
              <div className="py-12 text-center text-xs text-slate-400 font-semibold border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
                Sem lançamentos no Livro Diário para o filtro selecionado.
              </div>
            )}
          </div>
        </div>
      )}

      {/* RAZÃO GERAL CONTENT */}
      {subView === "razao" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
              <p className="text-[10px] font-black uppercase text-slate-400">Saldo Anterior</p>
              <p className="text-base font-black text-slate-800 dark:text-white mt-0.5 font-mono">
                Kz {fmtKz(ledgerResult.openingBalance)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
              <p className="text-[10px] font-black uppercase text-slate-400">Débitos do Período</p>
              <p className="text-base font-black text-indigo-600 dark:text-indigo-400 mt-0.5 font-mono">
                Kz {fmtKz(ledgerResult.periodDebit)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
              <p className="text-[10px] font-black uppercase text-slate-400">Créditos do Período</p>
              <p className="text-base font-black text-emerald-600 dark:text-emerald-400 mt-0.5 font-mono">
                Kz {fmtKz(ledgerResult.periodCredit)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-brand-primary/5 dark:bg-brand-primary/15 border border-brand-primary/20">
              <p className="text-[10px] font-black uppercase text-brand-primary">
                Saldo Final ({ledgerResult.account.balanceType === "devedor" ? "Devedor" : "Credor"})
              </p>
              <p className="text-base font-black text-slate-900 dark:text-white mt-0.5 font-mono">
                Kz {fmtKz(ledgerResult.closingBalance)}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-700">
            <table className="w-full text-left border-collapse erp-table min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase tracking-wider text-slate-500 bg-slate-50/70 dark:bg-slate-900/50">
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Nº Diário</th>
                  <th className="px-4 py-3">Descrição / Documento</th>
                  <th className="px-4 py-3 text-right">Débito (Kz)</th>
                  <th className="px-4 py-3 text-right">Crédito (Kz)</th>
                  <th className="px-4 py-3 text-right">Saldo Progressivo (Kz)</th>
                </tr>
              </thead>
              <tbody className="text-xs divide-y divide-slate-100 dark:divide-slate-800">
                {periodFilter !== "todos" && (
                  <tr className="bg-slate-50/50 dark:bg-slate-900/40 font-bold text-slate-500">
                    <td className="px-4 py-2.5" colSpan={5}>
                      Saldo de Abertura Transportado ({ledgerResult.account.code} — {ledgerResult.account.name})
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono">
                      {fmtKz(ledgerResult.openingBalance)}
                    </td>
                  </tr>
                )}
                {ledgerResult.rows.map((r) => (
                  <tr
                    key={`${r.entryId}_${r.date}`}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40"
                  >
                    <td className="px-4 py-3 font-mono text-slate-500">{r.date}</td>
                    <td className="px-4 py-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                      {r.entryNumber}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900 dark:text-white">{r.description}</p>
                      {r.documentRef && (
                        <p className="text-[10px] text-slate-400">Ref: {r.documentRef}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {r.debit > 0 ? fmtKz(r.debit) : "-"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {r.credit > 0 ? fmtKz(r.credit) : "-"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-black text-slate-900 dark:text-white">
                      {fmtKz(r.runningBalance)}
                    </td>
                  </tr>
                ))}
                {ledgerResult.rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400 font-semibold">
                      Sem movimentos nesta conta para o período selecionado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* NEW DOUBLE-ENTRY MODAL */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  Novo Lançamento Contabilístico (Partida Dobrada)
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Lançamentos de abertura, ajustes, amortizações ou transferências entre contas PGC.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X size={16} />
              </button>
            </div>

            {entryPeriodLock && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                <Lock size={15} className="shrink-0" />
                <span>{entryPeriodLock} Escolha outra data ou solicite reabertura à Gerência.</span>
              </div>
            )}

            <form onSubmit={handleSubmitNewEntry} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Data Contabilística *
                  </label>
                  <input
                    type="date"
                    required
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-brand-primary"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Histórico / Descrição *
                  </label>
                  <input
                    type="text"
                    required
                    value={entryDesc}
                    onChange={(e) => setEntryDesc(e.target.value)}
                    placeholder="Ex.: Constituição Capital Social / Amortização Equipamentos / Ajuste Caixa"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-brand-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Referência Documental (opcional)
                </label>
                <input
                  type="text"
                  value={entryDocRef}
                  onChange={(e) => setEntryDocRef(e.target.value)}
                  placeholder="Ex.: ATA-01/2026 ou Guia Bancária Nº ..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-brand-primary"
                />
              </div>

              {/* Lines */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-slate-500">
                    Linhas de Lançamento (Mínimo 2 linhas)
                  </span>
                  <div className="flex items-center gap-2">
                    {Math.abs(draftSums.diff) >= 0.01 && lines.length >= 2 && (
                      <button
                        type="button"
                        onClick={handleBalanceLastLine}
                        className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-[10px] font-black uppercase"
                      >
                        Igualar Última Linha
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setLines((prev) => [
                          ...prev,
                          { accountCode: "43", accountName: "Depósitos em Bancos", debit: 0, credit: 0 },
                        ])
                      }
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-[10px] font-black uppercase flex items-center gap-1"
                    >
                      <Plus size={12} /> Adicionar Linha
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {lines.map((line, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center bg-slate-50 dark:bg-slate-900/50 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-700"
                    >
                      <div className="col-span-12 sm:col-span-5">
                        <select
                          value={line.accountCode}
                          onChange={(e) =>
                            handleUpdateLine(idx, { accountCode: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none"
                        >
                          {activeAccounts.map((acc) => (
                            <option key={acc.code} value={acc.code}>
                              {acc.code} — {acc.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-5 sm:col-span-3">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={line.debit || ""}
                          onChange={(e) =>
                            handleUpdateLine(idx, { debit: parseFloat(e.target.value) || 0 })
                          }
                          placeholder="Débito (Kz)"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-right outline-none"
                        />
                      </div>
                      <div className="col-span-5 sm:col-span-3">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={line.credit || ""}
                          onChange={(e) =>
                            handleUpdateLine(idx, { credit: parseFloat(e.target.value) || 0 })
                          }
                          placeholder="Crédito (Kz)"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-right outline-none"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          disabled={lines.length <= 2}
                          onClick={() =>
                            setLines((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 disabled:opacity-30"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Balance Check Footer */}
              <div
                className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
                  draftValidation.valid
                    ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
                    : "bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300"
                }`}
              >
                <div className="flex items-center gap-2 font-bold">
                  {draftValidation.valid ? (
                    <CheckCircle2 size={16} />
                  ) : (
                    <AlertTriangle size={16} />
                  )}
                  <span>
                    {draftValidation.valid
                      ? "Partida Dobrada Equilibrada"
                      : draftValidation.error}
                  </span>
                </div>
                <div className="font-mono font-black flex gap-4">
                  <span>Débito: Kz {fmtKz(draftSums.debit)}</span>
                  <span>Crédito: Kz {fmtKz(draftSums.credit)}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEntry || Boolean(entryPeriodLock) || !draftValidation.valid}
                  className="px-5 py-2 rounded-xl bg-brand-primary hover:bg-brand-accent text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                >
                  {savingEntry ? "A lançar..." : "Contabilizar Lançamento"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REVERSAL MODAL */}
      {reverseTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black uppercase text-rose-600 flex items-center gap-2">
                <Undo2 size={16} /> Estornar Lançamento {reverseTarget.entryNumber}
              </h4>
              <button
                type="button"
                onClick={() => setReverseTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X size={15} />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Por integridade contabilística, lançamentos não são apagados. Será criado um contra-lançamento de estorno automático (Kz {fmtKz(reverseTarget.totalDebit)}).
            </p>
            <form onSubmit={handleConfirmReverse} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Motivo do Estorno *
                </label>
                <textarea
                  required
                  minLength={3}
                  rows={3}
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  placeholder="Explique o motivo da retificação/estorno..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium outline-none focus:border-rose-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReverseTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={reversing || reverseReason.trim().length < 3}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase disabled:opacity-50"
                >
                  {reversing ? "A estornar..." : "Confirmar Estorno"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
