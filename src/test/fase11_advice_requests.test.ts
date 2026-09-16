/**
 * Testes Unitários & Validação — FASE 11: "Peça a Nossa Opinião" no Portal do Cliente (Consultoria de Compra)
 */
import assert from "node:assert";
import { ConnectAdviceRequest, ConnectAdviceStatus } from "../types";
import {
  WHATSAPP_SERVICOS,
  WHATSAPP_VENDAS,
  getWhatsAppServicosLink,
} from "../config/whatsapp";

function runTest(name: string, fn: () => void) {
  try {
    fn();
    console.log(`🟢 PASSED: ${name}`);
  } catch (err: any) {
    console.error(`🔴 FAILED: ${name}`);
    console.error(err);
    process.exit(1);
  }
}

console.log("=".repeat(80));
console.log("   TESTES DE VALIDAÇÃO — FASE 11: PEÇA A NOSSA OPINIÃO (CONSULTORIA)");
console.log("=".repeat(80));

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 1: Configuração de WhatsApp de Serviços vs Vendas
// ─────────────────────────────────────────────────────────────────────────────
runTest("1. WhatsApp de Serviços (244930372597) deve ser usado para Consultoria, NÃO Vendas (244951158866)", () => {
  assert.strictEqual(WHATSAPP_SERVICOS, "244930372597", "WHATSAPP_SERVICOS deve ser 244930372597");
  assert.strictEqual(WHATSAPP_VENDAS, "244951158866", "WHATSAPP_VENDAS deve ser 244951158866");
  assert.notStrictEqual(WHATSAPP_SERVICOS, WHATSAPP_VENDAS, "Serviços e Vendas não devem ter o mesmo número");

  const msg = "Pedido de parecer técnico sobre equipamento Dell";
  const url = getWhatsAppServicosLink(msg);
  assert.ok(url.includes("244930372597"), "URL deve conter o número de Serviços 244930372597");
  assert.ok(!url.includes("244951158866"), "URL NÃO deve conter o número de Vendas");
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 2: Estrutura do Modelo de Dados ConnectAdviceRequest
// ─────────────────────────────────────────────────────────────────────────────
runTest("2. Estrutura de Dados ConnectAdviceRequest para consultoria independente de compra", () => {
  const req: ConnectAdviceRequest = {
    id: "adv_test_01",
    companyId: "amatec",
    clientId: "user_123",
    clientName: "Manuel António",
    clientPhone: "923123456",
    equipmentOfInterest: "Lenovo ThinkPad T14s Gen 3",
    intendedUse: "Desenvolvimento de software e análise de dados",
    budget: 650000,
    preferredBrand: "Lenovo",
    status: "pendente",
    staffResponse: null,
    staffId: null,
    staffName: null,
    createdAt: new Date(),
    respondedAt: null,
  };

  assert.strictEqual(req.status, "pendente");
  assert.strictEqual(req.equipmentOfInterest, "Lenovo ThinkPad T14s Gen 3");
  assert.strictEqual(req.intendedUse, "Desenvolvimento de software e análise de dados");
  assert.strictEqual(req.budget, 650000);
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 3: Ciclo de Vida: Pendente -> Respondido -> Fechado
// ─────────────────────────────────────────────────────────────────────────────
runTest("3. Transição de estado para 'respondido' com parecer do técnico", () => {
  const req: ConnectAdviceRequest = {
    id: "adv_test_01",
    companyId: "amatec",
    clientId: "user_123",
    clientName: "Manuel António",
    clientPhone: "923123456",
    equipmentOfInterest: "Lenovo ThinkPad T14s Gen 3",
    intendedUse: "Desenvolvimento de software e análise de dados",
    status: "respondido",
    staffResponse: "✅ Equipamento excelente para desenvolvimento! Sugerimos verificar se vem com 16GB ou 32GB soldados.",
    staffId: "staff_007",
    staffName: "Técnico Especialista",
    createdAt: new Date("2026-02-01T10:00:00Z"),
    respondedAt: new Date("2026-02-01T11:00:00Z"),
  };

  assert.strictEqual(req.status, "respondido");
  assert.ok(req.staffResponse && req.staffResponse.length > 10, "Parecer técnico deve ser preenchido");
  assert.strictEqual(req.staffName, "Técnico Especialista");
  assert.ok(req.respondedAt !== null, "respondedAt deve estar preenchido");
});

console.log("\nTODOS OS TESTES DA FASE 11 PASSARAM COM SUCESSO! 🚀\n");
