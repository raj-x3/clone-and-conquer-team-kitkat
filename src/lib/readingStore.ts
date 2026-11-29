/**
 * readingStore.ts
 * Persists and loads ReadingStateRecord, ReaderBookmarks, and ReaderHighlights
 * into localStorage (small metadata) and nothing into book text (that stays in public/books/).
 */

import {
  ReadingStateRecord,
  ReaderBookmark,
  ReaderHighlight,
  ReaderSettings,
  DEFAULT_READER_SETTINGS,
} from '../types/reading';

const READING_STATES_KEY = 'folio-reading-states-v1';
const BOOKMARKS_KEY = 'folio-bookmarks-v1';
const HIGHLIGHTS_KEY = 'folio-highlights-v1';
const READER_SETTINGS_KEY = 'folio-reader-settings-v1';

// ── Helpers ───────────────────────────────────────────────────────────────────

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded — silently ignore
  }
}

// ── Reading States ─────────────────────────────────────────────────────────────

export function getAllReadingStates(): Record<string, ReadingStateRecord> {
  return safeRead<Record<string, ReadingStateRecord>>(READING_STATES_KEY, {});
}

export function getReadingState(userId: string, bookId: string): ReadingStateRecord | null {
  const all = getAllReadingStates();
  return all[`${userId}::${bookId}`] ?? null;
}

export function saveReadingState(state: ReadingStateRecord): void {
  const all = getAllReadingStates();
  all[state.id] = { ...state, lastReadAt: Date.now() };
  safeWrite(READING_STATES_KEY, all);
}

export function deleteReadingState(userId: string, bookId: string): void {
  const all = getAllReadingStates();
  delete all[`${userId}::${bookId}`];
  safeWrite(READING_STATES_KEY, all);
}

export function getReadingStatesForUser(userId: string): ReadingStateRecord[] {
  const all = getAllReadingStates();
  return Object.values(all).filter((s) => s.userId === userId);
}

// ── Bookmarks ─────────────────────────────────────────────────────────────────

export function getAllBookmarks(): ReaderBookmark[] {
  return safeRead<ReaderBookmark[]>(BOOKMARKS_KEY, []);
}

export function getBookmarksForBook(userId: string, bookId: string): ReaderBookmark[] {
  return getAllBookmarks().filter((b) => b.userId === userId && b.bookId === bookId);
}

export function saveBookmark(bookmark: ReaderBookmark): void {
  const all = getAllBookmarks();
  const idx = all.findIndex((b) => b.id === bookmark.id);
  if (idx >= 0) {
    all[idx] = bookmark;
  } else {
    all.push(bookmark);
  }
  safeWrite(BOOKMARKS_KEY, all);
}

export function deleteBookmark(id: string): void {
  const all = getAllBookmarks().filter((b) => b.id !== id);
  safeWrite(BOOKMARKS_KEY, all);
}

// ── Highlights ────────────────────────────────────────────────────────────────

export function getAllHighlights(): ReaderHighlight[] {
  return safeRead<ReaderHighlight[]>(HIGHLIGHTS_KEY, []);
}

export function getHighlightsForBook(userId: string, bookId: string): ReaderHighlight[] {
  return getAllHighlights().filter((h) => h.userId === userId && h.bookId === bookId);
}

export function saveHighlight(highlight: ReaderHighlight): void {
  const all = getAllHighlights();
  const idx = all.findIndex((h) => h.id === highlight.id);
  if (idx >= 0) {
    all[idx] = highlight;
  } else {
    all.push(highlight);
  }
  safeWrite(HIGHLIGHTS_KEY, all);
}

export function deleteHighlight(id: string): void {
  const all = getAllHighlights().filter((h) => h.id !== id);
  safeWrite(HIGHLIGHTS_KEY, all);
}

// ── Reader Settings ───────────────────────────────────────────────────────────

export function loadReaderSettings(): ReaderSettings {
  return safeRead<ReaderSettings>(READER_SETTINGS_KEY, DEFAULT_READER_SETTINGS);
}

export function saveReaderSettings(settings: ReaderSettings): void {
  safeWrite(READER_SETTINGS_KEY, settings);
}

// ── Unique ID generator ───────────────────────────────────────────────────────

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
