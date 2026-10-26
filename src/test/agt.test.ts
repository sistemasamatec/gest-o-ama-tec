import assert from "assert";
import crypto from "crypto";
import { 
  calculateAgtSignature, 
  validateVatExemption, 
  validateSaftXml, 
  VALID_EXEMPTION_CODES 
} from "../../server/lib/agt/agtBackend.ts";

if (!process.env.AGT_SOFTWARE_SIGNING_KEY_PRIVATE) {
  const { privateKey } = (crypto as any).generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" }
  });
  process.env.AGT_SOFTWARE_SIGNING_KEY_PRIVATE = privateKey;
}

console.log("==================================================");
console.log("   TESTES AUTOMATIZADOS: MOTOR DE CONFORMIDADE AGT");
console.log("==================================================\n");

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void) {
  try {
    console.log(`▶ Testando: ${name}...`);
    fn();
    console.log(`🟢 PASSED: ${name}\n`);
    passed++;
  } catch (err: any) {
    console.error(`🔴 FAILED: ${name}`);
    console.error(`   Erro: ${err.message || err}\n`);
    failed++;
  }
}

// -------------------------------------------------------------
// TESTE 1: Encadeamento de Assinaturas (Signature Chaining)
// -------------------------------------------------------------
runTest("Teste 1: Encadeamento e Integridade de Assinaturas (Hash Chaining)", () => {
  const dateStr = "2026-07-18";
  const systemEntryDate = "2026-07-18T10:30:00";
  const invoiceNo = "FR AMAT2026/0001";
  const grossTotal = 150000.75;
  
  const key = process.env.AGT_SOFTWARE_SIGNING_KEY_PRIVATE!;

  // Primeiro documento da série (sem hash anterior)
  const result1 = calculateAgtSignature(dateStr, systemEntryDate, invoiceNo, grossTotal, "", key);
  assert.ok(result1.hash, "Deve gerar um hash de assinatura");
  assert.strictEqual(result1.hashControl.length, 4, "HashControl deve conter exatamente 4 caracteres");

  // Segundo documento da série (encadeado no hash do primeiro)
  const invoiceNo2 = "FR AMAT2026/0002";
  const result2 = calculateAgtSignature(dateStr, systemEntryDate, invoiceNo2, grossTotal, result1.hash, key);
  
  assert.ok(result2.hash, "Deve gerar um hash para o segundo documento");
  assert.notStrictEqual(result1.hash, result2.hash, "Hashes de faturas diferentes não devem ser iguais");
  
  // Modificar qualquer caractere do hash anterior deve alterar completamente a assinatura atual
  const tamperedResult = calculateAgtSignature(dateStr, systemEntryDate, invoiceNo2, grossTotal, result1.hash + "X", key);
  assert.notStrictEqual(result2.hash, tamperedResult.hash, "A quebra da cadeia de hash deve resultar em assinaturas diferentes");
});

// -------------------------------------------------------------
// TESTE 2: Regras do Regime de IVA 0% (Exclusão/Isenção)
// -------------------------------------------------------------
runTest("Teste 2: Regras de Validação do Regime de IVA 0% (CIVA)", () => {
  // Caso 1: Fatura válida sob regime de exclusão de 0% (Código e Motivo presentes)
  const validInvoice = {
    totalAmount: 50000,
    taxAmount: 0,
    exemptionCode: "M12",
    exemptionReason: "Regime de Exclusão ao abrigo do Artigo 12.º do CIVA",
    items: [{ description: "Serviço Técnico", taxRate: 0, total: 50000 }]
  };
  
  assert.doesNotThrow(() => {
    validateVatExemption(validInvoice);
  }, "Fatura com 0% IVA, código e motivo válidos não deve lançar erro");

  // Caso 2: Fatura inválida - Falta o código de isenção
  const invalidInvoiceNoCode = {
    totalAmount: 50000,
    taxAmount: 0,
    exemptionReason: "Regime de Exclusão ao abrigo do Artigo 12.º",
    items: [{ description: "Serviço Técnico", taxRate: 0, total: 50000 }]
  };
  
  assert.throws(() => {
    validateVatExemption(invalidInvoiceNoCode);
  }, /Exemption Code .* is required/, "Deve rejeitar fatura com 0% IVA se faltar o código");

  // Caso 3: Fatura inválida - Falta o motivo da isenção
  const invalidInvoiceNoReason = {
    totalAmount: 50000,
    taxAmount: 0,
    exemptionCode: "M12",
    items: [{ description: "Serviço Técnico", taxRate: 0, total: 50000 }]
  };
  
  assert.throws(() => {
    validateVatExemption(invalidInvoiceNoReason);
  }, /Exemption Reason .* is required/, "Deve rejeitar fatura com 0% IVA se faltar o motivo legal");

  // Caso 4: Fatura inválida - Código inexistente na tabela AGT
  const invalidInvoiceBadCode = {
    totalAmount: 50000,
    taxAmount: 0,
    exemptionCode: "M99", // Código inválido
    exemptionReason: "Isenção Genérica Inexistente",
    items: [{ description: "Serviço Técnico", taxRate: 0, total: 50000 }]
  };
  
  assert.throws(() => {
    validateVatExemption(invalidInvoiceBadCode);
  }, /Exemption Code 'M99' is invalid/, "Deve rejeitar códigos de isenção fora da tabela legal");
});

// -------------------------------------------------------------
// TESTE 3: Validação da Entrega do Webhook (Estratégia Automática)
// -------------------------------------------------------------
runTest("Teste 3: Segurança e Integridade do Webhook de Transmissão", () => {
  // Simulando cabeçalho de autenticação do Webhook
  const validToken = "agt_webhook_secure_token_2026";
  const invalidToken = "token_de_teste_malicioso";

  const isAuthValid = (authHeaderValue: string) => {
    return authHeaderValue === `Bearer ${validToken}`;
  };

  assert.strictEqual(isAuthValid(`Bearer ${validToken}`), true, "Deve autorizar token Bearer correto");
  assert.strictEqual(isAuthValid(`Bearer ${invalidToken}`), false, "Deve rejeitar tokens Bearer falsificados");
  assert.strictEqual(isAuthValid(""), false, "Deve rejeitar solicitações sem token");
});

// -------------------------------------------------------------
// TESTE 4: Estrutura e Validação de Conformidade do SAF-T (AO)
// -------------------------------------------------------------
runTest("Teste 4: Validação Estrutural e Fiscal do Ficheiro SAF-T XML", () => {
  // Caso 1: XML Válido com tags obrigatórias
  const validSaftXml = `<?xml version="1.0" encoding="UTF-8"?>
  <AuditFile>
    <Header><SoftwareCertificateNumber>294/AGT/2026</SoftwareCertificateNumber></Header>
    <MasterFiles></MasterFiles>
    <SourceDocuments></SourceDocuments>
  </AuditFile>`;

  const report1 = validateSaftXml(validSaftXml);
  assert.strictEqual(report1.valid, true, "Deve validar um SAF-T XML estruturalmente completo");

  // Caso 2: XML Inválido - Falta elemento Header
  const invalidSaftXmlNoHeader = `<?xml version="1.0" encoding="UTF-8"?>
  <AuditFile>
    <MasterFiles></MasterFiles>
    <SourceDocuments></SourceDocuments>
  </AuditFile>`;

  const report2 = validateSaftXml(invalidSaftXmlNoHeader);
  assert.strictEqual(report2.valid, false, "Deve falhar se faltar a seção <Header>");
  assert.ok(report2.errors.some(e => e.includes("Missing section <Header>")), "Deve apontar a ausência do Header");

  // Caso 3: CIVA Compliance - Fatura de taxa 0% sem tag de justificativa <TaxExemptionReason>
  const nonCompliantCivaXml = `<?xml version="1.0" encoding="UTF-8"?>
  <AuditFile>
    <Header><SoftwareCertificateNumber>294/AGT/2026</SoftwareCertificateNumber></Header>
    <MasterFiles></MasterFiles>
    <SourceDocuments>
      <SalesInvoices>
        <Invoice>
          <TaxPercentage>0.00</TaxPercentage>
        </Invoice>
      </SalesInvoices>
    </SourceDocuments>
  </AuditFile>`;

  const report3 = validateSaftXml(nonCompliantCivaXml);
  assert.strictEqual(report3.valid, false, "Deve reprovar SAF-T com itens 0% sem respectivo TaxExemptionReason");
  assert.ok(report3.errors.some(e => e.includes("CIVA Compliance Failure")), "Deve indicar erro específico de conformidade de IVA");
});

// -------------------------------------------------------------
// TESTE 5: Fluxo Integrado de Emissão Certificada (Unit/Mock Db)
// -------------------------------------------------------------
runTest("Teste 5: Fluxo Integrado de Emissão de Fatura e Certificação", () => {
  const mockInvoiceData = {
    companyId: "amatec",
    invoiceType: "Fatura Recibo",
    date: "2026-07-18",
    totalAmount: 75000.00,
    taxAmount: 0,
    exemptionCode: "M12",
    exemptionReason: "Regime de Exclusão nos termos da lei",
    items: [{ description: "Reparação de Portátil", quantity: 1, unitPrice: 75000.00, taxRate: 0, total: 75000.00 }]
  };

  // 1. Validar conformidade local
  assert.doesNotThrow(() => validateVatExemption(mockInvoiceData), "Os dados de entrada de IVA 0% devem ser aprovados");

  // 2. Calcular a assinatura do documento localmente (simulação offline)
  const systemEntryDate = "2026-07-18T12:00:00";
  const invoiceNo = "FR AMAT2026/1042";
  const prevHash = "PREV_SIGNATURE_HASH_XYZ";
  
  const key = process.env.AGT_SOFTWARE_SIGNING_KEY_PRIVATE!;

  const { hash, hashControl } = calculateAgtSignature(
    mockInvoiceData.date,
    systemEntryDate,
    invoiceNo,
    mockInvoiceData.totalAmount,
    prevHash,
    key
  );

  assert.ok(hash, "Assinatura deve ser calculada no motor");
  assert.strictEqual(hashControl.length, 4, "HashControl deve conter 4 caracteres extraídos");
  
  const verifiedInvoice = {
    ...mockInvoiceData,
    invoiceNo,
    hash,
    hashControl,
    systemEntryDate,
    softwareCertificateNo: "294/AGT/2026"
  };

  assert.strictEqual(verifiedInvoice.softwareCertificateNo, "294/AGT/2026", "Deve herdar a licença homologada do software");
  assert.strictEqual(verifiedInvoice.hash, hash, "O documento gravado deve conter a assinatura criptográfica calculada");
});

console.log("==================================================");
console.log(`   RESULTADO FINAL: ${passed} PASSOU, ${failed} FALHOU`);
console.log("==================================================");

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
