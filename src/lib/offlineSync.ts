import { db, SyncQueueItem, SyncLogItem } from "./db";
import { doc, setDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import { db as firestore } from "../firebase";

async function addSyncLog(message: string, type: "INFO" | "ERROR" | "SUCCESS", details?: any) {
  try {
    await db.syncLogs.add({
      timestamp: Date.now(),
      message,
      type,
      details,
    });
  } catch {
    // Ignore logging errors in environments without IndexedDB
  }
}

/**
 * Calculates exponential backoff delay based on retry attempt.
 * Formula: Math.min(maxDelay, baseDelay * 2^retryCount)
 */
export function calculateExponentialBackoff(retryCount: number): number {
  const baseDelay = 1000; // 1 second
  const maxDelay = 30000; // 30 seconds
  return Math.min(maxDelay, baseDelay * Math.pow(2, retryCount));
}

/**
 * Checks if a queue item is eligible for synchronization based on its backoff delay.
 */
export function isEligibleForSync(item: SyncQueueItem): boolean {
  if (item.status !== "ERROR" && item.status !== "PENDING") {
    return false;
  }
  if (item.retryCount === 0) {
    return true;
  }
  const delay = calculateExponentialBackoff(item.retryCount);
  const timeSinceLastAttempt = Date.now() - item.timestamp;
  return timeSinceLastAttempt >= delay;
}

export class OfflineSyncManager {
  private isProcessing: boolean = false;

  /**
   * Main function to synchronize pending offline data to the server
   */
  async synchronizeQueue(): Promise<{ processed: number; succeeded: number; failed: number }> {
    const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
    if (this.isProcessing || !isOnline) {
      return { processed: 0, succeeded: 0, failed: 0 };
    }

    this.isProcessing = true;
    let processed = 0;
    let succeeded = 0;
    let failed = 0;

    try {
      const pendingItems = await db.syncQueue.toArray();
      const eligibleItems = pendingItems.filter(isEligibleForSync);

      if (eligibleItems.length === 0) {
        return { processed: 0, succeeded: 0, failed: 0 };
      }

      await addSyncLog(`A processar sincronização de ${eligibleItems.length} itens offline elegíveis.`, "INFO");

      for (const item of eligibleItems) {
        processed++;
        const success = await this.syncItemWithBackoff(item);
        if (success) {
          succeeded++;
        } else {
          failed++;
        }
      }

      if (succeeded > 0) {
        await addSyncLog(`Sincronização de ${succeeded} itens offline concluída.`, "SUCCESS");
      }
    } catch (error: any) {
      await addSyncLog(`Erro no gestor de sincronização: ${error?.message || "Erro desconhecido"}`, "ERROR");
    } finally {
      this.isProcessing = false;
    }

    return { processed, succeeded, failed };
  }

  /**
   * Synchronizes a single item with exponential backoff updating
   */
  private async syncItemWithBackoff(item: SyncQueueItem): Promise<boolean> {
    if (!item.id) return false;

    // Mark as syncing
    await db.syncQueue.update(item.id, { status: "SYNCING" });

    try {
      const fullPath = item.docId ? `${item.collectionName}/${item.docId}` : item.collectionName;
      const docRef = doc(firestore, fullPath);

      if (item.operation === "DELETE") {
        await deleteDoc(docRef);
      } else {
        const firestoreData = { ...item.data };
        firestoreData.updatedAt = serverTimestamp();

        // Specific offline invoices handling
        if (item.collectionName === "invoices") {
          if (!firestoreData.systemEntryDate) {
            firestoreData.systemEntryDate = new Date().toISOString();
          }
          if (Number(firestoreData.taxAmount) === 0 && !firestoreData.exemptionCode) {
            firestoreData.exemptionCode = "M12";
            firestoreData.exemptionReason = "Regime de Exclusão ao abrigo do Artigo 12.º do CIVA";
          }
        }

        await setDoc(docRef, firestoreData, { merge: true });

        // If it's an invoice, try to also trigger webhook transmission automatically
        if (item.collectionName === "invoices") {
          try {
            await fetch("/api/agt/webhook/transmit", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer agt_webhook_secure_token_2026`
              },
              body: JSON.stringify({ invoice: firestoreData })
            });
          } catch (e) {
            console.warn("Auto AGT transmission failed on sync, will retry via background queue", e);
          }
        }
      }

      // Sync successful: remove from Dexie queue
      await db.syncQueue.delete(item.id);
      await addSyncLog(`Item synced successfully: ${item.collectionName}/${item.docId}`, "SUCCESS");
      return true;

    } catch (error: any) {
      console.error(`Failed to sync item ${item.id}:`, error);

      const nextRetryCount = item.retryCount + 1;
      const backoffDelay = calculateExponentialBackoff(nextRetryCount);

      await db.syncQueue.update(item.id, {
        status: "ERROR",
        retryCount: nextRetryCount,
        error: error?.message || "Unknown network error",
        timestamp: Date.now()
      });

      await addSyncLog(
        `Erro ao sincronizar item offline: ${item.collectionName}/${item.docId}. Tentativa ${nextRetryCount} falhou. Próximo retry em ${backoffDelay / 1000}s.`,
        "ERROR",
        error?.message
      );

      return false;
    }
  }

  // --- Queue Management Functions ---

  async getQueue(): Promise<SyncQueueItem[]> {
    return await db.syncQueue.toArray();
  }

  async retryQueueItem(id: number): Promise<boolean> {
    const item = await db.syncQueue.get(id);
    if (!item) return false;

    const updatedItem: SyncQueueItem = {
      ...item,
      status: "PENDING",
      retryCount: 0,
      timestamp: Date.now() - 100000
    };
    await db.syncQueue.put(updatedItem);

    void this.synchronizeQueue();
    return true;
  }

  async removeQueueItem(id: number): Promise<boolean> {
    const item = await db.syncQueue.get(id);
    if (!item) return false;
    await db.syncQueue.delete(id);
    await addSyncLog(`Item removido manualmente da fila de sincronização: ${item.collectionName}/${item.docId}`, "INFO");
    return true;
  }

  async clearQueue(): Promise<void> {
    await db.syncQueue.clear();
    await addSyncLog("Fila de sincronização limpa manualmente.", "INFO");
  }

  async getLogs(): Promise<SyncLogItem[]> {
    return await db.syncLogs.orderBy("timestamp").reverse().toArray();
  }
}

export const offlineSyncManager = new OfflineSyncManager();
