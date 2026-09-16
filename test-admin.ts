import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const app = initializeApp({ projectId: "bukulo-geste" });
const db = getFirestore(app, "ai-studio-034be117-61c0-4a3e-91fd-6ad22b09cb4e");

async function run() {
  try {
    const users = await db.collection('users').where('role', '==', 'admin').limit(1).get();
    if (!users.empty) {
      console.log("Admin User found:", users.docs[0].id);
    } else {
      console.log("No admin user found.");
    }
  } catch (e) {
    console.error(e);
  }
}
run();
