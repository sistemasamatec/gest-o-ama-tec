// Just to be sure the previous updates went through when I deployed rules? Let's check
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, initializeFirestore, memoryLocalCache } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const dbId = (firebaseConfig as any).firestoreDatabaseId;
let db = dbId ? initializeFirestore(app, { localCache: memoryLocalCache() }, dbId) : getFirestore(app);

async function run() {
  const txRef = doc(db, 'transactions', 'Zej5Stmi3ZFLdmiUtuAa');
  const snap = await getDoc(txRef);
  console.log("Account ID for Zej5... is:", snap.data()?.accountId);
  process.exit(0);
}
run().catch(console.error);
