export type ReadingStatus = 'Want to Read' | 'Reading' | 'Finished' | 'Did Not Finish';

export type OwnedStatus = 'Owned · Hardcover' | 'Owned · Paperback' | 'Library Copy' | 'Borrowed';

export interface SavedPassage {
  id: string;
  quote: string;
  page?: string;
  chapter?: string;
  reflection?: string;
  collection?: string;
  tag?: string;
  bookImage?: string;
  isSample?: boolean;
  createdAt: number;
}

export interface BookJournalEntry {
  status: ReadingStatus;
  whySaved: string;
  recommendedBy?: string;
  discoveredWhere?: string;
  expectations?: string;
  privateNotes?: string;
  tags?: string[];
  dateSaved?: string;
  reminderDate?: string;
  reminderNote?: string;
  rating?: number; // Supports 0.25 increments
  dnfReason?: string;
  ownedStatus?: OwnedStatus;
  contentWarnings?: string[];
  reviewNote?: string;
  passages: SavedPassage[];
  updatedAt: number;
}

export type JournalMap = Record<string, BookJournalEntry>;

export interface ReadingGoalsState {
  annualTarget: number;
  monthlyTarget: number;
  weeklyPagesTarget: number;
  pagesLoggedThisWeek: number;
  booksFinishedExtra: number;
  joinedChallengeIds: string[];
  challengeProgress: Record<string, number>;
  upNextIds: string[];
}

export const DEFAULT_JOURNAL_ENTRY: BookJournalEntry = {
  status: 'Want to Read',
  whySaved: '',
  recommendedBy: '',
  discoveredWhere: '',
  expectations: '',
  privateNotes: '',
  tags: [],
  dateSaved: '',
  reminderDate: '',
  reminderNote: '',
  rating: 0,
  dnfReason: '',
  ownedStatus: 'Owned · Hardcover',
  contentWarnings: [],
  reviewNote: '',
  passages: [],
  updatedAt: 0,
};

export const DEFAULT_GOALS_STATE: ReadingGoalsState = {
  annualTarget: 24,
  monthlyTarget: 3,
  weeklyPagesTarget: 175,
  pagesLoggedThisWeek: 0,
  booksFinishedExtra: 0,
  joinedChallengeIds: ['four-genres', 'evening-habit'],
  challengeProgress: {
    'four-genres': 3,
    'evening-habit': 19,
    'small-press': 1,
  },
  upNextIds: ['piranesi', 'the-remains-of-the-day', 'braiding-sweetgrass', 'persuasion'],
};

export type RightsStatus =
  | 'verified-public-domain'
  | 'tracking-only'
  | 'preview-only'
  | 'user-authorized';

export type AccessType = 'FREE TO READ' | 'TRACKING ONLY' | 'PREVIEW ONLY';

export interface CatalogBookSource {
  name: string;
  url: string;
  license: string;
  attribution: string;
}

export interface CatalogBookRecord {
  id: string;
  title: string;
  author: string;
  cover: string;
  description: string;
  genre: string[];
  moods: string[];
  pace: 'slow' | 'medium' | 'fast';
  publicationYear: number;
  contentFile: string | null;
  contentAvailable: boolean;
  rightsStatus: RightsStatus;
  accessType: AccessType;
  source: CatalogBookSource;
}

export interface ReadingStateRecord {
  id: string;
  userId: string;
  bookId: string;
  status: ReadingStatus;
  currentChapterId: string;
  currentPageIndex: number;
  totalDigitalPages: number;
  currentWordOffset: number;
  furthestReadWordOffset: number;
  totalWordCount: number;
  progressPercentage: number;
  lastReadAt: number;
  completedAt: number | null;
  furthestDigitalPageIndex?: number;
}

export interface ReaderBookmark {
  id: string;
  userId: string;
  bookId: string;
  chapterId: string;
  chapterTitle?: string;
  textOffset: number;
  digitalPageIndex: number;
  note: string;
  createdAt: number;
}

export type HighlightColor = 'amber' | 'sage' | 'rose';

export interface ReaderHighlight {
  id: string;
  userId: string;
  bookId: string;
  chapterId: string;
  chapterTitle?: string;
  startOffset: number;
  endOffset: number;
  selectedText: string;
  reflection: string;
  color: HighlightColor;
  digitalPageIndex?: number;
  createdAt: number;
}

export interface CustomBookRecord {
  id: string;
  userId: string;
  title: string;
  author: string;
  cover: string;
  genre: string[];
  moods: string[];
  pace: 'Slow' | 'Medium' | 'Fast';
  description: string;
  contentReference: string | null;
  contentAvailable: boolean;
  rightsConfirmation: boolean;
  createdAt: number;
}

export type ReaderTheme = 'light' | 'sepia' | 'dark';
export type ReaderFontFamily = 'serif' | 'sans';
export type ReaderWidth = 'narrow' | 'medium' | 'wide';

export interface ReaderSettings {
  fontSize: number; // 15 - 24
  fontFamily: ReaderFontFamily;
  lineHeight: number; // 1.45 - 2.0
  readingWidth: ReaderWidth;
  theme: ReaderTheme;
}

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  fontSize: 19,
  fontFamily: 'serif',
  lineHeight: 1.72,
  readingWidth: 'medium',
  theme: 'light',
};

export interface UserProfileRecord {
  userId: string;
  fullName: string;
  username: string;
  email: string;
  avatarUrl: string;
  bio: string;
  favouriteGenres: string[];
  preferredMoods: string[];
  favouriteAuthors: string[];
  preferredPace: 'Slow' | 'Medium' | 'Fast';
  favouriteBookId: string | null;
  readingGoal: number;
  joinedAt: number;
  updatedAt: number;
}

export interface PersonalNoteItem {
  id: string;
  content: string;
  chapterTitle?: string;
  createdAt: number;
  updatedAt: number;
}

export interface BookMemoryRecord {
  id: string;
  userId: string;
  bookId: string;
  whySaved: string;
  recommendedBy: string;
  discoverySource: string;
  expectations: string;
  privateReflection: string;
  personalNotes: PersonalNoteItem[];
  createdAt: number;
  updatedAt: number;
}


