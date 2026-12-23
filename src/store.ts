import { create } from 'zustand';
import { PagedKey, PagedMeta, STORE_FIELD, mergeById } from './lib/pagedLists';
import { 
  Branch, 
  StockTransfer, 
  Client, 
  ServiceSchedule, 
  StockItem, 
  ServiceOrder, 
  Transaction, 
  Equipment, 
  Invoice, 
  TechnicalReport, 
  Employee, 
  Payroll, 
  Attendance, 
  OnlinePurchase, 
  AppUser, 
  Supplier, 
  PurchaseOrder, 
  AuditLog, 
  LeaveRequest, 
  PerformanceReview, 
  Candidate, 
  NotificationConfig, 
  CompanyInfo, 
  Lead, 
  POSShift, 
  StockMovement, 
  OfficialDocument, 
  Booking,
  InventoryItem,
  ToolAssignment,
  InventoryMovement,
  ItemMaintenanceRecord,
  PhysicalInventorySession
} from './types';

export interface AppState {
  activeBranchId: string | null;
  setActiveBranchId: (id: string | null) => void;
  
  branches: Branch[];
  setBranches: (branches: Branch[]) => void;
  branchesLoaded: boolean;
  setBranchesLoaded: (loaded: boolean) => void;
  
  leads: Lead[];
  setLeads: (leads: Lead[]) => void;
  
  stockTransfers: StockTransfer[];
  setStockTransfers: (transfers: StockTransfer[]) => void;
  
  clients: Client[];
  setClients: (clients: Client[]) => void;
  
  serviceSchedules: ServiceSchedule[];
  setServiceSchedules: (schedules: ServiceSchedule[]) => void;
  
  stock: StockItem[];
  setStock: (stock: StockItem[]) => void;
  
  stockMovements: StockMovement[];
  setStockMovements: (movements: StockMovement[]) => void;

  inventoryItems: InventoryItem[];
  setInventoryItems: (items: InventoryItem[]) => void;

  toolAssignments: ToolAssignment[];
  setToolAssignments: (assignments: ToolAssignment[]) => void;

  inventoryMovements: InventoryMovement[];
  setInventoryMovements: (movements: InventoryMovement[]) => void;

  itemMaintenances: ItemMaintenanceRecord[];
  setItemMaintenances: (maintenances: ItemMaintenanceRecord[]) => void;

  physicalInventorySessions: PhysicalInventorySession[];
  setPhysicalInventorySessions: (sessions: PhysicalInventorySession[]) => void;
  
  orders: ServiceOrder[];
  setOrders: (orders: ServiceOrder[]) => void;
  
  transactions: Transaction[];
  setTransactions: (transactions: Transaction[]) => void;
  
  equipment: Equipment[];
  setEquipment: (equipment: Equipment[]) => void;
  
  invoices: Invoice[];
  setInvoices: (invoices: Invoice[]) => void;

  // "Carregar mais": páginas extra, para além do limite em tempo real
  pagedBase: Partial<Record<PagedKey, any[]>>;
  pagedExtra: Partial<Record<PagedKey, any[]>>;
  pagedMeta: Partial<Record<PagedKey, PagedMeta>>;
  addPagedExtra: (key: PagedKey, items: any[]) => void;
  setPagedMeta: (key: PagedKey, patch: Partial<PagedMeta>) => void;
  
  reports: TechnicalReport[];
  setReports: (reports: TechnicalReport[]) => void;
  
  employees: Employee[];
  setEmployees: (employees: Employee[]) => void;
  
  payrolls: Payroll[];
  setPayrolls: (payrolls: Payroll[]) => void;
  
  attendance: Attendance[];
  setAttendance: (attendance: Attendance[]) => void;
  
  onlinePurchases: OnlinePurchase[];
  setOnlinePurchases: (purchases: OnlinePurchase[]) => void;
  
  users: AppUser[];
  setUsers: (users: AppUser[]) => void;
  
  suppliers: Supplier[];
  setSuppliers: (suppliers: Supplier[]) => void;
  
  purchaseOrders: PurchaseOrder[];
  setPurchaseOrders: (orders: PurchaseOrder[]) => void;
  
  auditLogs: AuditLog[];
  setAuditLogs: (logs: AuditLog[]) => void;
  
  leaveRequests: LeaveRequest[];
  setLeaveRequests: (requests: LeaveRequest[]) => void;
  
  performanceReviews: PerformanceReview[];
  setPerformanceReviews: (reviews: PerformanceReview[]) => void;
  
  candidates: Candidate[];
  setCandidates: (candidates: Candidate[]) => void;
  
  notificationConfigs: NotificationConfig[];
  setNotificationConfigs: (configs: NotificationConfig[]) => void;
  
  posShifts: POSShift[];
  setPosShifts: (shifts: POSShift[]) => void;
  
  officialDocuments: OfficialDocument[];
  setOfficialDocuments: (docs: OfficialDocument[]) => void;

  bookings: Booking[];
  setBookings: (bookings: Booking[]) => void;
}

export const useAppStore = create<AppState>()((set) => ({
  activeBranchId: null,
  setActiveBranchId: (activeBranchId) => {
    if (activeBranchId) {
      localStorage.setItem("amatec_active_branch_id", activeBranchId);
    } else {
      localStorage.removeItem("amatec_active_branch_id");
    }
    set({ activeBranchId });
  },
  
  branches: [],
  setBranches: (branches) => set({ branches }),
  branchesLoaded: false,
  setBranchesLoaded: (branchesLoaded) => set({ branchesLoaded }),

  leads: [],
  setLeads: (leads) => set({ leads }),
  
  stockTransfers: [],
  setStockTransfers: (stockTransfers) => set({ stockTransfers }),
  
  clients: [],
  setClients: (clients) => set({ clients }),
  
  serviceSchedules: [],
  setServiceSchedules: (serviceSchedules) => set({ serviceSchedules }),
  
  stock: [],
  setStock: (stock) => set((s) => ({ pagedBase: { ...s.pagedBase, stock: stock }, stock: mergeById(stock, s.pagedExtra.stock ?? []) })),
  
  stockMovements: [],
  setStockMovements: (stockMovements) => set({ stockMovements }),

  inventoryItems: [],
  setInventoryItems: (inventoryItems) => set({ inventoryItems }),

  toolAssignments: [],
  setToolAssignments: (toolAssignments) => set({ toolAssignments }),

  inventoryMovements: [],
  setInventoryMovements: (inventoryMovements) => set({ inventoryMovements }),

  itemMaintenances: [],
  setItemMaintenances: (itemMaintenances) => set({ itemMaintenances }),

  physicalInventorySessions: [],
  setPhysicalInventorySessions: (physicalInventorySessions) => set({ physicalInventorySessions }),
  
  orders: [],
  setOrders: (orders) => set((s) => ({ pagedBase: { ...s.pagedBase, serviceOrders: orders }, orders: mergeById(orders, s.pagedExtra.serviceOrders ?? []) })),
  
  transactions: [],
  setTransactions: (transactions) => set({ transactions }),
  
  equipment: [],
  setEquipment: (equipment) => set((s) => ({ pagedBase: { ...s.pagedBase, equipment: equipment }, equipment: mergeById(equipment, s.pagedExtra.equipment ?? []) })),
  
  invoices: [],
  pagedBase: {},
  pagedExtra: {},
  pagedMeta: {},
  addPagedExtra: (key, items) =>
    set((s) => {
      const extra = mergeById(s.pagedExtra[key] ?? [], items);
      const base = s.pagedBase[key] ?? [];
      return {
        pagedExtra: { ...s.pagedExtra, [key]: extra },
        [STORE_FIELD[key]]: mergeById(base, extra),
      } as Partial<AppState>;
    }),
  setPagedMeta: (key, patch) =>
    set((s) => ({
      pagedMeta: {
        ...s.pagedMeta,
        [key]: { loading: false, exhausted: false, ...(s.pagedMeta[key] ?? {}), ...patch },
      },
    })),
  setInvoices: (invoices) => set((s) => ({ pagedBase: { ...s.pagedBase, invoices: invoices }, invoices: mergeById(invoices, s.pagedExtra.invoices ?? []) })),
  
  reports: [],
  setReports: (reports) => set({ reports }),
  
  employees: [],
  setEmployees: (employees) => set({ employees }),
  
  payrolls: [],
  setPayrolls: (payrolls) => set({ payrolls }),
  
  attendance: [],
  setAttendance: (attendance) => set({ attendance }),
  
  onlinePurchases: [],
  setOnlinePurchases: (onlinePurchases) => set({ onlinePurchases }),
  
  users: [],
  setUsers: (users) => set({ users }),
  
  suppliers: [],
  setSuppliers: (suppliers) => set((s) => ({ pagedBase: { ...s.pagedBase, suppliers: suppliers }, suppliers: mergeById(suppliers, s.pagedExtra.suppliers ?? []) })),
  
  purchaseOrders: [],
  setPurchaseOrders: (purchaseOrders) => set((s) => ({ pagedBase: { ...s.pagedBase, purchaseOrders: purchaseOrders }, purchaseOrders: mergeById(purchaseOrders, s.pagedExtra.purchaseOrders ?? []) })),
  
  auditLogs: [],
  setAuditLogs: (auditLogs) => set({ auditLogs }),
  
  leaveRequests: [],
  setLeaveRequests: (leaveRequests) => set({ leaveRequests }),
  
  performanceReviews: [],
  setPerformanceReviews: (performanceReviews) => set({ performanceReviews }),
  
  candidates: [],
  setCandidates: (candidates) => set({ candidates }),
  
  notificationConfigs: [],
  setNotificationConfigs: (notificationConfigs) => set({ notificationConfigs }),

  posShifts: [],
  setPosShifts: (posShifts) => set({ posShifts }),
  
  officialDocuments: [],
  setOfficialDocuments: (officialDocuments) => set({ officialDocuments }),

  bookings: [],
  setBookings: (bookings) => set({ bookings })
}));
