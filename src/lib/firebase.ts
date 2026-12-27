import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

// Shiva's FinTrack Firebase web config (project fin-track-aa125), wired in
// so a fresh unzip runs without a .env file. This is a public web config,
// not a secret — data security comes from Firebase Authentication plus the
// owner-only Firestore rules in firestore.rules.
// To point the app at a different Firebase project, set the VITE_FIREBASE_*
// variables in .env (see .env.example); env values take priority.
const fallbackConfig = {
  apiKey: 'AIzaSyDwHpdvd0tJ4CudiT5Wcsy3Bm1xRvSUtVs',
  authDomain: 'fin-track-aa125.firebaseapp.com',
  projectId: 'fin-track-aa125',
  storageBucket: 'fin-track-aa125.firebasestorage.app',
  messagingSenderId: '1006245610000',
  appId: '1:1006245610000:web:eb594edad2247ffd5c8095',
};

const config = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) || fallbackConfig.apiKey,
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) || fallbackConfig.authDomain,
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) || fallbackConfig.projectId,
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) || fallbackConfig.storageBucket,
  messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) || fallbackConfig.messagingSenderId,
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) || fallbackConfig.appId,
};

export const isFirebaseConfigured = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(config);
  auth = getAuth(app);
  db = getFirestore(app);
}

export { app, auth, db };
