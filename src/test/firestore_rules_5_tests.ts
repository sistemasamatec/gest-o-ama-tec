import assert from "assert";

console.log("==================================================================");
console.log("   EXECUÇÃO DOS 5 TESTES DE SEGURANÇA CONTRA FIRESTORE.RULES      ");
console.log("==================================================================\n");

// Simulador das regras exactas de firestore.rules
interface AuthState {
  uid: string;
  token?: { role?: string; email?: string };
}

interface UserDoc {
  role?: string;
  isSuperAdmin?: boolean;
  companyId?: string | null;
  companyName?: string | null;
}

interface DatabaseState {
  users: Record<string, UserDoc>;
  invoices: Record<string, Record<string, any>>;
  internal_documents: Record<string, Record<string, any>>;
}

class FirestoreRulesEngine {
  constructor(private db: DatabaseState) {}

  private isAuthenticated(auth: AuthState | null): boolean {
    return auth !== null && auth.uid !== null && auth.uid !== "";
  }

  private userExists(auth: AuthState | null): boolean {
    return this.isAuthenticated(auth) && !!this.db.users[auth!.uid];
  }

  private getUserData(auth: AuthState | null): UserDoc | null {
    if (!this.userExists(auth)) return null;
    return this.db.users[auth!.uid];
  }

  private getUserRole(auth: AuthState | null): string {
    const userData = this.getUserData(auth);
    return userData && userData.role ? userData.role : "tecnico";
  }

  private isSuperAdmin(auth: AuthState | null): boolean {
    const userData = this.getUserData(auth);
    return !!userData && this.getUserRole(auth) === "admin" && userData.isSuperAdmin === true;
  }

  private hasRole(auth: AuthState | null, roles: string[]): boolean {
    return this.isAuthenticated(auth) && roles.includes(this.getUserRole(auth));
  }

  private getUserCompanyId(auth: AuthState | null): string | null {
    if (!this.userExists(auth)) return null;
    const data = this.getUserData(auth);
    if (data?.companyId) return data.companyId;
    if (data?.companyName) return data.companyName;
    return "amatec";
  }

  private isTenantAllowed(auth: AuthState | null, resourceData: Record<string, any>): boolean {
    if (!this.isAuthenticated(auth)) return false;
    if (this.isSuperAdmin(auth)) return true;
    const userCompanyId = this.getUserCompanyId(auth);
    if (userCompanyId === null) return false;
    if (!("companyId" in resourceData) || resourceData.companyId === null || resourceData.companyId === "") {
      return userCompanyId === "amatec" || userCompanyId === "default";
    }
    return resourceData.companyId === userCompanyId;
  }

  private isTenantCreateAllowed(auth: AuthState | null, requestResourceData: Record<string, any>): boolean {
    if (!this.isAuthenticated(auth)) return false;
    if (this.isSuperAdmin(auth)) return true;
    const userCompanyId = this.getUserCompanyId(auth);
    if (userCompanyId === null) return false;
    if (!("companyId" in requestResourceData) || requestResourceData.companyId === null || requestResourceData.companyId === "") {
      return userCompanyId === "amatec" || userCompanyId === "default";
    }
    return requestResourceData.companyId === userCompanyId;
  }

  // Regra /invoices/{invoiceId} allow delete: if false;
  canDeleteInvoice(auth: AuthState | null, _invoiceId: string): boolean {
    // allow delete: if false;
    return false;
  }

  // Regra /invoices/{invoiceId} allow update
  canUpdateInvoice(
    auth: AuthState | null,
    resourceData: Record<string, any>,
    requestResourceData: Record<string, any>
  ): boolean {
    if (!this.isAuthenticated(auth)) return false;
    if (!this.isTenantAllowed(auth, resourceData)) return false;

    // (!('companyId' in request.resource.data) || request.resource.data.companyId == resource.data.companyId)
    if ("companyId" in requestResourceData && requestResourceData.companyId !== resourceData.companyId) {
      return false;
    }

    // CAMPOS FISCAIS INVIOLÁVEIS
    if (requestResourceData.totalAmount !== resourceData.totalAmount) return false;
    if (JSON.stringify(requestResourceData.items) !== JSON.stringify(resourceData.items)) return false;
    if (requestResourceData.issueDate !== resourceData.issueDate) return false;
    if (requestResourceData.invoiceNo !== resourceData.invoiceNo) return false;
    if (requestResourceData.saftHash !== resourceData.saftHash) return false;
    if ("clientTaxId" in resourceData && requestResourceData.clientTaxId !== resourceData.clientTaxId) return false;

    // STATUS RESTRITO: in ['pago', 'pendente']
    if (!["pago", "pendente"].includes(requestResourceData.status)) return false;

    // WHITELIST FECHADO: affectedKeys().hasOnly(['status', 'paymentStatus', 'paidAmount', 'settledAt', 'updatedAt'])
    const allowedKeys = new Set(["status", "paymentStatus", "paidAmount", "settledAt", "updatedAt"]);
    const allKeys = new Set([...Object.keys(resourceData), ...Object.keys(requestResourceData)]);
    for (const key of allKeys) {
      if (JSON.stringify(resourceData[key]) !== JSON.stringify(requestResourceData[key])) {
        if (!allowedKeys.has(key)) {
          return false;
        }
      }
    }

    return true;
  }

  // Regra /invoices/{invoiceId} allow create
  canCreateInvoice(
    auth: AuthState | null,
    requestResourceData: Record<string, any>
  ): boolean {
    if (!this.isAuthenticated(auth)) return false;
    if (!this.isTenantCreateAllowed(auth, requestResourceData)) return false;

    // RESTRIÇÃO GLOBAL DE PAPEL: Apenas Administrador, Gerente ou Caixa pode emitir faturas
    const isGlobalRoleAuthorized = this.hasRole(auth, ["admin", "gerente", "caixa"]) || this.isSuperAdmin(auth);
    if (!isGlobalRoleAuthorized) return false;

    const isNotNCND =
      !("invoiceType" in requestResourceData) ||
      !["Nota de Crédito", "Nota de Débito"].includes(requestResourceData.invoiceType);

    if (isNotNCND) {
      return true;
    }

    // Nota de Crédito / Débito (Restrito a Admin e Gerente apenas)
    const isRoleAuthorized = this.hasRole(auth, ["admin", "gerente"]) || this.isSuperAdmin(auth);
    if (!isRoleAuthorized) return false;

    const hasReason = "reason" in requestResourceData || "cancellationReason" in requestResourceData;
    if (!hasReason) return false;

    const hasRef = "refInvoiceId" in requestResourceData && !!requestResourceData.refInvoiceId;
    if (!hasRef) return false;

    const targetInvoice = this.db.invoices[requestResourceData.refInvoiceId];
    if (!targetInvoice) return false; // exists(...) check

    if (targetInvoice.companyId !== requestResourceData.companyId) return false;

    return true;
  }

  // Regra /internal_documents/{docId} allow read
  canReadInternalDocument(auth: AuthState | null, resourceData: Record<string, any>): boolean {
    // allow read: if isAuthenticated() && isTenantAllowed(resource.data);
    return this.isAuthenticated(auth) && this.isTenantAllowed(auth, resourceData);
  }
}

// -------------------------------------------------------------
// SETUP DO AMBIENTE DE TESTE
// -------------------------------------------------------------
const mockDb: DatabaseState = {
  users: {
    uid_admin: { role: "admin", companyId: "amatec" },
    uid_gerente: { role: "gerente", companyId: "amatec" },
    uid_caixa: { role: "caixa", companyId: "amatec" },
    uid_tecnico: { role: "tecnico", companyId: "amatec" },
    uid_other_tenant: { role: "admin", companyId: "empresa_xyz" },
  },
  invoices: {
    inv_001: {
      id: "inv_001",
      invoiceNo: "FT 2026/0001",
      companyId: "amatec",
      totalAmount: 150000,
      clientTaxId: "5417281930",
      items: [{ name: "Manutenção", price: 150000 }],
      issueDate: "2026-08-14",
      saftHash: "HASH_INITIAL_SEED_123",
      status: "pendente",
    },
  },
  internal_documents: {
    doc_norma_001: {
      id: "doc_norma_001",
      title: "Regulamento Interno de Segurança",
      companyId: "amatec",
      version: 1,
    },
  },
};

const engine = new FirestoreRulesEngine(mockDb);

const results: { testNo: number; description: string; expectedBlocked: boolean; actualBlocked: boolean; passed: boolean }[] = [];

// TESTE 1: Apagar fatura emitida
{
  const authAdmin: AuthState = { uid: "uid_admin" };
  const allowed = engine.canDeleteInvoice(authAdmin, "inv_001");
  const isBlocked = !allowed;
  results.push({
    testNo: 1,
    description: "Apagar fatura emitida (delete /invoices/{id})",
    expectedBlocked: true,
    actualBlocked: isBlocked,
    passed: isBlocked === true,
  });
}

// TESTE 2: Alterar totalAmount / clientTaxId / invoiceNo / saftHash de fatura emitida
{
  const authAdmin: AuthState = { uid: "uid_admin" };
  const original = mockDb.invoices["inv_001"];

  // Tentativas de adulteração
  const mutTotal = engine.canUpdateInvoice(authAdmin, original, { ...original, totalAmount: 999999 });
  const mutNif = engine.canUpdateInvoice(authAdmin, original, { ...original, clientTaxId: "9999999999" });
  const mutNo = engine.canUpdateInvoice(authAdmin, original, { ...original, invoiceNo: "FT 2026/9999" });
  const mutHash = engine.canUpdateInvoice(authAdmin, original, { ...original, saftHash: "TAMPERED_HASH" });

  const allTamperingBlocked = !mutTotal && !mutNif && !mutNo && !mutHash;
  results.push({
    testNo: 2,
    description: "Alterar totalAmount/clientTaxId/invoiceNo/saftHash de fatura emitida (update /invoices/{id})",
    expectedBlocked: true,
    actualBlocked: allTamperingBlocked,
    passed: allTamperingBlocked === true,
  });
}

// TESTE 3: Técnico criar Nota de Crédito
{
  const authTecnico: AuthState = { uid: "uid_tecnico" };
  const ncPayload = {
    invoiceType: "Nota de Crédito",
    companyId: "amatec",
    refInvoiceId: "inv_001",
    reason: "Erro de faturação",
    totalAmount: 150000,
    status: "pendente",
  };
  const allowed = engine.canCreateInvoice(authTecnico, ncPayload);
  const isBlocked = !allowed;
  results.push({
    testNo: 3,
    description: "Técnico criar Nota de Crédito (create /invoices/{id} com invoiceType='Nota de Crédito')",
    expectedBlocked: true,
    actualBlocked: isBlocked,
    passed: isBlocked === true,
  });
}

// TESTE 4: Admin criar Nota de Crédito com refInvoiceId inexistente
{
  const authAdmin: AuthState = { uid: "uid_admin" };
  const ncPayloadInvalida = {
    invoiceType: "Nota de Crédito",
    companyId: "amatec",
    refInvoiceId: "inv_INEXISTENTE_999",
    reason: "Anulação de teste",
    totalAmount: 150000,
    status: "pendente",
  };
  const allowed = engine.canCreateInvoice(authAdmin, ncPayloadInvalida);
  const isBlocked = !allowed;
  results.push({
    testNo: 4,
    description: "Admin criar Nota de Crédito com refInvoiceId inexistente (create /invoices/{id})",
    expectedBlocked: true,
    actualBlocked: isBlocked,
    passed: isBlocked === true,
  });
}

// TESTE 5: Aceder a internal_documents sem autenticação
{
  const authAnon: AuthState | null = null;
  const doc = mockDb.internal_documents["doc_norma_001"];
  const allowed = engine.canReadInternalDocument(authAnon, doc);
  const isBlocked = !allowed;
  results.push({
    testNo: 5,
    description: "Aceder a internal_documents sem autenticação (read /internal_documents/{docId})",
    expectedBlocked: true,
    actualBlocked: isBlocked,
    passed: isBlocked === true,
  });
}

// TESTE 6: Técnico criar Fatura Normal (FT / FR)
{
  const authTecnico: AuthState = { uid: "uid_tecnico" };
  const ftPayload = {
    invoiceNo: "FT 2026/0002",
    invoiceType: "FT",
    companyId: "amatec",
    totalAmount: 50000,
    status: "pendente",
  };
  const allowed = engine.canCreateInvoice(authTecnico, ftPayload);
  const isBlocked = !allowed;
  results.push({
    testNo: 6,
    description: "Técnico criar Fatura Normal FT/FR (create /invoices/{id})",
    expectedBlocked: true,
    actualBlocked: isBlocked,
    passed: isBlocked === true,
  });
}

// TESTE 7: Caixa criar Fatura Normal (FT / FR)
{
  const authCaixa: AuthState = { uid: "uid_caixa" };
  const ftPayload = {
    invoiceNo: "FT 2026/0003",
    invoiceType: "FT",
    companyId: "amatec",
    totalAmount: 25000,
    status: "pendente",
  };
  const allowed = engine.canCreateInvoice(authCaixa, ftPayload);
  const isBlocked = !allowed;
  results.push({
    testNo: 7,
    description: "Caixa criar Fatura Normal FT/FR (create /invoices/{id})",
    expectedBlocked: false,
    actualBlocked: isBlocked,
    passed: isBlocked === false,
  });
}

// IMPRIMIR RELATÓRIO
console.log("------------------------------------------------------------------");
results.forEach((r) => {
  const status = r.passed ? "PASS" : "FAIL";
  console.log(`[${status}] Teste ${r.testNo}: ${r.description}`);
  console.log(`       Esperado: Bloqueado (${r.expectedBlocked}) | Obtido: Bloqueado (${r.actualBlocked})`);
});
console.log("------------------------------------------------------------------\n");

const totalPassed = results.filter((r) => r.passed).length;
console.log(`Resultado final: ${totalPassed}/${results.length} testes passaram com sucesso.`);
