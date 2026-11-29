import React, { useRef } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { BookItem } from '../../data/books';
import { SAMPLE_CHALLENGES } from '../../data/editorialData';
import { BookCoverArt } from '../BookCoverArt';
import { ReadingGoalsState } from '../../types/reading';
import {
  ClipMaskReveal,
  ClipTextLines,
  CountUpNumber,
  EDITORIAL_EASE,
  EditorialRule,
} from '../motion/EditorialMotion';

interface Section07GoalsProps {
  books: BookItem[];
  goals: ReadingGoalsState;
  onUpdateGoals: (
    updater: (prev: ReadingGoalsState) => ReadingGoalsState
  ) => void;
  onShowToast: (msg: string) => void;
}

export const Section07Goals: React.FC<Section07GoalsProps> = ({
  books,
  goals,
  onUpdateGoals,
  onShowToast,
}) => {
  const sectionRef = useRef<HTMLElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion() ?? false;
  const timelineInView = useInView(timelineRef, {
    once: true,
    margin: '-10% 0px',
  });

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 25,
    mass: 0.35,
  });

  const annualCompleted = 19 + goals.booksFinishedExtra;
  const annualFraction = Math.min(
    1,
    Math.max(0.08, annualCompleted / Math.max(1, goals.annualTarget))
  );
  const annualPct = Math.min(
    100,
    Math.round((annualCompleted / Math.max(1, goals.annualTarget)) * 100)
  );
  const monthlyCompleted = Math.min(
    goals.monthlyTarget,
    2 + goals.booksFinishedExtra
  );
  const weeklyPct = Math.min(
    100,
    Math.round(
      (goals.pagesLoggedThisWeek / Math.max(1, goals.weeklyPagesTarget)) * 100
    )
  );

  // Scroll-scrubbed progress line scaled up to actual annual completion fraction
  const scrollProgressFactor = useTransform(
    smoothScroll,
    [0.08, 0.54],
    [reduceMotion ? 1 : 0, 1]
  );
  const svgJourneyLength = useTransform(
    scrollProgressFactor,
    (v) => v * annualFraction
  );
  const journeyTrackReveal = useTransform(
    smoothScroll,
    [0.05, 0.36],
    [reduceMotion ? 1 : 0, 1]
  );

  const upNextBooks = goals.upNextIds
    .map((id) => books.find((b) => b.id === id))
    .filter((b): b is BookItem => Boolean(b));

  const availableForQueue = books.filter(
    (b) => !goals.upNextIds.includes(b.id)
  );

  const moveQueueItem = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= goals.upNextIds.length) return;
    onUpdateGoals((prev) => {
      const copy = [...prev.upNextIds];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return { ...prev, upNextIds: copy };
    });
  };

  const toggleChallenge = (challengeId: string, title: string) => {
    const joined = goals.joinedChallengeIds.includes(challengeId);
    onUpdateGoals((prev) => ({
      ...prev,
      joinedChallengeIds: joined
        ? prev.joinedChallengeIds.filter((x) => x !== challengeId)
        : [...prev.joinedChallengeIds, challengeId],
    }));
    onShowToast(joined ? `Left "${title}".` : `Joined "${title}".`);
  };

  const incrementChallenge = (
    challengeId: string,
    target: number,
    title: string
  ) => {
    const current = goals.challengeProgress[challengeId] || 0;
    const nextVal = Math.min(target, current + 1);
    onUpdateGoals((prev) => ({
      ...prev,
      challengeProgress: {
        ...prev.challengeProgress,
        [challengeId]: nextVal,
      },
    }));
    if (nextVal >= target) {
      onShowToast(`Milestone reached: "${title}" completed.`);
    } else {
      onShowToast(`Progress updated for "${title}".`);
    }
  };

  const milestoneStops = [
    { fraction: 0.25, label: 'Spring Quarter', xPos: 125, book: books[0] },
    { fraction: 0.5, label: 'Mid-Year Turn', xPos: 375, book: books[2] },
    { fraction: 0.75, label: 'Autumn Shelf', xPos: 625, book: books[3] },
    { fraction: 1, label: 'Annual Goal', xPos: 875, book: books[8] },
  ];

  return (
    <section
      id="goals"
      ref={sectionRef}
      className="relative bg-[#FFFFFF] text-[#292723] border-t border-[#E7E3DC] py-24 sm:py-32 lg:py-36"
    >
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        {/* Header */}
        <div className="max-w-[680px] pb-10">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-8% 0px' }}
            transition={{ duration: 0.6, ease: EDITORIAL_EASE }}
            className="text-[11.5px] font-medium tracking-[0.16em] uppercase text-[#77736C] mb-3"
          >
            07 / YOUR READING JOURNEY
          </motion.div>

          <ClipTextLines
            lines={['Make room for', 'one more story.']}
            className="font-serif-editorial font-semibold text-[#292723] leading-[1.02] tracking-[-0.025em]"
            style={{ fontSize: 'clamp(38px, 4.4vw, 62px)' }}
          />

          <motion.p
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-8% 0px' }}
            transition={{ duration: 0.75, delay: 0.16, ease: EDITORIAL_EASE }}
            className="mt-4 text-[15.5px] leading-[1.68] text-[#77736C] max-w-[50ch]"
          >
            Small reading moments, meaningful milestones and the stories you
            make time for.
          </motion.p>
        </div>

        <EditorialRule />

        {/* Long Editorial Progress Journey with Scroll-Drawn SVG Timeline & Milestone Covers */}
        <div className="py-12 border-b border-[#E7E3DC] space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7">
              <span className="text-[11px] uppercase tracking-[0.12em] text-[#77736C]">
                2026 Reading Journey · Sample Progress &amp; Targets
              </span>
              <div className="font-serif-editorial font-semibold text-[48px] sm:text-[62px] leading-none text-[#292723] mt-2 tabular-nums">
                <CountUpNumber value={annualCompleted} />{' '}
                <span className="text-[26px] font-normal text-[#77736C]">
                  / {goals.annualTarget} books ({annualPct}%)
                </span>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateGoals((prev) => ({
                      ...prev,
                      booksFinishedExtra: prev.booksFinishedExtra + 1,
                    }))
                  }
                  className="press-btn px-4 py-2 bg-[#292723] text-[#FFFFFF] text-[12.5px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] focus-visible:ring-offset-2"
                >
                  + Log finished book
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateGoals((prev) => ({
                      ...prev,
                      pagesLoggedThisWeek: prev.pagesLoggedThisWeek + 15,
                    }))
                  }
                  className="press-btn px-4 py-2 border border-[#E7E3DC] bg-[#F7F5F0] text-[12.5px] font-medium text-[#292723] hover:border-[#292723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                >
                  +15 pages today
                </button>
              </div>
            </div>

            {/* Editable Annual / Monthly / Weekly Targets */}
            <div className="lg:col-span-5 grid grid-cols-3 gap-4 border-t lg:border-t-0 lg:border-l border-[#E7E3DC] pt-6 lg:pt-0 lg:pl-8">
              <div>
                <label
                  htmlFor="goal-annual"
                  className="block text-[11px] uppercase tracking-[0.11em] text-[#77736C] mb-1.5"
                >
                  Annual
                </label>
                <input
                  id="goal-annual"
                  type="number"
                  min={1}
                  max={200}
                  value={goals.annualTarget}
                  onChange={(e) =>
                    onUpdateGoals((prev) => ({
                      ...prev,
                      annualTarget: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="w-full border border-[#E7E3DC] bg-[#F7F5F0] px-3 py-2 font-serif-editorial text-[26px] text-[#292723] tabular-nums focus:outline-none focus:border-[#292723]"
                />
                <span className="block text-[11px] text-[#77736C] mt-1 tabular-nums">
                  {annualPct}% reached
                </span>
              </div>

              <div>
                <label
                  htmlFor="goal-monthly"
                  className="block text-[11px] uppercase tracking-[0.11em] text-[#77736C] mb-1.5"
                >
                  Monthly
                </label>
                <input
                  id="goal-monthly"
                  type="number"
                  min={1}
                  max={30}
                  value={goals.monthlyTarget}
                  onChange={(e) =>
                    onUpdateGoals((prev) => ({
                      ...prev,
                      monthlyTarget: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="w-full border border-[#E7E3DC] bg-[#F7F5F0] px-3 py-2 font-serif-editorial text-[26px] text-[#292723] tabular-nums focus:outline-none focus:border-[#292723]"
                />
                <span className="block text-[11px] text-[#77736C] mt-1 tabular-nums">
                  {monthlyCompleted} this month
                </span>
              </div>

              <div>
                <label
                  htmlFor="goal-weekly"
                  className="block text-[11px] uppercase tracking-[0.11em] text-[#77736C] mb-1.5"
                >
                  Weekly pp.
                </label>
                <input
                  id="goal-weekly"
                  type="number"
                  min={10}
                  max={2000}
                  step={10}
                  value={goals.weeklyPagesTarget}
                  onChange={(e) =>
                    onUpdateGoals((prev) => ({
                      ...prev,
                      weeklyPagesTarget: Math.max(
                        10,
                        Number(e.target.value) || 10
                      ),
                    }))
                  }
                  className="w-full border border-[#E7E3DC] bg-[#F7F5F0] px-3 py-2 font-serif-editorial text-[26px] text-[#292723] tabular-nums focus:outline-none focus:border-[#292723]"
                />
                <span className="block text-[11px] text-[#77736C] mt-1 tabular-nums">
                  {goals.pagesLoggedThisWeek}p ({weeklyPct}%)
                </span>
              </div>
            </div>
          </div>

          {/* Editorial SVG Milestone Journey Track (Desktop Horizontal SVG + Responsive Milestone Cards) */}
          <div ref={timelineRef} className="relative pt-2">
            <div className="hidden lg:block mb-3">
              <svg
                viewBox="0 0 1000 34"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="w-full h-[34px] overflow-visible"
              >
                {/* Baseline track */}
                <motion.line
                  x1="0"
                  y1="14"
                  x2="1000"
                  y2="14"
                  stroke="#E7E3DC"
                  strokeWidth="2"
                  style={{ pathLength: journeyTrackReveal }}
                />
                {/* Scroll-drawn actual completion progress line */}
                <motion.line
                  x1="0"
                  y1="14"
                  x2="1000"
                  y2="14"
                  stroke="#292723"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  style={{ pathLength: svgJourneyLength }}
                />

                {milestoneStops.map((stop, idx) => {
                  const targetNum = Math.max(
                    1,
                    Math.round(goals.annualTarget * stop.fraction)
                  );
                  const reached = annualCompleted >= targetNum;
                  return (
                    <g key={stop.label}>
                      <motion.line
                        x1={stop.xPos}
                        y1="14"
                        x2={stop.xPos}
                        y2="34"
                        stroke={reached ? '#292723' : '#E7E3DC'}
                        strokeWidth="1.25"
                        initial={reduceMotion ? false : { pathLength: 0 }}
                        animate={
                          reduceMotion || timelineInView
                            ? { pathLength: 1 }
                            : { pathLength: 0 }
                        }
                        transition={{
                          duration: reduceMotion ? 0 : 0.45,
                          delay: reduceMotion ? 0 : 0.16 + idx * 0.12,
                          ease: EDITORIAL_EASE,
                        }}
                      />
                      <motion.circle
                        cx={stop.xPos}
                        cy="14"
                        r={reached ? 5.5 : 4.5}
                        fill={reached ? '#9B9C82' : '#FFFFFF'}
                        stroke={reached ? '#292723' : '#77736C'}
                        strokeWidth="1.75"
                        initial={reduceMotion ? false : { scale: 0 }}
                        animate={
                          reduceMotion || timelineInView
                            ? { scale: 1 }
                            : { scale: 0 }
                        }
                        transition={{
                          duration: reduceMotion ? 0 : 0.4,
                          delay: reduceMotion ? 0 : 0.12 + idx * 0.12,
                          ease: EDITORIAL_EASE,
                        }}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Mobile/Tablet compact progress bar */}
            <div className="lg:hidden relative h-[4px] w-full bg-[#F1EEE7] overflow-hidden mb-6">
              <motion.div
                className="h-full bg-[#292723] origin-left will-change-transform"
                style={{ scaleX: svgJourneyLength }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
              {milestoneStops.map((stop, idx) => {
                const targetNum = Math.max(
                  1,
                  Math.round(goals.annualTarget * stop.fraction)
                );
                const reached = annualCompleted >= targetNum;
                return (
                  <motion.div
                    key={stop.label}
                    initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-6% 0px' }}
                    transition={{
                      duration: 0.7,
                      delay: 0.08 + idx * 0.11,
                      ease: EDITORIAL_EASE,
                    }}
                    className={`border p-4 flex items-center gap-3.5 transition-colors duration-300 ${
                      reached
                        ? 'border-[#292723]/30 bg-[#F7F5F0]'
                        : 'border-[#E7E3DC] bg-[#FFFFFF]'
                    }`}
                  >
                    <ClipMaskReveal
                      variant="up"
                      delay={0.12 + idx * 0.11}
                      duration={0.8}
                      className="w-11 h-[60px] shrink-0 border border-[#E7E3DC] shadow-xs bg-[#F7F5F0]"
                    >
                      <BookCoverArt book={stop.book} size="thumb" />
                    </ClipMaskReveal>
                    <div className="min-w-0">
                      <div className="text-[10.5px] uppercase tracking-[0.11em] text-[#77736C] tabular-nums flex items-center gap-1.5">
                        <span>
                          {targetNum} books · {Math.round(stop.fraction * 100)}%
                        </span>
                        {reached && (
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#9B9C82]" />
                        )}
                      </div>
                      <div className="font-serif-editorial font-semibold text-[20px] leading-tight text-[#292723] truncate mt-0.5">
                        {stop.label}
                      </div>
                      <div className="text-[11.5px] text-[#77736C] truncate mt-0.5">
                        {reached ? 'Milestone reached' : stop.book.title}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Lower Split: Reading Challenges & Up Next Queue */}
        <div className="pt-12 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-6 space-y-5">
            <div>
              <h3 className="font-serif-editorial font-semibold text-[28px] text-[#292723]">
                Reading Challenges
              </h3>
              <p className="text-[13.5px] text-[#77736C]">
                Genre, habit and circle challenges—join or advance at your own
                pace.
              </p>
            </div>

            <div className="divide-y divide-[#E7E3DC] border-y border-[#E7E3DC]">
              {SAMPLE_CHALLENGES.map((ch, idx) => {
                const joined = goals.joinedChallengeIds.includes(ch.id);
                const progress = goals.challengeProgress[ch.id] || 0;
                const fraction = Math.min(1, Math.max(0, progress / ch.target));
                const done = progress >= ch.target;

                return (
                  <motion.div
                    key={ch.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-5% 0px' }}
                    transition={{
                      duration: 0.6,
                      delay: idx * 0.08,
                      ease: EDITORIAL_EASE,
                    }}
                    className="py-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <span className="text-[10.5px] uppercase tracking-[0.12em] text-[#77736C]">
                          {ch.category} Challenge
                        </span>
                        <h4 className="font-serif-editorial font-semibold text-[23px] text-[#292723] leading-snug">
                          {ch.title}
                        </h4>
                        <p className="text-[13px] text-[#77736C] mt-0.5">
                          {ch.subtitle}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleChallenge(ch.id, ch.title)}
                        className={`press-btn px-3 py-1.5 text-[12px] font-medium border shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                          joined
                            ? 'bg-[#9B9C82] text-[#FFFFFF] border-[#9B9C82]'
                            : 'bg-[#FFFFFF] text-[#292723] border-[#E7E3DC] hover:border-[#292723]'
                        }`}
                      >
                        {joined ? 'Joined' : 'Join'}
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-[4px] bg-[#F1EEE7] overflow-hidden">
                        <motion.div
                          className="h-full origin-left will-change-transform"
                          initial={reduceMotion ? false : { scaleX: 0 }}
                          animate={{ scaleX: fraction }}
                          transition={{
                            duration: reduceMotion ? 0 : 0.65,
                            ease: EDITORIAL_EASE,
                          }}
                          style={{
                            backgroundColor: done ? '#9B9C82' : '#292723',
                          }}
                        />
                      </div>
                      <span className="text-[12px] text-[#77736C] tabular-nums shrink-0">
                        {progress} / {ch.target} {ch.unit}
                      </span>
                      {joined && !done && (
                        <button
                          type="button"
                          onClick={() =>
                            incrementChallenge(ch.id, ch.target, ch.title)
                          }
                          className="press-btn px-2.5 py-1 border border-[#E7E3DC] text-[11.5px] text-[#292723] hover:border-[#292723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                        >
                          +1
                        </button>
                      )}
                      <AnimatePresence>
                        {done && (
                          <motion.span
                            initial={
                              reduceMotion
                                ? false
                                : { opacity: 0, x: -6 }
                            }
                            animate={{ opacity: 1, x: 0 }}
                            exit={
                              reduceMotion
                                ? undefined
                                : { opacity: 0 }
                            }
                            transition={{
                              duration: reduceMotion ? 0 : 0.35,
                              ease: EDITORIAL_EASE,
                            }}
                            className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#292723]"
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 14 14"
                              fill="none"
                              aria-hidden="true"
                              className="text-[#9B9C82]"
                            >
                              <motion.path
                                d="M2.5 7.5 L5.5 10.5 L11.5 3.5"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                initial={
                                  reduceMotion ? false : { pathLength: 0 }
                                }
                                animate={{ pathLength: 1 }}
                                transition={{
                                  duration: reduceMotion ? 0 : 0.45,
                                  ease: EDITORIAL_EASE,
                                }}
                              />
                            </svg>
                            <span>Complete</span>
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h3 className="font-serif-editorial font-semibold text-[28px] text-[#292723]">
                  Up Next Queue
                </h3>
                <p className="text-[13.5px] text-[#77736C]">
                  Reorder what waits on your bedside table—no pressure, no
                  guilt.
                </p>
              </div>

              {availableForQueue.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextBook = availableForQueue[0];
                    onUpdateGoals((prev) => ({
                      ...prev,
                      upNextIds: [...prev.upNextIds, nextBook.id],
                    }));
                    onShowToast(`Added "${nextBook.title}" to Up Next.`);
                  }}
                  className="press-btn inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E7E3DC] bg-[#F7F5F0] text-[12px] font-medium text-[#292723] hover:border-[#292723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add next title</span>
                </button>
              )}
            </div>

            {upNextBooks.length === 0 ? (
              <div className="border border-[#E7E3DC] bg-[#F7F5F0] p-8 text-center text-[13.5px] text-[#77736C]">
                Your Up Next queue is empty. Add any title from the shelf.
              </div>
            ) : (
              <ol className="divide-y divide-[#E7E3DC] border-y border-[#E7E3DC]">
                <AnimatePresence initial={false}>
                  {upNextBooks.map((b, idx) => (
                    <motion.li
                      key={b.id}
                      layout={!reduceMotion}
                      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                      transition={{
                        duration: reduceMotion ? 0 : 0.34,
                        ease: EDITORIAL_EASE,
                      }}
                      className="py-3.5 flex items-center justify-between gap-4 bg-[#FFFFFF]"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="font-serif-editorial text-[22px] text-[#77736C] w-5 tabular-nums shrink-0">
                          {idx + 1}
                        </span>
                        <div className="w-9 h-12 border border-[#E7E3DC] overflow-hidden shrink-0">
                          <BookCoverArt book={b} size="thumb" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-serif-editorial text-[20px] leading-tight text-[#292723] truncate">
                            {b.title}
                          </div>
                          <div className="text-[12px] text-[#77736C] truncate">
                            {b.author} · {b.pages} pages
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveQueueItem(idx, -1)}
                          disabled={idx === 0}
                          aria-label={`Move ${b.title} up`}
                          className="p-1.5 text-[#77736C] hover:text-[#292723] disabled:opacity-30 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveQueueItem(idx, 1)}
                          disabled={idx === upNextBooks.length - 1}
                          aria-label={`Move ${b.title} down`}
                          className="p-1.5 text-[#77736C] hover:text-[#292723] disabled:opacity-30 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateGoals((prev) => ({
                              ...prev,
                              upNextIds: prev.upNextIds.filter((x) => x !== b.id),
                            }))
                          }
                          aria-label={`Remove ${b.title} from Up Next`}
                          className="p-1.5 text-[#77736C] hover:text-[#292723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ol>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
