import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  Search,
  X,
} from 'lucide-react';
import {
  AnimatePresence,
  MotionValue,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  BookCategory,
  BookItem,
  BookMood,
  BookPace,
  CATEGORIES,
  MOODS,
  PACES,
} from '../../data/books';
import { BookCoverArt } from '../BookCoverArt';
import {
  ClipMaskReveal,
  ClipMaskVariant,
  ClipTextLines,
  EDITORIAL_EASE,
  EditorialRule,
} from '../motion/EditorialMotion';

interface Section01DiscoverProps {
  books: BookItem[];
  shelfIds: string[];
  onToggleShelf: (book: BookItem) => void;
  onInspectInHero: (book: BookItem) => void;
  onJumpToMemory: (bookId: string) => void;
}

const COVER_MASK_VARIANTS: ClipMaskVariant[] = [
  'up',
  'left',
  'vertical-center',
  'right',
  'frame',
];

interface DiscoverBookCardProps {
  book: BookItem;
  idx: number;
  total: number;
  saved: boolean;
  isDesktop: boolean;
  reduceMotion: boolean;
  isHovered: boolean;
  isSpotlight: boolean;
  smoothProgress: MotionValue<number>;
  onHoverStart: () => void;
  onHoverEnd: () => void;
  onSelect: () => void;
}

const DiscoverBookCard: React.FC<DiscoverBookCardProps> = ({
  book,
  idx,
  total,
  saved,
  isDesktop,
  reduceMotion,
  isHovered,
  isSpotlight,
  smoothProgress,
  onHoverStart,
  onHoverEnd,
  onSelect,
}) => {
  const denom = Math.max(1, total - 1);
  const centerP = 0.06 + (idx / denom) * 0.86;
  const span = Math.max(0.16, 1.35 / Math.max(2, total));
  const pLow = centerP - span;
  const pHigh = centerP + span;

  // Continuous scroll-linked center focus, parallax speed offset, and subtle depth tilt
  const scrollScale = useTransform(
    smoothProgress,
    [pLow, centerP, pHigh],
    [0.935, 1.035, 0.935]
  );
  const scrollY = useTransform(
    smoothProgress,
    [pLow, centerP, pHigh],
    [10, -10, 10]
  );
  const depthShift = idx % 2 === 0 ? 16 : -14;
  const scrollParallaxX = useTransform(
    smoothProgress,
    [pLow, centerP, pHigh],
    [depthShift, 0, -depthShift]
  );
  const scrollRotateY = useTransform(
    smoothProgress,
    [pLow, centerP, pHigh],
    [4.5, 0, -4.5]
  );
  const scrollOpacity = useTransform(
    smoothProgress,
    [pLow, centerP, pHigh],
    [0.78, 1, 0.78]
  );

  const useDesktopScrollMotion = isDesktop && !reduceMotion && total > 2;
  const maskVariant = COVER_MASK_VARIANTS[idx % COVER_MASK_VARIANTS.length];
  const isLead = idx === 0;

  return (
    <motion.article
      onMouseEnter={onHoverStart}
      onMouseLeave={onHoverEnd}
      style={
        useDesktopScrollMotion
          ? {
              x: scrollParallaxX,
              y: scrollY,
              scale: isHovered ? 1.04 : scrollScale,
              rotateY: isHovered ? 0 : scrollRotateY,
              opacity: isHovered ? 1 : scrollOpacity,
              transformPerspective: 1100,
            }
          : undefined
      }
      className={`group shrink-0 snap-start flex flex-col will-change-transform ${
        isLead ? 'w-[238px] sm:w-[264px]' : 'w-[214px] sm:w-[234px]'
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] focus-visible:ring-offset-4 focus-visible:ring-offset-[#FFFFFF]"
      >
        <ClipMaskReveal
          variant={maskVariant}
          delay={Math.min(idx, 5) * 0.06}
          duration={0.88}
          className={`aspect-[3/4] w-full border transition-[border-color,box-shadow,transform] duration-500 ${
            isSpotlight || isHovered
              ? 'border-[#292723]/35 shadow-[0_24px_46px_rgba(41,39,35,0.16)]'
              : 'border-[#E7E3DC] shadow-[0_10px_24px_rgba(41,39,35,0.07)]'
          } bg-[#F7F5F0]`}
        >
          <div className="relative w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]">
            <BookCoverArt book={book} size="full" />
            <div
              className="absolute inset-y-0 left-0 w-[6px] pointer-events-none"
              style={{
                background:
                  'linear-gradient(90deg, rgba(0,0,0,0.22), rgba(255,255,255,0.16), transparent)',
              }}
            />
          </div>
        </ClipMaskReveal>

        <div className="mt-4">
          <div className="text-[11px] uppercase tracking-[0.11em] text-[#77736C]">
            {book.category} · {book.pace} pace
          </div>
          <h3 className="font-serif-editorial font-semibold text-[24px] leading-[1.1] text-[#292723] mt-1 group-hover:underline underline-offset-4 decoration-[#D8CCBB] transition-colors">
            {book.title}
          </h3>
          <div className="text-[13.5px] text-[#77736C] mt-0.5">
            {book.author}
          </div>
          <p className="mt-2 text-[13px] leading-[1.55] text-[#77736C] line-clamp-2">
            {book.note}
          </p>
          <div className="mt-2.5 text-[11.5px] text-[#77736C] tabular-nums">
            {book.pages} pages · {book.year}
            {saved ? ' · On your shelf' : ''}
          </div>
        </div>
      </button>
    </motion.article>
  );
};

export const Section01Discover: React.FC<Section01DiscoverProps> = ({
  books,
  shelfIds,
  onToggleShelf,
  onInspectInHero,
  onJumpToMemory,
}) => {
  const [selectedMood, setSelectedMood] = useState<BookMood | 'All'>('All');
  const [selectedPace, setSelectedPace] = useState<BookPace | 'All'>('All');
  const [selectedGenre, setSelectedGenre] = useState<BookCategory | 'All'>('All');
  const [localQuery, setLocalQuery] = useState('');
  const [detailBook, setDetailBook] = useState<BookItem | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [scrollSpotlightIdx, setScrollSpotlightIdx] = useState<number>(0);

  const sectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [maxShift, setMaxShift] = useState<number>(0);

  const reduceMotion = useReducedMotion() ?? false;

  const filteredBooks = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    return books.filter((book) => {
      const mOk = selectedMood === 'All' || book.moods.includes(selectedMood);
      const pOk = selectedPace === 'All' || book.pace === selectedPace;
      const gOk = selectedGenre === 'All' || book.category === selectedGenre;
      const qOk =
        !q ||
        book.title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        book.category.toLowerCase().includes(q) ||
        book.moods.some((m) => m.toLowerCase().includes(q));
      return mOk && pOk && gOk && qOk;
    });
  }, [books, selectedMood, selectedPace, selectedGenre, localQuery]);

  const hasActiveFilter =
    selectedMood !== 'All' ||
    selectedPace !== 'All' ||
    selectedGenre !== 'All' ||
    localQuery.trim().length > 0;

  const resetFilters = () => {
    setSelectedMood('All');
    setSelectedPace('All');
    setSelectedGenre('All');
    setLocalQuery('');
    setHoveredIdx(null);
    setScrollSpotlightIdx(0);
  };

  // Detect desktop breakpoint cleanly
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Measure horizontal track overflow for scroll-driven horizontal pan
  useEffect(() => {
    const vp = viewportRef.current;
    const track = trackRef.current;
    if (!vp || !track) return;

    const measure = () => {
      const overflow = Math.max(0, track.scrollWidth - vp.clientWidth);
      setMaxShift(overflow);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(vp);
    ro.observe(track);
    return () => ro.disconnect();
  }, [filteredBooks.length, isDesktop]);

  // Reset spotlight if filtered list shrinks
  useEffect(() => {
    setScrollSpotlightIdx((prev) =>
      Math.min(prev, Math.max(0, filteredBooks.length - 1))
    );
    setHoveredIdx(null);
  }, [filteredBooks.length]);

  // Vertical scroll progress across the pinned desktop discovery sequence
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 135,
    damping: 26,
    mass: 0.32,
  });

  const trackX = useTransform(
    smoothProgress,
    [0.06, 0.92],
    [0, isDesktop && !reduceMotion ? -maxShift : 0]
  );

  const trackProgressScale = useTransform(smoothProgress, [0.06, 0.92], [0, 1]);

  // Coordinated spotlight book index synchronized to horizontal track pan
  useMotionValueEvent(smoothProgress, 'change', (latest) => {
    if (!isDesktop || filteredBooks.length <= 1 || maxShift <= 0) {
      setScrollSpotlightIdx(0);
      return;
    }
    const clamped = Math.max(0, Math.min(1, (latest - 0.06) / 0.86));
    const idx = Math.min(
      filteredBooks.length - 1,
      Math.round(clamped * Math.max(0, filteredBooks.length - 1))
    );
    setScrollSpotlightIdx(idx);
  });

  const scrollTrack = (dir: 1 | -1) => {
    if (isDesktop && sectionRef.current && maxShift > 0) {
      const rect = sectionRef.current.getBoundingClientRect();
      const totalScrollable = Math.max(
        1,
        sectionRef.current.offsetHeight - window.innerHeight
      );
      const stepY =
        (totalScrollable / Math.max(2, filteredBooks.length - 1)) * 1.1;
      const targetY = window.scrollY + dir * stepY;
      const minY = window.scrollY + rect.top;
      const maxY = minY + totalScrollable;
      window.scrollTo({
        top: Math.max(minY, Math.min(maxY, targetY)),
        behavior: 'smooth',
      });
      return;
    }
    if (viewportRef.current) {
      viewportRef.current.scrollBy({ left: dir * 280, behavior: 'smooth' });
    }
  };

  const activeFocusIdx = Math.min(
    Math.max(0, filteredBooks.length - 1),
    hoveredIdx !== null ? hoveredIdx : scrollSpotlightIdx
  );
  const focusedDisplayBook = filteredBooks[activeFocusIdx] || null;
  const shouldPinDesktop =
    isDesktop && !reduceMotion && filteredBooks.length > 2 && maxShift > 24;

  return (
    <section
      id="discover"
      ref={sectionRef}
      className={`relative bg-[#FFFFFF] text-[#292723] border-t border-[#E7E3DC] ${
        shouldPinDesktop ? 'lg:min-h-[168vh]' : ''
      }`}
    >
      <div className="lg:sticky lg:top-14 lg:min-h-[calc(100vh-3.5rem)] flex items-center py-16 sm:py-20 lg:py-12">
        <div className="w-full max-w-[1320px] mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Left Editorial Heading & Interactive Mood / Pace / Genre / Search Selectors */}
            <div className="lg:col-span-5 space-y-5">
              <div>
                <motion.div
                  initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-10% 0px' }}
                  transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
                  className="text-[11.5px] tracking-[0.14em] uppercase text-[#77736C] mb-3"
                >
                  01 / Discover Your Next Read · Sample Catalogue
                </motion.div>

                <ClipTextLines
                  lines={['Find the book that', 'fits this moment.']}
                  className="font-serif-editorial font-semibold text-[#292723] leading-[1.03] tracking-[-0.025em]"
                  style={{ fontSize: 'clamp(36px, 4.2vw, 58px)' }}
                />

                <motion.p
                  initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-10% 0px' }}
                  transition={{
                    duration: 0.75,
                    delay: 0.16,
                    ease: EDITORIAL_EASE,
                  }}
                  className="mt-4 text-[15.5px] leading-[1.66] text-[#77736C] max-w-[42ch]"
                >
                  Some stories meet you exactly where you are. Discover the ones
                  worth opening next.
                </motion.p>
              </div>

              <EditorialRule delay={0.18} />

              {/* Search + Filters */}
              <div className="space-y-4">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#77736C] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={localQuery}
                    onChange={(e) => setLocalQuery(e.target.value)}
                    placeholder="Filter by title, author, genre or mood..."
                    aria-label="Filter discovery shelf"
                    className="w-full bg-[#F7F5F0] border border-[#E7E3DC] focus:border-[#292723] pl-9 pr-8 py-2 text-[13px] text-[#292723] placeholder:text-[#77736C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]/30 transition-colors"
                  />
                  {localQuery && (
                    <button
                      type="button"
                      onClick={() => setLocalQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#77736C] hover:text-[#292723] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Mood Selector with smooth layoutId indicator */}
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#77736C] mb-2">
                    Reading Mood
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(['All', ...MOODS] as const).map((mood) => {
                      const active = selectedMood === mood;
                      const label = mood === 'All' ? 'All moods' : mood;
                      return (
                        <button
                          key={mood}
                          type="button"
                          onClick={() =>
                            setSelectedMood((prev) =>
                              prev === mood ? 'All' : mood
                            )
                          }
                          aria-pressed={active}
                          className={`relative px-3 py-1.5 text-[12.5px] border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                            active
                              ? 'text-[#FFFFFF] border-[#292723]'
                              : 'bg-[#FFFFFF] text-[#292723] border-[#E7E3DC] hover:border-[#292723]/45'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="s01-mood-indicator"
                              className="absolute inset-0 bg-[#292723]"
                              transition={{
                                duration: reduceMotion ? 0 : 0.36,
                                ease: EDITORIAL_EASE,
                              }}
                            />
                          )}
                          <span className="relative z-10 whitespace-nowrap">
                            {label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Pace & Genre Filters with animated active states */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#77736C] mb-2">
                      Pace
                    </div>
                    <div className="inline-flex border border-[#E7E3DC] bg-[#F7F5F0] p-0.5">
                      {(['All', ...PACES] as const).map((pace) => {
                        const active = selectedPace === pace;
                        return (
                          <button
                            key={pace}
                            type="button"
                            onClick={() =>
                              setSelectedPace((prev) =>
                                prev === pace ? 'All' : pace
                              )
                            }
                            aria-pressed={active}
                            className={`relative px-2.5 py-1 text-[12px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                              active
                                ? 'text-[#292723] font-medium'
                                : 'text-[#77736C] hover:text-[#292723]'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="s01-pace-indicator"
                                className="absolute inset-0 bg-[#FFFFFF] shadow-xs"
                                transition={{
                                  duration: reduceMotion ? 0 : 0.34,
                                  ease: EDITORIAL_EASE,
                                }}
                              />
                            )}
                            <span className="relative z-10">
                              {pace === 'All' ? 'Any' : pace}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#77736C] mb-2">
                      Genre
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(['All', ...CATEGORIES] as const).map((genre) => {
                        const active = selectedGenre === genre;
                        const label = genre === 'All' ? 'All' : genre;
                        return (
                          <button
                            key={genre}
                            type="button"
                            onClick={() =>
                              setSelectedGenre((prev) =>
                                prev === genre ? 'All' : genre
                              )
                            }
                            aria-pressed={active}
                            className={`relative px-2.5 py-1 text-[12px] border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                              active
                                ? 'text-[#FFFFFF] border-[#9B9C82]'
                                : 'bg-[#FFFFFF] text-[#292723] border-[#E7E3DC] hover:border-[#292723]/45'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="s01-genre-indicator"
                                className="absolute inset-0 bg-[#9B9C82]"
                                transition={{
                                  duration: reduceMotion ? 0 : 0.36,
                                  ease: EDITORIAL_EASE,
                                }}
                              />
                            )}
                            <span className="relative z-10">{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Result count & View-All-Books action */}
                <div className="pt-3 flex items-center justify-between border-t border-[#E7E3DC] text-[13px]">
                  <span className="text-[#77736C] tabular-nums">
                    Showing{' '}
                    <strong className="font-medium text-[#292723]">
                      {filteredBooks.length}
                    </strong>{' '}
                    of {books.length} curated titles
                  </span>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className={`inline-flex items-center gap-1 font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                      hasActiveFilter
                        ? 'text-[#292723] underline underline-offset-4'
                        : 'text-[#77736C] hover:text-[#292723]'
                    }`}
                  >
                    <span>View all books</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right Expansive Horizontal Book Composition */}
            <div className="lg:col-span-7 min-w-0">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[12px] text-[#77736C]">
                  {shouldPinDesktop
                    ? 'Scroll gently or use arrows · click any volume for full notes'
                    : 'Swipe or scroll sideways · click any volume for full notes'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => scrollTrack(-1)}
                    aria-label="Scroll books left"
                    className="press-btn w-9 h-9 border border-[#E7E3DC] bg-[#FFFFFF] hover:border-[#292723] flex items-center justify-center text-[#292723] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                  >
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollTrack(1)}
                    aria-label="Scroll books right"
                    className="press-btn w-9 h-9 border border-[#E7E3DC] bg-[#FFFFFF] hover:border-[#292723] flex items-center justify-center text-[#292723] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                  >
                    <ArrowRight className="w-4 h-4" strokeWidth={1.6} />
                  </button>
                </div>
              </div>

              {filteredBooks.length === 0 ? (
                <div className="border border-[#E7E3DC] bg-[#F7F5F0] py-20 px-8 text-center">
                  <p className="font-serif-editorial text-[26px] text-[#292723]">
                    No books match that exact combination.
                  </p>
                  <p className="mt-2 text-[14px] text-[#77736C]">
                    Try widening your mood, search or pace selection to explore
                    the rest of the shelf.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="press-btn mt-5 px-5 py-2.5 bg-[#292723] text-[#FFFFFF] text-[13px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] focus-visible:ring-offset-2"
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div
                  ref={viewportRef}
                  className={
                    isDesktop
                      ? 'overflow-hidden pt-5 pb-6'
                      : 'overflow-x-auto no-scrollbar pt-3 pb-6 snap-x snap-mandatory'
                  }
                >
                  <motion.div
                    ref={trackRef}
                    style={
                      shouldPinDesktop ? { x: trackX } : undefined
                    }
                    className="flex gap-6 sm:gap-7 w-max will-change-transform"
                  >
                    {filteredBooks.map((book, idx) => (
                      <DiscoverBookCard
                        key={book.id}
                        book={book}
                        idx={idx}
                        total={filteredBooks.length}
                        saved={shelfIds.includes(book.id)}
                        isDesktop={isDesktop}
                        reduceMotion={reduceMotion}
                        isHovered={hoveredIdx === idx}
                        isSpotlight={idx === activeFocusIdx}
                        smoothProgress={smoothProgress}
                        onHoverStart={() => setHoveredIdx(idx)}
                        onHoverEnd={() => setHoveredIdx(null)}
                        onSelect={() => setDetailBook(book)}
                      />
                    ))}
                  </motion.div>
                </div>
              )}

              {/* Scroll-Linked Horizontal Track Hairline */}
              {shouldPinDesktop && (
                <div className="h-px w-full bg-[#E7E3DC] overflow-hidden mb-3">
                  <motion.div
                    className="h-full bg-[#292723] origin-left will-change-transform"
                    style={{ scaleX: trackProgressScale }}
                  />
                </div>
              )}

              {/* Coordinated Focused Book Information Strip */}
              <div className="pt-3 border-t border-[#E7E3DC] min-h-[58px] flex flex-wrap items-center justify-between gap-4">
                {focusedDisplayBook ? (
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={focusedDisplayBook.id}
                      initial={
                        reduceMotion ? false : { opacity: 0, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        reduceMotion ? undefined : { opacity: 0, y: -5 }
                      }
                      transition={{
                        duration: reduceMotion ? 0 : 0.34,
                        ease: EDITORIAL_EASE,
                      }}
                      className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <span className="text-[10.5px] uppercase tracking-[0.13em] text-[#77736C] tabular-nums">
                            In Focus {String(activeFocusIdx + 1).padStart(2, '0')}
                          </span>
                          <span className="font-serif-editorial font-semibold text-[19px] text-[#292723] truncate">
                            {focusedDisplayBook.title}
                          </span>
                          <span className="text-[12.5px] text-[#77736C]">
                            by {focusedDisplayBook.author}
                          </span>
                        </div>
                        <div className="text-[12px] text-[#77736C] mt-0.5 truncate">
                          {focusedDisplayBook.moods.join(' · ')} ·{' '}
                          {focusedDisplayBook.category}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setDetailBook(focusedDisplayBook)}
                        className="press-btn shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E7E3DC] bg-[#F7F5F0] hover:border-[#292723] text-[12px] font-medium text-[#292723] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                      >
                        <span>Inspect volume</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </motion.div>
                  </AnimatePresence>
                ) : (
                  <span className="text-[12.5px] text-[#77736C]">
                    Moods matched:{' '}
                    {selectedMood === 'All' ? 'All' : selectedMood} · Genre:{' '}
                    {selectedGenre}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Editorial Book Detail Sheet */}
      <AnimatePresence>
        {detailBook && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.24, ease: EDITORIAL_EASE }}
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 bg-[#292723]/35 backdrop-blur-[3px]"
            onClick={() => setDetailBook(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={detailBook.title}
              onClick={(e) => e.stopPropagation()}
              initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: reduceMotion ? 0 : 0.34, ease: EDITORIAL_EASE }}
              className="w-full max-w-[760px] bg-[#FFFFFF] border border-[#E7E3DC] shadow-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-12"
            >
              <div className="sm:col-span-5 bg-[#F7F5F0] p-7 flex items-center justify-center border-b sm:border-b-0 sm:border-r border-[#E7E3DC]">
                <div className="w-[180px] sm:w-[210px] aspect-[3/4] shadow-xl border border-[#E7E3DC] overflow-hidden">
                  <BookCoverArt book={detailBook} size="full" />
                </div>
              </div>

              <div className="sm:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <span className="text-[11px] uppercase tracking-[0.13em] text-[#77736C]">
                      {detailBook.category} · {detailBook.year} · Sample Library
                    </span>
                    <button
                      type="button"
                      onClick={() => setDetailBook(null)}
                      aria-label="Close detail view"
                      className="p-1 text-[#77736C] hover:text-[#292723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <h3 className="font-serif-editorial font-semibold text-[34px] leading-[1.06] text-[#292723] mt-2">
                    {detailBook.title}
                  </h3>
                  <p className="text-[14.5px] text-[#77736C] mt-1">
                    by {detailBook.author}
                  </p>

                  <div className="mt-4 py-2.5 border-y border-[#E7E3DC] flex flex-wrap gap-x-6 gap-y-2 text-[12.5px] text-[#292723] tabular-nums">
                    <span>{detailBook.pages} pages</span>
                    <span>{detailBook.format}</span>
                    <span>{detailBook.pace} pace</span>
                    <span>{detailBook.moods.join(' · ')}</span>
                  </div>

                  <p className="mt-4 text-[14.5px] leading-[1.68] text-[#292723]/88">
                    {detailBook.note}
                  </p>
                </div>

                <div className="mt-6 pt-5 border-t border-[#E7E3DC] flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleShelf(detailBook)}
                    className={`press-btn inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                      shelfIds.includes(detailBook.id)
                        ? 'bg-[#9B9C82] text-[#FFFFFF] border-[#9B9C82]'
                        : 'bg-[#292723] text-[#FFFFFF] border-[#292723] hover:bg-[#3c3b36]'
                    }`}
                  >
                    {shelfIds.includes(detailBook.id) ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>On My Shelf</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-3.5 h-3.5" />
                        <span>Save to My Shelf</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const id = detailBook.id;
                      setDetailBook(null);
                      onJumpToMemory(id);
                    }}
                    className="press-btn px-4 py-2.5 text-[13px] font-medium border border-[#E7E3DC] bg-[#FFFFFF] text-[#292723] hover:border-[#292723] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                  >
                    Open Memory Journal
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const b = detailBook;
                      setDetailBook(null);
                      onInspectInHero(b);
                    }}
                    className="press-btn inline-flex items-center gap-1.5 px-3.5 py-2.5 text-[13px] text-[#77736C] hover:text-[#292723] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                  >
                    <span>Open 3D Edition</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
