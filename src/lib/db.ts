import Dexie, { Table } from 'dexie';

export interface SyncQueueItem {
  id?: number;
  collectionName: string;
  docId: string;
  operation: 'CREATE' | 'UPDATE' | 'DELETE';
  data?: any;
  timestamp: number;
  status: 'PENDING' | 'SYNCING' | 'ERROR';
  error?: string;
  retryCount: number;
}

export interface SyncLogItem {
  id?: number;
  timestamp: number;
  message: string;
  type: 'INFO' | 'ERROR' | 'SUCCESS';
  details?: any;
}

export class ERZLocalDB extends Dexie {
  // Sync system
  syncQueue!: Table<SyncQueueItem, number>;
  syncLogs!: Table<SyncLogItem, number>;

  // ERP data
  clients!: Table<any, string>;
  equipment!: Table<any, string>;
  serviceOrders!: Table<any, string>;
  stock!: Table<any, string>;
  transactions!: Table<any, string>;
  invoices!: Table<any, string>;
  users!: Table<any, string>;
  employees!: Table<any, string>;
  attendance!: Table<any, string>;
  onlinePurchases!: Table<any, string>;
  suppliers!: Table<any, string>;
  purchaseOrders!: Table<any, string>;
  leaveRequests!: Table<any, string>;
  performanceReviews!: Table<any, string>;
  candidates!: Table<any, string>;
  leads!: Table<any, string>;
  serviceSchedules!: Table<any, string>;
  branches!: Table<any, string>;
  technicalReports!: Table<any, string>;
  notification_configs!: Table<any, string>;
  payrolls!: Table<any, string>;
  company_info!: Table<any, string>;

  constructor() {
    super('ERPOfflineDB');
    this.version(1).stores({
      syncQueue: '++id, collectionName, docId, operation, status, timestamp',
      syncLogs: '++id, timestamp, type',

      clients: 'id, updatedAt, createdAt',
      equipment: 'id, clientId, updatedAt',
      serviceOrders: 'id, clientId, equipmentId, status, updatedAt',
      stock: 'id, name, type, selectedBranch, updatedAt',
      transactions: 'id, date, type, category, selectedBranch, updatedAt',
      invoices: 'id, date, status, selectedBranch, updatedAt',
      users: 'id, role, status, selectedBranch, updatedAt',
      employees: 'id, role, selectedBranch, updatedAt',
      attendance: 'id, employeeId, date, selectedBranch, updatedAt',
      onlinePurchases: 'id, date, status, selectedBranch, updatedAt',
      suppliers: 'id, category, selectedBranch, updatedAt',
      purchaseOrders: 'id, date, status, selectedBranch, updatedAt',
      leaveRequests: 'id, employeeId, selectedBranch, updatedAt',
      performanceReviews: 'id, employeeId, selectedBranch, updatedAt',
      candidates: 'id, status, selectedBranch, updatedAt',
      leads: 'id, status, selectedBranch, updatedAt',
      serviceSchedules: 'id, clientId, selectedBranch, updatedAt',
      branches: 'id, updatedAt',
      technicalReports: 'id, orderId, selectedBranch, updatedAt',
      notification_configs: 'id, type, selectedBranch, updatedAt',
      payrolls: 'id, employeeId, month, year, selectedBranch, updatedAt',
      company_info: 'id, updatedAt'
    });
  }
}

export const db = new ERZLocalDB();
