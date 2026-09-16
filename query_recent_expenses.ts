import { initializeApp } from "firebase/app";
import { getFirestore, collection, query, where, getDocs, orderBy, limit } from "firebase/firestore";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import fs from "fs";

const config = JSON.parse(fs.readFileSync("firebase-applet-config.json", "utf-8"));
const app = initializeApp(config);
const db = getFirestore(app);
const auth = getAuth(app);

async function run() {
  await signInWithEmailAndPassword(auth, "josuefranciscojaime@gmail.com", "ama2024tec");
  const q = query(
    collection(db, "transactions"),
    where("type", "==", "expense"),
    orderBy("createdAt", "desc"),
    limit(20)
  );
  
  const snap = await getDocs(q);
  console.log(`Found ${snap.docs.length} expenses`);
  snap.docs.forEach((doc, i) => {
    const data = doc.data();
    console.log(`[${i+1}] ID: ${doc.id}`);
    console.log(`    Date: ${data.date} | Amount: ${data.amount}`);
    console.log(`    Payment Method: ${data.paymentMethod}`);
    console.log(`    Account ID: ${data.accountId}`);
    console.log(`    Source/Desc: ${data.description}`);
    console.log(`    Category: ${data.category}`);
  });
  process.exit(0);
}

run().catch(e => { console.error(e); process.exit(1); });
