import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, writeBatch, serverTimestamp, initializeFirestore, memoryLocalCache } from 'firebase/firestore';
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
  const batch = writeBatch(db);
  
  const idsToFixToBAI = [
    'Zej5Stmi3ZFLdmiUtuAa',
    'ea5TpWhKIUsfaCX6eRr6',
    'p5Bj7LlgpRi8hqbdMzXG',
    'uUkfRQR6U6OplmBVR0JD' // Marlene
  ];

  idsToFixToBAI.forEach(id => {
    const txRef = doc(db, 'transactions', id);
    batch.update(txRef, {
      accountId: 'conta_empresarial', // BAI
      updatedAt: serverTimestamp(),
      accountCorrectionReason: 'Script: Correção em lote para conta correta',
    });
  });

  console.log("A executar batch commit para reatribuição direta...");
  await batch.commit();
  console.log("Sucesso!");
  
  process.exit(0);
}

run().catch(console.error);
