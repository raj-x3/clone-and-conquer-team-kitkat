import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  SessionUser,
  getStoredSession,
  persistSession,
  signInWithCredentials,
} from '../lib/authStore';
import {
  ensureFirebaseUserDocuments,
  listenToFirebaseAuth,
  resolveGoogleRedirectResult,
  sendFirebasePasswordReset,
  signInWithFirebaseEmail,
  signInWithGooglePopup,
  signOutFirebase,
  signUpWithFirebaseEmail,
  toSessionUser,
} from '../lib/firebase';

export interface AuthActionResult {
  ok: boolean;
  user?: SessionUser;
  error?: string;
  redirected?: boolean;
}

interface AuthContextValue {
  currentUser: SessionUser | null;
  isAuthenticated: boolean;
  authLoading: boolean;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (name: string, email: string, password: string) => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  setSessionUser: (user: SessionUser | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(() =>
    getStoredSession()
  );
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;

    // Handle redirect-based Google sign-in callback if returning from OAuth redirect
    void resolveGoogleRedirectResult().then((redirectUser) => {
      if (!active || !redirectUser) return;
      persistSession(redirectUser);
      setCurrentUser(redirectUser);
      setAuthLoading(false);
    });

    const unsubscribe = listenToFirebaseAuth((fbUser) => {
      if (!active) return;
      if (fbUser) {
        const session = toSessionUser(fbUser);
        persistSession(session);
        setCurrentUser(session);
        setAuthLoading(false);
        void ensureFirebaseUserDocuments(fbUser).catch((err) => {
          console.warn('Firestore profile sync warning:', err);
        });
      } else {
        const stored = getStoredSession();
        if (stored?.authProvider === 'local') {
          // Preserve explicit local/demo session
          setCurrentUser(stored);
        } else {
          persistSession(null);
          setCurrentUser(null);
        }
        setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const fbRes = await signInWithFirebaseEmail(email, password);
      if (fbRes.ok) {
        persistSession(fbRes.user);
        setCurrentUser(fbRes.user);
        return { ok: true, user: fbRes.user };
      }

      // Fall back to existing local/demo accounts (e.g. reader@folioroom.local)
      // when Firebase does not have the legacy account or Email/Password is disabled.
      if (
        fbRes.code === 'auth/user-not-found' ||
        fbRes.code === 'auth/invalid-credential' ||
        fbRes.code === 'auth/operation-not-allowed'
      ) {
        const localRes = signInWithCredentials(email, password);
        if (localRes.ok) {
          persistSession(localRes.user);
          setCurrentUser(localRes.user);
          return { ok: true, user: localRes.user };
        }
      }

      return { ok: false, error: fbRes.error };
    },
    []
  );

  const signUp = useCallback(
    async (
      name: string,
      email: string,
      password: string
    ): Promise<AuthActionResult> => {
      const fbRes = await signUpWithFirebaseEmail(name, email, password);
      if (fbRes.ok) {
        persistSession(fbRes.user);
        setCurrentUser(fbRes.user);
        return { ok: true, user: fbRes.user };
      }
      return { ok: false, error: fbRes.error };
    },
    []
  );

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    const res = await signInWithGooglePopup();
    if (res.ok) {
      persistSession(res.user);
      setCurrentUser(res.user);
      return { ok: true, user: res.user };
    }
    return {
      ok: false,
      error: res.error,
      redirected: res.redirected,
    };
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    const res = await sendFirebasePasswordReset(email);
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  }, []);

  const signOut = useCallback(async () => {
    await signOutFirebase().catch((err) => {
      console.error('Firebase signOut error:', err);
    });
    persistSession(null);
    setCurrentUser(null);
  }, []);

  const setSessionUser = useCallback((user: SessionUser | null) => {
    persistSession(user);
    setCurrentUser(user);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      currentUser,
      isAuthenticated: Boolean(currentUser),
      authLoading,
      signIn,
      signUp,
      signInWithGoogle,
      sendPasswordReset,
      signOut,
      setSessionUser,
    }),
    [
      currentUser,
      authLoading,
      signIn,
      signUp,
      signInWithGoogle,
      sendPasswordReset,
      signOut,
      setSessionUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
