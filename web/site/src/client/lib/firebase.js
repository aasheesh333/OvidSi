// Firebase sign-in, loaded only by the pages that need it.

import { initializeApp } from '@firebase/app';
import {
  browserLocalPersistence, browserPopupRedirectResolver, EmailAuthProvider, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged,
  reauthenticateWithCredential, reauthenticateWithPopup, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut,
} from '@firebase/auth';

const WRONG = 'The email or the password is not right.';
const MESSAGES = {
  'auth/invalid-credential': WRONG,
  'auth/invalid-login-credentials': WRONG,
  'auth/wrong-password': WRONG,
  'auth/user-not-found': WRONG,
  'auth/invalid-email': 'This does not look like an email address.',
  'auth/missing-email': 'Please write your email address first.',
  'auth/missing-password': 'Please write your password.',
  'auth/user-disabled': 'This account has been closed. Please write to us if you think that is a mistake.',
  'auth/too-many-requests': 'That was tried too often. Please wait a few minutes, or reset your password.',
  'auth/network-request-failed': 'We could not reach the sign-in service. Please check your connection and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this website, or use your email.',
  'auth/user-mismatch': 'That is a different account. Please use the one you are signed in with.',
};
const CLOSED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);

/** Runs a sign-in step. false when the person closed the window; throws an error with words for the reader. */
async function step(work) {
  try {
    await work();
    return true;
  } catch (error) {
    if (CLOSED.has(error.code)) return false;
    console.warn(error.code ?? error);
    throw new Error(MESSAGES[error.code] ?? 'Signing in did not work just now. Please try again, or use the other way to sign in.');
  }
}

export function startAuth(config) {
  const auth = initializeAuth(initializeApp(config), { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
  const google = () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return provider;
  };
  const now = () => auth.currentUser;
  return {
    /** user: { email, name, password } where password says how they sign in, or null. */
    watch: (tell) => onAuthStateChanged(auth, (user) => tell(user && { email: user.email ?? '', name: user.displayName ?? '', password: user.providerData.some((info) => info.providerId === 'password') })),
    withGoogle: () => step(() => signInWithPopup(auth, google())),
    withPassword: (email, password) => step(() => signInWithEmailAndPassword(auth, email, password)),
    againWithGoogle: () => step(async () => { await reauthenticateWithPopup(now(), google()); await now().getIdToken(true); }),
    againWithPassword: (password) => step(async () => { await reauthenticateWithCredential(now(), EmailAuthProvider.credential(now().email, password)); await now().getIdToken(true); }),
    /** Never says whether an account exists for the address. */
    reset: (email) => step(() => sendPasswordResetEmail(auth, email).catch((error) => { if (error.code !== 'auth/user-not-found') throw error; })),
    signOut: () => signOut(auth),
    token: () => now().getIdToken(),
    /** Seconds since the person last proved who they are. */
    age: async () => Date.now() / 1000 - Date.parse((await now().getIdTokenResult()).authTime) / 1000,
  };
}
