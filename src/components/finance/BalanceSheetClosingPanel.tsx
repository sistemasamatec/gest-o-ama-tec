import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Lock,
  LockOpen,
  Scale,
  ShieldAlert,
  X,
} from "lucide-react";
import type {
  CompanyInfo,
  FiscalYearClosing,
  Invoice,
  JournalEntry,
  Payroll,
  PGCAccount,
  SupplierInvoice,
  Transaction,
} from "../../types";
import { computeTrialBalance, extractDateYmd } from "../../lib/accountingFase1";
import {
  computeBalanceSheet,
  computeYearEndClosingSummary,
  mergePgcChartOfAccounts,
} from "../../lib/accountingFase3";
import { exportToCSV } from "../../lib/utils";

interface BalanceSheetClosingPanelProps {
  invoices: Invoice[];
  supplierInvoices: SupplierInvoice[];
  transactions: Transaction[];
  payrolls: Payroll[];
  companyInfo: CompanyInfo;
  pgcAccounts: PGCAccount[];
  journalEntries: JournalEntry[];
  fiscalYearClosings: FiscalYearClosing[];
  balancetePeriod: string;
  currentUserRole?: string;
  isSuperAdmin?: boolean;
  onCloseFiscalYear?: (year: string, targetEquityAccount: "88" | "59") => Promise<void>;
  onRevertFiscalYear?: (closing: FiscalYearClosing, reason: string) => Promise<void>;
}

const fmtKz = (val: number) =>
  (Number(val) || 0).toLocaleString("pt-AO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const BalanceSheetClosingPanel: React.FC<BalanceSheetClosingPanelProps> = ({
  invoices,
  supplierInvoices,
  transactions,
  payrolls,
  companyInfo,
  pgcAccounts,
  journalEntries,
  fiscalYearClosings,
  balancetePeriod,
  currentUserRole,
  isSuperAdmin,
  onCloseFiscalYear,
  onRevertFiscalYear,
}) => {
  const [section, setSection] = useState<"balanco" | "fecho_anual">("balanco");
  const [period, setPeriod] = useState<string>(balancetePeriod || "todos");
  const [closingYear, setClosingYear] = useState<string>(String(new Date().getFullYear()));
  const [targetEquityAccount, setTargetEquityAccount] = useState<"88" | "59">("88");
  const [closingBusy, setClosingBusy] = useState(false);

  // Revert modal
  const [revertTarget, setRevertTarget] = useState<FiscalYearClosing | null>(null);
  const [revertReason, setRevertReason] = useState("");
  const [reverting, setReverting] = useState(false);

  const roleNorm = String(currentUserRole || "").trim().toLowerCase();
  const canRevert = roleNorm === "admin" || roleNorm === "gerente" || Boolean(isSuperAdmin);

  const chart = useMemo(() => mergePgcChartOfAccounts(pgcAccounts), [pgcAccounts]);

  const availablePeriods = useMemo(() => {
    const months = new Set<string>();
    for (const inv of invoices || []) {
      const d = extractDateYmd(inv?.date);
      if (d && d.length >= 7) months.add(d.slice(0, 7));
    }
    for (const t of transactions || []) {
      const d = extractDateYmd(t?.date);
      if (d && d.length >= 7) months.add(d.slice(0, 7));
    }
    for (const si of supplierInvoices || []) {
      const d = extractDateYmd(si?.issueDate);
      if (d && d.length >= 7) months.add(d.slice(0, 7));
    }
    for (const je of journalEntries || []) {
      if (je?.period && /^\d{4}-\d{2}$/.test(je.period)) months.add(je.period);
    }
    return Array.from(months).sort().reverse();
  }, [invoices, transactions, supplierInvoices, journalEntries]);

  const availableYears = useMemo(() => {
    const yrs = new Set<string>([String(new Date().getFullYear())]);
    for (const p of availablePeriods) yrs.add(p.slice(0, 4));
    for (const c of fiscalYearClosings || []) if (c.year) yrs.add(c.year);
    return Array.from(yrs).sort().reverse();
  }, [availablePeriods, fiscalYearClosings]);

  const trialBalance = useMemo(
    () =>
      computeTrialBalance(
        invoices,
        transactions,
        payrolls,
        companyInfo,
        period,
        supplierInvoices,
        journalEntries,
        pgcAccounts,
      ),
    [
      invoices,
      transactions,
      payrolls,
      companyInfo,
      period,
      supplierInvoices,
      journalEntries,
      pgcAccounts,
    ],
  );

  const balanceSheet = useMemo(
    () =>
      computeBalanceSheet({
        trialBalanceRows: trialBalance.rows,
        chartOfAccounts: chart,
      }),
    [trialBalance.rows, chart],
  );

  const yearClosingPreview = useMemo(
    () =>
      computeYearEndClosingSummary({
        year: closingYear,
        invoices,
        supplierInvoices,
        transactions,
        payrolls,
        journalEntries,
        customAccounts: pgcAccounts,
        companyInfo,
        fiscalYearClosings,
        targetEquityAccountCode: targetEquityAccount,
      }),
    [
      closingYear,
      invoices,
      supplierInvoices,
      transactions,
      payrolls,
      journalEntries,
      pgcAccounts,
      companyInfo,
      fiscalYearClosings,
      targetEquityAccount,
    ],
  );

  const handleConfirmCloseYear = async () => {
    if (!onCloseFiscalYear) return;
    setClosingBusy(true);
    try {
      if (yearClosingPreview.taxCalculationRequiresReview) {
        throw new Error("Configure a taxa de Imposto Industrial validada pelo contabilista antes do fecho.");
      }
      await onCloseFiscalYear(closingYear, targetEquityAccount);
    } finally {
      setClosingBusy(false);
    }
  };

  const handleConfirmRevert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revertTarget || !onRevertFiscalYear) return;
    setReverting(true);
    try {
      await onRevertFiscalYear(revertTarget, revertReason);
      setRevertTarget(null);
      setRevertReason("");
    } finally {
      setReverting(false);
    }
  };

  const handleExportBalanceSheet = () => {
    const rows: Record<string, any>[] = [
      { Secção: "ACTIVO NÃO CORRENTE", Código: "", Conta: "", "Valor (Kz)": "" },
      ...balanceSheet.activoNaoCorrente.map((l) => ({
        Secção: "Activo Não Corrente",
        Código: l.code,
        Conta: l.name,
        "Valor (Kz)": l.amount,
      })),
      { Secção: "SUBTOTAL ACTIVO NÃO CORRENTE", Código: "", Conta: "", "Valor (Kz)": balanceSheet.totalActivoNaoCorrente },
      { Secção: "ACTIVO CORRENTE", Código: "", Conta: "", "Valor (Kz)": "" },
      ...balanceSheet.activoCorrente.map((l) => ({
        Secção: "Activo Corrente",
        Código: l.code,
        Conta: l.name,
        "Valor (Kz)": l.amount,
      })),
      { Secção: "SUBTOTAL ACTIVO CORRENTE", Código: "", Conta: "", "Valor (Kz)": balanceSheet.totalActivoCorrente },
      { Secção: "TOTAL DO ACTIVO", Código: "", Conta: "", "Valor (Kz)": balanceSheet.totalActivo },
      { Secção: "CAPITAL PRÓPRIO", Código: "", Conta: "", "Valor (Kz)": "" },
      ...balanceSheet.capitalProprio.map((l) => ({
        Secção: "Capital Próprio",
        Código: l.code,
        Conta: l.name,
        "Valor (Kz)": l.amount,
      })),
      { Secção: "SUBTOTAL CAPITAL PRÓPRIO", Código: "", Conta: "", "Valor (Kz)": balanceSheet.totalCapitalProprio },
      { Secção: "PASSIVO CORRENTE E NÃO CORRENTE", Código: "", Conta: "", "Valor (Kz)": "" },
      ...[...balanceSheet.passivoNaoCorrente, ...balanceSheet.passivoCorrente].map((l) => ({
        Secção: "Passivo",
        Código: l.code,
        Conta: l.name,
        "Valor (Kz)": l.amount,
      })),
      { Secção: "TOTAL CAPITAL PRÓPRIO + PASSIVO", Código: "", Conta: "", "Valor (Kz)": balanceSheet.totalCapitalProprioEPassivo },
    ];
    exportToCSV(rows, `balanco_patrimonial_pgc_${period}`);
  };

  return (
    <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-5">
        <div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
            <Scale size={20} className="text-brand-primary" />
            Balanço Patrimonial PGC & Encerramento Anual
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Situação patrimonial estruturada segundo o PGC Angolano e apuramento formal do resultado líquido do exercício.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/70 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setSection("balanco")}
              className={`px-3.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all ${
                section === "balanco"
                  ? "bg-white dark:bg-slate-800 text-brand-primary shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Balanço Patrimonial
            </button>
            <button
              type="button"
              onClick={() => setSection("fecho_anual")}
              className={`px-3.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all ${
                section === "fecho_anual"
                  ? "bg-white dark:bg-slate-800 text-brand-primary shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Encerramento Anual
            </button>
          </div>

          {section === "balanco" && (
            <>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:border-brand-primary"
              >
                <option value="todos">Acumulado (Todo o Histórico)</option>
                {availablePeriods.map((p) => (
                  <option key={p} value={p}>
                    Até {p}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleExportBalanceSheet}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-primary hover:bg-brand-accent text-white text-[11px] font-black uppercase tracking-wider shadow-md"
              >
                <Download size={14} /> Excel
              </button>
            </>
          )}
        </div>
      </div>

      {/* BALANÇO PATRIMONIAL */}
      {section === "balanco" && (
        <div className="space-y-5">
          <div
            className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
              balanceSheet.isBalanced
                ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300"
                : "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300"
            }`}
          >
            <div className="flex items-center gap-2.5 text-xs font-bold">
              {balanceSheet.isBalanced ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
              <span>
                {balanceSheet.isBalanced
                  ? "Equação Fundamental Verificada: Total do Activo === Capital Próprio + Passivo"
                  : `Diferença de apuramento detetada: Kz ${fmtKz(balanceSheet.difference)}`}
              </span>
            </div>
            <div className="flex gap-5 text-xs font-black font-mono">
              <span>Activo: Kz {fmtKz(balanceSheet.totalActivo)}</span>
              <span>CP + Passivo: Kz {fmtKz(balanceSheet.totalCapitalProprioEPassivo)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* ACTIVO */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700 overflow-hidden flex flex-col justify-between">
              <div>
                <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                    ACTIVO
                  </h4>
                  <span className="text-xs font-black font-mono text-brand-primary">
                    Kz {fmtKz(balanceSheet.totalActivo)}
                  </span>
                </div>

                <div className="p-5 space-y-5">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
                      Activo Não Corrente (Classe 1)
                    </p>
                    <div className="space-y-2">
                      {balanceSheet.activoNaoCorrente.map((l) => (
                        <div
                          key={l.code}
                          className="flex justify-between text-xs border-b border-slate-100 dark:border-slate-800 pb-1.5"
                        >
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            <span className="font-mono text-slate-400 mr-1.5">{l.code}</span>
                            {l.name}
                          </span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            Kz {fmtKz(l.amount)}
                          </span>
                        </div>
                      ))}
                      {balanceSheet.activoNaoCorrente.length === 0 && (
                        <p className="text-xs text-slate-400 italic">Sem saldos de imobilizado.</p>
                      )}
                      <div className="flex justify-between text-xs font-black pt-1">
                        <span>Total Activo Não Corrente</span>
                        <span className="font-mono">Kz {fmtKz(balanceSheet.totalActivoNaoCorrente)}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
                      Activo Corrente (Classes 2, 3 e 4)
                    </p>
                    <div className="space-y-2">
                      {balanceSheet.activoCorrente.map((l) => (
                        <div
                          key={l.code}
                          className="flex justify-between text-xs border-b border-slate-100 dark:border-slate-800 pb-1.5"
                        >
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            <span className="font-mono text-slate-400 mr-1.5">{l.code}</span>
                            {l.name}
                          </span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            Kz {fmtKz(l.amount)}
                          </span>
                        </div>
                      ))}
                      {balanceSheet.activoCorrente.length === 0 && (
                        <p className="text-xs text-slate-400 italic">Sem saldos circulantes.</p>
                      )}
                      <div className="flex justify-between text-xs font-black pt-1">
                        <span>Total Activo Corrente</span>
                        <span className="font-mono">Kz {fmtKz(balanceSheet.totalActivoCorrente)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-900 text-white dark:bg-slate-950 flex justify-between text-xs font-black uppercase">
                <span>Total do Activo</span>
                <span className="font-mono">Kz {fmtKz(balanceSheet.totalActivo)}</span>
              </div>
            </div>

            {/* CAPITAL PRÓPRIO & PASSIVO */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700 overflow-hidden flex flex-col justify-between">
              <div>
                <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                    CAPITAL PRÓPRIO E PASSIVO
                  </h4>
                  <span className="text-xs font-black font-mono text-brand-primary">
                    Kz {fmtKz(balanceSheet.totalCapitalProprioEPassivo)}
                  </span>
                </div>

                <div className="p-5 space-y-5">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
                      Capital Próprio (Classes 5 e 8)
                    </p>
                    <div className="space-y-2">
                      {balanceSheet.capitalProprio.map((l) => (
                        <div
                          key={l.code}
                          className="flex justify-between text-xs border-b border-slate-100 dark:border-slate-800 pb-1.5"
                        >
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            <span className="font-mono text-slate-400 mr-1.5">{l.code}</span>
                            {l.name}
                          </span>
                          <span
                            className={`font-mono font-bold ${
                              l.amount < 0
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-indigo-600 dark:text-indigo-400"
                            }`}
                          >
                            Kz {fmtKz(l.amount)}
                          </span>
                        </div>
                      ))}
                      {balanceSheet.capitalProprio.length === 0 && (
                        <p className="text-xs text-slate-400 italic">Sem capital/resultados apurados.</p>
                      )}
                      <div className="flex justify-between text-xs font-black pt-1">
                        <span>Total Capital Próprio</span>
                        <span className="font-mono">Kz {fmtKz(balanceSheet.totalCapitalProprio)}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
                      Passivo Corrente (Fornecedores & Estado)
                    </p>
                    <div className="space-y-2">
                      {[...balanceSheet.passivoNaoCorrente, ...balanceSheet.passivoCorrente].map((l) => (
                        <div
                          key={l.code}
                          className="flex justify-between text-xs border-b border-slate-100 dark:border-slate-800 pb-1.5"
                        >
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            <span className="font-mono text-slate-400 mr-1.5">{l.code}</span>
                            {l.name}
                          </span>
                          <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                            Kz {fmtKz(l.amount)}
                          </span>
                        </div>
                      ))}
                      {balanceSheet.passivoCorrente.length === 0 &&
                        balanceSheet.passivoNaoCorrente.length === 0 && (
                          <p className="text-xs text-slate-400 italic">Sem obrigações a pagar.</p>
                        )}
                      <div className="flex justify-between text-xs font-black pt-1">
                        <span>Total do Passivo</span>
                        <span className="font-mono">Kz {fmtKz(balanceSheet.totalPassivo)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-900 text-white dark:bg-slate-950 flex justify-between text-xs font-black uppercase">
                <span>Total Capital Próprio + Passivo</span>
                <span className="font-mono">Kz {fmtKz(balanceSheet.totalCapitalProprioEPassivo)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ENCERRAMENTO ANUAL */}
      {section === "fecho_anual" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">
                  Exercício Fiscal (Ano)
                </label>
                <select
                  value={closingYear}
                  onChange={(e) => setClosingYear(e.target.value)}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black outline-none focus:border-brand-primary"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      Exercício {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">
                  Conta de Destino do Resultado
                </label>
                <select
                  value={targetEquityAccount}
                  onChange={(e) => setTargetEquityAccount(e.target.value as "88" | "59")}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-brand-primary"
                >
                  <option value="88">88 — Resultado Líquido do Exercício</option>
                  <option value="59">59 — Resultados Transitados</option>
                </select>
              </div>
            </div>

            {yearClosingPreview.alreadyClosed ? (
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-black">
                <Lock size={14} /> Exercício {closingYear} Encerrado em{" "}
                {yearClosingPreview.alreadyClosed.closedAt?.slice(0, 10)}
              </div>
            ) : (
              onCloseFiscalYear && (
                <button
                  type="button"
                  disabled={closingBusy || yearClosingPreview.taxCalculationRequiresReview}
                  onClick={handleConfirmCloseYear}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-brand-primary text-white text-xs font-black uppercase tracking-wider shadow-md transition-colors disabled:opacity-50"
                >
                  <Lock size={14} />
                  {closingBusy
                    ? "A encerrar exercício..."
                    : `Encerrar Exercício ${closingYear}`}
                </button>
              )
            )}
          </div>

          {/* DR / Apuramento Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/15 border border-emerald-200/70 dark:border-emerald-900/40">
              <p className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-400">
                Proveitos (Classe 7)
              </p>
              <p className="text-lg font-black font-mono text-slate-900 dark:text-white mt-0.5">
                Kz {fmtKz(yearClosingPreview.totalRevenue)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-rose-50/60 dark:bg-rose-950/15 border border-rose-200/70 dark:border-rose-900/40">
              <p className="text-[10px] font-black uppercase text-rose-700 dark:text-rose-400">
                Gastos (Classe 6)
              </p>
              <p className="text-lg font-black font-mono text-slate-900 dark:text-white mt-0.5">
                Kz {fmtKz(yearClosingPreview.totalExpenses)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/15 border border-amber-200/70 dark:border-amber-900/40">
              <p className="text-[10px] font-black uppercase text-amber-700 dark:text-amber-400">
                {yearClosingPreview.taxCalculationRequiresReview ? "Imposto Industrial — por validar" : `Imposto Industrial (${yearClosingPreview.industrialTaxRate}%)`}
              </p>
              <p className="text-lg font-black font-mono text-slate-900 dark:text-white mt-0.5">
                Kz {fmtKz(yearClosingPreview.industrialTaxAmount)}
              </p>
            </div>
            {yearClosingPreview.taxCalculationRequiresReview && (
              <div className="md:col-span-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                O regime de IVA não define a taxa de Imposto Industrial. Configure uma taxa confirmada pelo contabilista nas definições fiscais. O fecho do exercício está bloqueado até essa validação.
              </div>
            )}
            <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-900/40">
              <p className="text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-300">
                Resultado Líquido ({closingYear})
              </p>
              <p className="text-lg font-black font-mono text-slate-900 dark:text-white mt-0.5">
                {yearClosingPreview.taxCalculationRequiresReview ? "A apurar após validação fiscal" : `Kz ${fmtKz(yearClosingPreview.netResult)}`}
              </p>
            </div>
          </div>

          {/* Closing Journal Entry Preview */}
          <div className="rounded-xl border border-slate-200/70 dark:border-slate-700 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
              <span className="text-[11px] font-black uppercase text-slate-700 dark:text-slate-200">
                Pré-visualização do Lançamento de Encerramento ({closingYear}-12-31)
              </span>
              <span className="text-[10px] font-bold text-slate-500">
                Salda as Classes 6 e 7 e bloqueia os 12 meses de {closingYear}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-[10px] uppercase font-black text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    <th className="px-4 py-2.5">Conta PGC</th>
                    <th className="px-4 py-2.5">Descrição</th>
                    <th className="px-4 py-2.5 text-right">Débito (Kz)</th>
                    <th className="px-4 py-2.5 text-right">Crédito (Kz)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {yearClosingPreview.closingLines.map((line, i) => (
                    <tr key={i}>
                      <td className="px-4 py-2.5 font-bold">
                        <span className="font-mono text-brand-primary mr-1.5">{line.accountCode}</span>
                        {line.accountName}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">{line.description}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {line.debit > 0 ? fmtKz(line.debit) : "-"}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {line.credit > 0 ? fmtKz(line.credit) : "-"}
                      </td>
                    </tr>
                  ))}
                  {yearClosingPreview.closingLines.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                        Sem movimentos de proveitos ou gastos em {closingYear}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Closed Years History */}
          {fiscalYearClosings.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Histórico de Encerramentos Anuais
              </h4>
              <div className="overflow-x-auto rounded-xl border border-slate-200/70 dark:border-slate-700">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/50 text-[10px] font-black uppercase text-slate-400 border-b border-slate-200 dark:border-slate-700">
                      <th className="px-4 py-3">Ano</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3 text-right">Proveitos</th>
                      <th className="px-4 py-3 text-right">Gastos</th>
                      <th className="px-4 py-3 text-right">Imp. Ind.</th>
                      <th className="px-4 py-3 text-right">Resultado Líquido</th>
                      <th className="px-4 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {fiscalYearClosings
                      .slice()
                      .sort((a, b) => b.year.localeCompare(a.year))
                      .map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-3 font-black">{c.year}</td>
                          <td className="px-4 py-3">
                            {c.status === "closed" ? (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300 text-[10px] font-black uppercase">
                                Encerrado
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300 text-[10px] font-black uppercase">
                                Revertido
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono">Kz {fmtKz(c.totalRevenue)}</td>
                          <td className="px-4 py-3 text-right font-mono">Kz {fmtKz(c.totalExpenses)}</td>
                          <td className="px-4 py-3 text-right font-mono">Kz {fmtKz(c.industrialTaxAmount)}</td>
                          <td className="px-4 py-3 text-right font-mono font-black">Kz {fmtKz(c.netResult)}</td>
                          <td className="px-4 py-3 text-right">
                            {c.status === "closed" && canRevert && onRevertFiscalYear && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRevertTarget(c);
                                  setRevertReason("");
                                }}
                                className="px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-black uppercase inline-flex items-center gap-1"
                              >
                                <LockOpen size={12} /> Reverter
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* REVERT MODAL */}
      {revertTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black uppercase text-rose-600 flex items-center gap-2">
                <ShieldAlert size={16} /> Reverter Encerramento {revertTarget.year}
              </h4>
              <button
                type="button"
                onClick={() => setRevertTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X size={15} />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Esta ação gera automaticamente o estorno do lançamento de encerramento e permite reabertura posterior dos períodos pela Gerência.
            </p>
            <form onSubmit={handleConfirmRevert} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Motivo da Reversão *
                </label>
                <textarea
                  required
                  minLength={3}
                  rows={3}
                  value={revertReason}
                  onChange={(e) => setRevertReason(e.target.value)}
                  placeholder="Indique o motivo formal da reversão anual..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium outline-none focus:border-rose-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRevertTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={reverting || revertReason.trim().length < 3}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase disabled:opacity-50"
                >
                  {reverting ? "A reverter..." : "Confirmar Reversão"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
