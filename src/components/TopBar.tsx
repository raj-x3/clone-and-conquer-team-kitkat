import React, { useEffect, useRef, useState } from 'react';
import { Search, Bookmark, X, BookOpen } from 'lucide-react';
import { BookItem } from '../data/books';
import { BookJournalEntry } from '../types/reading';
import { BookCoverArt } from './BookCoverArt';

interface TopBarProps {
  books: BookItem[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSelectBook: (book: BookItem) => void;
  shelfIds: string[];
  journals: Record<string, BookJournalEntry>;
  onRemoveFromShelf: (bookId: string) => void;
  shelfButtonRef: React.RefObject<HTMLButtonElement | null>;
  shelfBump: boolean;
  isFocus: boolean;
}

export function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function highlightMatch(text: string, query: string): React.ReactNode {
  const q = normalizeText(query.trim());
  if (!q) return text;
  const norm = normalizeText(text);
  const idx = norm.indexOf(q);
  if (idx === -1) return text;
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + q.length);
  const after = text.slice(idx + q.length);
  return (
    <>
      {before}
      <mark className="hl">{match}</mark>
      {after}
    </>
  );
}

export const TopBar: React.FC<TopBarProps> = ({
  books,
  searchQuery,
  onSearchChange,
  onSelectBook,
  shelfIds,
  journals,
  onRemoveFromShelf,
  shelfButtonRef,
  shelfBump,
  isFocus,
}) => {
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [shelfOpen, setShelfOpen] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const shelfWrapRef = useRef<HTMLDivElement>(null);

  const trimmed = searchQuery.trim();
  const normQuery = normalizeText(trimmed);

  const matchedBooks = trimmed
    ? books.filter(
        (b) =>
          normalizeText(b.title).includes(normQuery) ||
          normalizeText(b.author).includes(normQuery) ||
          normalizeText(b.category).includes(normQuery)
      )
    : [];

  useEffect(() => {
    setActiveIdx(0);
  }, [searchQuery]);

  // '/' shortcut focuses search when not typing elsewhere
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isFocus) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFocus]);

  // Outside clicks close dropdowns
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
      if (
        shelfWrapRef.current &&
        !shelfWrapRef.current.contains(e.target as Node)
      ) {
        setShelfOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setSearchFocused(false);
      inputRef.current?.blur();
      return;
    }
    if (!matchedBooks.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % matchedBooks.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx(
        (prev) => (prev - 1 + matchedBooks.length) % matchedBooks.length
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = matchedBooks[activeIdx] || matchedBooks[0];
      if (target) {
        onSelectBook(target);
        setSearchFocused(false);
        inputRef.current?.blur();
      }
    }
  };

  const shelfBooks = shelfIds
    .map((id) => books.find((b) => b.id === id))
    .filter((b): b is BookItem => Boolean(b));

  const totalPassages = Object.values(journals).reduce(
    (sum, j) => sum + (j?.passages?.length || 0),
    0
  );

  return (
    <header
      className={`absolute top-0 inset-x-0 z-40 px-4 sm:px-7 pt-4 sm:pt-5 transition-opacity duration-300 pointer-events-none ${
        isFocus ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative flex items-start justify-between gap-4">
        {/* Left: Product Philosophy Line (hidden <760px) */}
        <div className="hidden md:flex items-center pt-2 pointer-events-auto">
          <span className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#86827a] whitespace-nowrap">
            DISCOVER · READ · REMEMBER
          </span>
        </div>

        {/* Center: Stacked Wordmark + Pill Search Bar */}
        <div className="flex flex-col items-center mx-auto pointer-events-auto">
          <div className="font-display font-bold text-[25px] leading-[0.86] tracking-[-0.04em] text-[#141414] text-center select-none mb-3">
            <span className="block">Folio</span>
            <span className="block">Room</span>
          </div>

          <div
            ref={searchWrapRef}
            className="relative w-[min(340px,calc(100vw-130px))] sm:w-[340px]"
          >
            <div
              className="flex items-center h-[40px] px-3.5 rounded-full border transition-colors duration-150"
              style={{
                backgroundColor: 'rgba(251, 250, 246, 0.86)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                borderColor: searchFocused
                  ? 'rgba(20, 20, 20, 0.28)'
                  : 'rgba(20, 20, 20, 0.1)',
                boxShadow: searchFocused
                  ? '0 8px 28px rgba(20,20,20,0.08)'
                  : '0 2px 12px rgba(20,20,20,0.04)',
              }}
            >
              <Search
                className="w-3.5 h-3.5 text-[#86827a] shrink-0 mr-2.5"
                strokeWidth={2}
              />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setSearchFocused(true);
                }}
                onFocus={() => setSearchFocused(true)}
                onKeyDown={handleKeyDown}
                placeholder="Search books, authors, genres..."
                aria-label="Search books, authors, genres"
                className="w-full bg-transparent text-[13px] text-[#141414] placeholder:text-[#86827a] focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="p-1 text-[#86827a] hover:text-[#141414] transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center justify-center h-5 px-1.5 text-[10px] font-medium text-[#86827a] bg-[#141414]/[0.05] rounded border border-[#141414]/10 shrink-0">
                  /
                </kbd>
              )}
            </div>

            {/* Search Dropdown */}
            {searchFocused && trimmed.length > 0 && (
              <div
                className="absolute left-0 right-0 mt-2 rounded-2xl border border-[#141414]/10 overflow-hidden shadow-xl z-50"
                style={{
                  backgroundColor: 'rgba(251, 250, 246, 0.96)',
                  backdropFilter: 'blur(16px)',
                }}
              >
                {matchedBooks.length === 0 ? (
                  <div className="px-4 py-4 text-[13px] text-[#86827a] text-center">
                    No books match “{trimmed}”
                  </div>
                ) : (
                  <ul className="max-h-[300px] overflow-y-auto clean-scroll py-1.5">
                    {matchedBooks.map((book, idx) => {
                      const isActive = idx === activeIdx;
                      return (
                        <li key={book.id}>
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIdx(idx)}
                            onClick={() => {
                              onSelectBook(book);
                              setSearchFocused(false);
                            }}
                            className={`w-full flex items-center gap-3 px-3.5 py-2 text-left transition-colors ${
                              isActive
                                ? 'bg-[#141414]/[0.06]'
                                : 'hover:bg-[#141414]/[0.04]'
                            }`}
                          >
                            <div className="w-8 h-[42px] rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-[#141414]/10">
                              <BookCoverArt book={book} size="thumb" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[13px] font-medium text-[#141414] truncate">
                                {highlightMatch(book.title, trimmed)}
                              </div>
                              <div className="text-[11.5px] text-[#86827a] truncate">
                                {highlightMatch(book.author, trimmed)} ·{' '}
                                {highlightMatch(book.category, trimmed)}
                              </div>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: My Shelf Pill + Dropdown */}
        <div
          ref={shelfWrapRef}
          className="relative flex items-center pt-1 pointer-events-auto shrink-0"
        >
          <button
            ref={shelfButtonRef}
            type="button"
            onClick={() => setShelfOpen((o) => !o)}
            className={`press-btn flex items-center gap-2 h-[38px] px-3.5 sm:px-4 rounded-full border border-[#141414]/12 text-[13px] font-medium text-[#141414] whitespace-nowrap shrink-0 transition-transform duration-300 ${
              shelfBump ? 'scale-110' : 'scale-100'
            }`}
            style={{
              backgroundColor: 'rgba(251, 250, 246, 0.88)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              boxShadow: '0 2px 12px rgba(20,20,20,0.04)',
            }}
          >
            <Bookmark className="w-3.5 h-3.5 text-[#141414]" strokeWidth={2} />
            <span>My Shelf</span>
            <span className="inline-flex items-center justify-center min-w-[19px] h-[19px] px-1 rounded-full bg-[#141414] text-[#f4f1ea] text-[11px] font-semibold tabular-nums">
              {shelfBooks.length}
            </span>
          </button>

          {shelfOpen && (
            <div
              className="absolute right-0 top-full mt-2.5 w-[min(340px,calc(100vw-32px))] rounded-2xl border border-[#141414]/10 shadow-2xl overflow-hidden z-50"
              style={{
                backgroundColor: 'rgba(251, 250, 246, 0.97)',
                backdropFilter: 'blur(18px)',
              }}
            >
              <div className="px-4 py-3 border-b border-[#141414]/10 flex items-center justify-between">
                <div>
                  <div className="font-display font-semibold text-[14px] text-[#141414]">
                    My Shelf
                  </div>
                  <div className="text-[11px] text-[#86827a]">
                    Personal book collection · {totalPassages}{' '}
                    {totalPassages === 1 ? 'saved passage' : 'saved passages'}
                  </div>
                </div>
                <span className="text-[11px] text-[#86827a] tabular-nums">
                  {shelfBooks.length} saved
                </span>
              </div>

              {shelfBooks.length === 0 ? (
                <div className="px-5 py-7 text-center">
                  <BookOpen
                    className="w-5 h-5 text-[#86827a] mx-auto mb-2"
                    strokeWidth={1.6}
                  />
                  <p className="text-[13px] font-medium text-[#141414] mb-1">
                    Your shelf is waiting
                  </p>
                  <p className="text-[12px] text-[#86827a] leading-relaxed">
                    Open any book to save it here alongside your reading
                    progress, notes and favourite passages.
                  </p>
                </div>
              ) : (
                <ul className="max-h-[340px] overflow-y-auto clean-scroll divide-y divide-[#141414]/[0.06]">
                  {shelfBooks.map((book) => {
                    const entry = journals[book.id];
                    const passagesCount = entry?.passages?.length || 0;
                    return (
                      <li
                        key={book.id}
                        className="flex items-center gap-3 px-4 py-3 hover:bg-[#141414]/[0.03] transition-colors group"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setShelfOpen(false);
                            onSelectBook(book);
                          }}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <div className="w-10 h-[53px] rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-[#141414]/10">
                            <BookCoverArt book={book} size="thumb" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold text-[#141414] truncate">
                              {book.title}
                            </div>
                            <div className="text-[11.5px] text-[#86827a] truncate">
                              {book.author}
                            </div>
                            <div className="text-[11px] text-[#86827a] mt-0.5 truncate">
                              {entry?.status || 'Want to Read'}
                              {passagesCount > 0 &&
                                ` · ${passagesCount} ${
                                  passagesCount === 1 ? 'passage' : 'passages'
                                }`}
                              {entry?.whySaved && ' · Note saved'}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFromShelf(book.id)}
                          aria-label={`Remove ${book.title} from shelf`}
                          className="p-1.5 text-[#86827a] hover:text-[#141414] opacity-70 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
