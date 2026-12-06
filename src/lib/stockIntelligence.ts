import type {
  Equipment,
  PhysicalInventorySession,
  ServiceOrder,
  StockCompatibilityRule,
  StockConditionClass,
  StockItem,
  StockMovement,
} from "../types";
import { safeStringDate } from "./utils";

export interface CompatibilityResult {
  compatible: boolean;
  confidence: "exact" | "structured" | "incompatible";
  reason: string;
}

export interface StockReorderSuggestion {
  item: StockItem;
  currentQuantity: number;
  minQuantity: number;
  maxQuantity: number;
  suggestedOrderQuantity: number;
  estimatedPurchaseCost: number;
  reason: string;
}

export interface InventoryDiscrepancyAlert {
  itemId: string;
  itemName: string;
  sessionId?: string;
  sessionTitle?: string;
  expectedQuantity: number;
  countedQuantity: number;
  difference: number;
  kind: "negative_stock" | "audit_discrepancy";
}

export interface StockIntelligenceSummary {
  totalItems: number;
  totalUnits: number;
  totalAcquisitionValue: number;
  totalPotentialSaleValue: number;
  byConditionClass: Record<StockConditionClass, { count: number; units: number; acquisitionValue: number }>;
  lowStockItems: StockItem[];
  overStockItems: StockItem[];
  noMovementItems: StockItem[];
  obsoleteItems: StockItem[];
  highRotationItems: Array<{ item: StockItem; outboundCount: number }>;
  reorderSuggestions: StockReorderSuggestion[];
  inventoryDiscrepancies: InventoryDiscrepancyAlert[];
}

const norm = (val?: string | null): string =>
  String(val || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function resolveStockCondition(item: Pick<StockItem, "conditionClass" | "itemType">): StockConditionClass {
  if (item.conditionClass) return item.conditionClass;
  if (item.itemType === "scrap") return "recuperado";
  return "novo";
}

/**
 * Compatibilidade estritamente estruturada (marca + modelo/referência/regras compatíveis).
 * Nunca aprova compatibilidade baseada apenas em semelhança de nome da peça.
 */
export function checkPartCompatibility(
  part: Pick<StockItem, "brand" | "model" | "referenceCode" | "compatibleEquipments" | "name">,
  equipment: Pick<Equipment, "type" | "brand" | "model" | "serialNumber">,
): CompatibilityResult {
  const eqBrand = norm(equipment.brand);
  const eqModel = norm(equipment.model);
  const eqType = norm(equipment.type);
  const eqSerial = norm(equipment.serialNumber);

  if (!eqBrand && !eqModel) {
    return {
      compatible: false,
      confidence: "incompatible",
      reason: "Equipamento sem marca ou modelo estruturado para validar compatibilidade.",
    };
  }

  // 1. Regras estruturadas em compatibleEquipments
  const rules: StockCompatibilityRule[] = Array.isArray(part.compatibleEquipments)
    ? part.compatibleEquipments
    : [];

  for (const rule of rules) {
    const rBrand = norm(rule.brand);
    const rModel = norm(rule.model);
    const rType = norm(rule.equipmentType);
    const rSerial = norm(rule.serialPattern);

    if (!rBrand || rBrand !== eqBrand) continue;
    if (rType && eqType && rType !== eqType) continue;

    if (rSerial && eqSerial && eqSerial.includes(rSerial)) {
      return {
        compatible: true,
        confidence: "exact",
        reason: `Correspondência estruturada por marca (${equipment.brand}) e padrão de série (${rule.serialPattern}).`,
      };
    }

    if (rModel) {
      if (eqModel === rModel) {
        return {
          compatible: true,
          confidence: "exact",
          reason: `Compatibilidade exata registada: ${rule.brand} ${rule.model}.`,
        };
      }
      continue;
    }

    // Regra apenas por marca + tipo de equipamento explícito
    if (rType && rType === eqType) {
      return {
        compatible: true,
        confidence: "structured",
        reason: `Compatível por regra estruturada: ${rule.brand} (${rule.equipmentType}).`,
      };
    }
  }

  // 2. Correspondência directa por marca + modelo estruturado na própria peça
  const partBrand = norm(part.brand);
  const partModel = norm(part.model);
  const partRef = norm(part.referenceCode);

  if (partBrand && eqBrand && partBrand === eqBrand && partModel && eqModel && partModel === eqModel) {
    return {
      compatible: true,
      confidence: "exact",
      reason: `Marca e modelo da peça correspondem exatamente (${part.brand} ${part.model}).`,
    };
  }

  // 3. Correspondência explícita por referenceCode (quando modelo ou série coincide com referência)
  if (partRef && ((eqModel && partRef === eqModel) || (eqSerial && partRef === eqSerial))) {
    return {
      compatible: true,
      confidence: "structured",
      reason: `Referência técnica (${part.referenceCode}) coincide com modelo/série do equipamento.`,
    };
  }

  return {
    compatible: false,
    confidence: "incompatible",
    reason: "Sem correspondência estruturada de marca/modelo/referência compatível.",
  };
}

export function validateStockDispatch(params: {
  currentQuantity: number;
  dispatchQuantity: number;
  allowNegativeOverride?: boolean;
  overrideReason?: string;
}): { ok: boolean; newQuantity: number; error?: string; usedOverride: boolean } {
  const curr = Number(params.currentQuantity) || 0;
  const qty = Number(params.dispatchQuantity) || 0;
  if (qty <= 0) {
    return { ok: false, newQuantity: curr, error: "Quantidade de saída deve ser superior a zero.", usedOverride: false };
  }

  const next = curr - qty;
  if (next < 0) {
    if (!params.allowNegativeOverride) {
      return {
        ok: false,
        newQuantity: curr,
        error: `Stock insuficiente (disponível: ${curr}, solicitado: ${qty}). Stock negativo bloqueado.`,
        usedOverride: false,
      };
    }
    if (!params.overrideReason || !params.overrideReason.trim()) {
      return {
        ok: false,
        newQuantity: curr,
        error: "Exceção de stock negativo exige justificação obrigatória para auditoria.",
        usedOverride: false,
      };
    }
    return { ok: true, newQuantity: next, usedOverride: true };
  }

  return { ok: true, newQuantity: next, usedOverride: false };
}

export function evaluatePartReturn(params: {
  currentQuantity: number;
  returnQuantity: number;
  returnCondition: StockConditionClass;
}): {
  restoreToAvailableStock: boolean;
  newQuantity: number;
  movementType: "return" | "damage_writeoff";
  reasonSuffix: string;
} {
  const curr = Number(params.currentQuantity) || 0;
  const qty = Math.max(0, Number(params.returnQuantity) || 0);
  const usable: StockConditionClass[] = ["novo", "usado", "recuperado", "recondicionado"];
  const restore = usable.includes(params.returnCondition);

  if (restore) {
    return {
      restoreToAvailableStock: true,
      newQuantity: curr + qty,
      movementType: "return",
      reasonSuffix: `Devolução em estado utilizável (${params.returnCondition}) reposta no stock.`,
    };
  }

  return {
    restoreToAvailableStock: false,
    newQuantity: curr,
    movementType: "damage_writeoff",
    reasonSuffix: `Devolução em estado ${params.returnCondition} — não reposta no stock disponível.`,
  };
}

function daysBetweenDates(isoA: string, isoB: string): number {
  const a = new Date(isoA.slice(0, 10)).getTime();
  const b = new Date(isoB.slice(0, 10)).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function analyzeStockIntelligence(params: {
  stock: StockItem[];
  movements?: StockMovement[];
  orders?: ServiceOrder[];
  physicalSessions?: PhysicalInventorySession[];
  referenceDateStr?: string;
}): StockIntelligenceSummary {
  const {
    stock = [],
    movements = [],
    orders = [],
    physicalSessions = [],
    referenceDateStr = new Date().toISOString().slice(0, 10),
  } = params;

  const today = referenceDateStr.slice(0, 10);
  const validStock = stock.filter((s) => !s.isTestData && !s.isSimulated);

  const byConditionClass: StockIntelligenceSummary["byConditionClass"] = {
    novo: { count: 0, units: 0, acquisitionValue: 0 },
    usado: { count: 0, units: 0, acquisitionValue: 0 },
    recuperado: { count: 0, units: 0, acquisitionValue: 0 },
    recondicionado: { count: 0, units: 0, acquisitionValue: 0 },
    danificado: { count: 0, units: 0, acquisitionValue: 0 },
    inutilizado: { count: 0, units: 0, acquisitionValue: 0 },
  };

  let totalUnits = 0;
  let totalAcquisitionValue = 0;
  let totalPotentialSaleValue = 0;

  const lastMoveMap = new Map<string, string>();
  const outboundVelocityMap = new Map<string, number>();

  movements.forEach((m) => {
    const d = safeStringDate(m.createdAt).slice(0, 10);
    if (!d) return;
    const prev = lastMoveMap.get(m.itemId);
    if (!prev || d > prev) lastMoveMap.set(m.itemId, d);

    if (
      (m.type === "out" || m.type === "requisition") &&
      daysBetweenDates(d, today) <= 60
    ) {
      outboundVelocityMap.set(
        m.itemId,
        (outboundVelocityMap.get(m.itemId) || 0) + Math.max(0, Number(m.quantity) || 0),
      );
    }
  });

  orders
    .filter((o) => !o.isTestData && !o.isSimulated)
    .forEach((o) => {
      const d = safeStringDate(o.createdAt).slice(0, 10);
      if (!d || daysBetweenDates(d, today) > 60) return;
      (o.partsUsed || []).forEach((p) => {
        if (!p.partId) return;
        outboundVelocityMap.set(
          p.partId,
          (outboundVelocityMap.get(p.partId) || 0) + Math.max(0, Number(p.quantity) || 0),
        );
      });
    });

  const lowStockItems: StockItem[] = [];
  const overStockItems: StockItem[] = [];
  const noMovementItems: StockItem[] = [];
  const obsoleteItems: StockItem[] = [];
  const reorderSuggestions: StockReorderSuggestion[] = [];
  const inventoryDiscrepancies: InventoryDiscrepancyAlert[] = [];

  validStock.forEach((item) => {
    const qty = Number(item.quantity) || 0;
    const minQty = Number(item.minQuantity) || 0;
    const maxQty = Number(item.maxQuantity) || 0;
    const acq = Number(item.purchasePrice) || 0;
    const sell = Number(item.sellingPrice) || 0;
    const cond = resolveStockCondition(item);

    totalUnits += Math.max(0, qty);
    totalAcquisitionValue += Math.max(0, qty) * acq;
    totalPotentialSaleValue += Math.max(0, qty) * sell;

    byConditionClass[cond].count += 1;
    byConditionClass[cond].units += Math.max(0, qty);
    byConditionClass[cond].acquisitionValue += Math.max(0, qty) * acq;

    if (qty < 0) {
      inventoryDiscrepancies.push({
        itemId: item.id,
        itemName: item.name,
        expectedQuantity: 0,
        countedQuantity: qty,
        difference: qty,
        kind: "negative_stock",
      });
    }

    const isObsoleteState =
      item.itemState === "obsoleto" || cond === "danificado" || cond === "inutilizado";

    if (isObsoleteState && qty > 0) {
      obsoleteItems.push(item);
    }

    if (qty <= minQty && item.itemState !== "obsoleto" && item.itemState !== "inativo") {
      lowStockItems.push(item);
      const targetMax = maxQty > minQty ? maxQty : Math.max(minQty * 2, minQty + 5);
      const suggestedQty = Math.max(1, targetMax - Math.max(0, qty));
      reorderSuggestions.push({
        item,
        currentQuantity: qty,
        minQuantity: minQty,
        maxQuantity: targetMax,
        suggestedOrderQuantity: suggestedQty,
        estimatedPurchaseCost: suggestedQty * acq,
        reason:
          qty <= 0
            ? "Ruptura de stock (quantidade zerada)"
            : `Abaixo do mínimo (${qty}/${minQty})`,
      });
    }

    if (maxQty > 0 && qty > maxQty) {
      overStockItems.push(item);
    }

    const lastMove =
      lastMoveMap.get(item.id) || (item.lastMovementAt ? item.lastMovementAt.slice(0, 10) : "");
    if (qty > 0 && lastMove) {
      const idleDays = daysBetweenDates(lastMove, today);
      if (idleDays >= 90) {
        noMovementItems.push(item);
        if (idleDays >= 180 && !isObsoleteState) {
          obsoleteItems.push(item);
        }
      }
    }
  });

  // Inventory audit discrepancies from physical sessions
  physicalSessions.forEach((session) => {
    (session.itemsResults || []).forEach((sItem) => {
      const diff =
        Number(sItem.difference) ||
        Number(sItem.foundQuantity) - Number(sItem.expectedQuantity);
      if (diff !== 0) {
        inventoryDiscrepancies.push({
          itemId: sItem.itemId,
          itemName: sItem.itemName,
          sessionId: session.id,
          sessionTitle: session.title,
          expectedQuantity: sItem.expectedQuantity,
          countedQuantity: sItem.foundQuantity,
          difference: diff,
          kind: "audit_discrepancy",
        });
      }
    });
  });

  const highRotationItems = validStock
    .map((item) => ({
      item,
      outboundCount: outboundVelocityMap.get(item.id) || 0,
    }))
    .filter((x) => x.outboundCount > 0)
    .sort((a, b) => b.outboundCount - a.outboundCount)
    .slice(0, 10);

  return {
    totalItems: validStock.length,
    totalUnits,
    totalAcquisitionValue,
    totalPotentialSaleValue,
    byConditionClass,
    lowStockItems,
    overStockItems,
    noMovementItems,
    obsoleteItems,
    highRotationItems,
    reorderSuggestions,
    inventoryDiscrepancies,
  };
}
