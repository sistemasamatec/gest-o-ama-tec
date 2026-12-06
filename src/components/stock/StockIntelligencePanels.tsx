import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  PackageCheck,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
  XCircle,
} from "lucide-react";
import type {
  Equipment,
  PhysicalInventorySession,
  ServiceOrder,
  StockConditionClass,
  StockItem,
  StockMovement,
  StockRequisition,
} from "../../types";
import {
  analyzeStockIntelligence,
  checkPartCompatibility,
  resolveStockCondition,
} from "../../lib/stockIntelligence";
import {
  approveAndDispatchRequisition,
  rejectStockRequisition,
  returnRequisitionPart,
} from "../../services/stockRequisitionService";
import { Card } from "../../ui/Card";
import { KpiCard } from "../../ui/KpiCard";

const fmtKz = (v: number) => `Kz ${Math.round(Number(v) || 0).toLocaleString("pt-PT")}`;

interface StockRequisitionsPanelProps {
  requisitions: StockRequisition[];
  stock: StockItem[];
  canApprove: boolean;
  canOverrideNegative: boolean;
  currentUserUid: string;
  currentUserName: string;
}

export function StockRequisitionsPanel({
  requisitions,
  stock,
  canApprove,
  canOverrideNegative,
  currentUserUid,
  currentUserName,
}: StockRequisitionsPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [overrideReq, setOverrideReq] = useState<StockRequisition | null>(null);
  const [overrideReason, setOverrideReason] = useState("");
  const [returnReq, setReturnReq] = useState<StockRequisition | null>(null);
  const [returnQty, setReturnQty] = useState(1);
  const [returnCond, setReturnCond] = useState<StockConditionClass>("usado");
  const [returnNote, setReturnNote] = useState("");

  const stockMap = useMemo(() => {
    const m = new Map<string, StockItem>();
    stock.forEach((s) => m.set(s.id, s));
    return m;
  }, [stock]);

  const handleDispatch = async (req: StockRequisition, allowOverride = false, reason = "") => {
    setBusyId(req.id);
    try {
      await approveAndDispatchRequisition({
        requisition: req,
        approveQuantity: req.quantityRequested,
        allowNegativeOverride: allowOverride,
        overrideReason: reason,
        approverUid: currentUserUid,
        approverName: currentUserName,
      });
      toast.success(`Requisição ${req.requisitionNumber} despachada para a OS!`);
      setOverrideReq(null);
      setOverrideReason("");
    } catch (err: any) {
      const msg = String(err?.message || "");
      if (msg.includes("Stock negativo bloqueado") && canOverrideNegative && !allowOverride) {
        setOverrideReq(req);
      } else {
        toast.error(msg || "Erro ao despachar requisição.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (req: StockRequisition) => {
    setBusyId(req.id);
    try {
      await rejectStockRequisition({
        requisitionId: req.id,
        approverUid: currentUserUid,
        approverName: currentUserName,
        rejectionReason: "Indisponível / Rejeitada pelo gestor de stock",
      });
      toast.info(`Requisição ${req.requisitionNumber} rejeitada.`);
    } catch (err) {
      console.error(err);
      toast.error("Erro ao rejeitar requisição.");
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReturn = async () => {
    if (!returnReq) return;
    setBusyId(returnReq.id);
    try {
      const res = await returnRequisitionPart({
        requisition: returnReq,
        returnQuantity: returnQty,
        returnCondition: returnCond,
        userName: currentUserName,
        reason: returnNote || "Devolução registada",
      });
      toast.success(
        res.restoredToStock
          ? "Peça devolvida e reposta no stock disponível."
          : "Devolução registada como danificada/inutilizada (não reposta no stock disponível).",
      );
      setReturnReq(null);
      setReturnNote("");
    } catch (err: any) {
      toast.error(err?.message || "Erro ao processar devolução.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card title="Requisições de Peças para Ordens de Serviço" subtitle="Fluxo controlado: Pedido do técnico → Aprovação & Abate → Consumo na OS → Devolução validada">
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400">
              <th className="py-3 px-3">Requisição</th>
              <th className="py-3 px-3">OS</th>
              <th className="py-3 px-3">Peça</th>
              <th className="py-3 px-3 text-right">Qtd Pedida</th>
              <th className="py-3 px-3 text-right">Stock Disp.</th>
              <th className="py-3 px-3">Solicitante</th>
              <th className="py-3 px-3">Estado</th>
              <th className="py-3 px-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {requisitions.map((req) => {
              const item = stockMap.get(req.partId);
              const avail = item?.quantity ?? 0;
              const canBeReturned =
                req.status === "dispatched" || req.status === "partially_returned";
              return (
                <tr key={req.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-3 font-bold text-indigo-600 dark:text-indigo-400">
                    {req.requisitionNumber}
                  </td>
                  <td className="py-3 px-3 font-semibold">{req.osNumber || req.serviceOrderId}</td>
                  <td className="py-3 px-3">{req.partName}</td>
                  <td className="py-3 px-3 text-right font-bold">{req.quantityRequested}</td>
                  <td
                    className={`py-3 px-3 text-right font-bold ${
                      avail < req.quantityRequested ? "text-red-500" : "text-emerald-600"
                    }`}
                  >
                    {avail}
                  </td>
                  <td className="py-3 px-3">{req.requestedByName}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        req.status === "dispatched"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                          : req.status === "pending"
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                            : req.status === "rejected"
                              ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                              : "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                      }`}
                    >
                      {req.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right space-x-1.5">
                    {canApprove && req.status === "pending" && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleDispatch(req, false)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50"
                        >
                          <PackageCheck size={13} /> Aprovar & Despachar
                        </button>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleReject(req)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 font-bold"
                        >
                          <XCircle size={13} /> Recusar
                        </button>
                      </>
                    )}
                    {canApprove && canBeReturned && (
                      <button
                        type="button"
                        onClick={() => {
                          setReturnReq(req);
                          setReturnQty(
                            Math.max(
                              1,
                              (req.quantityApproved ?? req.quantityRequested) -
                                (req.quantityReturned || 0),
                            ),
                          );
                          setReturnCond("usado");
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 font-bold"
                      >
                        <RotateCcw size={13} /> Devolver Peça
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {requisitions.length === 0 && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-400">
                  Nenhuma requisição registada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Override negative stock modal */}
      {overrideReq && (
        <div className="mt-4 p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 space-y-3 text-xs">
          <p className="font-black text-red-700 dark:text-red-300 flex items-center gap-2">
            <ShieldAlert size={16} />
            Autorização de Exceção de Stock Negativo — {overrideReq.partName}
          </p>
          <input
            type="text"
            placeholder="Justificação obrigatória para auditoria..."
            value={overrideReason}
            onChange={(e) => setOverrideReason(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-red-200 dark:border-red-800 bg-white dark:bg-slate-800"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOverrideReq(null)}
              className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 font-bold"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!overrideReason.trim() || busyId === overrideReq.id}
              onClick={() => handleDispatch(overrideReq, true, overrideReason)}
              className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold disabled:opacity-50"
            >
              Confirmar Exceção Auditada
            </button>
          </div>
        </div>
      )}

      {/* Return part modal */}
      {returnReq && (
        <div className="mt-4 p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/50 space-y-3 text-xs">
          <p className="font-black text-indigo-800 dark:text-indigo-200">
            Devolução de Peça: {returnReq.partName} ({returnReq.requisitionNumber})
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-bold text-slate-500 uppercase block">Quantidade</span>
              <input
                type="number"
                min={1}
                value={returnQty}
                onChange={(e) => setReturnQty(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-500 uppercase block">Estado da Devolução</span>
              <select
                value={returnCond}
                onChange={(e) => setReturnCond(e.target.value as StockConditionClass)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="novo">Nova (Repõe stock)</option>
                <option value="usado">Usada (Repõe stock)</option>
                <option value="recuperado">Recuperada (Repõe stock)</option>
                <option value="recondicionado">Recondicionada (Repõe stock)</option>
                <option value="danificado">Danificada (Não repõe stock)</option>
                <option value="inutilizado">Inutilizada (Não repõe stock)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-500 uppercase block">Motivo / Nota</span>
              <input
                type="text"
                value={returnNote}
                onChange={(e) => setReturnNote(e.target.value)}
                placeholder="Ex: Peça não necessária"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReturnReq(null)}
              className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 font-bold"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={busyId === returnReq.id}
              onClick={handleConfirmReturn}
              className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-bold"
            >
              Confirmar Devolução
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}

export function StockIntelligenceDashboardPanel({
  stock,
  movements,
  orders,
  physicalSessions,
  hideValues = false,
}: {
  stock: StockItem[];
  movements: StockMovement[];
  orders: ServiceOrder[];
  physicalSessions: PhysicalInventorySession[];
  hideValues?: boolean;
}) {
  const intel = useMemo(
    () =>
      analyzeStockIntelligence({
        stock,
        movements,
        orders,
        physicalSessions,
      }),
    [stock, movements, orders, physicalSessions],
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Artigos & Unidades"
          subtitle={`Stock Baixo: ${intel.lowStockItems.length} • Sem mov. 90d: ${intel.noMovementItems.length}`}
          value={`${intel.totalItems} / ${intel.totalUnits} un`}
        />
        {!hideValues && (
          <KpiCard
            title="Valor em Stock (Custo)"
            subtitle={`Potencial venda: ${fmtKz(intel.totalPotentialSaleValue)}`}
            value={fmtKz(intel.totalAcquisitionValue)}
          />
        )}
        <KpiCard
          title="Sugestões de Compra"
          subtitle="Itens abaixo do stock mínimo"
          value={intel.reorderSuggestions.length}
          icon={<TrendingUp size={18} className="text-indigo-500" />}
        />
        <KpiCard
          title="Divergências / Obsoletos"
          subtitle={`Obsoletos: ${intel.obsoleteItems.length} • Divergências: ${intel.inventoryDiscrepancies.length}`}
          value={intel.obsoleteItems.length + intel.inventoryDiscrepancies.length}
          icon={<AlertTriangle size={18} className="text-amber-500" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Classificação por Estado / Condição" subtitle="Distribuição física do inventário comercial e técnico">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs tabular-nums">
            {(
              Object.entries(intel.byConditionClass) as Array<
                [StockConditionClass, { count: number; units: number; acquisitionValue: number }]
              >
            ).map(([cls, data]) => (
              <div
                key={cls}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-700/60"
              >
                <p className="text-[10px] font-black uppercase text-slate-400">{cls}</p>
                <p className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
                  {data.units} un ({data.count} ref.)
                </p>
                {!hideValues && (
                  <p className="text-[10px] text-slate-500">{fmtKz(data.acquisitionValue)}</p>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card title="Peças de Alta Rotação (60 dias)" subtitle="Consumo apurado por saídas de armazém e OS">
          <div className="space-y-2 text-xs tabular-nums">
            {intel.highRotationItems.map(({ item, outboundCount }) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/40"
              >
                <span className="font-bold">
                  {item.name} ({item.brand})
                </span>
                <span className="font-black text-indigo-600 dark:text-indigo-400">
                  {outboundCount} un saídas
                </span>
              </div>
            ))}
            {intel.highRotationItems.length === 0 && (
              <p className="text-slate-400 py-4 text-center">
                Sem saídas registadas nos últimos 60 dias.
              </p>
            )}
          </div>
        </Card>

        <Card title="Sugestões Automáticas de Reposição" subtitle="Itens abaixo do stock mínimo ou em ruptura">
          <div className="space-y-2 text-xs tabular-nums">
            {intel.reorderSuggestions.map((s) => (
              <div
                key={s.item.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40"
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{s.item.name}</p>
                  <p className="text-[10px] text-slate-500">{s.reason}</p>
                </div>
                <div className="text-right">
                  <p className="font-black text-amber-700 dark:text-amber-300">
                    Encomendar +{s.suggestedOrderQuantity} un
                  </p>
                  {!hideValues && (
                    <p className="text-[10px] text-slate-500">
                      Est.: {fmtKz(s.estimatedPurchaseCost)}
                    </p>
                  )}
                </div>
              </div>
            ))}
            {intel.reorderSuggestions.length === 0 && (
              <p className="text-slate-400 py-4 text-center">
                Nenhuma reposição necessária neste momento.
              </p>
            )}
          </div>
        </Card>

        <Card title="Stock Parado (>=90d) & Divergências" subtitle="Alertas de imobilização e diferenças de inventário">
          <div className="space-y-2 text-xs tabular-nums max-h-60 overflow-y-auto">
            {intel.inventoryDiscrepancies.map((d, i) => (
              <div
                key={`disc_${i}`}
                className="p-2.5 rounded-xl bg-red-50/50 dark:bg-red-950/20 border border-red-200/60 flex justify-between"
              >
                <span className="font-bold text-red-700 dark:text-red-300">
                  {d.itemName} ({d.kind === "negative_stock" ? "Stock Negativo" : d.sessionTitle})
                </span>
                <span className="font-black">Dif: {d.difference}</span>
              </div>
            ))}
            {intel.noMovementItems.map((it) => (
              <div
                key={`idle_${it.id}`}
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/40 flex justify-between"
              >
                <span className="font-semibold">{it.name}</span>
                <span className="text-slate-500">Sem movimento há +90d ({it.quantity} un)</span>
              </div>
            ))}
            {intel.inventoryDiscrepancies.length === 0 && intel.noMovementItems.length === 0 && (
              <p className="text-slate-400 py-4 text-center">
                Sem divergências de inventário ou peças paradas.
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

export function StockCompatibilityCheckerPanel({
  stock,
  equipment,
}: {
  stock: StockItem[];
  equipment: Equipment[];
}) {
  const [selectedEqId, setSelectedEqId] = useState("");
  const [customBrand, setCustomBrand] = useState("");
  const [customModel, setCustomModel] = useState("");
  const [customType, setCustomType] = useState("");

  const targetEquipment = useMemo<Pick<Equipment, "type" | "brand" | "model" | "serialNumber"> | null>(() => {
    if (selectedEqId) {
      const found = equipment.find((e) => e.id === selectedEqId);
      if (found) return found;
    }
    if (customBrand.trim() || customModel.trim()) {
      return {
        type: customType.trim(),
        brand: customBrand.trim(),
        model: customModel.trim(),
        serialNumber: "",
      };
    }
    return null;
  }, [selectedEqId, equipment, customBrand, customModel, customType]);

  const matches = useMemo(() => {
    if (!targetEquipment) return [];
    return stock
      .filter((s) => !s.isTestData && !s.isSimulated)
      .map((part) => ({
        part,
        result: checkPartCompatibility(part, targetEquipment),
      }))
      .filter((x) => x.result.compatible);
  }, [stock, targetEquipment]);

  return (
    <Card
      title="Verificador de Compatibilidade Peça × Equipamento"
      subtitle="Validação estritamente estruturada por marca, modelo, referência OEM e regras compatíveis (nunca por semelhança de nome)"
    >
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-4 text-xs">
        <select
          value={selectedEqId}
          onChange={(e) => setSelectedEqId(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
        >
          <option value="">-- Selecionar Equipamento --</option>
          {equipment.map((eq) => (
            <option key={eq.id} value={eq.id}>
              {eq.brand} {eq.model} ({eq.type})
            </option>
          ))}
        </select>
        <input
          type="text"
          disabled={Boolean(selectedEqId)}
          placeholder="Ou Marca (ex: LG)"
          value={customBrand}
          onChange={(e) => setCustomBrand(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 disabled:opacity-50"
        />
        <input
          type="text"
          disabled={Boolean(selectedEqId)}
          placeholder="Modelo (ex: Dual Inverter)"
          value={customModel}
          onChange={(e) => setCustomModel(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 disabled:opacity-50"
        />
        <input
          type="text"
          disabled={Boolean(selectedEqId)}
          placeholder="Tipo (opcional)"
          value={customType}
          onChange={(e) => setCustomType(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 disabled:opacity-50"
        />
      </div>

      {targetEquipment ? (
        <div className="space-y-2 text-xs">
          {matches.map(({ part, result }) => (
            <div
              key={part.id}
              className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {part.name} • {part.brand} {part.model || ""} (
                    {resolveStockCondition(part).toUpperCase()})
                  </p>
                  <p className="text-[11px] text-slate-500">{result.reason}</p>
                </div>
              </div>
              <span className="font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
                Disp: {part.quantity} un
              </span>
            </div>
          ))}
          {matches.length === 0 && (
            <p className="py-6 text-center text-slate-400 flex items-center justify-center gap-2">
              <Cpu size={16} /> Nenhuma peça compatível encontrada com correspondência estruturada.
            </p>
          )}
        </div>
      ) : (
        <p className="py-6 text-center text-xs text-slate-400">
          Selecione um equipamento ou informe marca e modelo para consultar peças compatíveis.
        </p>
      )}
    </Card>
  );
}
