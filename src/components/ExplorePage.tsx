import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  ExternalLink,
  Library,
  Loader2,
  Lock,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from 'motion/react';
import { BookPace, PACES } from '../data/books';
import {
  EXPLORE_CATALOGUE,
  EXPLORE_CATEGORIES,
  EXPLORE_MOODS,
  ExploreBook,
  ExploreCategory,
  ExploreMood,
  PrimaryBookType,
  findExploreBookById,
} from '../data/exploreCatalogue';
import { ReadingListEntry, SessionUser } from '../lib/authStore';
import {
  getCachedExternalBooks,
  registerExternalBooks,
} from '../lib/externalBooksStore';
import { ReadingStatus } from '../types/reading';
import { BookCoverArt } from './BookCoverArt';
import { CurvedBookArchive } from './CurvedBookArchive';
import { EditorialPageNav } from './EditorialPageNav';
import { normalizeText } from './TopBar';
import {
  ClipMaskReveal,
  ClipTextLines,
  EDITORIAL_EASE,
  EditorialRule,
} from './motion/EditorialMotion';

type EraFilter = 'all' | 'classic' | 'modern' | 'contemporary';
type SortOption = 'curated' | 'title' | 'year-desc' | 'year-asc' | 'pages-asc';
type SearchViewMode = 'archive' | 'grid';

interface LocalMatchRef {
  id: string;
  source: 'Node Leaf';
  matchReason: string;
}

interface BookSearchResponse {
  query: string;
  detectedEmotions: string[];
  aiSummary: string | null;
  aiStatus: 'active' | 'unavailable';
  localMatches: LocalMatchRef[];
  externalBooks: ExploreBook[];
  sources: {
    nodeLeaf: number;
    openLibrary: number;
    googleBooks: number;
    gutenberg: number;
  };
}

interface SearchArchiveState {
  query: string;
  detectedEmotions: string[];
  aiSummary: string | null;
  books: ExploreBook[];
  sources: {
    nodeLeaf: number;
    openLibrary: number;
    googleBooks: number;
    gutenberg: number;
  };
}

interface ExplorePageProps {
  search: string;
  currentUser: SessionUser | null;
  readingList: ReadingListEntry[];
  onAddToRead: (book: ExploreBook, currentExploreUrl: string) => void;
  onRemoveFromLibrary: (bookId: string) => void;
  onUpdateStatus: (bookId: string, status: ReadingStatus) => void;
  onNavigate: (
    to: string,
    opts?: { replace?: boolean; preserveScroll?: boolean }
  ) => void;
  onSignOut: () => void;
}

const ERA_OPTIONS: { id: EraFilter; label: string }[] = [
  { id: 'all', label: 'All Years' },
  { id: 'classic', label: 'Classic (pre-1970)' },
  { id: 'modern', label: 'Modern (1970–2009)' },
  { id: 'contemporary', label: 'Contemporary (2010+)' },
];

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'curated', label: 'Curated Order' },
  { id: 'title', label: 'Title (A–Z)' },
  { id: 'year-desc', label: 'Publication Year (Newest)' },
  { id: 'year-asc', label: 'Publication Year (Oldest)' },
  { id: 'pages-asc', label: 'Length (Shortest)' },
];

const EMOTION_SUGGESTIONS = [
  'Feeling lonely on a rainy night',
  'Heartbreak and quiet healing',
  'Anxious and needing calm',
  'Nostalgic childhood summer',
  'Wanderlust and ancient myth',
];

function parseCategoryParam(raw: string | null): ExploreCategory {
  if (!raw) return 'All Books';
  const match = EXPLORE_CATEGORIES.find(
    (c) => c.toLowerCase() === raw.trim().toLowerCase()
  );
  return match || 'All Books';
}

function parseMoodParam(raw: string | null): ExploreMood | 'All' {
  if (!raw) return 'All';
  const match = EXPLORE_MOODS.find(
    (m) => m.toLowerCase() === raw.trim().toLowerCase()
  );
  return match || 'All';
}

function parsePaceParam(raw: string | null): BookPace | 'All' {
  if (!raw) return 'All';
  const match = PACES.find((p) => p.toLowerCase() === raw.trim().toLowerCase());
  return match || 'All';
}

export const ExplorePage: React.FC<ExplorePageProps> = ({
  search,
  currentUser,
  readingList,
  onAddToRead,
  onRemoveFromLibrary,
  onUpdateStatus,
  onNavigate,
  onSignOut,
}) => {
  const reduceMotion = useReducedMotion() ?? false;
  const searchInputRef = useRef<HTMLInputElement>(null);
  const autoRanSearchRef = useRef(false);

  const initialParams = useMemo(() => new URLSearchParams(search), [search]);

  const [query, setQuery] = useState<string>(
    () => initialParams.get('q') || ''
  );
  const [selectedCategory, setSelectedCategory] = useState<ExploreCategory>(
    () => parseCategoryParam(initialParams.get('cat'))
  );
  const [selectedMood, setSelectedMood] = useState<ExploreMood | 'All'>(() =>
    parseMoodParam(initialParams.get('mood'))
  );
  const [selectedPace, setSelectedPace] = useState<BookPace | 'All'>(() =>
    parsePaceParam(initialParams.get('pace'))
  );
  const [selectedType, setSelectedType] = useState<PrimaryBookType | 'All'>(
    () => {
      const t = initialParams.get('type');
      return t === 'Fiction' || t === 'Nonfiction' ? t : 'All';
    }
  );
  const [selectedEra, setSelectedEra] = useState<EraFilter>(() => {
    const e = initialParams.get('era');
    return e === 'classic' || e === 'modern' || e === 'contemporary'
      ? e
      : 'all';
  });
  const [hideContentWarnings, setHideContentWarnings] = useState<boolean>(
    () => initialParams.get('cw') === 'hide'
  );
  const [sortBy, setSortBy] = useState<SortOption>(() => {
    const s = initialParams.get('sort');
    return SORT_OPTIONS.some((o) => o.id === s) ? (s as SortOption) : 'curated';
  });

  const [filtersExpanded, setFiltersExpanded] = useState<boolean>(() => {
    return Boolean(
      initialParams.get('mood') ||
        initialParams.get('pace') ||
        initialParams.get('type') ||
        initialParams.get('era') ||
        initialParams.get('cw')
    );
  });
  const [detailBook, setDetailBook] = useState<ExploreBook | null>(null);

  // Expanded external library feed (Open Library, Google Books, Project Gutenberg)
  const [externalFeedBooks, setExternalFeedBooks] = useState<ExploreBook[]>(
    () => getCachedExternalBooks().slice(0, 42)
  );
  const [feedLoading, setFeedLoading] = useState<boolean>(false);

  // Search archive state (sign-in gated search execution)
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchArchive, setSearchArchive] = useState<SearchArchiveState | null>(
    null
  );
  const [searchViewMode, setSearchViewMode] =
    useState<SearchViewMode>('archive');

  // Load real external library books into the Explore shelf on mount
  useEffect(() => {
    let active = true;
    setFeedLoading(true);
    fetch('/api/books/library-feed')
      .then((r) => (r.ok ? r.json() : null))
      .then((payload: { books?: ExploreBook[] } | null) => {
        if (!active || !payload?.books?.length) return;
        registerExternalBooks(payload.books);
        setExternalFeedBooks(payload.books);
      })
      .catch(() => {
        // Keep static + cached books gracefully
      })
      .finally(() => {
        if (active) setFeedLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Combined large catalogue (Curated Node Leaf + extracted Open Library / Google Books / Gutenberg volumes)
  const combinedCatalogue = useMemo(() => {
    const seenIds = new Set(EXPLORE_CATALOGUE.map((b) => b.id));
    const extras = externalFeedBooks.filter((b) => !seenIds.has(b.id));
    return [...EXPLORE_CATALOGUE, ...extras];
  }, [externalFeedBooks]);

  // Sync state if URL search changes via Back/Forward or auth redirect
  useEffect(() => {
    const p = new URLSearchParams(search);
    setQuery(p.get('q') || '');
    setSelectedCategory(parseCategoryParam(p.get('cat')));
    setSelectedMood(parseMoodParam(p.get('mood')));
    setSelectedPace(parsePaceParam(p.get('pace')));
    const t = p.get('type');
    setSelectedType(t === 'Fiction' || t === 'Nonfiction' ? t : 'All');
    const e = p.get('era');
    setSelectedEra(
      e === 'classic' || e === 'modern' || e === 'contemporary' ? e : 'all'
    );
    setHideContentWarnings(p.get('cw') === 'hide');
    const s = p.get('sort');
    setSortBy(
      SORT_OPTIONS.some((o) => o.id === s) ? (s as SortOption) : 'curated'
    );
    if (!p.get('searchActive')) {
      setSearchArchive(null);
      setSearchError(null);
    }
  }, [search]);

  const buildExploreUrl = (overrides?: {
    q?: string;
    searchActive?: boolean;
    cat?: ExploreCategory;
    mood?: ExploreMood | 'All';
    pace?: BookPace | 'All';
    type?: PrimaryBookType | 'All';
    era?: EraFilter;
    cw?: boolean;
    sort?: SortOption;
  }): string => {
    const nextQ = overrides?.q ?? query;
    const nextSearchActive =
      overrides?.searchActive ?? Boolean(searchArchive);
    const nextCat = overrides?.cat ?? selectedCategory;
    const nextMood = overrides?.mood ?? selectedMood;
    const nextPace = overrides?.pace ?? selectedPace;
    const nextType = overrides?.type ?? selectedType;
    const nextEra = overrides?.era ?? selectedEra;
    const nextCw = overrides?.cw ?? hideContentWarnings;
    const nextSort = overrides?.sort ?? sortBy;

    const p = new URLSearchParams();
    if (nextQ.trim()) p.set('q', nextQ.trim());
    if (nextSearchActive && nextQ.trim()) p.set('searchActive', '1');
    if (nextCat !== 'All Books') p.set('cat', nextCat);
    if (nextMood !== 'All') p.set('mood', nextMood);
    if (nextPace !== 'All') p.set('pace', nextPace);
    if (nextType !== 'All') p.set('type', nextType);
    if (nextEra !== 'all') p.set('era', nextEra);
    if (nextCw) p.set('cw', 'hide');
    if (nextSort !== 'curated') p.set('sort', nextSort);

    const qs = p.toString();
    return qs ? `/explore?${qs}` : '/explore';
  };

  // Persist current filters to URL cleanly
  useEffect(() => {
    const nextUrl = buildExploreUrl();
    const currentUrl = window.location.pathname + window.location.search;
    if (nextUrl !== currentUrl && window.location.pathname === '/explore') {
      window.history.replaceState({}, '', nextUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    query,
    searchArchive,
    selectedCategory,
    selectedMood,
    selectedPace,
    selectedType,
    selectedEra,
    hideContentWarnings,
    sortBy,
  ]);

  const redirectToSignInWithSearch = useCallback(
    (targetQuery?: string) => {
      const qVal = (targetQuery ?? query).trim();
      const returnUrl = buildExploreUrl({
        q: qVal,
        searchActive: qVal.length >= 2,
      });
      const params = new URLSearchParams({ redirect: returnUrl });
      onNavigate(`/signin?${params.toString()}`);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, onNavigate]
  );

  const runBookSearch = useCallback(
    async (customQuery?: string) => {
      const targetQuery = (customQuery ?? query).trim();

      if (!currentUser) {
        redirectToSignInWithSearch(targetQuery);
        return;
      }

      if (targetQuery.length < 2) {
        setSearchError(
          'Enter a title, topic, or how you are feeling (at least 2 characters).'
        );
        searchInputRef.current?.focus();
        return;
      }

      if (customQuery !== undefined) {
        setQuery(customQuery);
      }

      setSearchLoading(true);
      setSearchError(null);
      setSearchViewMode('archive');
      window.scrollTo({ top: 0, behavior: 'auto' });

      try {
        const res = await fetch('/api/books/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: targetQuery,
            filters: {
              category: selectedCategory,
              mood: selectedMood,
              pace: selectedPace,
            },
          }),
        });

        const payload = (await res.json()) as Partial<BookSearchResponse> & {
          error?: string;
        };

        if (!res.ok) {
          setSearchError(
            payload.error ||
              'Unable to search external libraries right now. Please try again.'
          );
          return;
        }

        const localResolved: ExploreBook[] = (payload.localMatches || [])
          .map((m): ExploreBook | null => {
            const book = findExploreBookById(m.id);
            if (!book) return null;
            return {
              ...book,
              source: 'Node Leaf',
              matchReason: m.matchReason,
            };
          })
          .filter((b): b is ExploreBook => b !== null);

        const externalList = Array.isArray(payload.externalBooks)
          ? payload.externalBooks
          : [];

        if (externalList.length > 0) {
          registerExternalBooks(externalList);
        }

        // Interleave Node Leaf + extracted library volumes for a balanced shelf
        const combinedResults: ExploreBook[] = [];
        const maxLen = Math.max(localResolved.length, externalList.length);
        for (let i = 0; i < maxLen; i++) {
          if (localResolved[i]) combinedResults.push(localResolved[i]);
          if (externalList[i]) combinedResults.push(externalList[i]);
        }

        setSearchArchive({
          query: targetQuery,
          detectedEmotions: Array.isArray(payload.detectedEmotions)
            ? payload.detectedEmotions
            : [],
          aiSummary: payload.aiSummary || null,
          books: combinedResults,
          sources: payload.sources || {
            nodeLeaf: localResolved.length,
            openLibrary: externalList.filter((b) => b.source === 'Open Library')
              .length,
            googleBooks: externalList.filter((b) => b.source === 'Google Books')
              .length,
            gutenberg: externalList.filter(
              (b) => b.source === 'Project Gutenberg'
            ).length,
          },
        });
      } catch {
        setSearchError(
          'Unable to reach the book search service. Please check your connection and try again.'
        );
      } finally {
        setSearchLoading(false);
      }
    },
    [
      currentUser,
      query,
      redirectToSignInWithSearch,
      selectedCategory,
      selectedMood,
      selectedPace,
    ]
  );

  // If signed-in user returns from /signin with ?searchActive=1&q=..., execute the search automatically
  useEffect(() => {
    if (
      currentUser &&
      !autoRanSearchRef.current &&
      initialParams.get('searchActive') === '1' &&
      (initialParams.get('q') || '').trim().length >= 2
    ) {
      autoRanSearchRef.current = true;
      void runBookSearch(initialParams.get('q') || '');
    }
  }, [currentUser, initialParams, runBookSearch]);

  // '/' shortcut focuses search; Escape closes modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && detailBook) {
        setDetailBook(null);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (e.key === '/' && !isTyping && !detailBook) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailBook]);

  const savedMap = useMemo(() => {
    const map = new Map<string, ReadingListEntry>();
    readingList.forEach((entry) => map.set(entry.bookId, entry));
    return map;
  }, [readingList]);

  const savedIdSet = useMemo(() => {
    if (!currentUser) return new Set<string>();
    return new Set(readingList.map((r) => r.bookId));
  }, [currentUser, readingList]);

  const savedStatusMap = useMemo(() => {
    const map = new Map<string, ReadingStatus>();
    if (!currentUser) return map;
    readingList.forEach((entry) => map.set(entry.bookId, entry.status));
    return map;
  }, [currentUser, readingList]);

  const isSearchFocused = Boolean(searchLoading || searchError || searchArchive);

  const filteredBooks = useMemo(() => {
    const normQ = normalizeText(query.trim());

    const matches = combinedCatalogue.filter((book) => {
      const catOk =
        selectedCategory === 'All Books' ||
        book.exploreCategories.includes(selectedCategory);
      const moodOk =
        selectedMood === 'All' || book.exploreMoods.includes(selectedMood);
      const paceOk = selectedPace === 'All' || book.pace === selectedPace;
      const typeOk =
        selectedType === 'All' || book.primaryType === selectedType;
      const eraOk =
        selectedEra === 'all' ||
        (selectedEra === 'classic' && book.year < 1970) ||
        (selectedEra === 'modern' && book.year >= 1970 && book.year <= 2009) ||
        (selectedEra === 'contemporary' && book.year >= 2010);
      const cwOk = !hideContentWarnings || book.contentWarnings.length === 0;
      // When searchArchive is active, let the browse grid still show all category matches unless user filters locally
      const queryOk =
        searchArchive || !normQ
          ? true
          : normalizeText(book.title).includes(normQ) ||
            normalizeText(book.author).includes(normQ) ||
            normalizeText(book.description).includes(normQ) ||
            book.exploreCategories.some((c) => normalizeText(c).includes(normQ)) ||
            book.exploreMoods.some((m) => normalizeText(m).includes(normQ));

      return catOk && moodOk && paceOk && typeOk && eraOk && cwOk && queryOk;
    });

    if (sortBy === 'title') {
      return [...matches].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortBy === 'year-desc') {
      return [...matches].sort((a, b) => b.year - a.year);
    }
    if (sortBy === 'year-asc') {
      return [...matches].sort((a, b) => a.year - b.year);
    }
    if (sortBy === 'pages-asc') {
      return [...matches].sort((a, b) => a.pages - b.pages);
    }
    return matches;
  }, [
    combinedCatalogue,
    query,
    searchArchive,
    selectedCategory,
    selectedMood,
    selectedPace,
    selectedType,
    selectedEra,
    hideContentWarnings,
    sortBy,
  ]);

  const activeFilterCount =
    (selectedCategory !== 'All Books' ? 1 : 0) +
    (selectedMood !== 'All' ? 1 : 0) +
    (selectedPace !== 'All' ? 1 : 0) +
    (selectedType !== 'All' ? 1 : 0) +
    (selectedEra !== 'all' ? 1 : 0) +
    (hideContentWarnings ? 1 : 0) +
    (query.trim() ? 1 : 0);

  const resetAllFilters = () => {
    setQuery('');
    setSelectedCategory('All Books');
    setSelectedMood('All');
    setSelectedPace('All');
    setSelectedType('All');
    setSelectedEra('all');
    setHideContentWarnings(false);
    setSortBy('curated');
    setSearchArchive(null);
    setSearchError(null);
  };

  const clearSearchArchive = () => {
    setSearchArchive(null);
    setSearchError(null);
    setQuery('');
  };

  const currentExploreUrl = buildExploreUrl();

  const handlePrimaryAddAction = (
    book: ExploreBook,
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    const isSaved = Boolean(currentUser && savedMap.has(book.id));
    if (isSaved) {
      onRemoveFromLibrary(book.id);
      return;
    }
    registerExternalBooks([book]);
    onAddToRead(book, currentExploreUrl);
  };

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runBookSearch();
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#292723] flex flex-col">
      <EditorialPageNav
        currentRoute="/explore"
        currentUser={currentUser}
        readingListCount={currentUser ? readingList.length : 0}
        onNavigate={(to) => {
          if (to === '/explore') {
            clearSearchArchive();
          }
          onNavigate(to);
        }}
        onSignOut={onSignOut}
      />

      {/* Editorial Header + Multi-Library Emotion & Book Search (hidden when full-page Search Archive is active) */}
      {!isSearchFocused && (
      <section className="bg-[#F7F5F0] border-b border-[#E7E3DC]">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8 pt-10 pb-10 sm:pt-14 sm:pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2 text-[11.5px] uppercase tracking-[0.16em] text-[#77736C] mb-3">
                <span>Your Next Chapter Begins Here</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-[#292723]">
                  <Library className="w-3.5 h-3.5" strokeWidth={1.7} />
                  <span>
                    {combinedCatalogue.length} Volumes Across Public Libraries
                  </span>
                </span>
              </div>

              <ClipTextLines
                lines={['Find a story worth', 'staying for.']}
                as="h1"
                className="font-serif-editorial font-semibold text-[#292723] leading-[1.02] tracking-[-0.025em]"
                style={{ fontSize: 'clamp(38px, 4.8vw, 64px)' }}
              />
              <p className="mt-4 text-[15.5px] leading-[1.65] text-[#77736C] max-w-[54ch]">
                Browse curated shelves alongside live volumes extracted from
                Open Library, Google Books and Project Gutenberg—or search by
                emotion, mood, title, or author to open our curved 3D shelf.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <label
                  htmlFor="explore-search"
                  className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.13em] text-[#77736C]"
                >
                  <Search className="w-3.5 h-3.5 text-[#292723]" strokeWidth={2} />
                  <span>
                    Search Books &amp; Emotions (Open Library · Google Books ·
                    Gutenberg)
                  </span>
                </label>

                {feedLoading && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#77736C]">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Expanding shelf...</span>
                  </span>
                )}
              </div>

              {/* Search Row with Prominent Search Icon + Sign-In-Gated Search Button */}
              <form
                onSubmit={handleSearchFormSubmit}
                className="flex items-stretch gap-2"
              >
                <div
                  aria-hidden="true"
                  className="w-12 h-12 shrink-0 bg-[#FFFFFF] border border-[#E7E3DC] flex items-center justify-center text-[#292723] shadow-[0_4px_16px_rgba(41,39,35,0.04)]"
                >
                  <Search className="w-[18px] h-[18px]" strokeWidth={1.9} />
                </div>

                <div className="relative flex-1 min-w-0">
                  <input
                    ref={searchInputRef}
                    id="explore-search"
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      currentUser
                        ? 'Search title, author, or feeling (e.g. lonely, heartbreak, calm)...'
                        : 'Filter by title/author — sign in to unlock full Search...'
                    }
                    className="w-full h-12 bg-[#FFFFFF] border border-[#E7E3DC] focus:border-[#292723] pl-4 pr-11 text-[14px] text-[#292723] placeholder:text-[#77736C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]/25 transition-colors shadow-[0_4px_16px_rgba(41,39,35,0.04)]"
                  />
                  {query ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setSearchArchive(null);
                        setSearchError(null);
                        searchInputRef.current?.focus();
                      }}
                      aria-label="Clear search query"
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#77736C] hover:text-[#292723]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : (
                    <kbd className="hidden sm:inline-flex items-center justify-center h-5 px-1.5 text-[10px] font-medium text-[#77736C] bg-[#F7F5F0] border border-[#E7E3DC] absolute right-3.5 top-1/2 -translate-y-1/2">
                      /
                    </kbd>
                  )}
                </div>

                {/* Search Button ONLY shown after sign-in */}
                {currentUser ? (
                  <button
                    type="submit"
                    disabled={searchLoading}
                    className="press-btn h-12 px-4 sm:px-5 bg-[#292723] hover:bg-[#3c3b36] disabled:opacity-60 text-[#FFFFFF] text-[13px] font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] focus-visible:ring-offset-2"
                  >
                    {searchLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Searching...</span>
                      </>
                    ) : (
                      <>
                        <Search className="w-4 h-4" strokeWidth={1.9} />
                        <span>Search</span>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => redirectToSignInWithSearch()}
                    className="press-btn h-12 px-4 border border-[#292723] bg-[#FFFFFF] hover:bg-[#292723] text-[#292723] hover:text-[#FFFFFF] text-[12.5px] font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                  >
                    <Lock className="w-3.5 h-3.5" strokeWidth={1.9} />
                    <span>Sign in to Search</span>
                  </button>
                )}
              </form>

              {/* Emotion / Mood Quick Searches */}
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-[#77736C]">
                <span className="uppercase tracking-[0.09em] text-[10.5px]">
                  Search by emotion:
                </span>
                {EMOTION_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={searchLoading}
                    onClick={() => {
                      if (!currentUser) {
                        redirectToSignInWithSearch(suggestion);
                        return;
                      }
                      void runBookSearch(suggestion);
                    }}
                    className="text-left underline underline-offset-4 decoration-[#D8CCBB] hover:text-[#292723] hover:decoration-[#292723] transition-colors disabled:opacity-50"
                  >
                    “{suggestion}”
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Horizontal Category Navigation + Filter Toolbar (hidden when full-page Search Archive is active) */}
      {!isSearchFocused && (
      <section className="border-b border-[#E7E3DC] bg-[#FFFFFF]">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
          <div
            className="flex items-center gap-6 overflow-x-auto no-scrollbar pt-3 border-b border-[#E7E3DC]"
            role="tablist"
            aria-label="Browse books by category"
          >
            {EXPLORE_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              const count =
                category === 'All Books'
                  ? combinedCatalogue.length
                  : combinedCatalogue.filter((b) =>
                      b.exploreCategories.includes(category)
                    ).length;

              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(category)}
                  className={`relative pb-3 pt-1 text-[13.5px] whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                    active
                      ? 'text-[#292723] font-medium'
                      : 'text-[#77736C] hover:text-[#292723]'
                  }`}
                >
                  <span>{category}</span>
                  <span className="ml-1.5 text-[11.5px] text-[#77736C] tabular-nums">
                    {count}
                  </span>
                  {active && (
                    <motion.span
                      layoutId="explore-cat-underline"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[#292723]"
                      transition={{
                        duration: reduceMotion ? 0 : 0.34,
                        ease: EDITORIAL_EASE,
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setFiltersExpanded((f) => !f)}
                aria-expanded={filtersExpanded}
                className={`press-btn inline-flex items-center gap-2 px-3.5 py-2 border text-[13px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                  filtersExpanded || activeFilterCount > 0
                    ? 'border-[#292723] bg-[#F7F5F0] text-[#292723]'
                    : 'border-[#E7E3DC] bg-[#FFFFFF] text-[#292723] hover:border-[#292723]/50'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.8} />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="tabular-nums text-[12px] text-[#77736C]">
                    ({activeFilterCount})
                  </span>
                )}
              </button>

              <span className="text-[13px] text-[#77736C] tabular-nums">
                Showing{' '}
                <strong className="font-medium text-[#292723]">
                  {filteredBooks.length}
                </strong>{' '}
                of {combinedCatalogue.length} books
              </span>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-[12.5px] font-medium text-[#292723] underline underline-offset-4 hover:text-[#77736C] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              {searchArchive && (
                <button
                  type="button"
                  onClick={() =>
                    setSearchViewMode((m) =>
                      m === 'archive' ? 'grid' : 'archive'
                    )
                  }
                  className="px-3 py-1.5 border border-[#1F3FB0] text-[#1F3FB0] text-[12px] font-medium hover:bg-[#1F3FB0] hover:text-[#F3F0EA] transition-colors"
                >
                  {searchViewMode === 'archive'
                    ? 'Switch Results to Grid'
                    : 'Open 3D Curved Shelf'}
                </button>
              )}

              <label
                htmlFor="explore-sort"
                className="text-[12px] uppercase tracking-[0.1em] text-[#77736C]"
              >
                Sort
              </label>
              <select
                id="explore-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-[#F7F5F0] border border-[#E7E3DC] focus:border-[#292723] px-3 py-1.5 text-[13px] text-[#292723] focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Expandable Secondary Filters Panel */}
          <AnimatePresence initial={false}>
            {filtersExpanded && (
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.28,
                  ease: EDITORIAL_EASE,
                }}
                className="overflow-hidden"
              >
                <div className="pb-6 pt-2 border-t border-[#E7E3DC] grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-5">
                    <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#77736C] mb-2.5">
                      Reading Mood
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(['All', ...EXPLORE_MOODS] as const).map((mood) => {
                        const active = selectedMood === mood;
                        return (
                          <button
                            key={mood}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setSelectedMood((prev) =>
                                prev === mood ? 'All' : mood
                              )
                            }
                            className={`px-2.5 py-1.5 text-[12px] border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                              active
                                ? 'bg-[#292723] text-[#FFFFFF] border-[#292723]'
                                : 'bg-[#FFFFFF] text-[#292723] border-[#E7E3DC] hover:border-[#292723]/50'
                            }`}
                          >
                            {mood === 'All' ? 'All moods' : mood}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="md:col-span-4 space-y-4">
                    <div>
                      <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#77736C] mb-2">
                        Reading Pace
                      </div>
                      <div className="inline-flex border border-[#E7E3DC] bg-[#F7F5F0] p-0.5">
                        {(['All', ...PACES] as const).map((pace) => {
                          const active = selectedPace === pace;
                          return (
                            <button
                              key={pace}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                setSelectedPace((prev) =>
                                  prev === pace ? 'All' : pace
                                )
                              }
                              className={`px-3 py-1 text-[12px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                                active
                                  ? 'bg-[#FFFFFF] text-[#292723] font-medium shadow-xs'
                                  : 'text-[#77736C] hover:text-[#292723]'
                              }`}
                            >
                              {pace === 'All' ? 'Any' : pace}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#77736C] mb-2">
                        Fiction / Nonfiction
                      </div>
                      <div className="inline-flex border border-[#E7E3DC] bg-[#F7F5F0] p-0.5">
                        {(['All', 'Fiction', 'Nonfiction'] as const).map(
                          (typeOpt) => {
                            const active = selectedType === typeOpt;
                            return (
                              <button
                                key={typeOpt}
                                type="button"
                                aria-pressed={active}
                                onClick={() =>
                                  setSelectedType((prev) =>
                                    prev === typeOpt ? 'All' : typeOpt
                                  )
                                }
                                className={`px-3 py-1 text-[12px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                                  active
                                    ? 'bg-[#FFFFFF] text-[#292723] font-medium shadow-xs'
                                    : 'text-[#77736C] hover:text-[#292723]'
                                }`}
                              >
                                {typeOpt === 'All' ? 'Both' : typeOpt}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="md:col-span-3 space-y-4">
                    <div>
                      <label
                        htmlFor="explore-era"
                        className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#77736C] mb-2"
                      >
                        Publication Year
                      </label>
                      <select
                        id="explore-era"
                        value={selectedEra}
                        onChange={(e) =>
                          setSelectedEra(e.target.value as EraFilter)
                        }
                        className="w-full bg-[#F7F5F0] border border-[#E7E3DC] focus:border-[#292723] px-3 py-1.5 text-[12.5px] text-[#292723] focus:outline-none"
                      >
                        {ERA_OPTIONS.map((era) => (
                          <option key={era.id} value={era.id}>
                            {era.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <label className="flex items-start gap-2.5 cursor-pointer text-[12.5px] text-[#292723]">
                      <input
                        type="checkbox"
                        checked={hideContentWarnings}
                        onChange={(e) =>
                          setHideContentWarnings(e.target.checked)
                        }
                        className="mt-0.5 accent-[#292723]"
                      />
                      <span>Hide books with content warnings</span>
                    </label>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
      )}

      {/* Full-Page Search Loading / Error State (only when no archive is loaded yet) */}
      {(searchLoading || searchError) && !searchArchive && (
        <section className="min-h-[calc(100vh-64px)] bg-[#ECE8E0] text-[#141414] flex flex-col items-center justify-center px-6 text-center">
          {searchLoading && (
            <div className="max-w-[520px] space-y-4">
              <Loader2 className="w-7 h-7 animate-spin text-[#1F3FB0] mx-auto" />
              <div className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#1F3FB0]">
                Assembling Curved 3D Archive Shelf
              </div>
              <p className="font-serif-editorial text-[24px] leading-[1.25] text-[#141414]">
                Extracting matching books from Open Library, Google Books,
                Project Gutenberg &amp; Node Leaf...
              </p>
              <button
                type="button"
                onClick={clearSearchArchive}
                className="mt-2 px-4 py-1.5 border border-[#141414]/35 text-[11.5px] uppercase tracking-[0.12em] font-semibold text-[#141414] hover:border-[#1F3FB0] hover:text-[#1F3FB0]"
              >
                Cancel &amp; Back to All Books
              </button>
            </div>
          )}

          {searchError && !searchLoading && (
            <div
              role="alert"
              className="max-w-[520px] border border-[#9A3412]/35 bg-[#FFFFFF] p-7 space-y-4 shadow-sm"
            >
              <p className="text-[14.5px] text-[#7F280B]">{searchError}</p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void runBookSearch()}
                  className="press-btn px-5 py-2 bg-[#1F3FB0] text-[#F3F0EA] text-[12.5px] font-medium"
                >
                  Retry Search
                </button>
                <button
                  type="button"
                  onClick={clearSearchArchive}
                  className="px-4 py-2 border border-[#E7E3DC] text-[12.5px] text-[#292723]"
                >
                  Back to All Books
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Full-Page Curved 3D Book Archive Shelf (Displayed when a Search returns results in Archive view) */}
      {searchArchive && searchViewMode === 'archive' && (
        <section
          aria-label="Curved Book Search Archive"
          className="flex-1 flex flex-col"
        >
          {searchArchive.books.length > 0 ? (
            <CurvedBookArchive
              books={searchArchive.books}
              query={searchArchive.query}
              detectedEmotions={searchArchive.detectedEmotions}
              aiSummary={searchArchive.aiSummary}
              sources={searchArchive.sources}
              savedIds={savedIdSet}
              savedStatuses={savedStatusMap}
              searchLoading={searchLoading}
              onSearchSubmit={(nextQ) => void runBookSearch(nextQ)}
              onAddToRead={(book) => handlePrimaryAddAction(book)}
              onRemoveFromLibrary={onRemoveFromLibrary}
              onUpdateStatus={onUpdateStatus}
              onOpenLibrary={() => onNavigate('/library')}
              onSwitchToGrid={() => setSearchViewMode('grid')}
              onClearSearch={clearSearchArchive}
              onNavigate={onNavigate}
            />
          ) : (
            <div className="min-h-[calc(100vh-64px)] bg-[#ECE8E0] flex items-center justify-center px-5">
              <div className="max-w-[540px] w-full border border-[#141414]/20 bg-[#F3F0EA] py-14 px-8 text-center">
                <h2 className="font-serif-editorial font-semibold text-[28px] text-[#292723]">
                  No books returned for “{searchArchive.query}”.
                </h2>
                <p className="mt-2 text-[14px] text-[#6D6A63]">
                  Try another emotion, author, or literary theme.
                </p>
                <button
                  type="button"
                  onClick={clearSearchArchive}
                  className="press-btn mt-5 px-5 py-2 bg-[#1F3FB0] text-[#F3F0EA] text-[13px] font-medium"
                >
                  Back to All Books
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Search Results in Grid Mode OR Full Browseable Multi-Library Catalogue (only shown when NOT in full-page Archive mode) */}
      {(!isSearchFocused || (searchArchive && searchViewMode === 'grid')) && (
      <main className="flex-1 max-w-[1320px] w-full mx-auto px-5 sm:px-8 py-10 sm:py-12 space-y-14">
        {searchArchive && searchViewMode === 'grid' && (
          <section aria-label="Search Results Grid" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E7E3DC]">
              <div>
                <div className="text-[11px] uppercase tracking-[0.13em] text-[#1F3FB0] font-semibold">
                  {searchArchive.detectedEmotions.length > 0
                    ? `Emotion Match · ${searchArchive.detectedEmotions.join(' · ')}`
                    : `Search Results · ${searchArchive.books.length} Volumes`}
                </div>
                <h2 className="font-serif-editorial font-semibold text-[30px] text-[#292723] mt-0.5">
                  Results for “{searchArchive.query}”
                </h2>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSearchViewMode('archive')}
                  className="press-btn px-4 py-2 border border-[#1F3FB0] text-[#1F3FB0] hover:bg-[#1F3FB0] hover:text-[#F3F0EA] text-[12.5px] font-medium transition-colors"
                >
                  Open Curved 3D Shelf
                </button>
                <button
                  type="button"
                  onClick={clearSearchArchive}
                  className="px-4 py-2 border border-[#E7E3DC] bg-[#FFFFFF] text-[#292723] text-[12.5px] font-medium hover:border-[#292723]"
                >
                  Clear Search
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-7 gap-y-10">
              {searchArchive.books.map((book) => {
                const isSaved = Boolean(currentUser && savedMap.has(book.id));
                return (
                  <article
                    key={book.id}
                    className="group flex flex-col justify-between border border-[#E7E3DC] p-4 bg-[#FFFFFF]"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => setDetailBook(book)}
                        className="block w-full aspect-[3/4] border border-[#E7E3DC] bg-[#F7F5F0] overflow-hidden relative"
                      >
                        <BookCoverArt book={book} size="full" />
                      </button>
                      <div className="mt-3">
                        <div className="text-[10.5px] uppercase tracking-[0.11em] text-[#77736C] truncate">
                          {book.source || 'Node Leaf'} · {book.year}
                        </div>
                        <button
                          type="button"
                          onClick={() => setDetailBook(book)}
                          className="text-left block w-full"
                        >
                          <h3 className="font-serif-editorial font-semibold text-[22px] leading-[1.08] text-[#292723] mt-1 hover:underline underline-offset-4">
                            {book.title}
                          </h3>
                        </button>
                        <div className="text-[13px] text-[#77736C] mt-0.5">
                          {book.author}
                        </div>
                        {book.matchReason && (
                          <p className="mt-2 text-[12px] leading-[1.48] text-[#1F3FB0] line-clamp-2">
                            {book.matchReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#E7E3DC] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={(e) => handlePrimaryAddAction(book, e)}
                        className={`press-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium border transition-colors ${
                          isSaved
                            ? 'bg-[#9B9C82] text-[#FFFFFF] border-[#9B9C82]'
                            : 'bg-[#292723] text-[#FFFFFF] border-[#292723]'
                        }`}
                      >
                        {isSaved ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>In Reading List</span>
                          </>
                        ) : (
                          <>
                            <Bookmark className="w-3.5 h-3.5" />
                            <span>Add to Read</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailBook(book)}
                        className="text-[12px] font-medium text-[#77736C] hover:text-[#292723]"
                      >
                        Details
                      </button>
                      {book.contentAvailable && (
                        <button
                          type="button"
                          onClick={() => {
                            registerExternalBooks([book]);
                            handlePrimaryAddAction(book);
                            onNavigate(`/read/${book.id}`);
                          }}
                          className="press-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium border border-[#292723] text-[#292723] hover:bg-[#292723] hover:text-[#FFFFFF] transition-colors"
                        >
                          Read Now
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Full Browsable Multi-Library Books Grid (hidden whenever a search is active) */}
        {!isSearchFocused && (
        <section aria-label="Node Leaf Expanded Book Catalogue">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6 pb-3 border-b border-[#E7E3DC]">
            <h2 className="font-serif-editorial font-semibold text-[26px] text-[#292723]">
              {searchArchive
                ? 'Browse Full Multi-Library Shelf'
                : selectedCategory === 'All Books'
                ? 'Expanded Book Shelf'
                : selectedCategory}
            </h2>
            <span className="text-[12.5px] text-[#77736C] tabular-nums">
              {filteredBooks.length} volumes
            </span>
          </div>

          {filteredBooks.length === 0 ? (
            <div className="border border-[#E7E3DC] bg-[#F7F5F0] py-20 px-8 text-center">
              <h2 className="font-serif-editorial font-semibold text-[30px] text-[#292723]">
                No volumes match that exact combination.
              </h2>
              <p className="mt-2.5 text-[14.5px] text-[#77736C] max-w-[46ch] mx-auto">
                Try clearing one of your mood, pace, era or keyword filters to
                explore the rest of the library collection.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {query.trim().length >= 2 && currentUser && (
                  <button
                    type="button"
                    onClick={() => void runBookSearch()}
                    disabled={searchLoading}
                    className="press-btn inline-flex items-center gap-2 px-5 py-2.5 bg-[#292723] text-[#FFFFFF] text-[13px] font-medium hover:bg-[#3c3b36] transition-colors"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Search External Libraries for “{query.trim()}”</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="press-btn px-5 py-2.5 border border-[#E7E3DC] bg-[#FFFFFF] text-[#292723] text-[13px] font-medium hover:border-[#292723] transition-colors"
                >
                  Reset all filters
                </button>
              </div>
            </div>
          ) : (
            <LayoutGroup>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-7 gap-y-11">
                <AnimatePresence mode="popLayout">
                  {filteredBooks.map((book, idx) => {
                    const savedEntry = currentUser
                      ? savedMap.get(book.id)
                      : undefined;
                    const isSaved = Boolean(savedEntry);

                    return (
                      <motion.article
                        key={book.id}
                        layout
                        initial={
                          reduceMotion ? false : { opacity: 0, y: 12 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        exit={
                          reduceMotion
                            ? undefined
                            : { opacity: 0, scale: 0.96 }
                        }
                        transition={{
                          layout: {
                            duration: reduceMotion ? 0 : 0.38,
                            ease: EDITORIAL_EASE,
                          },
                          opacity: { duration: reduceMotion ? 0 : 0.25 },
                        }}
                        whileHover={
                          reduceMotion ? undefined : { y: -4 }
                        }
                        className="group flex flex-col justify-between"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => setDetailBook(book)}
                            aria-label={`Inspect details for ${book.title} by ${book.author}`}
                            className="block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] focus-visible:ring-offset-4"
                          >
                            <ClipMaskReveal
                              variant="up"
                              delay={Math.min(idx, 7) * 0.03}
                              duration={0.68}
                              className="aspect-[3/4] w-full border border-[#E7E3DC] bg-[#F7F5F0] shadow-[0_8px_22px_rgba(41,39,35,0.06)] group-hover:shadow-[0_18px_38px_rgba(41,39,35,0.13)] group-hover:border-[#292723]/30 transition-[box-shadow,border-color] duration-300"
                            >
                              <div
                                className="relative w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                                style={{ '--w': '220px' } as React.CSSProperties}
                              >
                                <BookCoverArt book={book} size="full" />
                                <div
                                  aria-hidden="true"
                                  className="absolute inset-y-0 left-0 w-[6px] pointer-events-none"
                                  style={{
                                    background:
                                      'linear-gradient(90deg, rgba(0,0,0,0.22), rgba(255,255,255,0.16), transparent)',
                                  }}
                                />
                              </div>
                            </ClipMaskReveal>
                          </button>

                          <div className="mt-4">
                            <div className="text-[11px] uppercase tracking-[0.11em] text-[#77736C] truncate">
                              {book.exploreCategories[0]} · {book.year} ·{' '}
                              {book.source || 'Node Leaf'}
                            </div>

                            <button
                              type="button"
                              onClick={() => setDetailBook(book)}
                              className="text-left block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                            >
                              <h2 className="font-serif-editorial font-semibold text-[25px] leading-[1.08] text-[#292723] mt-1 group-hover:underline underline-offset-4 decoration-[#D8CCBB]">
                                {book.title}
                              </h2>
                            </button>

                            <div className="text-[13.5px] text-[#77736C] mt-0.5">
                              {book.author}
                            </div>

                            <p className="mt-2 text-[13px] leading-[1.58] text-[#77736C] line-clamp-2">
                              {book.description}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 pt-3.5 border-t border-[#E7E3DC] flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={(e) => handlePrimaryAddAction(book, e)}
                            className={`press-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] font-medium border transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                              isSaved
                                ? 'bg-[#9B9C82] text-[#FFFFFF] border-[#9B9C82] hover:bg-[#88896f]'
                                : 'bg-[#292723] text-[#FFFFFF] border-[#292723] hover:bg-[#3c3b36]'
                            }`}
                          >
                            {isSaved ? (
                              <>
                                <Check className="w-3.5 h-3.5" strokeWidth={2} />
                                <span>In Reading List</span>
                              </>
                            ) : (
                              <>
                                <Bookmark
                                  className="w-3.5 h-3.5"
                                  strokeWidth={1.8}
                                />
                                <span>Add to Read</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setDetailBook(book)}
                            className="text-[12.5px] font-medium text-[#77736C] hover:text-[#292723] transition-colors whitespace-nowrap px-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                          >
                            Details
                          </button>
                          {book.contentAvailable && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                registerExternalBooks([book]);
                                handlePrimaryAddAction(book, e);
                                onNavigate(`/read/${book.id}`);
                              }}
                              className="press-btn inline-flex items-center gap-1 px-3 py-1.5 text-[12px] font-medium border border-[#292723] text-[#292723] hover:bg-[#292723] hover:text-[#FFFFFF] transition-colors whitespace-nowrap focus:outline-none"
                            >
                              Read Now
                            </button>
                          )}
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
              </div>
            </LayoutGroup>
          )}
        </section>
        )}
      </main>
      )}

      {/* Book Detail Modal */}
      <AnimatePresence>
        {detailBook && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0 }}
            transition={{
              duration: reduceMotion ? 0 : 0.22,
              ease: EDITORIAL_EASE,
            }}
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 bg-[#292723]/40 backdrop-blur-[3px]"
            onClick={() => setDetailBook(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={`${detailBook.title} details`}
              onClick={(e) => e.stopPropagation()}
              initial={
                reduceMotion ? false : { opacity: 0, scale: 0.96, y: 12 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={
                reduceMotion ? undefined : { opacity: 0, scale: 0.97, y: 8 }
              }
              transition={{
                duration: reduceMotion ? 0 : 0.32,
                ease: EDITORIAL_EASE,
              }}
              className="w-full max-w-[800px] max-h-[90vh] overflow-y-auto bg-[#FFFFFF] border border-[#E7E3DC] shadow-2xl grid grid-cols-1 sm:grid-cols-12"
            >
              <div className="sm:col-span-5 bg-[#F7F5F0] p-7 sm:p-9 flex items-center justify-center border-b sm:border-b-0 sm:border-r border-[#E7E3DC]">
                <div
                  className="w-[180px] sm:w-[215px] aspect-[3/4] shadow-xl border border-[#E7E3DC] overflow-hidden relative"
                  style={{ '--w': '215px' } as React.CSSProperties}
                >
                  <BookCoverArt book={detailBook} size="full" />
                  <div
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-[6px] pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(0,0,0,0.22), rgba(255,255,255,0.16), transparent)',
                    }}
                  />
                </div>
              </div>

              <div className="sm:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <span className="text-[11px] uppercase tracking-[0.13em] text-[#77736C]">
                      {detailBook.exploreCategories.join(' · ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDetailBook(null)}
                      aria-label="Close book details"
                      className="p-1 text-[#77736C] hover:text-[#292723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <h2 className="font-serif-editorial font-semibold text-[34px] leading-[1.06] text-[#292723] mt-2">
                    {detailBook.title}
                  </h2>
                  <p className="text-[15px] text-[#77736C] mt-1">
                    by {detailBook.author}
                  </p>

                  <EditorialRule className="my-4" />

                  <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-[12.5px]">
                    <div>
                      <dt className="text-[#77736C]">Published</dt>
                      <dd className="font-medium text-[#292723] tabular-nums">
                        {detailBook.year}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#77736C]">Length</dt>
                      <dd className="font-medium text-[#292723] tabular-nums">
                        {detailBook.pages} pages · {detailBook.pace} pace
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#77736C]">Source</dt>
                      <dd className="font-medium text-[#292723]">
                        {detailBook.source || 'Node Leaf'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#77736C]">ISBN / Ref</dt>
                      <dd className="font-medium text-[#292723] tabular-nums">
                        {detailBook.isbn}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 pt-3 border-t border-[#E7E3DC] text-[12.5px] text-[#77736C]">
                    Moods:{' '}
                    <span className="text-[#292723]">
                      {detailBook.exploreMoods.join(' · ')}
                    </span>
                  </div>

                  {detailBook.contentWarnings.length > 0 && (
                    <div className="mt-1.5 text-[12.5px] text-[#77736C]">
                      Content notes:{' '}
                      <span className="text-[#292723]">
                        {detailBook.contentWarnings.join(' · ')}
                      </span>
                    </div>
                  )}

                  {detailBook.note &&
                    detailBook.note.trim() !== detailBook.description.trim() && (
                      <blockquote className="mt-4 pb-3 border-b border-[#E7E3DC] font-serif-editorial italic text-[16px] leading-[1.58] text-[#292723]">
                        “{detailBook.note}”
                      </blockquote>
                    )}

                  <p className="mt-4 text-[14.5px] leading-[1.68] text-[#292723]/90">
                    {detailBook.description}
                  </p>

                  {detailBook.externalUrl && (
                    <a
                      href={detailBook.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#292723] underline underline-offset-4 hover:text-[#77736C]"
                    >
                      <span>Open library record</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <div className="mt-6 pt-5 border-t border-[#E7E3DC] flex flex-wrap items-center justify-between gap-3">
                  {currentUser && savedMap.has(detailBook.id) ? (
                    <div className="flex flex-wrap items-center gap-2.5 w-full justify-between">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#292723]">
                          <Check className="w-4 h-4 text-[#9B9C82]" />
                          <span>Saved in Library:</span>
                        </span>
                        <select
                          aria-label="Reading status"
                          value={savedMap.get(detailBook.id)!.status}
                          onChange={(e) =>
                            onUpdateStatus(
                              detailBook.id,
                              e.target.value as ReadingStatus
                            )
                          }
                          className="bg-[#F7F5F0] border border-[#E7E3DC] px-2.5 py-1.5 text-[12.5px] font-medium text-[#292723] focus:outline-none"
                        >
                          <option value="Want to Read">Want to Read</option>
                          <option value="Reading">Reading</option>
                          <option value="Finished">Finished</option>
                          <option value="Did Not Finish">Did Not Finish</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onRemoveFromLibrary(detailBook.id)}
                          className="text-[12.5px] text-[#77736C] hover:text-[#9A3412] transition-colors"
                        >
                          Remove
                        </button>
                        {detailBook.contentAvailable && (
                          <button
                            type="button"
                            onClick={() => { setDetailBook(null); onNavigate(`/read/${detailBook.id}`); }}
                            className="press-btn inline-flex items-center gap-1.5 px-4 py-2 border border-[#292723] text-[#292723] text-[12.5px] font-medium hover:bg-[#292723] hover:text-[#FFFFFF] transition-colors"
                          >
                            Read Now
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setDetailBook(null);
                            onNavigate('/library');
                          }}
                          className="press-btn inline-flex items-center gap-1.5 px-4 py-2 bg-[#292723] text-[#FFFFFF] text-[12.5px] font-medium"
                        >
                          <span>View Library</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handlePrimaryAddAction(detailBook)}
                        className="press-btn inline-flex items-center gap-2 px-5 py-2.5 bg-[#292723] text-[#FFFFFF] text-[13.5px] font-medium hover:bg-[#3c3b36] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                      >
                        <Bookmark className="w-4 h-4" strokeWidth={1.8} />
                        <span>Add to Read</span>
                      </button>

                      {detailBook.contentAvailable && (
                        <button
                          type="button"
                          onClick={() => {
                            registerExternalBooks([detailBook]);
                            handlePrimaryAddAction(detailBook);
                            setDetailBook(null);
                            onNavigate(`/read/${detailBook.id}`);
                          }}
                          className="press-btn inline-flex items-center gap-2 px-5 py-2.5 border border-[#292723] text-[#292723] text-[13.5px] font-medium hover:bg-[#292723] hover:text-[#FFFFFF] transition-colors focus:outline-none"
                        >
                          Read Now — Free
                        </button>
                      )}

                      {!currentUser && (
                        <span className="text-[12px] text-[#77736C]">
                          Sign in required to save to your reading list
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
