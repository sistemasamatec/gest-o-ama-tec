import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, initializeFirestore, memoryLocalCache } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const db = initializeFirestore(app, { localCache: memoryLocalCache() }, (firebaseConfig as any).firestoreDatabaseId);

async function run() {
  const snapshot = await getDocs(collection(db, 'transactions'));
  const txs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  
  const tx55k = txs.filter((tx: any) => Math.abs(Number(tx.amount)) === 55000);
  console.log("=== TRANSAÇÕES DE 55.000 ===");
  tx55k.forEach((tx: any) => {
    console.log(`\nID: ${tx.id}`);
    console.log(`Tipo: ${tx.type}`);
    console.log(`Valor: ${tx.amount}`);
    console.log(`Conta Gravada: ${tx.accountId}`);
    console.log(`Método: ${tx.paymentMethod}`);
    console.log(`Descrição: ${tx.description}`);
    console.log(`Data: ${tx.date}`);
    console.log(`Categoria: ${tx.category}`);
  });
  
  // O utilizador disse: "gerou despesa na conta operacional, fez um crédito de -55 na conta operacional"
  // Referenciando a reparação exaustor
  console.log("\n=== TRANSAÇÕES COM 'exaustor' ===");
  const txExaustor = txs.filter((tx: any) => tx.description && tx.description.toLowerCase().includes('exaustor'));
  txExaustor.forEach((tx: any) => {
    console.log(`\nID: ${tx.id}`);
    console.log(`Tipo: ${tx.type}`);
    console.log(`Valor: ${tx.amount}`);
    console.log(`Conta Gravada: ${tx.accountId}`);
    console.log(`Método: ${tx.paymentMethod}`);
    console.log(`Descrição: ${tx.description}`);
    console.log(`Data: ${tx.date}`);
  });

  process.exit(0);
}
run().catch(console.error);
