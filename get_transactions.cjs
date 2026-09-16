const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Since we don't have service account credentials in the container usually, 
// let's check if there is a serviceAccountKey.json or similar.
