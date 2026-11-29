import React, { useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Share2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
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
import { ReaderProfile, SAMPLE_READERS } from '../../data/editorialData';
import { BookCoverArt } from '../BookCoverArt';
import { JournalMap } from '../../types/reading';
import { EDITORIAL_EASE, EditorialRule } from '../motion/EditorialMotion';

interface Section06CommunityProps {
  books: BookItem[];
  journals: JournalMap;
  onShowToast: (msg: string) => void;
}

const HEADING_SPRING = {
  type: 'spring' as const,
  stiffness: 145,
  damping: 18,
  mass: 0.9,
};

const COMMENT_SPRING = {
  type: 'spring' as const,
  stiffness: 175,
  damping: 20,
  mass: 0.85,
};

const COVER_ENTRY_OFFSETS = [
  { x: 18, y: -14, rotate: 6 },
  { x: 22, y: 0, rotate: -5 },
  { x: 16, y: 14, rotate: 4 },
];

export const Section06Community: React.FC<Section06CommunityProps> = ({
  books,
  journals,
  onShowToast,
}) => {
  const [followedIds, setFollowedIds] = useState<string[]>(['clara-mercer']);
  const [activeReader, setActiveReader] = useState<ReaderProfile | null>(null);
  const [revealedSpoilers, setRevealedSpoilers] = useState<
    Record<string, boolean>
  >({});
  const [joinedCircle, setJoinedCircle] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const rightColRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion() ?? false;

  const headerInView = useInView(headerRef, {
    once: true,
    margin: '-8% 0px',
  });
  const rightInView = useInView(rightColRef, {
    once: true,
    margin: '-8% 0px',
  });

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 24,
    mass: 0.36,
  });

  // Progressive visual SVG connection paths linking shared readers
  const spineDrawProgress = useTransform(
    smoothScroll,
    [0.1, 0.56],
    [reduceMotion ? 1 : 0, 1]
  );
  const branch1Draw = useTransform(
    smoothScroll,
    [0.12, 0.3],
    [reduceMotion ? 1 : 0, 1]
  );
  const branch2Draw = useTransform(
    smoothScroll,
    [0.24, 0.44],
    [reduceMotion ? 1 : 0, 1]
  );
  const branch3Draw = useTransform(
    smoothScroll,
    [0.36, 0.58],
    [reduceMotion ? 1 : 0, 1]
  );

  // Overlapping book covers glide gently with scroll depth
  const coverShiftY = useTransform(
    smoothScroll,
    [0.08, 0.55],
    [reduceMotion ? 0 : 16, 0]
  );

  const toggleFollow = (id: string, name: string) => {
    setFollowedIds((prev) => {
      const exists = prev.includes(id);
      onShowToast(exists ? `Unfollowed ${name}.` : `Following ${name}.`);
      return exists ? prev.filter((x) => x !== id) : [...prev, id];
    });
  };

  const handleInviteFriend = async () => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/#community`
      );
      onShowToast('Reading circle invitation link copied.');
    } catch {
      onShowToast('Invitation ready to share.');
    }
  };

  return (
    <section
      id="community"
      ref={sectionRef}
      className="relative bg-[#F7F5F0] text-[#292723] border-t border-[#E7E3DC] py-24 sm:py-32 lg:py-36"
    >
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        {/* Heading with tactile spring physics */}
        <div
          ref={headerRef}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10"
        >
          <div className="max-w-[660px]">
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 18 }}
              animate={
                reduceMotion || headerInView
                  ? { opacity: 1, y: 0 }
                  : { opacity: 0, y: 18 }
              }
              transition={reduceMotion ? { duration: 0 } : HEADING_SPRING}
              className="text-[11.5px] font-medium tracking-[0.16em] uppercase text-[#77736C] mb-3"
            >
              06 / A SHARED READING WORLD · SAMPLE READER CIRCLE
            </motion.div>

            <h2
              className="font-serif-editorial font-semibold text-[#292723] leading-[1.01] tracking-[-0.025em]"
              style={{ fontSize: 'clamp(38px, 4.4vw, 62px)' }}
            >
              {['Every great story', 'is better shared.'].map((line, i) => (
                <span
                  key={line}
                  className="block overflow-hidden pb-[0.06em] -mb-[0.06em]"
                >
                  <motion.span
                    className="block will-change-transform"
                    initial={
                      reduceMotion
                        ? false
                        : { y: '112%', opacity: 0.001, scale: 0.97 }
                    }
                    animate={
                      reduceMotion || headerInView
                        ? { y: '0%', opacity: 1, scale: 1 }
                        : { y: '112%', opacity: 0.001, scale: 0.97 }
                    }
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { ...HEADING_SPRING, delay: 0.06 + i * 0.1 }
                    }
                  >
                    {line}
                  </motion.span>
                </span>
              ))}
            </h2>

            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 22 }}
              animate={
                reduceMotion || headerInView
                  ? { opacity: 1, y: 0 }
                  : { opacity: 0, y: 22 }
              }
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { ...HEADING_SPRING, delay: 0.24 }
              }
              className="mt-4 text-[15.5px] leading-[1.68] text-[#77736C] max-w-[54ch]"
            >
              Discover readers who share your interests, find your next book
              through their recommendations, and make reading a little less
              solitary.
            </motion.p>
          </div>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.96 }}
            animate={
              reduceMotion || headerInView
                ? { opacity: 1, y: 0, scale: 1 }
                : { opacity: 0, y: 18, scale: 0.96 }
            }
            transition={
              reduceMotion
                ? { duration: 0 }
                : { ...COMMENT_SPRING, delay: 0.28 }
            }
            className="flex flex-wrap items-center gap-3"
          >
            <motion.button
              type="button"
              whileHover={reduceMotion ? undefined : { y: -2 }}
              whileTap={reduceMotion ? undefined : { scale: 0.97 }}
              transition={COMMENT_SPRING}
              onClick={handleInviteFriend}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#E7E3DC] bg-[#FFFFFF] text-[13px] font-medium text-[#292723] hover:border-[#292723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Invite a friend</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={reduceMotion ? undefined : { y: -2 }}
              whileTap={reduceMotion ? undefined : { scale: 0.97 }}
              transition={COMMENT_SPRING}
              onClick={() => {
                setJoinedCircle((v) => !v);
                onShowToast(
                  joinedCircle
                    ? 'Left Sunday Morning Circle.'
                    : 'Joined Sunday Morning Circle.'
                );
              }}
              className={`px-5 py-2.5 text-[13px] font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] focus-visible:ring-offset-2 ${
                joinedCircle
                  ? 'bg-[#9B9C82] text-[#FFFFFF] border-[#9B9C82]'
                  : 'bg-[#292723] text-[#FFFFFF] border-[#292723]'
              }`}
            >
              {joinedCircle
                ? 'In Sunday Reading Circle ✓'
                : 'Join Sunday Reading Circle'}
            </motion.button>
          </motion.div>
        </div>

        <EditorialRule />

        {/* Reader Profiles with Staggered Masks, Directional Covers & SVG Connection Spine */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-12 items-start">
          {/* Left: Similar Readers & Comments with Progressive SVG Thread + Branches */}
          <div className="lg:col-span-7 relative pl-0 sm:pl-9">
            <svg
              aria-hidden="true"
              viewBox="0 0 28 600"
              preserveAspectRatio="none"
              className="hidden sm:block absolute left-0 top-10 bottom-10 w-7 h-[calc(100%-5rem)] pointer-events-none"
            >
              <line
                x1="8"
                y1="0"
                x2="8"
                y2="600"
                stroke="#E7E3DC"
                strokeWidth="1.5"
              />
              <motion.line
                x1="8"
                y1="0"
                x2="8"
                y2="600"
                stroke="#9B9C82"
                strokeWidth="1.6"
                style={{ pathLength: spineDrawProgress }}
              />
              <motion.path
                d="M8 22 C 16 22, 18 28, 28 28"
                fill="none"
                stroke="#9B9C82"
                strokeWidth="1.5"
                style={{ pathLength: branch1Draw }}
              />
              <motion.path
                d="M8 240 C 16 240, 18 248, 28 248"
                fill="none"
                stroke="#9B9C82"
                strokeWidth="1.5"
                style={{ pathLength: branch2Draw }}
              />
              <motion.path
                d="M8 465 C 16 465, 18 472, 28 472"
                fill="none"
                stroke="#9B9C82"
                strokeWidth="1.5"
                style={{ pathLength: branch3Draw }}
              />
              <circle cx="8" cy="22" r="3" fill="#292723" />
              <circle cx="8" cy="240" r="3" fill="#292723" />
              <circle cx="8" cy="465" r="3" fill="#292723" />
            </svg>

            <div className="space-y-5">
              {SAMPLE_READERS.map((reader, idx) => {
                const currentBook =
                  books.find((b) => b.id === reader.currentlyReadingId) ||
                  books[0];
                const isFollowing = followedIds.includes(reader.id);
                const spoilerVisible = Boolean(revealedSpoilers[reader.id]);
                const coverOffset =
                  COVER_ENTRY_OFFSETS[idx % COVER_ENTRY_OFFSETS.length];

                return (
                  <motion.article
                    key={reader.id}
                    initial={
                      reduceMotion
                        ? false
                        : { opacity: 0, y: 32, scale: 0.975 }
                    }
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    whileHover={reduceMotion ? undefined : { y: -2 }}
                    viewport={{ once: true, margin: '-8% 0px' }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { ...COMMENT_SPRING, delay: idx * 0.09 }
                    }
                    className="bg-[#FFFFFF] border border-[#E7E3DC] p-6 sm:p-8 space-y-5 relative will-change-transform shadow-[0_8px_24px_rgba(41,39,35,0.03)]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => setActiveReader(reader)}
                        className="flex items-center gap-4 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                      >
                        <div className="relative flex items-center">
                          {/* Portrait revealed through circular image mask */}
                          <motion.div
                            initial={
                              reduceMotion
                                ? false
                                : { clipPath: 'circle(0% at 50% 50%)', scale: 1.08 }
                            }
                            whileInView={{
                              clipPath: 'circle(72% at 50% 50%)',
                              scale: 1,
                            }}
                            viewport={{ once: true, margin: '-6% 0px' }}
                            transition={{
                              duration: reduceMotion ? 0 : 0.85,
                              delay: reduceMotion ? 0 : idx * 0.1 + 0.06,
                              ease: EDITORIAL_EASE,
                            }}
                            className="w-14 h-14 rounded-full overflow-hidden border border-[#E7E3DC] shrink-0"
                          >
                            <img
                              src={reader.portrait}
                              alt={reader.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </motion.div>

                          {/* Overlapping book cover entering from distinct directional angle */}
                          <motion.div
                            initial={
                              reduceMotion
                                ? false
                                : {
                                    opacity: 0,
                                    x: coverOffset.x,
                                    y: coverOffset.y,
                                    rotate: coverOffset.rotate,
                                  }
                            }
                            whileInView={{ opacity: 1, x: 0, y: 0, rotate: 0 }}
                            viewport={{ once: true, margin: '-6% 0px' }}
                            transition={{
                              duration: reduceMotion ? 0 : 0.78,
                              delay: reduceMotion ? 0 : idx * 0.1 + 0.14,
                              ease: EDITORIAL_EASE,
                            }}
                            style={{ y: coverShiftY }}
                            className="w-8 h-11 -ml-3 border border-[#FFFFFF] shadow-sm overflow-hidden will-change-transform"
                          >
                            <BookCoverArt book={currentBook} size="thumb" />
                          </motion.div>
                        </div>

                        <div>
                          <h3 className="font-serif-editorial font-semibold text-[24px] leading-tight text-[#292723] group-hover:underline underline-offset-4 decoration-[#D8CCBB]">
                            {reader.name}
                          </h3>
                          <div className="text-[12px] text-[#77736C] mt-0.5">
                            {reader.city}
                          </div>
                          {/* Shared interests revealed progressively */}
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {reader.sharedInterests.map((interest, tIdx) => (
                              <motion.span
                                key={interest}
                                initial={
                                  reduceMotion
                                    ? false
                                    : { opacity: 0, y: 5 }
                                }
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, margin: '-5% 0px' }}
                                transition={{
                                  duration: reduceMotion ? 0 : 0.45,
                                  delay: reduceMotion
                                    ? 0
                                    : idx * 0.09 + 0.14 + tIdx * 0.05,
                                  ease: EDITORIAL_EASE,
                                }}
                                className="px-2 py-0.5 bg-[#F7F5F0] border border-[#E7E3DC] text-[10.5px] text-[#77736C]"
                              >
                                {interest}
                              </motion.span>
                            ))}
                          </div>
                        </div>
                      </button>

                      <motion.button
                        type="button"
                        whileHover={reduceMotion ? undefined : { scale: 1.02 }}
                        whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                        transition={COMMENT_SPRING}
                        onClick={() => toggleFollow(reader.id, reader.name)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                          isFollowing
                            ? 'bg-[#292723] text-[#FFFFFF] border-[#292723]'
                            : 'bg-[#FFFFFF] text-[#292723] border-[#E7E3DC] hover:border-[#292723]'
                        }`}
                      >
                        {isFollowing ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Following</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Follow</span>
                          </>
                        )}
                      </motion.button>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-[13px]">
                      <div>
                        <span className="text-[#77736C]">
                          Currently reading{' '}
                        </span>
                        <span className="font-serif-editorial text-[19px] font-semibold text-[#292723]">
                          {currentBook.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 min-w-[180px]">
                        <div className="flex-1 h-[4px] bg-[#E7E3DC] overflow-hidden">
                          <motion.div
                            className="h-full bg-[#9B9C82] origin-left"
                            initial={reduceMotion ? false : { scaleX: 0 }}
                            whileInView={{ scaleX: 1 }}
                            viewport={{ once: true, margin: '-5% 0px' }}
                            transition={
                              reduceMotion
                                ? { duration: 0 }
                                : {
                                    duration: 0.78,
                                    delay: idx * 0.1 + 0.16,
                                    ease: EDITORIAL_EASE,
                                  }
                            }
                            style={{ width: `${reader.progressPercent}%` }}
                          />
                        </div>
                        <span className="text-[11.5px] text-[#77736C] tabular-nums">
                          {reader.progressPercent}% · p. {reader.currentPage}
                        </span>
                      </div>
                    </div>

                    {/* Reader Comment / Margin Note with Spring Entrance */}
                    <motion.div
                      initial={
                        reduceMotion
                          ? false
                          : { opacity: 0, x: -16, scale: 0.98 }
                      }
                      whileInView={{ opacity: 1, x: 0, scale: 1 }}
                      viewport={{ once: true, margin: '-5% 0px' }}
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { ...COMMENT_SPRING, delay: idx * 0.09 + 0.18 }
                      }
                      className="bg-[#F7F5F0]/70 border border-[#E7E3DC] px-4 py-3.5"
                    >
                      <div className="text-[10.5px] uppercase tracking-[0.12em] text-[#77736C] mb-1">
                        Reader Comment
                      </div>
                      <p className="text-[14.5px] leading-[1.62] text-[#292723]">
                        “{reader.publicNote}”
                      </p>
                    </motion.div>

                    {/* Spoiler-Aware Discussion Comment with Smooth Reveal */}
                    <div className="bg-[#F7F5F0] border border-[#E7E3DC] p-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[11px] uppercase tracking-[0.12em] text-[#77736C]">
                          Spoiler-aware comment · {reader.spoilerNoteChapter}
                        </span>
                        <motion.button
                          type="button"
                          whileTap={reduceMotion ? undefined : { scale: 0.95 }}
                          onClick={() =>
                            setRevealedSpoilers((prev) => ({
                              ...prev,
                              [reader.id]: !prev[reader.id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#292723] hover:underline underline-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                        >
                          {spoilerVisible ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>Hide spoiler</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>Reveal note</span>
                            </>
                          )}
                        </motion.button>
                      </div>
                      <motion.p
                        animate={
                          reduceMotion
                            ? undefined
                            : spoilerVisible
                            ? { opacity: 1, y: 0, scale: 1 }
                            : { opacity: 0.55, y: 2, scale: 0.99 }
                        }
                        transition={{
                          type: 'spring',
                          stiffness: 240,
                          damping: 22,
                        }}
                        className={`mt-2 text-[13px] leading-relaxed transition-[filter] duration-300 ${
                          spoilerVisible
                            ? 'text-[#292723] blur-none'
                            : 'blur-[5px] select-none text-[#77736C]'
                        }`}
                      >
                        {reader.spoilerNote}
                      </motion.p>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>

          {/* Right: Buddy-Read & Book-Club Compositions Sliding into Place */}
          <div ref={rightColRef} className="lg:col-span-5 space-y-8">
            <motion.div
              initial={
                reduceMotion ? false : { opacity: 0, x: 28, scale: 0.975 }
              }
              animate={
                reduceMotion || rightInView
                  ? { opacity: 1, x: 0, scale: 1 }
                  : { opacity: 0, x: 28, scale: 0.975 }
              }
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { ...COMMENT_SPRING, delay: 0.12 }
              }
              className="bg-[#FFFFFF] border border-[#E7E3DC] p-6 sm:p-8 space-y-5 will-change-transform"
            >
              <div className="text-[11px] uppercase tracking-[0.12em] text-[#77736C]">
                Collaborative Buddy Read · Active Circle
              </div>
              <h3 className="font-serif-editorial font-semibold text-[28px] leading-tight text-[#292723]">
                Sunday Morning Circle: Braiding Sweetgrass
              </h3>
              <p className="text-[13.5px] leading-relaxed text-[#77736C]">
                Four readers pacing through chapters together—each participant
                shares only what they choose, while private margin notes stay
                locked in their personal room.
              </p>

              <div className="space-y-3 pt-2">
                {[
                  { name: 'You', pct: 46 },
                  { name: 'Beatrice Lind', pct: 54 },
                  { name: 'Clara Mercer', pct: 68 },
                  { name: 'Julian Osei', pct: 41 },
                ].map((p, i) => (
                  <div key={p.name} className="space-y-1">
                    <div className="flex justify-between text-[12.5px]">
                      <span className="font-medium text-[#292723]">
                        {p.name}
                      </span>
                      <span className="text-[#77736C] tabular-nums">
                        {p.pct}%
                      </span>
                    </div>
                    <div className="h-[4px] bg-[#E7E3DC] overflow-hidden">
                      <motion.div
                        className="h-full bg-[#292723] origin-left"
                        initial={reduceMotion ? false : { scaleX: 0 }}
                        animate={
                          reduceMotion || rightInView
                            ? { scaleX: 1 }
                            : { scaleX: 0 }
                        }
                        transition={
                          reduceMotion
                            ? { duration: 0 }
                            : {
                                duration: 0.72,
                                delay: 0.24 + i * 0.07,
                                ease: EDITORIAL_EASE,
                              }
                        }
                        style={{ width: `${p.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={
                reduceMotion ? false : { opacity: 0, x: 28, scale: 0.975 }
              }
              animate={
                reduceMotion || rightInView
                  ? { opacity: 1, x: 0, scale: 1 }
                  : { opacity: 0, x: 28, scale: 0.975 }
              }
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { ...COMMENT_SPRING, delay: 0.24 }
              }
              className="bg-[#FFFFFF] border border-[#E7E3DC] p-6 sm:p-8 space-y-4 will-change-transform"
            >
              <div className="text-[11px] uppercase tracking-[0.12em] text-[#77736C]">
                Privacy by Design · Public vs. Private
              </div>
              <div className="grid grid-cols-1 gap-4">
                <motion.div
                  whileHover={reduceMotion ? undefined : { x: 4 }}
                  transition={COMMENT_SPRING}
                  className="p-4 border border-[#E7E3DC] bg-[#F7F5F0]"
                >
                  <div className="text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                    Shared comment with your circle
                  </div>
                  <p className="text-[13.5px] text-[#292723]">
                    “Started Braiding Sweetgrass—reading one chapter each
                    Sunday morning.”
                  </p>
                </motion.div>
                <motion.div
                  whileHover={reduceMotion ? undefined : { x: 4 }}
                  transition={COMMENT_SPRING}
                  className="p-4 border border-[#292723]/25 bg-[#FFFFFF]"
                >
                  <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                    <Lock className="w-3 h-3" />
                    <span>Private Reading Journal (only visible to you)</span>
                  </div>
                  <p className="text-[13.5px] text-[#292723]">
                    {journals['braiding-sweetgrass']?.privateNotes ||
                      'Your personal reflections, why you saved a book, and private reminders remain strictly in your local room.'}
                  </p>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Detailed Reader Profile Drawer/Modal */}
      <AnimatePresence>
        {activeReader && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.22, ease: EDITORIAL_EASE }}
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#292723]/40 backdrop-blur-[3px]"
            onClick={() => setActiveReader(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={activeReader.name}
              onClick={(e) => e.stopPropagation()}
              initial={reduceMotion ? false : { opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, scale: 0.96, y: 8 }}
              transition={COMMENT_SPRING}
              className="w-full max-w-[600px] bg-[#FFFFFF] border border-[#E7E3DC] p-6 sm:p-8 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#E7E3DC]">
                <div className="flex items-center gap-4">
                  <img
                    src={activeReader.portrait}
                    alt={activeReader.name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-full object-cover border border-[#E7E3DC]"
                  />
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.12em] text-[#77736C]">
                      Reader Profile · {activeReader.city}
                    </div>
                    <h3 className="font-serif-editorial text-[30px] text-[#292723] leading-tight">
                      {activeReader.name}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveReader(null)}
                  aria-label="Close reader profile"
                  className="p-1 text-[#77736C] hover:text-[#292723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="mt-5 text-[14.5px] leading-relaxed text-[#292723]">
                {activeReader.bio}
              </p>

              <div className="mt-5 pt-5 border-t border-[#E7E3DC]">
                <div className="text-[11px] uppercase tracking-[0.12em] text-[#77736C] mb-3">
                  Shared List · {activeReader.sharedListTitle}
                </div>
                <div className="grid grid-cols-3 gap-4">
                  {activeReader.sharedBookIds.map((bid) => {
                    const b = books.find((x) => x.id === bid);
                    if (!b) return null;
                    return (
                      <div key={b.id} className="space-y-1.5">
                        <div className="aspect-[3/4] border border-[#E7E3DC] overflow-hidden">
                          <BookCoverArt book={b} size="full" />
                        </div>
                        <div className="font-serif-editorial text-[16px] leading-tight text-[#292723]">
                          {b.title}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#E7E3DC] flex items-center justify-between">
                <span className="text-[12px] text-[#77736C]">
                  Sample reader profile demonstration
                </span>
                <button
                  type="button"
                  onClick={() => toggleFollow(activeReader.id, activeReader.name)}
                  className="press-btn px-4 py-2 bg-[#292723] text-[#FFFFFF] text-[13px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                >
                  {followedIds.includes(activeReader.id) ? 'Following' : 'Follow'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
