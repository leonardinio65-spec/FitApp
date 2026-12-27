import { initializeApp } from 'firebase/app';
import { getAuth, deleteUser, GoogleAuthProvider, reauthenticateWithPopup, signInWithPopup, signOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Import the Firebase configuration
import firebaseConfig from '../firebase-applet-config.json';

// Initialize Firebase SDK
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const signInWithGoogle = async () => {
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (error) {
    console.error("Error signing in with Google", error);
    throw error;
  }
};

/** Firebase deletes a sign-in only shortly after it was used. False when the Google window was closed. */
export const confirmSignIn = async (): Promise<boolean> => {
  try {
    await reauthenticateWithPopup(auth.currentUser!, googleProvider);
    return true;
  } catch (error) {
    const { code } = error as { code?: string };
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' || code === 'auth/user-mismatch') return false;
    throw error;
  }
};

export const deleteSignIn = () => deleteUser(auth.currentUser!);

export const logOut = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Error signing out", error);
  }
};
