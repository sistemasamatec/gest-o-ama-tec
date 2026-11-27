import { db } from "../db";
import { getInvoiceNextSequence } from "../agtUtils";
import { auth } from "../../firebase";

export interface OfflineInvoice {
  id: string;
  status: "pending" | "synced" | "failed";
  invoiceData: any;
}

export class AgtInvoiceClient {
  async syncContingencyInvoices(
    contingencyInvoiceIds: string[]
  ): Promise<{
    synced: number;
    failed: number;
    normalizedInvoices: Array<{ contingencyId: string; newInvoiceNo: string }>;
  }> {
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
    const response = await fetch("/api/agt/offline/sync-contingency", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ contingencyInvoiceIds }),
    });
    if (!response.ok) {
      throw new Error("Contingency sync failed on server");
    }
    return await response.json();
  }
}

export class OfflineQueue {
  async init(): Promise<void> {
    // Ensuring the indexedDB is ready
    if (!db.isOpen()) {
      await db.open();
    }
  }

  async add(invoiceData: any): Promise<string> {
    if (!invoiceData) return "";
    const id = invoiceData.id || "off_" + Math.random().toString(36).substr(2, 9);
    invoiceData.id = id;
    invoiceData.synced = false;

    // Save to Dexie invoices
    await db.invoices.put(invoiceData);

    // Save to Dexie syncQueue
    await db.syncQueue.add({
      collectionName: "invoices",
      docId: id,
      operation: "CREATE",
      data: invoiceData,
      timestamp: Date.now(),
      status: "PENDING",
      retryCount: 0,
    });

    return id;
  }

  async addWithContingencyIfOffline(invoiceData: any): Promise<string> {
    if (!invoiceData) return "";
    // Detecta se está online
    const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
    
    if (!isOnline) {
      // Offline: usa série contingência automaticamente
      invoiceData.isContingency = true;
      invoiceData.seriesId = "FT_CO_2026"; // Série contingência
      
      // Auto generate offline contingency sequence number "FT CO 2026/000X"
      const year = new Date().getFullYear();
      
      // Let's query existing invoices in Dexie to find the last sequence number for contingency
      const allInvoices = (await db.invoices.toArray()) || [];
      const contingencyInvoices = allInvoices.filter((inv: any) => 
        inv && inv.isContingency && (inv.invoiceNo || inv.invoiceNumber || "").startsWith("FT CO")
      );
      
      let lastSeq = 0;
      contingencyInvoices.forEach((inv: any) => {
        const parts = (inv.invoiceNo || inv.invoiceNumber || "").split("/");
        if (parts.length > 1) {
          const seqNum = parseInt(parts[1], 10);
          if (!isNaN(seqNum) && seqNum > lastSeq) {
            lastSeq = seqNum;
          }
        }
      });
      
      const newSeq = lastSeq + 1;
      const invoiceNo = `FT CO ${year}/${String(newSeq).padStart(4, "0")}`;
      invoiceData.invoiceNo = invoiceNo;
      invoiceData.invoiceNumber = invoiceNo;
    }
    
    return this.add(invoiceData);
  }
  
  async syncPendingContingency(): Promise<{
    synced: number;
    failed: number;
  }> {
    const pendingCO = await this.getPendingContingency();
    if (!pendingCO || pendingCO.length === 0) return { synced: 0, failed: 0 };
    
    const client = new AgtInvoiceClient();
    const result = await client.syncContingencyInvoices(
      pendingCO.map(i => i.id)
    );
    
    // Update queue items
    for (const item of pendingCO) {
      if (!item) continue;
      const match = result.normalizedInvoices?.find(x => x.contingencyId === item.id);
      const invoiceNo = match ? match.newInvoiceNo : (item.invoiceData?.invoiceNo || item.invoiceData?.invoiceNumber || "");
      await this.update(item.id, { 
        status: "synced",
        invoiceNo: invoiceNo,
        invoiceNumber: invoiceNo,
        isContingency: false,
        normalizedInvoiceNo: invoiceNo,
        normalizedAt: new Date().toISOString()
      });
    }
    
    return result;
  }
  
  async getPendingContingency(): Promise<OfflineInvoice[]> {
    const all = await this.getAll();
    if (!Array.isArray(all)) return [];
    return all.filter(item => 
      Boolean(item && item.invoiceData && item.invoiceData.isContingency && item.status === "pending")
    );
  }

  async getAll(): Promise<OfflineInvoice[]> {
    const queueItems = (await db.syncQueue.toArray()) || [];
    return queueItems
      .filter(item => item && item.collectionName === "invoices")
      .map(item => ({
        id: item.docId,
        status: item.status === "PENDING" ? "pending" : (item.status === "SYNCING" ? "synced" : "failed"),
        invoiceData: item.data || {},
      }));
  }

  async update(id: string, updates: any): Promise<void> {
    const queueItems = await db.syncQueue.toArray();
    const item = queueItems.find(x => x.docId === id);
    if (item && item.id !== undefined) {
      let statusValue: "PENDING" | "SYNCING" | "ERROR" = "PENDING";
      if (updates.status === "synced") statusValue = "SYNCING"; // Dexie queues SYNCING or remove
      if (updates.status === "failed") statusValue = "ERROR";
      
      await db.syncQueue.update(item.id, { status: statusValue });
      if (updates.status === "synced") {
        await db.syncQueue.delete(item.id); // clear from pending sync queue
      }
    }
    
    const invoice = await db.invoices.get(id);
    if (invoice) {
      await db.invoices.put({
        ...invoice,
        ...updates,
        synced: updates.status === "synced" ? true : false,
      });
    }
  }
}
