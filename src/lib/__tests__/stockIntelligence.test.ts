import { describe, expect, it } from "vitest";
import {
  analyzeStockIntelligence,
  checkPartCompatibility,
  evaluatePartReturn,
  resolveStockCondition,
  validateStockDispatch,
} from "../stockIntelligence";
import type {
  Equipment,
  PhysicalInventorySession,
  ServiceOrder,
  StockItem,
  StockMovement,
} from "../../types";

const baseItem = (overrides: Partial<StockItem> = {}): StockItem => ({
  id: "stk-1",
  name: "Placa Fonte Universal",
  brand: "Samsung",
  model: "BN44-00807",
  referenceCode: "BN44-00807A",
  type: "Fonte",
  itemType: "part",
  conditionClass: "novo",
  quantity: 10,
  minQuantity: 3,
  maxQuantity: 15,
  purchasePrice: 12000,
  sellingPrice: 22000,
  location: "Prateleira A1",
  ...overrides,
});

describe("stockIntelligence — Pilar 3", () => {
  it("resolves stock condition defaults and blocks negative stock without audited override", () => {
    expect(resolveStockCondition({ itemType: "part" })).toBe("novo");
    expect(resolveStockCondition({ itemType: "scrap" })).toBe("recuperado");
    expect(resolveStockCondition({ itemType: "part", conditionClass: "recondicionado" })).toBe(
      "recondicionado",
    );

    const blocked = validateStockDispatch({
      currentQuantity: 2,
      dispatchQuantity: 5,
      allowNegativeOverride: false,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toContain("Stock negativo bloqueado");

    const missingReason = validateStockDispatch({
      currentQuantity: 2,
      dispatchQuantity: 5,
      allowNegativeOverride: true,
      overrideReason: "   ",
    });
    expect(missingReason.ok).toBe(false);
    expect(missingReason.error).toContain("justificação obrigatória");

    const allowedOverride = validateStockDispatch({
      currentQuantity: 2,
      dispatchQuantity: 5,
      allowNegativeOverride: true,
      overrideReason: "Entrega urgente aguardando conferência física de lote",
    });
    expect(allowedOverride.ok).toBe(true);
    expect(allowedOverride.usedOverride).toBe(true);
    expect(allowedOverride.newQuantity).toBe(-3);
  });

  it("validates compatibility strictly by structured fields and rejects name similarity alone", () => {
    const eq: Pick<Equipment, "type" | "brand" | "model" | "serialNumber"> = {
      type: "Televisor",
      brand: "LG",
      model: "OLED55C1",
      serialNumber: "SN-LG-9921",
    };

    // Part whose name says "LG OLED55C1" but structured brand/model belong to Samsung -> MUST reject
    const misleadingNamePart = baseItem({
      name: "Placa Principal LG OLED55C1 Compatível",
      brand: "Sony",
      model: "KDL-40",
      referenceCode: "SONY-123",
      compatibleEquipments: [],
    });
    const resMisleading = checkPartCompatibility(misleadingNamePart, eq);
    expect(resMisleading.compatible).toBe(false);

    // Exact brand + model match -> MUST accept
    const exactPart = baseItem({
      brand: "LG",
      model: "OLED55C1",
    });
    expect(checkPartCompatibility(exactPart, eq)).toMatchObject({
      compatible: true,
      confidence: "exact",
    });

    // Structured rule match -> MUST accept
    const rulePart = baseItem({
      brand: "Universal",
      model: "U-900",
      compatibleEquipments: [{ equipmentType: "Televisor", brand: "LG", model: "OLED55C1" }],
    });
    expect(checkPartCompatibility(rulePart, eq).compatible).toBe(true);

    // Explicit reference code matching equipment model -> MUST accept
    const refPart = baseItem({
      brand: "Generic",
      model: "",
      referenceCode: "OLED55C1",
    });
    expect(checkPartCompatibility(refPart, eq)).toMatchObject({
      compatible: true,
      confidence: "structured",
    });
  });

  it("restores stock only when returned part condition is usable, never when damaged/inutilizado", () => {
    const usable = evaluatePartReturn({
      currentQuantity: 4,
      returnQuantity: 2,
      returnCondition: "recuperado",
    });
    expect(usable.restoreToAvailableStock).toBe(true);
    expect(usable.newQuantity).toBe(6);
    expect(usable.movementType).toBe("return");

    const damaged = evaluatePartReturn({
      currentQuantity: 4,
      returnQuantity: 1,
      returnCondition: "danificado",
    });
    expect(damaged.restoreToAvailableStock).toBe(false);
    expect(damaged.newQuantity).toBe(4);
    expect(damaged.movementType).toBe("damage_writeoff");

    const unusable = evaluatePartReturn({
      currentQuantity: 4,
      returnQuantity: 1,
      returnCondition: "inutilizado",
    });
    expect(unusable.restoreToAvailableStock).toBe(false);
    expect(unusable.newQuantity).toBe(4);
  });

  it("computes rotation, reorder suggestions, idle/obsolete alerts, discrepancies and filters simulated records", () => {
    const stock: StockItem[] = [
      baseItem({ id: "s1", name: "Termostato", quantity: 1, minQuantity: 4, maxQuantity: 10, purchasePrice: 5000 }),
      baseItem({
        id: "s2",
        name: "Capacitor Antigo",
        conditionClass: "usado",
        quantity: 6,
        minQuantity: 1,
        maxQuantity: 10,
        lastMovementAt: "2026-01-01T10:00:00Z",
      }),
      baseItem({
        id: "s3",
        name: "Display Quebrado",
        conditionClass: "danificado",
        quantity: 2,
        minQuantity: 0,
        maxQuantity: 5,
      }),
      baseItem({ id: "s-sim", name: "Fake", isSimulated: true, quantity: 99 }),
    ];

    const movements: StockMovement[] = [
      {
        id: "m1",
        itemId: "s1",
        itemName: "Termostato",
        type: "requisition",
        quantity: 8,
        previousQuantity: 9,
        newQuantity: 1,
        reason: "Requisição OS",
        createdBy: "Gestor",
        createdAt: "2026-11-20T10:00:00Z",
      },
    ];

    const orders: ServiceOrder[] = [
      {
        id: "os1",
        clientId: "c1",
        equipmentType: "Frigorífico",
        brand: "LG",
        model: "X",
        serialNumber: "SN-FRIG-01",
        equipmentCondition: "Usado",
        technician: "Carlos",
        reportedDefect: "Não gela",
        status: "concluido",
        priceCharged: 50000,
        total: 50000,
        cost: 10000,
        partsUsed: [{ partId: "s1", name: "Termostato", quantity: 2, price: 8000 }],
        createdAt: "2026-11-25T10:00:00Z",
        updatedAt: "2026-11-25T10:00:00Z",
      },
    ];

    const physicalSessions: PhysicalInventorySession[] = [
      {
        id: "aud-1",
        sessionCode: "AUD-01",
        title: "Contagem Novembro",
        totalExpectedItems: 1,
        totalFoundItems: 1,
        totalMissingItems: 0,
        totalUnregisteredItems: 0,
        hasDivergences: true,
        status: "concluido",
        startedAt: "2026-11-30T10:00:00Z",
        createdBy: "u1",
        createdByName: "Ana",
        itemsResults: [
          {
            itemId: "s2",
            itemCode: "CAP-01",
            itemName: "Capacitor Antigo",
            expectedQuantity: 6,
            foundQuantity: 4,
            difference: -2,
            status: "divergente",
          },
        ],
      },
    ];

    const summary = analyzeStockIntelligence({
      stock,
      movements,
      orders,
      physicalSessions,
      referenceDateStr: "2026-12-05",
    });

    expect(summary.totalItems).toBe(3); // excludes simulated item
    expect(summary.lowStockItems.map((i) => i.id)).toEqual(["s1"]);
    expect(summary.reorderSuggestions[0].suggestedOrderQuantity).toBe(9); // maxQuantity 10 - qty 1
    expect(summary.highRotationItems[0]).toMatchObject({ outboundCount: 10 }); // 8 mov + 2 OS
    expect(summary.noMovementItems.map((i) => i.id)).toEqual(["s2"]);
    expect(summary.obsoleteItems.map((i) => i.id).sort()).toEqual(["s2", "s3"]);
    expect(summary.inventoryDiscrepancies.length).toBe(1);
    expect(summary.inventoryDiscrepancies[0].difference).toBe(-2);
  });
});
