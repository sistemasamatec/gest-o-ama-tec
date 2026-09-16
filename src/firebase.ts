import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  setLogLevel
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

// Silence benign Firestore internal gRPC idle stream and connection latency warnings
try {
  setLogLevel('silent');
} catch {
  // Ignore if already configured
}

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

const getFirestoreInstance = () => {
  const dbId = (firebaseConfig as any).firestoreDatabaseId;
  
  try {
    const memoryConfig = {
      localCache: memoryLocalCache(),
    };
    if (dbId) {
      return initializeFirestore(app, memoryConfig, dbId);
    } else {
      return initializeFirestore(app, memoryConfig);
    }
  } catch (fallbackErr) {
    return dbId ? getFirestore(app, dbId) : getFirestore(app);
  }
};

export const db = getFirestoreInstance();
export const storage = getStorage(app);

export { firebaseConfig };
export default app;
