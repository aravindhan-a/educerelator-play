import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  updateProfile,
  onAuthStateChanged,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  serverTimestamp,
  increment,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { FIREBASE_CONFIG } from "./firebase-config.js";

const app            = initializeApp(FIREBASE_CONFIG);
const auth           = getAuth(app);
const db             = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

async function ensureUserDoc(user) {
  const ref  = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      name:       user.displayName || user.email.split("@")[0],
      email:      user.email,
      createdAt:  serverTimestamp(),
      lastActive: serverTimestamp(),
      progress:   {},
    });
  } else {
    await updateDoc(ref, { lastActive: serverTimestamp() });
  }
}

export function onAuthChange(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function loginWithGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  await ensureUserDoc(cred.user);
  return cred.user;
}

export async function registerUser(name, email, password) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName: name });
  await ensureUserDoc(cred.user);
  // Non-blocking: catches typo'd emails early — a wrong address here would
  // make password recovery impossible later.
  sendEmailVerification(cred.user).catch(() => {});
  return cred.user;
}

export async function loginUser(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  await ensureUserDoc(cred.user);
  return cred.user;
}

export async function logoutUser() {
  await signOut(auth);
}

export function resetPassword(email) {
  return sendPasswordResetEmail(auth, email);
}

export async function loadUserProgress(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? (snap.data().progress || null) : null;
}

export function saveUserProgress(uid, progress) {
  updateDoc(doc(db, "users", uid), { progress }).catch(() => {});
}

// Anonymous usage counters (see js/usage.js and the /usage rules in
// firestore.rules). Adds 1 to one named field on today's doc and on the
// all-time doc. Stores no ids, names or device details; works for guests.
export function bumpUsage(field) {
  const day = new Date().toISOString().slice(0, 10);
  for (const id of [day, "all"]) {
    setDoc(doc(db, "usage", id), { [field]: increment(1) }, { merge: true }).catch(() => {});
  }
}
