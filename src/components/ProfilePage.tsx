import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookMarked,
  BookOpen,
  Calendar,
  Check,
  Edit3,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ReadingListEntry, SessionUser } from '../lib/authStore';
import {
  addPersonalNote,
  deletePersonalNote,
  getBookMemoriesForUser,
  getBookMemory,
  getUserProfile,
  saveBookMemory,
  saveUserProfile,
  updatePersonalNote,
} from '../lib/profileStore';
import {
  getBookmarksForBook,
  getHighlightsForBook,
  getReadingStatesForUser,
} from '../lib/readingStore';
import { getCustomBookById } from '../lib/customBooksStore';
import { resolveExploreBookById } from '../lib/externalBooksStore';
import catalogData from '../data/books.json';
import {
  BookMemoryRecord,
  ReadingStateRecord,
  ReadingStatus,
  UserProfileRecord,
} from '../types/reading';
import { EditorialPageNav } from './EditorialPageNav';
import { ClipTextLines, EditorialRule } from './motion/EditorialMotion';

interface ProfilePageProps {
  currentUser: SessionUser | null;
  authLoading: boolean;
  readingList: ReadingListEntry[];
  onNavigate: (to: string) => void;
  onSignOut: () => void;
}

interface ResolvedProfileBook {
  id: string;
  title: string;
  author: string;
  cover: string;
  contentAvailable: boolean;
  genres: string[];
  moods: string[];
  pace: string;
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

function resolveBookMeta(bookId: string): ResolvedProfileBook | null {
  const cat = catalogMap.get(bookId);
  if (cat) {
    return {
      id: cat.id,
      title: cat.title,
      author: cat.author,
      cover: cat.cover,
      contentAvailable: cat.contentAvailable,
      genres: cat.genre || [],
      moods: cat.moods || [],
      pace: cat.pace || 'medium',
    };
  }
  const explore = resolveExploreBookById(bookId);
  if (explore) {
    return {
      id: explore.id,
      title: explore.title,
      author: explore.author,
      cover: explore.coverImage || '',
      contentAvailable: Boolean(explore.contentAvailable),
      genres: explore.exploreCategories || [explore.category],
      moods: explore.moods || [],
      pace: explore.pace || 'medium',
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
    };
  }
  return null;
}

const COLLECTION_TABS: ('All' | ReadingStatus)[] = [
  'All',
  'Reading',
  'Want to Read',
  'Finished',
  'Did Not Finish',
];

export const ProfilePage: React.FC<ProfilePageProps> = ({
  currentUser,
  authLoading,
  readingList,
  onNavigate,
  onSignOut,
}) => {
  const [profile, setProfile] = useState<UserProfileRecord | null>(() =>
    currentUser ? getUserProfile(currentUser) : null
  );

  // Keep profile synced when currentUser changes
  React.useEffect(() => {
    if (currentUser) {
      setProfile(getUserProfile(currentUser));
    } else {
      setProfile(null);
    }
  }, [currentUser]);

  const [editingProfile, setEditingProfile] = useState(false);
  const [editingIdentity, setEditingIdentity] = useState(false);
  const [collectionTab, setCollectionTab] = useState<'All' | ReadingStatus>('All');

  // Edit profile form state
  const [draftName, setDraftName] = useState('');
  const [draftUsername, setDraftUsername] = useState('');
  const [draftBio, setDraftBio] = useState('');
  const [draftAvatar, setDraftAvatar] = useState('');

  // Edit identity form state
  const [draftGenres, setDraftGenres] = useState('');
  const [draftMoods, setDraftMoods] = useState('');
  const [draftAuthors, setDraftAuthors] = useState('');
  const [draftPace, setDraftPace] = useState<'Slow' | 'Medium' | 'Fast'>('Medium');
  const [draftFavBookId, setDraftFavBookId] = useState<string>('');
  const [draftGoal, setDraftGoal] = useState<number>(12);

  // Memory modal state
  const [activeMemoryBookId, setActiveMemoryBookId] = useState<string | null>(null);
  const [activeMemory, setActiveMemory] = useState<BookMemoryRecord | null>(null);
  const [newNoteText, setNewNoteText] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [memorySavedToast, setMemorySavedToast] = useState(false);
  const [memoriesVersion, setMemoriesVersion] = useState(0);

  const readingStatesMap = useMemo<Map<string, ReadingStateRecord>>(() => {
    if (!currentUser) return new Map();
    return new Map(
      getReadingStatesForUser(currentUser.id).map((s) => [s.bookId, s])
    );
  }, [currentUser, readingList]);

  const resolvedLibrary = useMemo(() => {
    return readingList
      .map((entry) => {
        const meta = resolveBookMeta(entry.bookId);
        if (!meta) return null;
        return {
          entry,
          meta,
          state: readingStatesMap.get(entry.bookId) ?? null,
        };
      })
      .filter(Boolean) as Array<{
      entry: ReadingListEntry;
      meta: ResolvedProfileBook;
      state: ReadingStateRecord | null;
    }>;
  }, [readingList, readingStatesMap]);

  const filteredCollection = useMemo(() => {
    if (collectionTab === 'All') return resolvedLibrary;
    return resolvedLibrary.filter((x) => x.entry.status === collectionTab);
  }, [resolvedLibrary, collectionTab]);

  // Deterministic suggestions based on >= 2 books in library (never auto-overwritten)
  const identitySuggestions = useMemo(() => {
    if (resolvedLibrary.length < 2) return null;
    const genreCounts = new Map<string, number>();
    const authorCounts = new Map<string, number>();
    for (const item of resolvedLibrary) {
      for (const g of item.meta.genres) {
        const clean = g.trim();
        if (clean) genreCounts.set(clean, (genreCounts.get(clean) ?? 0) + 1);
      }
      if (item.meta.author) {
        authorCounts.set(
          item.meta.author,
          (authorCounts.get(item.meta.author) ?? 0) + 1
        );
      }
    }
    const topGenres = [...genreCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([g]) => g);
    const topAuthors = [...authorCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([a]) => a);
    return { topGenres, topAuthors };
  }, [resolvedLibrary]);

  const userMemoriesMap = useMemo(() => {
    if (!currentUser) return {};
    void memoriesVersion;
    return getBookMemoriesForUser(currentUser.id);
  }, [currentUser, memoriesVersion]);

  const openEditProfile = () => {
    if (!profile) return;
    setDraftName(profile.fullName);
    setDraftUsername(profile.username);
    setDraftBio(profile.bio);
    setDraftAvatar(profile.avatarUrl);
    setEditingProfile(true);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const updated = saveUserProfile({
      ...profile,
      fullName: draftName.trim() || profile.fullName,
      username:
        draftUsername
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, '') || profile.username,
      bio: draftBio.trim(),
      avatarUrl: draftAvatar.trim(),
    });
    setProfile(updated);
    setEditingProfile(false);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftAvatar(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const openEditIdentity = () => {
    if (!profile) return;
    setDraftGenres(profile.favouriteGenres.join(', '));
    setDraftMoods(profile.preferredMoods.join(', '));
    setDraftAuthors(profile.favouriteAuthors.join(', '));
    setDraftPace(profile.preferredPace);
    setDraftFavBookId(profile.favouriteBookId || '');
    setDraftGoal(profile.readingGoal || 12);
    setEditingIdentity(true);
  };

  const handleSaveIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const splitCsv = (val: string) =>
      val
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    const updated = saveUserProfile({
      ...profile,
      favouriteGenres: splitCsv(draftGenres),
      preferredMoods: splitCsv(draftMoods),
      favouriteAuthors: splitCsv(draftAuthors),
      preferredPace: draftPace,
      favouriteBookId: draftFavBookId || null,
      readingGoal: Math.max(1, Math.min(365, Number(draftGoal) || 12)),
    });
    setProfile(updated);
    setEditingIdentity(false);
  };

  const openMemoryForBook = (bookId: string) => {
    if (!currentUser) return;
    setActiveMemoryBookId(bookId);
    setActiveMemory(getBookMemory(currentUser.id, bookId));
    setNewNoteText('');
    setEditingNoteId(null);
    setMemorySavedToast(false);
  };

  const handleSaveMemoryFields = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMemory) return;
    const saved = saveBookMemory(activeMemory);
    setActiveMemory(saved);
    setMemoriesVersion((v) => v + 1);
    setMemorySavedToast(true);
    setTimeout(() => setMemorySavedToast(false), 2000);
  };

  const handleAddNote = () => {
    if (!currentUser || !activeMemoryBookId || !newNoteText.trim()) return;
    const updated = addPersonalNote(
      currentUser.id,
      activeMemoryBookId,
      newNoteText
    );
    setActiveMemory(updated);
    setNewNoteText('');
    setMemoriesVersion((v) => v + 1);
  };

  const handleSaveEditedNote = (noteId: string) => {
    if (!currentUser || !activeMemoryBookId || !editingNoteText.trim()) return;
    const updated = updatePersonalNote(
      currentUser.id,
      activeMemoryBookId,
      noteId,
      editingNoteText
    );
    setActiveMemory(updated);
    setEditingNoteId(null);
    setEditingNoteText('');
    setMemoriesVersion((v) => v + 1);
  };

  const handleDeleteNote = (noteId: string) => {
    if (!currentUser || !activeMemoryBookId) return;
    const updated = deletePersonalNote(
      currentUser.id,
      activeMemoryBookId,
      noteId
    );
    setActiveMemory(updated);
    setMemoriesVersion((v) => v + 1);
  };

  const activeMemoryBook = activeMemoryBookId
    ? resolveBookMeta(activeMemoryBookId)
    : null;
  const activeMemoryEntry = activeMemoryBookId
    ? readingList.find((r) => r.bookId === activeMemoryBookId) ?? null
    : null;
  const activeMemoryState = activeMemoryBookId
    ? readingStatesMap.get(activeMemoryBookId) ?? null
    : null;
  const activeBookHighlights = useMemo(() => {
    if (!currentUser || !activeMemoryBookId) return [];
    return getHighlightsForBook(currentUser.id, activeMemoryBookId);
  }, [currentUser, activeMemoryBookId]);
  const activeBookBookmarks = useMemo(() => {
    if (!currentUser || !activeMemoryBookId) return [];
    return getBookmarksForBook(currentUser.id, activeMemoryBookId);
  }, [currentUser, activeMemoryBookId]);

  const initials = (profile?.fullName || currentUser?.name || 'R')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#292723] flex flex-col">
      <EditorialPageNav
        currentRoute="/profile"
        currentUser={currentUser}
        readingListCount={readingList.length}
        onNavigate={onNavigate}
        onSignOut={onSignOut}
      />

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-5 sm:px-8 py-12 sm:py-16">
        {authLoading ? (
          <div className="py-24 text-center text-[14px] text-[#77736C]">
            Restoring your reading profile…
          </div>
        ) : !currentUser || !profile ? (
          <div className="border border-[#E7E3DC] bg-[#F7F5F0] p-8 sm:p-12 max-w-[680px]">
            <Lock className="w-6 h-6 text-[#77736C] mb-4" strokeWidth={1.6} />
            <h1 className="font-serif-editorial font-semibold text-[32px] leading-[1.08] text-[#292723]">
              Sign in to view your reading profile.
            </h1>
            <p className="mt-3 text-[14.5px] leading-[1.65] text-[#77736C]">
              Your reading identity, personal notes, and book memories are private to your account.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/signin?redirect=%2Fprofile')}
                className="press-btn inline-flex items-center gap-2 px-5 py-2.5 bg-[#292723] text-[#FFFFFF] text-[13.5px] font-medium hover:bg-[#3c3b36] transition-colors"
              >
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/signup?redirect=%2Fprofile')}
                className="press-btn px-5 py-2.5 border border-[#E7E3DC] bg-[#FFFFFF] text-[#292723] text-[13.5px] font-medium hover:border-[#292723] transition-colors"
              >
                Create Account
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* ── Profile Header ── */}
            <section className="flex flex-col md:flex-row md:items-start justify-between gap-8">
              <div className="flex items-start gap-6 max-w-[760px]">
                <div className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 border border-[#E7E3DC] bg-[#F7F5F0] overflow-hidden flex items-center justify-center">
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-serif-editorial text-[28px] font-semibold text-[#292723]">
                      {initials}
                    </span>
                  )}
                </div>

                <div>
                  <div className="text-[11.5px] uppercase tracking-[0.15em] text-[#77736C]">
                    Personal Reading Profile
                  </div>
                  <ClipTextLines
                    lines={[profile.fullName]}
                    as="h1"
                    className="font-serif-editorial font-semibold text-[#292723] leading-[1.04] tracking-[-0.025em] mt-1"
                    style={{ fontSize: 'clamp(34px, 4vw, 52px)' }}
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#77736C]">
                    <span>@{profile.username}</span>
                    <span className="inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      {profile.email}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      Joined{' '}
                      {new Date(profile.joinedAt).toLocaleDateString('en-US', {
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                  <p className="mt-3 text-[15px] leading-[1.6] text-[#292723]/85 max-w-[58ch]">
                    {profile.bio ||
                      'Add a short reading bio to capture what draws you to the books you keep.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={openEditProfile}
                  className="press-btn inline-flex items-center gap-2 px-4 py-2 border border-[#E7E3DC] bg-[#FFFFFF] hover:border-[#292723] text-[13px] font-medium text-[#292723] transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/stats')}
                  className="press-btn inline-flex items-center gap-2 px-4 py-2 bg-[#292723] text-[#FFFFFF] hover:bg-[#3c3b36] text-[13px] font-medium transition-colors"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Reading Stats</span>
                </button>
              </div>
            </section>

            <EditorialRule className="my-9" />

            {/* ── Reading Identity ── */}
            <section className="border border-[#E7E3DC] bg-[#F7F5F0] p-6 sm:p-8 mb-12">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#77736C]">
                    Reading Identity
                  </div>
                  <h2 className="font-serif-editorial font-semibold text-[28px] leading-tight text-[#292723] mt-1">
                    How you read & what stays with you.
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={openEditIdentity}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E7E3DC] bg-[#FFFFFF] hover:border-[#292723] text-[12.5px] font-medium text-[#292723]"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Preferences</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 text-[13.5px]">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.11em] text-[#77736C] mb-1">
                    Favourite Genres
                  </div>
                  <div className="text-[#292723] font-medium">
                    {profile.favouriteGenres.length > 0
                      ? profile.favouriteGenres.join(' · ')
                      : 'Not set yet'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.11em] text-[#77736C] mb-1">
                    Preferred Moods
                  </div>
                  <div className="text-[#292723] font-medium">
                    {profile.preferredMoods.length > 0
                      ? profile.preferredMoods.join(' · ')
                      : 'Not set yet'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.11em] text-[#77736C] mb-1">
                    Favourite Authors
                  </div>
                  <div className="text-[#292723] font-medium">
                    {profile.favouriteAuthors.length > 0
                      ? profile.favouriteAuthors.join(' · ')
                      : 'Not set yet'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.11em] text-[#77736C] mb-1">
                    Preferred Pace
                  </div>
                  <div className="text-[#292723] font-medium">
                    {profile.preferredPace}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.11em] text-[#77736C] mb-1">
                    Favourite Book
                  </div>
                  <div className="text-[#292723] font-medium">
                    {profile.favouriteBookId
                      ? resolveBookMeta(profile.favouriteBookId)?.title ||
                        'Selected'
                      : 'Not selected yet'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.11em] text-[#77736C] mb-1">
                    Annual Reading Goal
                  </div>
                  <div className="text-[#292723] font-medium tabular-nums">
                    {profile.readingGoal} books / year
                  </div>
                </div>
              </div>

              {identitySuggestions &&
                (profile.favouriteGenres.length === 0 ||
                  profile.favouriteAuthors.length === 0) && (
                  <div className="mt-6 pt-5 border-t border-[#E7E3DC] flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[#77736C]">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#292723]" />
                      Suggested from your library:{' '}
                      <strong className="text-[#292723] font-medium">
                        {identitySuggestions.topGenres.join(', ')}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = saveUserProfile({
                          ...profile,
                          favouriteGenres:
                            profile.favouriteGenres.length > 0
                              ? profile.favouriteGenres
                              : identitySuggestions.topGenres,
                          favouriteAuthors:
                            profile.favouriteAuthors.length > 0
                              ? profile.favouriteAuthors
                              : identitySuggestions.topAuthors,
                        });
                        setProfile(next);
                      }}
                      className="text-[#292723] underline underline-offset-4 hover:opacity-70"
                    >
                      Apply suggestions
                    </button>
                  </div>
                )}
            </section>

            {/* ── Personal Reading Collection ── */}
            <section>
              <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#77736C]">
                    Personal Collection
                  </div>
                  <h2 className="font-serif-editorial font-semibold text-[30px] leading-tight text-[#292723] mt-1">
                    Your Books & Reading Memories
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('/library')}
                  className="text-[13px] text-[#292723] underline underline-offset-4 hover:text-[#77736C]"
                >
                  Manage full library
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-6">
                {COLLECTION_TABS.map((tab) => {
                  const active = collectionTab === tab;
                  const count =
                    tab === 'All'
                      ? resolvedLibrary.length
                      : resolvedLibrary.filter((x) => x.entry.status === tab)
                          .length;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setCollectionTab(tab)}
                      className={`px-3.5 py-2 text-[13px] border whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[#292723] text-[#FFFFFF] border-[#292723]'
                          : 'bg-[#FFFFFF] text-[#292723] border-[#E7E3DC] hover:border-[#292723]/50'
                      }`}
                    >
                      {tab === 'Finished'
                        ? `Completed (${count})`
                        : tab === 'Reading'
                          ? `Currently Reading (${count})`
                          : `${tab} (${count})`}
                    </button>
                  );
                })}
              </div>

              {filteredCollection.length === 0 ? (
                <div className="border border-[#E7E3DC] bg-[#F7F5F0] p-10 text-center">
                  <p className="font-serif-editorial text-[24px] text-[#292723]">
                    No books in this section yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('/explore')}
                    className="press-btn mt-4 inline-flex items-center gap-2 px-5 py-2.5 bg-[#292723] text-[#FFFFFF] text-[13px] font-medium"
                  >
                    <span>Explore Books</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredCollection.map(({ entry, meta, state }) => {
                    const mem = userMemoriesMap[meta.id];
                    const hasMemory = Boolean(
                      mem &&
                        (mem.whySaved ||
                          mem.privateReflection ||
                          mem.personalNotes.length > 0)
                    );
                    return (
                      <article
                        key={meta.id}
                        className="border border-[#E7E3DC] bg-[#FFFFFF] p-5 flex gap-5"
                      >
                        <div className="w-[84px] aspect-[3/4] shrink-0 border border-[#E7E3DC] bg-[#F7F5F0] overflow-hidden">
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

                        <div className="min-w-0 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.1em] text-[#77736C]">
                              <span>{entry.status}</span>
                              {state?.lastReadAt && (
                                <span>
                                  {new Date(state.lastReadAt).toLocaleDateString(
                                    'en-US',
                                    { month: 'short', day: 'numeric' }
                                  )}
                                </span>
                              )}
                            </div>
                            <h3 className="font-serif-editorial font-semibold text-[20px] leading-tight text-[#292723] mt-1">
                              {meta.title}
                            </h3>
                            <p className="text-[13px] text-[#77736C] mt-0.5">
                              {meta.author}
                            </p>

                            {meta.contentAvailable && state && (
                              <div className="mt-3 space-y-1">
                                <div className="flex items-center justify-between text-[11.5px] text-[#77736C]">
                                  <span>
                                    Page {state.currentPageIndex + 1} /{' '}
                                    {state.totalDigitalPages || '—'}
                                    {state.furthestDigitalPageIndex !== undefined &&
                                      state.furthestDigitalPageIndex >
                                        state.currentPageIndex &&
                                      ` · Furthest p.${state.furthestDigitalPageIndex + 1}`}
                                  </span>
                                  <span className="font-medium text-[#292723] tabular-nums">
                                    {state.progressPercentage}%
                                  </span>
                                </div>
                                <div className="h-[3px] bg-[#E7E3DC] overflow-hidden">
                                  <div
                                    className="h-full bg-[#292723]"
                                    style={{
                                      width: `${Math.min(100, state.progressPercentage)}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="mt-4 pt-3 border-t border-[#E7E3DC] flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                            {meta.contentAvailable ? (
                              <button
                                type="button"
                                onClick={() => onNavigate(`/read/${meta.id}`)}
                                className="inline-flex items-center gap-1.5 font-medium text-[#292723] hover:opacity-70"
                              >
                                <BookMarked className="w-3.5 h-3.5" />
                                <span>
                                  {state && state.currentPageIndex > 0
                                    ? 'Continue Reading'
                                    : 'Start Reading'}
                                </span>
                              </button>
                            ) : (
                              <span className="text-[11px] uppercase tracking-[0.08em] text-[#77736C]">
                                Tracking Only
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => openMemoryForBook(meta.id)}
                              className="text-[#292723] underline underline-offset-4 hover:text-[#77736C]"
                            >
                              {hasMemory ? 'View & Edit Memories' : 'Add Memory & Notes'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* ── Edit Profile Modal ── */}
      {editingProfile && profile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-[500px] bg-[#FFFFFF] border border-[#E7E3DC] p-6 sm:p-8 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-serif-editorial font-semibold text-[26px] text-[#292723]">
                Edit Profile
              </h2>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="p-1 text-[#77736C] hover:text-[#292723]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] text-[14px] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                  Username
                </label>
                <input
                  type="text"
                  value={draftUsername}
                  onChange={(e) => setDraftUsername(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] text-[14px] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                  Reading Bio
                </label>
                <textarea
                  rows={3}
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value)}
                  placeholder="What kind of stories stay with you?"
                  className="w-full px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] text-[14px] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1.5">
                  Profile Picture
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3 py-2 border border-[#E7E3DC] bg-[#F7F5F0] hover:border-[#292723] text-[12.5px] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </label>
                  {draftAvatar && (
                    <button
                      type="button"
                      onClick={() => setDraftAvatar('')}
                      className="text-[12px] text-[#77736C] underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="px-4 py-2 border border-[#E7E3DC] text-[13px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#292723] text-[#FFFFFF] text-[13px] font-medium"
                >
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Edit Reading Identity Modal ── */}
      {editingIdentity && profile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-[540px] max-h-[90vh] overflow-y-auto bg-[#FFFFFF] border border-[#E7E3DC] p-6 sm:p-8 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-serif-editorial font-semibold text-[26px] text-[#292723]">
                Reading Preferences
              </h2>
              <button
                type="button"
                onClick={() => setEditingIdentity(false)}
                className="p-1 text-[#77736C] hover:text-[#292723]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveIdentity} className="space-y-4">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                  Favourite Genres (comma-separated)
                </label>
                <input
                  type="text"
                  value={draftGenres}
                  onChange={(e) => setDraftGenres(e.target.value)}
                  placeholder="Classical Literature, Mystery, Essays"
                  className="w-full px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] text-[14px] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                  Preferred Moods (comma-separated)
                </label>
                <input
                  type="text"
                  value={draftMoods}
                  onChange={(e) => setDraftMoods(e.target.value)}
                  placeholder="Reflective, Mysterious, Emotional"
                  className="w-full px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] text-[14px] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                  Favourite Authors (comma-separated)
                </label>
                <input
                  type="text"
                  value={draftAuthors}
                  onChange={(e) => setDraftAuthors(e.target.value)}
                  placeholder="Jane Austen, Mary Shelley"
                  className="w-full px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] text-[14px] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                    Preferred Pace
                  </label>
                  <select
                    value={draftPace}
                    onChange={(e) =>
                      setDraftPace(e.target.value as 'Slow' | 'Medium' | 'Fast')
                    }
                    className="w-full px-3 py-2 border border-[#E7E3DC] bg-[#FFFFFF] text-[14px]"
                  >
                    <option value="Slow">Slow</option>
                    <option value="Medium">Medium</option>
                    <option value="Fast">Fast</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                    Annual Reading Goal
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={draftGoal}
                    onChange={(e) => setDraftGoal(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-[#E7E3DC] text-[14px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                  Favourite Book
                </label>
                <select
                  value={draftFavBookId}
                  onChange={(e) => setDraftFavBookId(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E7E3DC] bg-[#FFFFFF] text-[14px]"
                >
                  <option value="">None selected</option>
                  {resolvedLibrary.map((item) => (
                    <option key={item.meta.id} value={item.meta.id}>
                      {item.meta.title} — {item.meta.author}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingIdentity(false)}
                  className="px-4 py-2 border border-[#E7E3DC] text-[13px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#292723] text-[#FFFFFF] text-[13px] font-medium"
                >
                  Save Preferences
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Book Memory & Private Notes Modal ── */}
      {activeMemory && activeMemoryBook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-[680px] max-h-[90vh] overflow-y-auto bg-[#FFFFFF] border border-[#E7E3DC] p-6 sm:p-8 shadow-xl">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.12em] text-[#77736C]">
                  <Lock className="w-3 h-3" />
                  <span>Private Book Memory · Only Visible to You</span>
                </div>
                <h2 className="font-serif-editorial font-semibold text-[28px] leading-tight text-[#292723] mt-1">
                  {activeMemoryBook.title}
                </h2>
                <p className="text-[13.5px] text-[#77736C]">
                  {activeMemoryBook.author}
                  {activeMemoryEntry &&
                    ` · Added ${new Date(activeMemoryEntry.addedAt).toLocaleDateString()}`}
                  {activeMemoryState?.completedAt &&
                    ` · Completed ${new Date(activeMemoryState.completedAt).toLocaleDateString()}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveMemoryBookId(null)}
                className="p-1.5 text-[#77736C] hover:text-[#292723]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMemoryFields} className="space-y-4">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                  Why I Saved This Book
                </label>
                <textarea
                  rows={2}
                  value={activeMemory.whySaved}
                  onChange={(e) =>
                    setActiveMemory({ ...activeMemory, whySaved: e.target.value })
                  }
                  placeholder="What drew you to this book?"
                  className="w-full px-3 py-2 border border-[#E7E3DC] bg-[#F7F5F0] focus:border-[#292723] text-[13.5px] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                    Who Recommended It
                  </label>
                  <input
                    type="text"
                    value={activeMemory.recommendedBy}
                    onChange={(e) =>
                      setActiveMemory({
                        ...activeMemory,
                        recommendedBy: e.target.value,
                      })
                    }
                    placeholder="e.g. A friend, bookshop card..."
                    className="w-full px-3 py-2 border border-[#E7E3DC] bg-[#F7F5F0] focus:border-[#292723] text-[13.5px] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                    Where I Discovered It
                  </label>
                  <input
                    type="text"
                    value={activeMemory.discoverySource}
                    onChange={(e) =>
                      setActiveMemory({
                        ...activeMemory,
                        discoverySource: e.target.value,
                      })
                    }
                    placeholder="e.g. Secondhand shelf, library..."
                    className="w-full px-3 py-2 border border-[#E7E3DC] bg-[#F7F5F0] focus:border-[#292723] text-[13.5px] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                  My Expectations
                </label>
                <input
                  type="text"
                  value={activeMemory.expectations}
                  onChange={(e) =>
                    setActiveMemory({
                      ...activeMemory,
                      expectations: e.target.value,
                    })
                  }
                  placeholder="What did you expect before starting?"
                  className="w-full px-3 py-2 border border-[#E7E3DC] bg-[#F7F5F0] focus:border-[#292723] text-[13.5px] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.1em] text-[#77736C] mb-1">
                  Personal Reflection
                </label>
                <textarea
                  rows={3}
                  value={activeMemory.privateReflection}
                  onChange={(e) =>
                    setActiveMemory({
                      ...activeMemory,
                      privateReflection: e.target.value,
                    })
                  }
                  placeholder="How did this book feel to read?"
                  className="w-full px-3 py-2 border border-[#E7E3DC] bg-[#F7F5F0] focus:border-[#292723] text-[13.5px] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between">
                {memorySavedToast ? (
                  <span className="inline-flex items-center gap-1 text-[12.5px] text-[#292723]">
                    <Check className="w-3.5 h-3.5" />
                    Memory saved privately
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#292723] text-[#FFFFFF] text-[13px] font-medium hover:bg-[#3c3b36]"
                >
                  Save Memory
                </button>
              </div>
            </form>

            <EditorialRule className="my-6" />

            {/* Private Notes */}
            <div>
              <h3 className="font-serif-editorial font-semibold text-[21px] text-[#292723] mb-3">
                Private Notes ({activeMemory.personalNotes.length})
              </h3>
              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  placeholder="Write a private note about this book…"
                  className="flex-1 px-3 py-2 border border-[#E7E3DC] focus:border-[#292723] text-[13.5px] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddNote}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#292723] text-[#FFFFFF] text-[13px] font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Note</span>
                </button>
              </div>

              {activeMemory.personalNotes.length === 0 ? (
                <p className="text-[13px] text-[#77736C]">
                  No private notes yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {activeMemory.personalNotes.map((note) => (
                    <div
                      key={note.id}
                      className="border border-[#E7E3DC] bg-[#F7F5F0] p-3.5"
                    >
                      {editingNoteId === note.id ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={editingNoteText}
                            onChange={(e) => setEditingNoteText(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 border border-[#292723] bg-[#FFFFFF] text-[13px]"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEditedNote(note.id)}
                            className="px-3 py-1 bg-[#292723] text-[#FFFFFF] text-[12px]"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="px-3 py-1 border border-[#E7E3DC] text-[12px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[13.5px] text-[#292723]">
                              {note.content}
                            </p>
                            <div className="text-[11px] text-[#77736C] mt-1">
                              {new Date(note.updatedAt).toLocaleString()}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(note.id);
                                setEditingNoteText(note.content);
                              }}
                              aria-label="Edit note"
                              className="p-1 text-[#77736C] hover:text-[#292723]"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteNote(note.id)}
                              aria-label="Delete note"
                              className="p-1 text-[#77736C] hover:text-[#9A3412]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Saved Highlights & Bookmarks */}
            {(activeBookHighlights.length > 0 || activeBookBookmarks.length > 0) && (
              <>
                <EditorialRule className="my-6" />
                <div>
                  <h3 className="font-serif-editorial font-semibold text-[21px] text-[#292723] mb-3">
                    Saved Passages & Bookmarks
                  </h3>
                  <div className="space-y-2.5">
                    {activeBookHighlights.map((h) => (
                      <div
                        key={h.id}
                        className="border-l-2 border-[#292723] bg-[#F7F5F0] pl-3.5 pr-3 py-2.5"
                      >
                        <p className="font-serif-editorial italic text-[16px] text-[#292723]">
                          “{h.selectedText}”
                        </p>
                        {h.reflection && (
                          <p className="text-[12.5px] text-[#77736C] mt-1">
                            {h.reflection}
                          </p>
                        )}
                        <div className="text-[11px] text-[#77736C] mt-1">
                          {h.chapterTitle || h.chapterId}
                          {h.digitalPageIndex !== undefined &&
                            ` · Digital page ${h.digitalPageIndex + 1}`}
                        </div>
                      </div>
                    ))}
                    {activeBookBookmarks.map((b) => (
                      <div
                        key={b.id}
                        className="border border-[#E7E3DC] px-3 py-2 text-[12.5px] text-[#292723] flex items-center justify-between"
                      >
                        <span>
                          Bookmark: {b.chapterTitle || b.chapterId} · Digital page{' '}
                          {b.digitalPageIndex + 1}
                        </span>
                        <span className="text-[11px] text-[#77736C]">
                          {new Date(b.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
