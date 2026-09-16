const admin = require("firebase-admin");
const serviceAccount = require("./firebase-applet-config.json");

// Mock admin initialization using the public web config? No, that won't work.
// I can just disable the rule for a second, run it, and re-enable it. Or I can run a node script that signs in using the test account.
