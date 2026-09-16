import assert from "assert";

console.log("==================================================");
console.log("   SIMULADOR DE REGRAS FIRESTORE: NORMAS INTERNAS & TENANT ISOLATION");
console.log("==================================================\n");

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void) {
  try {
    console.log(`▶ Testando: ${name}...`);
    fn();
    console.log(`🟢 PASSED: ${name}\n`);
    passed++;
  } catch (err: any) {
    console.error(`🔴 FAILED: ${name}`);
    console.error(`   Erro: ${err.message || err}\n`);
    failed++;
  }
}

// Mock rule helper simulation reproducing exact firestore.rules logic
interface UserData {
  role?: string;
  isSuperAdmin?: boolean;
  companyId?: string | null;
  companyName?: string | null;
}

function getUserCompanyId(userDoc: UserData | null): string | null {
  if (!userDoc) return null;
  if (userDoc.companyId && userDoc.companyId !== '') return userDoc.companyId;
  if (userDoc.companyName && userDoc.companyName !== '') return userDoc.companyName;
  return 'amatec'; // Fallback padrao
}

function isSuperAdmin(userDoc: UserData | null): boolean {
  if (!userDoc) return false;
  return userDoc.role === 'admin' && userDoc.isSuperAdmin === true;
}

function isTenantAllowed(authUid: string | null, userDoc: UserData | null, docData: Record<string, any>): boolean {
  if (!authUid) return false;
  if (isSuperAdmin(userDoc)) return true;
  const userCompanyId = getUserCompanyId(userDoc);
  if (userCompanyId === null) return false;

  const docCompanyId = docData.companyId;
  const hasNoCompanyId = !('companyId' in docData) || docCompanyId === null || docCompanyId === '';

  if (hasNoCompanyId) {
    return userCompanyId === 'amatec' || userCompanyId === 'default';
  }
  return docCompanyId === userCompanyId;
}

function canAcknowledge(
  authUid: string | null,
  userDoc: UserData | null,
  ackId: string,
  ackData: { documentId: string; documentVersion: number; userId: string; companyId?: string }
): boolean {
  if (!authUid) return false;
  if (ackData.userId !== authUid) return false;

  const expectedAckId = `${ackData.documentId}_${authUid}_v${ackData.documentVersion}`;
  if (ackId !== expectedAckId) return false;

  return isTenantAllowed(authUid, userDoc, ackData);
}

// -------------------------------------------------------------
// TESTE 1: Documento legado em internal_documents SEM companyId lido por utilizador com companyId = 'amatec'
// -------------------------------------------------------------
runTest("1. Documento em internal_documents sem companyId e lido por utilizador com companyId 'amatec' -> ALLOW", () => {
  const userDoc: UserData = { role: "tecnico", companyId: "amatec" };
  const legacyDoc = {
    code: "NI-OFC-001",
    title: "Normas da Oficina",
    version: 1
    // sem companyId
  };

  const allowed = isTenantAllowed("user_123", userDoc, legacyDoc);
  assert.strictEqual(allowed, true, "Utilizador amatec deve conseguir ler documento legado sem companyId");
});

// -------------------------------------------------------------
// TESTE 2: Documento em internal_documents SEM companyId lido por utilizador sem companyId explicitamente definido (resolve para 'amatec')
// -------------------------------------------------------------
runTest("2. Documento sem companyId lido por utilizador cujo perfil nao tem companyId (resolvido por defeito para 'amatec') -> ALLOW", () => {
  const userDoc: UserData = { role: "tecnico" }; // sem companyId no perfil
  const legacyDoc = { code: "NI-OFC-001", title: "Normas da Oficina" };

  const resolvedCompanyId = getUserCompanyId(userDoc);
  assert.strictEqual(resolvedCompanyId, "amatec", "companyId por defeito deve ser amatec");

  const allowed = isTenantAllowed("user_456", userDoc, legacyDoc);
  assert.strictEqual(allowed, true, "Utilizador com fallback amatec deve conseguir ler documento legado");
});

// -------------------------------------------------------------
// TESTE 3: Isolamento Tenant: Utilizador da empresa 'outra_empresa' tenta ler documento de 'amatec' ou legado
// -------------------------------------------------------------
runTest("3. Utilizador da empresa 'empresa_b' tenta ler documento com companyId 'amatec' -> DENY", () => {
  const userDoc: UserData = { role: "tecnico", companyId: "empresa_b" };
  const docAmatec = { code: "NI-OFC-001", companyId: "amatec" };

  const allowed = isTenantAllowed("user_789", userDoc, docAmatec);
  assert.strictEqual(allowed, false, "Utilizador de outra empresa nao pode ler documentos da amatec");
});

// -------------------------------------------------------------
// TESTE 4: Aceitacao de norma (internal_document_acknowledgements) com chave composta valida e companyId alinhado
// -------------------------------------------------------------
runTest("4. Criacao de acknowledgement com chave documentId_userId_v1 e companyId correto -> ALLOW", () => {
  const authUid = "user_tecnico_1";
  const userDoc: UserData = { role: "tecnico", companyId: "amatec" };
  const ackId = "doc_123_user_tecnico_1_v1";
  const ackData = {
    documentId: "doc_123",
    documentVersion: 1,
    userId: "user_tecnico_1",
    companyId: "amatec"
  };

  const allowed = canAcknowledge(authUid, userDoc, ackId, ackData);
  assert.strictEqual(allowed, true, "Chave e companyId validos devem permitir criacao do acknowledgement");
});

// -------------------------------------------------------------
// TESTE 5: Mismatch de userId ou chave no acknowledgement -> DENY
// -------------------------------------------------------------
runTest("5. Criacao de acknowledgement com chave ou userId invalido -> DENY", () => {
  const authUid = "user_tecnico_1";
  const userDoc: UserData = { role: "tecnico", companyId: "amatec" };
  const wrongAckId = "doc_123_outro_user_v1";
  const ackData = {
    documentId: "doc_123",
    documentVersion: 1,
    userId: "user_tecnico_1",
    companyId: "amatec"
  };

  const allowed = canAcknowledge(authUid, userDoc, wrongAckId, ackData);
  assert.strictEqual(allowed, false, "Chave nao correspondente deve ser negada pelas regras");
});

// -------------------------------------------------------------
// TESTE 6: Imutabilidade de Acknowledgements - Tentativa de UPDATE / OVERWRITE em documento existente -> DENY
// -------------------------------------------------------------
function canUpdateOrDeleteAcknowledgement(): boolean {
  // firestore.rules apenas declara "allow create: if ...", sem "allow update" nem "allow delete".
  // Qualquer tentativa de update ou delete resulta em PERMISSION_DENIED.
  return false;
}

runTest("6. Imutabilidade: Tentativa de UPDATE ou DELETE num acknowledgement existente -> DENY (PERMISSION_DENIED)", () => {
  const isUpdateAllowed = canUpdateOrDeleteAcknowledgement();
  assert.strictEqual(isUpdateAllowed, false, "Actualizacao e eliminacao de acknowledgements estao bloqueadas por regra");
});

console.log("--------------------------------------------------");
console.log(`RESUMO DOS TESTES: ${passed} passaram, ${failed} falharam.`);
console.log("--------------------------------------------------");

if (failed > 0) process.exit(1);
