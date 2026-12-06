import {
  addDoc,
  collection,
  doc,
  runTransaction,
  updateDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import type {
  ServiceOrder,
  StockConditionClass,
  StockItem,
  StockRequisition,
} from "../types";
import {
  calculateOSPartsAcquisitionCosts,
  sumOSCostBreakdown,
} from "../lib/osProfitability";
import {
  evaluatePartReturn,
  resolveStockCondition,
  validateStockDispatch,
} from "../lib/stockIntelligence";

export async function createStockRequisition(input: {
  serviceOrderId: string;
  osNumber?: string;
  part: StockItem;
  quantityRequested: number;
  requestedByUid: string;
  requestedByName: string;
  notes?: string;
  branchId?: string | null;
}): Promise<string> {
  const now = new Date().toISOString();
  const reqNumber = `REQ-${now.slice(0, 10).replace(/-/g, "")}-${Math.floor(100 + Math.random() * 900)}`;
  const ref = await addDoc(collection(db, "stock_requisitions"), {
    companyId: "amatec",
    branchId: input.branchId || null,
    requisitionNumber: reqNumber,
    serviceOrderId: input.serviceOrderId,
    osNumber: input.osNumber || input.serviceOrderId,
    partId: input.part.id,
    partName: input.part.name,
    conditionClass: resolveStockCondition(input.part),
    quantityRequested: Math.max(1, Number(input.quantityRequested) || 1),
    requestedByUid: input.requestedByUid,
    requestedByName: input.requestedByName,
    status: "pending",
    notes: input.notes || "",
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}

export async function rejectStockRequisition(params: {
  requisitionId: string;
  approverUid: string;
  approverName: string;
  rejectionReason: string;
}): Promise<void> {
  const now = new Date().toISOString();
  await updateDoc(doc(db, "stock_requisitions", params.requisitionId), {
    status: "rejected",
    approvedByUid: params.approverUid,
    approvedByName: params.approverName,
    approvedAt: now,
    rejectionReason: params.rejectionReason || "Recusada pelo gestor de stock",
    updatedAt: now,
  });
}

export async function approveAndDispatchRequisition(params: {
  requisition: StockRequisition;
  approveQuantity?: number;
  allowNegativeOverride?: boolean;
  overrideReason?: string;
  approverUid: string;
  approverName: string;
}): Promise<void> {
  const {
    requisition,
    approveQuantity,
    allowNegativeOverride = false,
    overrideReason = "",
    approverUid,
    approverName,
  } = params;

  const qtyToDispatch = Math.max(
    1,
    Number(approveQuantity ?? requisition.quantityRequested) || 1,
  );

  const reqRef = doc(db, "stock_requisitions", requisition.id);
  const stockRef = doc(db, "stock", requisition.partId);
  const osRef = doc(db, "serviceOrders", requisition.serviceOrderId);
  const movementRef = doc(collection(db, "stock_movements"));

  await runTransaction(db, async (tx) => {
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists()) throw new Error("Requisição não encontrada.");
    const currentReq = reqSnap.data() as StockRequisition;
    if (currentReq.status !== "pending" && currentReq.status !== "approved") {
      throw new Error("Esta requisição já foi processada.");
    }

    const stockSnap = await tx.get(stockRef);
    if (!stockSnap.exists()) throw new Error("Peça não encontrada no stock.");
    const stockItem = { id: stockSnap.id, ...stockSnap.data() } as StockItem;

    const validation = validateStockDispatch({
      currentQuantity: stockItem.quantity,
      dispatchQuantity: qtyToDispatch,
      allowNegativeOverride,
      overrideReason,
    });
    if (!validation.ok) {
      throw new Error(validation.error || "Falha na validação de saída de stock.");
    }

    const osSnap = await tx.get(osRef);
    const now = new Date().toISOString();
    const condClass = resolveStockCondition(stockItem);
    const acqCost = Number(stockItem.purchasePrice || 0);
    const sellPrice = Number(stockItem.sellingPrice || 0);

    // 1. Update stock quantity
    tx.update(stockRef, {
      quantity: validation.newQuantity,
      lastMovementAt: now,
    });

    // 2. Log stock movement
    tx.set(movementRef, {
      id: movementRef.id,
      branchId: requisition.branchId || stockItem.branchId || null,
      itemId: stockItem.id,
      itemName: stockItem.name,
      type: "requisition",
      quantity: qtyToDispatch,
      previousQuantity: stockItem.quantity,
      newQuantity: validation.newQuantity,
      reason: `Requisição ${requisition.requisitionNumber} para OS ${requisition.osNumber || requisition.serviceOrderId}`,
      serviceOrderId: requisition.serviceOrderId,
      requisitionId: requisition.id,
      conditionClass: condClass,
      isOverride: validation.usedOverride,
      overrideReason: validation.usedOverride ? overrideReason : undefined,
      createdAt: now,
      createdBy: approverName,
    });

    // 3. Update requisition
    tx.update(reqRef, {
      status: "dispatched",
      quantityApproved: qtyToDispatch,
      approvedByUid: approverUid,
      approvedByName: approverName,
      approvedAt: now,
      dispatchedAt: now,
      unitAcquisitionCost: acqCost,
      unitSellingPrice: sellPrice,
      conditionClass: condClass,
      updatedAt: now,
    });

    // 4. Attach part & real acquisition cost to Service Order if exists
    if (osSnap.exists()) {
      const order = { id: osSnap.id, ...osSnap.data() } as ServiceOrder;
      const existingParts = order.partsUsed || [];
      const updatedPartsUsed = [
        ...existingParts,
        {
          partId: stockItem.id,
          name: stockItem.name,
          quantity: qtyToDispatch,
          price: sellPrice,
          acquisitionCost: acqCost,
          conditionClass: condClass,
          requisitionId: requisition.id,
        },
      ];
      const partsCalc = calculateOSPartsAcquisitionCosts(
        { ...order, partsUsed: updatedPartsUsed },
        [stockItem],
      );
      const updatedCostBreakdown = {
        ...(order.costBreakdown || {}),
        partsCostNew: partsCalc.partsCostNew,
        partsCostUsed: partsCalc.partsCostUsed,
        partsCostRecovered: partsCalc.partsCostRecovered,
      };
      const updatedDirectCost = sumOSCostBreakdown(
        updatedCostBreakdown,
        partsCalc,
        true,
      );

      const newTotal =
        Number(order.priceCharged || order.total || 0) + sellPrice * qtyToDispatch;

      tx.update(osRef, {
        partsUsed: updatedPartsUsed,
        costBreakdown: updatedCostBreakdown,
        cost: updatedDirectCost,
        priceCharged: newTotal,
        total: newTotal,
        updatedAt: now,
      });
    }
  });
}

export async function returnRequisitionPart(params: {
  requisition: StockRequisition;
  returnQuantity: number;
  returnCondition: StockConditionClass;
  userName: string;
  reason?: string;
}): Promise<{ restoredToStock: boolean }> {
  const { requisition, returnQuantity, returnCondition, userName, reason } = params;
  const maxReturnable =
    (requisition.quantityApproved ?? requisition.quantityRequested) -
    (requisition.quantityReturned || 0);
  const qty = Math.min(maxReturnable, Math.max(1, Number(returnQuantity) || 1));
  if (qty <= 0) throw new Error("Nenhuma quantidade disponível para devolução.");

  const reqRef = doc(db, "stock_requisitions", requisition.id);
  const stockRef = doc(db, "stock", requisition.partId);
  const movementRef = doc(collection(db, "stock_movements"));

  let restored = false;

  await runTransaction(db, async (tx) => {
    const stockSnap = await tx.get(stockRef);
    if (!stockSnap.exists()) throw new Error("Artigo de stock não encontrado.");
    const stockItem = { id: stockSnap.id, ...stockSnap.data() } as StockItem;

    const evalRes = evaluatePartReturn({
      currentQuantity: stockItem.quantity,
      returnQuantity: qty,
      returnCondition,
    });
    restored = evalRes.restoreToAvailableStock;

    const now = new Date().toISOString();
    if (evalRes.restoreToAvailableStock) {
      tx.update(stockRef, {
        quantity: evalRes.newQuantity,
        lastMovementAt: now,
      });
    }

    tx.set(movementRef, {
      id: movementRef.id,
      branchId: requisition.branchId || stockItem.branchId || null,
      itemId: stockItem.id,
      itemName: stockItem.name,
      type: evalRes.movementType,
      quantity: qty,
      previousQuantity: stockItem.quantity,
      newQuantity: evalRes.newQuantity,
      reason: `${reason || "Devolução de peça da OS"} — ${evalRes.reasonSuffix}`,
      serviceOrderId: requisition.serviceOrderId,
      requisitionId: requisition.id,
      conditionClass: returnCondition,
      createdAt: now,
      createdBy: userName,
    });

    const totalReturned = (requisition.quantityReturned || 0) + qty;
    const totalApproved = requisition.quantityApproved ?? requisition.quantityRequested;

    tx.update(reqRef, {
      quantityReturned: totalReturned,
      returnCondition,
      returnedAt: now,
      status: totalReturned >= totalApproved ? "returned" : "partially_returned",
      updatedAt: now,
    });
  });

  return { restoredToStock: restored };
}
