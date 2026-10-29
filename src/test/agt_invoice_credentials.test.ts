import assert from "assert";
import crypto from "crypto";
import {
  EFFECTIVE_SOFTWARE_CERT_NO,
  AGT_SOFTWARE_CERTIFICATE_NO,
  AGT_COMPANY_NIF,
  AGT_PRODUCT_ID,
  AGT_PRODUCT_NAME,
  AGT_PRODUCT_VERSION,
  IS_SOFTWARE_CERTIFIED
} from "../lib/agtConfig.ts";
import { generateInvoiceSecurityData } from "../lib/agtUtils.ts";
import { getExemptionLegalText } from "../lib/pdfUtils.ts";
import {
  VALID_EXEMPTION_CODES,
  calculateAgtSignature,
  validateVatExemption
} from "../../server/lib/agt/agtBackend.ts";
import { generateSAFT } from "../lib/saftExport.ts";

console.log("==================================================================");
console.log("   SUITE DE VALIDAÇÃO: CREDENCIAIS OFICIAIS AGT & FATURAÇÃO      ");
console.log("==================================================================");

async function runTests() {
  let passed = 0;
  let total = 0;

  // 1. Verificação de constantes e identificação oficial do software
  total++;
  console.log("\n[TEST 1] Verificação dos identificadores centrais AGT");
  assert.strictEqual(EFFECTIVE_SOFTWARE_CERT_NO, "294/AGT/2026", "Certificado de software deve ser 294/AGT/2026");
  assert.strictEqual(AGT_SOFTWARE_CERTIFICATE_NO, "294/AGT/2026", "Certificado base deve ser 294/AGT/2026");
  assert.strictEqual(AGT_COMPANY_NIF, "5001399837", "NIF oficial da Ama Tec deve ser 5001399837");
  assert.strictEqual(AGT_PRODUCT_ID, "AMATEC_GESTAO_TEC_AO", "ProductID deve ser AMATEC_GESTAO_TEC_AO");
  assert.strictEqual(AGT_PRODUCT_VERSION, "1.0.0", "ProductVersion deve ser 1.0.0");
  assert.strictEqual(IS_SOFTWARE_CERTIFIED, true, "Software deve estar marcado como certificado");
  console.log("  ✓ Certificado (294/AGT/2026), NIF (5001399837) e ProductID (AMATEC_GESTAO_TEC_AO) validados.");
  passed++;

  // 2. Extração rigorosa de HashControl (4 caracteres nas posições 1, 11, 21, 31)
  total++;
  console.log("\n[TEST 2] Extração de HashControl e Assinatura Digital");
  const secData = await generateInvoiceSecurityData(
    "2026-10-28",
    "2026-10-28 12:00:00",
    "FR ATPS/2026/0001",
    150000.00,
    ""
  );
  assert.ok(secData.hash, "Hash digital deve estar presente");
  assert.strictEqual(secData.hashControl.length, 4, "HashControl deve ter exatamente 4 caracteres");
  assert.strictEqual(secData.softwareCertificateNo, "294/AGT/2026", "SoftwareCertificateNo no retorno deve ser 294/AGT/2026");
  
  // Confirmação manual de posições 0, 10, 20, 30
  const expectedHashControl = [0, 10, 20, 30].map(pos => secData.hash[pos] || "0").join("");
  assert.strictEqual(secData.hashControl, expectedHashControl, "HashControl deve corresponder às posições 1, 11, 21, 31 (0, 10, 20, 30 em JS)");
  console.log(`  ✓ HashControl '${secData.hashControl}' extraído corretamente da hash Base64.`);
  passed++;

  // 3. Assinatura do motor de backend com RSA-SHA1
  total++;
  console.log("\n[TEST 3] Motor de Assinatura RSA-SHA1 do Backend");
  const { privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "pkcs1", format: "pem" },
    privateKeyEncoding: { type: "pkcs1", format: "pem" },
  });
  const serverSig = calculateAgtSignature(
    "2026-10-28",
    "2026-10-28T12:00:00",
    "FT ATPS 2026/0002",
    250000.00,
    secData.hash,
    privateKey
  );
  assert.ok(serverSig.hash, "Hash de assinatura RSA deve ser gerada");
  assert.strictEqual(serverSig.hashControl.length, 4, "HashControl do servidor deve ter 4 caracteres");
  console.log(`  ✓ Assinatura RSA-SHA1 gerada com sucesso e HashControl: '${serverSig.hashControl}'`);
  passed++;

  // 4. Motivos legais de Isenção / Regime de Exclusão (M04 para Ama Tec)
  total++;
  console.log("\n[TEST 4] Motivos Legais de Isenção (CIVA Angolano)");
  const m04Text = getExemptionLegalText("M04");
  assert.strictEqual(m04Text, "Isento nos termos da alínea a) do artigo 12.º do CIVA (Regime de Exclusão)");
  
  // Garantir que razão '0' ou vazia nunca é impressa como string '0'
  const dirtyReason = getExemptionLegalText("M04", "0");
  assert.notStrictEqual(dirtyReason, "0", "A razão '0' nunca deve ser retornada literalmente");
  assert.strictEqual(dirtyReason, "Isento nos termos da alínea a) do artigo 12.º do CIVA (Regime de Exclusão)");

  const m10Text = getExemptionLegalText("M10");
  assert.strictEqual(m10Text, "Isento nos termos da alínea a) do n.º 1 do artigo 12.º do CIVA");
  console.log("  ✓ Mapeamentos de M04 e M10 validados. Proteção contra texto espúrio '0' comprovada.");
  passed++;

  // 5. Suporte a M04 e M02 no validador do backend
  total++;
  console.log("\n[TEST 5] Códigos de Isenção Aceites no Backend (VALID_EXEMPTION_CODES)");
  assert.ok(VALID_EXEMPTION_CODES.includes("M04"), "M04 (Regime de Exclusão) deve estar na lista de códigos válidos");
  assert.ok(VALID_EXEMPTION_CODES.includes("M02"), "M02 deve estar na lista de códigos válidos");
  
  // Teste de validação com M04
  let validationError: Error | null = null;
  try {
    validateVatExemption({
      taxAmount: 0,
      exemptionCode: "M04",
      exemptionReason: "Isento nos termos do artigo 12.º do CIVA (Regime de Exclusão)"
    });
  } catch (err: any) {
    validationError = err;
  }
  assert.strictEqual(validationError, null, "Validação de fatura com M04 não deve lançar erro");
  console.log("  ✓ Código M04 validado com sucesso pelo motor fiscal do backend.");
  passed++;

  // 6. Cabeçalho do Ficheiro SAF-T AO (AuditFile_AO_1.01_01)
  total++;
  console.log("\n[TEST 6] Exportação SAF-T AO (Product ID e Certificado)");
  const saftXml = generateSAFT(
    [
      {
        id: "inv-1",
        invoiceNo: "FT ATPS/2026/0001",
        invoiceType: "FT",
        date: "2026-10-28",
        status: "pago",
        netTotal: 100000,
        subtotal: 100000,
        taxAmount: 0,
        items: []
      }
    ],
    [],
    { address: "Luanda, Angola", city: "Luanda" }
  );
  assert.ok(saftXml.includes("<ProductID>AMATEC_GESTAO_TEC_AO</ProductID>"), "SAF-T deve conter ProductID AMATEC_GESTAO_TEC_AO");
  assert.ok(saftXml.includes("<SoftwareCertificateNumber>294/AGT/2026</SoftwareCertificateNumber>"), "SAF-T deve conter SoftwareCertificateNumber 294/AGT/2026");
  assert.ok(saftXml.includes("<ProductVersion>1.0.0</ProductVersion>"), "SAF-T deve conter ProductVersion 1.0.0");
  assert.ok(!saftXml.includes("FUTURA_ERP_AO"), "SAF-T não deve conter referências ao nome anterior FUTURA_ERP_AO");
  console.log("  ✓ Cabeçalho SAF-T gerado em estrita conformidade com a certificação AGT.");
  passed++;

  // 7. Formato da Linha de Certificação Fiscal na Fatura
  total++;
  console.log("\n[TEST 7] Formato da Linha de Certificação Fiscal (Decreto 312/18)");
  const hc = secData.hashControl;
  const certLine = `${hc}-Processado por programa certificado n.º ${EFFECTIVE_SOFTWARE_CERT_NO}`;
  assert.match(certLine, /^[A-Za-z0-9+/=]{4}-Processado por programa certificado n\.º 294\/AGT\/2026$/, "Linha de certificação deve obedecer exatamente à norma AGT");
  assert.ok(!certLine.includes("000/AGT/2026"), "Não deve conter o certificado de teste 000/AGT/2026");
  console.log(`  ✓ Linha de certificação emitida: "${certLine}"`);
  passed++;

  console.log("\n==================================================================");
  console.log(`🎉 RESULTADO FINAL: ${passed}/${total} TESTES DE CREDENCIAIS AGT PASSARAM COM SUCESSO!`);
  console.log("==================================================================");
}

runTests().catch((err) => {
  console.error("❌ FALHA NA SUITE DE TESTES AGT:", err);
  process.exit(1);
});
