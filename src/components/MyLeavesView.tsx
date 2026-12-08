import React, { useState, useMemo, useEffect } from 'react';
import { 
  Calendar, 
  CalendarDays, 
  Plus, 
  CheckCircle, 
  XCircle, 
  Clock, 
  AlertTriangle, 
  Send, 
  User, 
  ChevronDown, 
  ChevronUp, 
  FileText,
  Palmtree,
  History,
  Check,
  X
} from 'lucide-react';
import { collection, doc } from 'firebase/firestore';
import { syncAddDoc as addDoc, syncUpdateDoc as updateDoc } from '../lib/syncOperations';
import { db } from '../firebase';
import { usePermission } from '../hooks/usePermission';
import { LeaveRequest, ServiceSchedule, ServiceOrder, LeaveNegotiationHistoryEntry, LeaveNegotiationState } from '../types';
import { checkLeaveOverlap, LeaveConflict } from '../utils/leaveUtils';

export function MyLeavesSkeleton() {
  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-200 dark:bg-slate-700 shrink-0" />
          <div className="space-y-2">
            <div className="h-6 w-56 sm:w-72 bg-slate-200 dark:bg-slate-700 rounded-xl" />
            <div className="h-3.5 w-64 sm:w-96 bg-slate-100 dark:bg-slate-700/50 rounded-md" />
          </div>
        </div>
        <div className="h-10 w-44 bg-slate-200 dark:bg-slate-700 rounded-xl shrink-0" />
      </div>

      {/* KPI Cards Skeleton (3 cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm flex items-center justify-between"
          >
            <div className="space-y-2">
              <div className="h-3 w-28 bg-slate-100 dark:bg-slate-700/60 rounded" />
              <div className="h-7 w-16 bg-slate-200 dark:bg-slate-700 rounded-lg" />
            </div>
            <div className="w-11 h-11 bg-slate-100 dark:bg-slate-700/50 rounded-xl shrink-0" />
          </div>
        ))}
      </div>

      {/* Filter Tabs Skeleton */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-700 pb-2 overflow-x-auto">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-8 w-32 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0"
          />
        ))}
      </div>

      {/* Requests List Cards Skeleton (3 items) */}
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm p-5 space-y-4"
          >
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="flex items-start gap-4 flex-1">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-700 shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-32 bg-slate-200 dark:bg-slate-700 rounded" />
                    <div className="h-5 w-20 bg-slate-100 dark:bg-slate-700/60 rounded-full" />
                  </div>
                  <div className="h-3.5 w-60 sm:w-80 bg-slate-100 dark:bg-slate-700/50 rounded" />
                  <div className="h-3 w-40 bg-slate-100 dark:bg-slate-700/40 rounded" />
                </div>
              </div>
              <div className="flex md:flex-col items-end gap-2 shrink-0">
                <div className="h-6 w-24 bg-slate-100 dark:bg-slate-700/60 rounded-full" />
                <div className="h-3 w-20 bg-slate-100 dark:bg-slate-700/40 rounded" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const AusenciasSkeleton = MyLeavesSkeleton;

interface MyLeavesViewProps {
  leaveRequests: LeaveRequest[];
  schedules?: ServiceSchedule[];
  serviceOrders?: ServiceOrder[];
  loading?: boolean;
  showToast: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function MyLeavesView({
  leaveRequests,
  schedules = [],
  serviceOrders = [],
  loading: externalLoading,
  showToast
}: MyLeavesViewProps) {
  const { user } = usePermission();
  const currentUserId = user?.uid || user?.id || '';
  const currentUserName = user?.name || user?.email || 'Funcionário';

  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData = leaveRequests && leaveRequests.length > 0;

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fast fallback: dismiss skeleton after 250ms if Firestore collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [leaveRequests]);

  // Modal & Form state
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [filterTab, setFilterTab] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  // Form inputs
  const [leaveType, setLeaveType] = useState<'vacation' | 'sick' | 'personal' | 'maternity' | 'paternity' | 'other'>('vacation');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');

  // Conflict Overlap Modal State
  const [overlapConflicts, setOverlapConflicts] = useState<LeaveConflict[] | null>(null);
  const [showOverlapModal, setShowOverlapModal] = useState(false);

  // Filter requests for current user
  const myRequests = useMemo(() => {
    const userIds = Array.from(new Set([user?.uid, user?.id].filter(Boolean) as string[]));
    return leaveRequests
      .filter((r) => userIds.includes(r.employeeId))
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }, [leaveRequests, user?.uid, user?.id]);

  const filteredRequests = useMemo(() => {
    if (filterTab === 'pending') return myRequests.filter((r) => r.status === 'pending');
    if (filterTab === 'approved') return myRequests.filter((r) => r.status === 'approved');
    if (filterTab === 'rejected') return myRequests.filter((r) => r.status === 'rejected');
    return myRequests;
  }, [myRequests, filterTab]);

  // Statistics
  const totalCount = myRequests.length;
  const pendingCount = myRequests.filter((r) => r.status === 'pending').length;
  const approvedCount = myRequests.filter((r) => r.status === 'approved').length;

  const resetForm = () => {
    setLeaveType('vacation');
    setStartDate('');
    setEndDate('');
    setReason('');
    setOverlapConflicts(null);
    setShowOverlapModal(false);
  };

  const handlePreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate) {
      showToast('Por favor, selecione as datas de início e fim.', 'warning');
      return;
    }
    if (new Date(startDate) > new Date(endDate)) {
      showToast('A data de início não pode ser posterior à data de fim.', 'warning');
      return;
    }

    // Check overlap
    const { hasConflict, conflicts } = await checkLeaveOverlap(
      currentUserId,
      startDate,
      endDate,
      { leaveRequests: myRequests, schedules, serviceOrders }
    );

    if (hasConflict) {
      setOverlapConflicts(conflicts);
      setShowOverlapModal(true);
    } else {
      await executeSubmission();
    }
  };

  const executeSubmission = async () => {
    try {
      setSubmitting(true);
      const nowIso = new Date().toISOString();

      const initialHistory: LeaveNegotiationHistoryEntry = {
        date: nowIso,
        type: 'employee_request',
        proposedStartDate: startDate,
        proposedEndDate: endDate,
        reason: reason.trim(),
        by: currentUserName,
        negotiationState: 'pedido_enviado'
      };

      const companyId = user?.companyId || 'amatec';
      const newLeavePayload = {
        employeeId: currentUserId,
        employeeUserId: currentUserId,
        userId: currentUserId,
        employeeName: currentUserName,
        companyId,
        type: leaveType,
        startDate,
        endDate,
        reason: reason.trim(),
        status: 'pending',
        createdBy: 'employee',
        negotiationState: 'pedido_enviado' as LeaveNegotiationState,
        createdAt: nowIso,
        updatedAt: nowIso,
        negotiationHistory: [initialHistory]
      };

      const docRef = await addDoc(collection(db, 'leaveRequests'), newLeavePayload);

      // Disparo de Notificação 1: Funcionário cria pedido -> notificação a roles ["admin", "gerente", "rh"]
      try {
        await addDoc(collection(db, 'notifications'), {
          title: 'Novo pedido de ausência',
          description: `${currentUserName} solicitou ausência (${getLeaveTypeLabel(leaveType)}) de ${new Date(startDate).toLocaleDateString('pt-PT')} a ${new Date(endDate).toLocaleDateString('pt-PT')}.`,
          type: 'leave_request',
          companyId,
          targetRoles: ['admin', 'gerente', 'rh'],
          employeeId: currentUserId,
          employeeName: currentUserName,
          leaveRequestId: docRef.id,
          startDate,
          endDate,
          createdAt: nowIso,
          read: false
        });
      } catch (notifErr) {
        console.warn('Pedido criado, mas falha ao enviar notificação:', notifErr);
      }

      showToast('Pedido de ausência submetido com sucesso!', 'success');
      setShowAddModal(false);
      resetForm();
    } catch (err: any) {
      console.error('Erro ao submeter ausência:', err);
      const msg = err?.code === 'permission-denied'
        ? 'Sem permissão no servidor para submeter ausência. Contacte o administrador para verificar o seu perfil.'
        : (err.message || 'Erro desconhecido');
      showToast('Erro ao submeter pedido: ' + msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Aceitar contraproposta
  const handleAcceptCounterProposal = async (req: LeaveRequest) => {
    if (!req.negotiationHistory || req.negotiationHistory.length === 0) return;
    const lastCounter = [...req.negotiationHistory]
      .reverse()
      .find((h) => h.type === 'company_counter');

    if (!lastCounter || !lastCounter.proposedStartDate || !lastCounter.proposedEndDate) {
      showToast('Dados da contraproposta inválidos.', 'error');
      return;
    }

    try {
      const nowIso = new Date().toISOString();
      const companyId = (req as any).companyId || user?.companyId || 'amatec';
      const newHistoryEntry: LeaveNegotiationHistoryEntry = {
        date: nowIso,
        type: 'aceite_funcionario',
        by: currentUserName,
        negotiationState: 'aceite_funcionario',
        proposedStartDate: lastCounter.proposedStartDate,
        proposedEndDate: lastCounter.proposedEndDate
      };

      const updatedHistory = [...(req.negotiationHistory || []), newHistoryEntry];

      await updateDoc(doc(db, 'leaveRequests', req.id), {
        status: 'approved',
        negotiationState: 'aceite_funcionario',
        startDate: lastCounter.proposedStartDate,
        endDate: lastCounter.proposedEndDate,
        negotiationHistory: updatedHistory,
        updatedAt: nowIso
      });

      // Disparo de Notificação 3: Funcionário aceita contraproposta -> targetRoles ["admin", "gerente", "rh"]
      try {
        await addDoc(collection(db, 'notifications'), {
          title: 'Contraproposta de ausência aceite',
          description: `${currentUserName} aceitou a contraproposta de ausência para as datas ${new Date(lastCounter.proposedStartDate).toLocaleDateString('pt-PT')} a ${new Date(lastCounter.proposedEndDate).toLocaleDateString('pt-PT')}.`,
          type: 'leave_response',
          companyId,
          targetRoles: ['admin', 'gerente', 'rh'],
          employeeId: currentUserId,
          leaveRequestId: req.id,
          createdAt: nowIso,
          read: false
        });
      } catch (notifErr) {
        console.warn('Contraproposta aceite, mas falha ao notificar RH:', notifErr);
      }

      showToast('Contraproposta aceite com sucesso! O seu pedido de férias foi aprovado.', 'success');
    } catch (err: any) {
      console.error('Erro ao aceitar contraproposta:', err);
      showToast('Erro ao aceitar contraproposta: ' + err.message, 'error');
    }
  };

  // Recusar contraproposta
  const handleRejectCounterProposal = async (req: LeaveRequest) => {
    try {
      const nowIso = new Date().toISOString();
      const companyId = (req as any).companyId || user?.companyId || 'amatec';
      const newHistoryEntry: LeaveNegotiationHistoryEntry = {
        date: nowIso,
        type: 'recusa',
        by: currentUserName,
        negotiationState: 'recusada'
      };

      const updatedHistory = [...(req.negotiationHistory || []), newHistoryEntry];

      await updateDoc(doc(db, 'leaveRequests', req.id), {
        status: 'rejected',
        negotiationState: 'recusada',
        negotiationHistory: updatedHistory,
        updatedAt: nowIso
      });

      // Disparo de Notificação 3: Funcionário recusa contraproposta -> targetRoles ["admin", "gerente", "rh"]
      try {
        await addDoc(collection(db, 'notifications'), {
          title: 'Contraproposta de ausência recusada',
          description: `${currentUserName} recusou a contraproposta de ausência enviada pelo RH.`,
          type: 'leave_response',
          companyId,
          targetRoles: ['admin', 'gerente', 'rh'],
          employeeId: currentUserId,
          leaveRequestId: req.id,
          createdAt: nowIso,
          read: false
        });
      } catch (notifErr) {
        console.warn('Contraproposta recusada, mas falha ao notificar RH:', notifErr);
      }

      showToast('Contraproposta recusada.', 'info');
    } catch (err: any) {
      console.error('Erro ao recusar contraproposta:', err);
      showToast('Erro ao recusar contraproposta: ' + err.message, 'error');
    }
  };

  const getLeaveTypeLabel = (type: string) => {
    switch (type) {
      case 'vacation': return 'Férias';
      case 'sick': return 'Baixa Médica / Doença';
      case 'personal': return 'Assuntos Pessoais';
      case 'maternity': return 'Licença Maternidade';
      case 'paternity': return 'Licença Paternidade';
      default: return 'Outro Motivo';
    }
  };

  const calculateDays = (start: string, end: string) => {
    const s = new Date(start).getTime();
    const e = new Date(end).getTime();
    if (isNaN(s) || isNaN(e) || e < s) return 0;
    const diff = Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1;
    return diff;
  };

  const isLoading = externalLoading !== undefined ? externalLoading : isInitialLoading;

  if (isLoading) {
    return <MyLeavesSkeleton />;
  }

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
            <Palmtree size={24} />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
              As Minhas Ausências
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              Portal Self-Service para pedido e acompanhamento de férias e licenças
            </p>
          </div>
        </div>

        <button
          onClick={() => { resetForm(); setShowAddModal(true); }}
          className="flex items-center justify-center gap-2 px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-md shadow-indigo-500/20 hover:scale-[1.02] active:scale-[0.98]"
        >
          <Plus size={16} /> Solicitar Ausência
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Total de Pedidos</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{totalCount}</p>
          </div>
          <div className="p-3 bg-slate-100 dark:bg-slate-700/50 rounded-xl text-slate-600 dark:text-slate-300">
            <FileText size={20} />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Pendentes / Em Análise</p>
            <p className="text-2xl font-black text-amber-500 mt-1">{pendingCount}</p>
          </div>
          <div className="p-3 bg-amber-50 dark:bg-amber-500/10 rounded-xl text-amber-600 dark:text-amber-400">
            <Clock size={20} />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Aprovados</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{approvedCount}</p>
          </div>
          <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 rounded-xl text-emerald-600 dark:text-emerald-400">
            <CheckCircle size={20} />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-700 pb-2 overflow-x-auto">
        {[
          { id: 'all', label: 'Todos os Pedidos' },
          { id: 'pending', label: 'Pendentes / Em Negociação' },
          { id: 'approved', label: 'Aprovados' },
          { id: 'rejected', label: 'Recusados' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterTab(tab.id as any)}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              filterTab === tab.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Requests List */}
      {filteredRequests.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 p-12 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 text-center flex flex-col items-center justify-center">
          <div className="w-16 h-16 bg-slate-50 dark:bg-slate-700/50 rounded-2xl flex items-center justify-center text-slate-400 mb-4">
            <Calendar size={32} />
          </div>
          <h3 className="font-bold text-slate-800 dark:text-slate-200">Nenhum pedido de ausência registado</h3>
          <p className="text-xs text-slate-500 mt-1">Utilize o botão acima para submeter um novo pedido de férias ou licença.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRequests.map((req) => {
            const daysCount = calculateDays(req.startDate, req.endDate);
            const isCounterProposal = req.status === 'pending' && req.negotiationState === 'contraproposta';
            const lastCounter = req.negotiationHistory
              ? [...req.negotiationHistory].reverse().find((h) => h.type === 'company_counter')
              : undefined;

            return (
              <div
                key={req.id}
                className={`bg-white dark:bg-slate-800 rounded-2xl border transition-all ${
                  isCounterProposal
                    ? 'border-indigo-400 dark:border-indigo-500 shadow-md ring-2 ring-indigo-500/20'
                    : 'border-slate-200/60 dark:border-slate-700/60 shadow-sm'
                }`}
              >
                <div className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      req.type === 'vacation'
                        ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400'
                        : req.type === 'sick'
                        ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
                        : 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400'
                    }`}>
                      <CalendarDays size={22} />
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-slate-900 dark:text-white text-base">
                          {getLeaveTypeLabel(req.type)}
                        </span>

                        {/* Status Badge */}
                        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border ${
                          req.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : req.status === 'rejected'
                            ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400'
                            : isCounterProposal
                            ? 'bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-950/60 dark:text-indigo-300 animate-pulse'
                            : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400'
                        }`}>
                          {req.status === 'approved'
                            ? 'Aprovado'
                            : req.status === 'rejected'
                            ? 'Recusado'
                            : isCounterProposal
                            ? 'Contraproposta do RH'
                            : 'Pendente'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                        <span>{new Date(req.startDate).toLocaleDateString('pt-PT')}</span>
                        <span>até</span>
                        <span>{new Date(req.endDate).toLocaleDateString('pt-PT')}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 font-extrabold text-slate-500">
                          {daysCount} {daysCount === 1 ? 'dia' : 'dias'}
                        </span>
                      </div>

                      {req.reason && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 bg-slate-50 dark:bg-slate-900/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                          <span className="font-bold">Motivo:</span> {req.reason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-start">
                    {req.negotiationHistory && req.negotiationHistory.length > 0 && (
                      <button
                        onClick={() => setExpandedHistoryId(expandedHistoryId === req.id ? null : req.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors"
                      >
                        <History size={14} />
                        <span>Histórico ({req.negotiationHistory.length})</span>
                        {expandedHistoryId === req.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Callout Box for RH Counter Proposal */}
                {isCounterProposal && lastCounter && (
                  <div className="m-4 mt-0 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 p-4 rounded-xl space-y-3">
                    <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-200 font-bold text-xs">
                      <AlertTriangle size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>O RH apresentou uma contraproposta de datas para a sua ausência:</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-white dark:bg-slate-800 p-3 rounded-lg border border-indigo-100 dark:border-indigo-900">
                      <div>
                        <span className="text-slate-400 font-medium block text-[10px] uppercase">Novas Datas Propostas</span>
                        <span className="font-extrabold text-slate-800 dark:text-slate-200">
                          {lastCounter.proposedStartDate && new Date(lastCounter.proposedStartDate).toLocaleDateString('pt-PT')} a {lastCounter.proposedEndDate && new Date(lastCounter.proposedEndDate).toLocaleDateString('pt-PT')}
                        </span>
                      </div>
                      {lastCounter.reason && (
                        <div>
                          <span className="text-slate-400 font-medium block text-[10px] uppercase">Justificação do RH</span>
                          <span className="text-slate-700 dark:text-slate-300 font-medium">{lastCounter.reason}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        onClick={() => handleRejectCounterProposal(req)}
                        className="flex items-center gap-1.5 px-4 py-2 bg-white dark:bg-slate-800 border border-red-200 dark:border-red-900 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-xl text-xs font-bold transition-all"
                      >
                        <X size={14} /> Recusar
                      </button>
                      <button
                        onClick={() => handleAcceptCounterProposal(req)}
                        className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
                      >
                        <Check size={14} /> Aceitar Novas Datas
                      </button>
                    </div>
                  </div>
                )}

                {/* Timeline / History accordion */}
                {expandedHistoryId === req.id && req.negotiationHistory && (
                  <div className="border-t border-slate-100 dark:border-slate-700/50 p-4 bg-slate-50/50 dark:bg-slate-900/30 rounded-b-2xl space-y-3">
                    <h5 className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                      <History size={12} /> Timeline de Pedido e Respostas
                    </h5>

                    <div className="relative pl-4 border-l-2 border-slate-200 dark:border-slate-700 space-y-4">
                      {req.negotiationHistory.map((hist, idx) => (
                        <div key={idx} className="relative text-xs space-y-1">
                          <div className="absolute -left-[21px] top-0.5 w-2.5 h-2.5 rounded-full bg-indigo-500 ring-4 ring-white dark:ring-slate-800" />
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-slate-800 dark:text-slate-200">
                              {hist.by}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(hist.date).toLocaleString('pt-PT')}
                            </span>
                          </div>

                          <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                            {hist.type === 'employee_request' && 'Pedido Inicial de Ausência'}
                            {hist.type === 'company_counter' && 'Contraproposta de Datas do RH'}
                            {hist.type === 'approval' && 'Aprovação do RH'}
                            {hist.type === 'rejection' && 'Rejeição do RH'}
                            {hist.type === 'aceite_funcionario' && 'Aceitação pelo Funcionário'}
                            {hist.type === 'recusa' && 'Recusa de Contraproposta'}
                          </div>

                          {hist.proposedStartDate && hist.proposedEndDate && (
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                              Datas Propostas: {new Date(hist.proposedStartDate).toLocaleDateString('pt-PT')} a {new Date(hist.proposedEndDate).toLocaleDateString('pt-PT')}
                            </p>
                          )}

                          {hist.reason && (
                            <p className="text-[11px] text-slate-500 italic bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                              "{hist.reason}"
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Solicitação de Ausência */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full border border-slate-200 dark:border-slate-700 shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-xl">
                  <Palmtree size={20} />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Solicitar Ausência / Férias</h3>
                  <p className="text-xs text-slate-500">Preencha os detalhes do seu pedido</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handlePreSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                  Tipo de Ausência
                </label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 font-medium outline-none focus:border-indigo-500"
                >
                  <option value="vacation">Férias</option>
                  <option value="sick">Baixa Médica / Doença</option>
                  <option value="personal">Assuntos Pessoais</option>
                  <option value="maternity">Licença Maternidade</option>
                  <option value="paternity">Licença Paternidade</option>
                  <option value="other">Outro Motivo</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                    Data de Início
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 font-medium outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                    Data de Fim
                  </label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 font-medium outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                  Motivo / Observações
                </label>
                <textarea
                  rows={3}
                  placeholder="Descreva brevemente o motivo do pedido..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 font-medium outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md transition-all flex items-center gap-2"
                >
                  <Send size={14} />
                  <span>{submitting ? 'A submeter...' : 'Submeter Pedido'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Aviso de Conflitos de Agendamento/Sobreposição */}
      {showOverlapModal && overlapConflicts && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full border border-amber-300 dark:border-amber-700 shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <AlertTriangle size={28} className="shrink-0" />
              <div>
                <h3 className="font-black text-slate-900 dark:text-white text-base">Aviso de Sobreposição / Conflito</h3>
                <p className="text-xs text-slate-500">Foram detetados os seguintes compromissos para o período selecionado:</p>
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-2 p-3 bg-amber-50/50 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-800/50 text-xs">
              {overlapConflicts.map((c, i) => (
                <div key={i} className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-amber-100 dark:border-amber-900/50">
                  <span className="font-extrabold text-slate-800 dark:text-slate-200 block">{c.title}</span>
                  <div className="text-[10px] text-slate-500 flex justify-between mt-0.5">
                    <span>{new Date(c.startDate).toLocaleDateString('pt-PT')} até {new Date(c.endDate).toLocaleDateString('pt-PT')}</span>
                    {c.details && <span className="font-bold text-amber-600">{c.details}</span>}
                  </div>
                </div>
              ))}
            </div>

            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Deseja confirmar e submeter o pedido de ausência mesmo com os conflitos acima indicados?
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowOverlapModal(false)}
                className="px-4 py-2.5 rounded-xl font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs"
              >
                Cancelar e Corrigir
              </button>
              <button
                onClick={() => { setShowOverlapModal(false); executeSubmission(); }}
                className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-md transition-all text-xs"
              >
                Confirmar e Submeter Mesmo Assim
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
