import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, initializeFirestore, memoryLocalCache } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const db = initializeFirestore(app, { localCache: memoryLocalCache() }, (firebaseConfig as any).firestoreDatabaseId);

async function run() {
  const snapshot = await getDocs(collection(db, 'transactions'));
  const txs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  
  const tx55k = txs.filter((tx: any) => Math.abs(Number(tx.amount)) === 55000);
  console.log("Transações de 55.000:");
  tx55k.forEach((tx: any) => console.log(`ID: ${tx.id}, Tipo: ${tx.type}, Conta: ${tx.accountId}, Metodo: ${tx.paymentMethod}, Status: ${tx.status}, Desc: ${tx.description}`));
  process.exit(0);
}
run().catch(console.error);
