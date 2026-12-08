import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  doc,
  getDocFromServer,
  setLogLevel,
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

  // Enable persistent IndexedDB cache (multi-tab safe) so Firestore reads/writes work seamlessly offline
  try {
    const persistentConfig = {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
      ignoreUndefinedProperties: true,
    };
    return dbId
      ? initializeFirestore(app, persistentConfig, dbId)
      : initializeFirestore(app, persistentConfig);
  } catch {
    try {
      const singleTabConfig = {
        localCache: persistentLocalCache(),
        ignoreUndefinedProperties: true,
      };
      return dbId
        ? initializeFirestore(app, singleTabConfig, dbId)
        : initializeFirestore(app, singleTabConfig);
    } catch {
      try {
        const memoryConfig = {
          localCache: memoryLocalCache(),
          ignoreUndefinedProperties: true,
        };
        return dbId
          ? initializeFirestore(app, memoryConfig, dbId)
          : initializeFirestore(app, memoryConfig);
      } catch {
        return dbId ? getFirestore(app, dbId) : getFirestore(app);
      }
    }
  }
};

export const db = getFirestoreInstance();
export const storage = getStorage(app);
try {
  storage.maxUploadRetryTime = 8000;
  storage.maxOperationRetryTime = 8000;
} catch {
  // Ignore if unsupported in test/SSR environment
}

// Connection check when online; safely skips when offline so offline boot never fails
export async function testFirestoreConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore operando em modo offline com cache persistente.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testFirestoreConnection();
}

export { firebaseConfig };
export default app;
