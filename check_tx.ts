import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, initializeFirestore, memoryLocalCache } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const db = initializeFirestore(app, { localCache: memoryLocalCache() }, (firebaseConfig as any).firestoreDatabaseId);

async function run() {
  const txRef = doc(db, 'transactions', 'pX9CURNZX1qe9NlhYy2B');
  const txSnap = await getDoc(txRef);
  console.log(txSnap.data());
  process.exit(0);
}
run().catch(console.error);
