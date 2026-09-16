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

export const canManageInternalDocuments = (role?: UserRole): boolean => {
  return role === 'admin' || role === 'gerente' || role === 'rh';
};

/**
 * Verifica se o utilizador pode emitir faturas normais (FT, FR, Pro forma)
 */
export const canCreateInvoices = (role?: UserRole): boolean => {
  return role === 'admin' || role === 'gerente' || role === 'caixa';
};

/**
 * Verifica se o utilizador pode autorizar e emitir Notas de Crédito / Débito (retificações)
 */
export const canIssueCreditNotes = (role?: UserRole): boolean => {
  return role === 'admin' || role === 'gerente';
};

export const hasPermission = (user: AppUser | null, action: Action): boolean => {
  if (!user) return false;
  if (user.role === 'admin') return true;

  switch (action) {
    case 'manage_internal_documents':
      return user.role === 'gerente' || user.role === 'rh';
    case 'canRequestOwnLeave':
      return user.role === 'tecnico' || user.role === 'caixa' || user.role === 'vendedor' || user.role === 'financeiro' || user.role === 'rh' || user.role === 'gerente';
    case 'manage_team':
      return false; // apenas admin
    case 'view_dashboard':
      return user.role === 'gerente';
    case 'manage_finance':
      return user.role === 'financeiro' || user.role === 'gerente';
    case 'manage_stock':
      // Apenas Admin, Gerente e Vendedor gerenciam stock (adicionar, editar, apagar, dar entrada/saída direta)
      return user.role === 'gerente' || user.role === 'vendedor';
    case 'view_stock':
      return true; // Técnico e Caixa podem consultar stock e produtos
    case 'manage_patrimonio':
      // Técnico NÃO pode criar, editar ou eliminar património
      return user.role === 'gerente';
    case 'view_patrimonio':
      return true; // Técnico pode consultar património atribuído
    case 'request_material':
      return user.role === 'tecnico' || user.role === 'gerente' || user.role === 'vendedor'; // Solicitar material ao armazém
    case 'physical_inventory':
      return user.role === 'tecnico' || user.role === 'gerente'; // Realizar inventário físico
    case 'manage_invoices':
      return user.role === 'financeiro' || user.role === 'gerente' || user.role === 'vendedor' || user.role === 'caixa';
    case 'repair_equipment':
      return user.role === 'tecnico' || user.role === 'gerente';
    case 'view_clients_readonly':
      return user.role === 'tecnico' || user.role === 'gerente' || user.role === 'vendedor' || user.role === 'financeiro' || user.role === 'rh' || user.role === 'caixa';
    case 'manage_schedules':
      return user.role === 'tecnico' || user.role === 'gerente' || user.role === 'vendedor' || user.role === 'financeiro' || user.role === 'rh' || user.role === 'caixa';
    case 'admin_all':
      return false;
    default:
      return false;
  }
};
