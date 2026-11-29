import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, Eye, EyeOff, Loader2 } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { resolveExploreBookById } from '../lib/externalBooksStore';
import {
  DEMO_READER_CREDENTIALS,
  SessionUser,
  getPendingAction,
} from '../lib/authStore';
import { useAuth } from '../contexts/AuthContext';
import { BookCoverArt } from './BookCoverArt';
import { EditorialPageNav } from './EditorialPageNav';
import { EDITORIAL_EASE, EditorialRule } from './motion/EditorialMotion';

interface AuthPageProps {
  mode: 'signin' | 'signup';
  search: string;
  currentUser: SessionUser | null;
  readingListCount: number;
  onAuthComplete: (user: SessionUser, redirectTarget: string, pendingBookId: string | null) => void;
  onNavigate: (to: string) => void;
  onSignOut: () => void;
}

const GoogleMark: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className="w-[18px] h-[18px] shrink-0"
  >
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.88-3.02c-1.08.72-2.46 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.12A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.27a7.2 7.2 0 0 1 0-4.54V6.61H1.27a12 12 0 0 0 0 10.78l4-3.12Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4 3.12C6.22 6.88 8.87 4.77 12 4.77Z"
    />
  </svg>
);

export const AuthPage: React.FC<AuthPageProps> = ({
  mode,
  search,
  currentUser,
  readingListCount,
  onAuthComplete,
  onNavigate,
  onSignOut,
}) => {
  const reduceMotion = useReducedMotion() ?? false;
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const storedPending = useMemo(() => getPendingAction(), []);

  const redirectTarget =
    params.get('redirect') || storedPending?.returnTo || '/library';
  const pendingBookId =
    params.get('pendingBook') || storedPending?.bookId || null;
  const pendingBook = useMemo(
    () => resolveExploreBookById(pendingBookId),
    [pendingBookId]
  );

  const { signIn, signUp, signInWithGoogle, sendPasswordReset } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const switchHref = useMemo(() => {
    const targetPath = mode === 'signin' ? '/signup' : '/signin';
    const nextParams = new URLSearchParams();
    if (redirectTarget && redirectTarget !== '/library') {
      nextParams.set('redirect', redirectTarget);
    }
    if (pendingBookId) {
      nextParams.set('pendingBook', pendingBookId);
    }
    const qs = nextParams.toString();
    return qs ? `${targetPath}?${qs}` : targetPath;
  }, [mode, redirectTarget, pendingBookId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode === 'signup') {
      if (name.trim().length < 2) {
        setErrorMsg('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    } else if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setSubmitting(true);
    const res =
      mode === 'signin'
        ? await signIn(cleanEmail, password)
        : await signUp(name.trim(), cleanEmail, password);
    setSubmitting(false);

    if (!res.ok || !res.user) {
      setErrorMsg(res.error || 'Authentication failed.');
      return;
    }

    onAuthComplete(res.user, redirectTarget, pendingBookId);
  };

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setGoogleLoading(true);
    const res = await signInWithGoogle();
    setGoogleLoading(false);

    if (res.redirected) {
      setInfoMsg('Redirecting to Google sign-in…');
      return;
    }

    if (!res.ok || !res.user) {
      setErrorMsg(res.error || 'Google sign-in failed.');
      return;
    }

    onAuthComplete(res.user, redirectTarget, pendingBookId);
  };

  const handlePasswordReset = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Enter your email address above first to receive a password reset link.');
      return;
    }
    setResetLoading(true);
    const res = await sendPasswordReset(cleanEmail);
    setResetLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Unable to send reset email.');
      return;
    }
    setInfoMsg(`Password reset email sent to ${cleanEmail}. Check your inbox.`);
  };

  const handleFillDemo = () => {
    setEmail(DEMO_READER_CREDENTIALS.email);
    setPassword(DEMO_READER_CREDENTIALS.password);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const isBusy = submitting || googleLoading || resetLoading;

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#292723] flex flex-col">
      <EditorialPageNav
        currentRoute={mode === 'signin' ? '/signin' : '/signup'}
        currentUser={currentUser}
        readingListCount={readingListCount}
        onNavigate={onNavigate}
        onSignOut={onSignOut}
      />

      <main className="flex-1 flex items-center justify-center px-5 py-12 sm:py-16">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.45, ease: EDITORIAL_EASE }}
          className="w-full max-w-[520px] bg-[#FFFFFF] border border-[#E7E3DC] p-7 sm:p-10 shadow-[0_18px_48px_rgba(41,39,35,0.06)]"
        >
          {/* Back link */}
          <button
            type="button"
            onClick={() =>
              onNavigate(
                redirectTarget.startsWith('/explore') ? redirectTarget : '/explore'
              )
            }
            className="inline-flex items-center gap-1.5 text-[12.5px] text-[#77736C] hover:text-[#292723] transition-colors mb-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Explore Books</span>
          </button>

          {/* Pending Book Banner when redirected from "Add to Read" */}
          {pendingBook && (
            <div className="mb-7 p-4 bg-[#F7F5F0] border border-[#E7E3DC] flex items-center gap-4">
              <div className="w-12 h-[64px] shrink-0 overflow-hidden border border-[#E7E3DC] shadow-xs">
                <BookCoverArt book={pendingBook} size="thumb" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.11em] text-[#77736C]">
                  <Bookmark className="w-3 h-3" strokeWidth={1.8} />
                  <span>Waiting to add to your reading list</span>
                </div>
                <div className="font-serif-editorial font-semibold text-[20px] leading-[1.12] text-[#292723] truncate mt-0.5">
                  {pendingBook.title}
                </div>
                <div className="text-[12.5px] text-[#77736C] truncate">
                  by {pendingBook.author}
                </div>
              </div>
            </div>
          )}

          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-[#77736C]">
              {mode === 'signin'
                ? 'Reader Account · Sign In'
                : 'New Reader · Create Account'}
            </div>
            <h1 className="font-serif-editorial font-semibold text-[36px] sm:text-[42px] leading-[1.04] tracking-[-0.02em] text-[#292723] mt-2">
              {mode === 'signin'
                ? 'Welcome back to your room.'
                : 'Keep every story you find.'}
            </h1>
            <p className="mt-2.5 text-[14.5px] leading-[1.6] text-[#77736C]">
              {pendingBook
                ? mode === 'signin'
                  ? `Sign in to save “${pendingBook.title}” to your reading list and return straight to your search.`
                  : `Create a reader account to add “${pendingBook.title}” and build your personal library.`
                : mode === 'signin'
                ? 'Sign in with Google or your reader credentials to open your reading list and pick up where you left off.'
                : 'Sign up with Google for cloud-synced shelves or create an email account stored locally in this browser.'}
            </p>
          </div>

          <EditorialRule className="my-6" />

          {currentUser ? (
            <div className="space-y-4">
              <div className="p-4 bg-[#F7F5F0] border border-[#E7E3DC] text-[14px]">
                You are currently signed in as{' '}
                <strong className="font-medium text-[#292723]">
                  {currentUser.name}
                </strong>{' '}
                ({currentUser.email}).
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/library')}
                  className="press-btn px-5 py-2.5 bg-[#292723] text-[#FFFFFF] text-[13.5px] font-medium"
                >
                  Open My Library
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="press-btn px-5 py-2.5 border border-[#E7E3DC] bg-[#FFFFFF] text-[#292723] text-[13.5px] font-medium hover:border-[#292723]"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Google Sign-In / Sign-Up */}
              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={isBusy}
                className="press-btn w-full h-11 px-4 bg-[#FFFFFF] border border-[#E7E3DC] hover:border-[#292723] disabled:opacity-60 text-[#292723] text-[13.5px] font-medium flex items-center justify-center gap-2.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] focus-visible:ring-offset-2"
              >
                {googleLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#77736C]" />
                    <span>Connecting to Google...</span>
                  </>
                ) : (
                  <>
                    <GoogleMark />
                    <span>
                      {mode === 'signin'
                        ? pendingBook
                          ? 'Sign in with Google & Add to Read'
                          : 'Sign in with Google'
                        : pendingBook
                        ? 'Sign up with Google & Add to Read'
                        : 'Sign up with Google'}
                    </span>
                  </>
                )}
              </button>

              <div className="relative flex items-center py-0.5">
                <div className="flex-1 border-t border-[#E7E3DC]" />
                <span className="px-3 text-[11px] uppercase tracking-[0.12em] text-[#77736C]">
                  or continue with email
                </span>
                <div className="flex-1 border-t border-[#E7E3DC]" />
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-[12px] font-medium uppercase tracking-[0.1em] text-[#77736C] mb-1.5"
                    >
                      Full Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      disabled={isBusy}
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Clara Lin"
                      className="w-full h-11 px-3.5 bg-[#F7F5F0] border border-[#E7E3DC] focus:border-[#292723] text-[14px] text-[#292723] placeholder:text-[#77736C]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]/25 transition-colors disabled:opacity-60"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-[12px] font-medium uppercase tracking-[0.1em] text-[#77736C] mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    disabled={isBusy}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="reader@folioroom.local"
                    className="w-full h-11 px-3.5 bg-[#F7F5F0] border border-[#E7E3DC] focus:border-[#292723] text-[14px] text-[#292723] placeholder:text-[#77736C]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]/25 transition-colors disabled:opacity-60"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="auth-password"
                      className="block text-[12px] font-medium uppercase tracking-[0.1em] text-[#77736C]"
                    >
                      Password
                    </label>
                    {mode === 'signup' && (
                      <span className="text-[11.5px] text-[#77736C]">
                        Minimum 6 characters
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      disabled={isBusy}
                      autoComplete={
                        mode === 'signin' ? 'current-password' : 'new-password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'signin' ? 'Enter your password' : 'Create a password'
                      }
                      className="w-full h-11 pl-3.5 pr-10 bg-[#F7F5F0] border border-[#E7E3DC] focus:border-[#292723] text-[14px] text-[#292723] placeholder:text-[#77736C]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]/25 transition-colors disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#77736C] hover:text-[#292723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {mode === 'signin' && (
                    <div className="mt-1.5 flex justify-end">
                      <button
                        type="button"
                        onClick={handlePasswordReset}
                        disabled={isBusy}
                        className="text-[12px] text-[#77736C] hover:text-[#292723] underline underline-offset-4 disabled:opacity-50"
                      >
                        {resetLoading ? 'Sending reset link…' : 'Forgot password?'}
                      </button>
                    </div>
                  )}
                </div>

                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-[12px] font-medium uppercase tracking-[0.1em] text-[#77736C] mb-1.5"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      disabled={isBusy}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full h-11 px-3.5 bg-[#F7F5F0] border border-[#E7E3DC] focus:border-[#292723] text-[14px] text-[#292723] placeholder:text-[#77736C]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]/25 transition-colors disabled:opacity-60"
                    />
                  </div>
                )}

                {infoMsg && (
                  <div
                    role="status"
                    className="p-3 border border-[#9B9C82]/45 bg-[#9B9C82]/10 text-[13px] text-[#292723]"
                  >
                    {infoMsg}
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3 border border-[#9A3412]/35 bg-[#9A3412]/[0.06] text-[13px] text-[#7F280B]"
                  >
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isBusy}
                  className="press-btn w-full h-11 bg-[#292723] hover:bg-[#3c3b36] disabled:opacity-60 text-[#FFFFFF] text-[13.5px] font-medium flex items-center justify-center gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] focus-visible:ring-offset-2"
                >
                  <span>
                    {mode === 'signin'
                      ? pendingBook
                        ? 'Sign In & Add to Read'
                        : 'Sign In'
                      : pendingBook
                      ? 'Create Account & Add to Read'
                      : 'Create Account'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {mode === 'signin' && (
                  <div className="pt-2 flex items-center justify-between gap-3 text-[12.5px] text-[#77736C]">
                    <span>Want to test immediately?</span>
                    <button
                      type="button"
                      onClick={handleFillDemo}
                      disabled={isBusy}
                      className="font-medium text-[#292723] underline underline-offset-4 hover:text-[#77736C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                    >
                      Use demo reader ({DEMO_READER_CREDENTIALS.email})
                    </button>
                  </div>
                )}
              </form>
            </div>
          )}

          <div className="mt-7 pt-5 border-t border-[#E7E3DC] flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#77736C]">
            <span>
              {mode === 'signin'
                ? 'New to Folio Room?'
                : 'Already have an account?'}
            </span>
            <a
              href={switchHref}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(switchHref);
              }}
              className="font-medium text-[#292723] underline underline-offset-4 hover:text-[#77736C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
            >
              {mode === 'signin' ? 'Create a reader account' : 'Sign in instead'}
            </a>
          </div>

          <p className="mt-4 text-[11.5px] leading-[1.55] text-[#77736C]/90">
            Google accounts sync your reading list with Cloud Firestore. Email
            accounts and offline edits remain saved in your browser via
            localStorage and IndexedDB.
          </p>
        </motion.div>
      </main>
    </div>
  );
};
