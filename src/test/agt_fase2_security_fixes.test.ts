import assert from "assert";
import { spawn, spawnSync, ChildProcess } from "child_process";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { resolveAgtRole } from "../lib/agtRoleResolver.ts";

const firebaseConfig = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), "firebase-applet-config.json"), "utf8")
);

console.log("==================================================================");
console.log("    FUTURA ERP - AGT FISCAL SECURITY FIXES SUITE (FASE 2)         ");
console.log("==================================================================");

const EMULATOR_PORT = 8085;
const TEST_SERVER_PORT = 3009;
const PROD_TEST_PORT = 3011;

let emulatorProcess: ChildProcess | null = null;
let testServerProcess: ChildProcess | null = null;

async function waitForHttp(url: string, timeoutMs: number = 25000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return true;
    } catch {
      // Waiting
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function runAllSecurityFixTests() {
  let jarPath = [
    path.resolve(process.cwd(), "node_modules/.cache/firebase/emulators/cloud-firestore-emulator-v1.22.0.jar"),
    "/root/.cache/firebase/emulators/cloud-firestore-emulator-v1.22.0.jar",
    path.resolve(process.cwd(), ".cache/firebase/emulators/cloud-firestore-emulator-v1.22.0.jar")
  ].find(p => fs.existsSync(p));

  if (!jarPath) {
    spawnSync("npx", ["firebase", "setup:emulators:firestore"], { stdio: "ignore" });
    jarPath = "/root/.cache/firebase/emulators/cloud-firestore-emulator-v1.22.0.jar";
  }
  const javaBin = fs.existsSync("/app/applet/.jdk/bin/java")
    ? "/app/applet/.jdk/bin/java"
    : "java";
  emulatorProcess = spawn(javaBin, [
    "-jar",
    jarPath,
    "--host=127.0.0.1",
    `--port=${EMULATOR_PORT}`
  ], {
    stdio: "ignore"
  });

  const emulatorReady = await waitForHttp(`http://127.0.0.1:${EMULATOR_PORT}`, 15000);
  assert.ok(emulatorReady, "Emulador Firestore falhou ao iniciar na porta 8085");
  console.log("🟢 Emulador Firestore ativo em 127.0.0.1:8085");

  // Configuração do ambiente de teste
  process.env.FIRESTORE_EMULATOR_HOST = `127.0.0.1:${EMULATOR_PORT}`;
  process.env.AGT_MASTER_ADMIN_EMAILS = "josuefranciscojaime@gmail.com,amatec.electronica@gmail.com";
  process.env.NODE_ENV = "test";
  process.env.AGT_MODE = "mock";

  // Garantir chave privada RSA de teste para o servidor de teste
  if (!process.env.AGT_SOFTWARE_SIGNING_KEY_PRIVATE) {
    const { privateKey } = (crypto as any).generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" }
    });
    process.env.AGT_SOFTWARE_SIGNING_KEY_PRIVATE = privateKey;
  }
  const adminApp = initializeApp({ projectId: firebaseConfig.projectId }, "sec-test-" + Date.now());
  const adminDb = firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== "(default)"
    ? getFirestore(adminApp, firebaseConfig.firestoreDatabaseId)
    : getFirestore(adminApp);
  adminDb.settings({ ignoreUndefinedProperties: true });

  console.log("\n[SETUP] Iniciando servidor de teste na porta 3009...");
  testServerProcess = spawn("npx", ["tsx", "server.ts"], {
    env: {
      ...process.env,
      PORT: String(TEST_SERVER_PORT),
      FIRESTORE_EMULATOR_HOST: `127.0.0.1:${EMULATOR_PORT}`,
      AGT_MASTER_ADMIN_EMAILS: "josuefranciscojaime@gmail.com,amatec.electronica@gmail.com",
      NODE_ENV: "test",
      AGT_MODE: "mock",
      SERVER_PORT: String(TEST_SERVER_PORT)
    },
    stdio: "pipe"
  });

  const serverReady = await waitForHttp(`http://127.0.0.1:${TEST_SERVER_PORT}/api/health`, 25000);
  assert.ok(serverReady, "Servidor de teste falhou ao iniciar na porta 3009");
  console.log("🟢 Servidor de teste ativo na porta 3009");

  // ------------------------------------------------------------------
  // TESTE 1: Encadeamento de Hash no Servidor + previousHash Falso Ignorado
  // ------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE 1: Encadeamento de hash no servidor + previousHash falso do body ignorado");
  console.log("------------------------------------------------------------------");

  // Cria 1.ª fatura já assinada na série FT_2026
  const inv1Id = "inv_sec_chain_001";
  const inv1Hash = "HASH_PRIMEIRA_FATURA_SEC_123";
  await adminDb.collection("invoices").doc(inv1Id).set({
    invoiceNumber: "FT AMAT2026/0001",
    invoiceNo: "FT AMAT2026/0001",
    totalAmount: 100000,
    series: "FT_2026",
    serie: "FT_2026",
    hash: inv1Hash,
    status: "Emitida",
    systemEntryDate: "2026-07-01T10:00:00",
    createdAt: new Date().toISOString()
  });

  // Cria 2.ª fatura a assinar na mesma série
  const inv2Id = "inv_sec_chain_002";
  await adminDb.collection("invoices").doc(inv2Id).set({
    invoiceNumber: "FT AMAT2026/0002",
    invoiceNo: "FT AMAT2026/0002",
    totalAmount: 185000.5,
    series: "FT_2026",
    serie: "FT_2026",
    status: "Emitida",
    systemEntryDate: "2026-07-01T10:05:00",
    createdAt: new Date().toISOString()
  });

  // Envia POST /api/agt/invoice/sign com dados falsos no body
  const signResponse = await fetch(`http://127.0.0.1:${TEST_SERVER_PORT}/api/agt/invoice/sign`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer mock-agt-test-token-admin"
    },
    body: JSON.stringify({
      invoiceId: inv2Id,
      dateStr: "1990-01-01",
      grossTotal: 1.0,
      invoiceNo: "FAKE/9999",
      previousHash: "FAKE_PREV_HASH_IGNORAR"
    })
  });

  console.log(`[TEST 1] Resposta HTTP Status: ${signResponse.status}`);
  assert.strictEqual(signResponse.status, 200, "POST /invoice/sign deve responder com 200");
  const signData = await signResponse.json();
  console.log(`[TEST 1] grossTotal retornado: ${signData.grossTotal} (Esperado: 185000.5)`);
  console.log(`[TEST 1] invoiceNo retornado: ${signData.invoiceNo} (Esperado: FT AMAT2026/0002)`);
  console.log(`[TEST 1] previousHash retornado: ${signData.previousHash} (Esperado: ${inv1Hash})`);
  console.log(`[TEST 1] hash gerado: ${signData.hash.slice(0, 20)}...`);

  assert.strictEqual(signData.grossTotal, 185000.5, "grossTotal deve vir do documento do Firestore, não do body falso");
  assert.strictEqual(signData.invoiceNo, "FT AMAT2026/0002", "invoiceNo deve vir do documento do Firestore, não do body falso");
  assert.strictEqual(signData.previousHash, inv1Hash, "previousHash tem de ser exatamente o hash da 1.ª fatura da série lido no servidor");
  assert.notStrictEqual(signData.previousHash, "FAKE_PREV_HASH_IGNORAR", "previousHash do body falso tem de ser 100% ignorado");
  assert.ok(signData.hash && signData.hash.length > 20, "Hash fiscal deve ser gerado");

  const docAfterSign = await adminDb.collection("invoices").doc(inv2Id).get();
  assert.strictEqual(docAfterSign.data()?.hash, signData.hash, "Hash deve estar persistido no Firestore");
  assert.strictEqual(docAfterSign.data()?.previousHash, inv1Hash, "previousHash persistido no Firestore deve ser o da 1.ª fatura");
  console.log("🟢 TESTE 1 PASSED: Encadeamento de hash verificado no servidor; previousHash falso ignorado.");

  // ------------------------------------------------------------------
  // TESTE 2: Concorrência e Imutabilidade (5 Pedidos Paralelos à Mesma Fatura)
  // ------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE 2: Concorrência: 5 pedidos paralelos à mesma fatura => 1x 200 e 4x 409");
  console.log("------------------------------------------------------------------");
  const concurrentInvId = "inv_sec_concurrent_001";
  await adminDb.collection("invoices").doc(concurrentInvId).set({
    invoiceNumber: "FT AMAT2026/0003",
    invoiceNo: "FT AMAT2026/0003",
    totalAmount: 55000.0,
    series: "FT_2026",
    serie: "FT_2026",
    status: "Emitida",
    createdAt: new Date().toISOString()
  });

  // Dispara 5 requisições de assinatura simultâneas para o mesmo invoiceId
  const concurrentRequests = Array.from({ length: 5 }, () =>
    fetch(`http://127.0.0.1:${TEST_SERVER_PORT}/api/agt/invoice/sign`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer mock-agt-test-token-admin"
      },
      body: JSON.stringify({ invoiceId: concurrentInvId })
    })
  );

  const responses = await Promise.all(concurrentRequests);
  const statuses = responses.map((r) => r.status);
  console.log(`[TEST 2] Statuses recebidos nos 5 pedidos: ${statuses.join(", ")}`);

  const count200 = statuses.filter((s) => s === 200).length;
  const count409 = statuses.filter((s) => s === 409).length;

  console.log(`[TEST 2] Contagem: 200 OK = ${count200} | 409 Conflict = ${count409}`);
  assert.strictEqual(count200, 1, "Exatamente 1 pedido paralelo deve ser bem-sucedido (200 OK)");
  assert.strictEqual(count409, 4, "Exatamente 4 pedidos paralelos devem ser rejeitados com 409 Conflict");
  console.log("🟢 TESTE 2 PASSED: Transação atómica comprovada sob concorrência (1x 200, 4x 409).");

  // ------------------------------------------------------------------
  // TESTE 3: Testes Unitários Puros de resolveAgtRole (Sem Mock Tokens)
  // ------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE 3: Testes unitários puros da função resolveAgtRole");
  console.log("------------------------------------------------------------------");

  const masterEmails = ["josuefranciscojaime@gmail.com", "amatec.electronica@gmail.com"];
  const allowedRoles = ["admin", "gerente", "financeiro"];

  // Caso 1: userData={profile:"admin"} sem role => null ('profile' nunca conta)
  const roleCase1 = resolveAgtRole(
    { email: "hacker@amatec.ao", email_verified: true },
    { profile: "admin" }, // sem role
    masterEmails,
    allowedRoles
  );
  console.log(`[TEST 3.1] userData com {profile: 'admin'} sem role: ${roleCase1} (Esperado: null)`);
  assert.strictEqual(roleCase1, null, "userData com profile:'admin' sem role tem de retornar null");

  // Caso 2: master email com email_verified=false => null
  const roleCase2 = resolveAgtRole(
    { email: "josuefranciscojaime@gmail.com", email_verified: false },
    null,
    masterEmails,
    allowedRoles
  );
  console.log(`[TEST 3.2] master email com email_verified=false: ${roleCase2} (Esperado: null)`);
  assert.strictEqual(roleCase2, null, "master email sem verificação tem de retornar null");

  // Caso 3: master email com email_verified=true => "admin"
  const roleCase3 = resolveAgtRole(
    { email: "josuefranciscojaime@gmail.com", email_verified: true },
    null,
    masterEmails,
    allowedRoles
  );
  console.log(`[TEST 3.3] master email com email_verified=true: ${roleCase3} (Esperado: admin)`);
  assert.strictEqual(roleCase3, "admin", "master email com email_verified=true tem de retornar admin");

  // Caso 4: role "vendedor" => null; role "financeiro" => "financeiro"
  const roleVendedor = resolveAgtRole(
    { email: "vendedor@amatec.ao", email_verified: true },
    { role: "vendedor" },
    masterEmails,
    allowedRoles
  );
  console.log(`[TEST 3.4a] role 'vendedor': ${roleVendedor} (Esperado: null)`);
  assert.strictEqual(roleVendedor, null, "role 'vendedor' não está na lista permitida e deve retornar null");

  const roleFinanceiro = resolveAgtRole(
    { email: "financeiro@amatec.ao", email_verified: true },
    { role: "financeiro" },
    masterEmails,
    allowedRoles
  );
  console.log(`[TEST 3.4b] role 'financeiro': ${roleFinanceiro} (Esperado: financeiro)`);
  assert.strictEqual(roleFinanceiro, "financeiro", "role 'financeiro' deve retornar 'financeiro'");

  console.log("🟢 TESTE 3 PASSED: Decisão de papel pura unitariamente comprovada nos 4 casos solicitados.");

  // ------------------------------------------------------------------
  // TESTE 4: Testes Unitários de Custom Claims e Prioridade
  // ------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE 4: Teste unitário de custom claims no token JWT e prioridade");
  console.log("------------------------------------------------------------------");

  const tokenClaimRole = resolveAgtRole(
    { email: "user@amatec.ao", role: "gerente", email_verified: true },
    { role: "vendedor" }, // documento tem vendedor, mas token claim tem gerente
    masterEmails,
    allowedRoles
  );
  console.log(`[TEST 4] Token custom claim role 'gerente' sobrepõe doc: ${tokenClaimRole} (Esperado: gerente)`);
  assert.strictEqual(tokenClaimRole, "gerente", "Token custom claim deve ser priorizado");
  console.log("🟢 TESTE 4 PASSED: Prioridade de Custom Claims validada.");

  // ------------------------------------------------------------------
  // TESTE 5: Recompilação Obrigatória e Bloqueio de AGT_MODE=mock em Produção
  // ------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE 5: Reconstrução com npm run build:server + processo termina se production && mock");
  console.log("------------------------------------------------------------------");

  console.log("[SETUP] Reconstruindo dist/server.cjs via 'npm run build:server'...");
  const buildResult = spawnSync("npm", ["run", "build:server"], { stdio: "inherit" });
  assert.strictEqual(buildResult.status, 0, "npm run build:server deve compilar com código 0");
  console.log("🟢 dist/server.cjs reconstruído com sucesso antes dos testes de produção.");

  const crashTest = spawnSync("node", ["dist/server.cjs"], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      AGT_MODE: "mock"
    },
    encoding: "utf-8"
  });

  console.log(`[TEST 5] Exit code: ${crashTest.status}`);
  console.log(`[TEST 5] Saída do stderr/stdout: ${crashTest.stderr || crashTest.stdout}`);
  assert.strictEqual(crashTest.status, 1, "Processo deve terminar imediatamente com exit code 1");
  assert.ok(
    (crashTest.stderr || crashTest.stdout).includes("ERRO CRÍTICO DE SEGURANÇA"),
    "Deve conter mensagem de erro crítico de segurança"
  );
  console.log("🟢 TESTE 5 PASSED: Bloqueio inviolável de AGT_MODE=mock em produção confirmado.");

  // ------------------------------------------------------------------
  // TESTE 6: Em Produção Real: mock-gateway => 404 e Mock Token => 401
  // ------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE 6: Em produção real: mock-gateway => 404 e mock token => 401");
  console.log("------------------------------------------------------------------");
  const prodServer = spawn("node", ["dist/server.cjs"], {
    env: {
      ...process.env,
      PORT: String(PROD_TEST_PORT),
      NODE_ENV: "production",
      AGT_MODE: "live"
    },
    stdio: "pipe"
  });

  try {
    const prodReady = await waitForHttp(`http://127.0.0.1:${PROD_TEST_PORT}/api/health`, 25000);
    assert.ok(prodReady, "Servidor de produção falhou ao iniciar para teste");

    // 1. mock-gateway/validate em produção => 404
    const validateRes = await fetch(`http://127.0.0.1:${PROD_TEST_PORT}/api/agt/mock-gateway/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ xmlContent: "<test/>" })
    });
    console.log(`[TEST 6.1] POST /mock-gateway/validate em produção => Status: ${validateRes.status}`);
    assert.strictEqual(validateRes.status, 404, "mock-gateway em produção deve responder com 404 Not Found");

    // 2. mock token em produção => 401 (rejeita mock token e tenta verifyIdToken que falha)
    const mockTokenRes = await fetch(`http://127.0.0.1:${PROD_TEST_PORT}/api/agt/submissions`, {
      method: "GET",
      headers: {
        "Authorization": "Bearer mock-agt-test-token-admin"
      }
    });
    console.log(`[TEST 6.2] GET /submissions com mock token em produção => Status: ${mockTokenRes.status}`);
    assert.strictEqual(mockTokenRes.status, 401, "Mock token em produção deve ser rejeitado com 401");
    console.log("🟢 TESTE 6 PASSED: Ambiente de produção recusa 100% dos endpoints e tokens de teste.");
  } finally {
    prodServer.kill("SIGKILL");
  }

  console.log("\n==================================================================");
  console.log("🎉 TODOS OS 6 TESTES CRÍTICOS DE SEGURANÇA DA FASE 2 PASSARAM!   ");
  console.log("==================================================================");
}

runAllSecurityFixTests()
  .then(() => {
    if (testServerProcess) testServerProcess.kill("SIGKILL");
    if (emulatorProcess) emulatorProcess.kill("SIGKILL");
    process.exit(0);
  })
  .catch((err) => {
    console.error("❌ FALHA NO TESTE DE SEGURANÇA:", err);
    if (testServerProcess) testServerProcess.kill("SIGKILL");
    if (emulatorProcess) emulatorProcess.kill("SIGKILL");
    process.exit(1);
  });
