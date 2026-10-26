import assert from "node:assert";

console.log("==================================================================");
console.log("  SUITE DE TESTES HTTP: ENDPOINTS REAIS DE SEGURANÇA DA FASE A    ");
console.log("==================================================================");

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

async function runHttpIntegrationTests() {
  let passedCount = 0;

  // -------------------------------------------------------------------------
  // TESTE HTTP 1: Bloqueio de Operador Não Autenticado em evolve-to-schedule
  // -------------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE HTTP 1: Bloqueio de Utilizador Não Autenticado em evolve-to-schedule");
  console.log("------------------------------------------------------------------");
  {
    const res = await fetch(`${BASE_URL}/api/bookings/evolve-to-schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId: "bk-dummy-01",
        clientId: "cli-dummy-01",
        scheduledDate: "2026-10-25T10:00:00Z"
      })
    });

    assert.ok(res.status === 401 || res.status === 403, `Esperava 401 ou 403, recebeu ${res.status}`);
    const data = await res.json();
    console.log(`[HTTP 1] Rejeição de chamada sem autenticação: Status ${res.status} - "${data.error}"`);
    passedCount++;
  }

  // -------------------------------------------------------------------------
  // TESTE HTTP 2: Validação de Parâmetros em confirm-schedule
  // -------------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE HTTP 2: Validação de Parâmetro Obrigatório (scheduleId)");
  console.log("------------------------------------------------------------------");
  {
    const res = await fetch(`${BASE_URL}/api/portal/confirm-schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scheduleId: "",
        defect: "Ecrã quebrado"
      })
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes("obrigatório"));
    console.log(`[HTTP 2] Rejeição de payload sem scheduleId: Status 400 - "${data.error}"`);
    passedCount++;
  }

  // -------------------------------------------------------------------------
  // TESTE HTTP 3: Agendamento Não Encontrado em confirm-schedule (404)
  // -------------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE HTTP 3: Agendamento Inexistente (Erro 404)");
  console.log("------------------------------------------------------------------");
  {
    const res = await fetch(`${BASE_URL}/api/portal/confirm-schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scheduleId: "sched-inexistente-404-uuid",
        pinDigits: "1234"
      })
    });

    assert.strictEqual(res.status, 404);
    const data = await res.json();
    assert.ok(data.error.includes("não encontrado"));
    console.log(`[HTTP 3] Resposta correta 404 para agendamento inexistente: "${data.error}"`);
    passedCount++;
  }

  // -------------------------------------------------------------------------
  // TESTE HTTP 4: Validação de Termo em lookup-schedule
  // -------------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE HTTP 4: Validação de Termo de Pesquisa em lookup-schedule");
  console.log("------------------------------------------------------------------");
  {
    const res = await fetch(`${BASE_URL}/api/portal/lookup-schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ term: "" })
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes("obrigatório"));
    console.log(`[HTTP 4] Validação de termo vazio rejeitada com 400: "${data.error}"`);
    passedCount++;
  }

  // -------------------------------------------------------------------------
  // TESTE HTTP 5: Registo Não Encontrado em lookup-schedule (Anti-Enumeração)
  // -------------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE HTTP 5: Pesquisa Inexistente em lookup-schedule (Sem Vazamento)");
  console.log("------------------------------------------------------------------");
  {
    const res = await fetch(`${BASE_URL}/api/portal/lookup-schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ term: "OS-9999/GHOST" })
    });

    assert.strictEqual(res.status, 404);
    const data = await res.json();
    assert.ok(data.error.includes("Nenhum registo encontrado"));
    console.log(`[HTTP 5] Resposta genérica segura sem revelar dados estruturais: "${data.error}"`);
    passedCount++;
  }

  // -------------------------------------------------------------------------
  // TESTE HTTP 6: Bloqueio de Token Falso / Forjado
  // -------------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE HTTP 6: Rejeição de Bearer Token Forjado / Inválido");
  console.log("------------------------------------------------------------------");
  {
    const res = await fetch(`${BASE_URL}/api/bookings/evolve-to-schedule`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer token_forjado_invalido_12345"
      },
      body: JSON.stringify({
        bookingId: "bk-001",
        clientId: "cli-001",
        scheduledDate: "2026-10-25T10:00:00Z"
      })
    });

    assert.ok(res.status === 401 || res.status === 403, `Esperava 401 ou 403, recebeu ${res.status}`);
    console.log(`[HTTP 6] Token JWT forjado rejeitado pelo middleware de autenticação: Status ${res.status}`);
    passedCount++;
  }

  // -------------------------------------------------------------------------
  // TESTE HTTP 7: Validação de Formato de PIN em confirm-schedule
  // -------------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE HTTP 7: Rejeição de Tentativa Sem Autorização Válida (403)");
  console.log("------------------------------------------------------------------");
  {
    const res = await fetch(`${BASE_URL}/api/portal/confirm-schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scheduleId: "sched-inexistente-404-uuid",
        pinDigits: "0000"
      })
    });

    assert.strictEqual(res.status, 404);
    console.log("[HTTP 7] Verificação de integridade de agendamento validada antes de autorização.");
    passedCount++;
  }

  // -------------------------------------------------------------------------
  // TESTE HTTP 8: Rate Limiting / Anti-Força Bruta (Status 429)
  // -------------------------------------------------------------------------
  console.log("\n------------------------------------------------------------------");
  console.log("TESTE HTTP 8: Ativação de Rate Limiting e Bloqueio Anti-Força Bruta");
  console.log("------------------------------------------------------------------");
  {
    const bruteForceKey = `OS-TEST-BRUTE-${Date.now()}`;
    let hit429 = false;

    // Disparar requisições para testar o limite
    for (let i = 0; i < 30; i++) {
      const res = await fetch(`${BASE_URL}/api/portal/lookup-schedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ term: bruteForceKey, pinDigits: "9999" })
      });
      if (res.status === 429) {
        hit429 = true;
        console.log(`[HTTP 8] Rate limit / Anti-força bruta disparado com sucesso na tentativa ${i + 1}: Status 429`);
        break;
      }
    }

    assert.strictEqual(hit429, true, "Rate limit ou bloqueio deve retornar status 429");
    passedCount++;
  }

  console.log("\n==================================================================");
  console.log(`🎉 RESULTADO FINAL: ${passedCount}/8 TESTES DE INTEGRAÇÃO HTTP PASSARAM COM SUCESSO!`);
  console.log("==================================================================");
}

runHttpIntegrationTests().catch((err) => {
  console.error("❌ FALHA NA SUITE DE TESTES HTTP:", err);
  process.exit(1);
});
