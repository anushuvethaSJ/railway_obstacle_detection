import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  initializeAuth,
  getAuth,
  Persistence,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  Auth,
  User,
} from 'firebase/auth';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import { getDatabase, ref, onValue, Database } from 'firebase/database';
import { FirebaseConnectionStatus, FirebaseGateTelemetry } from '../types';

const firebaseConfig = {
  apiKey:
    process.env.EXPO_PUBLIC_FIREBASE_API_KEY ||
    'AIzaSyBDsFzOyCw_e5WYPS5wHHBYbSdqxqGExDA',
  authDomain:
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    'railway-monitor-5e3a8.firebaseapp.com',
  databaseURL:
    process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL ||
    'https://railway-monitor-5e3a8-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'railway-monitor-5e3a8',
  storageBucket:
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    'railway-monitor-5e3a8.firebasestorage.app',
  messagingSenderId:
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '968249513105',
  appId:
    process.env.EXPO_PUBLIC_FIREBASE_APP_ID ||
    '1:968249513105:web:a10c4a13772f0c2bb51b30',
};

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Database | null = null;

function ensureFirebase(): { app: FirebaseApp; auth: Auth; db: Database } {
  const hadApps = getApps().length > 0;
  if (!appInstance) {
    appInstance = hadApps ? getApp() : initializeApp(firebaseConfig);
  }
  if (!authInstance) {
    if (hadApps) {
      authInstance = getAuth(appInstance);
    } else {
      try {
        // Metro resolves firebase/auth to @firebase/auth/dist/rn/index.js (which exports getReactNativePersistence)
        const { getReactNativePersistence } = require('firebase/auth') as {
          getReactNativePersistence?: (storage: typeof ReactNativeAsyncStorage) => Persistence;
        };
        authInstance = getReactNativePersistence
          ? initializeAuth(appInstance, {
              persistence: getReactNativePersistence(ReactNativeAsyncStorage),
            })
          : getAuth(appInstance);
      } catch {
        authInstance = getAuth(appInstance);
      }
    }
  }
  if (!dbInstance) {
    dbInstance = getDatabase(appInstance);
  }
  return { app: appInstance, auth: authInstance, db: dbInstance };
}

export function observeFirebaseAuth(callback: (user: User | null) => void): () => void {
  const { auth } = ensureFirebase();
  return onAuthStateChanged(auth, callback);
}

export async function signInFirebase(
  email: string,
  password: string
): Promise<{ ok: boolean; email?: string; error?: string }> {
  try {
    const { auth } = ensureFirebase();
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return { ok: true, email: cred.user.email || email.trim() };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Firebase authentication failed',
    };
  }
}

export async function signOutFirebase(): Promise<void> {
  const { auth } = ensureFirebase();
  await signOut(auth);
}

export function subscribeToGateTelemetry(
  gateModuleId: string,
  onData: (telemetry: FirebaseGateTelemetry | null) => void,
  onStatus: (status: FirebaseConnectionStatus) => void,
  onError: (message: string | null) => void
): () => void {
  const { auth, db } = ensureFirebase();
  if (!auth.currentUser) {
    onStatus('AUTH_REQUIRED');
    onError('Sign in to Firebase in Settings to stream live gate telemetry.');
    return () => {};
  }

  onStatus('CONNECTING');
  onError(null);

  const connectedRef = ref(db, '.info/connected');
  const unsubConnected = onValue(connectedRef, (snap) => {
    const connected = Boolean(snap.val());
    onStatus(connected ? 'CONNECTED' : 'DISCONNECTED');
  });

  const cleanGateId = gateModuleId.trim() || 'ESP32-GATE-01';
  const gateRef = ref(db, `gates/${cleanGateId}/latest`);
  const unsubGate = onValue(
    gateRef,
    (snapshot) => {
      const val = snapshot.val() as FirebaseGateTelemetry | null;
      onData(val);
      onError(null);
    },
    (err) => {
      onStatus('ERROR');
      onError(err.message || 'Firebase Realtime Database permission or network error');
    }
  );

  return () => {
    unsubConnected();
    unsubGate();
  };
}
