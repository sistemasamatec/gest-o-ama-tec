import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const dbId = (firebaseConfig as any).firestoreDatabaseId || "ai-studio-034be117-61c0-4a3e-91fd-6ad22b09cb4e";
const db = getFirestore(app, dbId);

async function inspectCounts() {
  try {
    const snap = await getDocs(collection(db, 'equipment'));
    console.log(`Total documents in 'equipment' collection: ${snap.size}`);
    
    let countClientIdOnly = 0;
    let countClienteIdOnly = 0;
    let countBoth = 0;
    let countNeither = 0;

    snap.forEach(doc => {
      const data = doc.data();
      const hasClientId = data.hasOwnProperty('clientId') && data.clientId !== undefined && data.clientId !== null && data.clientId !== '';
      const hasClienteId = data.hasOwnProperty('clienteId') && data.clienteId !== undefined && data.clienteId !== null && data.clienteId !== '';

      if (hasClientId && hasClienteId) {
        countBoth++;
      } else if (hasClientId) {
        countClientIdOnly++;
      } else if (hasClienteId) {
        countClienteIdOnly++;
      } else {
        countNeither++;
      }
    });

    console.log(`- Documents with 'clientId' ONLY: ${countClientIdOnly}`);
    console.log(`- Documents with 'clienteId' ONLY: ${countClienteIdOnly}`);
    console.log(`- Documents with BOTH 'clientId' and 'clienteId': ${countBoth}`);
    console.log(`- Documents with NEITHER (orphaned): ${countNeither}`);
  } catch (error) {
    console.error("Error performing count inspection:", error);
  }
}

inspectCounts();
