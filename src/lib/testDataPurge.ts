import { db } from "../firebase";
import { collection, getDocs, query, where, deleteDoc, doc } from "firebase/firestore";

/**
 * Master target list of all collections scanned for test/simulated data.
 * Single source of truth shared by preview and purge functions.
 */
export const TARGET_TEST_COLLECTIONS = [
  "zones",
  "zoneAnalytics",
  "serviceOrders",
  "clients",
  "transactions",
  "account_transfers",
  "cash_reconciliations",
  "healthReadings",
  "healthAlerts",
  "onlinePurchases",
  "bookings",
  // Documentos fiscais ("invoices") e registos de auditoria ("audit_logs") são imutáveis
  // e nunca devem ser eliminados automaticamente por purga no cliente.
  "webhook_logs",
  "occupationalHealthRecords",
  "medicalAppointments",
  "healthFollowUps",
  "healthDevices",
  "job_postings",
  "job_applications",
  "candidates"
];

/**
 * Previews all test/simulated records across all collections without deleting anything.
 */
export async function previewTestCleanup(dbInstance: any = db): Promise<{
  totalFound: number;
  collectionsWithData: number;
  details: Record<string, number>;
}> {
  let totalFound = 0;
  let collectionsWithData = 0;
  const details: Record<string, number> = {};

  for (const collName of TARGET_TEST_COLLECTIONS) {
    try {
      const collRef = collection(dbInstance, collName);
      const [snap1, snap2] = await Promise.all([
        getDocs(query(collRef, where("isTestData", "==", true))),
        getDocs(query(collRef, where("isSimulated", "==", true)))
      ]);

      const docMap = new Map<string, any>();
      snap1.docs.forEach((d) => docMap.set(d.id, d));
      snap2.docs.forEach((d) => docMap.set(d.id, d));

      if (docMap.size > 0) {
        collectionsWithData++;
        details[collName] = docMap.size;
        totalFound += docMap.size;
      }
    } catch (err) {
      console.error(`[GlobalPurgePreview] Error inspecting collection ${collName}:`, err);
    }
  }

  return { totalFound, collectionsWithData, details };
}

/**
 * Sweeps all application collections and permanently purges any documents
 * where isTestData === true or isSimulated === true.
 */
export async function purgeAllTestData(dbInstance: any = db): Promise<{
  totalDeleted: number;
  collectionsCleaned: number;
  details: Record<string, number>;
}> {
  let totalDeleted = 0;
  let collectionsCleaned = 0;
  const details: Record<string, number> = {};

  for (const collName of TARGET_TEST_COLLECTIONS) {
    try {
      const collRef = collection(dbInstance, collName);

      // Query docs marked as test data or simulated
      const [snap1, snap2] = await Promise.all([
        getDocs(query(collRef, where("isTestData", "==", true))),
        getDocs(query(collRef, where("isSimulated", "==", true)))
      ]);

      const docMap = new Map<string, any>();
      snap1.docs.forEach((d) => docMap.set(d.id, d));
      snap2.docs.forEach((d) => docMap.set(d.id, d));

      if (docMap.size > 0) {
        collectionsCleaned++;
        let count = 0;
        for (const [id] of docMap) {
          await deleteDoc(doc(dbInstance, collName, id));
          count++;
          totalDeleted++;
        }
        details[collName] = count;
      }
    } catch (err) {
      console.error(`[GlobalPurge] Error cleaning collection ${collName}:`, err);
    }
  }

  return { totalDeleted, collectionsCleaned, details };
}
