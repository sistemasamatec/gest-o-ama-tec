import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Edit3,
  History,
  Save,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import type {
  Client,
  Invoice,
  OSCostBreakdown,
  OSCostHistoryEntry,
  OSIndirectCostBreakdown,
  OSRevenueBreakdown,
  ServiceOrder,
  StockItem,
  Transaction,
} from "../../types";
import {
  calculateOSProfitability,
  sumOSCostBreakdown,
  sumOSIndirectBreakdown,
} from "../../lib/osProfitability";

interface OSProfitabilityPanelProps {
  order: ServiceOrder;
  client?: Client;
  stock: StockItem[];
  invoices?: Invoice[];
  transactions?: Transaction[];
  canEditCosts: boolean;
  currentUserName: string;
  currentUserId?: string;
  onSaveFinancials: (updates: Partial<ServiceOrder>, logMessage: string) => Promise<void>;
}

const fmtKz = (v: number): string =>
  `Kz ${Math.round(Number(v) || 0).toLocaleString("pt-PT")}`;

export function OSProfitabilityPanel({
  order,
  client,
  stock,
  invoices = [],
  transactions = [],
  canEditCosts,
  currentUserName,
  currentUserId,
  onSaveFinancials,
}: OSProfitabilityPanelProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const metrics = useMemo(
    () =>
      calculateOSProfitability(order, {
        stock,
        invoices,
        transactions,
        clients: client ? [client] : [],
      }),
    [order, stock, invoices, transactions, client],
  );

  const [directForm, setDirectForm] = useState<OSCostBreakdown>({});
  const [indirectForm, setIndirectForm] = useState<OSIndirectCostBreakdown>({});
  const [revenueForm, setRevenueForm] = useState<OSRevenueBreakdown>({});
  const [estimatedInternalCost, setEstimatedInternalCost] = useState<number>(0);
  const [changeReason, setChangeReason] = useState("");

  const startEditing = () => {
    setDirectForm({
      laborCost: metrics.directCosts.laborCost,
      partsCostNew: metrics.directCosts.partsCostNew,
      partsCostUsed: metrics.directCosts.partsCostUsed,
      partsCostRecovered: metrics.directCosts.partsCostRecovered,
      transportCost: metrics.directCosts.transportCost,
      travelCost: metrics.directCosts.travelCost,
      consumablesCost: metrics.directCosts.consumablesCost,
      externalServicesCost: metrics.directCosts.externalServicesCost,
      otherDirectCost:
        metrics.directCosts.otherDirectCost + metrics.directCosts.legacyCostFallback,
    });
    setIndirectForm({
      energy: metrics.indirectCosts.energy,
      rent: metrics.indirectCosts.rent,
      equipmentDepreciation: metrics.indirectCosts.equipmentDepreciation,
      administrative: metrics.indirectCosts.administrative,
      other: metrics.indirectCosts.other,
    });
    setRevenueForm({
      diagnosisRevenue: metrics.revenueBreakdown.diagnosisRevenue,
      repairRevenue: metrics.revenueBreakdown.repairRevenue,
      maintenanceRevenue: metrics.revenueBreakdown.maintenanceRevenue,
      installationRevenue: metrics.revenueBreakdown.installationRevenue,
      partsSaleRevenue: metrics.revenueBreakdown.partsSaleRevenue,
      additionalServicesRevenue: metrics.revenueBreakdown.additionalServicesRevenue,
    });
    setEstimatedInternalCost(metrics.budgetComparison.estimatedInternalCost || 0);
    setChangeReason("");
    setIsEditing(true);
  };

  const hasPartsUsed = (order.partsUsed || []).length > 0;

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const nextDirect = sumOSCostBreakdown(
        directForm,
        {
          partsCostNew: metrics.directCosts.partsCostNew,
          partsCostUsed: metrics.directCosts.partsCostUsed,
          partsCostRecovered: metrics.directCosts.partsCostRecovered,
        },
        hasPartsUsed,
      );
      const nextIndirect = sumOSIndirectBreakdown(undefined, indirectForm);
      const nextTotalCost = nextDirect + nextIndirect.totalIndirectCost;

      const revTotal =
        (Number(revenueForm.diagnosisRevenue) || 0) +
        (Number(revenueForm.repairRevenue) || 0) +
        (Number(revenueForm.maintenanceRevenue) || 0) +
        (Number(revenueForm.installationRevenue) || 0) +
        (Number(revenueForm.partsSaleRevenue) || 0) +
        (Number(revenueForm.additionalServicesRevenue) || 0);

      const historyEntry: OSCostHistoryEntry = {
        date: new Date().toISOString(),
        by: currentUserName,
        byUserId: currentUserId,
        category: "Centro de Rentabilidade OS",
        previousTotalCost: metrics.totalCost,
        newTotalCost: nextTotalCost,
        reason: changeReason.trim() || "Atualização de custos e receitas da OS",
      };

      const cleanCostBreakdown: OSCostBreakdown = {
        laborCost: Number(directForm.laborCost) || 0,
        partsCostNew: hasPartsUsed
          ? metrics.directCosts.partsCostNew
          : Number(directForm.partsCostNew) || 0,
        partsCostUsed: hasPartsUsed
          ? metrics.directCosts.partsCostUsed
          : Number(directForm.partsCostUsed) || 0,
        partsCostRecovered: hasPartsUsed
          ? metrics.directCosts.partsCostRecovered
          : Number(directForm.partsCostRecovered) || 0,
        transportCost: Number(directForm.transportCost) || 0,
        travelCost: Number(directForm.travelCost) || 0,
        consumablesCost: Number(directForm.consumablesCost) || 0,
        externalServicesCost: Number(directForm.externalServicesCost) || 0,
        otherDirectCost: Number(directForm.otherDirectCost) || 0,
      };

      const cleanIndirect: OSIndirectCostBreakdown = {
        energy: Number(indirectForm.energy) || 0,
        rent: Number(indirectForm.rent) || 0,
        equipmentDepreciation: Number(indirectForm.equipmentDepreciation) || 0,
        administrative: Number(indirectForm.administrative) || 0,
        other: Number(indirectForm.other) || 0,
      };

      const updates: Partial<ServiceOrder> = {
        costBreakdown: cleanCostBreakdown,
        cost: nextDirect,
        indirectBreakdown: cleanIndirect,
        indirectCostAllocated: nextIndirect.totalIndirectCost,
        estimatedInternalCost: Number(estimatedInternalCost) || 0,
        revenueBreakdown: {
          diagnosisRevenue: Number(revenueForm.diagnosisRevenue) || 0,
          repairRevenue: Number(revenueForm.repairRevenue) || 0,
          maintenanceRevenue: Number(revenueForm.maintenanceRevenue) || 0,
          installationRevenue: Number(revenueForm.installationRevenue) || 0,
          partsSaleRevenue: Number(revenueForm.partsSaleRevenue) || 0,
          additionalServicesRevenue: Number(revenueForm.additionalServicesRevenue) || 0,
        },
        costHistory: [historyEntry, ...(order.costHistory || [])],
      };

      if (revTotal > 0 && !order.invoiced) {
        updates.priceCharged = revTotal;
        updates.total = revTotal;
      }

      await onSaveFinancials(
        updates,
        `Centro de Rentabilidade atualizado: Custo total ${fmtKz(nextTotalCost)} (antes ${fmtKz(metrics.totalCost)}) — ${historyEntry.reason}`,
      );
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
            <DollarSign size={18} className="text-brand-accent" />
            Centro de Rentabilidade da Ordem de Serviço
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Regime 0% Exclusão/Isenção IVA • Custo real de aquisição e margem operacional
          </p>
        </div>

        <div className="flex items-center gap-2">
          {metrics.isLoss ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
              <TrendingDown size={14} /> OS com Prejuízo
            </span>
          ) : metrics.isLowMargin ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
              <AlertTriangle size={14} /> Margem Baixa (&lt;15%)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              <CheckCircle2 size={14} /> Margem Saudável
            </span>
          )}

          {canEditCosts && !isEditing && (
            <button
              type="button"
              onClick={startEditing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
            >
              <Edit3 size={14} /> Editar Custos & Receitas
            </button>
          )}
        </div>
      </div>

      {/* Top KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60">
          <p className="text-[10px] font-bold uppercase text-slate-400">Receita Líquida</p>
          <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
            {fmtKz(metrics.netRevenue)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">
            Faturado: {fmtKz(metrics.invoicedAmount)} • Recebido: {fmtKz(metrics.receivedAmount)}
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60">
          <p className="text-[10px] font-bold uppercase text-slate-400">Custo Total (Dir + Ind)</p>
          <p className="text-lg font-black text-rose-600 dark:text-rose-400 mt-0.5">
            {fmtKz(metrics.totalCost)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">
            Directo: {fmtKz(metrics.directCosts.totalDirectCost)} • Rateio:{" "}
            {fmtKz(metrics.indirectCosts.totalIndirectCost)}
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60">
          <p className="text-[10px] font-bold uppercase text-slate-400">Margem Contribuição</p>
          <p className="text-lg font-black text-indigo-600 dark:text-indigo-400 mt-0.5">
            {fmtKz(metrics.contributionMargin)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">
            {metrics.contributionMarginPercent.toFixed(1)}% s/ receita líquida
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60">
          <p className="text-[10px] font-bold uppercase text-slate-400">Resultado Operacional</p>
          <p
            className={`text-lg font-black mt-0.5 flex items-center gap-1 ${
              metrics.operatingResult >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {metrics.operatingResult >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
            {fmtKz(metrics.operatingResult)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">
            Rentabilidade: {metrics.marginPercent.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Edit Mode vs Read Breakdown */}
      {isEditing ? (
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-indigo-200 dark:border-indigo-800/50 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase text-indigo-600 dark:text-indigo-400">
              Estrutura Analítica de Custos & Receitas
            </h4>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="p-1 text-slate-400 hover:text-slate-600"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <p className="text-[11px] font-black uppercase text-slate-500">
                Custos Directos (Kz)
              </p>
              {[
                { key: "laborCost", label: "Mão de Obra" },
                { key: "partsCostNew", label: "Peças Novas", locked: hasPartsUsed },
                { key: "partsCostUsed", label: "Peças Usadas", locked: hasPartsUsed },
                { key: "partsCostRecovered", label: "Peças Recuperadas", locked: hasPartsUsed },
                { key: "transportCost", label: "Transporte" },
                { key: "travelCost", label: "Deslocação" },
                { key: "consumablesCost", label: "Consumíveis" },
                { key: "externalServicesCost", label: "Serviços Externos" },
                { key: "otherDirectCost", label: "Outros Directos" },
              ].map((f) => (
                <label key={f.key} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-300">{f.label}</span>
                  <input
                    type="number"
                    min={0}
                    disabled={f.locked}
                    value={(directForm as any)[f.key] ?? 0}
                    onChange={(e) =>
                      setDirectForm((prev) => ({ ...prev, [f.key]: Number(e.target.value) || 0 }))
                    }
                    className="w-28 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-right tabular-nums disabled:opacity-60"
                  />
                </label>
              ))}
              {hasPartsUsed && (
                <p className="text-[10px] text-indigo-500">
                  Peças calculadas automaticamente pelo custo real de aquisição do stock.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-black uppercase text-slate-500">
                Custos Indirectos Rateados (Kz)
              </p>
              {[
                { key: "energy", label: "Energia" },
                { key: "rent", label: "Renda / Espaço" },
                { key: "equipmentDepreciation", label: "Equipamentos / Desgaste" },
                { key: "administrative", label: "Administrativos" },
                { key: "other", label: "Outros Rateios" },
              ].map((f) => (
                <label key={f.key} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-300">{f.label}</span>
                  <input
                    type="number"
                    min={0}
                    value={(indirectForm as any)[f.key] ?? 0}
                    onChange={(e) =>
                      setIndirectForm((prev) => ({
                        ...prev,
                        [f.key]: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-28 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-right tabular-nums"
                  />
                </label>
              ))}
              <label className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-slate-200 dark:border-slate-700">
                <span className="text-slate-600 dark:text-slate-300 font-semibold">
                  Custo Interno Orçado
                </span>
                <input
                  type="number"
                  min={0}
                  value={estimatedInternalCost}
                  onChange={(e) => setEstimatedInternalCost(Number(e.target.value) || 0)}
                  className="w-28 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-right tabular-nums"
                />
              </label>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-black uppercase text-slate-500">
                Receitas por Natureza (Kz)
              </p>
              {[
                { key: "diagnosisRevenue", label: "Diagnóstico" },
                { key: "repairRevenue", label: "Reparação" },
                { key: "maintenanceRevenue", label: "Manutenção" },
                { key: "installationRevenue", label: "Instalação" },
                { key: "partsSaleRevenue", label: "Venda de Peças" },
                { key: "additionalServicesRevenue", label: "Serviços Adicionais" },
              ].map((f) => (
                <label key={f.key} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-300">{f.label}</span>
                  <input
                    type="number"
                    min={0}
                    value={(revenueForm as any)[f.key] ?? 0}
                    onChange={(e) =>
                      setRevenueForm((prev) => ({
                        ...prev,
                        [f.key]: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-28 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-right tabular-nums"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
            <input
              type="text"
              placeholder="Motivo da alteração de custos/receitas (registo de auditoria)..."
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
            >
              <Save size={14} />
              {saving ? "A guardar..." : "Guardar Rentabilidade"}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs tabular-nums">
          <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-700/50 space-y-2">
            <p className="text-[11px] font-black uppercase text-slate-500">
              Discriminação de Custos
            </p>
            <div className="flex justify-between">
              <span>Mão de obra</span>
              <span className="font-bold">{fmtKz(metrics.directCosts.laborCost)}</span>
            </div>
            <div className="flex justify-between">
              <span>Peças (Novas / Usadas / Recuperadas)</span>
              <span className="font-bold">
                {fmtKz(metrics.directCosts.partsCostNew)} / {fmtKz(metrics.directCosts.partsCostUsed)}{" "}
                / {fmtKz(metrics.directCosts.partsCostRecovered)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Transporte & Deslocação</span>
              <span className="font-bold">
                {fmtKz(metrics.directCosts.transportCost + metrics.directCosts.travelCost)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Consumíveis, Externos & Outros</span>
              <span className="font-bold">
                {fmtKz(
                  metrics.directCosts.consumablesCost +
                    metrics.directCosts.externalServicesCost +
                    metrics.directCosts.otherDirectCost +
                    metrics.directCosts.legacyCostFallback,
                )}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
              <span>Custos Indirectos Rateados</span>
              <span className="font-bold">{fmtKz(metrics.indirectCosts.totalIndirectCost)}</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-700/50 space-y-2">
            <p className="text-[11px] font-black uppercase text-slate-500">
              Receitas, Faturação & Orçado vs Realizado
            </p>
            <div className="flex justify-between">
              <span>Orçamento Inicial vs Realizado</span>
              <span className="font-bold">
                {fmtKz(metrics.budgetComparison.budgetedRevenue)} vs{" "}
                {fmtKz(metrics.budgetComparison.actualRevenue)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Diagnóstico / Reparação / Manutenção</span>
              <span className="font-bold">
                {fmtKz(metrics.revenueBreakdown.diagnosisRevenue)} /{" "}
                {fmtKz(metrics.revenueBreakdown.repairRevenue)} /{" "}
                {fmtKz(metrics.revenueBreakdown.maintenanceRevenue)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Instalação / Venda Peças / Adicionais</span>
              <span className="font-bold">
                {fmtKz(metrics.revenueBreakdown.installationRevenue)} /{" "}
                {fmtKz(metrics.revenueBreakdown.partsSaleRevenue)} /{" "}
                {fmtKz(metrics.revenueBreakdown.additionalServicesRevenue)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Valor em Dívida / Por Receber</span>
              <span
                className={`font-bold ${
                  metrics.pendingReceivableAmount > 0 ? "text-amber-600" : "text-emerald-600"
                }`}
              >
                {fmtKz(metrics.pendingReceivableAmount)}
              </span>
            </div>
            {metrics.partsDetails.length > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-[11px] text-slate-500">
                Custo aquisição peças: {fmtKz(metrics.directCosts.partsCostTotal)} (Venda:{" "}
                {fmtKz(
                  metrics.partsDetails.reduce((s, p) => s + p.totalSellingPrice, 0),
                )}
                )
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cost audit history */}
      {order.costHistory && order.costHistory.length > 0 && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-700 space-y-2">
          <p className="text-[11px] font-black uppercase text-slate-400 flex items-center gap-1.5">
            <History size={13} /> Histórico de Alterações de Custos ({order.costHistory.length})
          </p>
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {order.costHistory.map((entry, idx) => (
              <div
                key={entry.id || idx}
                className="flex items-center justify-between text-[11px] px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900/40 tabular-nums"
              >
                <div className="truncate pr-2">
                  <span className="font-bold text-slate-700 dark:text-slate-200">{entry.by}</span>:{" "}
                  <span className="text-slate-500 dark:text-slate-400">{entry.reason}</span>
                </div>
                <span className="font-bold shrink-0 text-slate-600 dark:text-slate-300">
                  {fmtKz(entry.previousTotalCost)} → {fmtKz(entry.newTotalCost)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
