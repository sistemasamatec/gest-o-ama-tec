import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, initializeFirestore, memoryLocalCache } from 'firebase/firestore';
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

  console.log(`=== ENCONTRADAS ${reforcos.length} TRANSAÇÕES ALVO PARA CORREÇÃO ===`);
  reforcos.forEach((tx: any) => {
    console.log(`- ID: ${tx.id} | Data: ${tx.date} | Valor: ${tx.amount}Kz`);
    console.log(`  Conta Origem (errada): ${tx.accountId || 'undefined'}`);
    console.log(`  Descrição: ${tx.description}`);
    console.log(`-----------------------------------------------------`);
  });
  
  process.exit(0);
}

run().catch(console.error);
