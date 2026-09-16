import { runUnitTests } from "./health_occupational_unit.test.ts";
import { runIntegrationTests } from "./health_occupational_integration.test.ts";
import { runE2ETests } from "./health_occupational_e2e.test.ts";
import { runSecurityPerfTests } from "./health_occupational_security_perf.test.ts";

console.log("===============================================================================");
console.log(" 🚀 RELATÓRIO OFICIAL DE EXECUÇÃO: FASE 4 — TESTES ABRANGENTES DE SAÚDE OCUPACIONAL");
console.log("===============================================================================");
console.log(`Data: ${new Date().toISOString()}`);
console.log("Versão: Saúde Ocupacional v1.0\n");

let totalPassed = 0;
let totalFailed = 0;

// 1. UNIT TESTS
const unit = runUnitTests();
totalPassed += unit.passed;
totalFailed += unit.failed;

// 2. INTEGRATION TESTS
const integration = runIntegrationTests();
totalPassed += integration.passed;
totalFailed += integration.failed;

// 3. E2E TESTS
const e2e = runE2ETests();
totalPassed += e2e.passed;
totalFailed += e2e.failed;

// 4. SECURITY & PERF TESTS
const secPerf = runSecurityPerfTests();
totalPassed += secPerf.passed;
totalFailed += secPerf.failed;

console.log("\n===============================================================================");
console.log(" 📊 RESUMO EXECUTIVO DO RELATÓRIO DE TESTES (FASE 4)");
console.log("===============================================================================");
console.log(` ✅ Testes Unitários:       ${unit.passed} PASSOU, ${unit.failed} FALHOU`);
console.log(` ✅ Testes de Integração:   ${integration.passed} PASSOU, ${integration.failed} FALHOU`);
console.log(` ✅ Testes End-to-End:      ${e2e.passed} PASSOU, ${e2e.failed} FALHOU`);
console.log(` ✅ Segurança & Performance: ${secPerf.passed} PASSOU, ${secPerf.failed} FALHOU`);
console.log("-------------------------------------------------------------------------------");
console.log(` 🏆 TOTAL GERAL:            ${totalPassed} PASSOU, ${totalFailed} FALHOU`);
console.log("===============================================================================\n");

if (totalFailed === 0) {
  console.log("🟢 [FASE 4 PASSED] TODOS OS TESTES PASSARAM COM SUCESSO! O MÓDULO ESTÁ PRONTO PARA A FASE 5 (STAGING).");
  process.exit(0);
} else {
  console.error("🔴 [FASE 4 FAILED] OCORRERAM FALHAS NOS TESTES. FAVOR VERIFICAR OS LOGS ACIMA.");
  process.exit(1);
}
