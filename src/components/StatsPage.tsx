import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookMarked,
  BookOpen,
  Lock,
} from 'lucide-react';
import { ReadingListEntry, SessionUser } from '../lib/authStore';
import { getBookMemoriesForUser, getUserProfile } from '../lib/profileStore';
import { getReadingStatesForUser } from '../lib/readingStore';
import { getCustomBookById } from '../lib/customBooksStore';
import { resolveExploreBookById } from '../lib/externalBooksStore';
import catalogData from '../data/books.json';
import { ReadingStateRecord } from '../types/reading';
import { EditorialPageNav } from './EditorialPageNav';
import { ClipTextLines, EditorialRule } from './motion/EditorialMotion';

interface StatsPageProps {
  currentUser: SessionUser | null;
  authLoading: boolean;
  readingList: ReadingListEntry[];
  onNavigate: (to: string) => void;
  onSignOut: () => void;
}

type PeriodFilter = 'month' | 'year' | 'all';

interface StatsBookMeta {
  id: string;
  title: string;
  author: string;
  cover: string;
  contentAvailable: boolean;
  genres: string[];
  moods: string[];
  pace: string;
  isNonfiction: boolean;
}

const catalogMap = new Map<
  string,
  {
    id: string;
    title: string;
    author: string;
    cover: string;
    contentAvailable: boolean;
    genre: string[];
    moods: string[];
    pace: string;
  }
>((catalogData as Array<{
  id: string;
  title: string;
  author: string;
  cover: string;
  contentAvailable: boolean;
  genre: string[];
  moods: string[];
  pace: string;
}>).map((b) => [b.id, b]));

function resolveStatsBook(bookId: string): StatsBookMeta | null {
  const cat = catalogMap.get(bookId);
  if (cat) {
    const lowerGenres = (cat.genre || []).map((g) => g.toLowerCase());
    return {
      id: cat.id,
      title: cat.title,
      author: cat.author,
      cover: cat.cover,
      contentAvailable: cat.contentAvailable,
      genres: cat.genre || [],
      moods: cat.moods || [],
      pace: cat.pace || 'medium',
      isNonfiction: lowerGenres.some((g) =>
        ['nonfiction', 'biography', 'history', 'psychology', 'self-help'].includes(g)
      ),
    };
  }
  const explore = resolveExploreBookById(bookId);
  if (explore) {
    const genres = explore.exploreCategories || [explore.category];
    return {
      id: explore.id,
      title: explore.title,
      author: explore.author,
      cover: explore.coverImage || '',
      contentAvailable: Boolean(explore.contentAvailable),
      genres,
      moods: explore.moods || [],
      pace: explore.pace || 'medium',
      isNonfiction:
        explore.category === 'Nonfiction' ||
        genres.some((g) => g.toLowerCase() === 'nonfiction'),
    };
  }
  const custom = getCustomBookById(bookId);
  if (custom) {
    return {
      id: custom.id,
      title: custom.title,
      author: custom.author,
      cover: custom.cover || '',
      contentAvailable: custom.contentAvailable,
      genres: custom.genre || [],
      moods: custom.moods || [],
      pace: custom.pace || 'medium',
      isNonfiction: (custom.genre || []).some(
        (g) => g.toLowerCase() === 'nonfiction'
      ),
    };
  }
  return null;
}

export const StatsPage: React.FC<StatsPageProps> = ({
  currentUser,
  authLoading,
  readingList,
  onNavigate,
  onSignOut,
}) => {
  const [period, setPeriod] = useState<PeriodFilter>('all');

  const statesMap = useMemo<Map<string, ReadingStateRecord>>(() => {
    if (!currentUser) return new Map();
    return new Map(
      getReadingStatesForUser(currentUser.id).map((s) => [s.bookId, s])
    );
  }, [currentUser, readingList]);

  const memoriesMap = useMemo(() => {
    if (!currentUser) return {};
    return getBookMemoriesForUser(currentUser.id);
  }, [currentUser, readingList]);

  const profile = useMemo(
    () => (currentUser ? getUserProfile(currentUser) : null),
    [currentUser]
  );

  const items = useMemo(() => {
    return readingList
      .map((entry) => {
        const meta = resolveStatsBook(entry.bookId);
        if (!meta) return null;
        return {
          entry,
          meta,
          state: statesMap.get(entry.bookId) ?? null,
          memory: memoriesMap[entry.bookId] ?? null,
        };
      })
      .filter(Boolean) as Array<{
      entry: ReadingListEntry;
      meta: StatsBookMeta;
      state: ReadingStateRecord | null;
      memory: ReturnType<typeof getBookMemoriesForUser>[string] | null;
    }>;
  }, [readingList, statesMap, memoriesMap]);

  // Period filtering for Section B (Reading History)
  const periodFilteredItems = useMemo(() => {
    if (period === 'all') return items;
    const now = new Date();
    const startMs =
      period === 'month'
        ? new Date(now.getFullYear(), now.getMonth(), 1).getTime()
        : new Date(now.getFullYear(), 0, 1).getTime();

    return items.filter((it) => {
      const ts = it.state?.lastReadAt ?? it.entry.updatedAt ?? it.entry.addedAt;
      return ts >= startMs;
    });
  }, [items, period]);

  // Section A — Real Overview Metrics (no fake stats, no double-counted pages)
  const overview = useMemo(() => {
    const started = items.filter(
      (x) =>
        x.entry.status === 'Reading' ||
        x.entry.status === 'Finished' ||
        (x.state && x.state.furthestReadWordOffset > 0)
    ).length;

    const completed = items.filter(
      (x) =>
        x.entry.status === 'Finished' ||
        x.state?.status === 'Finished' ||
        x.state?.completedAt !== null
    ).length;

    const currentlyReading = items.filter(
      (x) => x.entry.status === 'Reading'
    ).length;

    // Unique digital pages navigated based on furthestDigitalPageIndex
    let pagesNavigated = 0;
    const activeDayKeys = new Set<string>();
    for (const st of statesMap.values()) {
      const furthest = st.furthestDigitalPageIndex ?? 0;
      if (furthest > 0 || st.furthestReadWordOffset > 0) {
        pagesNavigated += furthest + 1;
      }
      if (st.lastReadAt) {
        activeDayKeys.add(new Date(st.lastReadAt).toISOString().slice(0, 10));
      }
    }

    return {
      started,
      completed,
      currentlyReading,
      pagesNavigated,
      readingDays: activeDayKeys.size,
    };
  }, [items, statesMap]);

  // Section C — What You Read
  const distribution = useMemo(() => {
    const genreCounts = new Map<string, number>();
    const authorCounts = new Map<string, number>();
    const moodCounts = new Map<string, number>();
    const paceCounts = { slow: 0, medium: 0, fast: 0 };
    let fiction = 0;
    let nonfiction = 0;

    for (const { meta } of items) {
      if (meta.isNonfiction) nonfiction += 1;
      else fiction += 1;

      for (const g of meta.genres) {
        const label = g.trim();
        if (label) genreCounts.set(label, (genreCounts.get(label) ?? 0) + 1);
      }
      if (meta.author) {
        authorCounts.set(meta.author, (authorCounts.get(meta.author) ?? 0) + 1);
      }
      for (const m of meta.moods) {
        const label = m.trim();
        if (label) moodCounts.set(label, (moodCounts.get(label) ?? 0) + 1);
      }
      const p = meta.pace.toLowerCase();
      if (p === 'slow') paceCounts.slow += 1;
      else if (p === 'fast') paceCounts.fast += 1;
      else paceCounts.medium += 1;
    }

    const sortTop = (map: Map<string, number>, limit = 5) =>
      [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);

    return {
      topGenres: sortTop(genreCounts),
      topAuthors: sortTop(authorCounts),
      topMoods: sortTop(moodCounts),
      paceCounts,
      fiction,
      nonfiction,
    };
  }, [items]);

  // Section D & E
  const currentlyReadingItems = useMemo(
    () => items.filter((x) => x.entry.status === 'Reading'),
    [items]
  );

  const completedItems = useMemo(
    () =>
      items.filter(
        (x) => x.entry.status === 'Finished' || x.state?.completedAt !== null
      ),
    [items]
  );

  // Section G — Real Milestones Only
  const milestones = useMemo(() => {
    const list: Array<{ title: string; detail: string }> = [];
    if (overview.started >= 1) {
      list.push({
        title: 'First Book Started',
        detail: `${overview.started} volume${overview.started === 1 ? '' : 's'} begun`,
      });
    }
    if (overview.completed >= 1) {
      list.push({
        title: 'First Completed Book',
        detail: `${overview.completed} book${overview.completed === 1 ? '' : 's'} finished`,
      });
    }
    if (overview.completed >= 10) {
      list.push({
        title: 'Ten Books Completed',
        detail: 'Reached 10 completed books in your archive',
      });
    }
    if (overview.pagesNavigated >= 100) {
      list.push({
        title: 'First Hundred Pages Read',
        detail: `${overview.pagesNavigated} digital pages navigated`,
      });
    }
    if (profile && overview.completed >= profile.readingGoal) {
      list.push({
        title: 'Annual Reading Goal Achieved',
        detail: `Reached ${profile.readingGoal} books`,
      });
    }
    return list;
  }, [overview, profile]);

  const hasEnoughForStyle = items.length >= 2;

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#292723] flex flex-col">
      <EditorialPageNav
        currentRoute="/stats"
        currentUser={currentUser}
        readingListCount={readingList.length}
        onNavigate={onNavigate}
        onSignOut={onSignOut}
      />

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-5 sm:px-8 py-12 sm:py-16">
        {authLoading ? (
          <div className="py-24 text-center text-[14px] text-[#77736C]">
            Loading your reading retrospective…
          </div>
        ) : !currentUser ? (
          <div className="border border-[#E7E3DC] bg-[#FFFFFF] p-8 sm:p-12 max-w-[680px]">
            <Lock className="w-6 h-6 text-[#77736C] mb-4" strokeWidth={1.6} />
            <h1 className="font-serif-editorial font-semibold text-[32px] leading-[1.08] text-[#292723]">
              Sign in to view your reading retrospective.
            </h1>
            <p className="mt-3 text-[14.5px] leading-[1.65] text-[#77736C]">
              Your reading statistics are calculated privately from your personal library and page-turn history.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/signin?redirect=%2Fstats')}
                className="press-btn inline-flex items-center gap-2 px-5 py-2.5 bg-[#292723] text-[#FFFFFF] text-[13.5px] font-medium hover:bg-[#3c3b36] transition-colors"
              >
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/signup?redirect=%2Fstats')}
                className="press-btn px-5 py-2.5 border border-[#E7E3DC] bg-[#FFFFFF] text-[#292723] text-[13.5px] font-medium hover:border-[#292723] transition-colors"
              >
                Create Account
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Editorial Retrospective Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-[740px]">
                <div className="text-[11.5px] uppercase tracking-[0.15em] text-[#77736C] mb-3">
                  Literary Retrospective · {currentUser.name}
                </div>
                <ClipTextLines
                  lines={['Your reading,', 'in perspective.']}
                  as="h1"
                  className="font-serif-editorial font-semibold text-[#292723] leading-[1.02] tracking-[-0.025em]"
                  style={{ fontSize: 'clamp(38px, 4.8vw, 64px)' }}
                />
                <p className="mt-4 text-[16px] leading-[1.65] text-[#77736C] max-w-[54ch]">
                  Every book, every page and every little discovery tells a part of your reading story.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('/profile')}
                className="press-btn self-start md:self-end px-4 py-2 border border-[#E7E3DC] bg-[#FFFFFF] hover:border-[#292723] text-[13px] font-medium text-[#292723]"
              >
                View Reading Profile
              </button>
            </div>

            <EditorialRule className="my-10" />

            {/* ── Section A: Reading Overview ── */}
            <section aria-label="Reading Overview" className="mb-14">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-y border-[#E7E3DC] divide-y sm:divide-y-0 sm:divide-x divide-[#E7E3DC] bg-[#FFFFFF]">
                {[
                  { label: 'Books Started', value: overview.started },
                  { label: 'Books Completed', value: overview.completed },
                  { label: 'Digital Pages Navigated', value: overview.pagesNavigated },
                  { label: 'Currently Reading', value: overview.currentlyReading },
                  { label: 'Active Reading Days', value: overview.readingDays },
                ].map((stat) => (
                  <div key={stat.label} className="p-6 sm:p-7">
                    <div className="font-serif-editorial font-semibold text-[42px] sm:text-[48px] leading-none text-[#292723] tabular-nums">
                      {stat.value}
                    </div>
                    <div className="mt-2.5 text-[11.5px] uppercase tracking-[0.12em] text-[#77736C]">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* ── Empty State if user has no books ── */}
            {items.length === 0 ? (
              <section className="border border-[#E7E3DC] bg-[#FFFFFF] p-10 sm:p-14 text-center max-w-[680px] mx-auto">
                <BookOpen className="w-7 h-7 text-[#77736C] mx-auto mb-4" strokeWidth={1.5} />
                <h2 className="font-serif-editorial font-semibold text-[32px] text-[#292723]">
                  Your reading story is just beginning.
                </h2>
                <p className="mt-3 text-[15px] leading-[1.65] text-[#77736C]">
                  Once you add books to your library and turn pages in the reader, your genre balance, reading history, and milestones will appear here automatically.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/explore')}
                  className="press-btn mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-[#292723] text-[#FFFFFF] text-[13.5px] font-medium"
                >
                  <span>Explore Books</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </section>
            ) : (
              <div className="space-y-14">
                {/* ── Section B: Reading History ── */}
                <section>
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.14em] text-[#77736C]">
                        Timeline
                      </div>
                      <h2 className="font-serif-editorial font-semibold text-[28px] text-[#292723] mt-0.5">
                        Your Reading History
                      </h2>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { id: 'month', label: 'This month' },
                          { id: 'year', label: 'This year' },
                          { id: 'all', label: 'All time' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setPeriod(tab.id)}
                          className={`px-3.5 py-1.5 text-[12.5px] border transition-colors ${
                            period === tab.id
                              ? 'bg-[#292723] text-[#FFFFFF] border-[#292723]'
                              : 'bg-[#FFFFFF] text-[#292723] border-[#E7E3DC] hover:border-[#292723]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {periodFilteredItems.length === 0 ? (
                    <div className="border border-[#E7E3DC] bg-[#FFFFFF] p-6 text-[14px] text-[#77736C]">
                      No reading activity recorded in this period yet.
                    </div>
                  ) : (
                    <div className="border-y border-[#E7E3DC] bg-[#FFFFFF] divide-y divide-[#E7E3DC]">
                      {periodFilteredItems.map(({ entry, meta, state }) => (
                        <div
                          key={meta.id}
                          className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-serif-editorial font-semibold text-[19px] text-[#292723]">
                              {meta.title}
                            </span>
                            <span className="text-[13px] text-[#77736C] ml-2">
                              by {meta.author}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-[12.5px] text-[#77736C]">
                            <span className="px-2 py-0.5 border border-[#E7E3DC] bg-[#F7F5F0] text-[#292723]">
                              {entry.status}
                            </span>
                            {state && meta.contentAvailable && (
                              <span className="tabular-nums">
                                {state.progressPercentage}% ({state.currentPageIndex + 1}/
                                {state.totalDigitalPages || '—'})
                              </span>
                            )}
                            <span>
                              {state?.completedAt
                                ? `Completed ${new Date(state.completedAt).toLocaleDateString()}`
                                : `Updated ${new Date(state?.lastReadAt ?? entry.updatedAt).toLocaleDateString()}`}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* ── Section C: What You Read ── */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  <div className="lg:col-span-6 border border-[#E7E3DC] bg-[#FFFFFF] p-6 sm:p-8">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-[#77736C]">
                      What You Read
                    </div>
                    <h2 className="font-serif-editorial font-semibold text-[26px] text-[#292723] mt-1 mb-5">
                      Genres & Balance
                    </h2>

                    <div className="space-y-3.5">
                      {distribution.topGenres.map(([genre, count]) => {
                        const pct = Math.round((count / items.length) * 100);
                        return (
                          <div key={genre}>
                            <div className="flex items-center justify-between text-[13px] mb-1">
                              <span className="capitalize text-[#292723]">
                                {genre}
                              </span>
                              <span className="text-[#77736C] tabular-nums">
                                {count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-[4px] bg-[#F7F5F0] border border-[#E7E3DC]">
                              <div
                                className="h-full bg-[#292723]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-6 pt-5 border-t border-[#E7E3DC] flex items-center justify-between text-[13px]">
                      <span className="text-[#77736C]">Fiction vs Nonfiction</span>
                      <span className="font-medium text-[#292723] tabular-nums">
                        {distribution.fiction} Fiction · {distribution.nonfiction}{' '}
                        Nonfiction
                      </span>
                    </div>
                  </div>

                  <div className="lg:col-span-6 border border-[#E7E3DC] bg-[#FFFFFF] p-6 sm:p-8 space-y-6">
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.14em] text-[#77736C]">
                        Voices & Atmosphere
                      </div>
                      <h2 className="font-serif-editorial font-semibold text-[26px] text-[#292723] mt-1">
                        Authors, Moods & Pace
                      </h2>
                    </div>

                    <div>
                      <div className="text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1.5">
                        Most-Read Authors
                      </div>
                      <div className="text-[14px] text-[#292723]">
                        {distribution.topAuthors
                          .map(([a, c]) => `${a} (${c})`)
                          .join(' · ') || '—'}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1.5">
                        Reading Moods
                      </div>
                      <div className="text-[14px] text-[#292723] capitalize">
                        {distribution.topMoods
                          .map(([m, c]) => `${m} (${c})`)
                          .join(' · ') || 'No mood metadata recorded yet'}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1.5">
                        Reading Pace Distribution
                      </div>
                      <div className="text-[14px] text-[#292723] tabular-nums">
                        Slow: {distribution.paceCounts.slow} · Medium:{' '}
                        {distribution.paceCounts.medium} · Fast:{' '}
                        {distribution.paceCounts.fast}
                      </div>
                    </div>
                  </div>
                </section>

                {/* ── Section D: Currently Reading ── */}
                {currentlyReadingItems.length > 0 && (
                  <section>
                    <h2 className="font-serif-editorial font-semibold text-[28px] text-[#292723] mb-5">
                      Currently Reading
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {currentlyReadingItems.map(({ meta, state }) => (
                        <div
                          key={meta.id}
                          className="border border-[#E7E3DC] bg-[#FFFFFF] p-5 flex gap-5"
                        >
                          <div className="w-[76px] aspect-[3/4] shrink-0 border border-[#E7E3DC] bg-[#F7F5F0] overflow-hidden">
                            {meta.cover ? (
                              <img
                                src={meta.cover}
                                alt={meta.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <BookOpen className="w-6 h-6 text-[#D8CCBB]" />
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-serif-editorial font-semibold text-[20px] text-[#292723]">
                              {meta.title}
                            </h3>
                            <p className="text-[13px] text-[#77736C]">
                              {meta.author}
                            </p>
                            {meta.contentAvailable && state ? (
                              <div className="mt-3 space-y-1.5">
                                <div className="flex justify-between text-[12px] text-[#77736C]">
                                  <span>
                                    Page {state.currentPageIndex + 1} /{' '}
                                    {state.totalDigitalPages || '—'}
                                    {state.furthestDigitalPageIndex !== undefined &&
                                      ` · Furthest p.${state.furthestDigitalPageIndex + 1}`}
                                  </span>
                                  <span className="font-medium text-[#292723] tabular-nums">
                                    {state.progressPercentage}%
                                  </span>
                                </div>
                                <div className="h-[3px] bg-[#E7E3DC]">
                                  <div
                                    className="h-full bg-[#292723]"
                                    style={{
                                      width: `${Math.min(100, state.progressPercentage)}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            ) : (
                              <div className="mt-2 text-[11px] uppercase tracking-[0.08em] text-[#77736C]">
                                Tracking Only
                              </div>
                            )}
                            {meta.contentAvailable && (
                              <button
                                type="button"
                                onClick={() => onNavigate(`/read/${meta.id}`)}
                                className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#292723] hover:opacity-70"
                              >
                                <BookMarked className="w-3.5 h-3.5" />
                                <span>Continue Reading</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* ── Section E: Books You Have Finished ── */}
                {completedItems.length > 0 && (
                  <section>
                    <h2 className="font-serif-editorial font-semibold text-[28px] text-[#292723] mb-5">
                      Books You Have Finished
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {completedItems.map(({ entry, meta, state, memory }) => (
                        <div
                          key={meta.id}
                          className="border border-[#E7E3DC] bg-[#FFFFFF] p-5 flex flex-col justify-between"
                        >
                          <div className="flex gap-4">
                            <div className="w-[64px] aspect-[3/4] shrink-0 border border-[#E7E3DC] bg-[#F7F5F0] overflow-hidden">
                              {meta.cover ? (
                                <img
                                  src={meta.cover}
                                  alt={meta.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <BookOpen className="w-5 h-5 text-[#D8CCBB]" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-serif-editorial font-semibold text-[19px] leading-tight text-[#292723]">
                                {meta.title}
                              </h3>
                              <p className="text-[12.5px] text-[#77736C] mt-0.5">
                                {meta.author}
                              </p>
                              <div className="text-[11.5px] text-[#77736C] mt-2">
                                Completed{' '}
                                {new Date(
                                  state?.completedAt ?? entry.updatedAt
                                ).toLocaleDateString()}
                              </div>
                            </div>
                          </div>
                          {memory?.privateReflection && (
                            <p className="mt-3 pt-3 border-t border-[#E7E3DC] font-serif-editorial italic text-[14.5px] text-[#292723]/85 line-clamp-3">
                              “{memory.privateReflection}”
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => onNavigate('/profile')}
                            className="mt-3 self-start text-[12px] text-[#292723] underline underline-offset-4 hover:text-[#77736C]"
                          >
                            Open book memory
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* ── Section F & G: Reading Style + Milestones ── */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  <div className="lg:col-span-6 border border-[#E7E3DC] bg-[#FFFFFF] p-6 sm:p-8">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-[#77736C]">
                      Personal Reading Style
                    </div>
                    <h2 className="font-serif-editorial font-semibold text-[26px] text-[#292723] mt-1 mb-4">
                      What Your Archive Shows
                    </h2>
                    {!hasEnoughForStyle ? (
                      <div className="text-[14px] leading-[1.65] text-[#77736C]">
                        <strong className="text-[#292723] font-medium block mb-1">
                          Your reading story is just beginning.
                        </strong>
                        Add and read at least two books so we can summarize your genre balance, preferred pace, and recurring authors without guessing.
                      </div>
                    ) : (
                      <ul className="space-y-2.5 text-[14px] leading-[1.6] text-[#292723]">
                        {distribution.topGenres[0] && (
                          <li>
                            • Most-read genre:{' '}
                            <strong className="capitalize">
                              {distribution.topGenres[0][0]}
                            </strong>{' '}
                            ({distribution.topGenres[0][1]} book
                            {distribution.topGenres[0][1] === 1 ? '' : 's'})
                          </li>
                        )}
                        {distribution.topAuthors[0] && (
                          <li>
                            • Most frequent author:{' '}
                            <strong>{distribution.topAuthors[0][0]}</strong>
                          </li>
                        )}
                        <li>
                          • Fiction / Nonfiction balance:{' '}
                          <strong>
                            {distribution.fiction} Fiction vs {distribution.nonfiction}{' '}
                            Nonfiction
                          </strong>
                        </li>
                        {distribution.topMoods[0] && (
                          <li>
                            • Recurring mood:{' '}
                            <strong className="capitalize">
                              {distribution.topMoods[0][0]}
                            </strong>
                          </li>
                        )}
                      </ul>
                    )}
                  </div>

                  <div className="lg:col-span-6 border border-[#E7E3DC] bg-[#FFFFFF] p-6 sm:p-8">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-[#77736C]">
                      Milestones
                    </div>
                    <h2 className="font-serif-editorial font-semibold text-[26px] text-[#292723] mt-1 mb-4">
                      Reading Milestones
                    </h2>
                    {milestones.length === 0 ? (
                      <p className="text-[14px] text-[#77736C]">
                        Start reading a book in the built-in reader to unlock your first milestone.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E7E3DC]">
                        {milestones.map((m) => (
                          <div
                            key={m.title}
                            className="py-3 flex items-center justify-between gap-4"
                          >
                            <div className="flex items-center gap-2.5">
                              <Award className="w-4 h-4 text-[#292723] shrink-0" />
                              <span className="text-[14px] font-medium text-[#292723]">
                                {m.title}
                              </span>
                            </div>
                            <span className="text-[12.5px] text-[#77736C]">
                              {m.detail}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
