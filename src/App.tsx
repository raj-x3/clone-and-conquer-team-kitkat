import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BOOKS, BookCategory, BookItem } from './data/books';
import { BookCoverArt } from './components/BookCoverArt';
import { TopBar, normalizeText } from './components/TopBar';
import { HeroOverlay } from './components/HeroOverlay';
import { FocusPanel } from './components/FocusPanel';
import {
  BookJournalEntry,
  DEFAULT_GOALS_STATE,
  DEFAULT_JOURNAL_ENTRY,
  JournalMap,
  ReadingGoalsState,
  ReadingStatus,
} from './types/reading';
import { INITIAL_MEMORIES } from './data/editorialData';
import {
  SyncQueueItem,
  idbEnqueue,
  idbGetQueue,
  idbGetState,
  idbRemoveQueueItems,
  idbSetState,
  idbUpdateQueueItem,
} from './lib/offlineDb';
import { useAppRoute } from './lib/router';
import {
  ReadingListEntry,
  SessionUser,
  getStoredSession,
  hydrateUserReadingListFromIdb,
  loadUserReadingList,
  persistSession,
  saveUserReadingList,
  setPendingAction,
} from './lib/authStore';
import {
  ensureFirebaseUserDocuments,
  fetchFirebaseReadingList,
  listenToFirebaseAuth,
  removeFirebaseReadingListItem,
  signOutFirebase,
  subscribeFirebaseReadingList,
  toSessionUser,
  upsertFirebaseReadingListItem,
} from './lib/firebase';
import { ExploreBook } from './data/exploreCatalogue';
import { registerExternalBooks, resolveExploreBookById } from './lib/externalBooksStore';
import { ExplorePage } from './components/ExplorePage';
import { AuthPage } from './components/AuthPage';
import { LibraryPage } from './components/LibraryPage';
import { ReaderPage } from './components/ReaderPage';
import { ProfilePage } from './components/ProfilePage';
import { StatsPage } from './components/StatsPage';
import { useAuth } from './contexts/AuthContext';
import catalogJson from './data/books.json';
import { getCustomBookById } from './lib/customBooksStore';
import { getAllHighlights } from './lib/readingStore';
import { StickySubNav } from './components/sections/StickySubNav';
import { Section01Discover } from './components/sections/Section01Discover';
import { Section02Stats } from './components/sections/Section02Stats';
import { Section03Memories } from './components/sections/Section03Memories';
import { Section04Quotes } from './components/sections/Section04Quotes';
import { Section05Offline } from './components/sections/Section05Offline';
import { Section06Community } from './components/sections/Section06Community';
import { Section07Goals } from './components/sections/Section07Goals';
import { Section09Faq } from './components/sections/Section09Faq';
import { Section10Closing } from './components/sections/Section10Closing';

type SpringKey = 'x' | 'y' | 'z' | 'rx' | 'ry' | 'rz' | 's' | 'o' | 'open';

interface BookPhys {
  p: Record<SpringKey, number>;
  v: Record<SpringKey, number>;
  tiltOffset: number;
}

const STIFFNESS: Record<SpringKey, number> = {
  x: 120,
  y: 120,
  z: 140,
  rx: 160,
  ry: 160,
  rz: 120,
  s: 170,
  o: 90,
  open: 110,
};

const DAMPING: Record<SpringKey, number> = {
  x: 17,
  y: 17,
  z: 20,
  rx: 18,
  ry: 18,
  rz: 15,
  s: 21,
  o: 19,
  open: 20,
};

const SPRING_KEYS: SpringKey[] = [
  'x',
  'y',
  'z',
  'rx',
  'ry',
  'rz',
  's',
  'o',
  'open',
];

const THROW_TOASTS = [
  'Nice throw.',
  'It always comes back.',
  'Gravity: optional.',
];

const SHELF_STORAGE_KEY = 'folio-room-shelf-v1';
const JOURNAL_STORAGE_KEY = 'folio-room-journals-v1';
const GOALS_STORAGE_KEY = 'folio-room-goals-v1';

interface RingLUT {
  xs: Float32Array;
  ys: Float32Array;
  cum: Float32Array;
  total: number;
}

function buildRingLUT(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  samples = 720
): RingLUT {
  const xs = new Float32Array(samples + 1);
  const ys = new Float32Array(samples + 1);
  const cum = new Float32Array(samples + 1);

  let total = 0;
  for (let i = 0; i <= samples; i++) {
    const theta = (i / samples) * Math.PI * 2 - Math.PI / 2;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const x = cx + rx * Math.sign(c) * Math.pow(Math.abs(c), 0.5);
    const y = cy + ry * Math.sign(s) * Math.pow(Math.abs(s), 0.5);
    xs[i] = x;
    ys[i] = y;
    if (i > 0) {
      total += Math.hypot(x - xs[i - 1], y - ys[i - 1]);
      cum[i] = total;
    }
  }
  return { xs, ys, cum, total };
}

function sampleRing(lut: RingLUT, tNorm: number): { x: number; y: number } {
  const wrapped = ((tNorm % 1) + 1) % 1;
  const targetLen = wrapped * lut.total;
  const { cum, xs, ys } = lut;
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] < targetLen) lo = mid;
    else hi = mid;
  }
  const segLen = cum[hi] - cum[lo] || 1;
  const alpha = (targetLen - cum[lo]) / segLen;
  return {
    x: xs[lo] + (xs[hi] - xs[lo]) * alpha,
    y: ys[lo] + (ys[hi] - ys[lo]) * alpha,
  };
}

function getBookDims(W: number) {
  const isMobile = W < 760;
  const BW = isMobile
    ? Math.min(W * 0.3, 140)
    : Math.min(Math.max(W * 0.128, 130), 230);
  const BH = BW * 1.327;
  const D = BW * 0.085;
  return { BW, BH, D, isMobile };
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  override componentDidCatch(error: Error) {
    console.error('Application error boundary caught:', error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F5F0] text-[#292723] flex items-center justify-center p-6">
          <div className="max-w-[480px] w-full bg-[#FFFFFF] border border-[#E7E3DC] p-8">
            <div className="text-[11px] uppercase tracking-[0.14em] text-[#77736C]">
              Folio Room
            </div>
            <h1 className="font-serif-editorial font-semibold text-[32px] leading-[1.08] mt-2">
              Something interrupted the page.
            </h1>
            <p className="mt-3 text-[14px] leading-[1.6] text-[#77736C]">
              Please reload to restore your reading room. Your saved shelf and
              reading list remain preserved.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 bg-[#292723] text-[#FFFFFF] text-[13.5px] font-medium"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppContent />
    </AppErrorBoundary>
  );
}

function AppContent() {
  const { pathname, search, navigate, readerBookId } = useAppRoute();
  const { currentUser, authLoading, signOut: authSignOut, setSessionUser } = useAuth();
  const [readingList, setReadingList] = useState<ReadingListEntry[]>(() => {
    const u = getStoredSession();
    return u ? loadUserReadingList(u.id) : [];
  });

  const [mode, setMode] = useState<'orbit' | 'grid'>('orbit');
  const [activeCategory, setActiveCategory] = useState<BookCategory | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [focusedBookId, setFocusedBookId] = useState<string | null>(null);
  const [coverOpened, setCoverOpened] = useState(false);

  const [shelfIds, setShelfIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SHELF_STORAGE_KEY);
      return raw ? JSON.parse(raw) : ['piranesi', 'persuasion'];
    } catch {
      return ['piranesi', 'persuasion'];
    }
  });

  const [journals, setJournals] = useState<JournalMap>(() => {
    try {
      const raw = localStorage.getItem(JOURNAL_STORAGE_KEY);
      return raw ? JSON.parse(raw) : INITIAL_MEMORIES;
    } catch {
      return INITIAL_MEMORIES;
    }
  });

  const [goals, setGoals] = useState<ReadingGoalsState>(() => {
    try {
      const raw = localStorage.getItem(GOALS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : DEFAULT_GOALS_STATE;
    } catch {
      return DEFAULT_GOALS_STATE;
    }
  });

  const [memorySelectedBookId, setMemorySelectedBookId] = useState<string>(
    BOOKS[0].id
  );
  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulatedOffline, setSimulatedOffline] = useState<boolean>(false);
  const isOffline = !browserOnline || simulatedOffline;
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'error'>(
    'idle'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(() =>
    Date.now()
  );

  const [shelfBump, setShelfBump] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [flyingClone, setFlyingClone] = useState<{
    book: BookItem;
    startX: number;
    startY: number;
    startW: number;
    startH: number;
    endX: number;
    endY: number;
  } | null>(null);

  const heroStageRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const bookRefs = useRef<(HTMLDivElement | null)[]>([]);
  const shadowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const shelfButtonRef = useRef<HTMLButtonElement>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const coverOpenTimerRef = useRef<number | null>(null);

  // Hydrate IndexedDB stores on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [idbShelf, idbJournals, idbGoals, queue, idbSession] =
        await Promise.all([
          idbGetState<string[]>('shelf'),
          idbGetState<JournalMap>('journals'),
          idbGetState<ReadingGoalsState>('goals'),
          idbGetQueue(),
          idbGetState<SessionUser | null>('session'),
        ]);
      if (!mounted) return;
      if (idbShelf) setShelfIds(idbShelf);
      if (idbJournals) setJournals(idbJournals);
      if (idbGoals) setGoals(idbGoals);
      if (queue) setSyncQueue(queue);
      void idbSession;
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Hydrate readingList and subscribe to Firestore when currentUser changes
  useEffect(() => {
    if (!currentUser) {
      setReadingList([]);
      return;
    }

    let cancelled = false;
    const localList = loadUserReadingList(currentUser.id);
    setReadingList(localList);

    void hydrateUserReadingListFromIdb(currentUser.id).then((idbList) => {
      if (cancelled) return;
      if (localList.length === 0 && idbList && idbList.length > 0) {
        setReadingList(idbList);
      }
    });

    if (
      currentUser.authProvider === 'google' ||
      currentUser.authProvider === 'firebase'
    ) {
      const unsubscribeList = subscribeFirebaseReadingList(
        currentUser.id,
        (entries) => {
          if (cancelled) return;
          if (entries.length > 0 || localList.length === 0) {
            setReadingList(entries);
            saveUserReadingList(currentUser.id, entries);
          }
        },
        (err) => {
          console.warn('Reading list snapshot warning:', err);
        }
      );
      return () => {
        cancelled = true;
        unsubscribeList();
      };
    }

    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, currentUser?.authProvider]);

  // Ensure hero dimensions & body classes stay clean across SPA routes
  useEffect(() => {
    if (pathname === '/') {
      document.body.classList.toggle('mode-grid', mode === 'grid');
      document.body.classList.toggle('focus', Boolean(focusedBookId));
      window.dispatchEvent(new Event('resize'));
    } else {
      document.body.classList.remove('mode-grid', 'focus');
    }
  }, [pathname, mode, focusedBookId]);

  // Listen to real browser online/offline transitions
  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Persist shelf, journals & goals to localStorage + IndexedDB
  useEffect(() => {
    try {
      localStorage.setItem(SHELF_STORAGE_KEY, JSON.stringify(shelfIds));
    } catch {
      // Ignore storage errors
    }
    void idbSetState('shelf', shelfIds);
  }, [shelfIds]);

  useEffect(() => {
    if (!currentUser) return;
    saveUserReadingList(currentUser.id, readingList);
  }, [currentUser, readingList]);

  useEffect(() => {
    try {
      localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(journals));
    } catch {
      // Ignore storage errors
    }
    void idbSetState('journals', journals);
  }, [journals]);

  useEffect(() => {
    try {
      localStorage.setItem(GOALS_STORAGE_KEY, JSON.stringify(goals));
    } catch {
      // Ignore storage errors
    }
    void idbSetState('goals', goals);
  }, [goals]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2200);
  }, []);

  // Compute active mask for filtering
  const activeMask = useMemo(() => {
    const q = normalizeText(searchQuery.trim());
    return BOOKS.map((b) => {
      const matchesCat = !activeCategory || b.category === activeCategory;
      const matchesSearch =
        !q ||
        normalizeText(b.title).includes(q) ||
        normalizeText(b.author).includes(q) ||
        normalizeText(b.category).includes(q);
      return matchesCat && matchesSearch;
    });
  }, [activeCategory, searchQuery]);

  // Mutable simulation state held in ref so rAF never restarts
  const simRef = useRef<{
    W: number;
    H: number;
    BW: number;
    BH: number;
    D: number;
    isMobile: boolean;
    lut: RingLUT;
    books: BookPhys[];
    phase: number;
    phaseV: number;
    mx: number;
    my: number;
    ptrX: number;
    ptrY: number;
    ptrActive: boolean;
    hoverIdx: number;
    dragIdx: number;
    dragStartX: number;
    dragStartY: number;
    dragLastX: number;
    dragLastY: number;
    dragMoved: boolean;
    dragVX: number;
    dragVY: number;
    bgDragging: boolean;
    bgLastX: number;
    mode: 'orbit' | 'grid';
    focusedIdx: number;
    coverOpened: boolean;
    activeMask: boolean[];
    startTime: number;
    reducedMotion: boolean;
  } | null>(null);

  if (!simRef.current) {
    const W = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const H = typeof window !== 'undefined' ? window.innerHeight : 900;
    const { BW, BH, D, isMobile } = getBookDims(W);
    const rx = isMobile ? 0.5 * W : 0.42 * W;
    const ry = isMobile ? 0.42 * H : 0.43 * H;
    const lut = buildRingLUT(0.5 * W, 0.53 * H, rx, ry);

    const books: BookPhys[] = BOOKS.map((b) => ({
      p: {
        x: 0.5 * W,
        y: 0.46 * H,
        z: -60,
        rx: 0,
        ry: 0,
        rz: b.baseTilt * 0.5,
        s: 0.15,
        o: 0,
        open: 0,
      },
      v: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 0, o: 0, open: 0 },
      tiltOffset: b.baseTilt,
    }));

    simRef.current = {
      W,
      H,
      BW,
      BH,
      D,
      isMobile,
      lut,
      books,
      phase: 0,
      phaseV: 0,
      mx: 0.5,
      my: 0.5,
      ptrX: W * 0.5,
      ptrY: H * 0.5,
      ptrActive: false,
      hoverIdx: -1,
      dragIdx: -1,
      dragStartX: 0,
      dragStartY: 0,
      dragLastX: 0,
      dragLastY: 0,
      dragMoved: false,
      dragVX: 0,
      dragVY: 0,
      bgDragging: false,
      bgLastX: 0,
      mode: 'orbit',
      focusedIdx: -1,
      coverOpened: false,
      activeMask: BOOKS.map(() => true),
      startTime: performance.now(),
      reducedMotion:
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
  }

  // Sync React state into simulation ref
  useEffect(() => {
    const sim = simRef.current;
    if (!sim) return;
    sim.mode = mode;
    document.body.classList.toggle('mode-grid', mode === 'grid');
  }, [mode]);

  useEffect(() => {
    const sim = simRef.current;
    if (!sim) return;
    sim.activeMask = activeMask;
  }, [activeMask]);

  useEffect(() => {
    const sim = simRef.current;
    if (!sim) return;
    const idx = focusedBookId
      ? BOOKS.findIndex((b) => b.id === focusedBookId)
      : -1;
    sim.focusedIdx = idx;
    document.body.classList.toggle('focus', idx !== -1);
    if (coverOpenTimerRef.current) {
      window.clearTimeout(coverOpenTimerRef.current);
      coverOpenTimerRef.current = null;
    }
    if (idx !== -1) {
      setCoverOpened(false);
      sim.coverOpened = false;
      coverOpenTimerRef.current = window.setTimeout(() => {
        setCoverOpened(true);
        if (simRef.current) simRef.current.coverOpened = true;
      }, 650);
    } else {
      setCoverOpened(false);
      sim.coverOpened = false;
    }
  }, [focusedBookId]);

  useEffect(() => {
    if (simRef.current) simRef.current.coverOpened = coverOpened;
  }, [coverOpened]);

  // Kick kinetic velocity when switching orbit <-> grid
  const toggleMode = useCallback((target?: 'orbit' | 'grid') => {
    setMode((prev) => {
      const next = target ?? (prev === 'orbit' ? 'grid' : 'orbit');
      if (next !== prev && simRef.current) {
        simRef.current.books.forEach((bp, i) => {
          bp.v.rz += (i % 2 === 0 ? 1 : -1) * (140 + (i % 3) * 45);
          bp.v.z += 220 + (i % 4) * 60;
        });
      }
      return next;
    });
  }, []);

  const handleToggleCategory = useCallback((cat: BookCategory) => {
    setActiveCategory((prev) => (prev === cat ? null : cat));
    if (simRef.current) {
      simRef.current.books.forEach((bp, i) => {
        bp.v.z += 110 + (i % 3) * 35;
      });
    }
  }, []);

  const handleShuffleRing = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    sim.phaseV += 0.9;
    sim.books.forEach((bp) => {
      bp.tiltOffset = (Math.random() - 0.5) * 36;
      bp.v.rz += (Math.random() - 0.5) * 340;
      bp.v.z += 220 + Math.random() * 160;
      bp.v.ry += (Math.random() - 0.5) * 180;
    });
    showToast('Shelf shuffled');
  }, [showToast]);

  const openBookFocus = useCallback((book: BookItem) => {
    setFocusedBookId(book.id);
  }, []);

  const closeFocus = useCallback(() => {
    setFocusedBookId(null);
  }, []);

  const stepFocus = useCallback(
    (dir: 1 | -1) => {
      if (!focusedBookId) return;
      const visible = BOOKS.filter((_, i) => activeMask[i]);
      const pool = visible.length > 0 ? visible : BOOKS;
      const curIdx = pool.findIndex((b) => b.id === focusedBookId);
      const next =
        pool[(curIdx + dir + pool.length) % pool.length] || BOOKS[0];
      setFocusedBookId(next.id);
    },
    [focusedBookId, activeMask]
  );

  // Keyboard navigation inside Focus view
  useEffect(() => {
    if (!focusedBookId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (e.key === 'Escape') {
        closeFocus();
      } else if (!isTyping && e.key === 'ArrowLeft') {
        e.preventDefault();
        stepFocus(-1);
      } else if (!isTyping && e.key === 'ArrowRight') {
        e.preventDefault();
        stepFocus(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedBookId, closeFocus, stepFocus]);

  // Add to shelf with flying cover arc animation
  const handleAddToShelf = useCallback(
    (book: BookItem) => {
      const alreadySaved = shelfIds.includes(book.id);
      if (alreadySaved) {
        showToast('Already on your shelf.');
        return;
      }

      const bookEl = bookRefs.current[book.index];
      const shelfBtn = shelfButtonRef.current;
      if (bookEl && shelfBtn) {
        const bRect = bookEl.getBoundingClientRect();
        const sRect = shelfBtn.getBoundingClientRect();
        setFlyingClone({
          book,
          startX: bRect.left,
          startY: bRect.top,
          startW: bRect.width,
          startH: bRect.height,
          endX: sRect.left + sRect.width / 2 - (bRect.width * 0.08) / 2,
          endY: sRect.top + sRect.height / 2 - (bRect.height * 0.08) / 2,
        });
      }

      setShelfIds((prev) =>
        prev.includes(book.id) ? prev : [book.id, ...prev]
      );
      window.setTimeout(() => {
        setShelfBump(true);
        window.setTimeout(() => setShelfBump(false), 320);
      }, 720);
      showToast('Saved to My Shelf.');
    },
    [shelfIds, showToast]
  );

  const enqueueIfOffline = useCallback(
    (
      actionType: SyncQueueItem['actionType'],
      label: string,
      payload: unknown
    ) => {
      if (!isOffline) {
        setLastSyncedAt(Date.now());
        return;
      }
      const item: SyncQueueItem = {
        id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actionType,
        label,
        payload,
        createdAt: Date.now(),
        retries: 0,
        status: 'queued',
      };
      setSyncQueue((prev) => [...prev, item]);
      void idbEnqueue(item);
    },
    [isOffline]
  );

  const handleSyncNow = useCallback(
    async (forceError = false) => {
      if (isOffline || syncQueue.length === 0) return;
      setSyncState('syncing');
      await new Promise((r) => window.setTimeout(r, 420));
      if (forceError) {
        const failed = syncQueue.map((item) => ({
          ...item,
          retries: item.retries + 1,
          status: 'failed' as const,
        }));
        setSyncQueue(failed);
        await Promise.all(failed.map((item) => idbUpdateQueueItem(item)));
        setSyncState('error');
        showToast('Sync interrupted—queued items preserved.');
        return;
      }
      const ids = syncQueue.map((q) => q.id);
      await idbRemoveQueueItems(ids);
      setSyncQueue([]);
      setSyncState('idle');
      setLastSyncedAt(Date.now());
      showToast('All queued changes synchronized.');
    },
    [isOffline, syncQueue, showToast]
  );

  // Automatically flush queued offline updates once connectivity returns
  useEffect(() => {
    if (!isOffline && syncQueue.length > 0 && syncState === 'idle') {
      void handleSyncNow(false);
    }
  }, [isOffline, syncQueue.length, syncState, handleSyncNow]);

  const handleRemoveFromShelf = useCallback((bookId: string) => {
    setShelfIds((prev) => prev.filter((id) => id !== bookId));
    enqueueIfOffline('shelf', `Removed ${bookId} from shelf`, { bookId });
  }, [enqueueIfOffline]);

  const handleToggleShelfSimple = useCallback(
    (book: BookItem) => {
      const exists = shelfIds.includes(book.id);
      if (exists) {
        handleRemoveFromShelf(book.id);
        showToast(`Removed "${book.title}" from My Shelf.`);
      } else {
        setShelfIds((prev) => [book.id, ...prev]);
        enqueueIfOffline('shelf', `Saved ${book.title} to shelf`, {
          bookId: book.id,
        });
        showToast(`Saved "${book.title}" to My Shelf.`);
      }
    },
    [shelfIds, handleRemoveFromShelf, enqueueIfOffline, showToast]
  );

  const handleUpdateJournal = useCallback(
    (
      bookId: string,
      updater: (prev: BookJournalEntry) => BookJournalEntry
    ) => {
      setJournals((prev) => {
        const nextEntry = updater(prev[bookId] || DEFAULT_JOURNAL_ENTRY);
        return {
          ...prev,
          [bookId]: nextEntry,
        };
      });
      enqueueIfOffline('memory', `Updated journal for ${bookId}`, { bookId });
    },
    [enqueueIfOffline]
  );

  const handleUpdateGoals = useCallback(
    (updater: (prev: ReadingGoalsState) => ReadingGoalsState) => {
      setGoals((prev) => updater(prev));
      enqueueIfOffline('goal', 'Updated reading goals', {});
    },
    [enqueueIfOffline]
  );

  const handleLogOfflineProgress = useCallback(() => {
    setGoals((prev) => ({
      ...prev,
      pagesLoggedThisWeek: prev.pagesLoggedThisWeek + 15,
    }));
    enqueueIfOffline('progress', 'Logged +15 pages reading progress', {
      pages: 15,
    });
    showToast(
      isOffline
        ? '+15 pages queued in IndexedDB for sync.'
        : '+15 pages logged and synced.'
    );
  }, [enqueueIfOffline, isOffline, showToast]);

  // Execute WAAPI arc flight when flyingClone mounts
  useEffect(() => {
    if (!flyingClone || !flyRef.current) return;
    const el = flyRef.current;
    const dx = flyingClone.endX - flyingClone.startX;
    const dy = flyingClone.endY - flyingClone.startY;
    const arcX = dx * 0.45 - 60;
    const arcY = Math.min(flyingClone.startY, flyingClone.endY) - flyingClone.startY - 90;

    const anim = el.animate(
      [
        {
          transform: 'translate3d(0px, 0px, 0) rotate(0deg) scale(1)',
          opacity: 1,
        },
        {
          transform: `translate3d(${arcX}px, ${arcY}px, 0) rotate(160deg) scale(0.45)`,
          opacity: 0.96,
          offset: 0.48,
        },
        {
          transform: `translate3d(${dx}px, ${dy}px, 0) rotate(360deg) scale(0.08)`,
          opacity: 0.2,
        },
      ],
      {
        duration: 900,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      }
    );

    const timer = window.setTimeout(() => {
      setFlyingClone(null);
    }, 920);

    return () => {
      anim.cancel();
      window.clearTimeout(timer);
    };
  }, [flyingClone]);

  // Main Resize + Pointer + Wheel + single rAF Physics Loop
  useEffect(() => {
    const sim = simRef.current;
    if (!sim) return;

    const applyDims = () => {
      const stageRect = heroStageRef.current?.getBoundingClientRect();
      const W = stageRect?.width || window.innerWidth;
      const H = stageRect?.height || window.innerHeight;
      const { BW, BH, D, isMobile } = getBookDims(W);
      sim.W = W;
      sim.H = H;
      sim.BW = BW;
      sim.BH = BH;
      sim.D = D;
      sim.isMobile = isMobile;
      const rx = isMobile ? 0.5 * W : 0.42 * W;
      const ry = isMobile ? 0.42 * H : 0.43 * H;
      sim.lut = buildRingLUT(0.5 * W, 0.53 * H, rx, ry);

      if (stageRef.current) {
        stageRef.current.style.setProperty('--w', `${BW}px`);
        stageRef.current.style.setProperty('--h', `${BH}px`);
        stageRef.current.style.setProperty('--d', `${D}px`);
      }
      shadowRefs.current.forEach((sh) => {
        if (!sh) return;
        sh.style.setProperty('--w', `${BW}px`);
        sh.style.setProperty('--h', `${BH}px`);
      });
    };

    applyDims();
    window.addEventListener('resize', applyDims);

    const onWindowPointerMove = (e: PointerEvent) => {
      const rect = heroStageRef.current?.getBoundingClientRect();
      const localX = rect ? e.clientX - rect.left : e.clientX;
      const localY = rect ? e.clientY - rect.top : e.clientY;
      sim.ptrX = localX;
      sim.ptrY = localY;
      sim.mx = localX / (sim.W || 1);
      sim.my = localY / (sim.H || 1);
      sim.ptrActive = rect
        ? e.clientY >= rect.top && e.clientY <= rect.bottom
        : true;

      if (sim.dragIdx !== -1) {
        const dx = localX - sim.dragLastX;
        const dy = localY - sim.dragLastY;
        sim.dragVX = dx;
        sim.dragVY = dy;
        sim.dragLastX = localX;
        sim.dragLastY = localY;
        if (
          Math.hypot(localX - sim.dragStartX, localY - sim.dragStartY) >= 6
        ) {
          sim.dragMoved = true;
        }
      } else if (sim.bgDragging && sim.focusedIdx === -1 && sim.mode === 'orbit') {
        const dx = localX - sim.bgLastX;
        sim.bgLastX = localX;
        sim.phaseV += dx * 0.00055;
      }
    };

    const onWindowPointerUp = () => {
      if (sim.dragIdx !== -1) {
        const idx = sim.dragIdx;
        const bp = sim.books[idx];
        const bookEl = bookRefs.current[idx];
        if (bookEl) bookEl.classList.remove('dragging');

        if (!sim.dragMoved) {
          if (window.scrollY > 10) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          setFocusedBookId(BOOKS[idx].id);
        } else {
          bp.v.x = Math.max(-2400, Math.min(2400, sim.dragVX * 60));
          bp.v.y = Math.max(-2400, Math.min(2400, sim.dragVY * 60));
          const msg =
            THROW_TOASTS[Math.floor(Math.random() * THROW_TOASTS.length)];
          showToast(msg);
        }
        sim.dragIdx = -1;
        sim.dragMoved = false;
      }
      sim.bgDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (sim.focusedIdx !== -1 || sim.mode !== 'orbit') return;
      const rect = heroStageRef.current?.getBoundingClientRect();
      if (rect && rect.bottom < window.innerHeight * 0.45) return;
      const delta = e.deltaY + e.deltaX;
      sim.phaseV += delta * 0.00009;
    };

    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);
    window.addEventListener('wheel', onWheel, { passive: true });

    let lastNow = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const rawDt = (now - lastNow) / 1000;
      lastNow = now;

      // Pause expensive offscreen DOM updates when hero is not mounted or scrolled out of view
      const heroRect = heroStageRef.current?.getBoundingClientRect();
      if (!heroRect || (heroRect.bottom < -40 && sim.focusedIdx === -1)) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(Math.max(rawDt, 0.001), 0.033);
      const elapsed = (now - sim.startTime) / 1000;

      const { W, H, BW, BH, isMobile, lut } = sim;
      const cx = 0.5 * W;
      const cy = 0.53 * H;

      // Update orbit phase
      if (sim.focusedIdx === -1 && sim.mode === 'orbit') {
        const drift = sim.reducedMotion ? 0 : 0.035;
        sim.phase += (drift + sim.phaseV) * dt;
      }
      sim.phaseV *= Math.pow(0.93, dt * 60);

      // Build active indices list for spacing
      const activeIndices: number[] = [];
      for (let i = 0; i < BOOKS.length; i++) {
        if (sim.activeMask[i]) activeIndices.push(i);
      }
      const nActive = activeIndices.length || 1;

      const hStep = dt / 4;

      // Integrate each book
      for (let i = 0; i < BOOKS.length; i++) {
        const book = BOOKS[i];
        const bp = sim.books[i];
        const isActive = sim.activeMask[i];
        const activeSlot = activeIndices.indexOf(i);
        const released = elapsed >= 0.25 + i * 0.07;

        let tx = cx;
        let ty = 0.46 * H;
        let tz = 0;
        let trx = 0;
        let try_ = 0;
        let trz = bp.tiltOffset;
        let ts = 1;
        let to = 1;
        let topen = 0;

        if (!released) {
          // Intro starting state at headline
          tx = cx;
          ty = 0.46 * H;
          tz = -60;
          ts = 0.15;
          to = 0;
          trz = bp.tiltOffset * 0.5;
        } else if (sim.focusedIdx !== -1) {
          if (i === sim.focusedIdx) {
            if (isMobile) {
              ts = Math.min(1.25, (0.34 * H) / BH);
              tx = 0.5 * W;
              ty = 0.34 * H;
              tz = 120;
              trx = (sim.my - 0.5) * -6;
              try_ = -10 + (sim.mx - 0.5) * 8;
              trz = 0;
            } else {
              ts = Math.min(1.6, (0.56 * H) / BH);
              tx = Math.max(
                BW * ts * 1.5 + 30,
                0.53 * W - (BW * ts) / 2 - 24
              );
              ty = 0.5 * H;
              tz = 120;
              trx = (sim.my - 0.5) * -8;
              try_ = -12 + (sim.mx - 0.5) * 10;
              trz = 0;
            }
            topen = sim.coverOpened ? 0.92 : 0.04;
            to = 1;
          } else {
            // Fly outward along angle from center
            const dx = bp.p.x - cx;
            const dy = bp.p.y - cy;
            const ang = Math.atan2(dy || Math.sin(i), dx || Math.cos(i));
            tx = cx + Math.cos(ang) * (0.95 * W);
            ty = cy + Math.sin(ang) * (0.95 * H);
            tz = -140;
            ts = 0.65;
            to = 0;
            trz = bp.tiltOffset * 1.4;
          }
        } else if (!isActive) {
          // Filtered out: fall below screen
          tx = bp.p.x;
          ty = H + 1.2 * BH;
          tz = -80;
          trz = bp.tiltOffset + (i % 2 === 0 ? 28 : -28);
          ts = 0.82;
          to = 0;
        } else if (sim.dragIdx === i) {
          // Dragged directly by pointer
          bp.p.x = sim.ptrX;
          bp.p.y = sim.ptrY;
          bp.v.x = 0;
          bp.v.y = 0;
          tx = sim.ptrX;
          ty = sim.ptrY;
          tz = 110;
          ts = 1.1;
          trz = bp.tiltOffset + Math.max(-28, Math.min(28, sim.dragVX * 2.2));
          try_ = Math.max(-34, Math.min(34, sim.dragVX * 3));
          trx = Math.max(-28, Math.min(28, -sim.dragVY * 3));
          to = 1;
        } else if (sim.mode === 'grid') {
          const cols = isMobile ? 3 : 6;
          const rows = Math.ceil(nActive / cols);
          const col = activeSlot % cols;
          const row = Math.floor(activeSlot / cols);
          ts = isMobile
            ? Math.min(0.76, (0.21 * H) / BH)
            : Math.min(0.78, (0.24 * H) / BH);

          const cellW = BW * ts * 1.32;
          const cellH = BH * ts * 1.24;
          const totalW = (Math.min(cols, nActive) - 1) * cellW;
          const totalH = (rows - 1) * cellH;
          const gridCenterY = isMobile ? 0.63 * H : 0.66 * H;

          const depth = 0.6 + book.seed * 0.8;
          tx =
            cx -
            totalW / 2 +
            col * cellW +
            (sim.mx - 0.5) * -18 * depth;
          ty =
            gridCenterY -
            totalH / 2 +
            row * cellH +
            (sim.my - 0.5) * -12 * depth;
          tz = 0;
          trx = (sim.my - 0.5) * -12;
          try_ = (sim.mx - 0.5) * 16;
          trz = bp.tiltOffset * 0.16;
          to = 1;

          if (sim.hoverIdx === i) {
            tz = 70;
            ts *= 1.07;
            trz *= 0.45;
            topen = 0.06;
          }
        } else {
          // Orbit Mode
          const tNorm = sim.phase / (Math.PI * 2) + activeSlot / nActive;
          const pos = sampleRing(lut, tNorm);
          tx = pos.x;
          ty = pos.y;
          ts = 1;
          to = 1;

          // Top clearance around wordmark & search
          const dxTop = tx - cx;
          if (ty < cy && Math.abs(dxTop) < 0.2 * W) {
            const u = 1 - Math.abs(dxTop) / (0.2 * W);
            const k = 0.5 - 0.5 * Math.cos(Math.PI * u);
            ty -= k * (0.17 * H + 0.35 * BH);
            ts *= 1 - 0.25 * k;
          }

          // Parallax + bob + sway
          const depth = 0.6 + book.seed * 0.8;
          tx += (sim.mx - 0.5) * -38 * depth;
          ty += (sim.my - 0.5) * -26 * depth;

          if (!sim.reducedMotion) {
            ty += Math.sin(elapsed * 0.7 + i * 1.7) * 5;
          }

          trx = (sim.my - 0.5) * -16;
          try_ = (sim.mx - 0.5) * 22;
          trz =
            bp.tiltOffset +
            (sim.reducedMotion ? 0 : Math.sin(elapsed * 0.55 + i * 1.3) * 1.6);

          // Cursor repel inside 1.25 * BW
          if (sim.ptrActive && sim.hoverIdx !== i) {
            const rdx = tx - sim.ptrX;
            const rdy = ty - sim.ptrY;
            const dist = Math.hypot(rdx, rdy);
            const maxR = 1.25 * BW;
            if (dist > 0.001 && dist < maxR) {
              const push = (1 - dist / maxR) * (0.35 * BW);
              tx += (rdx / dist) * push;
              ty += (rdy / dist) * push;
            }
          }

          // Hover lift & crack-open
          if (sim.hoverIdx === i) {
            tz = 70;
            ts *= 1.07;
            trz *= 0.45;
            topen = 0.06;
          }
        }

        // 4 spring substeps
        const targets: Record<SpringKey, number> = {
          x: tx,
          y: ty,
          z: tz,
          rx: trx,
          ry: try_,
          rz: trz,
          s: ts,
          o: to,
          open: topen,
        };

        for (let step = 0; step < 4; step++) {
          for (let kIdx = 0; kIdx < SPRING_KEYS.length; kIdx++) {
            const key = SPRING_KEYS[kIdx];
            if (sim.dragIdx === i && (key === 'x' || key === 'y')) continue;
            const a =
              STIFFNESS[key] * (targets[key] - bp.p[key]) -
              DAMPING[key] * bp.v[key];
            bp.v[key] += a * hStep;
            bp.p[key] += bp.v[key] * hStep;
          }
        }
      }

      // Depth sort z-index
      const order = BOOKS.map((_, idx) => idx).sort(
        (a, b) => sim.books[a].p.z - sim.books[b].p.z
      );

      for (let rank = 0; rank < order.length; rank++) {
        const i = order[rank];
        const bp = sim.books[i];
        const el = bookRefs.current[i];
        const sh = shadowRefs.current[i];

        if (el) {
          const { x, y, z, rx, ry, rz, s, o, open } = bp.p;
          el.style.transform = `translate3d(${x - BW / 2}px, ${
            y - BH / 2
          }px, ${z}px) rotateZ(${rz}deg) rotateX(${rx}deg) rotateY(${ry}deg) scale(${s})`;
          el.style.opacity = `${Math.max(0, Math.min(1, o))}`;
          el.style.zIndex = `${20 + rank}`;
          el.style.pointerEvents = o < 0.08 ? 'none' : 'auto';
          el.style.setProperty('--open', `${Math.max(0, open)}`);
          el.style.setProperty('--gx', `${ry * 2.2}px`);
        }

        if (sh) {
          const { x, y, z, rz, s, o } = bp.p;
          const lift = Math.max(0, z);
          const shX = x - BW / 2 + 12 + lift * 0.24;
          const shY = y - BH / 2 + 18 + lift * 0.34;
          const shOpacity =
            Math.max(0, Math.min(1, o)) * Math.max(0.18, 0.85 - lift * 0.003);
          sh.style.transform = `translate3d(${shX}px, ${shY}px, 0) rotateZ(${rz}deg) scale(${
            s * (1 + lift * 0.0008)
          })`;
          sh.style.opacity = `${shOpacity}`;
        }
      }

      // Cursor tooltip positioning
      if (tooltipRef.current) {
        const showTip =
          sim.hoverIdx !== -1 &&
          sim.dragIdx === -1 &&
          sim.focusedIdx === -1 &&
          sim.activeMask[sim.hoverIdx];
        if (showTip) {
          const hb = BOOKS[sim.hoverIdx];
          const titleEl = tooltipRef.current.querySelector('[data-tip-title]');
          const authorEl = tooltipRef.current.querySelector(
            '[data-tip-author]'
          );
          if (titleEl) titleEl.textContent = hb.title;
          if (authorEl) authorEl.textContent = hb.author;
          tooltipRef.current.style.transform = `translate3d(${
            sim.ptrX + 16
          }px, ${sim.ptrY + 14}px, 0)`;
          tooltipRef.current.style.opacity = '1';
        } else {
          tooltipRef.current.style.opacity = '0';
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', applyDims);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      window.removeEventListener('wheel', onWheel);
    };
  }, [showToast]);

  const focusedBook = focusedBookId
    ? BOOKS.find((b) => b.id === focusedBookId) || null
    : null;

  const inspectBookInHero = useCallback((book: BookItem) => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setFocusedBookId(book.id);
  }, []);

  const jumpToMemory = useCallback((bookId: string) => {
    setMemorySelectedBookId(bookId);
    const el = document.getElementById('memories');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const jumpToHeroShelf = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => {
      shelfButtonRef.current?.click();
    }, 350);
  }, []);

  const addBookToUserList = useCallback(
    (
      userId: string,
      bookId: string,
      existingList?: ReadingListEntry[]
    ): { nextList: ReadingListEntry[]; added: boolean } => {
      const base = existingList ?? loadUserReadingList(userId);
      if (base.some((item) => item.bookId === bookId)) {
        return { nextList: base, added: false };
      }
      const now = Date.now();
      const nextList: ReadingListEntry[] = [
        { bookId, status: 'Want to Read', addedAt: now, updatedAt: now },
        ...base,
      ];
      saveUserReadingList(userId, nextList);
      return { nextList, added: true };
    },
    []
  );

  const handleAddToReadFromExplore = useCallback(
    (book: ExploreBook, currentExploreUrl: string) => {
      registerExternalBooks([book]);

      if (!currentUser) {
        setPendingAction({
          type: 'add-to-read',
          bookId: book.id,
          returnTo: currentExploreUrl,
          createdAt: Date.now(),
        });
        const params = new URLSearchParams({
          redirect: currentExploreUrl,
          pendingBook: book.id,
        });
        navigate(`/signin?${params.toString()}`);
        return;
      }

      const { nextList, added } = addBookToUserList(
        currentUser.id,
        book.id,
        readingList
      );
      setReadingList(nextList);
      if (BOOKS.some((b) => b.id === book.id)) {
        setShelfIds((prev) => (prev.includes(book.id) ? prev : [book.id, ...prev]));
      }
      if (added) {
        if (currentUser.authProvider === 'google') {
          void upsertFirebaseReadingListItem(
            currentUser.id,
            book.id,
            'Want to Read'
          ).catch((err) => {
            console.error('Firestore add failed:', err);
            showToast('Saved locally; cloud sync will retry.');
          });
        }
        enqueueIfOffline('shelf', `Added ${book.title} to reading list`, {
          bookId: book.id,
        });
        showToast(`Added “${book.title}” to your reading list.`);
      } else {
        showToast(`“${book.title}” is already in your reading list.`);
      }
    },
    [
      currentUser,
      readingList,
      navigate,
      addBookToUserList,
      enqueueIfOffline,
      showToast,
    ]
  );

  const handleRemoveFromLibrary = useCallback(
    (bookId: string) => {
      if (!currentUser) return;
      const book = resolveExploreBookById(bookId);
      setReadingList((prev) => {
        const next = prev.filter((item) => item.bookId !== bookId);
        saveUserReadingList(currentUser.id, next);
        return next;
      });
      setShelfIds((prev) => prev.filter((id) => id !== bookId));
      if (currentUser.authProvider === 'google') {
        void removeFirebaseReadingListItem(currentUser.id, bookId).catch((err) => {
          console.error('Firestore remove failed:', err);
        });
      }
      enqueueIfOffline('shelf', `Removed ${bookId} from reading list`, { bookId });
      showToast(
        book
          ? `Removed “${book.title}” from your reading list.`
          : 'Removed from your reading list.'
      );
    },
    [currentUser, enqueueIfOffline, showToast]
  );

  const handleUpdateLibraryStatus = useCallback(
    (bookId: string, status: ReadingStatus) => {
      if (!currentUser) return;
      setReadingList((prev) => {
        const exists = prev.some((item) => item.bookId === bookId);
        const now = Date.now();
        const next = exists
          ? prev.map((item) =>
              item.bookId === bookId
                ? { ...item, status, updatedAt: now }
                : item
            )
          : [{ bookId, status, addedAt: now, updatedAt: now }, ...prev];
        saveUserReadingList(currentUser.id, next);
        return next;
      });
      if (currentUser.authProvider === 'google') {
        void upsertFirebaseReadingListItem(currentUser.id, bookId, status).catch(
          (err) => {
            console.error('Firestore status update failed:', err);
          }
        );
      }
      if (BOOKS.some((b) => b.id === bookId)) {
        handleUpdateJournal(bookId, (prev) => ({
          ...prev,
          status,
          updatedAt: Date.now(),
        }));
      }
      showToast(`Updated status to “${status}”.`);
    },
    [currentUser, handleUpdateJournal, showToast]
  );

  const handleAuthComplete = useCallback(
    async (
      user: SessionUser,
      redirectTarget: string,
      pendingBookId: string | null
    ) => {
      setSessionUser(user);

      let baseList: ReadingListEntry[] = [];
      if (user.authProvider === 'google' || user.authProvider === 'firebase') {
        try {
          baseList = await fetchFirebaseReadingList(user.id);
        } catch (err) {
          console.warn('Failed to load Firestore reading list:', err);
          baseList = loadUserReadingList(user.id);
        }
      } else {
        const localList = loadUserReadingList(user.id);
        const idbList = await hydrateUserReadingListFromIdb(user.id);
        baseList = localList.length > 0 ? localList : idbList || [];
      }

      if (pendingBookId) {
        const pendingBook = resolveExploreBookById(pendingBookId);
        const { nextList, added } = addBookToUserList(
          user.id,
          pendingBookId,
          baseList
        );
        if (
          added &&
          (user.authProvider === 'google' || user.authProvider === 'firebase')
        ) {
          try {
            await upsertFirebaseReadingListItem(
              user.id,
              pendingBookId,
              'Want to Read'
            );
          } catch (err) {
            console.warn('Failed to persist pending book to Firestore:', err);
          }
        }
        setReadingList(nextList);
        if (BOOKS.some((b) => b.id === pendingBookId)) {
          setShelfIds((prev) =>
            prev.includes(pendingBookId) ? prev : [pendingBookId, ...prev]
          );
        }
        setPendingAction(null);
        navigate(redirectTarget || '/explore');
        if (pendingBook) {
          showToast(
            added
              ? `Signed in and added “${pendingBook.title}” to your reading list.`
              : `Signed in—${pendingBook.title} is in your reading list.`
          );
        }
        return;
      }

      saveUserReadingList(user.id, baseList);
      setReadingList(baseList);
      setPendingAction(null);
      navigate(redirectTarget || '/library');
      showToast(`Welcome back, ${user.name}.`);
    },
    [addBookToUserList, navigate, setSessionUser, showToast]
  );

  const handleSignOut = useCallback(() => {
    void authSignOut().then(() => {
      setReadingList([]);
      showToast('Signed out.');
      if (
        pathname === '/library' ||
        pathname === '/profile' ||
        pathname === '/stats'
      ) {
        navigate('/explore');
      }
    });
  }, [authSignOut, pathname, navigate, showToast]);

  const handleOpenJournalForBook = useCallback(
    (bookId: string) => {
      setMemorySelectedBookId(bookId);
      navigate('/#memories');
    },
    [navigate]
  );

  // Bridge reader highlights from readingStore into journals for Section04Quotes (protected)
  const { enrichedJournalsForQuotes, booksForQuotes } = useMemo(() => {
    const readerHighlights = getAllHighlights();
    const mergedJournals: JournalMap = { ...journals };

    for (const h of readerHighlights) {
      const existing = mergedJournals[h.bookId] || DEFAULT_JOURNAL_ENTRY;
      const alreadyIncluded = existing.passages.some((p) => p.id === h.id);
      if (!alreadyIncluded) {
        mergedJournals[h.bookId] = {
          ...existing,
          passages: [
            {
              id: h.id,
              quote: h.selectedText,
              page: h.digitalPageIndex !== undefined ? String(h.digitalPageIndex + 1) : undefined,
              chapter: h.chapterTitle || h.chapterId,
              reflection: h.reflection || '',
              tag: 'Reader Highlight',
              createdAt: h.createdAt,
            },
            ...existing.passages,
          ],
        };
      }
    }

    const existingIds = new Set(BOOKS.map((b) => b.id));
    const catalogExtras: BookItem[] = (
      catalogJson as Array<{
        id: string;
        title: string;
        author: string;
        cover: string;
        description: string;
        genre: string[];
        moods: string[];
        pace: string;
        publicationYear: number;
      }>
    )
      .filter((c) => !existingIds.has(c.id))
      .map((c, idx) => ({
        ...BOOKS[0],
        id: c.id,
        index: BOOKS.length + idx,
        title: c.title,
        author: c.author,
        category: 'Fiction' as BookCategory,
        year: c.publicationYear || 1900,
        pages: 300,
        coverImage: c.cover,
        description: c.description,
      }));

    return {
      enrichedJournalsForQuotes: mergedJournals,
      booksForQuotes: [...BOOKS, ...catalogExtras],
    };
  }, [journals]);

  // Build catalog book lookup from books.json
  const catalogBookMeta = useMemo(() => {
    return new Map<string, {
      id: string; title: string; author: string; contentFile: string | null;
      contentAvailable: boolean; cover: string;
    }>(
      (catalogJson as Array<{ id: string; title: string; author: string; contentFile: string | null; contentAvailable: boolean; cover: string }>)
        .map((b) => [b.id, b])
    );
  }, []);

  const renderPageContent = () => {
    // ── READER ROUTE ───────────────────────────────────────────────────────
    if (pathname === '/read') {
      const bookId = readerBookId ?? '';
      const catMeta = catalogBookMeta.get(bookId);
      const customMeta = !catMeta ? getCustomBookById(bookId) : null;
      const bookMeta =
        catMeta ??
        (customMeta
          ? {
              id: customMeta.id,
              title: customMeta.title,
              author: customMeta.author,
              contentFile: customMeta.contentReference,
              contentAvailable: customMeta.contentAvailable,
              cover: customMeta.cover,
            }
          : null);
      return (
        <ReaderPage
          bookId={bookId}
          bookMeta={bookMeta}
          currentUser={currentUser}
          readingList={readingList}
          onUpdateStatus={handleUpdateLibraryStatus}
          onNavigate={navigate}
          onSignOut={handleSignOut}
        />
      );
    }

    if (pathname === '/explore') {
      return (
        <ExplorePage
          search={search}
          currentUser={currentUser}
          readingList={readingList}
          onAddToRead={handleAddToReadFromExplore}
          onRemoveFromLibrary={handleRemoveFromLibrary}
          onUpdateStatus={handleUpdateLibraryStatus}
          onNavigate={navigate}
          onSignOut={handleSignOut}
        />
      );
    }

    if (pathname === '/signin' || pathname === '/signup') {
      return (
        <AuthPage
          mode={pathname === '/signin' ? 'signin' : 'signup'}
          search={search}
          currentUser={currentUser}
          readingListCount={readingList.length}
          onAuthComplete={handleAuthComplete}
          onNavigate={navigate}
          onSignOut={handleSignOut}
        />
      );
    }

    if (pathname === '/profile') {
      return (
        <ProfilePage
          currentUser={currentUser}
          authLoading={authLoading}
          readingList={readingList}
          onNavigate={navigate}
          onSignOut={handleSignOut}
        />
      );
    }

    if (pathname === '/stats') {
      return (
        <StatsPage
          currentUser={currentUser}
          authLoading={authLoading}
          readingList={readingList}
          onNavigate={navigate}
          onSignOut={handleSignOut}
        />
      );
    }

    if (pathname === '/library') {
      return (
        <LibraryPage
          currentUser={currentUser}
          readingList={readingList}
          onUpdateStatus={handleUpdateLibraryStatus}
          onRemoveBook={handleRemoveFromLibrary}
          onOpenJournalForBook={handleOpenJournalForBook}
          onNavigate={navigate}
          onSignOut={handleSignOut}
        />
      );
    }

    return (
      <>
        {/* Sticky Editorial Sub-Nav (appears once scrolled below the 100vh hero) */}
        <StickySubNav
          shelfCount={currentUser ? readingList.length : shelfIds.length}
          isOffline={isOffline}
          isSignedIn={Boolean(currentUser)}
          userName={currentUser?.name}
          onJumpToHeroShelf={jumpToHeroShelf}
          onNavigate={navigate}
        />

        {/* PRESERVED 100VH 3D BOOK-ORBIT HERO */}
        <section id="hero-stage" ref={heroStageRef} aria-label="Folio Room 3D Book Shelf">
          {/* Top Navigation */}
          <TopBar
            books={BOOKS}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectBook={openBookFocus}
            shelfIds={shelfIds}
            journals={journals}
            onRemoveFromShelf={handleRemoveFromShelf}
            shelfButtonRef={shelfButtonRef}
            shelfBump={shelfBump}
            isFocus={Boolean(focusedBook)}
          />

          {/* Hero Headline, Subline, CTA, Chips & Corner Controls */}
          <HeroOverlay
            books={BOOKS}
            mode={mode}
            onToggleMode={toggleMode}
            onExploreBooks={() => navigate('/explore')}
            activeCategory={activeCategory}
            onToggleCategory={handleToggleCategory}
            onShuffleRing={handleShuffleRing}
            isFocus={Boolean(focusedBook)}
          />

          {/* Floor Shadows Layer */}
          {BOOKS.map((book, i) => (
            <div
              key={`sh-${book.id}`}
              ref={(el) => {
                shadowRefs.current[i] = el;
              }}
              className="book-shadow"
            />
          ))}

        {/* 3D Book Stage */}
        <div
          id="stage"
          ref={stageRef}
          onPointerDown={(e) => {
            if (e.target !== stageRef.current) return;
            if (focusedBookId) {
              closeFocus();
              return;
            }
            if (simRef.current && simRef.current.mode === 'orbit') {
              const rect = heroStageRef.current?.getBoundingClientRect();
              simRef.current.bgDragging = true;
              simRef.current.bgLastX = rect ? e.clientX - rect.left : e.clientX;
            }
          }}
        >
          {BOOKS.map((book, i) => (
            <div
              key={book.id}
              ref={(el) => {
                bookRefs.current[i] = el;
              }}
              className="book"
              onPointerEnter={() => {
                if (simRef.current && simRef.current.focusedIdx === -1) {
                  simRef.current.hoverIdx = i;
                }
              }}
              onPointerLeave={() => {
                if (simRef.current && simRef.current.hoverIdx === i) {
                  simRef.current.hoverIdx = -1;
                }
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                const sim = simRef.current;
                if (!sim) return;
                if (sim.focusedIdx !== -1) {
                  if (i === sim.focusedIdx) {
                    setCoverOpened((prev) => !prev);
                  }
                  return;
                }
                const rect = heroStageRef.current?.getBoundingClientRect();
                const localX = rect ? e.clientX - rect.left : e.clientX;
                const localY = rect ? e.clientY - rect.top : e.clientY;
                sim.dragIdx = i;
                sim.dragStartX = localX;
                sim.dragStartY = localY;
                sim.dragLastX = localX;
                sim.dragLastY = localY;
                sim.dragMoved = false;
                sim.dragVX = 0;
                sim.dragVY = 0;
                e.currentTarget.classList.add('dragging');
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore capture failures
                }
              }}
            >
              <div className="b3d">
                {/* Page Edges */}
                <div className="face face-fore" />
                <div className="face face-top" />
                <div className="face face-bottom" />

                {/* Back & Spine */}
                <div
                  className="face face-back"
                  style={{ backgroundColor: book.colors.spine }}
                />
                <div
                  className="face face-spine"
                  style={{ backgroundColor: book.colors.spine }}
                />

                {/* First Page (revealed when cover opens) */}
                <div className="face face-page1">
                  <div>
                    <div
                      className="uppercase tracking-[0.14em] font-medium text-[#86827a]"
                      style={{ fontSize: 'calc(var(--w) * 0.045)' }}
                    >
                      {book.category}
                    </div>
                    <div
                      className="font-display font-semibold leading-[1.06] tracking-[-0.025em] text-[#141414]"
                      style={{
                        fontSize: 'calc(var(--w) * 0.095)',
                        marginTop: 'calc(var(--w) * 0.035)',
                      }}
                    >
                      {book.title}
                    </div>
                    <div
                      className="text-[#141414]/75 leading-[1.48]"
                      style={{
                        fontSize: 'calc(var(--w) * 0.054)',
                        marginTop: 'calc(var(--w) * 0.055)',
                      }}
                    >
                      {book.note}
                    </div>
                  </div>
                  <div
                    className="border-t border-[#141414]/12 pt-1.5 flex items-center justify-between text-[#86827a]"
                    style={{ fontSize: 'calc(var(--w) * 0.046)' }}
                  >
                    <span className="truncate pr-1">{book.author}</span>
                    <span className="tabular-nums shrink-0">{book.year}</span>
                  </div>
                </div>

                {/* Front Cover + Endpaper Reverse */}
                <div className="face face-front">
                  <div className="cv">
                    <BookCoverArt book={book} size="full" />
                    <div className="crease" />
                    <div className="sheen" />
                  </div>
                  <div
                    className="inside"
                    style={{ backgroundColor: book.colors.endpaper }}
                  >
                    <div
                      className="uppercase tracking-[0.16em] opacity-40"
                      style={{
                        fontSize: 'calc(var(--w) * 0.04)',
                        color:
                          book.colors.endpaper === '#141414' ||
                          book.colors.endpaper === '#1c2630' ||
                          book.colors.endpaper === '#1e2a24' ||
                          book.colors.endpaper === '#1d283a' ||
                          book.colors.endpaper === '#1e3a5f'
                            ? '#f4f1ea'
                            : '#141414',
                      }}
                    >
                      Folio Room
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Cursor Hover Tooltip (scoped inside hero stage) */}
        <div
          ref={tooltipRef}
          className="absolute left-0 top-0 z-50 pointer-events-none opacity-0 transition-opacity duration-150 px-3 py-1.5 rounded-full bg-[#141414] text-[#f4f1ea] shadow-lg flex items-center gap-2 whitespace-nowrap"
        >
          <span data-tip-title className="text-[12px] font-medium" />
          <span className="text-[#86827a] text-[11px]">·</span>
          <span data-tip-author className="text-[11.5px] text-[#f4f1ea]/75" />
        </div>
      </section>

      {/* EDITORIAL LANDING EXPERIENCE BELOW THE 3D HERO */}
      <Section01Discover
        books={BOOKS}
        shelfIds={shelfIds}
        onToggleShelf={handleToggleShelfSimple}
        onInspectInHero={inspectBookInHero}
        onJumpToMemory={jumpToMemory}
      />

      <Section02Stats journals={journals} goals={goals} currentUserId={currentUser?.id} />

      <Section03Memories
        books={BOOKS}
        journals={journals}
        selectedBookId={memorySelectedBookId}
        onSelectBookId={setMemorySelectedBookId}
        onUpdateJournal={handleUpdateJournal}
        onShowToast={showToast}
      />

      <Section04Quotes
        books={booksForQuotes}
        journals={enrichedJournalsForQuotes}
        onUpdateJournal={handleUpdateJournal}
        onShowToast={showToast}
      />

      <Section05Offline
        books={BOOKS}
        shelfIds={shelfIds}
        journals={journals}
        isOffline={isOffline}
        simulatedOffline={simulatedOffline}
        onToggleSimulatedOffline={() => {
          setSimulatedOffline((prev) => {
            const next = !prev;
            showToast(
              next
                ? 'Offline testing mode enabled—changes queue in IndexedDB.'
                : 'Reconnected—checking queued updates.'
            );
            return next;
          });
        }}
        syncQueue={syncQueue}
        syncState={syncState}
        lastSyncedAt={lastSyncedAt}
        onLogOfflineProgress={handleLogOfflineProgress}
        onSyncNow={handleSyncNow}
      />

      <Section06Community
        books={BOOKS}
        journals={journals}
        onShowToast={showToast}
      />

      <Section07Goals
        books={BOOKS}
        goals={goals}
        onUpdateGoals={handleUpdateGoals}
        onShowToast={showToast}
      />

      <Section09Faq />

      <Section10Closing />

      {/* Focus View Overlay (fixed viewport) */}
      <FocusPanel
        book={focusedBook}
        isOpen={Boolean(focusedBook)}
        coverOpened={coverOpened}
        onToggleCover={() => setCoverOpened((o) => !o)}
        onClose={closeFocus}
        onPrev={() => stepFocus(-1)}
        onNext={() => stepFocus(1)}
        isOnShelf={Boolean(focusedBook && shelfIds.includes(focusedBook.id))}
        onAddToShelf={handleAddToShelf}
        journalEntry={
          focusedBook
            ? journals[focusedBook.id] || DEFAULT_JOURNAL_ENTRY
            : DEFAULT_JOURNAL_ENTRY
        }
        onUpdateJournal={handleUpdateJournal}
        onShowToast={showToast}
      />

      {/* Flying Cover Clone for Add-to-Shelf Arc */}
      {flyingClone && (
        <div
          ref={flyRef}
          className="fixed z-50 pointer-events-none rounded-[4px] overflow-hidden shadow-2xl"
          style={{
            left: flyingClone.startX,
            top: flyingClone.startY,
            width: flyingClone.startW,
            height: flyingClone.startH,
            transformOrigin: 'center center',
          }}
        >
          <BookCoverArt book={flyingClone.book} size="thumb" />
        </div>
      )}
      </>
    );
  };

  return (
    <div className="relative w-full min-h-screen">
      {renderPageContent()}

      {/* Global Bottom Toast */}
      <div
        className={`fixed bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-[80] pointer-events-none transition-all duration-200 ${
          toastMsg ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        {toastMsg && (
          <div className="px-4 py-2 rounded-full bg-[#141414] text-[#f4f1ea] text-[12.5px] font-medium shadow-lg whitespace-nowrap">
            {toastMsg}
          </div>
        )}
      </div>
    </div>
  );
}
