import { 
  doc, 
  collection, 
  runTransaction, 
  getDoc, 
  Firestore 
} from "firebase/firestore";
import { db } from "../firebase";
import { Booking, ServiceSchedule } from "../types";

export interface OperatorContext {
  uid: string;
  role: string;
  companyId: string;
  branchId?: string | null;
  displayName?: string;
}

export interface EvolveBookingParams {
  bookingId: string;
  clientId: string;
  scheduledDate: string; // ISO 8601 (e.g. 2026-10-15T09:00:00+01:00 or Z)
  endDate?: string;      // ISO 8601
  technicianId?: string;
  serviceType?: string;
  observations?: string;
  branchId?: string | null;
  operator: OperatorContext;
}

export interface EvolveBookingResult {
  scheduleId: string;
  bookingId: string;
  alreadyExisted: boolean;
  status: ServiceSchedule['status'];
  createdAt: string;
}

/**
 * Validação rigorosa de formato ISO 8601 e cronologia
 */
export function validateDateRange(scheduledDate: string, endDate?: string): void {
  const startMs = Date.parse(scheduledDate);
  if (isNaN(startMs)) {
    throw new Error(`Data de agendamento inválida: '${scheduledDate}'. Formato ISO 8601 obrigatório.`);
  }

  // Verifica se o ano é razoável (evita overflow ou datas corrompidas)
  const startDateObj = new Date(startMs);
  if (startDateObj.getFullYear() < 2020 || startDateObj.getFullYear() > 2100) {
    throw new Error(`Ano da data de agendamento fora do intervalo operacional válido: ${startDateObj.getFullYear()}`);
  }

  if (endDate && endDate.trim()) {
    const endMs = Date.parse(endDate);
    if (isNaN(endMs)) {
      throw new Error(`Data final estimada inválida: '${endDate}'. Formato ISO 8601 obrigatório.`);
    }
    if (endMs <= startMs) {
      throw new Error(`Inconsistência cronológica: A data final '${endDate}' deve ser estritamente posterior à data inicial '${scheduledDate}'.`);
    }
  }
}

/**
 * Valida a autorização do operador para evoluir o booking
 */
export function validateOperatorAuthorization(operator: OperatorContext): void {
  if (!operator || !operator.uid) {
    throw new Error("Segurança AGT/ERP: Operador não autenticado. Operação abortada.");
  }

  const allowedRoles = ["admin", "gerente", "atendente", "tecnico", "gestor"];
  const role = (operator.role || "").toLowerCase();
  if (!allowedRoles.includes(role)) {
    throw new Error(`Segurança AGT/ERP: Papel '${operator.role}' não tem autorização para evoluir pedidos de agendamento.`);
  }

  if (!operator.companyId || !operator.companyId.trim()) {
    throw new Error("Segurança AGT/ERP: Identificador de empresa (companyId) do operador ausente.");
  }
}

/**
 * Converte de forma atómica, segura e idempotente um Booking (Inbox) para ServiceSchedule (Agenda Técnica).
 */
export async function evolveBookingToSchedule(
  params: EvolveBookingParams,
  firestoreDb: Firestore = db
): Promise<EvolveBookingResult> {
  const {
    bookingId,
    clientId,
    scheduledDate,
    endDate,
    technicianId,
    serviceType,
    observations = "",
    branchId,
    operator
  } = params;

  // 1. Validação de Autorização do Operador
  validateOperatorAuthorization(operator);

  // 2. Validação dos Parâmetros Obrigatórios
  if (!bookingId || !bookingId.trim()) {
    throw new Error("Erro de Validação: bookingId é obrigatório.");
  }
  if (!clientId || !clientId.trim()) {
    throw new Error("Segurança: clientId válido é obrigatório. É proibido associar agendamentos sem cliente verificado.");
  }

  // 3. Validação Cronológica e Fuso Horário
  validateDateRange(scheduledDate, endDate);

  const bookingRef = doc(firestoreDb, "bookings", bookingId);

  // 4. Verificação de Pré-Existência / Idempotência Fora da Transação
  const preSnap = await getDoc(bookingRef);
  if (!preSnap.exists()) {
    throw new Error(`Erro: Pedido de agendamento '${bookingId}' não existe no sistema.`);
  }
  const preData = preSnap.data() as Booking & { companyId?: string };

  // Validação de isolamento da empresa (Tenant)
  const bookingCompany = preData.companyId || "amatec";
  if (operator.companyId !== "amatec" && operator.companyId !== bookingCompany) {
    throw new Error(`Segurança Tenant: Operador da empresa '${operator.companyId}' não pode processar pedidos da empresa '${bookingCompany}'.`);
  }

  // Se o booking já possui convertedScheduleId, verificar se o agendamento realmente existe no Firestore
  if (preData.convertedScheduleId) {
    const existingScheduleRef = doc(firestoreDb, "serviceSchedules", preData.convertedScheduleId);
    const existingScheduleSnap = await getDoc(existingScheduleRef);

    if (existingScheduleSnap.exists()) {
      // Idempotência genuína: agendamento já existe e corresponde ao booking
      const schedData = existingScheduleSnap.data() as ServiceSchedule;
      return {
        scheduleId: preData.convertedScheduleId,
        bookingId: bookingId,
        alreadyExisted: true,
        status: schedData.status || "pending",
        createdAt: schedData.createdAt || new Date().toISOString(),
      };
    } else {
      // Inconsistência de referência: booking aponta para schedule que não existe
      console.error(`[Inconsistência Crítica] Booking ${bookingId} possui convertedScheduleId=${preData.convertedScheduleId}, mas o documento não existe em serviceSchedules.`);
      throw new Error(`INCONSISTENT_CONVERSION_REFERENCE: O pedido ${bookingId} aponta para o agendamento ${preData.convertedScheduleId}, mas este documento não foi encontrado.`);
    }
  }

  // Validação do estado de origem
  const currentStatus = (preData.status || "").toLowerCase();
  if (currentStatus !== "pendente" && currentStatus !== "pending") {
    throw new Error(`Transição de Estado Inválida: Não é permitido converter pedidos no estado '${preData.status}'. Apenas pedidos no estado 'pendente' podem ser evoluídos.`);
  }

  // 5. Execução Atómica com runTransaction
  const newScheduleRef = doc(collection(firestoreDb, "serviceSchedules"));
  const auditLogRef = doc(collection(firestoreDb, "audit_logs"));
  const nowIso = new Date().toISOString();

  const finalBranchId = branchId !== undefined ? branchId : (preData.branchId || operator.branchId || null);

  const result = await runTransaction(firestoreDb, async (transaction) => {
    // Re-leitura dentro da transação para bloqueio e consistência estrita sob concorrência
    const txBookingSnap = await transaction.get(bookingRef);
    if (!txBookingSnap.exists()) {
      throw new Error(`Erro: Pedido '${bookingId}' não encontrado durante a transação.`);
    }
    const txData = txBookingSnap.data() as Booking & { companyId?: string };

    if (txData.convertedScheduleId) {
      // Concorrência: outra thread completou a conversão milissegundos antes
      return {
        scheduleId: txData.convertedScheduleId,
        bookingId,
        alreadyExisted: true,
        status: "pending" as const,
        createdAt: nowIso,
      };
    }

    const txStatus = (txData.status || "").toLowerCase();
    if (txStatus !== "pendente" && txStatus !== "pending") {
      throw new Error(`Transição Concorrente Inválida: O pedido '${bookingId}' foi alterado para '${txData.status}' por outro operador.`);
    }

    // 6. Preparação dos campos limpos (sem valores undefined que o Firestore rejeita)
    const effectiveService = serviceType || txData.serviceType || "Reparação";
    const effectiveDevice = txData.deviceModel 
      ? `${txData.deviceBrand || ""} ${txData.deviceModel}`.trim()
      : (txData.deviceType || "Equipamento");
    const effectiveDefect = txData.deviceProblem || txData.description || "Diagnóstico geral";
    const effectiveClientPhone = txData.clientPhone || txData.clientWhatsapp || "";
    const effectiveLocation = txData.address || (txData.locationType === "workshop" ? "Oficina" : "Domicílio");

    const mergedObs = [
      observations.trim(),
      txData.description ? `[Observações da Solicitação]: ${txData.description}` : ""
    ].filter(Boolean).join("\n");

    const scheduleData: Record<string, any> = {
      clientId,
      clientName: txData.clientName || "Cliente",
      clientPhone: effectiveClientPhone,
      scheduledDate,
      device: effectiveDevice,
      defect: effectiveDefect,
      observations: mergedObs,
      status: "pending", // Estado inicial seguro (aguarda Fase C de validação de agenda)
      createdAt: nowIso,
      updatedAt: nowIso,
      serviceType: effectiveService,
      location: effectiveLocation,
      companyId: bookingCompany,
      branchId: finalBranchId,
      originBookingId: bookingId,
      technicianAssignmentStatus: technicianId ? "provisional" : "provisional",
    };

    if (endDate && endDate.trim()) {
      scheduleData.endDate = endDate.trim();
    }
    if (technicianId && technicianId.trim()) {
      scheduleData.technicianId = technicianId.trim();
    }

    // 7. Gravação Atómica: Criação do Agendamento
    transaction.set(newScheduleRef, scheduleData);

    // 8. Gravação Atómica: Atualização do Booking
    transaction.update(bookingRef, {
      status: "em_andamento", // Transita para estado intermédio compatível
      convertedScheduleId: newScheduleRef.id,
      updatedAt: nowIso,
    });

    // 9. Gravação Atómica: Registo em audit_logs
    const auditData = {
      action: "EVOLVE_TO_SCHEDULE",
      module: "bookings",
      userId: operator.uid,
      userName: operator.displayName || operator.uid,
      companyId: bookingCompany,
      branchId: finalBranchId,
      details: {
        bookingId,
        scheduleId: newScheduleRef.id,
        clientId,
        scheduledDate,
        technicianId: technicianId || null,
        initialStatus: "pending",
      },
      createdAt: nowIso,
    };
    transaction.set(auditLogRef, auditData);

    return {
      scheduleId: newScheduleRef.id,
      bookingId,
      alreadyExisted: false,
      status: "pending" as const,
      createdAt: nowIso,
    };
  });

  return result;
}
