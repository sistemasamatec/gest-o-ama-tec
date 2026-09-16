import { 
  addDoc,
  updateDoc, 
  deleteDoc, 
  setDoc,
  collection, 
  doc,
  writeBatch,
  DocumentReference,
  Firestore
} from 'firebase/firestore';
import { db as firestore } from '../firebase';
import { db as localDb } from './db';
import { syncService } from './SyncService';

// Helper to sanitize any undefined values recursively to null so Firestore doesn't error
export function cleanForFirestore(obj: any): any {
  if (obj === undefined) return null;
  if (obj === null) return null;
  if (Array.isArray(obj)) return obj.map(cleanForFirestore);
  
  if (typeof obj === 'object') {
    // Keep File, Date, FieldValue, Timestamp as is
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

// ... existing code ...

export function syncWriteBatch(db: Firestore) {
  const batch = writeBatch(db);
  const localOperations: any[] = [];

  return {
    set(docRef: DocumentReference, data: any, options?: any) {
      const cleanedData = cleanForFirestore(data);
      batch.set(docRef, cleanedData, options);
      const pathParts = docRef.path.split('/');
      localOperations.push({
        collectionName: pathParts[0],
        docId: pathParts[1],
        operation: 'UPDATE',
        data: cleanedData,
        timestamp: Date.now(),
        status: navigator.onLine ? 'SYNCING' : 'PENDING',
        retryCount: 0
      });
      return this;
    },
    update(docRef: DocumentReference, data: any) {
      const cleanedData = cleanForFirestore(data);
      batch.update(docRef, cleanedData);
      const pathParts = docRef.path.split('/');
      localOperations.push({
        collectionName: pathParts[0],
        docId: pathParts[1],
        operation: 'UPDATE',
        data: cleanedData,
        timestamp: Date.now(),
        status: navigator.onLine ? 'SYNCING' : 'PENDING',
        retryCount: 0
      });
      return this;
    },
    delete(docRef: DocumentReference) {
      batch.delete(docRef);
      const pathParts = docRef.path.split('/');
      localOperations.push({
        collectionName: pathParts[0],
        docId: pathParts[1],
        operation: 'DELETE',
        timestamp: Date.now(),
        status: navigator.onLine ? 'SYNCING' : 'PENDING',
        retryCount: 0
      });
      return this;
    },
    async commit() {
      // 1. Log locally
      if (localOperations.length > 0) {
        await localDb.syncQueue.bulkAdd(localOperations);
      }
      
      try {
        await batch.commit();
        if (navigator.onLine && localOperations.length > 0) {
          const docIds = localOperations.map(o => o.docId);
          await localDb.syncQueue.where('docId').anyOf(docIds).delete();
          await syncService.log(`Batch commit sucesso (${localOperations.length} ops)`, 'SUCCESS');
        }
      } catch (error: any) {
        await syncService.log(`Erro no batch: ${error.message}`, 'ERROR');
        throw error;
      }
    }
  };
}

// Wrapped Firestore functions that ALSO log to our custom SyncQueue/SyncLogs 
// to meet the Offline-First Sync Panel architectural requirement while keeping Firebase reliability.

export async function syncAddDoc(collRef: any, data: any): Promise<DocumentReference> {
  const collectionName = (collRef as any).path;
  const cleanedData = cleanForFirestore(data);
  
  // Register in local queue
  const tempId = `temp_${Date.now()}`;
  await localDb.syncQueue.add({
    collectionName,
    docId: tempId,
    operation: 'CREATE',
    data: cleanedData,
    timestamp: Date.now(),
    status: navigator.onLine ? 'SYNCING' : 'PENDING',
    retryCount: 0
  });

  try {
    const docRef = await addDoc(collRef, cleanedData);
    // Remove from queue on success if online
    if (navigator.onLine) {
       await localDb.syncQueue.where('docId').equals(tempId).delete();
       await syncService.log(`Inserido em ${collectionName}`, 'SUCCESS');
    }
    return docRef;
  } catch (error: any) {
    await syncService.log(`Erro ao inserir em ${collectionName}: ${error.message}`, 'ERROR');
    throw error;
  }
}

export async function syncUpdateDoc(docRef: DocumentReference, data: any): Promise<void> {
  const pathParts = docRef.path.split('/');
  const collectionName = pathParts[0];
  const docId = pathParts[1];
  const cleanedData = cleanForFirestore(data);

  await localDb.syncQueue.add({
    collectionName,
    docId,
    operation: 'UPDATE',
    data: cleanedData,
    timestamp: Date.now(),
    status: navigator.onLine ? 'SYNCING' : 'PENDING',
    retryCount: 0
  });

  try {
    await updateDoc(docRef, cleanedData);
    if (navigator.onLine) {
      await localDb.syncQueue.where('docId').equals(docId).delete();
      await syncService.log(`Atualizado ${collectionName}/${docId}`, 'SUCCESS');
    }
  } catch (error: any) {
    await syncService.log(`Erro ao atualizar em ${collectionName}: ${error.message}`, 'ERROR');
    throw error;
  }
}

export async function syncDeleteDoc(docRef: DocumentReference): Promise<void> {
  const pathParts = docRef.path.split('/');
  const collectionName = pathParts[0];
  const docId = pathParts[1];

  await localDb.syncQueue.add({
    collectionName,
    docId,
    operation: 'DELETE',
    timestamp: Date.now(),
    status: navigator.onLine ? 'SYNCING' : 'PENDING',
    retryCount: 0
  });

  try {
    await deleteDoc(docRef);
    if (navigator.onLine) {
       await localDb.syncQueue.where('docId').equals(docId).delete();
       await syncService.log(`Removido ${collectionName}/${docId}`, 'SUCCESS');
    }
  } catch (error: any) {
    await syncService.log(`Erro ao remover em ${collectionName}: ${error.message}`, 'ERROR');
    throw error;
  }
}

export async function syncSetDoc(docRef: DocumentReference, data: any, options?: any): Promise<void> {
  const pathParts = docRef.path.split('/');
  const collectionName = pathParts[0];
  const docId = pathParts[1];
  const cleanedData = cleanForFirestore(data);

  await localDb.syncQueue.add({
    collectionName,
    docId,
    operation: 'UPDATE',
    data: cleanedData,
    timestamp: Date.now(),
    status: navigator.onLine ? 'SYNCING' : 'PENDING',
    retryCount: 0
  });

  try {
    if (options) {
      await setDoc(docRef, cleanedData, options);
    } else {
      await setDoc(docRef, cleanedData);
    }
    if (navigator.onLine) {
       await localDb.syncQueue.where('docId').equals(docId).delete();
       await syncService.log(`Upsert em ${collectionName}/${docId}`, 'SUCCESS');
    }
  } catch (error: any) {
    await syncService.log(`Erro upsert em ${collectionName}: ${error.message}`, 'ERROR');
    throw error;
  }
}
