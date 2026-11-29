/**
 * ReaderPage.tsx — Full-screen in-browser ebook reader.
 *
 * Key design decisions:
 * - DOM-measured real pagination via paginationEngine.paginateInBrowserDom()
 * - Forward turns advance furthestReadWordOffset only when sequential
 * - Backward turns never reduce furthestReadWordOffset
 * - Direct chapter jumps do NOT inflate progress
 * - Completion only triggers when reaching the final page sequentially
 * - All state persisted in localStorage via readingStore
 */

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  List,
  Minus,
  Moon,
  Plus,
  Settings,
  Sun,
  X,
  Check,
  Highlighter,
  StickyNote,
} from 'lucide-react';

import {
  parseBookContent,
  paginateInBrowserDom,
  findPageIndexForWordOffset,
  createInitialReadingState,
  reconcileStateAfterRepagination,
  applySequentialForwardTurn,
  applySequentialBackwardTurn,
  applyDirectJump,
  undoBookCompletion,
  DigitalPage,
  ParsedBook,
} from '../lib/paginationEngine';

import {
  getReadingState,
  saveReadingState,
  loadReaderSettings,
  saveReaderSettings,
  newId,
  saveBookmark,
  getBookmarksForBook,
  deleteBookmark,
  saveHighlight,
  getHighlightsForBook,
} from '../lib/readingStore';

import {
  ReadingStateRecord,
  ReaderSettings,
  ReaderBookmark,
  ReaderHighlight,
  HighlightColor,
  ReadingStatus,
} from '../types/reading';

import { EditorialPageNav } from './EditorialPageNav';
import { ReadingListEntry, SessionUser } from '../lib/authStore';
import { idbGetBookText, idbSaveBookText } from '../lib/offlineDb';
import { animate } from 'motion';

// ── Types ─────────────────────────────────────────────────────────────────────

interface BookMeta {
  id: string;
  title: string;
  author: string;
  contentFile: string | null;
  contentAvailable: boolean;
  cover: string;
}

interface ReaderPageProps {
  bookId: string;
  bookMeta: BookMeta | null;
  currentUser: SessionUser | null;
  readingList: ReadingListEntry[];
  onUpdateStatus: (bookId: string, status: ReadingStatus) => void;
  onNavigate: (to: string) => void;
  onSignOut: () => void;
}

// ── Theme helpers ─────────────────────────────────────────────────────────────

const THEMES = {
  light: {
    bg: '#FEFCF8',
    text: '#1a1814',
    mute: '#6B6560',
    border: '#E8E4DC',
    header: 'rgba(254,252,248,0.95)',
    btn: '#292723',
    btnText: '#FFFFFF',
  },
  sepia: {
    bg: '#F5EDD8',
    text: '#2C2416',
    mute: '#7A6A4F',
    border: '#D9C9A8',
    header: 'rgba(245,237,216,0.95)',
    btn: '#5C3D14',
    btnText: '#F5EDD8',
  },
  dark: {
    bg: '#1A1816',
    text: '#E8E0D0',
    mute: '#8A8070',
    border: '#302C28',
    header: 'rgba(26,24,22,0.95)',
    btn: '#E8E0D0',
    btnText: '#1A1816',
  },
};

const FONT_CSS: Record<string, string> = {
  serif: "'Cormorant Garamond', Georgia, serif",
  sans: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
};

const WIDTH_PX: Record<string, number> = {
  narrow: 580,
  medium: 720,
  wide: 900,
};

// ── GUEST_USER_ID for unauthenticated readers ─────────────────────────────────
const GUEST_USER_ID = '__guest__';

// ── Selection toolbar ─────────────────────────────────────────────────────────

interface SelectionToolbarProps {
  anchorRect: DOMRect;
  selectedText: string;
  settings: ReaderSettings;
  onHighlight: (color: HighlightColor) => void;
  onNote: () => void;
  onBookmark: () => void;
  onClose: () => void;
}

function SelectionToolbar({
  anchorRect,
  settings,
  onHighlight,
  onNote,
  onBookmark,
  onClose,
}: SelectionToolbarProps) {
  const theme = THEMES[settings.theme];
  const top = anchorRect.top - 60 + window.scrollY;
  const left = anchorRect.left + anchorRect.width / 2;

  return (
    <div
      className="fixed z-[200] flex items-center gap-1 px-2 py-1.5 rounded-lg shadow-xl border"
      style={{
        top: Math.max(8, top),
        left,
        transform: 'translateX(-50%)',
        background: theme.btn,
        borderColor: theme.border,
        color: theme.btnText,
      }}
    >
      {(['amber', 'sage', 'rose'] as HighlightColor[]).map((c) => (
        <button
          key={c}
          onClick={() => onHighlight(c)}
          title={`Highlight ${c}`}
          className="w-5 h-5 rounded-full border-2 border-white/30 hover:scale-110 transition-transform"
          style={{
            background: c === 'amber' ? '#F59E0B' : c === 'sage' ? '#6B9E6E' : '#D6809A',
          }}
        />
      ))}
      <div className="w-px h-4 bg-white/20 mx-0.5" />
      <button
        onClick={onNote}
        title="Add note"
        className="p-1 hover:opacity-70 transition-opacity"
      >
        <StickyNote className="w-3.5 h-3.5" />
      </button>
      <button
        onClick={onBookmark}
        title="Bookmark"
        className="p-1 hover:opacity-70 transition-opacity"
      >
        <Bookmark className="w-3.5 h-3.5" />
      </button>
      <button
        onClick={onClose}
        title="Close"
        className="p-1 hover:opacity-70 transition-opacity"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

// ── Completion overlay ─────────────────────────────────────────────────────────

interface CompletionOverlayProps {
  title: string;
  author: string;
  completedAt: number;
  settings: ReaderSettings;
  onUndo: () => void;
  onClose: () => void;
}

function CompletionOverlay({ title, author, completedAt, settings, onUndo, onClose }: CompletionOverlayProps) {
  const theme = THEMES[settings.theme];
  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center p-6"
      style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}
    >
      <div
        className="max-w-[480px] w-full p-10 rounded-lg text-center shadow-2xl"
        style={{ background: theme.bg, color: theme.text, border: `1px solid ${theme.border}` }}
      >
        <div className="text-[11px] uppercase tracking-[0.18em] mb-4" style={{ color: theme.mute }}>
          Folio Room · Reading Complete
        </div>
        <div className="text-5xl mb-4">📖</div>
        <h2 className="font-serif-editorial font-semibold text-[32px] leading-[1.1] mb-2">
          You finished this book.
        </h2>
        <p className="text-[15px] leading-[1.6]" style={{ color: theme.mute }}>
          <em>{title}</em> by {author}
          <br />
          <span className="text-[13px]">
            Completed {new Date(completedAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}
          </span>
        </p>
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={onClose}
            className="px-6 py-2.5 text-[13.5px] font-medium rounded"
            style={{ background: theme.btn, color: theme.btnText }}
          >
            Back to Library
          </button>
          <button
            onClick={onUndo}
            className="px-6 py-2.5 text-[13px] border rounded"
            style={{ borderColor: theme.border, color: theme.mute }}
          >
            Undo Completion
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main ReaderPage ───────────────────────────────────────────────────────────

export const ReaderPage: React.FC<ReaderPageProps> = ({
  bookId,
  bookMeta,
  currentUser,
  readingList,
  onUpdateStatus,
  onNavigate,
  onSignOut,
}) => {
  const userId = currentUser?.id ?? GUEST_USER_ID;

  // ── Settings ─────────────────────────────────────────────────────────────
  const [settings, setSettings] = useState<ReaderSettings>(() => loadReaderSettings());
  const theme = THEMES[settings.theme];

  // ── Loading ───────────────────────────────────────────────────────────────
  const [loadState, setLoadState] = useState<'loading' | 'error' | 'ready'>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  // ── Parsed book + pages ───────────────────────────────────────────────────
  const [parsedBook, setParsedBook] = useState<ParsedBook | null>(null);
  const [pages, setPages] = useState<DigitalPage[]>([]);

  // ── Reading state ─────────────────────────────────────────────────────────
  const [readingState, setReadingState] = useState<ReadingStateRecord | null>(null);

  // ── UI state ──────────────────────────────────────────────────────────────
  const [showSettings, setShowSettings] = useState(false);
  const [showToc, setShowToc] = useState(false);
  const [showCompletion, setShowCompletion] = useState(false);
  const [completionDismissed, setCompletionDismissed] = useState(false);

  // ── Bookmarks & Highlights ────────────────────────────────────────────────
  const [bookmarks, setBookmarks] = useState<ReaderBookmark[]>([]);
  const [highlights, setHighlights] = useState<ReaderHighlight[]>([]);
  const [selectionAnchor, setSelectionAnchor] = useState<DOMRect | null>(null);
  const [selectionText, setSelectionText] = useState('');
  const [noteInputText, setNoteInputText] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [noteColor, setNoteColor] = useState<HighlightColor>('amber');
  const [bookmarkAdded, setBookmarkAdded] = useState(false);

  // ── Refs ──────────────────────────────────────────────────────────────────
  const contentRef = useRef<HTMLDivElement>(null);
  const pageAreaRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const repaginateTimerRef = useRef<number | null>(null);
  const justCompletedRef = useRef(false);

  // ── Keyboard swipe state ──────────────────────────────────────────────────
  const touchStartXRef = useRef<number | null>(null);

  // ── Measure container dimensions ──────────────────────────────────────────
  const [containerDims, setContainerDims] = useState<{ w: number; h: number } | null>(null);

  // ── Load book text (IndexedDB first for offline & custom uploads, then network) ──
  useEffect(() => {
    let cancelled = false;
    if (!bookMeta) {
      setLoadState('error');
      setErrorMsg('Book not found.');
      return;
    }

    setLoadState('loading');

    (async () => {
      try {
        // 1. Check IndexedDB first (covers offline cached books & custom uploaded .txt books)
        const cachedText = await idbGetBookText(bookId);
        if (cachedText) {
          if (cancelled) return;
          const parsed = parseBookContent(cachedText);
          setParsedBook(parsed);
          setLoadState('ready');
          return;
        }

        // 2. Otherwise require a bundled/public contentFile
        if (!bookMeta.contentFile || !bookMeta.contentAvailable) {
          if (cancelled) return;
          setLoadState('error');
          setErrorMsg(
            'This book is marked as tracking-only. Full text is not available for in-browser reading.'
          );
          return;
        }

        const r = await fetch(bookMeta.contentFile);
        if (!r.ok) throw new Error(`Failed to load book text (HTTP ${r.status})`);
        const text = await r.text();
        if (cancelled) return;

        // Cache in IndexedDB for offline access
        void idbSaveBookText(bookId, text);

        const parsed = parseBookContent(text);
        setParsedBook(parsed);
        setLoadState('ready');
      } catch (e) {
        if (cancelled) return;
        setLoadState('error');
        setErrorMsg((e as Error).message || 'Could not load book text.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [bookId, bookMeta]);

  // ── Measure container after content loads ─────────────────────────────────
  useLayoutEffect(() => {
    if (loadState !== 'ready' || !pageAreaRef.current) return;
    const rect = pageAreaRef.current.getBoundingClientRect();
    setContainerDims({ w: rect.width, h: rect.height });
  }, [loadState]);

  // ── Repaginate when settings or container changes ─────────────────────────
  useEffect(() => {
    if (!parsedBook || !containerDims) return;
    if (containerDims.w < 60 || containerDims.h < 60) return;

    const widthPx = Math.min(WIDTH_PX[settings.readingWidth], containerDims.w - 48);

    const newPages = paginateInBrowserDom(parsedBook, {
      containerWidthPx: widthPx,
      containerHeightPx: containerDims.h - 32, // leave room for page number footer
      fontFamilyCss: FONT_CSS[settings.fontFamily],
      fontSizePx: settings.fontSize,
      lineHeight: settings.lineHeight,
    });

    setPages(newPages);

    setReadingState((prev) => {
      let next: ReadingStateRecord;
      if (!prev) {
        next = createInitialReadingState(userId, bookId, newPages, parsedBook.totalWordCount);
      } else {
        next = reconcileStateAfterRepagination(prev, newPages, parsedBook.totalWordCount);
      }

      // Restore from localStorage on first load
      const stored = getReadingState(userId, bookId);
      if (!prev && stored) {
        next = reconcileStateAfterRepagination(stored, newPages, parsedBook.totalWordCount);
      }

      return next;
    });
  }, [parsedBook, containerDims, settings, userId, bookId]);

  // ── Load bookmarks & highlights on mount ─────────────────────────────────
  useEffect(() => {
    setBookmarks(getBookmarksForBook(userId, bookId));
    setHighlights(getHighlightsForBook(userId, bookId));
  }, [userId, bookId]);

  // ── Persist reading state (debounced 400ms) ───────────────────────────────
  const persistState = useCallback((state: ReadingStateRecord) => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveReadingState(state);
      // Sync library status if changed
      if (state.status === 'Finished') {
        onUpdateStatus(bookId, 'Finished');
      } else if (state.status === 'Reading') {
        onUpdateStatus(bookId, 'Reading');
      }
    }, 400);
  }, [bookId, onUpdateStatus]);

  // Persist on unmount too
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (readingState) saveReadingState(readingState);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Persist when readingState changes ────────────────────────────────────
  useEffect(() => {
    if (!readingState) return;
    persistState(readingState);
    // Completion overlay
    if (readingState.status === 'Finished' && justCompletedRef.current && !completionDismissed) {
      justCompletedRef.current = false;
      setShowCompletion(true);
    }
  }, [readingState, persistState, completionDismissed]);

  // ── Re-measure container on resize ───────────────────────────────────────
  useEffect(() => {
    const onResize = () => {
      if (!pageAreaRef.current) return;
      const rect = pageAreaRef.current.getBoundingClientRect();
      if (repaginateTimerRef.current) window.clearTimeout(repaginateTimerRef.current);
      repaginateTimerRef.current = window.setTimeout(() => {
        setContainerDims({ w: rect.width, h: rect.height });
      }, 200);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (repaginateTimerRef.current) window.clearTimeout(repaginateTimerRef.current);
    };
  }, []);

  // ── Current page ──────────────────────────────────────────────────────────
  const currentPageIndex = readingState?.currentPageIndex ?? 0;
  const currentPage = pages[currentPageIndex] ?? null;

  // ── Page turns ────────────────────────────────────────────────────────────
  const goForward = useCallback(() => {
    if (!readingState || !pages.length) return;
    const { nextState, justCompleted } = applySequentialForwardTurn(
      readingState,
      pages,
      parsedBook?.totalWordCount ?? 0
    );
    if (justCompleted) justCompletedRef.current = true;
    setReadingState(nextState);

    // Sync library status automatically when reading
    if (currentUser) {
      const existing = readingList.find((item) => item.bookId === bookId);
      if (justCompleted) {
        onUpdateStatus(bookId, 'Finished');
      } else if (!existing || existing.status === 'Want to Read') {
        onUpdateStatus(bookId, 'Reading');
      }
    }

    // Page-turn animation
    if (contentRef.current) {
      animate(contentRef.current, { opacity: [1, 0, 1] }, { duration: 0.22, ease: 'easeInOut' });
    }
  }, [readingState, pages, parsedBook, currentUser, readingList, bookId, onUpdateStatus]);

  const goBackward = useCallback(() => {
    if (!readingState || !pages.length) return;
    const nextState = applySequentialBackwardTurn(readingState, pages);
    setReadingState(nextState);
    if (contentRef.current) {
      animate(contentRef.current, { opacity: [1, 0, 1] }, { duration: 0.22, ease: 'easeInOut' });
    }
  }, [readingState, pages]);

  // ── TOC Jump ──────────────────────────────────────────────────────────────
  const jumpToChapter = useCallback(
    (chapterId: string) => {
      if (!readingState || !pages.length || !parsedBook) return;
      const chapter = parsedBook.chapters.find((c) => c.id === chapterId);
      if (!chapter) return;
      const targetPageIdx = findPageIndexForWordOffset(pages, chapter.startWordOffset);
      const nextState = applyDirectJump(readingState, pages, targetPageIdx);
      setReadingState(nextState);
      setShowToc(false);
    },
    [readingState, pages, parsedBook]
  );

  // ── Keyboard navigation ───────────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showSettings || showToc || showNoteInput) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault();
        goForward();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        goBackward();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goForward, goBackward, showSettings, showToc, showNoteInput]);

  // ── Touch swipe ───────────────────────────────────────────────────────────
  const onTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) > 48) {
      dx < 0 ? goForward() : goBackward();
    }
  };

  // ── Settings change ───────────────────────────────────────────────────────
  const updateSettings = useCallback((patch: Partial<ReaderSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveReaderSettings(next);
      return next;
    });
    // Re-measure on next frame since font/size changed
    requestAnimationFrame(() => {
      if (!pageAreaRef.current) return;
      const rect = pageAreaRef.current.getBoundingClientRect();
      setContainerDims({ w: rect.width, h: rect.height });
    });
  }, []);

  // ── Text selection → toolbar ──────────────────────────────────────────────
  const onMouseUp = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.toString().trim()) {
      setSelectionAnchor(null);
      setSelectionText('');
      return;
    }
    const text = sel.toString().trim();
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    setSelectionText(text);
    setSelectionAnchor(rect);
  }, []);

  // ── Add highlight ─────────────────────────────────────────────────────────
  const handleHighlight = useCallback(
    (color: HighlightColor) => {
      if (!selectionText || !currentPage) return;
      const h: ReaderHighlight = {
        id: newId(),
        userId,
        bookId,
        chapterId: currentPage.chapterId,
        chapterTitle: currentPage.chapterTitle,
        startOffset: currentPage.startWordOffset,
        endOffset: currentPage.endWordOffset,
        selectedText: selectionText,
        reflection: '',
        color,
        digitalPageIndex: currentPageIndex,
        createdAt: Date.now(),
      };
      saveHighlight(h);
      setHighlights((prev) => [...prev, h]);
      setSelectionAnchor(null);
      window.getSelection()?.removeAllRanges();
    },
    [selectionText, currentPage, userId, bookId, currentPageIndex]
  );

  // ── Add note ──────────────────────────────────────────────────────────────
  const handleSaveNote = useCallback(() => {
    if (!currentPage) return;
    const h: ReaderHighlight = {
      id: newId(),
      userId,
      bookId,
      chapterId: currentPage.chapterId,
      chapterTitle: currentPage.chapterTitle,
      startOffset: currentPage.startWordOffset,
      endOffset: currentPage.endWordOffset,
      selectedText: selectionText || `Page ${currentPageIndex + 1}`,
      reflection: noteInputText,
      color: noteColor,
      digitalPageIndex: currentPageIndex,
      createdAt: Date.now(),
    };
    saveHighlight(h);
    setHighlights((prev) => [...prev, h]);
    setShowNoteInput(false);
    setNoteInputText('');
    setSelectionAnchor(null);
  }, [currentPage, userId, bookId, selectionText, noteInputText, noteColor, currentPageIndex]);

  // ── Add bookmark ──────────────────────────────────────────────────────────
  const handleBookmark = useCallback(() => {
    if (!currentPage || !readingState) return;
    const bm: ReaderBookmark = {
      id: newId(),
      userId,
      bookId,
      chapterId: currentPage.chapterId,
      chapterTitle: currentPage.chapterTitle,
      textOffset: currentPage.startWordOffset,
      digitalPageIndex: currentPageIndex,
      note: selectionText || '',
      createdAt: Date.now(),
    };
    saveBookmark(bm);
    setBookmarks((prev) => [...prev, bm]);
    setSelectionAnchor(null);
    setBookmarkAdded(true);
    window.setTimeout(() => setBookmarkAdded(false), 2000);
  }, [currentPage, readingState, userId, bookId, currentPageIndex, selectionText]);

  const removeBookmark = useCallback((id: string) => {
    deleteBookmark(id);
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const currentPageBookmarks = useMemo(
    () => bookmarks.filter((b) => b.digitalPageIndex === currentPageIndex),
    [bookmarks, currentPageIndex]
  );

  // ── Current chapter title ─────────────────────────────────────────────────
  const currentChapterTitle = currentPage?.chapterTitle ?? '';

  // ── Undo completion ───────────────────────────────────────────────────────
  const handleUndoCompletion = useCallback(() => {
    if (!readingState || !pages.length || !parsedBook) return;
    const restored = undoBookCompletion(readingState, pages, parsedBook.totalWordCount);
    setReadingState(restored);
    setShowCompletion(false);
    setCompletionDismissed(true);
  }, [readingState, pages, parsedBook]);

  // ── Render helpers ────────────────────────────────────────────────────────

  if (!bookMeta) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: theme.bg, color: theme.text }}
      >
        <div className="text-center p-8">
          <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <h1 className="font-serif-editorial text-[28px] mb-2">Book not found</h1>
          <button
            onClick={() => onNavigate('/explore')}
            className="mt-4 px-5 py-2.5 text-[13px] font-medium"
            style={{ background: theme.btn, color: theme.btnText }}
          >
            Browse Catalogue
          </button>
        </div>
      </div>
    );
  }

  if (loadState === 'error') {
    return (
      <div
        className="min-h-screen flex flex-col"
        style={{ background: theme.bg, color: theme.text }}
      >
        <EditorialPageNav
          currentRoute="/read"
          currentUser={currentUser}
          readingListCount={readingList.length}
          onNavigate={onNavigate}
          onSignOut={onSignOut}
        />
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="max-w-[460px] text-center">
            <BookOpen className="w-10 h-10 mx-auto mb-4 opacity-30" />
            <h2 className="font-serif-editorial text-[26px] mb-2">Cannot open this book</h2>
            <p className="text-[14px] leading-[1.65] mb-6" style={{ color: theme.mute }}>
              {errorMsg}
            </p>
            <button
              onClick={() => onNavigate('/library')}
              className="px-5 py-2.5 text-[13px] font-medium"
              style={{ background: theme.btn, color: theme.btnText }}
            >
              Back to Library
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalPages = pages.length;
  const progress = readingState?.progressPercentage ?? 0;
  const displayPage = currentPageIndex + 1;

  return (
    <div
      className="min-h-screen flex flex-col select-none"
      style={{ background: theme.bg, color: theme.text }}
      onMouseUp={onMouseUp}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* ── HEADER ───────────────────────────────────────────────────────── */}
      <header
        className="sticky top-0 z-50 flex items-center gap-3 px-4 sm:px-6 py-3 border-b"
        style={{
          background: theme.header,
          borderColor: theme.border,
          backdropFilter: 'blur(8px)',
        }}
      >
        {/* Back */}
        <button
          onClick={() => onNavigate('/library')}
          className="flex items-center gap-1.5 text-[13px] font-medium hover:opacity-70 transition-opacity shrink-0"
          style={{ color: theme.mute }}
          aria-label="Back to library"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Library</span>
        </button>

        {/* Title */}
        <div className="flex-1 min-w-0 text-center">
          <div
            className="font-serif-editorial font-semibold text-[15px] leading-tight truncate"
            style={{ color: theme.text }}
          >
            {bookMeta.title}
          </div>
          <div className="text-[11px] truncate" style={{ color: theme.mute }}>
            {bookMeta.author}
          </div>
        </div>

        {/* Page indicator */}
        <div
          className="text-[11.5px] tabular-nums shrink-0 font-medium"
          style={{ color: theme.mute }}
        >
          {loadState === 'ready' && totalPages > 0
            ? `${displayPage} / ${totalPages}`
            : '—'}
        </div>

        {/* Bookmark indicator */}
        <button
          onClick={handleBookmark}
          aria-label={bookmarkAdded ? 'Bookmarked!' : 'Bookmark current page'}
          className="p-1.5 rounded hover:opacity-70 transition-opacity"
          style={{ color: bookmarkAdded ? '#D97706' : theme.mute }}
        >
          {bookmarkAdded ? (
            <Check className="w-4 h-4" />
          ) : (
            <Bookmark
              className="w-4 h-4"
              fill={currentPageBookmarks.length > 0 ? 'currentColor' : 'none'}
            />
          )}
        </button>

        {/* TOC */}
        <button
          onClick={() => { setShowToc((v) => !v); setShowSettings(false); }}
          aria-label="Table of contents"
          className="p-1.5 rounded hover:opacity-70 transition-opacity"
          style={{ color: theme.mute }}
        >
          <List className="w-4 h-4" />
        </button>

        {/* Settings */}
        <button
          onClick={() => { setShowSettings((v) => !v); setShowToc(false); }}
          aria-label="Reading settings"
          className="p-1.5 rounded hover:opacity-70 transition-opacity"
          style={{ color: theme.mute }}
        >
          <Settings className="w-4 h-4" />
        </button>
      </header>

      {/* ── SETTINGS PANEL ───────────────────────────────────────────────── */}
      {showSettings && (
        <div
          className="fixed top-[53px] right-4 z-[100] w-[300px] p-5 shadow-xl rounded-lg border"
          style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-[12px] uppercase tracking-[0.12em]" style={{ color: theme.mute }}>
              Reading Settings
            </span>
            <button onClick={() => setShowSettings(false)}>
              <X className="w-4 h-4" style={{ color: theme.mute }} />
            </button>
          </div>

          {/* Font size */}
          <div className="mb-4">
            <label className="text-[11px] uppercase tracking-[0.1em] mb-2 block" style={{ color: theme.mute }}>
              Font Size ({settings.fontSize}px)
            </label>
            <div className="flex items-center gap-3">
              <button
                onClick={() => updateSettings({ fontSize: Math.max(14, settings.fontSize - 1) })}
                className="p-1 rounded"
                style={{ background: theme.border }}
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={14}
                max={26}
                value={settings.fontSize}
                onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
                className="flex-1"
              />
              <button
                onClick={() => updateSettings({ fontSize: Math.min(26, settings.fontSize + 1) })}
                className="p-1 rounded"
                style={{ background: theme.border }}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Font family */}
          <div className="mb-4">
            <label className="text-[11px] uppercase tracking-[0.1em] mb-2 block" style={{ color: theme.mute }}>
              Font
            </label>
            <div className="flex gap-2">
              {(['serif', 'sans'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => updateSettings({ fontFamily: f })}
                  className="flex-1 py-1.5 text-[13px] rounded border transition-colors"
                  style={{
                    borderColor: settings.fontFamily === f ? theme.btn : theme.border,
                    background: settings.fontFamily === f ? theme.btn : 'transparent',
                    color: settings.fontFamily === f ? theme.btnText : theme.text,
                    fontFamily: FONT_CSS[f],
                  }}
                >
                  {f === 'serif' ? 'Serif' : 'Sans'}
                </button>
              ))}
            </div>
          </div>

          {/* Line height */}
          <div className="mb-4">
            <label className="text-[11px] uppercase tracking-[0.1em] mb-2 block" style={{ color: theme.mute }}>
              Line Height ({settings.lineHeight.toFixed(2)})
            </label>
            <input
              type="range"
              min={1.3}
              max={2.2}
              step={0.05}
              value={settings.lineHeight}
              onChange={(e) => updateSettings({ lineHeight: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          {/* Reading width */}
          <div className="mb-4">
            <label className="text-[11px] uppercase tracking-[0.1em] mb-2 block" style={{ color: theme.mute }}>
              Reading Width
            </label>
            <div className="flex gap-2">
              {(['narrow', 'medium', 'wide'] as const).map((w) => (
                <button
                  key={w}
                  onClick={() => updateSettings({ readingWidth: w })}
                  className="flex-1 py-1.5 text-[12px] rounded border capitalize transition-colors"
                  style={{
                    borderColor: settings.readingWidth === w ? theme.btn : theme.border,
                    background: settings.readingWidth === w ? theme.btn : 'transparent',
                    color: settings.readingWidth === w ? theme.btnText : theme.text,
                  }}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>

          {/* Theme */}
          <div>
            <label className="text-[11px] uppercase tracking-[0.1em] mb-2 block" style={{ color: theme.mute }}>
              Theme
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => updateSettings({ theme: 'light' })}
                className="flex-1 py-1.5 text-[12px] rounded border flex items-center justify-center gap-1 transition-colors"
                style={{
                  borderColor: settings.theme === 'light' ? '#292723' : theme.border,
                  background: settings.theme === 'light' ? '#292723' : '#FEFCF8',
                  color: settings.theme === 'light' ? '#FFF' : '#292723',
                }}
              >
                <Sun className="w-3 h-3" /> Light
              </button>
              <button
                onClick={() => updateSettings({ theme: 'sepia' })}
                className="flex-1 py-1.5 text-[12px] rounded border flex items-center justify-center gap-1 transition-colors"
                style={{
                  borderColor: settings.theme === 'sepia' ? '#5C3D14' : theme.border,
                  background: settings.theme === 'sepia' ? '#F5EDD8' : 'transparent',
                  color: '#5C3D14',
                  fontWeight: settings.theme === 'sepia' ? '600' : '400',
                }}
              >
                Sepia
              </button>
              <button
                onClick={() => updateSettings({ theme: 'dark' })}
                className="flex-1 py-1.5 text-[12px] rounded border flex items-center justify-center gap-1 transition-colors"
                style={{
                  borderColor: settings.theme === 'dark' ? '#E8E0D0' : theme.border,
                  background: settings.theme === 'dark' ? '#1A1816' : 'transparent',
                  color: settings.theme === 'dark' ? '#E8E0D0' : theme.mute,
                }}
              >
                <Moon className="w-3 h-3" /> Dark
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TOC PANEL ────────────────────────────────────────────────────── */}
      {showToc && parsedBook && (
        <div
          className="fixed top-[53px] right-4 z-[100] w-[300px] max-h-[70vh] overflow-y-auto shadow-xl rounded-lg border"
          style={{ background: theme.bg, borderColor: theme.border }}
        >
          <div
            className="flex items-center justify-between p-4 border-b sticky top-0"
            style={{ background: theme.bg, borderColor: theme.border }}
          >
            <span className="text-[12px] uppercase tracking-[0.12em]" style={{ color: theme.mute }}>
              Chapters ({parsedBook.chapters.length})
            </span>
            <button onClick={() => setShowToc(false)}>
              <X className="w-4 h-4" style={{ color: theme.mute }} />
            </button>
          </div>
          <div className="py-2">
            {parsedBook.chapters.map((ch) => {
              const isActive = ch.id === currentPage?.chapterId;
              const isFurthest =
                readingState && ch.startWordOffset <= readingState.furthestReadWordOffset;
              return (
                <button
                  key={ch.id}
                  onClick={() => jumpToChapter(ch.id)}
                  className="w-full text-left px-4 py-2.5 text-[13px] transition-colors hover:opacity-80"
                  style={{
                    color: isActive ? theme.btn : isFurthest ? theme.text : theme.mute,
                    background: isActive ? `${theme.btn}15` : 'transparent',
                    fontWeight: isActive ? '600' : '400',
                  }}
                >
                  {ch.title}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── PROGRESS BAR ─────────────────────────────────────────────────── */}
      <div className="relative h-[2px] w-full" style={{ background: theme.border }}>
        <div
          className="absolute left-0 top-0 h-full transition-all duration-500"
          style={{
            width: `${progress}%`,
            background: settings.theme === 'sepia' ? '#8B6914' : '#292723',
          }}
        />
      </div>

      {/* ── CHAPTER LABEL ────────────────────────────────────────────────── */}
      {currentChapterTitle && currentChapterTitle !== 'Opening' && (
        <div
          className="text-center pt-6 pb-2 text-[11px] uppercase tracking-[0.18em]"
          style={{ color: theme.mute }}
        >
          {currentChapterTitle}
        </div>
      )}

      {/* ── PAGE CONTENT AREA ────────────────────────────────────────────── */}
      <div
        ref={pageAreaRef}
        className="flex-1 flex flex-col items-center px-4 py-6 overflow-hidden"
        style={{ minHeight: 0 }}
      >
        {loadState === 'loading' && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div
                className="w-8 h-8 border-2 rounded-full animate-spin mx-auto mb-4"
                style={{ borderColor: `${theme.mute}40`, borderTopColor: theme.mute }}
              />
              <p className="text-[13px]" style={{ color: theme.mute }}>
                Preparing your book…
              </p>
            </div>
          </div>
        )}

        {loadState === 'ready' && currentPage && (
          <div
            ref={contentRef}
            className="w-full overflow-hidden"
            style={{
              maxWidth: `${Math.min(WIDTH_PX[settings.readingWidth], (containerDims?.w ?? 800) - 48)}px`,
              fontFamily: FONT_CSS[settings.fontFamily],
              fontSize: `${settings.fontSize}px`,
              lineHeight: settings.lineHeight,
              color: theme.text,
              userSelect: 'text',
            }}
          >
            {currentPage.segments.map((seg, idx) => {
              const pageHighlights = highlights.filter(
                (h) => h.digitalPageIndex === currentPageIndex
              );

              if (seg.type === 'heading') {
                return (
                  <h2
                    key={idx}
                    className="font-serif-editorial font-semibold"
                    style={{
                      fontSize: `${Math.round(settings.fontSize * 1.42)}px`,
                      lineHeight: 1.2,
                      color: theme.text,
                      marginBottom: `${Math.round(settings.fontSize * 1.3)}px`,
                      marginTop: idx === 0 ? 0 : `${Math.round(settings.fontSize * 2)}px`,
                    }}
                  >
                    {seg.text}
                  </h2>
                );
              }

              // Check if this segment has a highlight
              const hl = pageHighlights.find(
                (h) =>
                  h.selectedText &&
                  seg.text.includes(h.selectedText.slice(0, 60))
              );

              const hlColors: Record<HighlightColor, string> = {
                amber: '#FEF08A80',
                sage: '#A7F3D080',
                rose: '#FBCFE880',
              };

              return (
                <p
                  key={idx}
                  style={{
                    margin: 0,
                    marginBottom:
                      idx < currentPage.segments.length - 1
                        ? `${Math.round(settings.fontSize * 0.95)}px`
                        : 0,
                    textIndent: seg.continuesPrevious ? 0 : `${settings.fontSize * 1.4}px`,
                    background: hl ? hlColors[hl.color] : 'transparent',
                    borderRadius: hl ? '2px' : '0',
                  }}
                >
                  {seg.text}
                </p>
              );
            })}
          </div>
        )}

        {loadState === 'ready' && (!currentPage || pages.length === 0) && (
          <div className="flex-1 flex items-center justify-center">
            <p style={{ color: theme.mute }}>Paginating…</p>
          </div>
        )}
      </div>

      {/* ── NOTE INPUT MODAL ─────────────────────────────────────────────── */}
      {showNoteInput && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.5)' }}
        >
          <div
            className="w-full max-w-[420px] p-6 rounded-lg shadow-xl border"
            style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}
          >
            <div className="flex items-center justify-between mb-4">
              <span className="font-medium text-[14px]">Add a note</span>
              <button onClick={() => setShowNoteInput(false)}>
                <X className="w-4 h-4" style={{ color: theme.mute }} />
              </button>
            </div>
            {selectionText && (
              <blockquote
                className="text-[13px] italic mb-3 pl-3 border-l-2"
                style={{ borderColor: theme.border, color: theme.mute }}
              >
                "{selectionText.slice(0, 120)}{selectionText.length > 120 ? '…' : ''}"
              </blockquote>
            )}
            <div className="flex gap-2 mb-3">
              {(['amber', 'sage', 'rose'] as HighlightColor[]).map((c) => (
                <button
                  key={c}
                  onClick={() => setNoteColor(c)}
                  className="w-6 h-6 rounded-full border-2 transition-all"
                  style={{
                    background: c === 'amber' ? '#F59E0B' : c === 'sage' ? '#6B9E6E' : '#D6809A',
                    borderColor: noteColor === c ? theme.text : 'transparent',
                    transform: noteColor === c ? 'scale(1.2)' : 'scale(1)',
                  }}
                />
              ))}
            </div>
            <textarea
              className="w-full border rounded p-3 text-[13.5px] resize-none focus:outline-none"
              style={{
                background: theme.border + '40',
                borderColor: theme.border,
                color: theme.text,
                minHeight: 80,
              }}
              placeholder="Your reflection or note…"
              value={noteInputText}
              onChange={(e) => setNoteInputText(e.target.value)}
              autoFocus
            />
            <div className="flex gap-2 mt-3 justify-end">
              <button
                onClick={() => setShowNoteInput(false)}
                className="px-4 py-2 text-[13px] border rounded"
                style={{ borderColor: theme.border, color: theme.mute }}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveNote}
                className="px-4 py-2 text-[13px] rounded font-medium"
                style={{ background: theme.btn, color: theme.btnText }}
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SELECTION TOOLBAR ────────────────────────────────────────────── */}
      {selectionAnchor && !showNoteInput && (
        <SelectionToolbar
          anchorRect={selectionAnchor}
          selectedText={selectionText}
          settings={settings}
          onHighlight={handleHighlight}
          onNote={() => setShowNoteInput(true)}
          onBookmark={handleBookmark}
          onClose={() => { setSelectionAnchor(null); window.getSelection()?.removeAllRanges(); }}
        />
      )}

      {/* ── PAGE NAV FOOTER ──────────────────────────────────────────────── */}
      <div
        className="sticky bottom-0 flex items-center justify-between gap-4 px-4 sm:px-8 py-3 border-t"
        style={{
          background: theme.header,
          borderColor: theme.border,
          backdropFilter: 'blur(8px)',
        }}
      >
        <button
          onClick={goBackward}
          disabled={currentPageIndex === 0 || loadState !== 'ready'}
          aria-label="Previous page"
          className="flex items-center gap-1.5 text-[13px] font-medium transition-opacity disabled:opacity-30"
          style={{ color: theme.text }}
        >
          <ChevronLeft className="w-5 h-5" />
          <span className="hidden sm:inline">Previous</span>
        </button>

        {/* Progress info */}
        <div className="text-center min-w-0">
          <div className="text-[11.5px] tabular-nums font-medium" style={{ color: theme.text }}>
            Page {displayPage} of {totalPages || '—'}
          </div>
          {readingState && (
            <div className="text-[10.5px] tabular-nums mt-0.5" style={{ color: theme.mute }}>
              Reader Progress: {progress}%
              {readingState.furthestDigitalPageIndex !== undefined &&
                readingState.furthestDigitalPageIndex > currentPageIndex && (
                  <span> · Furthest: {readingState.furthestDigitalPageIndex + 1}</span>
                )}
            </div>
          )}
        </div>

        <button
          onClick={goForward}
          disabled={
            (currentPageIndex >= totalPages - 1 && readingState?.status === 'Finished') ||
            loadState !== 'ready' ||
            totalPages === 0
          }
          aria-label="Next page"
          className="flex items-center gap-1.5 text-[13px] font-medium transition-opacity disabled:opacity-30"
          style={{ color: theme.text }}
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* ── CURRENT PAGE BOOKMARKS STRIP ─────────────────────────────────── */}
      {currentPageBookmarks.length > 0 && (
        <div
          className="flex flex-wrap gap-2 px-4 py-2 border-t text-[11px]"
          style={{ borderColor: theme.border, color: theme.mute }}
        >
          {currentPageBookmarks.map((bm) => (
            <div key={bm.id} className="flex items-center gap-1.5">
              <Bookmark className="w-3 h-3 text-amber-500" fill="currentColor" />
              <span>{bm.note || 'Bookmark'}</span>
              <button
                onClick={() => removeBookmark(bm.id)}
                className="hover:opacity-60 transition-opacity"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ── HIGHLIGHTS STRIP ─────────────────────────────────────────────── */}
      {highlights.filter((h) => h.digitalPageIndex === currentPageIndex && h.reflection).length > 0 && (
        <div
          className="px-4 py-2 border-t text-[11.5px] space-y-1"
          style={{ borderColor: theme.border }}
        >
          {highlights
            .filter((h) => h.digitalPageIndex === currentPageIndex && h.reflection)
            .map((h) => (
              <div key={h.id} className="flex items-start gap-2">
                <Highlighter
                  className="w-3 h-3 mt-0.5 shrink-0"
                  style={{
                    color:
                      h.color === 'amber' ? '#F59E0B' : h.color === 'sage' ? '#6B9E6E' : '#D6809A',
                  }}
                />
                <span style={{ color: theme.mute }}>
                  <em className="not-italic" style={{ color: theme.text }}>
                    "{h.selectedText.slice(0, 60)}"
                  </em>{' '}
                  — {h.reflection}
                </span>
              </div>
            ))}
        </div>
      )}

      {/* ── COMPLETION OVERLAY ───────────────────────────────────────────── */}
      {showCompletion && readingState?.completedAt && (
        <CompletionOverlay
          title={bookMeta.title}
          author={bookMeta.author}
          completedAt={readingState.completedAt}
          settings={settings}
          onUndo={handleUndoCompletion}
          onClose={() => { setShowCompletion(false); onNavigate('/library'); }}
        />
      )}
    </div>
  );
};
