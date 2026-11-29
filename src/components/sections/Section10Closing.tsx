import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowUpRight } from 'lucide-react';
import {
  motion,
  useInView,
  useReducedMotion,
} from 'motion/react';
import { BOOKS, BookItem } from '../../data/books';
import { CLOSING_PHOTOS, EDITORIAL_PHOTOS } from '../../data/editorialData';
import { BookCoverArt } from '../BookCoverArt';
import {
  ClipTextLines,
  EDITORIAL_EASE,
  EditorialRule,
} from '../motion/EditorialMotion';

type MosaicCell =
  | {
      kind: 'photo';
      src: string;
      alt: string;
      imgStyle?: React.CSSProperties;
      topFade?: boolean;
    }
  | {
      kind: 'book';
      bookId: string;
    };

const bookById = new Map<string, BookItem>(BOOKS.map((b) => [b.id, b]));

const COL_1_CELLS: MosaicCell[] = [
  { kind: 'book', bookId: 'piranesi' },
  {
    kind: 'photo',
    src: CLOSING_PHOTOS.openOverhead,
    alt: 'Open linen-bound hardcover book in morning window light',
    imgStyle: { objectPosition: '50% 48%', transform: 'scale(1.12)' },
  },
  { kind: 'book', bookId: 'the-secret-history' },
  {
    kind: 'photo',
    src: CLOSING_PHOTOS.hardcoverStack,
    alt: 'Stack of clothbound hardcover books on a stone shelf',
    imgStyle: { objectPosition: '50% 42%', transform: 'scale(1.08)' },
  },
  { kind: 'book', bookId: 'braiding-sweetgrass' },
];

const COL_2_CELLS: MosaicCell[] = [
  {
    kind: 'photo',
    src: CLOSING_PHOTOS.marginalNotes,
    alt: 'Open printed book pages with handwritten pencil marginalia and brass bookmark',
    imgStyle: { objectPosition: '52% 48%', transform: 'scale(1.1)' },
    topFade: true,
  },
  { kind: 'book', bookId: 'persuasion' },
  {
    kind: 'photo',
    src: CLOSING_PHOTOS.pageDetail,
    alt: 'Close-up of curling book pages in warm afternoon sunlight',
    imgStyle: { objectPosition: '50% 40%', transform: 'scale(1.14)' },
  },
  { kind: 'book', bookId: 'the-remains-of-the-day' },
  {
    kind: 'photo',
    src: EDITORIAL_PHOTOS.readingDesk,
    alt: 'Reading notebook beside a linen hardcover book',
    imgStyle: { objectPosition: '50% 50%', transform: 'scale(1.06)' },
  },
];

const COL_3_CELLS: MosaicCell[] = [
  { kind: 'book', bookId: 'invisible-cities' },
  {
    kind: 'photo',
    src: CLOSING_PHOTOS.coversFlatlay,
    alt: 'Overhead arrangement of clothbound book covers on alabaster linen',
    imgStyle: { objectPosition: '48% 52%', transform: 'scale(1.12)' },
  },
  { kind: 'book', bookId: 'the-moonstone' },
  {
    kind: 'photo',
    src: EDITORIAL_PHOTOS.libraryShelf,
    alt: 'Sunlit home library wooden bookshelf',
    imgStyle: { objectPosition: '50% 45%', transform: 'scale(1.08)' },
  },
  { kind: 'book', bookId: 'just-kids' },
];

const COL_4_CELLS: MosaicCell[] = [
  {
    kind: 'photo',
    src: EDITORIAL_PHOTOS.openPages,
    alt: 'Textured printed book pages illuminated by afternoon sun',
    imgStyle: { objectPosition: '50% 50%', transform: 'scale(1.1)' },
  },
  { kind: 'book', bookId: 'the-song-of-achilles' },
  { kind: 'book', bookId: 'normal-people' },
  {
    kind: 'photo',
    src: CLOSING_PHOTOS.hardcoverStack,
    alt: 'Hardcover editions stacked vertically in warm daylight',
    imgStyle: { objectPosition: '50% 60%', transform: 'scale(1.15)' },
  },
  { kind: 'book', bookId: 'the-architecture-of-happiness' },
];

interface MosaicColumnProps {
  cells: MosaicCell[];
  direction: 'down' | 'up';
  topOffsetPx: number;
  columnRef: React.RefObject<HTMLDivElement | null>;
  marqueeRunning: boolean;
  className?: string;
}

const MosaicColumn: React.FC<MosaicColumnProps> = ({
  cells,
  direction,
  topOffsetPx,
  columnRef,
  marqueeRunning,
  className = '',
}) => {
  // Duplicate the 5-cell sequence once so translate3d(-50%) loops seamlessly
  const loopCells = [...cells, ...cells];

  return (
    <div
      className={`relative h-full overflow-visible ${className}`}
      style={{ marginTop: `${topOffsetPx}px` }}
    >
      <div
        ref={columnRef}
        className={`flex flex-col gap-[13px] will-change-transform ${
          direction === 'down' ? 'closing-col-down' : 'closing-col-up'
        }`}
        style={{
          animationPlayState: marqueeRunning ? 'running' : 'paused',
        }}
      >
        {loopCells.map((cell, idx) => {
          const book =
            cell.kind === 'book'
              ? bookById.get(cell.bookId) || BOOKS[0]
              : null;

          return (
            <div
              key={idx}
              className="relative w-full aspect-[205/269] rounded-[22px] overflow-hidden shrink-0 bg-[#EBE6DC] shadow-[0_8px_22px_rgba(41,39,35,0.06)]"
              style={{ '--w': '195px' } as React.CSSProperties}
            >
              {cell.kind === 'photo' ? (
                <>
                  <img
                    src={cell.src}
                    alt={idx < cells.length ? cell.alt : ''}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    style={cell.imgStyle}
                  />
                  {cell.topFade && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-[15%] pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(to bottom, rgba(41,39,35,0.22), transparent)',
                      }}
                    />
                  )}
                </>
              ) : (
                book && (
                  <>
                    <BookCoverArt book={book} size="full" />
                    <div
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-[8px] pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(90deg, rgba(0,0,0,0.22), rgba(255,255,255,0.16), transparent)',
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 rounded-[22px] pointer-events-none"
                      style={{
                        boxShadow: 'inset 0 0 0 1px rgba(20, 20, 20, 0.1)',
                      }}
                    />
                  </>
                )
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const Section10Closing: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const col1Ref = useRef<HTMLDivElement>(null);
  const col2Ref = useRef<HTMLDivElement>(null);
  const col3Ref = useRef<HTMLDivElement>(null);
  const col4Ref = useRef<HTMLDivElement>(null);

  const reduceMotion = useReducedMotion();
  const inView = useInView(sectionRef, { once: true, margin: '-12% 0px' });
  const [marqueeRunning, setMarqueeRunning] = useState(false);
  const hasPlayedEntranceRef = useRef(false);

  // WAAPI entrance choreography with seamless handoff to 14.6s CSS marquee
  useEffect(() => {
    if (!inView || hasPlayedEntranceRef.current) return;
    hasPlayedEntranceRef.current = true;

    if (reduceMotion) {
      setMarqueeRunning(false);
      return;
    }

    const cols = [
      { el: col1Ref.current, dir: 1, delay: 0 },
      { el: col2Ref.current, dir: -1, delay: 90 },
      { el: col3Ref.current, dir: 1, delay: 160 },
      { el: col4Ref.current, dir: -1, delay: 220 },
    ];

    const anims: Animation[] = [];

    cols.forEach(({ el, dir, delay }) => {
      if (!el || typeof el.animate !== 'function') return;
      const startY = dir === 1 ? 8 : -58;
      const endY = dir === 1 ? 0 : -50;
      const anim = el.animate(
        [
          { opacity: 0, transform: `translate3d(0, ${startY}%, 0)` },
          { opacity: 1, transform: `translate3d(0, ${endY}%, 0)` },
        ],
        {
          duration: 1850,
          delay,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        }
      );
      anims.push(anim);
    });

    const handoffTimer = window.setTimeout(() => {
      anims.forEach((a) => {
        try {
          a.cancel();
        } catch {
          // ignore
        }
      });
      setMarqueeRunning(true);
    }, 2100);

    return () => {
      window.clearTimeout(handoffTimer);
      anims.forEach((a) => {
        try {
          a.cancel();
        } catch {
          // ignore
        }
      });
    };
  }, [inView, reduceMotion]);

  return (
    <footer
      id="closing"
      ref={sectionRef}
      className="relative bg-[#F7F5F0] text-[#292723] border-t border-[#E7E3DC] overflow-hidden"
    >
      {/* Editorial Left + Infinite Staggered Book Photography & Covers Mosaic Right */}
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center min-h-[760px] lg:h-[800px] pt-20 pb-12 lg:py-0">
          {/* Left Editorial Composition */}
          <div className="lg:col-span-5 xl:col-span-5 relative z-10 space-y-6 lg:pr-6">
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-8% 0px' }}
              transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
              className="text-[11.5px] font-medium tracking-[0.18em] uppercase text-[#77736C]"
            >
              Folio Room · Keep Your Reading Life Close
            </motion.div>

            <ClipTextLines
              lines={[
                'Every book',
                'leaves something',
                'behind. Keep',
                'it with you.',
              ]}
              className="font-serif-editorial font-bold text-[#0F0F0E] leading-[0.94] tracking-[-0.035em]"
              style={{ fontSize: 'clamp(46px, 5vw, 76px)' }}
              delay={0.18}
              stagger={0.085}
            />

            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-8% 0px' }}
              transition={{ duration: 0.85, delay: 0.42, ease: EDITORIAL_EASE }}
              className="text-[16.5px] leading-[1.6] text-[#62615D] max-w-[42ch]"
            >
              Discover your next story, hold on to the words that matter, and{' '}
              <strong className="font-semibold text-[#292723]">
                build a reading life worth remembering
              </strong>
              .
            </motion.p>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-8% 0px' }}
              transition={{ duration: 0.8, delay: 0.54, ease: EDITORIAL_EASE }}
              className="pt-3 flex flex-wrap items-center gap-3.5"
            >
              <a
                href="#discover"
                className="group press-btn inline-flex items-center gap-2.5 pl-6 pr-2.5 py-2.5 rounded-[22px] bg-[#0F0F0E] text-[#FFFFFF] text-[13.5px] font-medium hover:bg-[#292723] transition-colors"
              >
                <span>Begin your reading journey</span>
                <span className="w-9 h-9 rounded-full bg-[#FFFFFF]/12 group-hover:bg-[#FFFFFF]/20 flex items-center justify-center transition-colors">
                  <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </a>

              <a
                href="#hero-stage"
                className="press-btn inline-flex items-center gap-2 px-5 py-3 rounded-[22px] border border-[#E7E3DC] bg-[#FFFFFF] text-[13px] font-medium text-[#292723] hover:border-[#292723] transition-colors"
              >
                <span>Return to 3D Shelf</span>
                <ArrowUp className="w-3.5 h-3.5" />
              </a>
            </motion.div>
          </div>

          {/* Right Staggered Infinite Vertical Book Mosaic (Every tile = Book Cover or Book Photo) */}
          <div
            aria-hidden="true"
            className="lg:col-span-7 relative h-[420px] sm:h-[520px] lg:h-full overflow-hidden select-none"
          >
            {/* Soft paper fade masks top & bottom so mosaic enters & exits seamlessly */}
            <div
              className="absolute inset-x-0 top-0 h-16 sm:h-24 z-10 pointer-events-none"
              style={{
                background:
                  'linear-gradient(to bottom, #F7F5F0 12%, rgba(247,245,240,0) 100%)',
              }}
            />
            <div
              className="absolute inset-x-0 bottom-0 h-16 sm:h-24 z-10 pointer-events-none"
              style={{
                background:
                  'linear-gradient(to top, #F7F5F0 12%, rgba(247,245,240,0) 100%)',
              }}
            />

            <div className="grid grid-cols-3 xl:grid-cols-4 gap-[13px] h-full items-start">
              <MosaicColumn
                cells={COL_1_CELLS}
                direction="down"
                topOffsetPx={44}
                columnRef={col1Ref}
                marqueeRunning={marqueeRunning}
              />
              <MosaicColumn
                cells={COL_2_CELLS}
                direction="up"
                topOffsetPx={-24}
                columnRef={col2Ref}
                marqueeRunning={marqueeRunning}
              />
              <MosaicColumn
                cells={COL_3_CELLS}
                direction="down"
                topOffsetPx={64}
                columnRef={col3Ref}
                marqueeRunning={marqueeRunning}
              />
              <MosaicColumn
                cells={COL_4_CELLS}
                direction="up"
                topOffsetPx={-12}
                columnRef={col4Ref}
                marqueeRunning={marqueeRunning}
                className="hidden xl:block"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Refined Minimal Editorial Footer */}
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        <EditorialRule />
      </div>
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-[13px] text-[#77736C]">
        <div className="flex items-baseline gap-4">
          <span className="font-serif-editorial text-[22px] font-semibold text-[#292723]">
            Folio Room
          </span>
          <span>A personal space for your reading life.</span>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-6 gap-y-2"
        >
          <a href="#discover" className="hover:text-[#292723] transition-colors">
            Discover
          </a>
          <a href="#stats" className="hover:text-[#292723] transition-colors">
            Insights
          </a>
          <a href="#memories" className="hover:text-[#292723] transition-colors">
            Memory
          </a>
          <a href="#quotes" className="hover:text-[#292723] transition-colors">
            Passages
          </a>
          <a href="#offline" className="hover:text-[#292723] transition-colors">
            Offline
          </a>
          <a
            href="#community"
            className="hover:text-[#292723] transition-colors"
          >
            Together
          </a>
          <a href="#goals" className="hover:text-[#292723] transition-colors">
            Journey
          </a>
          <a href="#faq" className="hover:text-[#292723] transition-colors">
            FAQ
          </a>
        </nav>
      </div>
    </footer>
  );
};
