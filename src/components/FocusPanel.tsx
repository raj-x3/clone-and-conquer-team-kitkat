import React, { useEffect, useState } from 'react';
import {
  X,
  ArrowLeft,
  ArrowRight,
  Check,
  Bookmark,
  BookOpen,
  Feather,
  Plus,
  Trash2,
  Share2,
} from 'lucide-react';
import { BookItem } from '../data/books';
import {
  BookJournalEntry,
  DEFAULT_JOURNAL_ENTRY,
  ReadingStatus,
} from '../types/reading';

interface FocusPanelProps {
  book: BookItem | null;
  isOpen: boolean;
  coverOpened: boolean;
  onToggleCover: () => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  isOnShelf: boolean;
  onAddToShelf: (book: BookItem) => void;
  journalEntry: BookJournalEntry;
  onUpdateJournal: (bookId: string, updater: (prev: BookJournalEntry) => BookJournalEntry) => void;
  onShowToast: (msg: string) => void;
}

const STATUSES: ReadingStatus[] = ['Want to Read', 'Reading', 'Finished'];

export const FocusPanel: React.FC<FocusPanelProps> = ({
  book,
  isOpen,
  coverOpened,
  onToggleCover,
  onClose,
  onPrev,
  onNext,
  isOnShelf,
  onAddToShelf,
  journalEntry,
  onUpdateJournal,
  onShowToast,
}) => {
  const [tab, setTab] = useState<'overview' | 'journal'>('overview');
  const [newQuote, setNewQuote] = useState('');
  const [newPage, setNewPage] = useState('');

  useEffect(() => {
    setTab('overview');
    setNewQuote('');
    setNewPage('');
  }, [book?.id]);

  if (!book) return null;

  const entry = journalEntry || DEFAULT_JOURNAL_ENTRY;

  const handleAddPassage = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newQuote.trim();
    if (!trimmed) return;
    onUpdateJournal(book.id, (prev) => ({
      ...prev,
      updatedAt: Date.now(),
      passages: [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          quote: trimmed,
          page: newPage.trim() || undefined,
          createdAt: Date.now(),
        },
        ...prev.passages,
      ],
    }));
    setNewQuote('');
    setNewPage('');
    onShowToast('Passage saved.');
  };

  const handleDeletePassage = (passageId: string) => {
    onUpdateJournal(book.id, (prev) => ({
      ...prev,
      updatedAt: Date.now(),
      passages: prev.passages.filter((p) => p.id !== passageId),
    }));
  };

  const handleShareNote = async () => {
    const firstPassage = entry.passages[0]?.quote;
    const summary = firstPassage
      ? `"${firstPassage}" — ${book.title} by ${book.author} (via Folio Room)`
      : `${book.title} by ${book.author} — Reading Together on Folio Room`;
    try {
      await navigator.clipboard.writeText(summary);
      onShowToast('Reading note copied to share.');
    } catch {
      onShowToast('Ready to share.');
    }
  };

  return (
    <div
      className={`fixed inset-0 z-30 pointer-events-none transition-opacity duration-300 ${
        isOpen ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Top-Left Round Black Close Button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close book focus view"
        className="press-btn pointer-events-auto fixed top-5 left-5 sm:top-7 sm:left-7 z-40 w-10 h-10 rounded-full bg-[#141414] text-[#f4f1ea] flex items-center justify-center shadow-lg hover:bg-[#2a2a2a]"
      >
        <X className="w-4 h-4" strokeWidth={2} />
      </button>

      {/* Side Panel (Desktop: left 57%; Mobile: bottom) */}
      <aside
        className={`pointer-events-auto fixed left-5 right-5 bottom-16 md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:left-[57%] md:right-8 lg:right-12 max-w-[490px] max-h-[47vh] md:max-h-[80vh] overflow-y-auto clean-scroll focus-stagger ${
          isOpen ? 'is-open' : ''
        }`}
      >
        {/* Genre & Year + Sample Label */}
        <div className="flex items-center justify-between gap-2 text-[11px] font-medium tracking-[0.14em] uppercase text-[#86827a]">
          <span>
            {book.category} · {book.year}
          </span>
          <span className="text-[10.5px] tracking-[0.1em]">
            Sample Library
          </span>
        </div>

        {/* Title */}
        <h2
          className="font-display font-semibold text-[#141414] tracking-[-0.035em] leading-[1.03] mt-2"
          style={{ fontSize: 'clamp(28px, 4vw, 60px)' }}
        >
          {book.title}
        </h2>

        {/* Author */}
        <p className="text-[15px] sm:text-[16px] text-[#86827a] mt-1.5">
          by {book.author}
        </p>

        {/* Meta Row Between Hairlines (verified bibliographic details only) */}
        <div className="mt-4 sm:mt-5 py-2.5 border-y border-[#141414]/12 flex items-center gap-5 sm:gap-7 text-[12.5px] tabular-nums">
          <div>
            <span className="text-[#86827a] block text-[10.5px] uppercase tracking-[0.1em]">
              Pages
            </span>
            <span className="font-medium text-[#141414]">{book.pages}</span>
          </div>
          <div>
            <span className="text-[#86827a] block text-[10.5px] uppercase tracking-[0.1em]">
              Published
            </span>
            <span className="font-medium text-[#141414]">{book.year}</span>
          </div>
          <div>
            <span className="text-[#86827a] block text-[10.5px] uppercase tracking-[0.1em]">
              Format
            </span>
            <span className="font-medium text-[#141414]">{book.format}</span>
          </div>
        </div>

        {/* Clean inline switch between Book Overview and Reading Journal */}
        <div className="mt-4 flex items-center gap-5 border-b border-[#141414]/10 text-[12.5px] font-medium">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={`pb-2 border-b-2 transition-colors ${
              tab === 'overview'
                ? 'border-[#141414] text-[#141414]'
                : 'border-transparent text-[#86827a] hover:text-[#141414]'
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setTab('journal')}
            className={`pb-2 border-b-2 transition-colors inline-flex items-center gap-1.5 ${
              tab === 'journal'
                ? 'border-[#141414] text-[#141414]'
                : 'border-transparent text-[#86827a] hover:text-[#141414]'
            }`}
          >
            <Feather className="w-3.5 h-3.5" />
            <span>Reading Journal</span>
            {entry.passages.length > 0 && (
              <span className="text-[11px] text-[#86827a] tabular-nums">
                ({entry.passages.length})
              </span>
            )}
          </button>
        </div>

        {tab === 'overview' ? (
          <div className="mt-4">
            {/* Description (hidden on small mobile screens per spec to keep book + CTA clear) */}
            <p className="hidden md:block text-[14.5px] leading-[1.6] text-[#141414]/82">
              {book.note}
            </p>

            {/* Primary Actions */}
            <div className="mt-4 md:mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onToggleCover}
                className="press-btn inline-flex items-center gap-2 h-[42px] px-5 rounded-full bg-[#141414] text-[#f4f1ea] text-[13px] font-medium hover:bg-[#2a2a2a] whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" strokeWidth={2} />
                <span>{coverOpened ? 'Close cover' : 'Open cover'}</span>
              </button>

              <button
                type="button"
                onClick={() => onAddToShelf(book)}
                className={`press-btn inline-flex items-center gap-2 h-[42px] px-5 rounded-full text-[13px] font-medium border whitespace-nowrap transition-colors ${
                  isOnShelf
                    ? 'bg-[#1f5c3a] text-[#f4f1ea] border-[#1f5c3a]'
                    : 'bg-transparent text-[#141414] border-[#141414]/22 hover:border-[#141414]'
                }`}
              >
                {isOnShelf ? (
                  <>
                    <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
                    <span>On your shelf ✓</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>Add to shelf</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4 pb-2">
            {/* Reading Journey Status */}
            <div>
              <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#86827a] mb-2">
                Reading Journey
              </div>
              <div className="inline-flex items-center p-0.5 rounded-full border border-[#141414]/12 bg-[#fbfaf6]/80">
                {STATUSES.map((status) => {
                  const active = entry.status === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() =>
                        onUpdateJournal(book.id, (prev) => ({
                          ...prev,
                          status,
                          updatedAt: Date.now(),
                        }))
                      }
                      className={`px-3 py-1 rounded-full text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#141414] text-[#f4f1ea]'
                          : 'text-[#86827a] hover:text-[#141414]'
                      }`}
                    >
                      {status}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Why I Saved This */}
            <div>
              <label
                htmlFor={`why-${book.id}`}
                className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#86827a] mb-1.5"
              >
                Why I Saved This
              </label>
              <textarea
                id={`why-${book.id}`}
                rows={2}
                value={entry.whySaved}
                onChange={(e) =>
                  onUpdateJournal(book.id, (prev) => ({
                    ...prev,
                    whySaved: e.target.value,
                    updatedAt: Date.now(),
                  }))
                }
                placeholder="Who recommended it, where you were, or why it stayed with you..."
                className="w-full rounded-xl border border-[#141414]/12 bg-[#fbfaf6]/80 px-3 py-2 text-[12.5px] text-[#141414] placeholder:text-[#86827a] focus:outline-none focus:border-[#141414]/35 resize-none"
              />
            </div>

            {/* Saved Passages */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#86827a]">
                  Saved Passages
                </span>
                <button
                  type="button"
                  onClick={handleShareNote}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#86827a] hover:text-[#141414] transition-colors"
                >
                  <Share2 className="w-3 h-3" />
                  <span>Reading Together</span>
                </button>
              </div>

              <form onSubmit={handleAddPassage} className="flex gap-2">
                <input
                  type="text"
                  value={newQuote}
                  onChange={(e) => setNewQuote(e.target.value)}
                  placeholder="Save a line or passage..."
                  className="flex-1 min-w-0 rounded-full border border-[#141414]/12 bg-[#fbfaf6]/80 px-3.5 py-1.5 text-[12.5px] text-[#141414] placeholder:text-[#86827a] focus:outline-none focus:border-[#141414]/35"
                />
                <input
                  type="text"
                  value={newPage}
                  onChange={(e) => setNewPage(e.target.value)}
                  placeholder="p."
                  aria-label="Page number"
                  className="w-14 rounded-full border border-[#141414]/12 bg-[#fbfaf6]/80 px-2.5 py-1.5 text-[12px] text-center text-[#141414] placeholder:text-[#86827a] focus:outline-none focus:border-[#141414]/35"
                />
                <button
                  type="submit"
                  aria-label="Save passage"
                  className="press-btn w-8 h-8 rounded-full bg-[#141414] text-[#f4f1ea] flex items-center justify-center shrink-0 hover:bg-[#2a2a2a]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </form>

              {entry.passages.length > 0 && (
                <ul className="mt-2.5 space-y-2 max-h-[120px] overflow-y-auto clean-scroll pr-1">
                  {entry.passages.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-start justify-between gap-2 py-1.5 border-b border-[#141414]/[0.07] text-[12.5px] leading-relaxed"
                    >
                      <div className="min-w-0">
                        <span className="italic text-[#141414]">
                          “{p.quote}”
                        </span>
                        {p.page && (
                          <span className="ml-2 text-[11px] text-[#86827a] tabular-nums">
                            p. {p.page}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePassage(p.id)}
                        aria-label="Remove passage"
                        className="p-1 text-[#86827a] hover:text-[#141414] shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </aside>

      {/* Bottom-Center Prev/Next Book Controls */}
      <div className="pointer-events-auto fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous book"
          className="press-btn w-10 h-10 rounded-full border border-[#141414]/15 bg-[#fbfaf6]/90 text-[#141414] flex items-center justify-center shadow-sm hover:border-[#141414]/35"
          style={{ backdropFilter: 'blur(10px)' }}
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label="Next book"
          className="press-btn w-10 h-10 rounded-full border border-[#141414]/15 bg-[#fbfaf6]/90 text-[#141414] flex items-center justify-center shadow-sm hover:border-[#141414]/35"
          style={{ backdropFilter: 'blur(10px)' }}
        >
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
