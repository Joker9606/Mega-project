import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAnalytics,
  isSupported,
  logEvent,
  type Analytics,
} from 'firebase/analytics';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyBhE_14MqKX29Tkd0uAfdxoEPR1r2ocArg',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    'mega-project-64535.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'mega-project-64535',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    'mega-project-64535.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '344187244832',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:344187244832:web:c8e62b714bd95e9d168745',
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-GYQ2KTDKPL',
};

export const app: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth: Auth = getAuth(app);
export const db: Firestore = getFirestore(app);

let cachedAnalytics: Analytics | null = null;

export const analyticsPromise: Promise<Analytics | null> =
  typeof window !== 'undefined'
    ? isSupported()
        .then((supported) => {
          if (!supported) return null;
          cachedAnalytics = getAnalytics(app);
          return cachedAnalytics;
        })
        .catch(() => null)
    : Promise.resolve(null);

/**
 * Safely logs an event to Firebase Analytics when supported and available.
 */
export function logAppEvent(
  eventName: string,
  eventParams?: Record<string, string | number | boolean>
): void {
  if (cachedAnalytics) {
    try {
      logEvent(cachedAnalytics, eventName, eventParams);
    } catch {
      // Ignore analytics errors
    }
    return;
  }

  void analyticsPromise.then((instance) => {
    if (!instance) return;
    try {
      logEvent(instance, eventName, eventParams);
    } catch {
      // Ignore analytics errors
    }
  });
}
