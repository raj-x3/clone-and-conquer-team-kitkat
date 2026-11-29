import React, { useEffect, useState } from 'react';
import { ArrowUp, Bookmark } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';

interface StickySubNavProps {
  shelfCount: number;
  isOffline: boolean;
  isSignedIn: boolean;
  userName?: string;
  onJumpToHeroShelf: () => void;
  onNavigate: (to: string) => void;
}

const NAV_LINKS = [
  { id: 'discover', href: '#discover', label: 'Discover' },
  { id: 'stats', href: '#stats', label: 'Insights' },
  { id: 'memories', href: '#memories', label: 'Memory' },
  { id: 'quotes', href: '#quotes', label: 'Passages' },
  { id: 'offline', href: '#offline', label: 'Offline' },
  { id: 'community', href: '#community', label: 'Together' },
  { id: 'goals', href: '#goals', label: 'Journey' },
  { id: 'faq', href: '#faq', label: 'FAQ' },
];

export const StickySubNav: React.FC<StickySubNavProps> = ({
  shelfCount,
  isOffline,
  isSignedIn,
  userName,
  onJumpToHeroShelf,
  onNavigate,
}) => {
  const [visible, setVisible] = useState(false);
  const [activeId, setActiveId] = useState<string>('discover');
  const reduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    mass: 0.25,
  });

  useEffect(() => {
    let rafPending = 0;

    const update = () => {
      rafPending = 0;
      const threshold = window.innerHeight * 0.72;
      setVisible(window.scrollY > threshold);

      const mid = window.scrollY + window.innerHeight * 0.35;
      for (let i = NAV_LINKS.length - 1; i >= 0; i--) {
        const el = document.getElementById(NAV_LINKS[i].id);
        if (el && el.offsetTop <= mid) {
          setActiveId(NAV_LINKS[i].id);
          break;
        }
      }
    };

    const onScroll = () => {
      if (rafPending) return;
      rafPending = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafPending) window.cancelAnimationFrame(rafPending);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <nav
      aria-label="Editorial sections"
      className={`fixed top-0 inset-x-0 z-50 border-b border-[#E7E3DC] transition-all duration-300 ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 -translate-y-3 pointer-events-none'
      }`}
      style={{
        backgroundColor: 'rgba(255, 255, 255, 0.92)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
      }}
    >
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8 h-14 flex items-center justify-between gap-6">
        <a
          href="#hero-stage"
          className="font-serif-editorial text-[22px] font-semibold tracking-[-0.02em] text-[#292723] whitespace-nowrap shrink-0 flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
        >
          <span>Folio Room</span>
          <ArrowUp className="w-3.5 h-3.5 text-[#77736C]" />
        </a>

        <div className="hidden xl:flex items-center gap-5 text-[13px]">
          {NAV_LINKS.map((link) => {
            const isActive = activeId === link.id;
            return (
              <a
                key={link.href}
                href={link.href}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                  isActive
                    ? 'text-[#292723] font-medium'
                    : 'text-[#77736C] hover:text-[#292723]'
                }`}
              >
                {link.label}
                {isActive && (
                  <motion.span
                    layoutId="subnav-active-underline"
                    className="absolute inset-x-0 -bottom-[1px] h-[1.5px] bg-[#292723]"
                    transition={{ duration: reduceMotion ? 0 : 0.35, ease: [0.16, 1, 0.3, 1] }}
                  />
                )}
              </a>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {isOffline && (
            <span className="hidden sm:inline-block text-[11.5px] font-medium text-[#77736C] border border-[#E7E3DC] bg-[#F7F5F0] px-2.5 py-1 whitespace-nowrap">
              Offline mode
            </span>
          )}
          <a
            href="/explore"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/explore');
            }}
            className="hidden sm:inline-flex items-center px-3 py-1.5 text-[12.5px] font-medium text-[#292723] hover:underline underline-offset-4 whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
          >
            Explore
          </a>
          <button
            type="button"
            onClick={isSignedIn ? () => onNavigate('/library') : onJumpToHeroShelf}
            className="press-btn inline-flex items-center gap-2 px-3.5 py-1.5 border border-[#E7E3DC] bg-[#F7F5F0] hover:border-[#292723] text-[12.5px] font-medium text-[#292723] whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
          >
            <Bookmark className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>{isSignedIn ? 'My Library' : 'My Shelf'}</span>
            <span className="tabular-nums text-[#77736C]">({shelfCount})</span>
          </button>
          {!isSignedIn ? (
            <a
              href="/signin"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/signin');
              }}
              className="press-btn inline-flex items-center px-3.5 py-1.5 bg-[#292723] text-[#FFFFFF] hover:bg-[#3c3b36] text-[12.5px] font-medium whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
            >
              Sign In
            </a>
          ) : (
            <span className="hidden md:inline-block text-[12px] text-[#77736C] whitespace-nowrap max-w-[110px] truncate">
              {userName}
            </span>
          )}
        </div>
      </div>

      {/* Scroll-progress hairline connected directly to reading depth */}
      <motion.div
        aria-hidden="true"
        className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-[#292723]/75 origin-left"
        style={{
          scaleX: reduceMotion ? 1 : smoothProgress,
        }}
      />
    </nav>
  );
};
