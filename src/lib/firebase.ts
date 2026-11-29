import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { ReadingListEntry, SessionUser } from './authStore';
import { ReadingStatus } from '../types/reading';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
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

// Validate Firestore connection on startup per Firebase SDK reference
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function toSessionUser(fbUser: User): SessionUser {
  const fallbackName =
    fbUser.displayName?.trim() ||
    (fbUser.email ? fbUser.email.split('@')[0] : 'Reader');
  return {
    id: fbUser.uid,
    name: fallbackName.slice(0, 120),
    email: fbUser.email || '',
    createdAt: fbUser.metadata?.creationTime
      ? Date.parse(fbUser.metadata.creationTime) || Date.now()
      : Date.now(),
    authProvider: 'google',
    photoURL: fbUser.photoURL,
  };
}

export async function ensureFirebaseUserDocuments(fbUser: User): Promise<void> {
  const uid = fbUser.uid;
  const displayName = (
    fbUser.displayName?.trim() ||
    fbUser.email?.split('@')[0] ||
    'Reader'
  ).slice(0, 120);
  const email = (fbUser.email || '').slice(0, 254);

  const userDocRef = doc(db, 'users', uid);
  const userPath = `users/${uid}`;

  try {
    const existingProfile = await getDoc(userDocRef);
    if (!existingProfile.exists()) {
      await setDoc(userDocRef, {
        uid,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (existingProfile.data()?.displayName !== displayName) {
      await updateDoc(userDocRef, {
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  const privateRef = doc(db, 'users', uid, 'private', 'info');
  const privatePath = `users/${uid}/private/info`;
  try {
    const existingPrivate = await getDoc(privateRef);
    const provider = fbUser.providerData?.[0]?.providerId || 'google.com';
    if (!existingPrivate.exists()) {
      await setDoc(privateRef, {
        uid,
        email,
        provider: provider.slice(0, 40),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privateRef, {
        email,
        provider: provider.slice(0, 40),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export async function signInWithGooglePopup(): Promise<
  { ok: true; user: SessionUser; firebaseUser: User } | { ok: false; error: string }
> {
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    const fbUser = credential.user;
    if (!fbUser.emailVerified) {
      return {
        ok: false,
        error: 'Please use a Google account with a verified email address.',
      };
    }
    await ensureFirebaseUserDocuments(fbUser);
    return {
      ok: true,
      user: toSessionUser(fbUser),
      firebaseUser: fbUser,
    };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code)
        : '';
    if (code === 'auth/popup-closed-by-user') {
      return { ok: false, error: 'Google sign-in popup was closed before finishing.' };
    }
    if (code === 'auth/popup-blocked') {
      return {
        ok: false,
        error: 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.',
      };
    }
    if (code === 'auth/unauthorized-domain') {
      return {
        ok: false,
        error: 'This preview domain is not yet allowlisted in Firebase Authentication.',
      };
    }
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to sign in with Google right now.',
    };
  }
}

export async function signOutFirebase(): Promise<void> {
  if (auth.currentUser) {
    await signOut(auth);
  }
}

export function listenToFirebaseAuth(
  callback: (fbUser: User | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export async function fetchFirebaseReadingList(
  uid: string
): Promise<ReadingListEntry[]> {
  const path = `users/${uid}/readingList`;
  try {
    const q = query(collection(db, 'users', uid, 'readingList'), where('userId', '==', uid));
    const snap = await getDocs(q);
    const items: ReadingListEntry[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      items.push({
        bookId: String(data.bookId || docSnap.id),
        status: (data.status as ReadingStatus) || 'Want to Read',
        addedAt: toMillis(data.addedAt),
        updatedAt: toMillis(data.updatedAt),
      });
    });
    return items.sort((a, b) => b.addedAt - a.addedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeFirebaseReadingList(
  uid: string,
  onUpdate: (entries: ReadingListEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `users/${uid}/readingList`;
  const q = query(
    collection(db, 'users', uid, 'readingList'),
    where('userId', '==', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ReadingListEntry[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        items.push({
          bookId: String(data.bookId || docSnap.id),
          status: (data.status as ReadingStatus) || 'Want to Read',
          addedAt: toMillis(data.addedAt),
          updatedAt: toMillis(data.updatedAt),
        });
      });
      items.sort((a, b) => b.addedAt - a.addedAt);
      onUpdate(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function upsertFirebaseReadingListItem(
  uid: string,
  bookId: string,
  status: ReadingStatus
): Promise<void> {
  const safeBookId = bookId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `users/${uid}/readingList/${safeBookId}`;
  const itemRef = doc(db, 'users', uid, 'readingList', safeBookId);

  try {
    if (auth.currentUser) {
      await ensureFirebaseUserDocuments(auth.currentUser);
    }
    const existingSnap = await getDoc(itemRef);
    if (!existingSnap.exists()) {
      await setDoc(itemRef, {
        userId: uid,
        bookId: safeBookId,
        status,
        addedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(itemRef, {
        status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeFirebaseReadingListItem(
  uid: string,
  bookId: string
): Promise<void> {
  const safeBookId = bookId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `users/${uid}/readingList/${safeBookId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'readingList', safeBookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
