import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import firebaseConfig from './firebase-applet-config.json';
import { getFirestore, doc, writeBatch, serverTimestamp, initializeFirestore, memoryLocalCache } from 'firebase/firestore';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const dbId = (firebaseConfig as any).firestoreDatabaseId;
let db = dbId ? initializeFirestore(app, { localCache: memoryLocalCache() }, dbId) : getFirestore(app);

async function run() {
  await signInWithEmailAndPassword(auth, 'josuefranciscojaime@gmail.com', '123456');
  console.log("Logged in!");
  
  const batch = writeBatch(db);
  
  const idsToFixToBAI = [
    'Zej5Stmi3ZFLdmiUtuAa',
    'ea5TpWhKIUsfaCX6eRr6',
    'p5Bj7LlgpRi8hqbdMzXG',
    'uUkfRQR6U6OplmBVR0JD'
  ];

  idsToFixToBAI.forEach(id => {
    const txRef = doc(db, 'transactions', id);
    batch.update(txRef, {
      accountId: 'conta_empresarial',
      updatedAt: serverTimestamp(),
      accountCorrectionReason: 'Script: Correção em lote para conta correta',
    });
  });

  console.log("A executar batch commit com autenticação...");
  await batch.commit();
  console.log("Sucesso!");
  
  process.exit(0);
}

run().catch(console.error);
