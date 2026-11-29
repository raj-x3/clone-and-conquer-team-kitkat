import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from 'motion/react';
import { BookItem } from '../../data/books';
import {
  INITIAL_MEMORIES,
  extractAllQuotes,
} from '../../data/editorialData';
import {
  BookJournalEntry,
  JournalMap,
  SavedPassage,
} from '../../types/reading';
import {
  ClipTextLines,
  EDITORIAL_EASE,
  EditorialRule,
} from '../motion/EditorialMotion';

interface Section04QuotesProps {
  books: BookItem[];
  journals: JournalMap;
  onUpdateJournal?: (
    bookId: string,
    updater: (prev: BookJournalEntry) => BookJournalEntry
  ) => void;
  onShowToast?: (msg: string) => void;
}

type EnrichedQuote = SavedPassage & {
  bookId: string;
  bookTitle: string;
  author: string;
  bookImage: string;
  bookImageCaption: string;
  isSample: boolean;
};

const HOLD_DURATION_MS = 4800;
const SLIDE_TRANSITION_MS = 980;
const PHOTO_CROSSFADE_S = 0.9;

export const Section04Quotes: React.FC<Section04QuotesProps> = ({
  books,
  journals,
}) => {
  const reduceMotion = useReducedMotion() ?? false;
  const [stepIndex, setStepIndex] = useState(0);
  const [isResetting, setIsResetting] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState<boolean>(() =>
    typeof document !== 'undefined' ? !document.hidden : true
  );
  const [isTwoUp, setIsTwoUp] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Build synchronized slide deck: prioritize real saved passages, fall back/supplement with demo passages
  const slides: EnrichedQuote[] = useMemo(() => {
    const userSaved = extractAllQuotes(journals, books);
    const demoSlides = extractAllQuotes(INITIAL_MEMORIES, books);

    if (userSaved.length >= 2) {
      return userSaved;
    }
    if (userSaved.length === 1) {
      const rest = demoSlides.filter((d) => d.bookId !== userSaved[0].bookId);
      return [userSaved[0], ...rest];
    }
    return demoSlides;
  }, [journals, books]);

  const total = slides.length;

  // Track responsive 2-card (tablet/desktop) vs 1-card (mobile) slot geometry
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsTwoUp(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Pause automatic advance when browser tab is hidden
  useEffect(() => {
    const onVisibilityChange = () => {
      setIsTabVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  // Reset position safely if slide count changes
  useEffect(() => {
    setIsResetting(true);
    setStepIndex(0);
    const id = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setIsResetting(false));
    });
    return () => window.cancelAnimationFrame(id);
  }, [total]);

  // Automatic infinite advance loop with seamless clone-reset
  useEffect(() => {
    if (reduceMotion || !isTabVisible || total <= 1 || isResetting) return;

    if (stepIndex >= total) {
      const resetTimer = window.setTimeout(() => {
        setIsResetting(true);
        setStepIndex(0);
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            setIsResetting(false);
          });
        });
      }, SLIDE_TRANSITION_MS + 40);

      return () => window.clearTimeout(resetTimer);
    }

    const holdTimer = window.setTimeout(() => {
      setStepIndex((prev) => prev + 1);
    }, HOLD_DURATION_MS);

    return () => window.clearTimeout(holdTimer);
  }, [stepIndex, total, reduceMotion, isTabVisible, isResetting]);

  // Triple-clone track guarantees seamless continuous cards across 2-up desktop & loop boundaries
  const clonedSlides = useMemo(() => {
    if (total === 0) return [];
    if (total === 1) return slides;
    return [...slides, ...slides, ...slides];
  }, [slides, total]);

  const activeIdx = total > 0 ? stepIndex % total : 0;
  const activeSlide = slides[activeIdx] || null;
  const formattedIndex = String(activeIdx + 1).padStart(2, '0');
  const formattedTotal = String(total).padStart(2, '0');

  const trackTransform = isTwoUp
    ? `translate3d(calc(-${stepIndex} * (50% + 10px)), 0, 0)`
    : `translate3d(calc(-${stepIndex} * (100% + 20px)), 0, 0)`;

  if (!activeSlide) return null;

  return (
    <section
      id="quotes"
      className="relative bg-[#F1EEE7] text-[#292723] border-t border-[#E7E3DC] py-8 sm:py-10 lg:py-12"
    >
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        {/* Compact Broadsheet Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-8 items-end pb-4">
          <div className="lg:col-span-7">
            <div className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#77736C] mb-1.5">
              04 / NOTES &amp; HIGHLIGHTS
            </div>

            <ClipTextLines
              lines={['Some words stay long', 'after the book is closed.']}
              className="font-serif-editorial font-bold text-[#292723] leading-[0.98] tracking-[-0.03em]"
              style={{ fontSize: 'clamp(30px, 3.2vw, 44px)' }}
            />
          </div>

          <p className="lg:col-span-5 text-[14px] sm:text-[14.5px] leading-[1.55] text-[#77736C] max-w-[46ch] lg:pb-0.5">
            Keep the passages that move you, the thoughts they inspire, and the
            little things you never want to forget.
          </p>
        </div>

        <EditorialRule />

        {/* Two-Column Aligned Book Photograph + Automatic Infinite Carousel */}
        <div className="mt-5 sm:mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch">
          {/* LEFT SIDE: Synchronized Book Photograph & Metadata */}
          <div className="lg:col-span-5 lg:h-[360px] flex flex-col">
            <div className="h-full flex flex-col border border-[#E7E3DC] bg-[#FFFFFF]">
              {/* Responsive photographic frame matched to 360px desktop alignment */}
              <div className="relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:flex-1 lg:min-h-0 w-full overflow-hidden bg-[#EAE6DC]">
                {/* Styled fallback surface underneath */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center bg-[#EBE6DC] text-[#77736C]"
                >
                  <BookOpen className="w-6 h-6 mb-2 opacity-60" />
                  <span className="font-serif-editorial text-[19px] text-[#292723]">
                    {activeSlide.bookTitle}
                  </span>
                  <span className="text-[12px] mt-0.5">
                    {activeSlide.author}
                  </span>
                </div>

                <AnimatePresence mode="sync" initial={false}>
                  <motion.div
                    key={`${activeSlide.bookId}-${activeSlide.bookImage}`}
                    initial={
                      reduceMotion
                        ? { opacity: 1 }
                        : { opacity: 0, scale: 1.02 }
                    }
                    animate={{ opacity: 1, scale: 1 }}
                    exit={
                      reduceMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 1 }
                    }
                    transition={{
                      duration: reduceMotion ? 0 : PHOTO_CROSSFADE_S,
                      ease: EDITORIAL_EASE,
                    }}
                    className="absolute inset-0 will-change-[transform,opacity]"
                  >
                    {!brokenImages[activeSlide.bookImage] && (
                      <img
                        src={activeSlide.bookImage}
                        alt={`${activeSlide.bookTitle} by ${activeSlide.author} — ${activeSlide.bookImageCaption}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({
                            ...prev,
                            [activeSlide.bookImage]: true,
                          }))
                        }
                        className="w-full h-full object-cover"
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Compact Synchronized Archival Book Caption Plate */}
              <div className="shrink-0 px-4 py-3 sm:px-5 sm:py-3.5 border-t border-[#E7E3DC] bg-[#FFFFFF]">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeSlide.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: -3 }}
                    transition={{
                      duration: reduceMotion ? 0 : 0.32,
                      ease: EDITORIAL_EASE,
                    }}
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px] uppercase tracking-[0.14em] text-[#77736C]">
                      <span className="tabular-nums text-[#292723] font-medium">
                        Passage {formattedIndex} of {formattedTotal}
                      </span>
                      <span>
                        {activeSlide.isSample
                          ? 'Sample Highlight'
                          : 'Saved Highlight'}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <h3 className="font-serif-editorial font-semibold text-[19px] leading-tight text-[#292723]">
                        {activeSlide.bookTitle}
                      </h3>
                      <span className="text-[12px] text-[#77736C]">
                        {activeSlide.author}
                      </span>
                    </div>

                    <div className="mt-1.5 pt-1.5 border-t border-[#E7E3DC] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#77736C]">
                      <span className="font-serif-editorial italic text-[12.5px] truncate max-w-[240px]">
                        Fig. {formattedIndex} — {activeSlide.bookImageCaption}
                      </span>
                      {(activeSlide.chapter || activeSlide.page) && (
                        <span className="tabular-nums text-[#292723] shrink-0">
                          {[
                            activeSlide.chapter,
                            activeSlide.page ? `Page ${activeSlide.page}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* RIGHT SIDE: Automatic Infinite Book-Memory Carousel (Exact 360px Height Match) */}
          <div className="lg:col-span-7 min-w-0 lg:h-[360px] flex">
            <div
              aria-roledescription="carousel"
              aria-label="Automatically rotating saved book passages and reflections"
              className="overflow-hidden w-full h-full flex items-stretch"
            >
              <div
                className="flex gap-5 h-full w-full will-change-transform items-stretch"
                style={{
                  transform: reduceMotion ? 'translate3d(0, 0, 0)' : trackTransform,
                  transitionProperty:
                    isResetting || reduceMotion ? 'none' : 'transform',
                  transitionDuration:
                    isResetting || reduceMotion ? '0ms' : `${SLIDE_TRANSITION_MS}ms`,
                  transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                {clonedSlides.map((item, idx) => {
                  const isLeading = idx === stepIndex;

                  return (
                    <article
                      key={`${item.id}-${idx}`}
                      aria-hidden={
                        isTwoUp
                          ? idx < stepIndex || idx > stepIndex + 1
                          : idx !== stepIndex
                      }
                      className={`shrink-0 bg-[#FFFFFF] border p-5 sm:p-6 flex flex-col justify-between min-h-[290px] sm:min-h-[320px] lg:min-h-0 lg:h-full shadow-[0_8px_22px_rgba(41,39,35,0.03)] ${
                        isResetting || reduceMotion
                          ? 'transition-none'
                          : 'transition-[opacity,border-color] duration-700'
                      } ${
                        isLeading
                          ? 'border-[#292723]/25 opacity-100'
                          : 'border-[#E7E3DC] opacity-82'
                      }`}
                      style={{
                        width: isTwoUp ? 'calc((100% - 20px) / 2)' : '100%',
                        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
                      }}
                    >
                      {/* Top Kicker + Quote */}
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E7E3DC] text-[10px] uppercase tracking-[0.12em] text-[#77736C]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.tag && (
                              <>
                                <span className="text-[#292723] font-medium">
                                  {item.tag}
                                </span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span>{item.collection || 'Personal Notes'}</span>
                          </div>
                          <span>
                            {item.isSample ? 'Sample Note' : 'Saved Note'}
                          </span>
                        </div>

                        <div
                          aria-hidden="true"
                          className="mt-3 font-serif-editorial text-[36px] leading-[0.6] text-[#C8BFA8] select-none"
                        >
                          “
                        </div>

                        <blockquote className="mt-2 font-serif-editorial italic font-normal text-[18px] sm:text-[19px] leading-[1.36] text-[#292723] [text-wrap:pretty]">
                          {item.quote}
                        </blockquote>
                      </div>

                      {/* Bottom Book Attribution & Short Personal Reflection */}
                      <div className="mt-3 pt-3 border-t border-[#E7E3DC] space-y-2">
                        <div>
                          <div className="font-serif-editorial font-semibold text-[17.5px] leading-snug text-[#292723]">
                            {item.bookTitle}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#77736C] tabular-nums">
                            <span>{item.author}</span>
                            {(item.chapter || item.page) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {[
                                    item.chapter,
                                    item.page ? `Page ${item.page}` : null,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {item.reflection && (
                          <p className="pt-2 border-t border-[#E7E3DC]/75 text-[12px] leading-[1.48] text-[#62615D]">
                            {item.reflection}
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
