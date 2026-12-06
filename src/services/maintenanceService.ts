import {
  addDoc,
  collection,
  doc,
  runTransaction,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";
import type {
  Client,
  Equipment,
  MaintenanceContract,
  PreventiveChecklistItem,
  PreventiveMaintenanceTask,
} from "../types";
import {
  buildChecklistItems,
  buildPreventiveIdempotencyKey,
  buildPreventivePeriodKey,
  calculateNextMaintenanceDate,
} from "../lib/preventiveMaintenance";

export async function createMaintenanceContract(
  payload: Omit<MaintenanceContract, "id" | "createdAt" | "updatedAt">,
): Promise<string> {
  const now = new Date().toISOString();
  const ref = await addDoc(collection(db, "maintenance_contracts"), {
    ...payload,
    companyId: payload.companyId || "amatec",
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}

export async function updateMaintenanceContract(
  contractId: string,
  updates: Partial<MaintenanceContract>,
): Promise<void> {
  await updateDoc(doc(db, "maintenance_contracts", contractId), {
    ...updates,
    updatedAt: new Date().toISOString(),
  });
}

export async function savePlannedPreventiveTasksBatch(
  plannedTasks: Omit<PreventiveMaintenanceTask, "id" | "createdAt" | "updatedAt">[],
): Promise<number> {
  if (!plannedTasks.length) return 0;
  const now = new Date().toISOString();
  const batch = writeBatch(db);
  plannedTasks.forEach((task) => {
    const ref = doc(db, "preventive_maintenance_tasks", task.idempotencyKey);
    batch.set(
      ref,
      {
        ...task,
        companyId: task.companyId || "amatec",
        createdAt: now,
        updatedAt: now,
      },
      { merge: true },
    );
  });
  await batch.commit();
  return plannedTasks.length;
}

export interface GeneratePreventiveInterventionInput {
  contract: MaintenanceContract;
  equipment: Equipment;
  client?: Client;
  scheduledDate: string;
  existingTask?: PreventiveMaintenanceTask;
  currentUserUid?: string;
  currentUserName?: string;
}

export interface GeneratePreventiveInterventionResult {
  created: boolean;
  taskId: string;
  serviceOrderId: string;
  serviceScheduleId: string;
}

/**
 * Gera de forma estritamente idempotente uma tarefa preventiva + OS + Agendamento
 * usando a chave determinística `pm_{contractId}_{equipmentId}_{periodKey}` como ID do documento.
 */
export async function generateIdempotentPreventiveIntervention(
  input: GeneratePreventiveInterventionInput,
): Promise<GeneratePreventiveInterventionResult> {
  const { contract, equipment, client, scheduledDate, existingTask, currentUserUid, currentUserName } =
    input;
  const periodKey =
    existingTask?.periodKey || buildPreventivePeriodKey(scheduledDate, contract.frequency);
  const idempotencyKey =
    existingTask?.idempotencyKey ||
    buildPreventiveIdempotencyKey(contract.id, equipment.id, periodKey);

  const taskRef = doc(db, "preventive_maintenance_tasks", idempotencyKey);
  const equipmentRef = doc(db, "equipment", equipment.id);

  return runTransaction(db, async (tx) => {
    const taskSnap = await tx.get(taskRef);
    const existingData = taskSnap.exists() ? (taskSnap.data() as PreventiveMaintenanceTask) : null;

    if (existingData?.serviceOrderId && existingData?.serviceScheduleId) {
      return {
        created: false,
        taskId: taskSnap.id,
        serviceOrderId: existingData.serviceOrderId,
        serviceScheduleId: existingData.serviceScheduleId,
      };
    }

    const now = new Date().toISOString();
    const osRef = doc(collection(db, "serviceOrders"));
    const schedRef = doc(collection(db, "serviceSchedules"));
    const suffix = idempotencyKey.slice(-6).toUpperCase();
    const osNumber = `OS-PREV-${periodKey.replace(/-/g, "")}-${suffix}`;
    const scheduleNumber = `AG-PREV-${periodKey.replace(/-/g, "")}-${suffix}`;

    const techName =
      existingTask?.technicianName || contract.defaultTechnicianName || "Por definir";
    const techId = existingTask?.technicianId || contract.defaultTechnicianId || "";

    const checklist =
      existingData?.checklist && existingData.checklist.length > 0
        ? existingData.checklist
        : existingTask?.checklist && existingTask.checklist.length > 0
          ? existingTask.checklist
          : buildChecklistItems(contract.checklistTemplate);

    tx.set(osRef, {
      companyId: contract.companyId || "amatec",
      branchId: contract.branchId || null,
      osNumber,
      clientId: contract.clientId,
      clientName: contract.clientName || client?.name || "Cliente",
      equipmentId: equipment.id,
      equipmentName: `${equipment.brand} ${equipment.model}`.trim(),
      equipmentType: equipment.type,
      brand: equipment.brand,
      model: equipment.model,
      serialNumber: equipment.serialNumber,
      equipmentCondition: equipment.condition || "Operacional",
      reportedDefect: `Manutenção Preventiva Programada (${contract.contractNumber})`,
      technicalDiagnosis: `Ciclo preventivo ${periodKey} • SLA ${contract.slaHours || 24}h`,
      serviceCategory: "manutencao",
      partsUsed: [],
      technician: techName,
      team: techId
        ? [{ id: techId, name: techName, role: "principal", percentage: 100 }]
        : [],
      cost: 0,
      priceCharged: 0,
      status: "aberto",
      observations: `Gerado automaticamente pelo contrato ${contract.contractNumber}`,
      createdAt: now,
      updatedAt: now,
    });

    const scheduledIso = scheduledDate.includes("T")
      ? scheduledDate
      : `${scheduledDate}T09:00:00.000Z`;
    const endIso = new Date(new Date(scheduledIso).getTime() + 90 * 60 * 1000).toISOString();

    tx.set(schedRef, {
      companyId: contract.companyId || "amatec",
      branchId: contract.branchId || null,
      scheduleNumber,
      osNumber,
      clientId: contract.clientId,
      clientName: contract.clientName || client?.name || "Cliente",
      clientPhone: client?.phone || "",
      scheduledDate: scheduledIso,
      endDate: endIso,
      durationMinutes: 90,
      timezone: "Africa/Luanda",
      device: `${equipment.type} ${equipment.brand} ${equipment.model}`.trim(),
      equipmentId: equipment.id,
      equipmentType: equipment.type,
      equipmentBrand: equipment.brand,
      equipmentModel: equipment.model,
      equipmentSerial: equipment.serialNumber,
      defect: `Manutenção Preventiva (${contract.contractNumber})`,
      serviceCategory: "manutencao",
      observations: `Contrato ${contract.contractNumber} • Ciclo ${periodKey}`,
      status: "agendado",
      origin: "manual",
      technicianId: techId || undefined,
      technicianName: techName,
      serviceOrderId: osRef.id,
      serviceOrderNumber: osNumber,
      createdByUid: currentUserUid || "system",
      createdByName: currentUserName || "Sistema",
      createdAt: now,
    });

    tx.set(
      taskRef,
      {
        companyId: contract.companyId || "amatec",
        branchId: contract.branchId || null,
        idempotencyKey,
        contractId: contract.id,
        contractNumber: contract.contractNumber,
        clientId: contract.clientId,
        clientName: contract.clientName,
        equipmentId: equipment.id,
        equipmentName: `${equipment.brand} ${equipment.model}`.trim() || equipment.type,
        equipmentType: equipment.type,
        serialNumber: equipment.serialNumber,
        scheduledDate: scheduledDate.slice(0, 10),
        periodKey,
        status: existingData?.status || "scheduled",
        checklist,
        technicianId: techId || undefined,
        technicianName: techName,
        serviceOrderId: osRef.id,
        serviceScheduleId: schedRef.id,
        createdAt: existingData?.createdAt || now,
        updatedAt: now,
      },
      { merge: true },
    );

    tx.set(
      equipmentRef,
      {
        preventiveMaintenanceEnabled: true,
        nextMaintenanceDate: scheduledDate.slice(0, 10),
      },
      { merge: true },
    );

    return {
      created: true,
      taskId: idempotencyKey,
      serviceOrderId: osRef.id,
      serviceScheduleId: schedRef.id,
    };
  });
}

export async function completePreventiveTask(params: {
  task: PreventiveMaintenanceTask;
  contract?: MaintenanceContract;
  checklist: PreventiveChecklistItem[];
  partsReplaced: { partId?: string; name: string; quantity: number; cost?: number }[];
  postMaintenanceTests: string;
  technicalNotes: string;
  cost: number;
}): Promise<void> {
  const { task, contract, checklist, partsReplaced, postMaintenanceTests, technicalNotes, cost } =
    params;
  const nowIso = new Date().toISOString();
  const todayIso = nowIso.slice(0, 10);
  const nextDate = calculateNextMaintenanceDate(
    todayIso,
    contract?.frequency || "quarterly",
    contract?.customIntervalDays,
  );

  await runTransaction(db, async (tx) => {
    tx.update(doc(db, "preventive_maintenance_tasks", task.id), {
      status: "completed",
      checklist,
      partsReplaced,
      postMaintenanceTests,
      technicalNotes,
      cost: Number(cost) || 0,
      completedAt: nowIso,
      updatedAt: nowIso,
    });

    if (task.equipmentId) {
      tx.set(
        doc(db, "equipment", task.equipmentId),
        {
          preventiveMaintenanceEnabled: true,
          lastMaintenanceDate: todayIso,
          nextMaintenanceDate: nextDate,
        },
        { merge: true },
      );
    }

    if (task.serviceOrderId) {
      tx.set(
        doc(db, "serviceOrders", task.serviceOrderId),
        {
          solution: `Preventiva concluída. Testes: ${postMaintenanceTests || "OK"}. ${technicalNotes || ""}`.trim(),
          qcPassed: true,
          cost: Number(cost) || 0,
          updatedAt: nowIso,
        },
        { merge: true },
      );
    }
  });
}
