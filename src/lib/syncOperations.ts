import {
  updateDoc,
  deleteDoc,
  setDoc,
  doc,
  writeBatch,
  DocumentReference,
  Firestore
} from 'firebase/firestore';
import { db as localDb } from './db';
import { syncService } from './SyncService';

// Helper to sanitize any undefined values recursively to null so Firestore doesn't error
export function cleanForFirestore(obj: any): any {
  if (obj === undefined) return null;
  if (obj === null) return null;
  if (Array.isArray(obj)) return obj.map(cleanForFirestore);

  if (typeof obj === 'object') {
    if (obj instanceof Date || obj instanceof File) return obj;
    if (obj.constructor && obj.constructor.name !== 'Object' && obj.constructor.name !== 'Array') return obj;

    const result: any = {};
    for (const key of Object.keys(obj)) {
      if (obj[key] === undefined) {
        result[key] = null;
      } else {
        result[key] = cleanForFirestore(obj[key]);
      }
    }
    return result;
  }

  return obj;
}

function isOfflineOrQuotaMode(): boolean {
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const isQuotaMode = typeof localStorage !== 'undefined' && localStorage.getItem('quotaExceededMode') === 'true';
  return isOffline || isQuotaMode;
}

function extractCollectionAndDocId(docRef: DocumentReference): { collectionName: string; docId: string } {
  const pathParts = docRef.path.split('/');
  const docId = pathParts[pathParts.length - 1] || '';
  const collectionName = pathParts.slice(0, -1).join('/') || '';
  return { collectionName, docId };
}

async function safeQueueAdd(item: any): Promise<number | undefined> {
  try {
    return await localDb.syncQueue.add(item);
  } catch {
    return undefined;
  }
}

async function safeQueueBulkAdd(items: any[]): Promise<void> {
  try {
    if (items.length > 0) {
      await localDb.syncQueue.bulkAdd(items);
    }
  } catch {
    // Ignore local IndexedDB errors
  }
}

async function safeQueueDeleteByDocIds(docIds: string[]): Promise<void> {
  try {
    const validIds = docIds.filter(Boolean);
    if (validIds.length > 0) {
      await localDb.syncQueue.where('docId').anyOf(validIds).delete();
    }
  } catch {
    // Ignore local IndexedDB errors
  }
}

async function safeQueueDeleteById(queueId?: number): Promise<void> {
  try {
    if (queueId !== undefined) {
      await localDb.syncQueue.delete(queueId);
    }
  } catch {
    // Ignore local IndexedDB errors
  }
}

export function syncWriteBatch(db: Firestore) {
  const batch = writeBatch(db);
  const localOperations: any[] = [];

  return {
    set(docRef: DocumentReference, data: any, options?: any) {
      const cleanedData = cleanForFirestore(data);
      if (options) {
        batch.set(docRef, cleanedData, options);
      } else {
        batch.set(docRef, cleanedData);
      }
      const { collectionName, docId } = extractCollectionAndDocId(docRef);
      localOperations.push({
        collectionName,
        docId,
        operation: 'UPDATE',
        data: cleanedData,
        timestamp: Date.now(),
        status: isOfflineOrQuotaMode() ? 'PENDING' : 'SYNCING',
        retryCount: 0
      });
      return this;
    },
    update(docRef: DocumentReference, data: any) {
      const cleanedData = cleanForFirestore(data);
      batch.update(docRef, cleanedData);
      const { collectionName, docId } = extractCollectionAndDocId(docRef);
      localOperations.push({
        collectionName,
        docId,
        operation: 'UPDATE',
        data: cleanedData,
        timestamp: Date.now(),
        status: isOfflineOrQuotaMode() ? 'PENDING' : 'SYNCING',
        retryCount: 0
      });
      return this;
    },
    delete(docRef: DocumentReference) {
      batch.delete(docRef);
      const { collectionName, docId } = extractCollectionAndDocId(docRef);
      localOperations.push({
        collectionName,
        docId,
        operation: 'DELETE',
        timestamp: Date.now(),
        status: isOfflineOrQuotaMode() ? 'PENDING' : 'SYNCING',
        retryCount: 0
      });
      return this;
    },
    async commit() {
      await safeQueueBulkAdd(localOperations);
      const docIds = localOperations.map((o) => o.docId);

      // Fire Firestore batch write (persists immediately in persistentLocalCache)
      const commitPromise = batch.commit().then(async () => {
        await safeQueueDeleteByDocIds(docIds);
        await syncService.log(`Batch commit sucesso (${localOperations.length} ops)`, 'SUCCESS');
      });

      if (isOfflineOrQuotaMode()) {
        // Non-blocking in offline mode: UI updates immediately via local cache
        commitPromise.catch(async (error: any) => {
          await syncService.log(`Erro pendente no batch offline: ${error?.message || 'Erro'}`, 'ERROR');
        });
        return;
      }

      try {
        await commitPromise;
      } catch (error: any) {
        await syncService.log(`Erro no batch: ${error?.message || 'Erro'}`, 'ERROR');
        throw error;
      }
    }
  };
}

export async function syncAddDoc(collRef: any, data: any): Promise<DocumentReference> {
  const collectionName = (collRef as any).path;
  const cleanedData = cleanForFirestore(data);

  // Pre-generate deterministic Firestore document ID so local cache & syncQueue use the exact same docId (zero duplicates)
  const docRef = doc(collRef);
  const queueId = await safeQueueAdd({
    collectionName,
    docId: docRef.id,
    operation: 'CREATE',
    data: cleanedData,
    timestamp: Date.now(),
    status: isOfflineOrQuotaMode() ? 'PENDING' : 'SYNCING',
    retryCount: 0
  });

  const writePromise = setDoc(docRef, cleanedData).then(async () => {
    await safeQueueDeleteById(queueId);
    await syncService.log(`Inserido em ${collectionName}/${docRef.id}`, 'SUCCESS');
  });

  if (isOfflineOrQuotaMode()) {
    writePromise.catch(async (error: any) => {
      await syncService.log(`Erro pendente ao inserir em ${collectionName}: ${error?.message || 'Erro'}`, 'ERROR');
    });
    return docRef;
  }

  try {
    await writePromise;
    return docRef;
  } catch (error: any) {
    await syncService.log(`Erro ao inserir em ${collectionName}: ${error?.message || 'Erro'}`, 'ERROR');
    throw error;
  }
}

export async function syncUpdateDoc(docRef: DocumentReference, data: any): Promise<void> {
  const { collectionName, docId } = extractCollectionAndDocId(docRef);
  const cleanedData = cleanForFirestore(data);

  const queueId = await safeQueueAdd({
    collectionName,
    docId,
    operation: 'UPDATE',
    data: cleanedData,
    timestamp: Date.now(),
    status: isOfflineOrQuotaMode() ? 'PENDING' : 'SYNCING',
    retryCount: 0
  });

  const writePromise = updateDoc(docRef, cleanedData).then(async () => {
    await safeQueueDeleteById(queueId);
    await syncService.log(`Atualizado ${collectionName}/${docId}`, 'SUCCESS');
  });

  if (isOfflineOrQuotaMode()) {
    writePromise.catch(async (error: any) => {
      await syncService.log(`Erro pendente ao atualizar ${collectionName}/${docId}: ${error?.message || 'Erro'}`, 'ERROR');
    });
    return;
  }

  try {
    await writePromise;
  } catch (error: any) {
    await syncService.log(`Erro ao atualizar em ${collectionName}: ${error?.message || 'Erro'}`, 'ERROR');
    throw error;
  }
}

export async function syncDeleteDoc(docRef: DocumentReference): Promise<void> {
  const { collectionName, docId } = extractCollectionAndDocId(docRef);

  const queueId = await safeQueueAdd({
    collectionName,
    docId,
    operation: 'DELETE',
    timestamp: Date.now(),
    status: isOfflineOrQuotaMode() ? 'PENDING' : 'SYNCING',
    retryCount: 0
  });

  const writePromise = deleteDoc(docRef).then(async () => {
    await safeQueueDeleteById(queueId);
    await syncService.log(`Removido ${collectionName}/${docId}`, 'SUCCESS');
  });

  if (isOfflineOrQuotaMode()) {
    writePromise.catch(async (error: any) => {
      await syncService.log(`Erro pendente ao remover ${collectionName}/${docId}: ${error?.message || 'Erro'}`, 'ERROR');
    });
    return;
  }

  try {
    await writePromise;
  } catch (error: any) {
    await syncService.log(`Erro ao remover em ${collectionName}: ${error?.message || 'Erro'}`, 'ERROR');
    throw error;
  }
}

export async function syncSetDoc(docRef: DocumentReference, data: any, options?: any): Promise<void> {
  const { collectionName, docId } = extractCollectionAndDocId(docRef);
  const cleanedData = cleanForFirestore(data);

  const queueId = await safeQueueAdd({
    collectionName,
    docId,
    operation: 'UPDATE',
    data: cleanedData,
    timestamp: Date.now(),
    status: isOfflineOrQuotaMode() ? 'PENDING' : 'SYNCING',
    retryCount: 0
  });

  const rawWrite = options ? setDoc(docRef, cleanedData, options) : setDoc(docRef, cleanedData);
  const writePromise = rawWrite.then(async () => {
    await safeQueueDeleteById(queueId);
    await syncService.log(`Upsert em ${collectionName}/${docId}`, 'SUCCESS');
  });

  if (isOfflineOrQuotaMode()) {
    writePromise.catch(async (error: any) => {
      await syncService.log(`Erro pendente upsert em ${collectionName}/${docId}: ${error?.message || 'Erro'}`, 'ERROR');
    });
    return;
  }

  try {
    await writePromise;
  } catch (error: any) {
    await syncService.log(`Erro upsert em ${collectionName}: ${error?.message || 'Erro'}`, 'ERROR');
    throw error;
  }
}
