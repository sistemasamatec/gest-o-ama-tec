import "./setupPolyfills";
import assert from "assert";
import * as firestore from "firebase/firestore";
import { generateSaft } from "../../server/lib/agt/saftGeneration";
import { XMLParser } from "fast-xml-parser";

// Simulated Firestore Databases
const mockInvoices: any[] = [];
const mockClients: any[] = [];
const mockProducts: any[] = [];

// Set global mockFirestore for test run
(global as any).mockFirestore = {
  invoices: mockInvoices,
  clients: mockClients,
  products: mockProducts
};

console.log("==================================================================");
console.log("    FUTURA ERP - AGT FISCAL COMPLIANCE SUITE (FASE 6 - SAF-T)     ");
console.log("==================================================================\n");

async function runFase6Tests() {
  try {
    // Seed Mock Data
    mockInvoices.length = 0;
    mockClients.length = 0;
    mockProducts.length = 0;

    // Seed 10 mock invoices for 2026-07
    for (let i = 1; i <= 10; i++) {
      const isExempt = i % 2 === 0; // Alternating 14% and 0% taxes
      mockInvoices.push({
        id: `inv_00${i}`,
        invoiceNo: `FT 2026/00${i}`,
        date: `2026-07-${String(10 + i).padStart(2, "0")}`,
        createdAt: `2026-07-${String(10 + i).padStart(2, "0")}T10:00:00Z`,
        clientId: `client_abc`,
        clientNif: "500099999",
        netTotal: 10000.00,
        subtotal: 10000.00,
        taxAmount: isExempt ? 0 : 1400.00,
        totalAmount: isExempt ? 10000.00 : 11400.00,
        isContingency: false,
        signature: `SIG_MOCK_${i}`,
        signatureControl: `SIG_CTRL_${i}`,
        hash: `HASH_MOCK_${i}`,
        previousHash: i > 1 ? `HASH_MOCK_${i-1}` : "INICIAL_ZERO_SEED_2026",
        exemptionCode: isExempt ? "M10" : undefined,
        exemptionReason: isExempt ? "Isento nos termos do artigo 9.º do CIVA" : undefined
      });
    }

    // Seed mock clients
    mockClients.push({
      id: "client_abc",
      name: "Cliente de Teste Lda",
      nif: "500099999",
      address: "Rua Direita de Luanda, Angola"
    });

    // Seed mock products
    mockProducts.push({
      id: "prod_001",
      name: "Serviço de Consultoria de Redes",
      price: 10000.00
    });

    const input = {
      period: "2026-07",
      companyNif: "500039485",
      softwareCertNumber: "294/AGT/2026"
    };

    // ------------------------------------------------------------------
    // TEST 1: Geração XML Bem-Formado
    // ------------------------------------------------------------------
    console.log("------------------------------------------------------------------");
    console.log("TEST 1: Geração XML Bem-Formado");
    console.log("------------------------------------------------------------------");
    
    const result = await generateSaft(input);
    
    // Parse generated XML to verify well-formedness
    const parser = new XMLParser({ ignoreAttributes: false });
    const parsedObj = parser.parse(result.xml);

    console.log("[TEST 1] XML gerado com sucesso!");
    assert.ok(result.xml, "XML não deve ser nulo ou vazio");
    assert.ok(parsedObj.AuditFile, "A raiz XML deve ser 'AuditFile'");
    assert.ok(parsedObj.AuditFile.Header, "A tag 'Header' deve estar presente");
    assert.ok(parsedObj.AuditFile.MasterFiles, "A tag 'MasterFiles' deve estar presente");
    assert.ok(parsedObj.AuditFile.SalesInvoices, "A tag 'SalesInvoices' deve estar presente");
    
    console.log("🟢 TEST 1 PASSED: XML estruturado e bem-formado com Header, MasterFiles e SalesInvoices!\n");

    // ------------------------------------------------------------------
    // TEST 2: Validação XSD (Well-Formed & Schema Match)
    // ------------------------------------------------------------------
    console.log("------------------------------------------------------------------");
    console.log("TEST 2: Validação XSD");
    console.log("------------------------------------------------------------------");

    console.log(`[TEST 2] isValid: ${result.isValid}`);
    console.log(`[TEST 2] Erros de Validação:`, result.validationErrors);

    assert.strictEqual(result.isValid, true, "O XML gerado deve passar no validador estrutural do SAF-T");
    console.log("🟢 TEST 2 PASSED: Validação XSD e consistência do ficheiro bem-sucedidas!\n");

    // ------------------------------------------------------------------
    // TEST 3: Estatísticas Correctas
    // ------------------------------------------------------------------
    console.log("------------------------------------------------------------------");
    console.log("TEST 3: Estatísticas Correctas");
    console.log("------------------------------------------------------------------");

    const stats = result.statistics;
    console.log(`[TEST 3] Total Invoices: ${stats.totalInvoices} (Esperado: 10)`);
    console.log(`[TEST 3] Total Amount: ${stats.totalAmount} AOA (Esperado: 107000.00)`);
    console.log(`[TEST 3] Total Tax: ${stats.totalTax} AOA (Esperado: 7000.00)`);

    assert.strictEqual(stats.totalInvoices, 10, "Devem ser exportadas exatamente 10 faturas");
    assert.strictEqual(stats.totalAmount, 107000.00, "O valor bruto total deve corresponder à soma das faturas");
    assert.strictEqual(stats.totalTax, 7000.00, "O imposto total cobrado deve corresponder à soma das faturas sujeitas");
    
    console.log("🟢 TEST 3 PASSED: Estatísticas e totais financeiros batem perfeitamente com a BD!\n");

    // ------------------------------------------------------------------
    // TEST 4: Isenções Correctas
    // ------------------------------------------------------------------
    console.log("------------------------------------------------------------------");
    console.log("TEST 4: Isenções Correctas");
    console.log("------------------------------------------------------------------");

    const invoicesXml = parsedObj.AuditFile.SalesInvoices.Invoice;
    assert.ok(Array.isArray(invoicesXml), "Deve haver uma lista de faturas");
    
    let exemptChecked = 0;
    let normalChecked = 0;

    invoicesXml.forEach((invXml: any, index: number) => {
      const taxPayable = Number(invXml.TaxPayable);

      if (taxPayable === 0) {
        assert.ok(invXml.ExemptionReason, `Fatura isenta ${invXml.InvoiceNo} deve conter ExemptionReason`);
        assert.ok(invXml.ExemptionReasonCode, `Fatura isenta ${invXml.InvoiceNo} deve conter ExemptionReasonCode`);
        assert.strictEqual(invXml.ExemptionReasonCode, "M10", "Código de isenção deve ser M10");
        exemptChecked++;
      } else {
        assert.ok(taxPayable > 0, "Fatura normal deve ter TaxPayable > 0");
        assert.strictEqual(invXml.ExemptionReason, undefined, "Fatura normal NÃO deve conter ExemptionReason");
        normalChecked++;
      }
    });

    console.log(`[TEST 4] Faturas isentas validadas: ${exemptChecked}`);
    console.log(`[TEST 4] Faturas normais validadas: ${normalChecked}`);
    
    assert.strictEqual(exemptChecked, 5, "Devem ser validadas 5 faturas isentas");
    assert.strictEqual(normalChecked, 5, "Devem ser validadas 5 faturas normais");

    console.log("🟢 TEST 4 PASSED: Regras de isenção de IVA (M10) mapeadas e validadas com sucesso!\n");

    // ------------------------------------------------------------------
    // TEST 5: Download e Integridade
    // ------------------------------------------------------------------
    console.log("------------------------------------------------------------------");
    console.log("TEST 5: Download e Integridade");
    console.log("------------------------------------------------------------------");

    console.log(`[TEST 5] Hash de integridade gerado: ${result.hash}`);
    assert.ok(result.hash && result.hash.length === 64, "O hash deve ser um SHA-256 válido");
    
    // Test the client downloader simulation
    const simulatedFileName = `SAFT-${input.period}-${result.hash.substring(0, 8)}.xml`;
    console.log(`[TEST 5] Ficheiro gerado para utilizador: ${simulatedFileName}`);
    assert.ok(simulatedFileName.startsWith("SAFT-2026-07-"), "O nome do ficheiro deve conter o período");
    
    console.log("🟢 TEST 5 PASSED: Integridade do hash SHA-256 e download simulado validados!\n");

    console.log("==================================================================");
    console.log("🎉 TODAS AS VALIDAÇÕES DA FASE 6 (SAF-T) PASSARAM COM SUCESSO!");
    console.log("==================================================================");

  } catch (err: any) {
    console.error("❌ FALHA EM UM DOS TESTES DA FASE 6:", err);
    process.exit(1);
  }
}

runFase6Tests();
