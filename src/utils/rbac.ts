import { AppUser, UserRole } from '../types';

export type Action = 
  | 'manage_team'
  | 'manage_finance'
  | 'manage_stock'
  | 'view_stock'
  | 'manage_patrimonio'
  | 'view_patrimonio'
  | 'request_material'
  | 'physical_inventory'
  | 'view_dashboard'
  | 'repair_equipment'
  | 'manage_invoices'
  | 'view_clients_readonly'
  | 'manage_schedules'
  | 'view_schedules'
  | 'create_schedule'
  | 'edit_schedule'
  | 'assign_schedule_technician'
  | 'cancel_schedule'
  | 'convert_schedule_to_os'
  | 'set_urgent_schedule_priority'
  | 'manage_schedule_config'
  | 'update_own_schedule_status'
  | 'view_hr'
  | 'canRequestOwnLeave'
  | 'manage_internal_documents'
  | 'view_os_profitability'
  | 'manage_os_costs'
  | 'view_maintenance'
  | 'manage_maintenance'
  | 'approve_stock_requisition'
  | 'override_negative_stock'
  | 'manage_budgets'
  | 'approve_expenses'
  | 'view_technician_productivity'
  | 'manage_commissions'
  | 'view_recruitment'
  | 'manage_jobs'
  | 'approve_jobs'
  | 'manage_candidates'
  | 'view_candidates_full'
  | 'move_recruitment_pipeline'
  | 'conduct_interviews'
  | 'manage_technical_tests'
  | 'manage_internships'
  | 'manage_recruitment_campaigns'
  | 'convert_candidate_to_employee'
  | 'export_recruitment_data'
  | 'manage_recruitment_settings'
  | 'admin_all';

export const normalizeRole = (role?: unknown): UserRole | undefined => {
  if (typeof role !== 'string') return undefined;
  const cleaned = role
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const valid: UserRole[] = [
    'admin',
    'gerente',
    'caixa',
    'tecnico',
    'vendedor',
    'financeiro',
    'rh',
    'atendente',
    'gestor',
    'pending',
  ];
  return valid.includes(cleaned as UserRole) ? (cleaned as UserRole) : undefined;
};

export const canManageInternalDocuments = (role?: UserRole | string): boolean => {
  const r = normalizeRole(role);
  return r === 'admin' || r === 'gerente' || r === 'rh';
};

/**
 * Verifica se o utilizador pode emitir faturas normais (FT, FR, Pro forma)
 */
export const canCreateInvoices = (role?: UserRole | string): boolean => {
  const r = normalizeRole(role);
  return r === 'admin' || r === 'gerente' || r === 'caixa';
};

/**
 * Verifica se o utilizador pode autorizar e emitir Notas de Crédito / Débito (retificações)
 */
export const canIssueCreditNotes = (role?: UserRole | string): boolean => {
  const r = normalizeRole(role);
  return r === 'admin' || r === 'gerente';
};

export const hasPermission = (user: AppUser | null, action: Action): boolean => {
  if (!user) return false;
  const r = normalizeRole((user as any).role || (user as any).perfil || (user as any).funcao || (user as any).profile);
  if (!r || r === 'pending') return false;
  if (r === 'admin') return true;

  switch (action) {
    case 'manage_internal_documents':
      return r === 'gerente' || r === 'rh';
    case 'canRequestOwnLeave':
      return r === 'tecnico' || r === 'caixa' || r === 'vendedor' || r === 'financeiro' || r === 'rh' || r === 'gerente' || r === 'atendente' || r === 'gestor';
    case 'manage_team':
      return false; // apenas admin
    case 'view_dashboard':
      return r === 'gerente' || r === 'gestor';
    case 'view_hr':
      return r === 'gerente' || r === 'rh' || r === 'gestor';
    case 'view_recruitment':
      return r === 'gerente' || r === 'rh' || r === 'gestor';
    case 'manage_jobs':
    case 'manage_candidates':
    case 'view_candidates_full':
    case 'move_recruitment_pipeline':
    case 'manage_internships':
    case 'manage_recruitment_campaigns':
      return r === 'gerente' || r === 'rh' || r === 'gestor';
    case 'approve_jobs':
    case 'convert_candidate_to_employee':
    case 'export_recruitment_data':
    case 'manage_recruitment_settings':
      return r === 'gerente' || r === 'rh';
    case 'conduct_interviews':
    case 'manage_technical_tests':
      // Técnicos seniores / chefes de área podem avaliar quando convidados/atribuídos
      return r === 'gerente' || r === 'rh' || r === 'gestor' || r === 'tecnico' || r === 'financeiro' || r === 'vendedor';
    case 'manage_finance':
      return r === 'financeiro' || r === 'gerente';
    case 'view_os_profitability':
      return r === 'financeiro' || r === 'gerente' || r === 'gestor';
    case 'manage_os_costs':
      return r === 'financeiro' || r === 'gerente';
    case 'manage_budgets':
    case 'approve_expenses':
      return r === 'financeiro' || r === 'gerente';
    case 'view_technician_productivity':
      return r === 'gerente' || r === 'gestor' || r === 'rh' || r === 'financeiro' || r === 'tecnico';
    case 'manage_commissions':
      return r === 'gerente' || r === 'rh' || r === 'financeiro';
    case 'view_maintenance':
      return r === 'gerente' || r === 'gestor' || r === 'tecnico';
    case 'manage_maintenance':
      return r === 'gerente' || r === 'gestor';
    case 'manage_stock':
      // Apenas Admin, Gerente e Vendedor gerenciam stock (adicionar, editar, apagar, dar entrada/saída direta)
      return r === 'gerente' || r === 'vendedor';
    case 'approve_stock_requisition':
      return r === 'gerente' || r === 'vendedor' || r === 'gestor';
    case 'override_negative_stock':
      return r === 'gerente';
    case 'view_stock':
      return true; // Técnico e Caixa podem consultar stock e produtos
    case 'manage_patrimonio':
      // Técnico NÃO pode criar, editar ou eliminar património
      return r === 'gerente';
    case 'view_patrimonio':
      return true; // Técnico pode consultar património atribuído
    case 'request_material':
      return r === 'tecnico' || r === 'gerente' || r === 'vendedor'; // Solicitar material ao armazém
    case 'physical_inventory':
      return r === 'tecnico' || r === 'gerente'; // Realizar inventário físico
    case 'manage_invoices':
      return r === 'financeiro' || r === 'gerente' || r === 'vendedor' || r === 'caixa';
    case 'repair_equipment':
      return r === 'tecnico' || r === 'gerente';
    case 'view_clients_readonly':
      return r === 'tecnico' || r === 'gerente' || r === 'vendedor' || r === 'financeiro' || r === 'rh' || r === 'caixa' || r === 'atendente' || r === 'gestor';
    case 'manage_schedules':
      return r === 'tecnico' || r === 'gerente' || r === 'vendedor' || r === 'financeiro' || r === 'rh' || r === 'caixa' || r === 'atendente' || r === 'gestor';
    case 'view_schedules':
      return r === 'tecnico' || r === 'gerente' || r === 'vendedor' || r === 'financeiro' || r === 'rh' || r === 'caixa' || r === 'atendente' || r === 'gestor';
    case 'create_schedule':
    case 'edit_schedule':
    case 'assign_schedule_technician':
    case 'cancel_schedule':
    case 'convert_schedule_to_os':
      return r === 'gerente' || r === 'vendedor' || r === 'caixa' || r === 'atendente' || r === 'gestor';
    case 'set_urgent_schedule_priority':
    case 'manage_schedule_config':
      return r === 'gerente' || r === 'gestor';
    case 'update_own_schedule_status':
      return r === 'tecnico' || r === 'gerente' || r === 'vendedor' || r === 'caixa' || r === 'atendente' || r === 'gestor';
    case 'admin_all':
      return false;
    default:
      return false;
  }
};

export const canPerformAction = (role: UserRole | string | undefined | null, action: Action): boolean => {
  if (!role) return false;
  return hasPermission({ role } as AppUser, action);
};

export const canEvaluateAssignedInterview = (
  user: AppUser | null,
  interviewerId?: string,
): boolean => {
  if (!user) return false;
  const r = normalizeRole((user as any).role);
  if (r === 'admin' || r === 'gerente' || r === 'rh' || r === 'gestor') return true;
  const uid = (user as any).uid || user.id;
  return Boolean(uid && interviewerId && uid === interviewerId);
};

