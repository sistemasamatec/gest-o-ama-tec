import { spawn, spawnSync, ChildProcess } from "child_process";
import path from "path";
import crypto from "crypto";

process.env.AGT_MODE = "mock";
process.env.NODE_ENV = "test";
process.env.AGT_WEBHOOK_SECRET = "test-webhook-secret-fase1";

// Garantir chave privada RSA 2048 de teste para toda a suite
if (!process.env.AGT_SOFTWARE_SIGNING_KEY_PRIVATE) {
  const { privateKey } = (crypto as any).generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" }
  });
  process.env.AGT_SOFTWARE_SIGNING_KEY_PRIVATE = privateKey;
}

const TEST_PORT = 3008;
const TEST_BASE_URL = `http://localhost:${TEST_PORT}`;
process.env.TEST_BASE_URL = TEST_BASE_URL;

const testFiles = [
  "src/test/agt_auth_routes.test.ts",
  "src/test/agt_fase2_security_fixes.test.ts",
  "src/test/agt_fase3.test.ts",
  "src/test/agt_fase3_secrets.test.ts",
  "src/test/agt_fase4_manual.test.ts",
  "src/test/agt_fase5.test.ts",
  "src/test/agt_fase6.test.ts",
  "src/test/agt_fase7.test.ts",
  "src/test/fase2_imutabilidade_sync.test.ts"
];

async function waitForHealth(url: string, timeoutMs: number = 25000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.status === 200) return true;
    } catch {
      // Waiting
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function main() {
  console.log("==================================================================");
  console.log("  SUITE DE TESTES AGT FISCAL E SEGURANÇA (AGT_MODE=mock)          ");
  console.log("==================================================================");

  console.log("\n[BUILD] Reconstruindo dist/server.cjs via 'npm run build:server'...");
  const preBuild = spawnSync("npm", ["run", "build:server"], { stdio: "inherit" });
  if (preBuild.status !== 0) {
    console.error("❌ Falha ao compilar dist/server.cjs.");
    process.exit(1);
  }
  console.log("🟢 Artefacto de servidor reconstruído com sucesso.");

  let serverProcess: ChildProcess | null = null;
  const isAlreadyRunning = await waitForHealth(TEST_BASE_URL, 1000);

  if (!isAlreadyRunning) {
    console.log(`[SETUP] Iniciando servidor de teste na porta ${TEST_PORT} (NODE_ENV=test)...`);
    serverProcess = spawn("npx", ["tsx", "server.ts"], {
      env: {
        ...process.env,
        PORT: String(TEST_PORT),
        SERVER_PORT: String(TEST_PORT),
        NODE_ENV: "test",
        AGT_MODE: "mock",
        AGT_WEBHOOK_SECRET: "test-webhook-secret-fase1"
      },
      stdio: "pipe"
    });

    const isReady = await waitForHealth(TEST_BASE_URL, 30000);
    if (!isReady) {
      console.error("❌ Erro: Servidor de teste não respondeu a tempo.");
      if (serverProcess) serverProcess.kill("SIGKILL");
      process.exit(1);
    }
    console.log("🟢 Servidor de teste pronto e operacional.");
  } else {
    console.log(`🟢 Servidor de teste já ativo na porta ${TEST_PORT}.`);
  }

  let allPassed = true;
  const summary: Array<{ file: string; passed: boolean }> = [];

  try {
    for (const file of testFiles) {
      console.log(`\n>>> Executando: ${file} ...`);
      const result = spawnSync("npx", ["tsx", file], {
        stdio: "inherit",
        env: {
          ...process.env,
          AGT_MODE: "mock",
          NODE_ENV: "test",
          AGT_WEBHOOK_SECRET: "test-webhook-secret-fase1",
          TEST_BASE_URL: TEST_BASE_URL
        }
      });

      const passed = result.status === 0;
      summary.push({ file, passed });
      if (!passed) {
        allPassed = false;
        console.error(`❌ FALHOU: ${file} (Código de saída: ${result.status})`);
      }
    }
  } finally {
    if (serverProcess) {
      console.log("\n[TEARDOWN] Finalizando servidor de teste...");
      serverProcess.kill("SIGKILL");
    }
  }

  console.log("\n==================================================================");
  console.log("                     RESUMO GERAL DOS TESTES AGT                  ");
  console.log("==================================================================");
  for (const s of summary) {
    console.log(`- ${s.file.padEnd(45)} : ${s.passed ? "🟢 PASSOU" : "❌ FALHOU"}`);
  }
  console.log("==================================================================");

  if (!allPassed) {
    process.exit(1);
  } else {
    console.log("🎉 TODOS OS TESTES AGT PASSARAM COM SUCESSO!");
    process.exit(0);
  }
}

main().catch((err) => {
  console.error("Erro fatal na execução da suite:", err);
  process.exit(1);
});
