import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import { BookItem } from '../../data/books';
import { EDITORIAL_PHOTOS } from '../../data/editorialData';
import { BookCoverArt } from '../BookCoverArt';
import { SyncQueueItem, inspectCacheStatus } from '../../lib/offlineDb';
import { JournalMap } from '../../types/reading';
import {
  ClipMaskReveal,
  ClipTextLines,
  EDITORIAL_EASE,
  EditorialRule,
  ImageMaskReveal,
} from '../motion/EditorialMotion';

const BANNER_SPRING = {
  type: 'spring' as const,
  stiffness: 155,
  damping: 17,
  mass: 0.85,
};

const CONNECTION_WORDS = ['BUILD', 'CONNECTION', 'WITH', 'BOOKS'];

interface Section05OfflineProps {
  books: BookItem[];
  shelfIds: string[];
  journals: JournalMap;
  isOffline: boolean;
  simulatedOffline: boolean;
  onToggleSimulatedOffline: () => void;
  syncQueue: SyncQueueItem[];
  syncState: 'idle' | 'syncing' | 'error';
  lastSyncedAt: number | null;
  onLogOfflineProgress: () => void;
  onSyncNow: (forceError?: boolean) => void;
}

export const Section05Offline: React.FC<Section05OfflineProps> = ({
  books,
  shelfIds,
  journals,
  isOffline,
  simulatedOffline,
  onToggleSimulatedOffline,
  syncQueue,
  syncState,
  lastSyncedAt,
  onLogOfflineProgress,
  onSyncNow,
}) => {
  const [cacheInfo, setCacheInfo] = useState({ swActive: false, cachedAssets: 0 });
  const [scrollConnPhase, setScrollConnPhase] = useState<
    'online' | 'offline' | 'resynced'
  >('online');

  const sectionRef = useRef<HTMLElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion() ?? false;
  const bannerInView = useInView(bannerRef, { once: true, margin: '-8% 0px' });

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  // Subtle horizontal drift of the cached bookshelf composition as the user scrolls
  const shelfShiftX = useTransform(
    scrollYProgress,
    [0.12, 0.85],
    [reduceMotion ? 0 : 16, reduceMotion ? 0 : -16]
  );

  // Staggered vertical shelf book settle driven by scroll progress
  const bookY0 = useTransform(
    scrollYProgress,
    [0.08, 0.48],
    [reduceMotion ? 0 : 28, 0]
  );
  const bookY1 = useTransform(
    scrollYProgress,
    [0.11, 0.52],
    [reduceMotion ? 0 : 14, 0]
  );
  const bookY2 = useTransform(
    scrollYProgress,
    [0.14, 0.56],
    [reduceMotion ? 0 : 34, 0]
  );
  const bookY3 = useTransform(
    scrollYProgress,
    [0.17, 0.6],
    [reduceMotion ? 0 : 18, 0]
  );
  const bookOffsets = [bookY0, bookY1, bookY2, bookY3];

  // Animated synchronization SVG line draws as user moves through section
  const syncLineProgress = useTransform(
    scrollYProgress,
    [0.32, 0.72],
    [reduceMotion ? 1 : 0, 1]
  );

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (isOffline) return;
    if (latest < 0.36) setScrollConnPhase('online');
    else if (latest < 0.6) setScrollConnPhase('offline');
    else setScrollConnPhase('resynced');
  });

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const status = await inspectCacheStatus();
      if (active) setCacheInfo(status);
    };
    void refresh();
    const id = window.setInterval(refresh, 4000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [isOffline]);

  const cachedBooks =
    shelfIds.length > 0
      ? books.filter((b) => shelfIds.includes(b.id))
      : books.slice(0, 4);

  const memoryCount = Object.values(journals).filter(
    (j) => j.whySaved || j.privateNotes
  ).length;
  const quoteCount = Object.values(journals).reduce(
    (sum, j) => sum + (j.passages?.length || 0),
    0
  );

  const visualOffline = isOffline || scrollConnPhase === 'offline';
  const statusKey = isOffline
    ? 'real-offline'
    : scrollConnPhase === 'offline'
    ? 'scroll-offline'
    : scrollConnPhase === 'resynced'
    ? 'resynced'
    : 'online';

  return (
    <section
      id="offline"
      ref={sectionRef}
      className="relative bg-[#FFFFFF] text-[#292723] border-t border-[#E7E3DC] pt-10 pb-20 sm:pt-12 sm:pb-28 lg:pt-14 lg:pb-32"
    >
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        {/* Top Editorial Spring Statement: BUILD CONNECTION WITH BOOKS */}
        <div ref={bannerRef} className="pb-6 sm:pb-8">
          <div className="flex flex-wrap items-baseline gap-x-3 sm:gap-x-5 gap-y-1">
            {CONNECTION_WORDS.map((word, idx) => (
              <span
                key={word}
                className="inline-block overflow-hidden pb-[0.08em] -mb-[0.08em]"
              >
                <motion.span
                  initial={
                    reduceMotion
                      ? false
                      : { y: '115%', opacity: 0.001, scale: 0.94 }
                  }
                  animate={
                    reduceMotion || bannerInView
                      ? { y: '0%', opacity: 1, scale: 1 }
                      : { y: '115%', opacity: 0.001, scale: 0.94 }
                  }
                  whileHover={reduceMotion ? undefined : { y: -3 }}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { ...BANNER_SPRING, delay: idx * 0.075 }
                  }
                  className="inline-block font-serif-editorial font-bold uppercase tracking-[0.04em] text-[#292723] leading-[0.98] will-change-transform"
                  style={{ fontSize: 'clamp(28px, 3.8vw, 52px)' }}
                >
                  {word}
                </motion.span>
              </span>
            ))}
          </div>
          <EditorialRule className="mt-5 sm:mt-6" delay={0.2} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start pt-4">
          {/* Left: Editorial Framing + Calm Online/Offline/Sync Transition */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-8% 0px' }}
                transition={{ duration: 0.6, ease: EDITORIAL_EASE }}
                className="text-[11.5px] font-medium tracking-[0.16em] uppercase text-[#77736C] mb-3"
              >
                05 / YOUR LIBRARY, ANYWHERE
              </motion.div>

              <ClipTextLines
                lines={['Your reading life,', 'always within reach.']}
                className="font-serif-editorial font-semibold text-[#292723] leading-[1.02] tracking-[-0.025em]"
                style={{ fontSize: 'clamp(38px, 4.2vw, 58px)' }}
              />

              <motion.p
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-8% 0px' }}
                transition={{ duration: 0.75, delay: 0.16, ease: EDITORIAL_EASE }}
                className="mt-4 text-[15.5px] leading-[1.68] text-[#77736C]"
              >
                Your saved library and reading memories stay accessible, even
                when the connection doesn’t.
              </motion.p>
            </div>

            {/* Restrained Connectivity & Synchronization Interface */}
            <div className="border border-[#E7E3DC] bg-[#F7F5F0] p-6 space-y-5">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E7E3DC]">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full shrink-0 transition-colors duration-300 ${
                      visualOffline
                        ? 'bg-[#292723]'
                        : 'bg-[#9B9C82]'
                    }`}
                  />
                  {visualOffline ? (
                    <WifiOff className="w-4 h-4 text-[#292723] shrink-0" />
                  ) : (
                    <Wifi className="w-4 h-4 text-[#9B9C82] shrink-0" />
                  )}
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={statusKey}
                      initial={reduceMotion ? false : { opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -3 }}
                      transition={{
                        duration: reduceMotion ? 0 : 0.25,
                        ease: EDITORIAL_EASE,
                      }}
                      className="min-w-0"
                    >
                      <div className="text-[13.5px] font-semibold text-[#292723] truncate">
                        {isOffline
                          ? 'Offline Mode Active'
                          : scrollConnPhase === 'offline'
                          ? 'Offline Snapshot Preview'
                          : scrollConnPhase === 'resynced'
                          ? 'Connection Restored · Synchronized'
                          : 'Online · Synchronized'}
                      </div>
                      <div className="text-[11.5px] text-[#77736C] truncate">
                        {simulatedOffline
                          ? 'Simulated offline testing mode'
                          : typeof navigator !== 'undefined' && !navigator.onLine
                          ? 'Device offline detected'
                          : scrollConnPhase === 'offline'
                          ? 'Local IndexedDB preserves every saved volume'
                          : 'Live connection · IndexedDB synced'}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <button
                  type="button"
                  onClick={onToggleSimulatedOffline}
                  className={`press-btn px-3.5 py-1.5 text-[12px] font-medium border shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                    simulatedOffline
                      ? 'bg-[#292723] text-[#FFFFFF] border-[#292723]'
                      : 'bg-[#FFFFFF] text-[#292723] border-[#E7E3DC] hover:border-[#292723]'
                  }`}
                >
                  {simulatedOffline ? 'Reconnect' : 'Go Offline'}
                </button>
              </div>

              {/* Animated SVG synchronization timeline */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.11em] text-[#77736C]">
                  <span className={!visualOffline ? 'text-[#292723] font-medium' : ''}>
                    Online
                  </span>
                  <span className={visualOffline ? 'text-[#292723] font-medium' : ''}>
                    Offline
                  </span>
                  <span
                    className={
                      !isOffline && scrollConnPhase === 'resynced'
                        ? 'text-[#292723] font-medium'
                        : ''
                    }
                  >
                    Re-synced
                  </span>
                </div>
                <svg
                  viewBox="0 0 360 16"
                  className="w-full h-4 overflow-visible"
                  aria-hidden="true"
                >
                  <line
                    x1="6"
                    y1="8"
                    x2="354"
                    y2="8"
                    stroke="#E7E3DC"
                    strokeWidth="2"
                  />
                  <motion.line
                    x1="6"
                    y1="8"
                    x2="354"
                    y2="8"
                    stroke={isOffline ? '#77736C' : '#9B9C82'}
                    strokeWidth="2"
                    strokeLinecap="round"
                    style={isOffline ? undefined : { pathLength: syncLineProgress }}
                    animate={isOffline ? { pathLength: 0.5 } : undefined}
                    transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
                  />
                  <circle cx="6" cy="8" r="3.5" fill="#292723" />
                  <circle
                    cx="180"
                    cy="8"
                    r="3.5"
                    fill={visualOffline ? '#292723' : '#9B9C82'}
                  />
                  <circle
                    cx="354"
                    cy="8"
                    r="3.5"
                    fill={
                      !isOffline && scrollConnPhase === 'resynced'
                        ? '#9B9C82'
                        : '#E7E3DC'
                    }
                  />
                </svg>
              </div>

              {/* State Checklist with smooth transition */}
              <AnimatePresence mode="wait" initial={false}>
                <motion.ul
                  key={visualOffline ? 'list-offline' : 'list-online'}
                  initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{
                    duration: reduceMotion ? 0 : 0.25,
                    ease: EDITORIAL_EASE,
                  }}
                  className="space-y-2.5 text-[13.5px]"
                >
                  {!visualOffline ? (
                    <>
                      <li className="flex items-center gap-2.5 text-[#292723]">
                        <CheckCircle2 className="w-4 h-4 text-[#9B9C82] shrink-0" />
                        <span>Library metadata &amp; covers available</span>
                      </li>
                      <li className="flex items-center gap-2.5 text-[#292723]">
                        <CheckCircle2 className="w-4 h-4 text-[#9B9C82] shrink-0" />
                        <span>
                          Recent changes synchronized in IndexedDB (
                          {lastSyncedAt
                            ? new Date(lastSyncedAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'up to date'}
                          )
                        </span>
                      </li>
                      <li className="flex items-center gap-2.5 text-[#292723]">
                        <CheckCircle2 className="w-4 h-4 text-[#9B9C82] shrink-0" />
                        <span>Reading progress &amp; notes synced</span>
                      </li>
                    </>
                  ) : (
                    <>
                      <li className="flex items-center gap-2.5 text-[#292723]">
                        <CheckCircle2 className="w-4 h-4 text-[#292723] shrink-0" />
                        <span>Saved book collection accessible from IndexedDB</span>
                      </li>
                      <li className="flex items-center gap-2.5 text-[#292723]">
                        <CheckCircle2 className="w-4 h-4 text-[#292723] shrink-0" />
                        <span>
                          Cached personal notes ({memoryCount}) &amp; saved quotes
                          ({quoteCount}) readable
                        </span>
                      </li>
                      <li className="flex items-center gap-2.5 text-[#292723]">
                        <CheckCircle2 className="w-4 h-4 text-[#292723] shrink-0" />
                        <span>
                          Progress updates queue locally in IndexedDB without data
                          loss
                        </span>
                      </li>
                    </>
                  )}
                </motion.ul>
              </AnimatePresence>

              {/* Offline Queue Actions & Retry Feedback */}
              <div className="pt-4 border-t border-[#E7E3DC] space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onLogOfflineProgress}
                    className="press-btn px-3.5 py-2 border border-[#E7E3DC] bg-[#FFFFFF] text-[12.5px] font-medium text-[#292723] hover:border-[#292723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                  >
                    + Log 15 pages {isOffline ? '(queue offline)' : ''}
                  </button>

                  {syncQueue.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => onSyncNow(false)}
                        disabled={isOffline || syncState === 'syncing'}
                        className="press-btn inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#292723] text-[#FFFFFF] text-[12.5px] font-medium disabled:opacity-45 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            syncState === 'syncing' ? 'animate-spin' : ''
                          }`}
                        />
                        <span>
                          {syncState === 'syncing'
                            ? 'Synchronizing...'
                            : `Sync ${syncQueue.length} queued`}
                        </span>
                      </button>

                      {!isOffline && syncState !== 'error' && (
                        <button
                          type="button"
                          onClick={() => onSyncNow(true)}
                          className="px-3 py-2 text-[12px] text-[#77736C] hover:text-[#292723] underline underline-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                        >
                          Test retry
                        </button>
                      )}
                    </>
                  )}
                </div>

                {syncState === 'error' && (
                  <div className="flex items-center justify-between gap-3 p-3 bg-[#FFFFFF] border border-[#D9AAB3] text-[12.5px] text-[#292723]">
                    <span className="inline-flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-[#292723] shrink-0" />
                      Sync interrupted—your {syncQueue.length} queued updates
                      remain safely preserved in IndexedDB.
                    </span>
                    <button
                      type="button"
                      onClick={() => onSyncNow(false)}
                      className="px-3 py-1 bg-[#292723] text-[#FFFFFF] text-[11.5px] shrink-0"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {syncQueue.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <div className="text-[11px] uppercase tracking-[0.11em] text-[#77736C]">
                      Local IndexedDB Sync Queue ({syncQueue.length})
                    </div>
                    <ul className="divide-y divide-[#E7E3DC] border border-[#E7E3DC] bg-[#FFFFFF] max-h-[120px] overflow-y-auto clean-scroll">
                      {syncQueue.map((item) => (
                        <li
                          key={item.id}
                          className="px-3 py-1.5 flex items-center justify-between text-[12px]"
                        >
                          <span className="text-[#292723] truncate">
                            {item.label}
                          </span>
                          <span className="text-[#77736C] tabular-nums shrink-0 ml-2">
                            {item.status === 'failed' ? 'Retry ready' : 'Queued'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Honest Copyright & Storage Note */}
              <div className="pt-3 border-t border-[#E7E3DC] text-[12px] leading-relaxed text-[#77736C]">
                <strong className="font-medium text-[#292723]">
                  What stays available offline:
                </strong>{' '}
                Your saved book metadata, personal memories, saved passages and
                reading progress are stored in browser IndexedDB (Service
                Worker shell:{' '}
                {cacheInfo.swActive ? 'registered' : 'local fallback'}, cached
                assets: {cacheInfo.cachedAssets}). Copyrighted complete novels
                are never downloaded without publisher licensing.
              </div>
            </div>
          </div>

          {/* Right: Masked Library Interior + Scroll-Shifting Staggered Bookshelf */}
          <div className="lg:col-span-7 space-y-8 overflow-hidden">
            <ImageMaskReveal
              src={EDITORIAL_PHOTOS.libraryShelf}
              alt="Sunlit home library wooden bookshelf with clothbound hardcover books"
              direction="left"
              duration={1.05}
              className="aspect-[16/10] border border-[#E7E3DC] bg-[#F7F5F0]"
            />

            <div className="border-t border-[#E7E3DC] pt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3 mb-6">
                <div>
                  <h3 className="font-serif-editorial font-semibold text-[26px] text-[#292723]">
                    Cached Personal Shelf
                  </h3>
                  <p className="text-[13px] text-[#77736C]">
                    {shelfIds.length > 0
                      ? `${shelfIds.length} saved books mirrored in IndexedDB`
                      : 'Showing sample volumes cached for instant offline reading notes'}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[12px] text-[#77736C] tabular-nums">
                  <span>
                    {memoryCount} notes · {quoteCount} passages
                  </span>
                  <span
                    className={`px-2 py-0.5 border text-[10.5px] uppercase tracking-[0.1em] transition-colors ${
                      visualOffline
                        ? 'border-[#292723]/30 bg-[#F7F5F0] text-[#292723]'
                        : 'border-[#E7E3DC] bg-[#FFFFFF] text-[#77736C]'
                    }`}
                  >
                    {visualOffline ? 'Preserved offline' : 'Mirrored'}
                  </span>
                </div>
              </div>

              {/* Horizontal scroll drift + staggered clip-mask reveals for individual book covers */}
              <motion.div
                style={{ x: shelfShiftX }}
                className="grid grid-cols-2 sm:grid-cols-4 gap-5 pt-2 will-change-transform"
              >
                {cachedBooks.slice(0, 4).map((b, idx) => (
                  <motion.div
                    key={b.id}
                    style={{ y: bookOffsets[idx] }}
                    className="group space-y-2 will-change-transform"
                  >
                    <ClipMaskReveal
                      variant="up"
                      delay={0.07 + idx * 0.08}
                      duration={0.82}
                      className="aspect-[3/4] border border-[#E7E3DC] bg-[#F7F5F0] shadow-[0_10px_22px_rgba(41,39,35,0.08)]"
                    >
                      <div className="w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1 group-hover:scale-[1.03]">
                        <BookCoverArt book={b} size="full" />
                      </div>
                    </ClipMaskReveal>
                    <div className="font-serif-editorial font-medium text-[18px] leading-tight text-[#292723] truncate">
                      {b.title}
                    </div>
                    <div className="text-[11.5px] text-[#77736C] truncate">
                      {b.author} · {visualOffline ? 'Offline ready' : 'Cached locally'}
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
