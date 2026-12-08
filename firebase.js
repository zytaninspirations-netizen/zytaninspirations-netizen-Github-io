// Shared Firebase setup. You do not need to edit this file.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { CONFIG } from "./config.js";

export const configured = !String(CONFIG.firebase.apiKey).startsWith("PASTE");

export let db = null;
export let auth = null;

if (configured) {
  const app = initializeApp(CONFIG.firebase);
  db = getFirestore(app);
  auth = getAuth(app);
}
