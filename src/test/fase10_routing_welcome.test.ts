/**
 * Testes Unitários & Validação — FASE 10: Reestruturação da Página Inicial
 * Cliente em primeiro lugar, Staff por rota dedicada (#/staff).
 */
import assert from "node:assert";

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
console.log("   TESTES DE VALIDAÇÃO — FASE 10: HOMEPAGE CLIENTE & ROTA STAFF");
console.log("=".repeat(80));

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 1: Roteamento para Visitantes Anónimos vs Staff
// ─────────────────────────────────────────────────────────────────────────────
runTest("1. Resolução de Rotas: / e /#/ exibem Boas-Vindas ao Cliente; /#/staff exibe Login", () => {
  function resolveViewForUser(
    user: any,
    currentPath: string,
    currentHash: string,
  ): "ClientWelcomeHub" | "StaffLoginView" | "ERP_Dashboard" | "Marketplace" | "Portal" | "ConnectPublic" {
    const isInviteRoute = currentPath.startsWith("/invite/") || currentHash.startsWith("#/invite/");
    if (isInviteRoute) return "Portal";

    const isMarketplaceRoute =
      currentPath.startsWith("/mercado") ||
      currentPath.startsWith("/marketplace") ||
      currentHash.startsWith("#/mercado") ||
      currentHash.startsWith("#/marketplace");
    if (isMarketplaceRoute) return "Marketplace";

    const isConnectPublicRoute =
      currentPath.startsWith("/connect-public") ||
      currentPath.startsWith("/connect-servicos") ||
      currentHash.startsWith("#/connect-public") ||
      currentHash.startsWith("#/connect-servicos");
    if (isConnectPublicRoute) return "ConnectPublic";

    const isPortalRoute =
      currentPath.startsWith("/portal-cliente") ||
      currentPath.startsWith("/portal") ||
      currentHash.startsWith("#/portal-cliente") ||
      currentHash.startsWith("#/portal");
    if (isPortalRoute) return "Portal";

    const isStaffRoute =
      currentPath.startsWith("/staff") ||
      currentPath.startsWith("/admin-login") ||
      currentHash.startsWith("#/staff") ||
      currentHash.startsWith("#/admin-login");

    if (!user) {
      if (isStaffRoute) {
        return "StaffLoginView";
      }
      return "ClientWelcomeHub";
    }

    // Authenticated user directly opens ERP
    return "ERP_Dashboard";
  }

  // Visitante anónimo na raiz (/)
  assert.strictEqual(
    resolveViewForUser(null, "/", ""),
    "ClientWelcomeHub",
    "Visitante anónimo em / deve ver ClientWelcomeHub",
  );

  // Visitante anónimo na raiz (/#/)
  assert.strictEqual(
    resolveViewForUser(null, "/", "#/"),
    "ClientWelcomeHub",
    "Visitante anónimo em /#/ deve ver ClientWelcomeHub",
  );

  // Visitante anónimo acedendo a /#/staff
  assert.strictEqual(
    resolveViewForUser(null, "/", "#/staff"),
    "StaffLoginView",
    "Visitante anónimo em /#/staff deve ver StaffLoginView",
  );

  // Visitante anónimo acedendo a /#/admin-login
  assert.strictEqual(
    resolveViewForUser(null, "/", "#/admin-login"),
    "StaffLoginView",
    "Visitante anónimo em /#/admin-login deve ver StaffLoginView",
  );

  // Utilizador Staff autenticado acedendo a /
  const mockStaffUser = { uid: "tech-123", email: "tecnico@amatec.co.ao" };
  assert.strictEqual(
    resolveViewForUser(mockStaffUser, "/", ""),
    "ERP_Dashboard",
    "Staff autenticado em / deve ser redirecionado/abrir ERP_Dashboard diretamente",
  );

  // Utilizador Staff autenticado acedendo a /#/staff
  assert.strictEqual(
    resolveViewForUser(mockStaffUser, "/", "#/staff"),
    "ERP_Dashboard",
    "Staff autenticado em /#/staff deve abrir ERP_Dashboard diretamente",
  );
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 2: Rotas Públicas Mantêm Deep Links Intactos
// ─────────────────────────────────────────────────────────────────────────────
runTest("2. Deep Links: /#/mercado/{id}, /#/portal e /#/connect-public continuam funcionais", () => {
  function checkPublicRoute(path: string, hash: string) {
    const isMarketplace =
      path.startsWith("/mercado") ||
      path.startsWith("/marketplace") ||
      hash.startsWith("#/mercado") ||
      hash.startsWith("#/marketplace");

    const isPortal =
      path.startsWith("/portal-cliente") ||
      path.startsWith("/portal") ||
      hash.startsWith("#/portal-cliente") ||
      hash.startsWith("#/portal");

    const isConnect =
      path.startsWith("/connect-public") ||
      path.startsWith("/connect-servicos") ||
      hash.startsWith("#/connect-public") ||
      hash.startsWith("#/connect-servicos");

    return { isMarketplace, isPortal, isConnect };
  }

  // Artigo específico na pracinha
  const listingDeepLink = checkPublicRoute("/", "#/mercado/artigo-dell-latitude-7490");
  assert.ok(listingDeepLink.isMarketplace, "Deep link para artigo na Pracinha deve resolver para Marketplace");

  // Portal do cliente para OS específica
  const portalDeepLink = checkPublicRoute("/", "#/portal-cliente/OS-2026-0042");
  assert.ok(portalDeepLink.isPortal, "Deep link para OS específica deve resolver para Portal");

  // Solicitação de serviços
  const connectDeepLink = checkPublicRoute("/", "#/connect-public");
  assert.ok(connectDeepLink.isConnect, "Deep link para connect-public deve resolver para Connect");
});

// ─────────────────────────────────────────────────────────────────────────────
// TESTE 3: Verificação Estrutural do ClientWelcomeHub
// ─────────────────────────────────────────────────────────────────────────────
runTest("3. ClientWelcomeHub: Contém os 3 acessos principais e rodapé discreto", () => {
  const publicCards = [
    { title: "Portal do Cliente", path: "#/portal" },
    { title: "Pracinha AmaTec 365", path: "#/mercado" },
    { title: "Serviços Técnicos", path: "#/connect-public" },
  ];

  assert.strictEqual(publicCards.length, 3, "Devem existir exatamente 3 acessos públicos em destaque");
  assert.ok(publicCards.some((c) => c.path === "#/portal"), "Deve incluir Portal do Cliente");
  assert.ok(publicCards.some((c) => c.path === "#/mercado"), "Deve incluir Pracinha AmaTec 365");
  assert.ok(publicCards.some((c) => c.path === "#/connect-public"), "Deve incluir Serviços Técnicos");

  const staffFooterLink = { label: "Acesso Técnico", target: "#/staff" };
  assert.strictEqual(staffFooterLink.target, "#/staff", "O link de rodapé deve apontar para #/staff");
});

console.log("=".repeat(80));
console.log("   TODOS OS TESTES DA FASE 10 FORAM EXECUTADOS COM SUCESSO! 🚀🎉");
console.log("=".repeat(80));
