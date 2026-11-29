/**
 * LibraryPage.tsx — Personal reading library with progress display.
 * Shows real reading progress from the readingStore, not from manual entry.
 */

import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Trash2, BookMarked, Play, ChevronRight, Plus, X, Upload } from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { ExploreBook } from '../data/exploreCatalogue';
import { resolveExploreBookById } from '../lib/externalBooksStore';
import { ReadingListEntry, SessionUser } from '../lib/authStore';
import { ReadingStatus, ReadingStateRecord, CustomBookRecord } from '../types/reading';
import { getReadingStatesForUser, newId } from '../lib/readingStore';
import { getCustomBookById, saveCustomBook } from '../lib/customBooksStore';
import { idbSaveBookText } from '../lib/offlineDb';
import { parseBookContent } from '../lib/paginationEngine';
import { BookCoverArt } from './BookCoverArt';
import { EditorialPageNav } from './EditorialPageNav';
import { ClipTextLines, EDITORIAL_EASE, EditorialRule } from './motion/EditorialMotion';
import catalogData from '../data/books.json';

interface LibraryPageProps {
  currentUser: SessionUser | null;
  readingList: ReadingListEntry[];
  onUpdateStatus: (bookId: string, status: ReadingStatus) => void;
  onRemoveBook: (bookId: string) => void;
  onOpenJournalForBook: (bookId: string) => void;
  onNavigate: (to: string) => void;
  onSignOut: () => void;
}

const STATUS_TABS: ('All' | ReadingStatus)[] = [
  'All',
  'Want to Read',
  'Reading',
  'Finished',
  'Did Not Finish',
];

const STATUS_OPTIONS: ReadingStatus[] = [
  'Want to Read',
  'Reading',
  'Finished',
  'Did Not Finish',
];

// Catalog JSON record shape
interface CatalogBook {
  id: string;
  title: string;
  author: string;
  cover: string;
  contentAvailable: boolean;
  contentFile: string | null;
  rightsStatus: string;
  accessType: string;
  genre: string[];
  moods: string[];
  pace: string;
  publicationYear: number;
  description: string;
}

const catalogMap = new Map<string, CatalogBook>(
  (catalogData as CatalogBook[]).map((b) => [b.id, b])
);

// ── Progress bar ──────────────────────────────────────────────────────────────

function ProgressBar({ pct, theme = 'light' }: { pct: number; theme?: string }) {
  return (
    <div className="relative h-[3px] rounded-full overflow-hidden" style={{ background: '#E7E3DC' }}>
      <div
        className="absolute left-0 top-0 h-full rounded-full transition-all duration-500"
        style={{
          width: `${Math.min(100, Math.max(0, pct))}%`,
          background: '#292723',
        }}
      />
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export const LibraryPage: React.FC<LibraryPageProps> = ({
  currentUser,
  readingList,
  onUpdateStatus,
  onRemoveBook,
  onOpenJournalForBook,
  onNavigate,
  onSignOut,
}) => {
  const reduceMotion = useReducedMotion() ?? false;
  const [statusFilter, setStatusFilter] = useState<'All' | ReadingStatus>('All');
  const [showAddModal, setShowAddModal] = useState(false);

  // Custom book form state (NO manual page-progress inputs)
  const [customTitle, setCustomTitle] = useState('');
  const [customAuthor, setCustomAuthor] = useState('');
  const [customGenre, setCustomGenre] = useState('Fiction');
  const [customMood, setCustomMood] = useState('Reflective');
  const [customPace, setCustomPace] = useState<'Slow' | 'Medium' | 'Fast'>('Medium');
  const [customDescription, setCustomDescription] = useState('');
  const [customCoverUrl, setCustomCoverUrl] = useState('');
  const [customTextContent, setCustomTextContent] = useState<string | null>(null);
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const [customRightsConfirmed, setCustomRightsConfirmed] = useState(false);
  const [customFormError, setCustomFormError] = useState('');
  const [customSaving, setCustomSaving] = useState(false);

  // Load reading states from store for the current user
  const readingStates = useMemo<Map<string, ReadingStateRecord>>(() => {
    if (!currentUser) return new Map();
    const states = getReadingStatesForUser(currentUser.id);
    return new Map(states.map((s) => [s.bookId, s]));
  }, [currentUser, readingList]); // re-derive when readingList changes

  // Resolve entries — prefer catalog JSON first, then explore catalogue
  const resolvedEntries = useMemo(() => {
    return readingList
      .map((entry) => {
        const catBook = catalogMap.get(entry.bookId);
        if (catBook) {
          return { entry, book: catBook as CatalogBook & { exploreCategories?: string[] }, fromCatalog: true };
        }
        const exploreBook = resolveExploreBookById(entry.bookId);
        if (exploreBook) {
          return {
            entry,
            book: {
              id: exploreBook.id,
              title: exploreBook.title,
              author: exploreBook.author,
              cover: exploreBook.coverImage ?? '',
              contentAvailable: exploreBook.contentAvailable ?? false,
              contentFile: exploreBook.contentFile ?? null,
              rightsStatus: exploreBook.rightsStatus ?? 'tracking-only',
              accessType: 'TRACKING ONLY',
              genre: exploreBook.exploreCategories || [],
              moods: [],
              pace: 'medium',
              publicationYear: exploreBook.year ?? 0,
              description: exploreBook.description ?? '',
              exploreCategories: exploreBook.exploreCategories,
            } as CatalogBook & { exploreCategories?: string[] },
            fromCatalog: false,
          };
        }
        const customBook = getCustomBookById(entry.bookId);
        if (customBook) {
          return {
            entry,
            book: {
              id: customBook.id,
              title: customBook.title,
              author: customBook.author,
              cover: customBook.cover,
              contentAvailable: customBook.contentAvailable,
              contentFile: customBook.contentReference,
              rightsStatus: customBook.contentAvailable ? 'user-uploaded' : 'tracking-only',
              accessType: customBook.contentAvailable ? 'FREE TO READ' : 'TRACKING ONLY',
              genre: customBook.genre,
              moods: customBook.moods,
              pace: customBook.pace.toLowerCase(),
              publicationYear: new Date(customBook.createdAt).getFullYear(),
              description: customBook.description,
            } as CatalogBook & { exploreCategories?: string[] },
            fromCatalog: false,
          };
        }
        return null;
      })
      .filter(Boolean) as Array<{
      entry: ReadingListEntry;
      book: CatalogBook & { exploreCategories?: string[] };
      fromCatalog: boolean;
    }>;
  }, [readingList]);

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return resolvedEntries;
    return resolvedEntries.filter((x) => x.entry.status === statusFilter);
  }, [resolvedEntries, statusFilter]);

  // Find most recently read readable book
  const mostRecentlyRead = useMemo(() => {
    const reading = resolvedEntries
      .filter((x) => x.entry.status === 'Reading' && x.book.contentAvailable)
      .map((x) => {
        const rs = readingStates.get(x.book.id);
        return { ...x, lastReadAt: rs?.lastReadAt ?? x.entry.updatedAt };
      })
      .sort((a, b) => b.lastReadAt - a.lastReadAt);
    return reading[0] ?? null;
  }, [resolvedEntries, readingStates]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.txt') && file.type !== 'text/plain') {
      setCustomFormError('Please select a plain-text (.txt) file.');
      return;
    }
    const text = await file.text();
    if (!text.trim()) {
      setCustomFormError('The uploaded text file is empty.');
      return;
    }
    setCustomFormError('');
    setCustomFileName(file.name);
    setCustomTextContent(text);
  };

  const resetCustomForm = () => {
    setCustomTitle('');
    setCustomAuthor('');
    setCustomGenre('Fiction');
    setCustomMood('Reflective');
    setCustomPace('Medium');
    setCustomDescription('');
    setCustomCoverUrl('');
    setCustomTextContent(null);
    setCustomFileName(null);
    setCustomRightsConfirmed(false);
    setCustomFormError('');
  };

  const handleAddCustomBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const title = customTitle.trim();
    const author = customAuthor.trim();
    if (!title || !author) {
      setCustomFormError('Title and author are required.');
      return;
    }
    const hasText = Boolean(customTextContent && customTextContent.trim().length > 0);
    if (hasText && !customRightsConfirmed) {
      setCustomFormError('Please confirm that you have lawful rights to read this text.');
      return;
    }

    setCustomSaving(true);
    setCustomFormError('');
    try {
      const id = `custom-${newId()}`;
      if (hasText && customTextContent) {
        // Validate it parses cleanly before saving
        parseBookContent(customTextContent);
        await idbSaveBookText(id, customTextContent);
      }

      const record: CustomBookRecord = {
        id,
        userId: currentUser.id,
        title,
        author,
        cover: customCoverUrl.trim(),
        genre: [customGenre.trim() || 'Fiction'],
        moods: [customMood.trim() || 'Reflective'],
        pace: customPace,
        description: customDescription.trim() || `${title} by ${author}.`,
        contentReference: hasText ? `idb://${id}` : null,
        contentAvailable: hasText,
        rightsConfirmation: hasText ? customRightsConfirmed : false,
        createdAt: Date.now(),
      };

      saveCustomBook(record);
      onUpdateStatus(id, 'Want to Read');
      resetCustomForm();
      setShowAddModal(false);
    } catch {
      setCustomFormError('Could not process the book text. Please try a valid plain-text file.');
    } finally {
      setCustomSaving(false);
    }
  };

  const BookCard = ({
    entry,
    book,
  }: {
    entry: ReadingListEntry;
    book: CatalogBook & { exploreCategories?: string[] };
  }) => {
    const rs = readingStates.get(book.id);
    const isReadable = book.contentAvailable;
    const genre = book.genre?.[0] ?? book.exploreCategories?.[0] ?? 'Book';

    return (
      <motion.article
        layout
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduceMotion ? undefined : { opacity: 0, scale: 0.96 }}
        transition={{ duration: reduceMotion ? 0 : 0.36, ease: EDITORIAL_EASE }}
        className="border border-[#E7E3DC] bg-[#FFFFFF] p-5 flex gap-5 group"
      >
        {/* Cover */}
        <div
          className="w-[90px] aspect-[3/4] shrink-0 border border-[#E7E3DC] shadow-sm overflow-hidden bg-[#F7F5F0] relative cursor-pointer"
          onClick={() => isReadable && onNavigate(`/read/${book.id}`)}
        >
          {book.cover ? (
            <img
              src={book.cover}
              alt={book.title}
              className="w-full h-full object-cover"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <BookOpen className="w-8 h-8 text-[#D8CCBB]" />
            </div>
          )}
          {isReadable && (
            <div className="absolute inset-0 bg-[#292723]/0 group-hover:bg-[#292723]/30 flex items-center justify-center transition-all duration-200 opacity-0 group-hover:opacity-100">
              <Play className="w-6 h-6 text-white fill-current" />
            </div>
          )}
        </div>

        {/* Info */}
        <div className="min-w-0 flex-1 flex flex-col justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-[0.11em] text-[#77736C] truncate flex items-center gap-2">
              <span>{genre}</span>
              {isReadable ? (
                <span className="bg-[#292723] text-[#FFFFFF] px-1.5 py-0.5 text-[9px] uppercase tracking-widest rounded-sm">
                  Free to Read
                </span>
              ) : (
                <span className="bg-[#F7F5F0] text-[#77736C] border border-[#E7E3DC] px-1.5 py-0.5 text-[9px] uppercase tracking-widest rounded-sm">
                  Tracking Only
                </span>
              )}
            </div>
            <h2 className="font-serif-editorial font-semibold text-[20px] leading-[1.1] text-[#292723] mt-1 line-clamp-2">
              {book.title}
            </h2>
            <p className="text-[13px] text-[#77736C] mt-0.5 truncate">{book.author}</p>
          </div>

          {/* Progress (only for readable books with real state) */}
          {rs && isReadable && (
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#77736C]">
                <span>
                  Page {rs.currentPageIndex + 1} / {rs.totalDigitalPages || '—'}
                </span>
                <span className="tabular-nums font-medium text-[#292723]">
                  {rs.progressPercentage}%
                </span>
              </div>
              <ProgressBar pct={rs.progressPercentage} />
              {rs.furthestDigitalPageIndex !== undefined &&
                rs.furthestDigitalPageIndex > rs.currentPageIndex && (
                  <div className="text-[10.5px] text-[#77736C]">
                    Furthest reached: page {rs.furthestDigitalPageIndex + 1}
                  </div>
                )}
            </div>
          )}

          {/* Actions */}
          <div className="mt-3 pt-3 border-t border-[#E7E3DC] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`status-${book.id}`}
                className="text-[11px] uppercase tracking-[0.1em] text-[#77736C] shrink-0"
              >
                Status
              </label>
              <select
                id={`status-${book.id}`}
                value={entry.status}
                onChange={(e) => onUpdateStatus(book.id, e.target.value as ReadingStatus)}
                className="bg-[#F7F5F0] border border-[#E7E3DC] focus:border-[#292723] px-2.5 py-1 text-[12px] font-medium text-[#292723] focus:outline-none"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 text-[12px]">
              {isReadable ? (
                <button
                  type="button"
                  onClick={() => onNavigate(`/read/${book.id}`)}
                  className="inline-flex items-center gap-1 text-[#292723] font-medium hover:opacity-70 transition-opacity"
                >
                  <BookMarked className="w-3.5 h-3.5" />
                  {rs && rs.currentPageIndex > 0 ? 'Continue Reading' : 'Start Reading'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenJournalForBook(book.id)}
                  className="text-[#292723] underline underline-offset-4 hover:text-[#77736C] transition-colors"
                >
                  Reading Journal
                </button>
              )}

              <button
                type="button"
                onClick={() => onRemoveBook(book.id)}
                aria-label={`Remove ${book.title} from reading list`}
                className="inline-flex items-center gap-1 text-[#77736C] hover:text-[#9A3412] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        </div>
      </motion.article>
    );
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#292723] flex flex-col">
      <EditorialPageNav
        currentRoute="/library"
        currentUser={currentUser}
        readingListCount={resolvedEntries.length}
        onNavigate={onNavigate}
        onSignOut={onSignOut}
      />

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-[740px]">
          <div className="text-[11.5px] uppercase tracking-[0.15em] text-[#77736C] mb-3">
            Personal Reading List
          </div>
          <ClipTextLines
            lines={
              currentUser
                ? [`${currentUser.name}'s Library.`]
                : ['Your personal shelf,', 'kept in one room.']
            }
            as="h1"
            className="font-serif-editorial font-semibold text-[#292723] leading-[1.02] tracking-[-0.025em]"
            style={{ fontSize: 'clamp(36px, 4.4vw, 60px)' }}
          />
          <p className="mt-4 text-[15.5px] leading-[1.65] text-[#77736C] max-w-[54ch]">
            {currentUser
              ? 'Read free public-domain books inside Folio Room. Progress tracks automatically as you turn pages.'
              : 'Sign in or create an account to save books and track your reading progress.'}
          </p>
        </div>

        <EditorialRule className="my-8" />

        {!currentUser ? (
          <div className="border border-[#E7E3DC] bg-[#F7F5F0] p-8 sm:p-12 max-w-[680px]">
            <BookOpen className="w-6 h-6 text-[#77736C] mb-4" strokeWidth={1.6} />
            <h2 className="font-serif-editorial font-semibold text-[30px] leading-[1.1] text-[#292723]">
              Sign in to access your reading list.
            </h2>
            <p className="mt-2.5 text-[14.5px] leading-[1.65] text-[#77736C]">
              Every volume you save is tied to your reader profile, preserved across reloads.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/signin?redirect=%2Flibrary')}
                className="press-btn inline-flex items-center gap-2 px-5 py-2.5 bg-[#292723] text-[#FFFFFF] text-[13.5px] font-medium hover:bg-[#3c3b36] transition-colors"
              >
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/signup?redirect=%2Flibrary')}
                className="press-btn px-5 py-2.5 border border-[#E7E3DC] bg-[#FFFFFF] text-[#292723] text-[13.5px] font-medium hover:border-[#292723] transition-colors"
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/explore')}
                className="px-4 py-2.5 text-[13.5px] text-[#77736C] hover:text-[#292723] underline underline-offset-4 transition-colors"
              >
                Browse Explore Books
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* ── Continue Reading banner ── */}
            {mostRecentlyRead && (
              <div className="border border-[#E7E3DC] bg-[#F7F5F0] p-6 mb-10 flex items-center gap-6 group">
                <div className="w-[60px] aspect-[3/4] shrink-0 border border-[#E7E3DC] overflow-hidden bg-[#FFFFFF]">
                  {mostRecentlyRead.book.cover ? (
                    <img
                      src={mostRecentlyRead.book.cover}
                      alt={mostRecentlyRead.book.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <BookOpen className="w-5 h-5 text-[#D8CCBB]" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-1">
                    Continue where you left off
                  </div>
                  <div className="font-serif-editorial font-semibold text-[20px] leading-tight text-[#292723] truncate">
                    {mostRecentlyRead.book.title}
                  </div>
                  {readingStates.get(mostRecentlyRead.book.id) && (
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#77736C]">
                        <span>
                          Page {(readingStates.get(mostRecentlyRead.book.id)?.currentPageIndex ?? 0) + 1} of{' '}
                          {readingStates.get(mostRecentlyRead.book.id)?.totalDigitalPages ?? '—'}
                        </span>
                        <span className="font-medium text-[#292723]">
                          {readingStates.get(mostRecentlyRead.book.id)?.progressPercentage ?? 0}%
                        </span>
                      </div>
                      <ProgressBar pct={readingStates.get(mostRecentlyRead.book.id)?.progressPercentage ?? 0} />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(`/read/${mostRecentlyRead.book.id}`)}
                  className="press-btn flex items-center gap-2 px-5 py-2.5 bg-[#292723] text-[#FFFFFF] text-[13px] font-medium shrink-0 hover:bg-[#3c3b36] transition-colors"
                >
                  Continue
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* ── Status Filter Tabs + Explore CTA ── */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
                role="tablist"
                aria-label="Filter library by reading status"
              >
                {STATUS_TABS.map((tab) => {
                  const active = statusFilter === tab;
                  const count =
                    tab === 'All'
                      ? resolvedEntries.length
                      : resolvedEntries.filter((x) => x.entry.status === tab).length;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStatusFilter(tab)}
                      className={`relative px-3.5 py-2 text-[13px] border whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                        active
                          ? 'text-[#FFFFFF] border-[#292723]'
                          : 'bg-[#FFFFFF] text-[#292723] border-[#E7E3DC] hover:border-[#292723]/45'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="library-status-pill"
                          className="absolute inset-0 bg-[#292723]"
                          transition={{ duration: reduceMotion ? 0 : 0.34, ease: EDITORIAL_EASE }}
                        />
                      )}
                      <span className="relative z-10 tabular-nums">
                        {tab} ({count})
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="press-btn inline-flex items-center gap-2 px-4 py-2 bg-[#292723] text-[#FFFFFF] hover:bg-[#3c3b36] text-[13px] font-medium whitespace-nowrap transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Book</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/explore')}
                  className="press-btn inline-flex items-center gap-2 px-4 py-2 border border-[#E7E3DC] bg-[#F7F5F0] hover:border-[#292723] text-[13px] font-medium text-[#292723] whitespace-nowrap transition-colors"
                >
                  <span>Explore more books</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="border border-[#E7E3DC] bg-[#F7F5F0] py-16 px-8 text-center">
                <p className="font-serif-editorial text-[28px] text-[#292723]">
                  {resolvedEntries.length === 0
                    ? 'Your reading list is waiting for its first volume.'
                    : `No books marked "${statusFilter}" yet.`}
                </p>
                <p className="mt-2 text-[14px] text-[#77736C] max-w-[46ch] mx-auto">
                  Explore our catalogue by genre, mood or reading pace.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    resolvedEntries.length === 0 ? onNavigate('/explore') : setStatusFilter('All')
                  }
                  className="press-btn mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-[#292723] text-[#FFFFFF] text-[13px] font-medium"
                >
                  <span>{resolvedEntries.length === 0 ? 'Explore Books' : 'Show all'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <LayoutGroup>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  <AnimatePresence mode="popLayout">
                    {filtered.map(({ entry, book }) => (
                      <BookCard key={book.id} entry={entry} book={book} />
                    ))}
                  </AnimatePresence>
                </div>
              </LayoutGroup>
            )}
          </>
        )}
      </main>

      {/* ── Add Custom Book Modal (NO manual page-progress inputs) ── */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-custom-book-title"
        >
          <div className="w-full max-w-[540px] max-h-[90vh] overflow-y-auto bg-[#FFFFFF] border border-[#E7E3DC] p-6 sm:p-8 shadow-xl">
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <div className="text-[11px] uppercase tracking-[0.14em] text-[#77736C]">
                  Personal Shelf
                </div>
                <h2
                  id="add-custom-book-title"
                  className="font-serif-editorial font-semibold text-[28px] leading-tight text-[#292723] mt-1"
                >
                  Add a Book
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  resetCustomForm();
                }}
                aria-label="Close modal"
                className="p-1.5 text-[#77736C] hover:text-[#292723]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCustomBook} className="space-y-4">
              {customFormError && (
                <div className="p-3 border border-[#9A3412]/30 bg-[#9A3412]/5 text-[13px] text-[#9A3412]">
                  {customFormError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="e.g. Meditations"
                    className="w-full px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] text-[13.5px] text-[#292723] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                    Author *
                  </label>
                  <input
                    type="text"
                    required
                    value={customAuthor}
                    onChange={(e) => setCustomAuthor(e.target.value)}
                    placeholder="e.g. Marcus Aurelius"
                    className="w-full px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] text-[13.5px] text-[#292723] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                    Genre
                  </label>
                  <input
                    type="text"
                    value={customGenre}
                    onChange={(e) => setCustomGenre(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] text-[13.5px] text-[#292723] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                    Mood
                  </label>
                  <input
                    type="text"
                    value={customMood}
                    onChange={(e) => setCustomMood(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] text-[13.5px] text-[#292723] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                    Pace
                  </label>
                  <select
                    value={customPace}
                    onChange={(e) => setCustomPace(e.target.value as 'Slow' | 'Medium' | 'Fast')}
                    className="w-full px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] bg-[#FFFFFF] text-[13.5px] text-[#292723] focus:outline-none"
                  >
                    <option value="Slow">Slow</option>
                    <option value="Medium">Medium</option>
                    <option value="Fast">Fast</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={customDescription}
                  onChange={(e) => setCustomDescription(e.target.value)}
                  placeholder="A brief note about this book..."
                  className="w-full px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] text-[13.5px] text-[#292723] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                  Cover Image URL (optional)
                </label>
                <input
                  type="url"
                  value={customCoverUrl}
                  onChange={(e) => setCustomCoverUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] text-[13.5px] text-[#292723] focus:outline-none"
                />
              </div>

              <div className="border border-dashed border-[#D8CCBB] bg-[#F7F5F0] p-4">
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1.5">
                  Optional Plain-Text File (.txt) for In-Browser Reading
                </label>
                <p className="text-[12px] text-[#77736C] mb-3">
                  Attach a `.txt` file to read it in Folio Room with automatic page tracking. Leave empty to add as a Tracking-Only book.
                </p>
                <label className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#E7E3DC] bg-[#FFFFFF] hover:border-[#292723] text-[12.5px] font-medium text-[#292723] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{customFileName ? customFileName : 'Choose .txt file'}</span>
                  <input
                    type="file"
                    accept=".txt,text/plain"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {customFileName && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomFileName(null);
                      setCustomTextContent(null);
                      setCustomRightsConfirmed(false);
                    }}
                    className="ml-3 text-[12px] text-[#77736C] underline hover:text-[#292723]"
                  >
                    Remove file
                  </button>
                )}

                {customTextContent && (
                  <label className="mt-3 flex items-start gap-2.5 text-[12.5px] text-[#292723] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customRightsConfirmed}
                      onChange={(e) => setCustomRightsConfirmed(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      I confirm this text is public domain, open-licensed, or for my lawful personal reading use.
                    </span>
                  </label>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    resetCustomForm();
                  }}
                  className="px-4 py-2 border border-[#E7E3DC] text-[13px] text-[#292723] hover:border-[#292723]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={customSaving}
                  className="px-5 py-2 bg-[#292723] text-[#FFFFFF] text-[13px] font-medium hover:bg-[#3c3b36] disabled:opacity-50"
                >
                  {customSaving
                    ? 'Adding…'
                    : customTextContent
                      ? 'Add & Make Readable'
                      : 'Add as Tracking Only'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
