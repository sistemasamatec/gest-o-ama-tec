import assert from "assert";
import {
  ConnectPartner,
  ConnectPartnerStatus,
  ConnectServiceCategory,
  AppUser,
} from "../types.ts";

console.log("==================================================");
console.log("   TESTES AUTOMATIZADOS: AMA TEC CONNECT (FASE 2)");
console.log("==================================================\n");

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    console.log(`▶ Testando: ${name}...`);
    const res = fn();
    if (res && typeof (res as any).then === "function") {
      (res as any)
        .then(() => {
          console.log(`🟢 PASSED: ${name}\n`);
          passed++;
        })
        .catch((err: any) => {
          console.error(`🔴 FAILED: ${name}`);
          console.error(`   Erro: ${err.message || err}\n`);
          failed++;
        });
    } else {
      console.log(`🟢 PASSED: ${name}\n`);
      passed++;
    }
  } catch (err: any) {
    console.error(`🔴 FAILED: ${name}`);
    console.error(`   Erro: ${err.message || err}\n`);
    failed++;
  }
}

// -------------------------------------------------------------
// Helper: Função pura de validação idêntica à do ConnectPartnersView
// -------------------------------------------------------------
interface FormState {
  name: string;
  companyName: string;
  nif: string;
  email: string;
  phone: string;
  location: string;
  commissionRate: number;
  status: ConnectPartnerStatus;
  categories: ConnectServiceCategory[];
}

function validatePartnerForm(
  formData: FormState,
  existingPartners: ConnectPartner[],
  editingId?: string
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!formData.name.trim()) errors.name = "Nome do responsável é obrigatório";
  if (!formData.companyName.trim()) errors.companyName = "Nome da empresa é obrigatório";

  const cleanNif = formData.nif.trim();
  if (!cleanNif) {
    errors.nif = "NIF é obrigatório";
  } else {
    const duplicate = existingPartners.find(
      (p) => p.nif.trim().toLowerCase() === cleanNif.toLowerCase() && p.id !== editingId
    );
    if (duplicate) {
      errors.nif = `Já existe um parceiro registado com o NIF "${cleanNif}" (${duplicate.companyName})`;
    }
  }

  if (!formData.email.trim()) {
    errors.email = "Email é obrigatório";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
    errors.email = "Formato de email inválido";
  }

  if (!formData.phone.trim()) errors.phone = "Telefone é obrigatório";
  if (!formData.location.trim()) errors.location = "Localização é obrigatória";

  if (formData.categories.length === 0) {
    errors.categories = "Selecione pelo menos 1 categoria de serviço";
  }

  if (isNaN(Number(formData.commissionRate)) || formData.commissionRate < 0 || formData.commissionRate > 100) {
    errors.commissionRate = "A comissão deve ser um valor entre 0% e 100%";
  }

  return errors;
}

function isStaffAuthorized(user: Partial<AppUser> | null | undefined): boolean {
  const role = ((user?.role || (user as any)?.perfil || (user as any)?.funcao) || "").toLowerCase();
  return ["admin", "gerente", "vendedor"].includes(role);
}

// -------------------------------------------------------------
// TEST CASES
// -------------------------------------------------------------

// Teste 1: Validação de criação bem sucedida
runTest("1. Criar parceiro com dados 100% válidos", () => {
  const validData: FormState = {
    name: "Eng.º António Manuel",
    companyName: "Kwanza Solar Lda",
    nif: "5417098231",
    email: "antonio@kwanzasolar.co.ao",
    phone: "923112233",
    location: "Luanda, Talatona",
    commissionRate: 12.5,
    status: "pending",
    categories: ["solar", "eletricidade"],
  };

  const errors = validatePartnerForm(validData, []);
  assert.strictEqual(Object.keys(errors).length, 0, "Não devem existir erros para dados válidos");
});

// Teste 2: Bloqueio de NIF duplicado
runTest("2. Bloqueio de NIF duplicado entre parceiros", () => {
  const existingPartner: ConnectPartner = {
    id: "partner-1",
    name: "Carlos",
    companyName: "SolTec Angola",
    nif: "5417089123",
    email: "soltec@gmail.com",
    phone: "923000111",
    categories: ["solar"],
    location: "Luanda",
    commissionRate: 10,
    status: "active",
    createdAt: null as any,
  };

  const duplicateData: FormState = {
    name: "João",
    companyName: "Outra Empresa",
    nif: " 5417089123 ", // Com espaços e mesmo NIF
    email: "joao@outra.com",
    phone: "923999888",
    location: "Benguela",
    commissionRate: 8,
    status: "pending",
    categories: ["cctv"],
  };

  const errors = validatePartnerForm(duplicateData, [existingPartner]);
  assert.ok(errors.nif, "Deve emitir erro de NIF duplicado");
  assert.ok(errors.nif.includes("Já existe um parceiro registado com o NIF"), "Mensagem explicativa do NIF duplicado");
});

// Teste 3: Permitir manter o mesmo NIF ao editar o próprio parceiro
runTest("3. Permitir manter NIF ao editar o próprio registo", () => {
  const existingPartner: ConnectPartner = {
    id: "partner-1",
    name: "Carlos",
    companyName: "SolTec Angola",
    nif: "5417089123",
    email: "soltec@gmail.com",
    phone: "923000111",
    categories: ["solar"],
    location: "Luanda",
    commissionRate: 10,
    status: "active",
    createdAt: null as any,
  };

  const editSelfData: FormState = {
    name: "Carlos Silva",
    companyName: "SolTec Angola Lda",
    nif: "5417089123",
    email: "soltec@gmail.com",
    phone: "923000111",
    location: "Luanda",
    commissionRate: 15,
    status: "active",
    categories: ["solar", "cctv"],
  };

  const errors = validatePartnerForm(editSelfData, [existingPartner], "partner-1");
  assert.strictEqual(Object.keys(errors).length, 0, "Não deve bloquear NIF do próprio parceiro a editar");
});

// Teste 4: Rejeição de comissão inválida (<0% ou >100%)
runTest("4. Rejeitar taxa de comissão fora do intervalo 0%-100%", () => {
  const baseData: FormState = {
    name: "Maria",
    companyName: "EletroTec",
    nif: "5419998887",
    email: "maria@eletrotec.ao",
    phone: "912345678",
    location: "Huambo",
    commissionRate: 150, // Inválido (>100)
    status: "pending",
    categories: ["eletricidade"],
  };

  const errorsHigh = validatePartnerForm(baseData, []);
  assert.ok(errorsHigh.commissionRate, "Deve rejeitar comissão > 100%");

  const errorsNegative = validatePartnerForm({ ...baseData, commissionRate: -5 }, []);
  assert.ok(errorsNegative.commissionRate, "Deve rejeitar comissão negativa");
});

// Teste 5: Exigência de pelo menos 1 categoria
runTest("5. Exigir seleção de pelo menos uma categoria de serviço", () => {
  const noCatData: FormState = {
    name: "Pedro",
    companyName: "ObraCerta",
    nif: "5418887776",
    email: "pedro@obracerta.ao",
    phone: "924555666",
    location: "Cabinda",
    commissionRate: 10,
    status: "pending",
    categories: [], // Vazio
  };

  const errors = validatePartnerForm(noCatData, []);
  assert.ok(errors.categories, "Deve exigir pelo menos 1 categoria");
});

// Teste 6: Controlo de Acessos RBAC (Staff vs Não-Staff)
runTest("6. RBAC — Vendedor/Admin/Gerente tem acesso; Técnico/Cliente não tem", () => {
  const adminUser: Partial<AppUser> = { id: "u1", role: "admin" };
  const gerenteUser: Partial<AppUser> = { id: "u2", role: "gerente" };
  const vendedorUser: Partial<AppUser> = { id: "u3", role: "vendedor" };
  const tecnicoUser: Partial<AppUser> = { id: "u4", role: "tecnico" };
  const clienteUser: Partial<AppUser> = { id: "u5", role: "cliente" as any };

  assert.strictEqual(isStaffAuthorized(adminUser as AppUser), true, "Admin deve ser autorizado");
  assert.strictEqual(isStaffAuthorized(gerenteUser as AppUser), true, "Gerente deve ser autorizado");
  assert.strictEqual(isStaffAuthorized(vendedorUser as AppUser), true, "Vendedor deve ser autorizado");
  assert.strictEqual(isStaffAuthorized(tecnicoUser as AppUser), false, "Técnico DEVE ser bloqueado");
  assert.strictEqual(isStaffAuthorized(clienteUser as AppUser), false, "Cliente DEVE ser bloqueado");
});

// Summary
setTimeout(() => {
  console.log("==================================================");
  console.log(`TOTAL DE TESTES CONCLUÍDOS: ${passed} PASSED | ${failed} FAILED`);
  console.log("==================================================");
  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}, 100);
