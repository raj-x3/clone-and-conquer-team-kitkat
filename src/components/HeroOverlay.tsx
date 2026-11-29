import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { BookCategory, BookItem, CATEGORIES } from '../data/books';
import { BookCoverArt } from './BookCoverArt';

interface HeroOverlayProps {
  books: BookItem[];
  mode: 'orbit' | 'grid';
  onToggleMode: (target?: 'orbit' | 'grid') => void;
  onExploreBooks: () => void;
  activeCategory: BookCategory | null;
  onToggleCategory: (cat: BookCategory) => void;
  onShuffleRing: () => void;
  isFocus: boolean;
}

export const HeroOverlay: React.FC<HeroOverlayProps> = ({
  books,
  mode,
  onToggleMode,
  onExploreBooks,
  activeCategory,
  onToggleCategory,
  onShuffleRing,
  isFocus,
}) => {
  const [miniIndex, setMiniIndex] = useState(0);
  const [flipping, setFlipping] = useState(false);

  // Flip the inline 3D mini book every 2.6s to the next cover
  useEffect(() => {
    const id = window.setInterval(() => {
      setFlipping(true);
      window.setTimeout(() => {
        setMiniIndex((prev) => (prev + 1) % books.length);
        setFlipping(false);
      }, 240);
    }, 2600);
    return () => window.clearInterval(id);
  }, [books.length]);

  const miniBook = books[miniIndex];

  return (
    <>
      {/* Center Editorial Hero */}
      <main
        className={`absolute inset-0 z-20 flex items-center justify-center pointer-events-none px-5 ${
          isFocus ? 'pointer-events-none' : ''
        }`}
      >
        <div className="hero-copy max-w-[780px] text-center flex flex-col items-center pointer-events-none">
          <h1
            className="hero-headline-text font-display font-medium text-[#141414] tracking-[-0.045em] leading-[1.02] select-none"
            style={{
              fontSize: 'clamp(40px, 5.6vw, 92px)',
              textWrap: 'balance',
            }}
          >
            <span className="line-mask">
              <span className="line-inner">
                Every{' '}
                <button
                  type="button"
                  onClick={onShuffleRing}
                  aria-label="Shuffle orbiting books"
                  title="Shuffle shelf"
                  className="mini-book-wrap pointer-events-auto align-middle border-0 bg-transparent p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#141414]"
                >
                  <span
                    className="mini-book-card block"
                    style={{
                      transform: flipping
                        ? 'rotateY(90deg) scale(0.96)'
                        : 'rotateY(0deg)',
                      backgroundColor: miniBook.colors.cover,
                    }}
                  >
                    <BookCoverArt book={miniBook} size="mini" />
                  </span>
                </button>{' '}
                has a story.
              </span>
            </span>
            <span className="line-mask">
              <span className="line-inner line-inner-2">Keep yours close.</span>
            </span>
          </h1>

          <p className="mt-4 sm:mt-5 max-w-[490px] text-[14px] sm:text-[15.5px] leading-[1.55] text-[#86827a] font-normal pointer-events-none">
            Discover your next read, save the passages that stay with you, and
            keep your entire reading journey in one thoughtful space.
          </p>

          {/* Primary CTA + Category Filter Chips */}
          <div className="mt-6 flex flex-col items-center gap-3.5 pointer-events-auto">
            <button
              type="button"
              onClick={onExploreBooks}
              className="group press-btn inline-flex items-center gap-2.5 h-[46px] px-6 rounded-full bg-[#141414] text-[#f4f1ea] text-[14px] font-medium tracking-[-0.01em] hover:bg-[#262626] whitespace-nowrap shadow-[0_6px_24px_rgba(20,20,20,0.14)]"
            >
              <span>Explore Books</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 -rotate-45 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                strokeWidth={2}
              />
            </button>

            <div
              className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2"
              role="group"
              aria-label="Filter books by genre"
            >
              {CATEGORIES.map((cat) => {
                const count = books.filter((b) => b.category === cat).length;
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onToggleCategory(cat)}
                    aria-pressed={active}
                    className={`press-btn inline-flex items-center gap-1.5 h-[30px] px-3 rounded-full text-[12px] font-medium border whitespace-nowrap ${
                      active
                        ? 'bg-[#141414] text-[#f4f1ea] border-[#141414]'
                        : 'bg-[#fbfaf6]/80 text-[#141414] border-[#141414]/10 hover:border-[#141414]/25'
                    }`}
                    style={{
                      backdropFilter: 'blur(8px)',
                    }}
                  >
                    <span>{cat}</span>
                    <span
                      className={`text-[11px] tabular-nums ${
                        active ? 'text-[#f4f1ea]/70' : 'text-[#86827a]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Left Interaction Hints (hidden <760px) */}
      <div className="bottom-hints hidden md:flex absolute bottom-5 left-7 z-30 items-center gap-3 text-[12px] text-[#86827a] transition-opacity duration-300 pointer-events-none">
        <span>Drag to throw · Scroll to spin · Click to open</span>
      </div>

      {/* Bottom Right Orbit/Grid Segmented Switch (centered on mobile) */}
      <div className="layout-switch-wrap absolute bottom-5 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:right-7 z-30 transition-opacity duration-300">
        <div
          className="inline-flex items-center p-1 rounded-full border border-[#141414]/10 shadow-sm"
          style={{
            backgroundColor: 'rgba(251, 250, 246, 0.88)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <button
            type="button"
            onClick={() => onToggleMode('orbit')}
            className={`press-btn px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors whitespace-nowrap ${
              mode === 'orbit'
                ? 'bg-[#141414] text-[#f4f1ea]'
                : 'text-[#86827a] hover:text-[#141414]'
            }`}
          >
            Orbit
          </button>
          <button
            type="button"
            onClick={() => onToggleMode('grid')}
            className={`press-btn px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors whitespace-nowrap ${
              mode === 'grid'
                ? 'bg-[#141414] text-[#f4f1ea]'
                : 'text-[#86827a] hover:text-[#141414]'
            }`}
          >
            Grid
          </button>
        </div>
      </div>
    </>
  );
};
