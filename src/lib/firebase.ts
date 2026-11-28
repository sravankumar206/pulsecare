import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, OAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const appleProvider = new OAuthProvider('apple.com');
appleProvider.addScope('email');
appleProvider.addScope('name');

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message : String(err);

  switch (code) {
    case 'auth/invalid-email':
      return 'Invalid Email — Please enter a valid email address.';
    case 'auth/wrong-password':
      return 'Wrong Password — The password you entered is incorrect.';
    case 'auth/invalid-credential':
      return 'Invalid Credentials — Email or password does not match our records.';
    case 'auth/user-not-found':
      return 'Account Not Found — No account exists with that email address.';
    case 'auth/weak-password':
      return 'Weak Password — Please use at least 8 characters with uppercase, numbers, and symbols.';
    case 'auth/email-already-in-use':
      return 'Email Already Exists — An account with this email is already registered.';
    case 'auth/network-request-failed':
      return 'Network Error — Please check your internet connection and try again.';
    case 'auth/too-many-requests':
      return 'Too Many Attempts — Please wait a few minutes before trying again.';
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Domain Not Authorized (${host}) — Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains, or sign in with Email & Password.`;
    }
    case 'auth/popup-blocked':
      return 'Popup Blocked — Please allow popups for this site in your browser and try Google/Apple Sign-In again.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in popup was superseded by another request. Please try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing authentication.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not yet enabled in the Firebase Console (Authentication → Sign-in method).';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact support for assistance.';
    default:
      if (msg.toLowerCase().includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        return `Domain Not Authorized (${host}) — Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains, or sign in with Email & Password.`;
      }
      if (msg.toLowerCase().includes('network')) {
        return 'Network Error — Please check your connection.';
      }
      return msg || 'Server Error — Something went wrong during authentication.';
  }
}
