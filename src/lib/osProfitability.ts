import type {
  Client,
  Employee,
  Invoice,
  OSCostBreakdown,
  OSIndirectCostBreakdown,
  OSRevenueBreakdown,
  ServiceOrder,
  StockConditionClass,
  StockItem,
  Transaction,
} from "../types";
import { safeStringDate } from "./utils";
import { isValidTransaction } from "./financialAccounts";

export interface OSPartsCostDetail {
  partId: string;
  name: string;
  quantity: number;
  conditionClass: StockConditionClass;
  unitAcquisitionCost: number;
  totalAcquisitionCost: number;
  unitSellingPrice: number;
  totalSellingPrice: number;
}

export interface OSDirectCostsSummary {
  laborCost: number;
  partsCostNew: number;
  partsCostUsed: number;
  partsCostRecovered: number;
  partsCostTotal: number;
  transportCost: number;
  travelCost: number;
  consumablesCost: number;
  externalServicesCost: number;
  otherDirectCost: number;
  legacyCostFallback: number;
  totalDirectCost: number;
  variableDirectCost: number;
}

export interface OSIndirectCostsSummary {
  energy: number;
  rent: number;
  equipmentDepreciation: number;
  administrative: number;
  other: number;
  totalIndirectCost: number;
}

export interface OSRevenueSummary {
  diagnosisRevenue: number;
  repairRevenue: number;
  maintenanceRevenue: number;
  installationRevenue: number;
  partsSaleRevenue: number;
  additionalServicesRevenue: number;
  totalServiceValue: number;
}

export interface OSBudgetComparison {
  budgetedRevenue: number;
  actualRevenue: number;
  revenueVariance: number;
  revenueVariancePercent: number;
  estimatedInternalCost: number;
  actualCost: number;
  costVariance: number;
}

export interface OSTechnicianShare {
  technicianId?: string;
  technicianName: string;
  shareRatio: number;
}

export interface OSProfitabilityMetrics {
  orderId: string;
  osNumber: string;
  clientId: string;
  clientName: string;
  equipmentType: string;
  equipmentCategory: string;
  status: string;
  createdAt: string;
  monthKey: string;
  directCosts: OSDirectCostsSummary;
  indirectCosts: OSIndirectCostsSummary;
  totalCost: number;
  partsDetails: OSPartsCostDetail[];
  revenueBreakdown: OSRevenueSummary;
  grossServiceValue: number;
  taxAmount: number;
  netRevenue: number;
  invoicedAmount: number;
  receivedAmount: number;
  pendingReceivableAmount: number;
  contributionMargin: number;
  contributionMarginPercent: number;
  operatingResult: number;
  marginPercent: number;
  budgetComparison: OSBudgetComparison;
  isLoss: boolean;
  isLowMargin: boolean;
  alertType: "loss" | "low_margin" | "none";
  technicianAllocations: OSTechnicianShare[];
}

export interface AggregatedProfitabilityGroup {
  key: string;
  label: string;
  orderCount: number;
  lossOrdersCount: number;
  netRevenue: number;
  invoicedAmount: number;
  receivedAmount: number;
  directCost: number;
  indirectCost: number;
  totalCost: number;
  contributionMargin: number;
  operatingResult: number;
  marginPercent: number;
}

export interface ProfitabilityOverviewSummary {
  totalOrders: number;
  totalNetRevenue: number;
  totalInvoicedAmount: number;
  totalReceivedAmount: number;
  totalDirectCost: number;
  totalIndirectCost: number;
  totalCost: number;
  totalContributionMargin: number;
  totalOperatingResult: number;
  averageMarginPercent: number;
  lossOrdersCount: number;
  lowMarginOrdersCount: number;
}

export interface ProfitabilityContext {
  stock?: StockItem[];
  invoices?: Invoice[];
  transactions?: Transaction[];
  clients?: Client[];
  lowMarginThresholdPercent?: number;
}

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const rawNum = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const normalizeCondition = (
  explicit?: StockConditionClass,
  stockItem?: StockItem,
): StockConditionClass => {
  if (explicit) return explicit;
  if (stockItem?.conditionClass) return stockItem.conditionClass;
  if (stockItem?.itemType === "scrap") return "recuperado";
  return "novo";
};

export function calculateOSPartsAcquisitionCosts(
  order: ServiceOrder,
  stock: StockItem[] = [],
): {
  partsCostNew: number;
  partsCostUsed: number;
  partsCostRecovered: number;
  totalAcquisitionCost: number;
  totalSellingPrice: number;
  items: OSPartsCostDetail[];
} {
  const stockById = new Map<string, StockItem>();
  stock.forEach((s) => {
    if (s?.id) stockById.set(s.id, s);
  });

  let partsCostNew = 0;
  let partsCostUsed = 0;
  let partsCostRecovered = 0;
  let totalSellingPrice = 0;
  const items: OSPartsCostDetail[] = [];

  (order.partsUsed || []).forEach((part) => {
    const qty = num(part.quantity);
    if (qty <= 0) return;

    const stockItem = part.partId ? stockById.get(part.partId) : undefined;
    const conditionClass = normalizeCondition(part.conditionClass, stockItem);
    // Acquisition cost prioritizes snapshot on partsUsed, then stock.purchasePrice (never sellingPrice)
    const unitAcquisitionCost =
      part.acquisitionCost !== undefined && part.acquisitionCost !== null
        ? num(part.acquisitionCost)
        : num(stockItem?.purchasePrice);

    const lineAcq = unitAcquisitionCost * qty;
    const unitSell = num(part.price) || num(stockItem?.sellingPrice);
    const lineSell = unitSell * qty;

    if (conditionClass === "usado") {
      partsCostUsed += lineAcq;
    } else if (conditionClass === "recuperado" || conditionClass === "recondicionado") {
      partsCostRecovered += lineAcq;
    } else {
      partsCostNew += lineAcq;
    }

    totalSellingPrice += lineSell;
    items.push({
      partId: part.partId,
      name: part.name || stockItem?.name || "Peça",
      quantity: qty,
      conditionClass,
      unitAcquisitionCost,
      totalAcquisitionCost: lineAcq,
      unitSellingPrice: unitSell,
      totalSellingPrice: lineSell,
    });
  });

  return {
    partsCostNew,
    partsCostUsed,
    partsCostRecovered,
    totalAcquisitionCost: partsCostNew + partsCostUsed + partsCostRecovered,
    totalSellingPrice,
    items,
  };
}

export function resolveOSTechnicianShares(order: ServiceOrder): OSTechnicianShare[] {
  if (Array.isArray(order.team) && order.team.length > 0) {
    const valid = order.team.filter((m) => (m.name || m.id || "").trim().length > 0);
    if (valid.length > 0) {
      const explicitSum = valid.reduce((acc, m) => acc + num(m.percentage), 0);
      if (explicitSum > 0) {
        return valid.map((m) => ({
          technicianId: m.id,
          technicianName: m.name || "Técnico",
          shareRatio: num(m.percentage) / explicitSum,
        }));
      }
      const equalShare = 1 / valid.length;
      return valid.map((m) => ({
        technicianId: m.id,
        technicianName: m.name || "Técnico",
        shareRatio: equalShare,
      }));
    }
  }

  const primary = (order.technician || "").trim();
  const secondary = (order.secondaryTechnician || "").trim();
  if (primary && secondary && primary !== secondary) {
    return [
      { technicianName: primary, shareRatio: 0.5 },
      { technicianName: secondary, shareRatio: 0.5 },
    ];
  }
  if (primary) {
    return [{ technicianName: primary, shareRatio: 1 }];
  }
  return [{ technicianName: "Não atribuído", shareRatio: 1 }];
}

const isProformaInvoice = (inv: Invoice): boolean => {
  const t = String(inv.invoiceType || inv.type || "").toLowerCase().trim();
  return t === "pro forma" || t === "proforma" || t === "fp";
};

const isAnnulledOrCancelledInvoice = (inv: Invoice): boolean => {
  const st = String(inv.status || "").toLowerCase().trim();
  return st === "anulado" || st === "cancelado";
};

export function sumOSCostBreakdown(
  breakdown?: OSCostBreakdown,
  partsFromUsed?: { partsCostNew: number; partsCostUsed: number; partsCostRecovered: number },
  hasPartsUsed = false,
): number {
  const b = breakdown || {};
  const partsNew = hasPartsUsed && partsFromUsed ? partsFromUsed.partsCostNew : num(b.partsCostNew);
  const partsUsed = hasPartsUsed && partsFromUsed ? partsFromUsed.partsCostUsed : num(b.partsCostUsed);
  const partsRec = hasPartsUsed && partsFromUsed ? partsFromUsed.partsCostRecovered : num(b.partsCostRecovered);

  return (
    num(b.laborCost) +
    partsNew +
    partsUsed +
    partsRec +
    num(b.transportCost) +
    num(b.travelCost) +
    num(b.consumablesCost) +
    num(b.externalServicesCost) +
    num(b.otherDirectCost)
  );
}

export function sumOSIndirectBreakdown(
  indirectAllocated?: number,
  breakdown?: OSIndirectCostBreakdown,
): OSIndirectCostsSummary {
  const b = breakdown || {};
  const energy = num(b.energy);
  const rent = num(b.rent);
  const equipmentDepreciation = num(b.equipmentDepreciation);
  const administrative = num(b.administrative);
  const other = num(b.other);
  const itemizedSum = energy + rent + equipmentDepreciation + administrative + other;
  const totalIndirectCost = itemizedSum > 0 ? itemizedSum : num(indirectAllocated);

  return {
    energy,
    rent,
    equipmentDepreciation,
    administrative,
    other: itemizedSum > 0 ? other : totalIndirectCost,
    totalIndirectCost,
  };
}

export function calculateOSProfitability(
  order: ServiceOrder,
  context: ProfitabilityContext = {},
): OSProfitabilityMetrics {
  const stock = context.stock || [];
  const invoices = context.invoices || [];
  const transactions = context.transactions || [];
  const clients = context.clients || [];
  const lowMarginThreshold = context.lowMarginThresholdPercent ?? 15;

  const partsCalc = calculateOSPartsAcquisitionCosts(order, stock);
  const hasPartsUsed = (order.partsUsed || []).length > 0;
  const cb = order.costBreakdown || {};

  const partsCostNew = hasPartsUsed ? partsCalc.partsCostNew : num(cb.partsCostNew);
  const partsCostUsed = hasPartsUsed ? partsCalc.partsCostUsed : num(cb.partsCostUsed);
  const partsCostRecovered = hasPartsUsed ? partsCalc.partsCostRecovered : num(cb.partsCostRecovered);
  const partsCostTotal = partsCostNew + partsCostUsed + partsCostRecovered;

  const laborCost = num(cb.laborCost);
  const transportCost = num(cb.transportCost);
  const travelCost = num(cb.travelCost);
  const consumablesCost = num(cb.consumablesCost);
  const externalServicesCost = num(cb.externalServicesCost);
  const otherDirectCost = num(cb.otherDirectCost);

  const explicitDirectWithoutLegacy =
    laborCost +
    partsCostTotal +
    transportCost +
    travelCost +
    consumablesCost +
    externalServicesCost +
    otherDirectCost;

  // Backward compatibility: if historical OS only populated `order.cost` without breakdown/parts
  const rawOrderCost = num(order.cost);
  const legacyCostFallback =
    explicitDirectWithoutLegacy === 0 && rawOrderCost > 0 ? rawOrderCost : 0;

  const variableDirectCost =
    partsCostTotal +
    transportCost +
    travelCost +
    consumablesCost +
    externalServicesCost +
    otherDirectCost +
    legacyCostFallback;

  const totalDirectCost = laborCost + variableDirectCost;
  const indirectCosts = sumOSIndirectBreakdown(order.indirectCostAllocated, order.indirectBreakdown);
  const totalCost = totalDirectCost + indirectCosts.totalIndirectCost;

  // Linked valid fiscal invoices (exclude Proforma & annulled)
  const linkedInvoices = invoices.filter((inv) => {
    if (inv.isTestData || inv.isSimulated) return false;
    if (isAnnulledOrCancelledInvoice(inv) || isProformaInvoice(inv)) return false;
    return (
      inv.serviceOrderId === order.id ||
      inv.osId === order.id ||
      (order.invoiceId ? inv.id === order.invoiceId : false)
    );
  });

  let invoicedAmount = 0;
  let invoicedTaxAmount = 0;
  const linkedInvoiceIds = new Set<string>();

  linkedInvoices.forEach((inv) => {
    linkedInvoiceIds.add(inv.id);
    const invType = String(inv.invoiceType || inv.type || "").toLowerCase();
    const sign = invType.includes("crédito") || invType.includes("credito") ? -1 : 1;
    const gross = rawNum(inv.totalAmount ?? inv.netTotal);
    const tax = num(inv.taxAmount);
    invoicedAmount += sign * gross;
    invoicedTaxAmount += sign * tax;
  });
  invoicedAmount = Math.max(0, invoicedAmount);
  invoicedTaxAmount = Math.max(0, invoicedTaxAmount);

  // Linked completed income transactions (exclude internal transfers & test data)
  const linkedIncomeTx = transactions.filter((t) => {
    if (t.isTestData || t.isSimulated || t.isInternalTransfer) return false;
    if (t.type !== "income" && t.type !== "receita") return false;
    if (!isValidTransaction(t)) return false;
    return (
      t.serviceOrderId === order.id ||
      t.sourceId === order.id ||
      (t.invoiceId ? linkedInvoiceIds.has(t.invoiceId) : false)
    );
  });

  const txReceivedTotal = linkedIncomeTx.reduce((sum, t) => sum + num(t.amount), 0);
  const invoiceIdsWithTx = new Set(
    linkedIncomeTx.map((t) => t.invoiceId).filter((id): id is string => Boolean(id)),
  );

  // Paid fiscal invoices without a duplicate transaction already counted above
  const invoicePaidWithoutTx = linkedInvoices.reduce((sum, inv) => {
    if (invoiceIdsWithTx.has(inv.id)) return sum;
    const st = String(inv.status || "").toLowerCase();
    if (st === "pago" || st === "paid") {
      return sum + num(inv.totalAmount ?? inv.netTotal);
    }
    if (st === "parcialmente_paga") {
      return sum + num(inv.paidAmount);
    }
    return sum;
  }, 0);

  let receivedAmount = txReceivedTotal + invoicePaidWithoutTx;
  if (
    receivedAmount === 0 &&
    (order.paymentStatus === "pago" || order.paymentStatus === "paid")
  ) {
    receivedAmount = num(
      order.paymentAmount || order.finalApprovedAmount || order.priceCharged || order.total,
    );
  }

  // Revenue breakdown & Net Revenue (0% IVA regime AmaTec by default; subtracts explicit tax if present)
  const rb: OSRevenueBreakdown = order.revenueBreakdown || {};
  const explicitRevSum =
    num(rb.diagnosisRevenue) +
    num(rb.repairRevenue) +
    num(rb.maintenanceRevenue) +
    num(rb.installationRevenue) +
    num(rb.partsSaleRevenue) +
    num(rb.additionalServicesRevenue);

  const fallbackOrderTotal = num(
    order.finalApprovedAmount || order.priceCharged || order.total || order.finalCost,
  );
  const grossServiceValue =
    explicitRevSum > 0
      ? explicitRevSum
      : fallbackOrderTotal > 0
        ? fallbackOrderTotal
        : invoicedAmount;

  let revenueBreakdown: OSRevenueSummary;
  if (explicitRevSum > 0) {
    revenueBreakdown = {
      diagnosisRevenue: num(rb.diagnosisRevenue),
      repairRevenue: num(rb.repairRevenue),
      maintenanceRevenue: num(rb.maintenanceRevenue),
      installationRevenue: num(rb.installationRevenue),
      partsSaleRevenue: num(rb.partsSaleRevenue),
      additionalServicesRevenue: num(rb.additionalServicesRevenue),
      totalServiceValue: explicitRevSum,
    };
  } else {
    const partsSale = Math.min(partsCalc.totalSellingPrice, grossServiceValue);
    const servicePortion = Math.max(0, grossServiceValue - partsSale);
    const cat = order.serviceCategory || "reparacao";
    revenueBreakdown = {
      diagnosisRevenue: cat === "diagnostico" ? servicePortion : 0,
      repairRevenue: cat === "reparacao" || cat === "garantia" || cat === "outro" ? servicePortion : 0,
      maintenanceRevenue: cat === "manutencao" ? servicePortion : 0,
      installationRevenue: cat === "instalacao" ? servicePortion : 0,
      partsSaleRevenue: partsSale,
      additionalServicesRevenue: 0,
      totalServiceValue: grossServiceValue,
    };
  }

  const netRevenue = Math.max(0, grossServiceValue - invoicedTaxAmount);
  const pendingReceivableAmount = Math.max(
    0,
    (invoicedAmount > 0 ? invoicedAmount : netRevenue) - receivedAmount,
  );

  const contributionMargin = netRevenue - variableDirectCost;
  const contributionMarginPercent =
    netRevenue > 0 ? (contributionMargin / netRevenue) * 100 : 0;

  const operatingResult = netRevenue - totalCost;
  const marginPercent =
    netRevenue > 0
      ? (operatingResult / netRevenue) * 100
      : totalCost > 0
        ? -100
        : 0;

  const budgetedRevenue = num(order.originalBudget || order.estimatedCost || grossServiceValue);
  const revenueVariance = netRevenue - budgetedRevenue;
  const revenueVariancePercent =
    budgetedRevenue > 0 ? (revenueVariance / budgetedRevenue) * 100 : 0;
  const estimatedInternalCost = num(order.estimatedInternalCost);
  const costVariance =
    estimatedInternalCost > 0 ? totalCost - estimatedInternalCost : 0;

  const isLoss = operatingResult < 0;
  const isLowMargin = !isLoss && netRevenue > 0 && marginPercent < lowMarginThreshold;
  const alertType: OSProfitabilityMetrics["alertType"] = isLoss
    ? "loss"
    : isLowMargin
      ? "low_margin"
      : "none";

  const clientName =
    order.clientName ||
    clients.find((c) => c.id === order.clientId)?.name ||
    "Cliente";

  const dateIso = safeStringDate(order.createdAt) || "";
  const monthKey = dateIso.length >= 7 ? dateIso.slice(0, 7) : "Sem Data";

  return {
    orderId: order.id,
    osNumber: order.osNumber || order.id,
    clientId: order.clientId,
    clientName,
    equipmentType: order.equipmentType || "Outro",
    equipmentCategory: order.equipmentType || "Outro",
    status: order.status,
    createdAt: dateIso || String(order.createdAt || ""),
    monthKey,
    directCosts: {
      laborCost,
      partsCostNew,
      partsCostUsed,
      partsCostRecovered,
      partsCostTotal,
      transportCost,
      travelCost,
      consumablesCost,
      externalServicesCost,
      otherDirectCost,
      legacyCostFallback,
      totalDirectCost,
      variableDirectCost,
    },
    indirectCosts,
    totalCost,
    partsDetails: partsCalc.items,
    revenueBreakdown,
    grossServiceValue,
    taxAmount: invoicedTaxAmount,
    netRevenue,
    invoicedAmount,
    receivedAmount,
    pendingReceivableAmount,
    contributionMargin,
    contributionMarginPercent,
    operatingResult,
    marginPercent,
    budgetComparison: {
      budgetedRevenue,
      actualRevenue: netRevenue,
      revenueVariance,
      revenueVariancePercent,
      estimatedInternalCost,
      actualCost: totalCost,
      costVariance,
    },
    isLoss,
    isLowMargin,
    alertType,
    technicianAllocations: resolveOSTechnicianShares(order),
  };
}

export function aggregateProfitabilityByOS(
  orders: ServiceOrder[],
  context: ProfitabilityContext = {},
): OSProfitabilityMetrics[] {
  return (orders || [])
    .filter((o) => !o.isTestData && !o.isSimulated)
    .map((o) => calculateOSProfitability(o, context));
}

function finalizeGroup(
  acc: Map<string, Omit<AggregatedProfitabilityGroup, "marginPercent">>,
): AggregatedProfitabilityGroup[] {
  return Array.from(acc.values())
    .map((g) => ({
      ...g,
      marginPercent:
        g.netRevenue > 0
          ? (g.operatingResult / g.netRevenue) * 100
          : g.totalCost > 0
            ? -100
            : 0,
    }))
    .sort((a, b) => b.operatingResult - a.operatingResult);
}

export function aggregateProfitabilityByTechnician(
  metricsList: OSProfitabilityMetrics[],
  employees: Employee[] = [],
): AggregatedProfitabilityGroup[] {
  const empById = new Map<string, Employee>();
  employees.forEach((e) => {
    if (e?.id) empById.set(e.id, e);
  });

  const acc = new Map<string, Omit<AggregatedProfitabilityGroup, "marginPercent">>();

  metricsList.forEach((m) => {
    m.technicianAllocations.forEach((share) => {
      const emp = share.technicianId ? empById.get(share.technicianId) : undefined;
      const label = emp?.name || share.technicianName || "Não atribuído";
      const key = share.technicianId || label.toLowerCase();
      const existing = acc.get(key) || {
        key,
        label,
        orderCount: 0,
        lossOrdersCount: 0,
        netRevenue: 0,
        invoicedAmount: 0,
        receivedAmount: 0,
        directCost: 0,
        indirectCost: 0,
        totalCost: 0,
        contributionMargin: 0,
        operatingResult: 0,
      };
      const r = share.shareRatio;
      existing.orderCount += 1;
      if (m.isLoss) existing.lossOrdersCount += 1;
      existing.netRevenue += m.netRevenue * r;
      existing.invoicedAmount += m.invoicedAmount * r;
      existing.receivedAmount += m.receivedAmount * r;
      existing.directCost += m.directCosts.totalDirectCost * r;
      existing.indirectCost += m.indirectCosts.totalIndirectCost * r;
      existing.totalCost += m.totalCost * r;
      existing.contributionMargin += m.contributionMargin * r;
      existing.operatingResult += m.operatingResult * r;
      acc.set(key, existing);
    });
  });

  return finalizeGroup(acc);
}

function aggregateBySimpleKey(
  metricsList: OSProfitabilityMetrics[],
  keyExtractor: (m: OSProfitabilityMetrics) => { key: string; label: string },
): AggregatedProfitabilityGroup[] {
  const acc = new Map<string, Omit<AggregatedProfitabilityGroup, "marginPercent">>();

  metricsList.forEach((m) => {
    const { key, label } = keyExtractor(m);
    const existing = acc.get(key) || {
      key,
      label,
      orderCount: 0,
      lossOrdersCount: 0,
      netRevenue: 0,
      invoicedAmount: 0,
      receivedAmount: 0,
      directCost: 0,
      indirectCost: 0,
      totalCost: 0,
      contributionMargin: 0,
      operatingResult: 0,
    };
    existing.orderCount += 1;
    if (m.isLoss) existing.lossOrdersCount += 1;
    existing.netRevenue += m.netRevenue;
    existing.invoicedAmount += m.invoicedAmount;
    existing.receivedAmount += m.receivedAmount;
    existing.directCost += m.directCosts.totalDirectCost;
    existing.indirectCost += m.indirectCosts.totalIndirectCost;
    existing.totalCost += m.totalCost;
    existing.contributionMargin += m.contributionMargin;
    existing.operatingResult += m.operatingResult;
    acc.set(key, existing);
  });

  return finalizeGroup(acc);
}

export function aggregateProfitabilityByCategory(
  metricsList: OSProfitabilityMetrics[],
): AggregatedProfitabilityGroup[] {
  return aggregateBySimpleKey(metricsList, (m) => ({
    key: (m.equipmentCategory || "Outro").toLowerCase(),
    label: m.equipmentCategory || "Outro",
  }));
}

export function aggregateProfitabilityByClient(
  metricsList: OSProfitabilityMetrics[],
): AggregatedProfitabilityGroup[] {
  return aggregateBySimpleKey(metricsList, (m) => ({
    key: m.clientId || m.clientName.toLowerCase(),
    label: m.clientName || "Cliente",
  }));
}

export function aggregateProfitabilityByMonth(
  metricsList: OSProfitabilityMetrics[],
): AggregatedProfitabilityGroup[] {
  return aggregateBySimpleKey(metricsList, (m) => ({
    key: m.monthKey,
    label: m.monthKey,
  })).sort((a, b) => a.key.localeCompare(b.key));
}

export function summarizeProfitability(
  metricsList: OSProfitabilityMetrics[],
): ProfitabilityOverviewSummary {
  const totalOrders = metricsList.length;
  const totalNetRevenue = metricsList.reduce((s, m) => s + m.netRevenue, 0);
  const totalInvoicedAmount = metricsList.reduce((s, m) => s + m.invoicedAmount, 0);
  const totalReceivedAmount = metricsList.reduce((s, m) => s + m.receivedAmount, 0);
  const totalDirectCost = metricsList.reduce((s, m) => s + m.directCosts.totalDirectCost, 0);
  const totalIndirectCost = metricsList.reduce((s, m) => s + m.indirectCosts.totalIndirectCost, 0);
  const totalCost = metricsList.reduce((s, m) => s + m.totalCost, 0);
  const totalContributionMargin = metricsList.reduce((s, m) => s + m.contributionMargin, 0);
  const totalOperatingResult = metricsList.reduce((s, m) => s + m.operatingResult, 0);
  const averageMarginPercent =
    totalNetRevenue > 0 ? (totalOperatingResult / totalNetRevenue) * 100 : 0;

  return {
    totalOrders,
    totalNetRevenue,
    totalInvoicedAmount,
    totalReceivedAmount,
    totalDirectCost,
    totalIndirectCost,
    totalCost,
    totalContributionMargin,
    totalOperatingResult,
    averageMarginPercent,
    lossOrdersCount: metricsList.filter((m) => m.isLoss).length,
    lowMarginOrdersCount: metricsList.filter((m) => m.isLowMargin).length,
  };
}

export function getProfitabilityAlerts(
  metricsList: OSProfitabilityMetrics[],
): OSProfitabilityMetrics[] {
  return metricsList
    .filter((m) => m.isLoss || m.isLowMargin)
    .sort((a, b) => a.operatingResult - b.operatingResult);
}
