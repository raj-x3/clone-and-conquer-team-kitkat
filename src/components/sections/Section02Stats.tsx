import React, { useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { JournalMap, ReadingGoalsState } from '../../types/reading';
import { getReadingStatesForUser } from '../../lib/readingStore';
import { SAMPLE_STATS } from '../../data/editorialData';
import {
  ClipTextLines,
  CountUpNumber,
  EDITORIAL_EASE,
  EditorialRule,
} from '../motion/EditorialMotion';

interface Section02StatsProps {
  journals: JournalMap;
  goals: ReadingGoalsState;
  currentUserId?: string;
}

type PeriodKey = 'monthly' | 'yearly' | 'all-time';

export const Section02Stats: React.FC<Section02StatsProps> = ({
  journals,
  goals,
  currentUserId,
}) => {
  const [period, setPeriod] = useState<PeriodKey>('yearly');
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);
  const [hoveredGenre, setHoveredGenre] = useState<number | null>(null);

  const sectionRef = useRef<HTMLElement>(null);
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const genresRef = useRef<HTMLDivElement>(null);
  const milestonesRef = useRef<HTMLDivElement>(null);

  const reduceMotion = useReducedMotion() ?? false;
  const barsInView = useInView(chartContainerRef, {
    once: true,
    margin: '-10% 0px',
  });
  const genresInView = useInView(genresRef, {
    once: true,
    margin: '-8% 0px',
  });
  const milestonesInView = useInView(milestonesRef, {
    once: true,
    margin: '-8% 0px',
  });

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  // Dedicated scroll progress for the reading activity graph so line drawing & months sync tightly
  const { scrollYProgress: chartScrollProgress } = useScroll({
    target: chartContainerRef,
    offset: ['start 88%', 'center 42%'],
  });

  const smoothChartScroll = useSpring(chartScrollProgress, {
    stiffness: 150,
    damping: 26,
    mass: 0.3,
  });

  // Stage A scale settle on central numerical composition
  const heroStatScale = useTransform(
    scrollYProgress,
    [0.05, 0.3],
    [reduceMotion ? 1 : 0.95, 1]
  );

  // Progressive SVG curve draw and area reveal controlled by scroll
  const pathDraw = useTransform(
    smoothChartScroll,
    [0.05, 0.92],
    [reduceMotion ? 1 : 0, 1]
  );
  const areaClipProgress = useTransform(
    smoothChartScroll,
    [0.12, 0.96],
    [
      reduceMotion ? 'inset(0% 0% 0% 0%)' : 'inset(0% 100% 0% 0%)',
      'inset(0% 0% 0% 0%)',
    ]
  );

  // Editorial bridge line connecting the graph to the milestone timeline below
  const connectorStemScale = useTransform(
    scrollYProgress,
    [0.44, 0.68],
    [reduceMotion ? 1 : 0, 1]
  );

  // Stage D handoff background transition toward Section 03 (#FFFFFF)
  const bgTransition = useTransform(
    scrollYProgress,
    [0.74, 0.96],
    ['#F7F5F0', '#FFFFFF']
  );
  const handoffOpacity = useTransform(
    scrollYProgress,
    [0.8, 0.97],
    [1, reduceMotion ? 1 : 0.72]
  );

  const stats = useMemo(() => {
    const base = SAMPLE_STATS[period];
    const userFinished = Object.values(journals).filter(
      (j) => j.status === 'Finished'
    ).length;

    // Incorporate real reader progress from readingStore without double-counting
    const readerStates = getReadingStatesForUser(currentUserId ?? '__guest__');
    const readerCompleted = readerStates.filter(
      (s) => s.status === 'Finished' || s.completedAt !== null
    ).length;
    const readerPagesNavigated = readerStates.reduce((sum, s) => {
      const furthestIdx = s.furthestDigitalPageIndex ?? 0;
      return sum + (furthestIdx > 0 ? furthestIdx + 1 : 0);
    }, 0);

    const extraPages = Math.max(0, goals.pagesLoggedThisWeek - 124) + readerPagesNavigated;
    const extraBooks =
      goals.booksFinishedExtra +
      Math.max(0, userFinished - 2) +
      readerCompleted;

    const completedMilestones = readerStates
      .filter((s) => (s.status === 'Finished' || s.completedAt !== null) && s.completedAt)
      .map((s) => ({
        title: `Completed ${s.bookId.replace(/-/g, ' ')}`,
        detail: `${s.totalDigitalPages} digital pages · ${s.progressPercentage}%`,
        date: new Date(s.completedAt!).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
      }));

    return {
      ...base,
      booksCompleted: base.booksCompleted + extraBooks,
      pagesRead: base.pagesRead + extraPages,
      milestones:
        completedMilestones.length > 0
          ? [...completedMilestones, ...base.milestones].slice(0, 5)
          : base.milestones,
    };
  }, [period, journals, goals.pagesLoggedThisWeek, goals.booksFinishedExtra, currentUserId]);

  const maxTimelinePages = Math.max(
    ...stats.timeline.map((t) => t.pages),
    1
  );

  // Build SVG smooth trend path + closed area coordinates over 1000 x 180 viewBox
  const svgPoints = useMemo(() => {
    const len = stats.timeline.length;
    return stats.timeline.map((pt, i) => {
      const x = len <= 1 ? 500 : (i / (len - 1)) * 920 + 40;
      const y = 160 - (pt.pages / maxTimelinePages) * 124;
      return { x, y, label: pt.label, pages: pt.pages, books: pt.books };
    });
  }, [stats.timeline, maxTimelinePages]);

  const { svgPathD, svgAreaD } = useMemo(() => {
    if (svgPoints.length === 0) return { svgPathD: '', svgAreaD: '' };
    if (svgPoints.length === 1) {
      const p = svgPoints[0];
      return {
        svgPathD: `M ${p.x} ${p.y}`,
        svgAreaD: `M ${p.x} 176 L ${p.x} ${p.y} L ${p.x} 176 Z`,
      };
    }
    let d = `M ${svgPoints[0].x} ${svgPoints[0].y}`;
    for (let i = 1; i < svgPoints.length; i++) {
      const prev = svgPoints[i - 1];
      const curr = svgPoints[i];
      const cx = (prev.x + curr.x) / 2;
      d += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    const first = svgPoints[0];
    const last = svgPoints[svgPoints.length - 1];
    return {
      svgPathD: d,
      svgAreaD: `${d} L ${last.x} 176 L ${first.x} 176 Z`,
    };
  }, [svgPoints]);

  return (
    <motion.section
      id="stats"
      ref={sectionRef}
      style={{ backgroundColor: reduceMotion ? '#F7F5F0' : bgTransition }}
      className="relative text-[#292723] border-t border-[#E7E3DC] py-24 sm:py-32 lg:py-36"
    >
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        {/* STAGE A — HEADING REVEAL */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-12">
          <div className="max-w-[700px]">
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-8% 0px' }}
              transition={{ duration: 0.6, ease: EDITORIAL_EASE }}
              className="text-[11.5px] font-medium tracking-[0.16em] uppercase text-[#77736C] mb-4"
            >
              02 / READING INSIGHTS
            </motion.div>

            <ClipTextLines
              lines={['Your reading,', 'in perspective.']}
              className="font-serif-editorial font-bold text-[#292723] leading-[0.98] tracking-[-0.03em]"
              style={{ fontSize: 'clamp(44px, 5.4vw, 80px)' }}
              delay={0.05}
              stagger={0.11}
            />

            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-8% 0px' }}
              transition={{ duration: 0.78, delay: 0.22, ease: EDITORIAL_EASE }}
              className="mt-5 text-[16px] leading-[1.68] text-[#77736C] max-w-[52ch]"
            >
              A clearer picture of what you read, how you read, and the patterns
              that make your reading life unique.
            </motion.p>
          </div>

          <div className="flex flex-col sm:items-end gap-2.5 shrink-0">
            <div
              className="inline-flex border border-[#E7E3DC] bg-[#FFFFFF] p-1"
              role="tablist"
              aria-label="Reading insights timeframe"
            >
              {(
                [
                  { id: 'monthly', label: 'Monthly' },
                  { id: 'yearly', label: 'Yearly' },
                  { id: 'all-time', label: 'All-time' },
                ] as const
              ).map((item) => {
                const active = period === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setPeriod(item.id);
                      setHoveredBar(null);
                    }}
                    className={`relative px-4 py-2 text-[12.5px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                      active
                        ? 'text-[#FFFFFF]'
                        : 'text-[#77736C] hover:text-[#292723]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="s02-period-pill"
                        className="absolute inset-0 bg-[#292723]"
                        transition={{
                          duration: reduceMotion ? 0 : 0.36,
                          ease: EDITORIAL_EASE,
                        }}
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <span className="text-[11.5px] text-[#77736C]">
              Sample reading archive ({stats.label}) · live with your logged pages
            </span>
          </div>
        </div>

        <EditorialRule delay={0.12} />

        {/* STAGE B — LARGE CENTRAL STATISTICAL FIGURE & COORDINATED SUPPORTING METRICS */}
        <motion.div
          style={{ scale: heroStatScale }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 py-12 lg:py-16 items-end will-change-transform"
        >
          {/* Large Central Stat */}
          <div className="lg:col-span-6 lg:pr-10 lg:border-r lg:border-[#E7E3DC]">
            <div className="text-[11.5px] uppercase tracking-[0.14em] text-[#77736C]">
              Total Pages Read ·{' '}
              {period === 'monthly'
                ? 'This Month'
                : period === 'yearly'
                ? '2026 Year'
                : 'Archive'}
            </div>
            <div
              className="font-serif-editorial font-semibold text-[#292723] leading-[0.92] mt-3 tracking-[-0.03em]"
              style={{ fontSize: 'clamp(64px, 7.8vw, 118px)' }}
            >
              <CountUpNumber value={stats.pagesRead} durationMs={1100} />
            </div>
            <p className="mt-3 text-[13.5px] text-[#77736C]">
              Measured across finished hardcovers, paperbacks, and weekly logs.
            </p>
          </div>

          {/* Aligned Supporting Figures revealed in coordinated sequence */}
          <div className="lg:col-span-6 grid grid-cols-3 gap-6 sm:gap-8">
            {[
              {
                label: 'Books Finished',
                val: stats.booksCompleted,
                suffix: '',
                sub: 'Indexed volumes',
              },
              {
                label: 'Reading Days',
                val: stats.readingDays,
                suffix: '',
                sub: 'Active sessions',
              },
              {
                label: 'Current Streak',
                val: stats.currentStreak,
                suffix: 'd',
                sub: 'Consecutive days',
              },
            ].map((m, i) => (
              <motion.div
                key={m.label}
                initial={
                  reduceMotion ? false : { opacity: 0, y: 18, clipPath: 'inset(0 0 18% 0)' }
                }
                whileInView={{
                  opacity: 1,
                  y: 0,
                  clipPath: 'inset(0 0 0% 0)',
                }}
                viewport={{ once: true, margin: '-8% 0px' }}
                transition={{
                  duration: 0.72,
                  delay: 0.1 + i * 0.11,
                  ease: EDITORIAL_EASE,
                }}
                className="relative pl-0 sm:pl-4 first:pl-0"
              >
                {i > 0 && (
                  <motion.span
                    aria-hidden="true"
                    initial={reduceMotion ? false : { scaleY: 0 }}
                    whileInView={{ scaleY: 1 }}
                    viewport={{ once: true }}
                    transition={{
                      duration: 0.6,
                      delay: 0.16 + i * 0.1,
                      ease: EDITORIAL_EASE,
                    }}
                    className="hidden sm:block absolute left-0 top-1 bottom-1 w-px bg-[#E7E3DC] origin-top"
                  />
                )}
                <div className="text-[11px] uppercase tracking-[0.12em] text-[#77736C]">
                  {m.label}
                </div>
                <div
                  className="font-serif-editorial font-semibold text-[#292723] leading-none mt-2.5"
                  style={{ fontSize: 'clamp(36px, 4vw, 56px)' }}
                >
                  <CountUpNumber value={m.val} suffix={m.suffix} durationMs={980} />
                </div>
                <div className="text-[12px] text-[#77736C] mt-2">{m.sub}</div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        <EditorialRule delay={0.16} />

        {/* STAGE C — READING GRAPH WITH SCROLL-SCRUBBED SVG STROKE & PROGRESSIVE MONTHS */}
        <div className="pt-12 lg:pt-16">
          <div ref={chartContainerRef}>
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 mb-6">
              <div>
                <h3 className="font-serif-editorial font-semibold text-[30px] text-[#292723] leading-tight">
                  Reading Activity Over Time
                </h3>
                <p className="text-[13.5px] text-[#77736C] mt-1">
                  Hover, focus, or tap any period column to inspect exact page
                  volume and completed titles
                </p>
              </div>
              <div className="min-h-[40px] flex items-center sm:justify-end">
                <AnimatePresence mode="wait">
                  {hoveredBar !== null && stats.timeline[hoveredBar] ? (
                    <motion.div
                      key={`${period}-${hoveredBar}`}
                      initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{
                        duration: reduceMotion ? 0 : 0.22,
                        ease: EDITORIAL_EASE,
                      }}
                      className="text-left sm:text-right tabular-nums"
                    >
                      <span className="text-[14px] font-semibold text-[#292723]">
                        {stats.timeline[hoveredBar].label} —{' '}
                        {stats.timeline[hoveredBar].pages.toLocaleString()} pages
                      </span>
                      <span className="block text-[12px] text-[#77736C]">
                        {stats.timeline[hoveredBar].books}{' '}
                        {stats.timeline[hoveredBar].books === 1
                          ? 'book'
                          : 'books'}{' '}
                        finished
                      </span>
                    </motion.div>
                  ) : (
                    <motion.span
                      key="hint"
                      initial={reduceMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={reduceMotion ? undefined : { opacity: 0 }}
                      className="text-[12px] text-[#77736C] tabular-nums"
                    >
                      Peak:{' '}
                      <strong className="font-medium text-[#292723]">
                        {maxTimelinePages.toLocaleString()} pages
                      </strong>
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="relative bg-[#FFFFFF] border border-[#E7E3DC] p-6 sm:p-10">
              {/* Progressive SVG Trend Overlay + Area Sweep */}
              <div className="relative h-[235px]">
                <svg
                  key={`svg-${period}`}
                  viewBox="0 0 1000 180"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full pointer-events-none z-10 overflow-visible"
                >
                  <defs>
                    <linearGradient
                      id="reading-area-grad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#9B9C82" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#9B9C82" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  <motion.path
                    d={svgAreaD}
                    fill="url(#reading-area-grad)"
                    style={{ clipPath: areaClipProgress }}
                  />

                  <motion.path
                    d={svgPathD}
                    fill="none"
                    stroke="#292723"
                    strokeWidth="1.85"
                    strokeLinecap="round"
                    initial={reduceMotion ? false : { pathLength: 0 }}
                    style={{ pathLength: pathDraw }}
                  />

                  {hoveredBar !== null && svgPoints[hoveredBar] && (
                    <line
                      x1={svgPoints[hoveredBar].x}
                      y1={svgPoints[hoveredBar].y}
                      x2={svgPoints[hoveredBar].x}
                      y2={176}
                      stroke="#292723"
                      strokeOpacity="0.3"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                  )}

                  {svgPoints.map((pt, i) => {
                    const isActive = hoveredBar === i;
                    return (
                      <motion.circle
                        key={`${period}-${pt.label}-${i}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 5.5 : 3.2}
                        fill={isActive ? '#292723' : '#FFFFFF'}
                        stroke="#292723"
                        strokeWidth={isActive ? 2 : 1.5}
                        initial={
                          reduceMotion ? false : { scale: 0, opacity: 0 }
                        }
                        animate={
                          reduceMotion || barsInView
                            ? { scale: 1, opacity: 1 }
                            : undefined
                        }
                        transition={{
                          duration: 0.45,
                          delay: 0.16 + i * 0.04,
                          ease: EDITORIAL_EASE,
                        }}
                      />
                    );
                  })}
                </svg>

                {/* Baseline Growing Columns */}
                <div className="h-full flex items-end gap-2 sm:gap-4 border-b border-[#E7E3DC] pb-2">
                  {stats.timeline.map((pt, idx) => {
                    const pct = Math.max(
                      12,
                      (pt.pages / maxTimelinePages) * 100
                    );
                    const isHovered = hoveredBar === idx;
                    return (
                      <button
                        key={`${period}-${pt.label}`}
                        type="button"
                        onMouseEnter={() => setHoveredBar(idx)}
                        onMouseLeave={() => setHoveredBar(null)}
                        onFocus={() => setHoveredBar(idx)}
                        onBlur={() => setHoveredBar(null)}
                        onClick={() =>
                          setHoveredBar((prev) => (prev === idx ? null : idx))
                        }
                        aria-label={`${pt.label}: ${pt.pages} pages, ${pt.books} books`}
                        className="relative flex-1 h-full flex flex-col justify-end items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                      >
                        <AnimatePresence>
                          {isHovered && (
                            <motion.div
                              initial={
                                reduceMotion
                                  ? false
                                  : { opacity: 0, y: 6, scale: 0.96 }
                              }
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={
                                reduceMotion
                                  ? undefined
                                  : { opacity: 0, y: 4, scale: 0.96 }
                              }
                              transition={{
                                duration: reduceMotion ? 0 : 0.2,
                                ease: EDITORIAL_EASE,
                              }}
                              className="absolute -top-10 left-1/2 -translate-x-1/2 px-2.5 py-1.5 bg-[#292723] text-[#FFFFFF] text-[11px] whitespace-nowrap tabular-nums z-20 pointer-events-none shadow-md"
                            >
                              <span className="font-semibold">{pt.label}</span>
                              <span className="mx-1.5 opacity-55">·</span>
                              <span>{pt.pages}p</span>
                              <span className="mx-1.5 opacity-55">·</span>
                              <span>{pt.books}b</span>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        <motion.div
                          key={`${period}-col-${pt.label}`}
                          initial={reduceMotion ? false : { scaleY: 0 }}
                          animate={
                            reduceMotion || barsInView
                              ? { scaleY: 1 }
                              : { scaleY: 0 }
                          }
                          transition={{
                            duration: reduceMotion ? 0 : 0.72,
                            delay: reduceMotion ? 0 : 0.05 + idx * 0.04,
                            ease: EDITORIAL_EASE,
                          }}
                          className="w-full origin-bottom transition-colors duration-200 will-change-transform"
                          style={{
                            height: `${pct}%`,
                            backgroundColor: isHovered
                              ? 'rgba(41, 39, 35, 0.24)'
                              : idx % 3 === 0
                              ? 'rgba(155, 156, 130, 0.36)'
                              : 'rgba(216, 204, 187, 0.45)',
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Progressive Month / Period Labels */}
              <div className="flex items-center gap-2 sm:gap-4 pt-3">
                {stats.timeline.map((pt, idx) => (
                  <motion.div
                    key={`${period}-lbl-${pt.label}`}
                    initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                    animate={
                      reduceMotion || barsInView
                        ? { opacity: 1, y: 0 }
                        : undefined
                    }
                    transition={{
                      duration: 0.45,
                      delay: 0.14 + idx * 0.035,
                      ease: EDITORIAL_EASE,
                    }}
                    className={`flex-1 text-center text-[11px] tabular-nums transition-colors ${
                      hoveredBar === idx
                        ? 'text-[#292723] font-semibold'
                        : 'text-[#77736C]'
                    }`}
                  >
                    {pt.label}
                  </motion.div>
                ))}
              </div>
            </div>
          </div>

          {/* Editorial Bridge between Chart and Timeline/Distribution */}
          <div className="flex items-center gap-4 my-8 sm:my-10">
            <motion.div
              className="h-px flex-1 bg-[#E7E3DC] origin-left will-change-transform"
              style={{ scaleX: connectorStemScale }}
            />
            <span className="text-[10.5px] uppercase tracking-[0.16em] text-[#77736C] shrink-0">
              Distribution &amp; Timeline
            </span>
            <motion.div
              className="h-px flex-1 bg-[#E7E3DC] origin-right will-change-transform"
              style={{ scaleX: connectorStemScale }}
            />
          </div>

          {/* Genre Distribution, Pace Balance & Scroll-Revealed Milestones Ledger */}
          <motion.div
            ref={genresRef}
            style={{ opacity: handoffOpacity }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start"
          >
            {/* Genre Distribution */}
            <div className="lg:col-span-5 space-y-5">
              <h3 className="font-serif-editorial font-semibold text-[26px] text-[#292723]">
                Genre Distribution
              </h3>
              <div className="space-y-4">
                {stats.genres.map((g, idx) => {
                  const active = hoveredGenre === idx;
                  const barColor =
                    idx === 0
                      ? '#292723'
                      : idx === 1
                      ? '#9B9C82'
                      : idx === 2
                      ? '#D9AAB3'
                      : '#D8CCBB';
                  return (
                    <div
                      key={`${period}-${g.name}`}
                      onMouseEnter={() => setHoveredGenre(idx)}
                      onMouseLeave={() => setHoveredGenre(null)}
                      className="group"
                    >
                      <div className="flex items-baseline justify-between text-[13px] mb-1.5">
                        <span className="font-medium text-[#292723] transition-colors">
                          {g.name}
                        </span>
                        <span className="text-[#77736C] tabular-nums">
                          {g.share}% · {g.books}{' '}
                          {g.books === 1 ? 'book' : 'books'}
                        </span>
                      </div>
                      <div className="h-[6px] w-full bg-[#E7E3DC] overflow-hidden">
                        <motion.div
                          initial={reduceMotion ? false : { scaleX: 0 }}
                          animate={
                            reduceMotion || genresInView
                              ? { scaleX: 1 }
                              : { scaleX: 0 }
                          }
                          transition={{
                            duration: reduceMotion ? 0 : 0.85,
                            delay: reduceMotion ? 0 : 0.08 + idx * 0.09,
                            ease: EDITORIAL_EASE,
                          }}
                          className="h-full origin-left will-change-transform transition-opacity duration-200"
                          style={{
                            width: `${g.share}%`,
                            backgroundColor: barColor,
                            opacity: hoveredGenre !== null && !active ? 0.52 : 1,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pace Rhythm Bar — Segmented GPU Scale Animation */}
              <div className="pt-5 border-t border-[#E7E3DC]">
                <div className="flex items-baseline justify-between mb-2.5 text-[12.5px]">
                  <span className="font-medium text-[#292723]">
                    Reading Pace Balance
                  </span>
                  <span className="text-[#77736C] tabular-nums">
                    Slow {stats.paceBreakdown.slow}% · Med{' '}
                    {stats.paceBreakdown.medium}% · Fast{' '}
                    {stats.paceBreakdown.fast}%
                  </span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden border border-[#E7E3DC] bg-[#F7F5F0]">
                  {[
                    {
                      key: 'slow',
                      pct: stats.paceBreakdown.slow,
                      color: '#292723',
                      delay: 0.14,
                    },
                    {
                      key: 'medium',
                      pct: stats.paceBreakdown.medium,
                      color: '#9B9C82',
                      delay: 0.24,
                    },
                    {
                      key: 'fast',
                      pct: stats.paceBreakdown.fast,
                      color: '#D9AAB3',
                      delay: 0.34,
                    },
                  ].map((seg) => (
                    <motion.div
                      key={`${period}-${seg.key}`}
                      initial={reduceMotion ? false : { scaleX: 0 }}
                      animate={
                        reduceMotion || genresInView
                          ? { scaleX: 1 }
                          : { scaleX: 0 }
                      }
                      transition={{
                        duration: reduceMotion ? 0 : 0.72,
                        delay: reduceMotion ? 0 : seg.delay,
                        ease: EDITORIAL_EASE,
                      }}
                      className="h-full origin-left will-change-transform"
                      style={{
                        width: `${seg.pct}%`,
                        backgroundColor: seg.color,
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Progressive Reading Milestones Timeline */}
            <div ref={milestonesRef} className="lg:col-span-7">
              <h3 className="font-serif-editorial font-semibold text-[26px] text-[#292723] mb-4">
                Reading Milestones
              </h3>
              <div className="relative pl-6 border-y border-[#E7E3DC]">
                {/* Vertical timeline spine drawing downward */}
                <motion.div
                  aria-hidden="true"
                  initial={reduceMotion ? false : { scaleY: 0 }}
                  animate={
                    reduceMotion || milestonesInView
                      ? { scaleY: 1 }
                      : { scaleY: 0 }
                  }
                  transition={{
                    duration: reduceMotion ? 0 : 0.9,
                    ease: EDITORIAL_EASE,
                  }}
                  className="absolute left-2 top-4 bottom-4 w-px bg-[#9B9C82] origin-top"
                />

                <div className="divide-y divide-[#E7E3DC]">
                  {stats.milestones.map((m, i) => (
                    <motion.div
                      key={`${period}-${m.title}`}
                      initial={
                        reduceMotion
                          ? false
                          : { opacity: 0, x: -12 }
                      }
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true, margin: '-5% 0px' }}
                      transition={{
                        duration: 0.65,
                        delay: 0.08 + i * 0.11,
                        ease: EDITORIAL_EASE,
                      }}
                      className="relative py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4"
                    >
                      <motion.span
                        aria-hidden="true"
                        initial={reduceMotion ? false : { scale: 0 }}
                        whileInView={{ scale: 1 }}
                        viewport={{ once: true }}
                        transition={{
                          duration: 0.35,
                          delay: 0.14 + i * 0.11,
                          ease: EDITORIAL_EASE,
                        }}
                        className="absolute -left-[19px] top-6 w-2 h-2 rounded-full bg-[#292723] ring-4 ring-[#F7F5F0]"
                      />
                      <div>
                        <span className="text-[14.5px] font-medium text-[#292723]">
                          {m.title}
                        </span>
                        <span className="block sm:inline sm:ml-3 text-[13px] text-[#77736C]">
                          {m.detail}
                        </span>
                      </div>
                      <span className="text-[12px] text-[#77736C] tabular-nums shrink-0">
                        {m.date}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </motion.section>
  );
};
