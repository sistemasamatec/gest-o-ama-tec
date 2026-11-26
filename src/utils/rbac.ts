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
  | 'canRequestOwnLeave'
  | 'manage_internal_documents'
  | 'admin_all';

export const normalizeRole = (role?: unknown): UserRole | undefined => {
  if (typeof role !== 'string') return undefined;
  const cleaned = role.trim().toLowerCase();
  const valid: UserRole[] = ['admin', 'gerente', 'caixa', 'tecnico', 'vendedor', 'financeiro', 'rh'];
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
  const r = normalizeRole((user as any).role || (user as any).perfil || (user as any).funcao);
  if (!r) return false;
  if (r === 'admin') return true;

  switch (action) {
    case 'manage_internal_documents':
      return r === 'gerente' || r === 'rh';
    case 'canRequestOwnLeave':
      return r === 'tecnico' || r === 'caixa' || r === 'vendedor' || r === 'financeiro' || r === 'rh' || r === 'gerente';
    case 'manage_team':
      return false; // apenas admin
    case 'view_dashboard':
      return r === 'gerente';
    case 'manage_finance':
      return r === 'financeiro' || r === 'gerente';
    case 'manage_stock':
      // Apenas Admin, Gerente e Vendedor gerenciam stock (adicionar, editar, apagar, dar entrada/saída direta)
      return r === 'gerente' || r === 'vendedor';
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
      return r === 'tecnico' || r === 'gerente' || r === 'vendedor' || r === 'financeiro' || r === 'rh' || r === 'caixa';
    case 'manage_schedules':
      return r === 'tecnico' || r === 'gerente' || r === 'vendedor' || r === 'financeiro' || r === 'rh' || r === 'caixa';
    case 'admin_all':
      return false;
    default:
      return false;
  }
};
