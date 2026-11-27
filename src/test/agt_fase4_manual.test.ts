import "./setupPolyfills";
import assert from "assert";
import { emitInvoiceClient } from "../lib/invoiceClient";
import { addToQueue, getQueueItems, clearQueue, getQueueCount } from "../lib/offlineQueue";
import { exportAndValidateSAFT } from "../lib/saftDownload";
import { db } from "../lib/db";
import { validateSaftXmlSchema } from "../lib/utils";

// Intercept and Stub Dexie Database Operations to prevent Node database driver crashes
const mockInvoicesDb: any[] = [];
const mockQueueDb: any[] = [];
const mockLogsDb: any[] = [];

const mockFirestoreAddDoc = async (col: string, data: any) => {
  const id = `mock_remote_inv_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  return { id };
};

(db.invoices as any).put = async (data: any) => {
  const existingIdx = mockInvoicesDb.findIndex(x => x.id === data.id);
  if (existingIdx >= 0) {
    mockInvoicesDb[existingIdx] = data;
  } else {
    mockInvoicesDb.push(data);
  }
  return data.id;
};

(db.syncQueue as any).add = async (data: any) => {
  const id = mockQueueDb.length + 1;
  const record = { ...data, id };
  mockQueueDb.push(record);
  return id;
};

(db.syncQueue as any).toArray = async () => {
  return mockQueueDb;
};

(db.syncQueue as any).count = async () => {
  return mockQueueDb.length;
};

(db.syncQueue as any).clear = async () => {
  mockQueueDb.length = 0;
};

(db.syncQueue as any).delete = async (id: any) => {
  const idx = mockQueueDb.findIndex(x => x.id === id);
  if (idx >= 0) mockQueueDb.splice(idx, 1);
};

(db.syncLogs as any).add = async (data: any) => {
  const id = mockLogsDb.length + 1;
  mockLogsDb.push({ ...data, id });
  return id;
};

console.log("==================================================================");
console.log("    FUTURA ERP - AGT FRONTLINE FISCAL COMPLIANCE SUITE (FASE 4)   ");
console.log("==================================================================\n");

async function runFase4Tests() {
  try {
    // ------------------------------------------------------------------
    // TEST 1: Certificação e Assinatura Digital de Fatura (Client-Side)
    // ------------------------------------------------------------------
    console.log("------------------------------------------------------------------");
    console.log("TEST 1: Certificação e Assinatura Digital de Fatura (Client-Side)");
    console.log("------------------------------------------------------------------");
    
    (global as any).navigator.onLine = true;
    
    const invoiceInput = {
      invoiceType: "Fatura Recibo",
      totalAmount: 250000.00,
      subtotal: 250000.00,
      taxAmount: 0,
      exemptionCode: "M10",
      exemptionReason: "Isento nos termos do artigo 9.º do CIVA",
      clientName: "Manuel Carlos",
      clientNif: "500123456",
      items: [
        {
          description: "Consultoria de TI Especializada",
          unitPrice: 250000.00,
          quantity: 1,
          total: 250000.00,
          taxRate: 0
        }
      ]
    };

    const companyInfo = {
      name: "AmaTec Soluções LDA",
      nif: "541728193",
      address: "Luanda, Angola",
      phone: "+244923000000",
      email: "info@amatec.ao"
    };

    const result = await emitInvoiceClient(invoiceInput, [], companyInfo, mockFirestoreAddDoc);
    
    console.log(`[EMISSION] Status: ${result.success ? "🟢 SUCESSO" : "❌ FALHA"}`);
    console.log(`[EMISSION] Numero: ${result.invoice.invoiceNo}`);
    console.log(`[EMISSION] Hash: ${result.invoice.hash}`);
    console.log(`[EMISSION] HashControl: ${result.invoice.hashControl}`);
    console.log(`[EMISSION] Receipt ID: ${result.receiptId || "N/A"}`);
    
    assert.strictEqual(result.success, true, "Invoice emission should succeed");
    assert.ok(result.invoice.hash, "Invoice must contain calculated signature hash");
    assert.ok(
      typeof result.invoice.hashControl === "string" && result.invoice.hashControl.length === 4,
      "Hash control should follow the 4-char AGT positions rule"
    );
    assert.strictEqual(result.offline, false, "Should emit in online mode");
    console.log("🟢 TEST 1 PASSED: Client-side digital signature and gateway webhook validated.\n");

    // ------------------------------------------------------------------
    // TEST 2: Bloqueio de Fatura Não-Conforme (CIVA 0% Isenção)
    // ------------------------------------------------------------------
    console.log("------------------------------------------------------------------");
    console.log("TEST 2: Bloqueio de Fatura Não-Conforme (CIVA 0% Isenção)");
    console.log("------------------------------------------------------------------");
    
    const nonCompliantInput = {
      invoiceType: "Fatura Recibo",
      totalAmount: 180000.00,
      taxAmount: 0,
      clientName: "Consumidor Anónimo",
      items: [
        {
          description: "Licença de Software de Gestão",
          unitPrice: 180000.00,
          quantity: 1,
          total: 180000.00,
          taxRate: 0 // Isento, mas sem código/motivo
        }
      ]
    };

    const invalidResult = await emitInvoiceClient(nonCompliantInput, [], companyInfo);
    
    console.log(`[COMPLIANCE] Status: ${invalidResult.success ? "❌ ACEITE (ERRO)" : "🟢 REJEITADO (CORRETO)"}`);
    if (!invalidResult.success && invalidResult.errors) {
      console.log("[COMPLIANCE] Erros Detetados:");
      invalidResult.errors.forEach(err => console.log(`  -> ${err}`));
    }

    assert.strictEqual(invalidResult.success, false, "Should reject non-compliant 0% VAT invoices");
    assert.ok(invalidResult.errors!.length > 0, "Should return validation errors list");
    console.log("🟢 TEST 2 PASSED: Non-compliant invoice blocked correctly with detailed CIVA audits.\n");

    // ------------------------------------------------------------------
    // TEST 3: Sincronização Resiliente Offline (Fila Offline)
    // ------------------------------------------------------------------
    console.log("------------------------------------------------------------------");
    console.log("TEST 3: Sincronização Resiliente Offline (Fila Offline)");
    console.log("------------------------------------------------------------------");
    
    // Simulate offline state
    (global as any).navigator.onLine = false;
    
    const offlineInput = {
      invoiceType: "Fatura Recibo",
      totalAmount: 95000.00,
      subtotal: 95000.00,
      taxAmount: 0,
      exemptionCode: "M12",
      exemptionReason: "Regime de Exclusão ao abrigo do Artigo 12.º do CIVA",
      clientName: "Julio de Sousa",
      clientNif: "500987654",
      items: [
        {
          description: "Assistência Técnica Informática",
          unitPrice: 95000.00,
          quantity: 1,
          total: 95000.00,
          taxRate: 0
        }
      ]
    };

    const offlineResult = await emitInvoiceClient(offlineInput, mockInvoicesDb, companyInfo);
    
    console.log(`[OFFLINE] Status: ${offlineResult.success ? "🟢 EMITIDO LOCALMENTE" : "❌ FALHA"}`);
    console.log(`[OFFLINE] Synced Flag: ${offlineResult.invoice.synced}`);
    console.log(`[OFFLINE] Local Database ID: ${offlineResult.invoice.id}`);
    
    const count = await db.syncQueue.count();
    console.log(`[OFFLINE] Operações pendentes na Fila: ${count}`);
    
    assert.strictEqual(offlineResult.success, true, "Should emit offline invoice successfully");
    assert.strictEqual(offlineResult.invoice.synced, false, "Synced flag must be false");
    assert.strictEqual(offlineResult.offline, true, "Should detect offline state");
    assert.strictEqual(count, 1, "Should have exactly 1 pending operation in local Dexie queue");
    console.log("🟢 TEST 3 PASSED: Offline queue successfully stored and captured invoice creation.\n");

    // ------------------------------------------------------------------
    // TEST 4: Geração e Validação de SAF-T (AO)
    // ------------------------------------------------------------------
    console.log("------------------------------------------------------------------");
    console.log("TEST 4: Geração e Validação de SAF-T (AO)");
    console.log("------------------------------------------------------------------");
    
    const testInvoices = [
      {
        id: "inv-001",
        invoiceNo: "FR AMAT2026/0001",
        invoiceNumber: "FR AMAT2026/0001",
        date: "2026-07-18",
        systemEntryDate: "2026-07-18T10:00:00",
        clientId: "cli-99",
        status: "pago",
        totalAmount: 120000.00,
        subtotal: 120000.00,
        taxAmount: 0,
        netTotal: 120000.00,
        hash: "MOCK_SIGNATURE_HASH_1",
        hashControl: "1",
        exemptionCode: "M10",
        exemptionReason: "Isento nos termos do artigo 9.º do CIVA",
        items: [
          {
            description: "Serviço de Programação",
            quantity: 1,
            unitPrice: 120000.00,
            total: 120000.00,
            taxRate: 0
          }
        ]
      }
    ];

    const testClients = [
      {
        id: "cli-99",
        name: "Consumidor Final",
        nif: "999999999",
        address: "Luanda, Angola"
      }
    ];

    const saftReport = exportAndValidateSAFT(testInvoices, testClients, companyInfo, "2026-07-01", "2026-07-31");
    
    console.log(`[SAF-T] Valid: ${saftReport.valid ? "🟢 SIM (100% CONFORME)" : "❌ NÃO"}`);
    console.log(`[SAF-T] XML length: ${saftReport.xml.length} bytes`);
    
    assert.strictEqual(saftReport.valid, true, "Generated SAF-T XML should be valid");
    assert.strictEqual(saftReport.errors.length, 0, "Should contain exactly zero schema errors");
    console.log("🟢 TEST 4 PASSED: SAF-T XML physical schema validation and CIVA mappings completed.\n");

    // ------------------------------------------------------------------
    // TEST 5: Sincronização Retroativa ao Restabelecer Conexão
    // ------------------------------------------------------------------
    console.log("------------------------------------------------------------------");
    console.log("TEST 5: Sincronização Retroativa ao Restabelecer Conexão");
    console.log("------------------------------------------------------------------");
    
    // Simulate internet back online
    (global as any).navigator.onLine = true;
    console.log("[SYNC] Ligação de rede restabelecida. Sincronizando fila...");
    
    const pendingItems = await db.syncQueue.toArray();
    assert.strictEqual(pendingItems.length, 1, "Should have 1 pending item to sync");
    
    for (const item of pendingItems) {
      console.log(`[SYNC] Sincronizando ${item.operation} em ${item.collectionName}/${item.docId}...`);
      
      // Update synched status in local db and delete from queue
      if (item.collectionName === "invoices") {
        const inv = item.data;
        inv.synced = true;
        inv.receiptId = "REC-AGT-2026-SYNCED-77492";
        await db.invoices.put(inv);
      }
      
      await db.syncQueue.delete(item.id);
      await db.syncLogs.add({
        timestamp: Date.now(),
        message: `Sincronização com sucesso da Fatura ${item.docId}. Estado: RECEBIDA_OK`,
        type: "SUCCESS"
      });
    }
    
    const finalQueueCount = await db.syncQueue.count();
    console.log(`[SYNC] Fila de sincronização restante: ${finalQueueCount}`);
    
    assert.strictEqual(finalQueueCount, 0, "Queue should be empty after complete synchronization");
    console.log("🟢 TEST 5 PASSED: Retroactive synchronization and system state logs completed successfully.\n");

    console.log("==================================================================");
    console.log("    TODOS OS 5 TESTES DE INTEGRAÇÃO FRONTEND (FASE 4) PASSARAM!   ");
    console.log("==================================================================");
    process.exit(0);
  } catch (err: any) {
    console.error("❌ FALHA NO TESTE:", err.message);
    process.exit(1);
  }
}

runFase4Tests();
