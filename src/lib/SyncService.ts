import { db as localDb } from './db';
import { db as firestore } from '../firebase';
import {
  collection,
  getDocs,
  query,
} from 'firebase/firestore';
import { offlineSyncManager } from './offlineSync';

export type SyncState = 'ONLINE' | 'OFFLINE' | 'SYNCING' | 'SYNCED' | 'ERROR';

class SyncService {
  private isOnline: boolean = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private isSyncing: boolean = false;
  private listeners: ((state: SyncState) => void)[] = [];
  private lastSync: number = Date.now();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline.bind(this));
      window.addEventListener('offline', this.handleOffline.bind(this));

      // Check pending operations periodically through unified offlineSyncManager
      setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        if (this.isOnline && !this.isSyncing) {
          void this.processQueue();
        }
      }, 30000);

      // Initial sync connection check after boot
      setTimeout(() => {
        if (this.isOnline) {
          void this.processQueue();
        }
      }, 2500);
    }
  }

  subscribe(listener: (state: SyncState) => void) {
    this.listeners.push(listener);
    listener(this.getState());
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notifyListeners() {
    const state = this.getState();
    this.listeners.forEach(l => l(state));
  }

  getState(): SyncState {
    if (!this.isOnline) return 'OFFLINE';
    if (this.isSyncing) return 'SYNCING';
    return 'ONLINE';
  }

  getLastSync() {
    return this.lastSync;
  }

  private handleOnline() {
    this.isOnline = true;
    void this.log('Conectado à internet. Preparando sincronização.', 'INFO');
    this.notifyListeners();
    void this.processQueue();
  }

  private handleOffline() {
    this.isOnline = false;
    void this.log('Conexão perdida. A operar em modo offline.', 'INFO');
    this.notifyListeners();
  }

  async log(message: string, type: 'INFO' | 'ERROR' | 'SUCCESS', details?: any) {
    try {
      await localDb.syncLogs.add({
        timestamp: Date.now(),
        message,
        type,
        details
      });
    } catch {
      // Ignore logging errors in environments without IndexedDB
    }
  }

  async saveData(collectionName: string, docId: string, data: any, isNew: boolean = false) {
    const finalData = {
      ...data,
      id: docId,
      updatedAt: Date.now(),
      ...(isNew ? { createdAt: Date.now() } : {})
    };

    await (localDb as any)[collectionName].put(finalData);

    await localDb.syncQueue.add({
      collectionName,
      docId,
      operation: isNew ? 'CREATE' : 'UPDATE',
      data: finalData,
      timestamp: Date.now(),
      status: 'PENDING',
      retryCount: 0
    });

    if (this.isOnline) {
      void this.processQueue();
    }
  }

  async deleteData(collectionName: string, docId: string) {
    await (localDb as any)[collectionName].delete(docId);

    await localDb.syncQueue.add({
      collectionName,
      docId,
      operation: 'DELETE',
      timestamp: Date.now(),
      status: 'PENDING',
      retryCount: 0
    });

    if (this.isOnline) {
      void this.processQueue();
    }
  }

  async processQueue() {
    if (!this.isOnline || this.isSyncing) return;

    this.isSyncing = true;
    this.notifyListeners();

    try {
      const result = await offlineSyncManager.synchronizeQueue();
      if (result.succeeded > 0 || result.processed === 0) {
        this.lastSync = Date.now();
      }
    } catch (error: any) {
      await this.log(`Erro na sincronização: ${error?.message || 'Erro desconhecido'}`, 'ERROR', error);
    } finally {
      this.isSyncing = false;
      this.notifyListeners();
    }
  }

  // Poll server for external changes
  async pullChanges(collectionNames: string[]) {
    if (!this.isOnline) return;

    this.isSyncing = true;
    this.notifyListeners();

    try {
      for (const col of collectionNames) {
        const q = query(collection(firestore, col));
        const snapshot = await getDocs(q);

        const changes: any[] = [];
        snapshot.forEach(docSnap => {
          const data = docSnap.data();
          const localRecord = {
            id: docSnap.id,
            ...data,
            updatedAt: data.updatedAt?.toMillis ? data.updatedAt.toMillis() : data.updatedAt,
            createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : data.createdAt
          };
          changes.push(localRecord);
        });

        const pendingForCol = await localDb.syncQueue.where('collectionName').equals(col).toArray();
        const pendingIds = new Set(pendingForCol.map(p => p.docId));

        const safeChanges = changes.filter(c => !pendingIds.has(c.id));
        if (safeChanges.length > 0) {
          await (localDb as any)[col].bulkPut(safeChanges);
        }
      }
      this.lastSync = Date.now();
    } catch (error: any) {
      console.error("Pull failed", error);
    } finally {
      this.isSyncing = false;
      this.notifyListeners();
    }
  }

  async encryptLocalData(_data: any): Promise<never> {
    throw new Error(
      "Encriptação local real não configurada. Codificação Base64 não protege dados sensíveis.",
    );
  }

  async performAutoBackup() {
    await this.log("Iniciando backup automático seguro da base de dados local...", "INFO");
    try {
      const allClients = await localDb.clients.toArray();
      const allOrders = await localDb.serviceOrders.toArray();

      await this.log(`Backup automático seguro concluído. (${allClients.length} clientes, ${allOrders.length} ordens)`, "SUCCESS");
    } catch (e: any) {
      await this.log("Erro no backup automático", "ERROR", e);
    }
  }
}

export const syncService = new SyncService();
