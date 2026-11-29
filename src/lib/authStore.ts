import { ReadingStatus } from '../types/reading';
import { idbGetState, idbSetState } from './offlineDb';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: number;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  createdAt: number;
  authProvider?: 'local' | 'google' | 'firebase';
  photoURL?: string | null;
}

export interface ReadingListEntry {
  bookId: string;
  status: ReadingStatus;
  addedAt: number;
  updatedAt: number;
}

export interface PendingAddAction {
  type: 'add-to-read';
  bookId: string;
  returnTo: string;
  createdAt: number;
}

const ACCOUNTS_KEY = 'folio-room-accounts-v1';
const SESSION_KEY = 'folio-room-session-v1';
const PENDING_ACTION_KEY = 'folio-room-pending-action-v1';

function readingListKey(userId: string): string {
  return `folio-room-reading-list-${userId}-v1`;
}

// Deterministic lightweight hash for local browser account verification
export function hashPassword(raw: string): string {
  let h1 = 0xdeadbeef ^ raw.length;
  let h2 = 0x41c6ce57 ^ raw.length;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0)
    .toString(16)
    .padStart(8, '0')}`;
}

export const DEMO_READER_CREDENTIALS = {
  name: 'Clara Lin',
  email: 'reader@folioroom.local',
  password: 'folio1234',
};

function seedDemoAccountIfEmpty(): UserAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserAccount[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage read error
  }

  const demoAccount: UserAccount = {
    id: 'user-demo-clara',
    name: DEMO_READER_CREDENTIALS.name,
    email: DEMO_READER_CREDENTIALS.email,
    passwordHash: hashPassword(DEMO_READER_CREDENTIALS.password),
    createdAt: Date.now() - 86400000 * 14,
  };
  const initialAccounts = [demoAccount];
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(initialAccounts));
    const demoListKey = readingListKey(demoAccount.id);
    if (!localStorage.getItem(demoListKey)) {
      const starterList: ReadingListEntry[] = [
        {
          bookId: 'piranesi',
          status: 'Reading',
          addedAt: Date.now() - 86400000 * 5,
          updatedAt: Date.now() - 86400000 * 1,
        },
        {
          bookId: 'persuasion',
          status: 'Want to Read',
          addedAt: Date.now() - 86400000 * 3,
          updatedAt: Date.now() - 86400000 * 3,
        },
      ];
      localStorage.setItem(demoListKey, JSON.stringify(starterList));
    }
  } catch {
    // ignore storage write error
  }
  return initialAccounts;
}

export function getAccounts(): UserAccount[] {
  return seedDemoAccountIfEmpty();
}

export function getStoredSession(): SessionUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessionUser;
    if (!parsed?.id || !parsed?.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function persistSession(user: SessionUser | null): void {
  try {
    if (user) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore
  }
  void idbSetState('session', user);
}

export function signInWithCredentials(
  email: string,
  password: string
): { ok: true; user: SessionUser } | { ok: false; error: string } {
  const cleanEmail = email.trim().toLowerCase();
  const accounts = getAccounts();
  const found = accounts.find((a) => a.email.toLowerCase() === cleanEmail);
  if (!found) {
    return {
      ok: false,
      error: 'No reader account matches that email address.',
    };
  }
  if (found.passwordHash !== hashPassword(password)) {
    return {
      ok: false,
      error: 'Incorrect password. Please try again.',
    };
  }
  const session: SessionUser = {
    id: found.id,
    name: found.name,
    email: found.email,
    createdAt: found.createdAt,
    authProvider: 'local',
  };
  persistSession(session);
  return { ok: true, user: session };
}

export function signUpWithDetails(
  name: string,
  email: string,
  password: string
): { ok: true; user: SessionUser } | { ok: false; error: string } {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (cleanName.length < 2) {
    return { ok: false, error: 'Please enter your name (at least 2 characters).' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (password.length < 6) {
    return {
      ok: false,
      error: 'Please choose a password of at least 6 characters.',
    };
  }

  const accounts = getAccounts();
  if (accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
    return {
      ok: false,
      error: 'An account with this email already exists. Try signing in instead.',
    };
  }

  const newAccount: UserAccount = {
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    email: cleanEmail,
    passwordHash: hashPassword(password),
    createdAt: Date.now(),
  };

  const nextAccounts = [newAccount, ...accounts];
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(nextAccounts));
  } catch {
    return { ok: false, error: 'Unable to store account in this browser.' };
  }

  const session: SessionUser = {
    id: newAccount.id,
    name: newAccount.name,
    email: newAccount.email,
    createdAt: newAccount.createdAt,
    authProvider: 'local',
  };
  persistSession(session);
  return { ok: true, user: session };
}

export function loadUserReadingList(userId: string): ReadingListEntry[] {
  try {
    const raw = localStorage.getItem(readingListKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ReadingListEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUserReadingList(
  userId: string,
  entries: ReadingListEntry[]
): void {
  try {
    localStorage.setItem(readingListKey(userId), JSON.stringify(entries));
  } catch {
    // ignore
  }
  void idbSetState(`reading-list-${userId}`, entries);
}

export async function hydrateUserReadingListFromIdb(
  userId: string
): Promise<ReadingListEntry[] | null> {
  return idbGetState<ReadingListEntry[]>(`reading-list-${userId}`);
}

export function setPendingAction(action: PendingAddAction | null): void {
  try {
    if (action) {
      sessionStorage.setItem(PENDING_ACTION_KEY, JSON.stringify(action));
    } else {
      sessionStorage.removeItem(PENDING_ACTION_KEY);
    }
  } catch {
    // ignore
  }
}

export function getPendingAction(): PendingAddAction | null {
  try {
    const raw = sessionStorage.getItem(PENDING_ACTION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PendingAddAction;
  } catch {
    return null;
  }
}
