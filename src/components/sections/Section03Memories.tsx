import React, { useEffect, useRef, useState } from 'react';
import { Bell, Calendar, Check, Feather, Tag, X } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import { BookItem } from '../../data/books';
import {
  EDITORIAL_PHOTOS,
  resolvePassageImage,
} from '../../data/editorialData';
import { BookCoverArt } from '../BookCoverArt';
import {
  BookJournalEntry,
  DEFAULT_JOURNAL_ENTRY,
  JournalMap,
} from '../../types/reading';
import {
  ClipMaskReveal,
  ClipTextLines,
  EDITORIAL_EASE,
  EditorialRule,
} from '../motion/EditorialMotion';

interface Section03MemoriesProps {
  books: BookItem[];
  journals: JournalMap;
  selectedBookId: string;
  onSelectBookId: (id: string) => void;
  onUpdateJournal: (
    bookId: string,
    updater: (prev: BookJournalEntry) => BookJournalEntry
  ) => void;
  onShowToast: (msg: string) => void;
}

export const Section03Memories: React.FC<Section03MemoriesProps> = ({
  books,
  journals,
  selectedBookId,
  onSelectBookId,
  onUpdateJournal,
  onShowToast,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [newTag, setNewTag] = useState('');

  const sectionRef = useRef<HTMLElement>(null);
  const notebookRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion() ?? false;
  const notebookInView = useInView(notebookRef, {
    once: true,
    margin: '-10% 0px',
  });

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  // Two distinct parallax speeds for photographic depth
  const primaryPhotoY = useTransform(
    scrollYProgress,
    [0, 1],
    [reduceMotion ? 0 : -16, reduceMotion ? 0 : 16]
  );
  const primaryPhotoScale = useTransform(
    scrollYProgress,
    [0.06, 0.55],
    [reduceMotion ? 1 : 1.05, 1]
  );
  const secondaryLayerY = useTransform(
    scrollYProgress,
    [0, 1],
    [reduceMotion ? 0 : 20, reduceMotion ? 0 : -12]
  );

  // Subtle handwritten SVG margin flourish draw driven by scroll
  const inkPathProgress = useTransform(
    scrollYProgress,
    [0.14, 0.48],
    [reduceMotion ? 1 : 0, 1]
  );

  const selectedBook =
    books.find((b) => b.id === selectedBookId) || books[0];
  const entry = journals[selectedBook.id] || DEFAULT_JOURNAL_ENTRY;
  const matchedEditionPhoto = resolvePassageImage(selectedBook.id);

  const [draft, setDraft] = useState({
    whySaved: entry.whySaved || '',
    recommendedBy: entry.recommendedBy || '',
    discoveredWhere: entry.discoveredWhere || '',
    expectations: entry.expectations || '',
    privateNotes: entry.privateNotes || '',
    dateSaved: entry.dateSaved || new Date().toISOString().slice(0, 10),
    reminderDate: entry.reminderDate || '',
    reminderNote: entry.reminderNote || '',
  });

  useEffect(() => {
    const current = journals[selectedBook.id] || DEFAULT_JOURNAL_ENTRY;
    setDraft({
      whySaved: current.whySaved || '',
      recommendedBy: current.recommendedBy || '',
      discoveredWhere: current.discoveredWhere || '',
      expectations: current.expectations || '',
      privateNotes: current.privateNotes || '',
      dateSaved: current.dateSaved || new Date().toISOString().slice(0, 10),
      reminderDate: current.reminderDate || '',
      reminderNote: current.reminderNote || '',
    });
    setIsEditing(false);
    setNewTag('');
  }, [selectedBook.id, journals]);

  const handleSaveMemory = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateJournal(selectedBook.id, (prev) => ({
      ...prev,
      ...draft,
      updatedAt: Date.now(),
    }));
    setIsEditing(false);
    onShowToast(`Memory saved for ${selectedBook.title}.`);
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTag.trim().toLowerCase().replace(/\s+/g, '-');
    if (!cleaned) return;
    onUpdateJournal(selectedBook.id, (prev) => {
      const existing = prev.tags || [];
      if (existing.includes(cleaned)) return prev;
      return {
        ...prev,
        tags: [...existing, cleaned],
        updatedAt: Date.now(),
      };
    });
    setNewTag('');
  };

  const handleRemoveTag = (tag: string) => {
    onUpdateJournal(selectedBook.id, (prev) => ({
      ...prev,
      tags: (prev.tags || []).filter((t) => t !== tag),
      updatedAt: Date.now(),
    }));
  };

  return (
    <section
      id="memories"
      ref={sectionRef}
      className="relative bg-[#FFFFFF] text-[#292723] border-t border-[#E7E3DC] pt-20 pb-16 sm:pt-28 sm:pb-20 lg:pt-32 lg:pb-20"
    >
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        <div className="max-w-[700px] mb-12 sm:mb-16">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-8% 0px' }}
            transition={{ duration: 0.6, ease: EDITORIAL_EASE }}
            className="text-[11.5px] font-medium tracking-[0.16em] uppercase text-[#77736C] mb-3"
          >
            03 / PERSONAL READING MEMORY
          </motion.div>

          <ClipTextLines
            lines={['Some books deserve', 'more than a bookmark.']}
            className="font-serif-editorial font-semibold text-[#292723] leading-[1.02] tracking-[-0.025em]"
            style={{ fontSize: 'clamp(38px, 4.4vw, 62px)' }}
          />

          <motion.p
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-8% 0px' }}
            transition={{ duration: 0.75, delay: 0.16, ease: EDITORIAL_EASE }}
            className="mt-4 text-[15.5px] leading-[1.68] text-[#77736C] max-w-[52ch]"
          >
            Remember who recommended them, why you saved them, and the thoughts
            you never want to lose.
          </motion.p>
        </div>

        <EditorialRule className="mb-12" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left: Vertically Expanding Image Mask + Slower Secondary Parallax Layer + Book Selector */}
          <div className="lg:col-span-5 space-y-8">
            <div className="relative pb-6">
              {/* Primary large photograph revealed via vertically expanding center-out mask */}
              <ClipMaskReveal
                variant="vertical-center"
                duration={1.08}
                initialScale={1.08}
                className="aspect-[4/3] border border-[#E7E3DC] bg-[#F7F5F0]"
              >
                <motion.img
                  src={EDITORIAL_PHOTOS.readingDesk}
                  alt="Open reading notebook beside a linen hardcover book and ceramic cup"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  style={{ y: primaryPhotoY, scale: primaryPhotoScale }}
                  className="w-full h-full object-cover will-change-transform"
                />
              </ClipMaskReveal>

              {/* Second layered photographic detail moving at a slower parallax speed */}
              <motion.div
                style={{ y: secondaryLayerY }}
                className="relative -mt-12 ml-4 sm:ml-6 mr-2 sm:mr-4 z-10 bg-[#FFFFFF]/96 backdrop-blur-sm border border-[#E7E3DC] shadow-[0_18px_38px_rgba(41,39,35,0.12)] p-3 will-change-transform"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={selectedBook.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{
                      duration: reduceMotion ? 0 : 0.34,
                      ease: EDITORIAL_EASE,
                    }}
                    className="flex items-center gap-3.5"
                  >
                    <div className="w-12 h-[64px] shrink-0 border border-[#E7E3DC] overflow-hidden shadow-xs">
                      <BookCoverArt book={selectedBook} size="thumb" />
                    </div>
                    <div className="hidden sm:block w-16 h-[64px] shrink-0 border border-[#E7E3DC] overflow-hidden bg-[#F7F5F0]">
                      <img
                        src={matchedEditionPhoto.src}
                        alt={matchedEditionPhoto.caption}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] uppercase tracking-[0.13em] text-[#77736C]">
                        Selected Memory
                      </div>
                      <div className="font-serif-editorial font-semibold text-[20px] leading-tight text-[#292723] truncate">
                        {selectedBook.title}
                      </div>
                      <div className="text-[12px] text-[#77736C] truncate">
                        {selectedBook.author}
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </motion.div>

              {/* Handwritten-style SVG annotation stroke */}
              <div className="mt-4 flex items-center justify-between gap-4">
                <span className="font-serif-editorial italic text-[16px] text-[#77736C]">
                  Fig. 03 — Private marginalia &amp; provenance
                </span>
                <svg
                  width="124"
                  height="20"
                  viewBox="0 0 124 20"
                  fill="none"
                  aria-hidden="true"
                  className="shrink-0 text-[#9B9C82]"
                >
                  <motion.path
                    d="M2 14 C 24 4, 48 17, 74 7 C 92 1, 104 12, 121 6"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    style={{ pathLength: inkPathProgress }}
                  />
                </svg>
              </div>
            </div>

            {/* Selectable Book Stack with animated active indicator */}
            <div>
              <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#77736C] mb-2.5">
                Choose a book to read or write its memory
              </div>
              <div className="divide-y divide-[#E7E3DC] border-y border-[#E7E3DC] max-h-[290px] overflow-y-auto clean-scroll">
                {books.map((b) => {
                  const active = b.id === selectedBook.id;
                  const j = journals[b.id];
                  const hasNote = Boolean(j?.whySaved || j?.privateNotes);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onSelectBookId(b.id)}
                      className={`relative w-full py-2.5 px-3 flex items-center justify-between gap-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                        active ? 'bg-[#F7F5F0]' : 'hover:bg-[#F7F5F0]/60'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="s03-active-memory-bar"
                          className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#292723]"
                          transition={{
                            duration: reduceMotion ? 0 : 0.34,
                            ease: EDITORIAL_EASE,
                          }}
                        />
                      )}
                      <div className="min-w-0 flex items-center gap-3 pl-1">
                        <span
                          className="w-2.5 h-2.5 shrink-0"
                          style={{ backgroundColor: b.colors.spine }}
                        />
                        <span
                          className={`font-serif-editorial text-[19px] truncate ${
                            active
                              ? 'text-[#292723] font-semibold'
                              : 'text-[#292723]'
                          }`}
                        >
                          {b.title}
                        </span>
                        <span className="text-[12px] text-[#77736C] truncate hidden sm:inline">
                          {b.author}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#77736C] shrink-0">
                        {hasNote ? 'Memory recorded' : 'Add memory'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Personal Reading Journal Memory Panel entering from opposite direction */}
          <motion.div
            ref={notebookRef}
            initial={reduceMotion ? false : { opacity: 0, x: 40 }}
            animate={
              reduceMotion || notebookInView
                ? { opacity: 1, x: 0 }
                : { opacity: 0, x: 40 }
            }
            transition={{ duration: 0.9, ease: EDITORIAL_EASE }}
            className="lg:col-span-7 bg-[#F7F5F0] border border-[#E7E3DC] p-6 sm:p-10 will-change-transform"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#E7E3DC]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`hdr-${selectedBook.id}`}
                  initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{
                    duration: reduceMotion ? 0 : 0.3,
                    ease: EDITORIAL_EASE,
                  }}
                >
                  <div className="text-[11px] uppercase tracking-[0.13em] text-[#77736C]">
                    Personal Reading Memory · {selectedBook.category}
                  </div>
                  <h3 className="font-serif-editorial font-semibold text-[34px] sm:text-[40px] leading-[1.05] text-[#292723] mt-1">
                    {selectedBook.title}
                  </h3>
                  <p className="text-[14px] text-[#77736C] mt-1">
                    by {selectedBook.author}
                    {entry.dateSaved && ` · Saved ${entry.dateSaved}`}
                  </p>
                </motion.div>
              </AnimatePresence>

              <button
                type="button"
                onClick={() => setIsEditing((v) => !v)}
                className="press-btn inline-flex items-center gap-2 px-4 py-2 border border-[#292723] bg-[#FFFFFF] text-[12.5px] font-medium text-[#292723] hover:bg-[#292723] hover:text-[#FFFFFF] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] focus-visible:ring-offset-2"
              >
                <Feather className="w-3.5 h-3.5" />
                <span>{isEditing ? 'Cancel editing' : 'Add / Edit Memory'}</span>
              </button>
            </div>

            {!isEditing ? (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`entries-${selectedBook.id}`}
                  initial={reduceMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={reduceMotion ? undefined : { opacity: 0 }}
                  transition={{
                    duration: reduceMotion ? 0 : 0.22,
                    ease: EDITORIAL_EASE,
                  }}
                  className="mt-7 space-y-6"
                >
                  {/* Entry 1 + Handwritten SVG Margin Underline */}
                  <motion.div
                    initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                    animate={
                      reduceMotion || notebookInView
                        ? { opacity: 1, y: 0 }
                        : undefined
                    }
                    transition={{
                      duration: reduceMotion ? 0 : 0.58,
                      delay: reduceMotion ? 0 : 0.05,
                      ease: EDITORIAL_EASE,
                    }}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <span className="text-[11px] uppercase tracking-[0.12em] text-[#77736C]">
                        Why I Saved This Book
                      </span>
                      <svg
                        width="72"
                        height="10"
                        viewBox="0 0 72 10"
                        fill="none"
                        aria-hidden="true"
                        className="text-[#9B9C82]"
                      >
                        <motion.path
                          d="M1 7 C 18 2, 42 8, 71 3"
                          stroke="currentColor"
                          strokeWidth="1.25"
                          strokeLinecap="round"
                          initial={reduceMotion ? false : { pathLength: 0 }}
                          animate={
                            reduceMotion || notebookInView
                              ? { pathLength: 1 }
                              : { pathLength: 0 }
                          }
                          transition={{
                            duration: reduceMotion ? 0 : 0.85,
                            delay: reduceMotion ? 0 : 0.16,
                            ease: EDITORIAL_EASE,
                          }}
                        />
                      </svg>
                    </div>
                    <p className="font-serif-editorial text-[23px] leading-[1.42] text-[#292723]">
                      {entry.whySaved ? (
                        `“${entry.whySaved}”`
                      ) : (
                        <span className="text-[#77736C] italic">
                          No memory written yet. Click “Add / Edit Memory” to
                          record why this title caught your eye.
                        </span>
                      )}
                    </p>
                  </motion.div>

                  {/* Entry 2 */}
                  <motion.div
                    initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                    animate={
                      reduceMotion || notebookInView
                        ? { opacity: 1, y: 0 }
                        : undefined
                    }
                    transition={{
                      duration: reduceMotion ? 0 : 0.58,
                      delay: reduceMotion ? 0 : 0.11,
                      ease: EDITORIAL_EASE,
                    }}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-[#E7E3DC]"
                  >
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-1">
                        Who Recommended It
                      </div>
                      <div className="text-[14px] text-[#292723]">
                        {entry.recommendedBy || 'Not recorded yet'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-1">
                        Where I Discovered It
                      </div>
                      <div className="text-[14px] text-[#292723]">
                        {entry.discoveredWhere || 'Not recorded yet'}
                      </div>
                    </div>
                  </motion.div>

                  {/* Entry 3 */}
                  <motion.div
                    initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                    animate={
                      reduceMotion || notebookInView
                        ? { opacity: 1, y: 0 }
                        : undefined
                    }
                    transition={{
                      duration: reduceMotion ? 0 : 0.58,
                      delay: reduceMotion ? 0 : 0.17,
                      ease: EDITORIAL_EASE,
                    }}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-[#E7E3DC]"
                  >
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-1">
                        Personal Reflections &amp; Expectations
                      </div>
                      <div className="text-[14px] leading-relaxed text-[#292723]">
                        {entry.expectations || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-1">
                        Private Notes
                      </div>
                      <div className="text-[14px] leading-relaxed text-[#292723]">
                        {entry.privateNotes || '—'}
                      </div>
                    </div>
                  </motion.div>

                  {/* Entry 4 */}
                  {(entry.reminderDate || entry.reminderNote) && (
                    <motion.div
                      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                      animate={
                        reduceMotion || notebookInView
                          ? { opacity: 1, y: 0 }
                          : undefined
                      }
                      transition={{
                        duration: reduceMotion ? 0 : 0.54,
                        delay: reduceMotion ? 0 : 0.23,
                        ease: EDITORIAL_EASE,
                      }}
                      className="pt-5 border-t border-[#E7E3DC] flex items-start gap-3"
                    >
                      <Bell className="w-4 h-4 text-[#9B9C82] mt-0.5 shrink-0" />
                      <div className="text-[13.5px] text-[#292723]">
                        <span className="font-medium">Personal reminder</span>
                        {entry.reminderDate && (
                          <span className="text-[#77736C] ml-2 tabular-nums">
                            ({entry.reminderDate})
                          </span>
                        )}
                        {entry.reminderNote && (
                          <span className="block text-[#77736C] mt-0.5">
                            {entry.reminderNote}
                          </span>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {/* Staggered Custom Tags settling after notes */}
                  <div className="pt-5 border-t border-[#E7E3DC]">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-[11px] uppercase tracking-[0.12em] text-[#77736C] inline-flex items-center gap-1.5">
                        <Tag className="w-3 h-3" />
                        Custom Tags
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(entry.tags || []).map((tag, i) => (
                        <motion.span
                          key={tag}
                          initial={reduceMotion ? false : { opacity: 0, y: 7 }}
                          animate={
                            reduceMotion || notebookInView
                              ? { opacity: 1, y: 0 }
                              : undefined
                          }
                          transition={{
                            duration: reduceMotion ? 0 : 0.45,
                            delay: reduceMotion ? 0 : 0.27 + i * 0.045,
                            ease: EDITORIAL_EASE,
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FFFFFF] border border-[#E7E3DC] text-[12px] text-[#292723]"
                        >
                          <span>#{tag}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(tag)}
                            aria-label={`Remove tag ${tag}`}
                            className="text-[#77736C] hover:text-[#292723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </motion.span>
                      ))}
                      <form onSubmit={handleAddTag} className="inline-flex">
                        <input
                          type="text"
                          value={newTag}
                          onChange={(e) => setNewTag(e.target.value)}
                          placeholder="+ add tag"
                          aria-label="Add custom memory tag"
                          className="w-28 bg-transparent border-b border-[#E7E3DC] focus:border-[#292723] px-1 py-0.5 text-[12px] text-[#292723] placeholder:text-[#77736C] focus:outline-none"
                        />
                      </form>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            ) : (
              <form onSubmit={handleSaveMemory} className="mt-6 space-y-5">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-1.5">
                    Why I Saved This Book
                  </label>
                  <textarea
                    rows={2}
                    value={draft.whySaved}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, whySaved: e.target.value }))
                    }
                    placeholder="What made you want to keep this close?"
                    className="w-full bg-[#FFFFFF] border border-[#E7E3DC] focus:border-[#292723] px-3.5 py-2.5 text-[14px] text-[#292723] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-1.5">
                      Who Recommended It
                    </label>
                    <input
                      type="text"
                      value={draft.recommendedBy}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          recommendedBy: e.target.value,
                        }))
                      }
                      placeholder="Friend, podcast, bookshop card..."
                      className="w-full bg-[#FFFFFF] border border-[#E7E3DC] focus:border-[#292723] px-3.5 py-2 text-[13.5px] text-[#292723] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-1.5">
                      Where I Discovered It
                    </label>
                    <input
                      type="text"
                      value={draft.discoveredWhere}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          discoveredWhere: e.target.value,
                        }))
                      }
                      placeholder="Secondhand shelf, train journey..."
                      className="w-full bg-[#FFFFFF] border border-[#E7E3DC] focus:border-[#292723] px-3.5 py-2 text-[13.5px] text-[#292723] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-1.5">
                      Personal Reflections &amp; Expectations
                    </label>
                    <textarea
                      rows={2}
                      value={draft.expectations}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          expectations: e.target.value,
                        }))
                      }
                      placeholder="What are you hoping to find inside?"
                      className="w-full bg-[#FFFFFF] border border-[#E7E3DC] focus:border-[#292723] px-3.5 py-2 text-[13.5px] text-[#292723] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-1.5">
                      Private Notes
                    </label>
                    <textarea
                      rows={2}
                      value={draft.privateNotes}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          privateNotes: e.target.value,
                        }))
                      }
                      placeholder="Thoughts just for yourself..."
                      className="w-full bg-[#FFFFFF] border border-[#E7E3DC] focus:border-[#292723] px-3.5 py-2 text-[13.5px] text-[#292723] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-1.5">
                      Date Saved
                    </label>
                    <input
                      type="date"
                      value={draft.dateSaved}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, dateSaved: e.target.value }))
                      }
                      className="w-full bg-[#FFFFFF] border border-[#E7E3DC] focus:border-[#292723] px-3 py-2 text-[13px] text-[#292723] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-1.5 inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Reminder Date
                    </label>
                    <input
                      type="date"
                      value={draft.reminderDate}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          reminderDate: e.target.value,
                        }))
                      }
                      className="w-full bg-[#FFFFFF] border border-[#E7E3DC] focus:border-[#292723] px-3 py-2 text-[13px] text-[#292723] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-1.5">
                      Reminder Note
                    </label>
                    <input
                      type="text"
                      value={draft.reminderNote}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          reminderNote: e.target.value,
                        }))
                      }
                      placeholder="e.g. Start this autumn"
                      className="w-full bg-[#FFFFFF] border border-[#E7E3DC] focus:border-[#292723] px-3 py-2 text-[13px] text-[#292723] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="pt-3 flex items-center gap-3">
                  <button
                    type="submit"
                    className="press-btn inline-flex items-center gap-2 px-5 py-2.5 bg-[#292723] text-[#FFFFFF] text-[13px] font-medium hover:bg-[#3d3c37] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] focus-visible:ring-offset-2"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Memory</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-2.5 border border-[#E7E3DC] bg-[#FFFFFF] text-[13px] text-[#77736C] hover:text-[#292723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
};
