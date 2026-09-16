import { db, SyncQueueItem, SyncLogItem } from "./db";
import { offlineSyncManager } from "./offlineSync";

/**
 * Client-side Offline Queue utility functions for React components and testing.
 */

export async function addToQueue(
  collectionName: string,
  docId: string,
  operation: "CREATE" | "UPDATE" | "DELETE",
  data?: any
): Promise<number> {
  const item: SyncQueueItem = {
    collectionName,
    docId,
    operation,
    data,
    timestamp: Date.now(),
    status: "PENDING",
    retryCount: 0
  };

  const id = await db.syncQueue.add(item);
  
  // Also keep our local Dexie copy in sync
  if (operation !== "DELETE" && data) {
    const table = (db as any)[collectionName];
    if (table) {
      await table.put({ ...data, id: docId });
    }
  } else if (operation === "DELETE") {
    const table = (db as any)[collectionName];
    if (table) {
      await table.delete(docId);
    }
  }

  return id;
}

export async function removeFromQueue(id: number): Promise<boolean> {
  return await offlineSyncManager.removeQueueItem(id);
}

export async function getQueueItems(): Promise<SyncQueueItem[]> {
  return await offlineSyncManager.getQueue();
}

export async function retryQueueItem(id: number): Promise<boolean> {
  return await offlineSyncManager.retryQueueItem(id);
}

export async function clearQueue(): Promise<void> {
  await offlineSyncManager.clearQueue();
}

export async function getQueueCount(): Promise<number> {
  return await db.syncQueue.count();
}

export async function getSyncLogs(): Promise<SyncLogItem[]> {
  return await offlineSyncManager.getLogs();
}

export const offlineQueue = {
  addToQueue,
  removeFromQueue,
  getQueueItems,
  retryQueueItem,
  clearQueue,
  getQueueCount,
  getSyncLogs
};
