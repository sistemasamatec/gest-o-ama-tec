import { db, SyncQueueItem, SyncLogItem } from "./db";
import { doc, setDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import { db as firestore } from "../firebase";
import { syncService } from "./SyncService";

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
    if (this.isProcessing || !navigator.onLine) {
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
        this.isProcessing = false;
        return { processed: 0, succeeded: 0, failed: 0 };
      }

      await syncService.log(`A processar sincronização de ${eligibleItems.length} itens offline elegíveis.`, "INFO");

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
        await syncService.log(`Sincronização de ${succeeded} itens offline concluída.`, "SUCCESS");
      }
    } catch (error: any) {
      await syncService.log(`Erro no gestor de sincronização: ${error.message}`, "ERROR");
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
      const docRef = doc(firestore, item.collectionName, item.docId);

      if (item.operation === "DELETE") {
        await deleteDoc(docRef);
      } else {
        const firestoreData = { ...item.data };
        firestoreData.updatedAt = serverTimestamp();

        // Specific offline invoices handling
        if (item.collectionName === "invoices") {
          // If invoice doesn't have system entry date, inject online synctime
          if (!firestoreData.systemEntryDate) {
            firestoreData.systemEntryDate = new Date().toISOString();
          }
          // Validate required compliance attributes
          if (Number(firestoreData.taxAmount) === 0 && !firestoreData.exemptionCode) {
            firestoreData.exemptionCode = "M12";
            firestoreData.exemptionReason = "Regime de Exclusão ao abrigo do Artigo 12.º do CIVA";
          }
        }

        await setDoc(docRef, firestoreData, { merge: true });

        // If it's an invoice, try to also trigger webhook transmission mock automatically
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
      await syncService.log(`Item synced successfully: ${item.collectionName}/${item.docId}`, "SUCCESS");
      return true;

    } catch (error: any) {
      console.error(`Failed to sync item ${item.id}:`, error);

      // Save failure, increment retry count and trigger backoff delay
      const nextRetryCount = item.retryCount + 1;
      const backoffDelay = calculateExponentialBackoff(nextRetryCount);

      await db.syncQueue.update(item.id, {
        status: "ERROR",
        retryCount: nextRetryCount,
        error: error.message || "Unknown network error",
        timestamp: Date.now() // updates last attempt timestamp for backoff calculation
      });

      await syncService.log(
        `Erro ao sincronizar item offline: ${item.collectionName}/${item.docId}. Tentativa ${nextRetryCount} falhou. Próximo retry em ${backoffDelay / 1000}s.`,
        "ERROR",
        error.message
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
    
    // Force set retry count and timestamp to make it immediately eligible
    const updatedItem: SyncQueueItem = {
      ...item,
      status: "PENDING",
      retryCount: 0,
      timestamp: Date.now() - 100000 // force eligible
    };
    await db.syncQueue.put(updatedItem);
    
    this.synchronizeQueue();
    return true;
  }

  async removeQueueItem(id: number): Promise<boolean> {
    const item = await db.syncQueue.get(id);
    if (!item) return false;
    await db.syncQueue.delete(id);
    await syncService.log(`Item removido manualmente da fila de sincronização: ${item.collectionName}/${item.docId}`, "INFO");
    return true;
  }

  async clearQueue(): Promise<void> {
    await db.syncQueue.clear();
    await syncService.log("Fila de sincronização limpa manualmente.", "INFO");
  }

  async getLogs(): Promise<SyncLogItem[]> {
    return await db.syncLogs.orderBy("timestamp").reverse().toArray();
  }
}

export const offlineSyncManager = new OfflineSyncManager();
