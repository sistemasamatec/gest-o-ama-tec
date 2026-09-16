import { db } from "../firebase";
import { doc, setDoc, deleteDoc, connectFirestoreEmulator } from "firebase/firestore";
import { createIdempotentTransaction } from "../lib/financialAccounts";

// 2. Proteção Operacional: Forçar a execução APENAS contra o emulador local
// Isto garante que testes que crashem a meio não deixem lixo na base de dados de produção da AGT.
try {
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  console.log("🔧 Ambiente Seguro: Conectado ao Firestore Emulator (localhost:8080).");
} catch (e) {
  console.error("❌ ERRO: Não foi possível ligar ao Firestore Emulator. O teste será abortado para proteger a BD de produção.");
  process.exit(1);
}

async function runTest() {
  console.log("🚀 Iniciando Teste de Idempotência e Concorrência (AUD-006)...");
  
  const testInvoiceId = `test_inv_${Date.now()}`;
  const testPaymentId = `pay_inv_${testInvoiceId}`;
  
  // 1. Correção do Bug de ID: A função calcula `tx_pay_${paymentId}` se paymentId existir.
  const baseDocId = `tx_pay_${testPaymentId}`; 
  
  try {
    // Setup: Criar uma transação original já "estornada" no ID exato que a função vai procurar
    const originalDocRef = doc(db, "transactions", baseDocId);
    await setDoc(originalDocRef, {
      id: baseDocId,
      status: "estornado",
      amount: 1000,
      invoiceId: testInvoiceId,
      testFlag: true
    });
    console.log(`✅ Setup: Transação original criada como 'estornado' (${baseDocId})`);

    // Disparar duas tentativas de repagamento concorrentes
    console.log("⚡ Disparando 2 chamadas concorrentes para simular duplo-clique no repagamento...");
    
    // transactionData tem agora o paymentId correto para forçar o caminho de concorrência com estorno
    const transactionData = {
      invoiceId: testInvoiceId,
      paymentId: testPaymentId,
      sourceType: "invoice_payment",
      sourceId: testInvoiceId,
      type: "income" as "income",
      amount: 1000,
      status: "completed",
      paymentMethod: "Numerário",
      testFlag: true
    };

    const [res1, res2] = await Promise.all([
      createIdempotentTransaction(db, transactionData as any),
      createIdempotentTransaction(db, transactionData as any)
    ]);

    console.log("Resultados da concorrência:");
    console.log("  Thread 1:", res1);
    console.log("  Thread 2:", res2);

    // Asserções
    const successCount = [res1.created, res2.created].filter(Boolean).length;
    if (successCount === 1) {
      console.log("🎉 SUCESSO: Apenas 1 transação foi criada, validando com êxito a cadeia nextAttemptId!");
    } else {
      console.error(`❌ FALHA: Foram criadas ${successCount} transações em vez de apenas 1.`);
      process.exit(1);
    }

    // Limpar os documentos de teste para não sujar a BD
    const createdId = res1.created ? res1.transactionId : res2.transactionId;
    await deleteDoc(doc(db, "transactions", createdId));
    await deleteDoc(originalDocRef);

  } catch (err) {
    console.error("❌ ERRO NO TESTE:", err);
    process.exit(1);
  } finally {
    console.log("🧹 Limpeza concluída e teste finalizado.");
    process.exit(0);
  }
}

runTest();
