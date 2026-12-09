import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Lock,
  LockOpen,
  ShieldAlert,
  X,
} from "lucide-react";
import type {
  AccountingPeriodLock,
  Invoice,
  Payroll,
  SupplierInvoice,
  Transaction,
} from "../../types";
import { matchesFiscalPeriod } from "../../lib/accountingFase1";
import { getPeriodFromDate } from "../../lib/accountingFase2";

interface AccountingPeriodsPanelProps {
  accountingPeriods: AccountingPeriodLock[];
  invoices: Invoice[];
  transactions: Transaction[];
  payrolls: Payroll[];
  supplierInvoices: SupplierInvoice[];
  currentUserRole?: string;
  isSuperAdmin?: boolean;
  onToggleAccountingPeriod?: (
    period: string,
    nextStatus: "closed" | "open",
    options?: { reason?: string; notes?: string; agtSubmitted?: boolean },
  ) => Promise<void>;
}

const PT_MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

function formatPeriodLabel(period: string): string {
  const [yr, mo] = period.split("-");
  const idx = parseInt(mo, 10) - 1;
  return idx >= 0 && idx < 12 ? `${PT_MONTHS[idx]} / ${yr}` : period;
}

export const AccountingPeriodsPanel: React.FC<AccountingPeriodsPanelProps> = ({
  accountingPeriods,
  invoices,
  transactions,
  payrolls,
  supplierInvoices,
  currentUserRole,
  isSuperAdmin,
  onToggleAccountingPeriod,
}) => {
  const defaultPeriod = new Date().toISOString().slice(0, 7);
  const [customPeriod, setCustomPeriod] = useState(defaultPeriod);

  // Close modal
  const [closingTarget, setClosingTarget] = useState<string | null>(null);
  const [closeNotes, setCloseNotes] = useState("");
  const [closeAgtSubmitted, setCloseAgtSubmitted] = useState(true);
  const [saving, setSaving] = useState(false);

  // Reopen modal
  const [reopeningTarget, setReopeningTarget] = useState<string | null>(null);
  const [reopenReason, setReopenReason] = useState("");

  const roleNorm = String(currentUserRole || "").trim().toLowerCase();
  const canReopen =
    roleNorm === "admin" || roleNorm === "gerente" || Boolean(isSuperAdmin);

  const periodsList = useMemo(() => {
    const set = new Set<string>([defaultPeriod]);
    for (const p of accountingPeriods || []) {
      if (p?.period && /^\d{4}-\d{2}$/.test(p.period)) set.add(p.period);
    }
    for (const inv of invoices || []) {
      const p = getPeriodFromDate(inv.date);
      if (p) set.add(p);
    }
    for (const t of transactions || []) {
      const p = getPeriodFromDate(t.date);
      if (p) set.add(p);
    }
    for (const pr of payrolls || []) {
      const p = getPeriodFromDate(pr.month || pr.createdAt);
      if (p) set.add(p);
    }
    for (const si of supplierInvoices || []) {
      const p = getPeriodFromDate(si.issueDate);
      if (p) set.add(p);
    }
    if (/^\d{4}-\d{2}$/.test(customPeriod)) set.add(customPeriod);

    return Array.from(set).sort().reverse();
  }, [
    defaultPeriod,
    customPeriod,
    accountingPeriods,
    invoices,
    transactions,
    payrolls,
    supplierInvoices,
  ]);

  const lockByPeriod = useMemo(() => {
    const map = new Map<string, AccountingPeriodLock>();
    for (const item of accountingPeriods || []) {
      if (item?.period) map.set(item.period, item);
    }
    return map;
  }, [accountingPeriods]);

  const handleConfirmClose = async () => {
    if (!closingTarget || !onToggleAccountingPeriod) return;
    setSaving(true);
    try {
      await onToggleAccountingPeriod(closingTarget, "closed", {
        notes: closeNotes.trim(),
        agtSubmitted: closeAgtSubmitted,
      });
      setClosingTarget(null);
      setCloseNotes("");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReopen = async () => {
    if (!reopeningTarget || !onToggleAccountingPeriod) return;
    setSaving(true);
    try {
      await onToggleAccountingPeriod(reopeningTarget, "open", {
        reason: reopenReason.trim(),
      });
      setReopeningTarget(null);
      setReopenReason("");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Fecho e Bloqueio de Períodos Contabilísticos
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Impede alterações retroativas em faturas, transações, salários e fornecedores após fecho mensal.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={customPeriod}
            onChange={(e) => setCustomPeriod(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none"
          />
          {onToggleAccountingPeriod && /^\d{4}-\d{2}$/.test(customPeriod) && (
            <button
              onClick={() => {
                const lock = lockByPeriod.get(customPeriod);
                if (lock?.status === "closed") {
                  if (canReopen) {
                    setReopeningTarget(customPeriod);
                    setReopenReason("");
                  }
                } else {
                  setClosingTarget(customPeriod);
                  setCloseNotes("");
                  setCloseAgtSubmitted(true);
                }
              }}
              className="px-4 py-2 bg-brand-primary hover:bg-brand-accent text-white rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all"
            >
              {lockByPeriod.get(customPeriod)?.status === "closed" ? (
                <>
                  <LockOpen size={13} /> Reabrir {customPeriod}
                </>
              ) : (
                <>
                  <Lock size={13} /> Fechar {customPeriod}
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700 text-[10px] font-black uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">Período</th>
                <th className="py-3.5 px-4 text-center">Faturas Clientes</th>
                <th className="py-3.5 px-4 text-center">Transações</th>
                <th className="py-3.5 px-4 text-center">Faturas Fornecedores</th>
                <th className="py-3.5 px-4 text-center">Folhas Salariais</th>
                <th className="py-3.5 px-4 text-center">Estado Contabilístico</th>
                <th className="py-3.5 px-4">Último Registo / Auditoria</th>
                <th className="py-3.5 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-xs">
              {periodsList.map((period) => {
                const lock = lockByPeriod.get(period);
                const isClosed = lock?.status === "closed";
                const invCount = (invoices || []).filter((i) =>
                  matchesFiscalPeriod(i.date, period),
                ).length;
                const txCount = (transactions || []).filter((t) =>
                  matchesFiscalPeriod(t.date, period),
                ).length;
                const siCount = (supplierInvoices || []).filter((si) =>
                  matchesFiscalPeriod(si.issueDate, period),
                ).length;
                const payCount = (payrolls || []).filter((p) =>
                  matchesFiscalPeriod(p.month ? `${p.month}-01` : p.createdAt, period),
                ).length;

                return (
                  <tr
                    key={period}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-900/40 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-black text-slate-900 dark:text-white">
                        {formatPeriodLabel(period)}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono">{period}</p>
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold">{invCount}</td>
                    <td className="py-3.5 px-4 text-center font-bold">{txCount}</td>
                    <td className="py-3.5 px-4 text-center font-bold">{siCount}</td>
                    <td className="py-3.5 px-4 text-center font-bold">{payCount}</td>
                    <td className="py-3.5 px-4 text-center">
                      {isClosed ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800 text-[10px] font-black uppercase">
                          <Lock size={11} /> Fechado (Bloqueado)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800 text-[10px] font-black uppercase">
                          <CheckCircle2 size={11} /> Aberto
                        </span>
                      )}
                      {lock?.agtSubmitted && (
                        <p className="text-[9px] text-indigo-600 dark:text-indigo-400 font-bold mt-1 uppercase">
                          SAF-T / AGT Submetido
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[11px] text-slate-500">
                      {isClosed && lock?.closedBy ? (
                        <>
                          <p className="font-bold text-slate-700 dark:text-slate-300">
                            Fechado por {lock.closedBy}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {lock.closedAt ? new Date(lock.closedAt).toLocaleString("pt-AO") : ""}
                          </p>
                          {lock.notes && <p className="text-[10px] italic mt-0.5">{lock.notes}</p>}
                        </>
                      ) : lock?.reopenedBy ? (
                        <>
                          <p className="font-bold text-amber-600">
                            Reaberto por {lock.reopenedBy}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            Motivo: {lock.reopenReason || "—"}
                          </p>
                        </>
                      ) : (
                        <span className="text-slate-400">Período em movimento</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {onToggleAccountingPeriod && (
                        isClosed ? (
                          <button
                            onClick={() => {
                              setReopeningTarget(period);
                              setReopenReason("");
                            }}
                            disabled={!canReopen}
                            title={
                              canReopen
                                ? "Reabrir período (Gerência)"
                                : "Apenas Admin ou Gerente pode reabrir períodos fechados"
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 disabled:opacity-40 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800 text-[10px] font-black uppercase transition-colors"
                          >
                            <LockOpen size={12} /> Reabrir
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setClosingTarget(period);
                              setCloseNotes("");
                              setCloseAgtSubmitted(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-brand-primary dark:hover:bg-brand-accent text-white text-[10px] font-black uppercase transition-colors"
                          >
                            <Lock size={12} /> Fechar Período
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Close Modal */}
      {closingTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Fechar Período {formatPeriodLabel(closingTarget)}
              </h4>
              <button onClick={() => setClosingTarget(null)} className="text-slate-400">
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Ao fechar este período, qualquer criação, edição ou eliminação de faturas, transações, salários e faturas de fornecedores com data em <strong>{closingTarget}</strong> será bloqueada.
            </p>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={closeAgtSubmitted}
                onChange={(e) => setCloseAgtSubmitted(e.target.checked)}
                className="rounded border-slate-300"
              />
              SAF-T / Declaração Fiscal AGT submetida
            </label>
            <div>
              <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                Notas de Fecho (Opcional)
              </label>
              <input
                type="text"
                value={closeNotes}
                onChange={(e) => setCloseNotes(e.target.value)}
                placeholder="Ex: Conciliação bancária e mapa fiscal conferidos"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setClosingTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmClose}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-black uppercase"
              >
                {saving ? "A fechar..." : "Confirmar Fecho"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reopen Modal */}
      {reopeningTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-amber-600">
              <ShieldAlert size={20} />
              <h4 className="text-base font-black uppercase tracking-tight">
                Reabrir Período {formatPeriodLabel(reopeningTarget)}
              </h4>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Esta ação permite novamente lançamentos retroativos neste mês e fica gravada no registo permanente de auditoria.
            </p>
            <div>
              <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                Motivo Obrigatório da Reabertura *
              </label>
              <input
                type="text"
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Ex: Correção de fatura de fornecedor em atraso"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReopeningTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={saving || reopenReason.trim().length < 3}
                onClick={handleConfirmReopen}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-black uppercase"
              >
                {saving ? "A reabrir..." : "Confirmar Reabertura"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
