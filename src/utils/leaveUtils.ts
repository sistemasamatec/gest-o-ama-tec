import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { LeaveRequest, ServiceSchedule, ServiceOrder } from '../types';

export interface LeaveConflict {
  type: 'leave' | 'schedule' | 'serviceOrder';
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  details?: string;
}

export interface CheckLeaveOverlapResult {
  hasConflict: boolean;
  conflicts: LeaveConflict[];
}

/**
 * Verificação de sobreposição de ausências e conflitos de agenda/ordens de serviço.
 */
export async function checkLeaveOverlap(
  employeeId: string,
  startDate: string,
  endDate: string,
  existingData?: {
    leaveRequests?: LeaveRequest[];
    schedules?: ServiceSchedule[];
    serviceOrders?: ServiceOrder[];
  }
): Promise<CheckLeaveOverlapResult> {
  const conflicts: LeaveConflict[] = [];

  const targetStart = new Date(startDate).getTime();
  const targetEnd = new Date(endDate).getTime();

  if (isNaN(targetStart) || isNaN(targetEnd)) {
    return { hasConflict: false, conflicts: [] };
  }

  // 1. Leave Requests
  let leaves: LeaveRequest[] = existingData?.leaveRequests || [];
  if (!existingData?.leaveRequests) {
    try {
      const q = query(
        collection(db, 'leaveRequests'),
        where('employeeId', '==', employeeId)
      );
      const snap = await getDocs(q);
      leaves = snap.docs.map((d) => ({ id: d.id, ...d.data() } as LeaveRequest));
    } catch (err) {
      console.warn('Erro ao consultar leaveRequests para overlap:', err);
    }
  }

  leaves.forEach((l) => {
    if (l.status === 'rejected') return;
    const lStart = new Date(l.startDate).getTime();
    const lEnd = new Date(l.endDate).getTime();
    if (isNaN(lStart) || isNaN(lEnd)) return;

    // Check intersection: startA <= endB && endA >= startB
    if (lStart <= targetEnd && lEnd >= targetStart) {
      conflicts.push({
        type: 'leave',
        id: l.id,
        title: `Ausência existente (${l.type === 'vacation' ? 'Férias' : l.type})`,
        startDate: l.startDate,
        endDate: l.endDate,
        details: `Estado: ${l.status === 'approved' ? 'Aprovado' : 'Pendente'}`
      });
    }
  });

  // 2. Schedules (Agendamentos)
  let schedules: ServiceSchedule[] = existingData?.schedules || [];
  if (!existingData?.schedules) {
    try {
      const q = query(
        collection(db, 'schedules'),
        where('technicianId', '==', employeeId)
      );
      const snap = await getDocs(q);
      schedules = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ServiceSchedule));
    } catch (err) {
      console.warn('Erro ao consultar schedules para overlap:', err);
    }
  }

  schedules.forEach((s) => {
    if (s.status === 'cancelled') return;
    const sStart = new Date(s.scheduledDate).getTime();
    const sEnd = s.endDate ? new Date(s.endDate).getTime() : sStart + 2 * 60 * 60 * 1000;
    if (isNaN(sStart)) return;

    if (sStart <= targetEnd && sEnd >= targetStart) {
      conflicts.push({
        type: 'schedule',
        id: s.id,
        title: `Agendamento: ${s.clientName || 'Cliente'} (${s.device || 'Serviço'})`,
        startDate: s.scheduledDate,
        endDate: s.endDate || s.scheduledDate,
        details: `Estado: ${s.status}`
      });
    }
  });

  // 3. Service Orders (Ordens de Serviço)
  let serviceOrders: ServiceOrder[] = existingData?.serviceOrders || [];
  if (!existingData?.serviceOrders) {
    try {
      const q = query(
        collection(db, 'serviceOrders')
      );
      const snap = await getDocs(q);
      serviceOrders = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as ServiceOrder))
        .filter((so) => so.technician === employeeId || so.secondaryTechnician === employeeId || so.team?.some(t => t.id === employeeId));
    } catch (err) {
      console.warn('Erro ao consultar serviceOrders para overlap:', err);
    }
  } else {
    serviceOrders = serviceOrders.filter((so) => so.technician === employeeId || so.secondaryTechnician === employeeId || so.team?.some(t => t.id === employeeId));
  }

  serviceOrders.forEach((so) => {
    if (so.status === 'entrega' || so.status === 'concluido' || so.status === 'irreparavel' || so.status === 'sem_reparacao') return;
    const soStart = so.createdAt ? new Date(so.createdAt).getTime() : targetStart;
    const soEnd = soStart + 24 * 60 * 60 * 1000;

    if (soStart <= targetEnd && soEnd >= targetStart) {
      conflicts.push({
        type: 'serviceOrder',
        id: so.id,
        title: `OS #${so.osNumber || so.id}: ${so.clientName || 'Cliente'}`,
        startDate: so.createdAt ? (typeof so.createdAt === "string" ? so.createdAt : String(so.createdAt)).substring(0, 10) : startDate,
        endDate: so.createdAt ? (typeof so.createdAt === "string" ? so.createdAt : String(so.createdAt)).substring(0, 10) : endDate,
        details: `Estado: ${so.status}`
      });
    }
  });

  return {
    hasConflict: conflicts.length > 0,
    conflicts
  };
}
