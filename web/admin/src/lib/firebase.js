// Sign-in and the database, through the Firebase web SDK. Loaded only once the settings are known.
import { initializeApp } from '@firebase/app';
import {
  browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged,
  sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut,
} from '@firebase/auth';
import { getFirestore } from '@firebase/firestore/lite';
import { makeStore } from './store.js';

const WRONG = 'The email or the password is not right.';
const MESSAGES = {
  'auth/invalid-credential': WRONG,
  'auth/invalid-login-credentials': WRONG,
  'auth/wrong-password': WRONG,
  'auth/user-not-found': WRONG,
  'auth/invalid-email': 'This does not look like an email address.',
  'auth/missing-email': 'Please write your email address first.',
  'auth/missing-password': 'Please write your password.',
  'auth/user-disabled': 'This account has been closed.',
  'auth/too-many-requests': 'That was tried too often. Please wait a few minutes.',
  'auth/network-request-failed': 'The sign-in service could not be reached. Please check your connection and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this page, or use your email.',
};
const CLOSED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);

/** Runs a sign-in step. false when the person closed the window; throws an error with words for the reader. */
async function step(work) {
  try {
    await work();
    return true;
  } catch (error) {
    if (CLOSED.has(error.code)) return false;
    throw new Error(MESSAGES[error.code] ?? 'Signing in did not work just now. Please try again, or use the other way to sign in.');
  }
}

/** config: the `firebase` part of GET /v1/site-config. -> { auth, store } */
export function start(config) {
  const app = initializeApp(config);
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
  const google = () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return provider;
  };
  return {
    auth: {
      /** tell(person): { email, verified } or null, now and whenever it changes. */
      watch: (tell) => onAuthStateChanged(auth, (user) => tell(user && { email: user.email ?? '', verified: user.emailVerified })),
      withGoogle: () => step(() => signInWithPopup(auth, google())),
      withPassword: (email, password) => step(() => signInWithEmailAndPassword(auth, email, password)),
      /** Never says whether an account exists for the address. */
      reset: (email) => step(() => sendPasswordResetEmail(auth, email).catch((error) => { if (error.code !== 'auth/user-not-found') throw error; })),
      confirmEmail: () => step(() => sendEmailVerification(auth.currentUser)),
      signOut: () => signOut(auth),
    },
    store: makeStore(getFirestore(app), () => auth.currentUser?.uid),
  };
}
