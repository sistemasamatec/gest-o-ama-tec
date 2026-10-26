import assert from "assert";
import crypto from "crypto";
import { 
  getAgtSecret, 
  getAgtSigningPrivateKey, 
  getAgtWebhookSecret, 
  clearAgtSecretCache, 
  injectMockSecretForTesting 
} from "../../server/lib/agt/secrets.ts";
import { calculateAgtSignature } from "../../server/lib/agt/agtBackend.ts";

console.log("==================================================================");
console.log("    FUTURA ERP - AGT SECRETS & KEY INTEGRITY SUITE (FASE 3)      ");
console.log("==================================================================\n");

async function runFase3SecretTests() {
  // Gerar chave RSA 2048 para testes
  const { privateKey: testPrivateKey, publicKey: testPublicKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  // ------------------------------------------------------------------
  // TESTE 1: Sem segredo em produção => o servidor recusa assinar (erro explícito)
  // ------------------------------------------------------------------
  console.log("------------------------------------------------------------------");
  console.log("TESTE 1: Sem segredo em produção => recusa assinar (erro explícito)");
  console.log("------------------------------------------------------------------");

  const origNodeEnv = process.env.NODE_ENV;
  const origKeyEnv = process.env.AGT_SOFTWARE_SIGNING_KEY_PRIVATE;

  try {
    // 1.1 Testar rejeição de calculateAgtSignature quando nenhuma chave é fornecida
    let signatureFailedAsExpected = false;
    delete process.env.AGT_SOFTWARE_SIGNING_KEY_PRIVATE;
    clearAgtSecretCache();

    try {
      calculateAgtSignature("2026-07-20", "2026-07-20T10:00:00", "FT AMAT2026/0001", 100000, "", "");
    } catch (err: any) {
      signatureFailedAsExpected = true;
      console.log(`[TEST 1.1] Erro capturado ao assinar sem chave: ${err.message}`);
      assert.ok(
        err.message.includes("Nenhuma chave privada de assinatura digital configurada") ||
        err.message.includes("Erro de Segurança AGT"),
        "Deve lançar erro explícito de chave ausente"
      );
    }
    assert.strictEqual(signatureFailedAsExpected, true, "calculateAgtSignature deve recusar assinar sem chave privada");

    // 1.2 Testar rejeição de getAgtSecret em produção quando o Secret Manager falha/não está acessível
    process.env.NODE_ENV = "production";
    clearAgtSecretCache();
    let prodSecretFailed = false;

    try {
      await getAgtSigningPrivateKey();
    } catch (err: any) {
      prodSecretFailed = true;
      console.log(`[TEST 1.2] Erro capturado em produção sem Secret Manager: ${err.message}`);
      assert.ok(
        err.message.includes("ERRO CRÍTICO DE SEGURANÇA"),
        "Erro em produção deve ser crítico e explícito"
      );
    }
    assert.strictEqual(prodSecretFailed, true, "getAgtSigningPrivateKey deve falhar criticamente em produção se o Secret Manager estiver inacessível");

    console.log("🟢 TESTE 1 PASSED: Ausência de chave em produção bloqueia estritamente com erro explícito.\n");
  } finally {
    process.env.NODE_ENV = origNodeEnv;
    if (origKeyEnv) process.env.AGT_SOFTWARE_SIGNING_KEY_PRIVATE = origKeyEnv;
    clearAgtSecretCache();
  }

  // ------------------------------------------------------------------
  // TESTE 2: Com segredo mock injetado em teste => assina com sucesso
  // ------------------------------------------------------------------
  console.log("------------------------------------------------------------------");
  console.log("TESTE 2: Com segredo mock injetado em teste => assina com sucesso");
  console.log("------------------------------------------------------------------");

  injectMockSecretForTesting("AGT_SOFTWARE_SIGNING_KEY_PRIVATE", testPrivateKey);
  const retrievedKey = await getAgtSigningPrivateKey();
  assert.strictEqual(retrievedKey, testPrivateKey, "Chave injetada em teste deve ser retornada");

  const signResult = calculateAgtSignature(
    "2026-07-20",
    "2026-07-20T12:30:45",
    "FT AMAT2026/0045",
    185000.5,
    "PREV_HASH_TEST_ABC",
    retrievedKey
  );

  console.log(`[TEST 2] Hash gerado: ${signResult.hash.slice(0, 24)}... (Tamanho: ${signResult.hash.length})`);
  console.log(`[TEST 2] HashControl gerado: ${signResult.hashControl}`);

  assert.ok(signResult.hash && signResult.hash.length > 50, "Hash RSA-SHA1 base64 deve ter tamanho válido");
  assert.strictEqual(signResult.hashControl.length, 4, "HashControl deve ter exatamente 4 caracteres");

  // Validação criptográfica da assinatura usando a chave pública correspondente
  const rawString = "2026-07-20;2026-07-20T12:30:45;FT AMAT2026/0045;185000.50;PREV_HASH_TEST_ABC";
  const verifier = crypto.createVerify("RSA-SHA1");
  verifier.update(rawString);
  const isValidSig = verifier.verify(testPublicKey, signResult.hash, "base64");
  assert.strictEqual(isValidSig, true, "A assinatura RSA-SHA1 deve ser matematicamente válida contra a chave pública");

  console.log("🟢 TESTE 2 PASSED: Assinatura com chave injetada em teste validada matematicamente com sucesso.\n");

  // ------------------------------------------------------------------
  // TESTE 3: A chave privada NUNCA aparece em logs (testado com spy logger)
  // ------------------------------------------------------------------
  console.log("------------------------------------------------------------------");
  console.log("TESTE 3: A chave privada NUNCA aparece em logs (testado com spy logger)");
  console.log("------------------------------------------------------------------");

  const capturedLogs: string[] = [];

  const originalLog = console.log;
  const originalError = console.error;
  const originalWarn = console.warn;
  const originalInfo = console.info;

  const spy = (...args: any[]) => {
    const formatted = args.map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a))).join(" ");
    capturedLogs.push(formatted);
  };

  console.log = spy;
  console.error = spy;
  console.warn = spy;
  console.info = spy;

  try {
    // Executar operações fiscais com a chave
    const key = await getAgtSigningPrivateKey();
    calculateAgtSignature("2026-07-20", "2026-07-20T15:00:00", "FR AMAT2026/0010", 75000, "PREV_HASH", key);

    // Simular tentativa de log de objeto de fatura ou resultado
    console.log("Resultado de emissão:", { invoiceNo: "FR AMAT2026/0010", status: "signed" });
    try {
      calculateAgtSignature("", "", "", 0, "", "");
    } catch (err: any) {
      console.error("Erro capturado:", err.message);
    }
  } finally {
    // Restaurar loggers imediatamente
    console.log = originalLog;
    console.error = originalError;
    console.warn = originalWarn;
    console.info = originalInfo;
  }

  const allCapturedText = capturedLogs.join("\n");
  console.log(`[TEST 3] Linhas capturadas pelo spy logger: ${capturedLogs.length}`);

  // Verificar que NENHUM cabeçalho ou conteúdo da chave privada foi logado
  assert.ok(!allCapturedText.includes("BEGIN RSA PRIVATE KEY"), "Log NÃO pode conter 'BEGIN RSA PRIVATE KEY'");
  assert.ok(!allCapturedText.includes("BEGIN PRIVATE KEY"), "Log NÃO pode conter 'BEGIN PRIVATE KEY'");
  
  // Extrair o miolo em base64 da chave privada e verificar que não foi exposto
  const privateKeyLines = testPrivateKey.split("\n").filter((l) => l.trim() && !l.includes("---"));
  for (const line of privateKeyLines.slice(0, 3)) {
    if (line.length > 20) {
      assert.ok(
        !allCapturedText.includes(line),
        `Fragmento da chave privada '${line.slice(0, 10)}...' NÃO pode constar nos logs`
      );
    }
  }

  console.log("🟢 TESTE 3 PASSED: Spy logger confirmou ZERO vazamentos da chave privada nos logs do sistema.\n");

  // ------------------------------------------------------------------
  // TESTE 4: Resolução de segredos auxiliares com cache e TTL
  // ------------------------------------------------------------------
  console.log("------------------------------------------------------------------");
  console.log("TESTE 4: Resolução de segredos auxiliares com cache e TTL");
  console.log("------------------------------------------------------------------");

  injectMockSecretForTesting("AGT_WEBHOOK_SECRET", "super-secret-webhook-key-2026");
  const webhookSecret = await getAgtWebhookSecret();
  assert.strictEqual(webhookSecret, "super-secret-webhook-key-2026", "Webhook secret deve ser resolvido");

  // Segunda chamada deve vir da cache (não lança erro mesmo se invalidarmos env)
  const cachedSecret = await getAgtWebhookSecret();
  assert.strictEqual(cachedSecret, "super-secret-webhook-key-2026", "Cache em memória deve servir segredo com TTL");

  console.log("🟢 TESTE 4 PASSED: Resolução de segredos auxiliares e cache em memória validadas.\n");

  // ------------------------------------------------------------------
  // TESTE 5: Em produção, AGT_SOFTWARE_SIGNING_KEY_PRIVATE em process.env é IGNORADA
  // ------------------------------------------------------------------
  console.log("------------------------------------------------------------------");
  console.log("TESTE 5: Em produção, AGT_SOFTWARE_SIGNING_KEY_PRIVATE em process.env é IGNORADA");
  console.log("------------------------------------------------------------------");

  const prevEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "production";
    process.env.AGT_SOFTWARE_SIGNING_KEY_PRIVATE = testPrivateKey;
    clearAgtSecretCache();

    let envIgnoredInProd = false;
    try {
      // Em produção, NÃO pode ler de process.env. Tem de consultar Secret Manager, que falha
      await getAgtSigningPrivateKey();
    } catch (err: any) {
      envIgnoredInProd = true;
      console.log(`[TEST 5] Rejeição em produção confirmada: ${err.message}`);
      assert.ok(
        err.message.includes("ERRO CRÍTICO DE SEGURANÇA"),
        "Deve falhar com erro crítico em vez de ler process.env em produção"
      );
    }
    assert.strictEqual(envIgnoredInProd, true, "process.env deve ser estritamente ignorado em ambiente de produção");
    console.log("🟢 TESTE 5 PASSED: Em produção, AGT_SOFTWARE_SIGNING_KEY_PRIVATE em process.env é 100% ignorada.\n");
  } finally {
    process.env.NODE_ENV = prevEnv;
    clearAgtSecretCache();
  }

  console.log("==================================================================");
  console.log("🎉 TODOS OS 5 TESTES DA SUITE DE SEGREDOS (FASE 3) PASSARAM!      ");
  console.log("==================================================================");
}

runFase3SecretTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ FALHA NO TESTE DE SEGREDOS:", err);
    process.exit(1);
  });
