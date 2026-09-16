import { auth, db } from './firebase';
import { disableNetwork } from 'firebase/firestore';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

export function cleanForFirestore(obj: any): any {
  if (obj === undefined) return null;
  if (obj === null) return null;
  if (Array.isArray(obj)) return obj.map(cleanForFirestore);
  
  if (typeof obj === 'object') {
    // Keep File, Date, FieldValue, Timestamp as is
    if (obj instanceof Date || obj instanceof File) return obj;
    if (obj.constructor && obj.constructor.name !== 'Object' && obj.constructor.name !== 'Array') return obj;
    
    const result: any = {};
    for (const key of Object.keys(obj)) {
      if (obj[key] === undefined) {
        result[key] = null;
      } else {
        result[key] = cleanForFirestore(obj[key]);
      }
    }
    return result;
  }
  
  return obj;
}

export function isQuotaExceededError(error: unknown): boolean {
  const errStr = error instanceof Error ? error.message : String(error);
  const code = (error as any)?.code;
  return (
    errStr.includes("Quota limit exceeded") ||
    errStr.includes("Quota exceeded") ||
    errStr.includes("quota-exceeded") ||
    errStr.includes("RESOURCE_EXHAUSTED") ||
    code === "resource-exhausted"
  );
}

let quotaExceededHandled = false;

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errStr = error instanceof Error ? error.message : String(error);
  const quotaError = isQuotaExceededError(error);

  if (quotaError && !quotaExceededHandled) {
    quotaExceededHandled = true;
    console.warn("Firestore Quota Exceeded detected. Switching SDK to offline mode...");
    if (typeof localStorage !== "undefined") {
      localStorage.setItem("quotaExceededMode", "true");
    }
    disableNetwork(db).catch((e) => console.warn("Error disabling network after quota exceeded:", e));
  }

  const errInfo: FirestoreErrorInfo = {
    error: errStr,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  
  const jsonError = JSON.stringify(errInfo);
  if (operationType === OperationType.LIST || quotaError) {
    console.warn('Firestore Warning/Quota:', jsonError);
  } else {
    console.error('Firestore Error Details:', jsonError);
  }
}

