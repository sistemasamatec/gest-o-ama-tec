import assert from "assert";
import { spawn, ChildProcess } from "child_process";

console.log("==================================================================");
console.log("    FUTURA ERP - AGT FISCAL ROUTE SECURITY SUITE (FASE 2)         ");
console.log("==================================================================");

let testServerProcess: ChildProcess | null = null;
const TEST_PORT = 3008;
const BASE_URL = process.env.TEST_BASE_URL || `http://localhost:${TEST_PORT}`;

async function waitForHttp(url: string, timeoutMs: number = 15000): Promise<boolean> {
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

async function runAuthRouteTests() {
  if (!process.env.TEST_BASE_URL) {
    console.log(`[SETUP] Iniciando servidor dedicado com NODE_ENV=test na porta ${TEST_PORT}...`);
    testServerProcess = spawn("npx", ["tsx", "server.ts"], {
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

    const ready = await waitForHttp(`${BASE_URL}/api/health`, 25000);
    assert.ok(ready, "Servidor de teste falhou ao iniciar na porta 3008");
    console.log("🟢 Servidor de teste ativo na porta 3008");
  }
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE 1: Rota AGT protegida SEM Token de Autorização => 401");
  console.log("------------------------------------------------------------------");
  
  const unauthEndpoints = [
    { method: "GET", path: "/api/agt/submissions" },
    { method: "GET", path: "/api/agt/saft/2026-07" },
    { method: "GET", path: "/api/agt/saft/generate" },
    { method: "POST", path: "/api/agt/invoice/sign", body: { invoiceId: "inv_123" } },
    { method: "POST", path: "/api/agt/invoices/sign-contingency", body: { invoiceData: {} } },
    { method: "POST", path: "/api/agt/invoice/emit", body: { invoiceData: {} } },
    { method: "POST", path: "/api/agt/offline/sync-contingency", body: { contingencyInvoiceIds: [] } },
  ];

  for (const ep of unauthEndpoints) {
    const res = await fetch(`${BASE_URL}${ep.path}`, {
      method: ep.method,
      headers: { "Content-Type": "application/json" },
      body: ep.body ? JSON.stringify(ep.body) : undefined,
    });

    console.log(`[AUTH-401] ${ep.method} ${ep.path} -> Status: ${res.status}`);
    assert.strictEqual(res.status, 401, `Endpoint ${ep.path} sem token deve responder com 401`);
    const data = await res.json();
    assert.ok(data.error, "Deve conter mensagem de erro de autenticação");
  }
  console.log("🟢 TESTE 1 PASSED: Todas as rotas rejeitam pedidos sem token com 401.");

  console.log("\n------------------------------------------------------------------");
  console.log("TESTE 2: Token Válido mas SEM PAPEL Autorizado (Ex: client) => 403");
  console.log("------------------------------------------------------------------");
  
  const forbiddenRoles = ["client", "cliente", "tecnico", "vendedor"];
  for (const role of forbiddenRoles) {
    const res = await fetch(`${BASE_URL}/api/agt/submissions`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer mock-agt-test-token-${role}`
      }
    });

    console.log(`[RBAC-403] GET /api/agt/submissions com papel '${role}' -> Status: ${res.status}`);
    assert.strictEqual(res.status, 403, `Papel ${role} não pode aceder a rotas AGT e deve receber 403`);
    const data = await res.json();
    assert.ok(data.error.includes("Acesso interdito"), "Deve informar erro de papel sem permissão");
  }
  console.log("🟢 TESTE 2 PASSED: Perfis não-fiscais bloqueados com 403 Forbidden.");

  console.log("\n------------------------------------------------------------------");
  console.log("TESTE 3: Token Válido COM PAPEL Autorizado (admin/gerente/financeiro) => 200");
  console.log("------------------------------------------------------------------");
  
  const authorizedRoles = ["admin", "gerente", "financeiro"];
  for (const role of authorizedRoles) {
    const res = await fetch(`${BASE_URL}/api/agt/submissions`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer mock-agt-test-token-${role}`
      }
    });

    console.log(`[RBAC-200] GET /api/agt/submissions com papel '${role}' -> Status: ${res.status}`);
    assert.strictEqual(res.status, 200, `Papel ${role} deve aceder à lista de submissões com status 200`);
    const list = await res.json();
    assert.ok(Array.isArray(list), "Deve devolver lista de submissões");
  }
  console.log("🟢 TESTE 3 PASSED: Papéis fiscais autorizados (admin, gerente, financeiro) acedem com 200 OK.");

  console.log("\n------------------------------------------------------------------");
  console.log("TESTE 4: Rota de Webhook (/webhook/transmit) com Autenticação de Segredo");
  console.log("------------------------------------------------------------------");
  
  // Sem header Bearer
  const resNoAuth = await fetch(`${BASE_URL}/api/agt/webhook/transmit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ invoice: {} })
  });
  console.log(`[WEBHOOK-401] Sem segredo -> Status: ${resNoAuth.status}`);
  assert.strictEqual(resNoAuth.status, 401);

  // Com segredo errado
  const resWrongSecret = await fetch(`${BASE_URL}/api/agt/webhook/transmit`, {
    method: "POST",
    headers: { 
      "Content-Type": "application/json",
      "Authorization": "Bearer segredo_invalido_123"
    },
    body: JSON.stringify({ invoice: {} })
  });
  console.log(`[WEBHOOK-401] Com segredo errado -> Status: ${resWrongSecret.status}`);
  assert.strictEqual(resWrongSecret.status, 401);

  console.log("🟢 TESTE 4 PASSED: Webhook protegido estritamente pelo segredo server-to-server.");

  console.log("\n==================================================================");
  console.log("🎉 TODOS OS TESTES DE SEGURANÇA E RBAC (FASE 2) PASSARAM! (4/4)    ");
  console.log("==================================================================");
}

runAuthRouteTests()
  .then(() => {
    if (testServerProcess) {
      testServerProcess.kill("SIGKILL");
    }
    process.exit(0);
  })
  .catch((err) => {
    console.error("❌ FALHA NO TESTE DE SEGURANÇA DE ROTAS:", err);
    if (testServerProcess) {
      testServerProcess.kill("SIGKILL");
    }
    process.exit(1);
  });
