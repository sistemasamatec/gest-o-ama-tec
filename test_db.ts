import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, initializeFirestore, memoryLocalCache } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const dbId = (firebaseConfig as any).firestoreDatabaseId;
let db = dbId ? initializeFirestore(app, { localCache: memoryLocalCache() }, dbId) : getFirestore(app);

async function run() {
  const ids = ['Zej5Stmi3ZFLdmiUtuAa', 'ea5TpWhKIUsfaCX6eRr6', 'p5Bj7LlgpRi8hqbdMzXG', 'uUkfRQR6U6OplmBVR0JD'];
  for (const id of ids) {
    const snap = await getDoc(doc(db, 'transactions', id));
    console.log(id, '->', snap.data()?.accountId, snap.data()?.accountCorrectionReason);
  }
  process.exit(0);
}
run().catch(console.error);
