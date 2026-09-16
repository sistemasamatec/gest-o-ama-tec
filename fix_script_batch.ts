import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, writeBatch, serverTimestamp, initializeFirestore, memoryLocalCache } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const dbId = (firebaseConfig as any).firestoreDatabaseId;
let db;
if (dbId) {
  db = initializeFirestore(app, { localCache: memoryLocalCache() }, dbId);
} else {
  db = getFirestore(app);
}

async function run() {
  const snapshot = await getDocs(collection(db, 'transactions'));
  const txs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  
  const reforcos = txs.filter((tx: any) => 
    tx.description && 
    (tx.description.toLowerCase().includes('reforc') || tx.description.toLowerCase().includes('reforç')) &&
    tx.description.toLowerCase().includes('conta operacional') &&
    tx.type === 'expense' &&
    tx.status !== 'estornado' && tx.status !== 'anulado' && tx.status !== 'cancelled' &&
    !tx.isReversal
  );

  console.log(`Encontradas ${reforcos.length} transações para corrigir.`);
  if (reforcos.length === 0) {
    process.exit(0);
  }

  const batch = writeBatch(db);
  
  reforcos.forEach((tx: any) => {
    console.log(`Corrigindo TX ${tx.id}...`);
    const originalRef = doc(db, 'transactions', tx.id);
    
    // 1. Estornar a despesa incorreta
    batch.update(originalRef, {
      status: 'estornado',
      reversalReason: 'Correção administrativa: Lançamento convertido em Transferência Interna',
      updatedAt: serverTimestamp()
    });
    
    const reversalRef = doc(collection(db, 'transactions'));
    batch.set(reversalRef, {
      companyId: tx.companyId || 'amatec',
      type: 'income',
      amount: tx.amount,
      description: `[ESTORNO] ${tx.description}`,
      date: tx.date,
      category: 'Estorno',
      paymentMethod: tx.paymentMethod || 'cash',
      accountId: tx.accountId, // Mesmo local da despesa
      branchId: tx.branchId || 'main',
      isReversal: true,
      originalTransactionId: tx.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    // 2. Criar a transferência (Saída BAI)
    const transferOutRef = doc(collection(db, 'transactions'));
    batch.set(transferOutRef, {
      companyId: tx.companyId || 'amatec',
      type: 'transfer_out',
      amount: tx.amount,
      description: `[Transferência] Para Conta Gestão Operacional (Caixa) - Ref: ${tx.description}`,
      date: tx.date,
      category: 'Transferência',
      paymentMethod: 'transfer',
      accountId: 'conta_empresarial',
      branchId: tx.branchId || 'main',
      isInternalTransfer: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    // 3. Criar a transferência (Entrada Caixa)
    const transferInRef = doc(collection(db, 'transactions'));
    batch.set(transferInRef, {
      companyId: tx.companyId || 'amatec',
      type: 'transfer_in',
      amount: tx.amount,
      description: `[Transferência] De Conta Bancária BAI - Ref: ${tx.description}`,
      date: tx.date,
      category: 'Transferência',
      paymentMethod: 'cash',
      accountId: 'conta_gestao_operacional',
      branchId: tx.branchId || 'main',
      isInternalTransfer: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    // 4. Log
    const logRef = doc(collection(db, 'audit_logs'));
    batch.set(logRef, {
      action: 'BATCH_CORRECTION_TRANSFER',
      module: 'finance',
      details: `Conversão administrativa de despesa errada (TX: ${tx.id}) para Transferência Interna.`,
      metadata: { correction: 'Transferência Interna', originalTxId: tx.id },
      userId: 'system-admin-script',
      companyId: tx.companyId || 'amatec',
      timestamp: serverTimestamp()
    });
  });

  console.log("A executar batch commit...");
  await batch.commit();
  console.log("Sucesso!");
  
  process.exit(0);
}

run().catch(console.error);
