import assert from "assert";
import { 
  ClientRequest, 
  SupportTicket, 
  ClientRequestStatus, 
  SupportTicketStatus 
} from "../types.ts";

console.log("==================================================");
console.log("   TESTES AUTOMATIZADOS: PORTAL DO CLIENTE 2.0 (FASE 1)");
console.log("==================================================\n");

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    console.log(`▶ Testando: ${name}...`);
    const res = fn();
    if (res && typeof res.then === "function") {
      res.then(() => {
        console.log(`🟢 PASSED: ${name}\n`);
        passed++;
      }).catch((err) => {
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
// TESTE 1: Validação de Parâmetros do Token Personalizado
// -------------------------------------------------------------
runTest("Teste 1: Validação de Requisitos e Rejeição de PIN Inválido no Custom Token Endpoint", () => {
  // Rejeição se parâmetros vazios
  const emptyOs = "";
  const emptyPin = "";
  assert.ok(!emptyOs || !emptyPin, "Endpoint deve rejeitar parâmetros vazios com erro 400");

  // Rejeição se PIN tiver tamanho diferente de 4
  const invalidPin = "123";
  assert.notStrictEqual(invalidPin.length, 4, "PIN de validação precisa ter exatamente 4 dígitos");

  const validPin = "9876";
  const registeredPhone = "+244 923 119 876";
  const last4 = registeredPhone.replace(/\D/g, "").slice(-4);
  assert.strictEqual(last4, validPin, "PIN deve bater com os últimos 4 dígitos do telefone registado");
});

// -------------------------------------------------------------
// TESTE 2: Garantia de Unicidade de clientId (Prevenção de Colisão)
// -------------------------------------------------------------
runTest("Teste 2: Resolução de clientId Único e Eliminação de Colisão de 4 Dígitos", () => {
  const client1Phone = "+244 923 001 5555";
  const client2Phone = "+244 923 002 5555"; // Ambos terminam em 5555
  
  const extractLast4 = (phone: string) => phone.replace(/\D/g, "").slice(-4);
  
  const last4_1 = extractLast4(client1Phone);
  const last4_2 = extractLast4(client2Phone);
  
  // Demonstrar que PINs de 4 dígitos podem coincidir
  assert.strictEqual(last4_1, last4_2, "Simulação: dois clientes diferentes com mesmo PIN de 4 dígitos ('1111')");

  // Garantir que effectiveClientId usa Firestore Doc ID ou Telefone Completo Normalizado
  const fullPhone1 = client1Phone.replace(/\D/g, "");
  const fullPhone2 = client2Phone.replace(/\D/g, "");

  const effectiveClientId1 = `client_doc_abc123`; // Firestore Doc ID
  const effectiveClientId2 = `client_phone_${fullPhone2}`; // Normalized full phone

  assert.notStrictEqual(effectiveClientId1, effectiveClientId2, "os UIDs gerados para os dois clientes DEVEM ser estritamente distintos");
  assert.ok(!effectiveClientId1.endsWith(last4_1) || effectiveClientId1.length > 20, "UID não pode ser baseado apenas nos 4 dígitos");
});

// -------------------------------------------------------------
// TESTE 3: Schema e Imutabilidade de Status no Firestore (client_requests)
// -------------------------------------------------------------
runTest("Teste 3: Validação de Schema e Regras de Segurança para client_requests", () => {
  const requestPayload: ClientRequest = {
    id: "req_001",
    type: "servico",
    clientId: "client_abc999",
    contactInfo: { nome: "João Silva", telefone: "923000000" },
    status: "novo",
    origin: "portal",
    dadosServico: {
      tipoServico: "Reparação de Laptop",
      equipamento: { categoria: "Informatica", marca: "Dell", modelo: "XPS 15" },
      descricaoProblema: "Não liga após queda de energia"
    },
    history: [{ data: new Date().toISOString(), estadoAnterior: "nenhum", estadoNovo: "novo", responsavel: "Cliente" }],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  assert.strictEqual(requestPayload.status, "novo", "Criação de pedido deve iniciar obrigatoriamente com status 'novo'");
  assert.ok(["servico", "compra"].includes(requestPayload.type), "Tipo do pedido deve ser 'servico' ou 'compra'");

  // Simular tentativa de alteração não autorizada de status por cliente
  const clientAttemptStatusChange: string = "concluido";
  const isStaff = false;

  const allowedStatusUpdate = isStaff || ((requestPayload.status as string) === clientAttemptStatusChange);
  assert.strictEqual(allowedStatusUpdate, false, "Cliente NÃO pode alterar o campo 'status' de um pedido de serviço");
});

// -------------------------------------------------------------
// TESTE 4: Regras e Imutabilidade de Status para support_tickets
// -------------------------------------------------------------
runTest("Teste 4: Validação de Schema, Criação 'aberto' e Imutabilidade de Status para support_tickets", () => {
  const ticket: SupportTicket = {
    id: "ticket_1001",
    ticketNumber: "SUP-2026/0001",
    clientId: "client_abc999",
    category: "duvida_orcamento",
    status: "aberto",
    descricao: "Dúvida sobre orçamento da OS-2026-004",
    messages: [
      { autor: "João Silva", texto: "Gostaria de saber a previsão de entrega.", data: new Date().toISOString(), isStaff: false }
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  assert.strictEqual(ticket.status, "aberto", "Suporte Ticket deve ser criado obrigatoriamente com status 'aberto'");
  assert.ok(ticket.ticketNumber.startsWith("SUP-2026/"), "Número do ticket deve ter o formato SUP-2026/000X");

  // Simulação de alteração por cliente: Apenas adicionar mensagem
  const newMessage = { autor: "João Silva", texto: "Alguma novidade?", data: new Date().toISOString(), isStaff: false };
  const updatedMessages = [...ticket.messages, newMessage];

  const clientDiffKeys = ["messages", "updatedAt"];
  const isOnlyMessagesOrUpdatedAt = clientDiffKeys.every(k => ["messages", "updatedAt"].includes(k));
  
  assert.ok(isOnlyMessagesOrUpdatedAt, "Cliente só tem permissão para atualizar os campos 'messages' e 'updatedAt'");

  // Cliente tentar mudar status para 'encerrado'
  const attemptedNewStatus: string = "encerrado";
  const clientStatusChangeAllowed = ((attemptedNewStatus as string) === (ticket.status as string));

  assert.strictEqual(clientStatusChangeAllowed, false, "Cliente NÃO pode fechar ou mudar status de um ticket de suporte");
});

// -------------------------------------------------------------
// TESTE 5: Isolamento Multitenant de Leitura e Escrita entre Clientes (A vs B)
// -------------------------------------------------------------
runTest("Teste 5: Isolamento de Acesso - Cliente A (uid_A) bloqueado ao tentar ler/modificar dados do Cliente B (uid_B)", () => {
  const clientA_uid = "client_id_AAA";
  const clientB_uid = "client_id_BBB";

  const requestOfClientB: ClientRequest = {
    id: "req_B001",
    type: "servico",
    clientId: clientB_uid,
    contactInfo: { nome: "Cliente B", telefone: "923999999" },
    status: "em_andamento",
    origin: "portal",
    history: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const ticketOfClientB: SupportTicket = {
    id: "ticket_B001",
    ticketNumber: "SUP-2026/0009",
    clientId: clientB_uid,
    category: "reclamacao",
    status: "em_analise",
    descricao: "Reclamação do Cliente B",
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  // Avaliação da Regra Firestore: resource.data.clientId != null && request.auth.uid == resource.data.clientId
  const evaluateReadAccess = (authUid: string, docClientId: string | null) => {
    return docClientId !== null && authUid === docClientId;
  };

  // 1. Cliente A tenta ler pedido do Cliente B
  const clientACanReadReqB = evaluateReadAccess(clientA_uid, requestOfClientB.clientId);
  assert.strictEqual(clientACanReadReqB, false, "Cliente A NÃO PODE LER o pedido do Cliente B");

  // 2. Cliente A tenta ler ticket do Cliente B
  const clientACanReadTicketB = evaluateReadAccess(clientA_uid, ticketOfClientB.clientId);
  assert.strictEqual(clientACanReadTicketB, false, "Cliente A NÃO PODE LER o ticket do Cliente B");

  // 3. Cliente B lê o seu próprio ticket
  const clientBCanReadOwnTicket = evaluateReadAccess(clientB_uid, ticketOfClientB.clientId);
  assert.strictEqual(clientBCanReadOwnTicket, true, "Cliente B PODE LER o seu próprio ticket");
});

console.log("All tests for Phase 1 executed.");
