import { FirebaseError } from 'firebase/app';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import { auth } from './config';

export interface FirebaseAuthResult {
  ok: boolean;
  uid?: string;
  code?: string;
  error?: string;
}

export function formatFirebaseAuthError(error: unknown): {
  code?: string;
  message: string;
} {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/email-already-in-use':
        return {
          code: error.code,
          message:
            'An account with this email address already exists. Please log in instead.',
        };
      case 'auth/invalid-email':
        return {
          code: error.code,
          message: 'Please enter a valid email address.',
        };
      case 'auth/weak-password':
        return {
          code: error.code,
          message:
            'Password must be at least 6 characters long and combine letters and numbers.',
        };
      case 'auth/user-not-found':
        return {
          code: error.code,
          message:
            'No registered account found for this email or phone number. Please register first.',
        };
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return {
          code: error.code,
          message: 'Incorrect email or password. Please check and try again.',
        };
      case 'auth/too-many-requests':
        return {
          code: error.code,
          message:
            'Too many failed login attempts. Please wait a moment and try again.',
        };
      case 'auth/network-request-failed':
        return {
          code: error.code,
          message:
            'Network error while contacting Firebase Authentication. Check your internet connection and try again.',
        };
      case 'auth/operation-not-allowed':
        return {
          code: error.code,
          message:
            'Email/Password sign-in is not enabled in Firebase Console (Authentication → Sign-in method).',
        };
      case 'auth/requires-recent-login':
        return {
          code: error.code,
          message:
            'Please log out and log back in again before changing your password.',
        };
      default:
        return {
          code: error.code,
          message: error.message || 'Authentication failed. Please try again.',
        };
    }
  }

  return {
    message:
      error instanceof Error
        ? error.message
        : 'Authentication failed. Please try again.',
  };
}

export async function registerWithFirebaseAuth(
  email: string,
  password: string,
  displayName: string
): Promise<FirebaseAuthResult> {
  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      email.trim(),
      password
    );
    if (displayName.trim()) {
      await updateProfile(credential.user, {
        displayName: displayName.trim(),
      }).catch(() => undefined);
    }
    return { ok: true, uid: credential.user.uid };
  } catch (error) {
    const formatted = formatFirebaseAuthError(error);
    return { ok: false, code: formatted.code, error: formatted.message };
  }
}

export async function loginWithFirebaseAuth(
  email: string,
  password: string
): Promise<FirebaseAuthResult> {
  try {
    const credential = await signInWithEmailAndPassword(
      auth,
      email.trim(),
      password
    );
    return { ok: true, uid: credential.user.uid };
  } catch (error) {
    const formatted = formatFirebaseAuthError(error);
    return { ok: false, code: formatted.code, error: formatted.message };
  }
}

export async function signOutFirebase(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Ignore sign-out errors
  }
}

export async function updateFirebasePassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    return {
      ok: false,
      error: 'No active Firebase session found. Please log in again.',
    };
  }

  try {
    const credential = EmailAuthProvider.credential(
      user.email,
      currentPassword
    );
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
    return { ok: true };
  } catch (error) {
    const formatted = formatFirebaseAuthError(error);
    if (
      formatted.code === 'auth/wrong-password' ||
      formatted.code === 'auth/invalid-credential'
    ) {
      return { ok: false, error: 'Current password is incorrect.' };
    }
    return { ok: false, error: formatted.message };
  }
}

export function subscribeToFirebaseAuth(
  callback: (user: User | null) => void
): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}
