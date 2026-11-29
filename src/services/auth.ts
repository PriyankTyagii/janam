/**
 * Sign-in with Firebase Authentication (email + password, and Google).
 * The web config below is public by design: it names the project, it is not a secret.
 * Access is controlled in the Firebase console (enabled providers, authorised domains).
 * Analytics is deliberately not loaded: no tracking in a clinical tool.
 */
import { initializeApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword, getAuth, GoogleAuthProvider, onAuthStateChanged, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile, type User,
} from 'firebase/auth'
import { createStore, useStore } from '../store/store'

const firebaseConfig = {
  apiKey: 'AIzaSyDCyfWYwqc6AId0B_J1z7QwX3Oz4i-uwCo',
  authDomain: 'first-app-7b879.firebaseapp.com',
  projectId: 'first-app-7b879',
  storageBucket: 'first-app-7b879.firebasestorage.app',
  messagingSenderId: '1020056010437',
  appId: '1:1020056010437:web:c8d61c6e11ea25c2303aac',
}

const app = initializeApp(firebaseConfig)
const auth = getAuth(app)

export interface AuthState {
  status: 'loading' | 'signed-out' | 'signed-in' | 'guest'
  name: string | null
  email: string | null
  photo: string | null
}

const GUEST_KEY = 'janam:guest'

export const authState = createStore<AuthState>({ status: 'loading', name: null, email: null, photo: null })
export const useAuth = () => useStore(authState)

function fromUser(u: User | null): AuthState {
  if (u) return { status: 'signed-in', name: u.displayName, email: u.email, photo: u.photoURL }
  if (sessionStorage.getItem(GUEST_KEY)) return { status: 'guest', name: null, email: null, photo: null }
  return { status: 'signed-out', name: null, email: null, photo: null }
}

// A shareable "?guest=1" link opens the app straight away (for judges, demos and tests).
if (new URLSearchParams(location.search).has('guest')) sessionStorage.setItem(GUEST_KEY, '1')

onAuthStateChanged(auth, (u) => authState.set(fromUser(u)))

/** Plain-language messages for the errors a nurse can actually hit. */
export function authMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? ''
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'That email and password do not match. Check them, or reset your password.'
  if (code.includes('email-already-in-use')) return 'An account with this email already exists. Sign in instead.'
  if (code.includes('weak-password')) return 'Use at least 6 characters for the password.'
  if (code.includes('invalid-email')) return 'Enter a full email address, like name@hospital.in.'
  if (code.includes('too-many-requests')) return 'Too many attempts. Wait a minute and try again.'
  if (code.includes('network-request-failed')) return 'No internet connection. Check the network and try again.'
  if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) return ''
  if (code.includes('popup-blocked')) return 'The browser blocked the sign-in window. Allow pop-ups for this site.'
  if (code.includes('operation-not-allowed') || code.includes('unauthorized-domain')) return 'Google sign-in is not switched on for this site yet. Use email and password.'
  return 'Sign-in did not work. Try again.'
}

export async function signInEmail(email: string, password: string) {
  await signInWithEmailAndPassword(auth, email.trim(), password)
}

export async function signUpEmail(name: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
  if (name.trim()) {
    // Firebase reports the new user before the name is saved: save it, reload, then publish.
    await updateProfile(cred.user, { displayName: name.trim() })
    await cred.user.reload()
    authState.set({ ...fromUser(auth.currentUser ?? cred.user), name: name.trim() })
  }
}

export async function signInGoogle() {
  await signInWithPopup(auth, new GoogleAuthProvider())
}

export async function resetPassword(email: string) {
  await sendPasswordResetEmail(auth, email.trim())
}

/** Look around without an account: demo data only, nothing tied to a person. */
export function continueAsGuest() {
  sessionStorage.setItem(GUEST_KEY, '1')
  authState.set(fromUser(null))
}

export async function signOutUser() {
  sessionStorage.removeItem(GUEST_KEY)
  await signOut(auth)
  authState.set(fromUser(null))
}
