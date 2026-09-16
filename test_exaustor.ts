import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, initializeFirestore, memoryLocalCache } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const dbId = (firebaseConfig as any).firestoreDatabaseId;
let db = dbId ? initializeFirestore(app, { localCache: memoryLocalCache() }, dbId) : getFirestore(app);

async function run() {
  const snapshot = await getDocs(collection(db, 'transactions'));
  const txs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  
  const txExaustor = txs.filter((tx: any) => tx.description && tx.description.toLowerCase().includes('exaustor'));
  txExaustor.forEach((tx: any) => {
    console.log(`ID: ${tx.id} | Tipo: ${tx.type} | Valor: ${tx.amount} | Data: ${tx.date} | Desc: ${tx.description}`);
  });

  process.exit(0);
}
run().catch(console.error);
