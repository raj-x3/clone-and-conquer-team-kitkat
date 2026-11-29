/**
 * profileStore.ts
 * User-isolated storage for UserProfileRecord and BookMemoryRecord (+ PersonalNoteItem).
 * Each user's records are keyed strictly by userId so accounts never leak data across sessions.
 */

import { SessionUser } from './authStore';
import {
  BookMemoryRecord,
  PersonalNoteItem,
  UserProfileRecord,
} from '../types/reading';
import { newId } from './readingStore';

function profileKey(userId: string): string {
  return `folio-profile-${userId}-v1`;
}

function memoriesKey(userId: string): string {
  return `folio-memories-${userId}-v1`;
}

export function createDefaultProfile(user: SessionUser): UserProfileRecord {
  const baseUsername = (user.email?.split('@')[0] || user.name || 'reader')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 24);

  return {
    userId: user.id,
    fullName: user.name,
    username: baseUsername || 'reader',
    email: user.email,
    avatarUrl: user.photoURL || '',
    bio: '',
    favouriteGenres: [],
    preferredMoods: [],
    favouriteAuthors: [],
    preferredPace: 'Medium',
    favouriteBookId: null,
    readingGoal: 12,
    joinedAt: user.createdAt || Date.now(),
    updatedAt: Date.now(),
  };
}

export function getUserProfile(user: SessionUser): UserProfileRecord {
  try {
    const raw = localStorage.getItem(profileKey(user.id));
    if (raw) {
      const parsed = JSON.parse(raw) as UserProfileRecord;
      if (parsed && parsed.userId === user.id) {
        return {
          ...createDefaultProfile(user),
          ...parsed,
          email: user.email || parsed.email,
        };
      }
    }
  } catch {
    // ignore storage read errors
  }
  const initial = createDefaultProfile(user);
  saveUserProfile(initial);
  return initial;
}

export function saveUserProfile(profile: UserProfileRecord): UserProfileRecord {
  const next: UserProfileRecord = {
    ...profile,
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(profileKey(profile.userId), JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function getBookMemoriesForUser(
  userId: string
): Record<string, BookMemoryRecord> {
  try {
    const raw = localStorage.getItem(memoriesKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, BookMemoryRecord>;
    if (!parsed || typeof parsed !== 'object') return {};
    // Enforce userId isolation on read
    const safe: Record<string, BookMemoryRecord> = {};
    for (const [bookId, rec] of Object.entries(parsed)) {
      if (rec && rec.userId === userId) {
        safe[bookId] = rec;
      }
    }
    return safe;
  } catch {
    return {};
  }
}

export function getBookMemory(
  userId: string,
  bookId: string
): BookMemoryRecord {
  const all = getBookMemoriesForUser(userId);
  if (all[bookId]) return all[bookId];
  const now = Date.now();
  return {
    id: `${userId}::${bookId}`,
    userId,
    bookId,
    whySaved: '',
    recommendedBy: '',
    discoverySource: '',
    expectations: '',
    privateReflection: '',
    personalNotes: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function saveBookMemory(memory: BookMemoryRecord): BookMemoryRecord {
  const all = getBookMemoriesForUser(memory.userId);
  const next: BookMemoryRecord = {
    ...memory,
    updatedAt: Date.now(),
  };
  all[memory.bookId] = next;
  try {
    localStorage.setItem(memoriesKey(memory.userId), JSON.stringify(all));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function addPersonalNote(
  userId: string,
  bookId: string,
  content: string,
  chapterTitle?: string
): BookMemoryRecord {
  const mem = getBookMemory(userId, bookId);
  const now = Date.now();
  const note: PersonalNoteItem = {
    id: newId(),
    content: content.trim(),
    chapterTitle,
    createdAt: now,
    updatedAt: now,
  };
  return saveBookMemory({
    ...mem,
    personalNotes: [note, ...mem.personalNotes],
  });
}

export function updatePersonalNote(
  userId: string,
  bookId: string,
  noteId: string,
  content: string
): BookMemoryRecord {
  const mem = getBookMemory(userId, bookId);
  return saveBookMemory({
    ...mem,
    personalNotes: mem.personalNotes.map((n) =>
      n.id === noteId ? { ...n, content: content.trim(), updatedAt: Date.now() } : n
    ),
  });
}

export function deletePersonalNote(
  userId: string,
  bookId: string,
  noteId: string
): BookMemoryRecord {
  const mem = getBookMemory(userId, bookId);
  return saveBookMemory({
    ...mem,
    personalNotes: mem.personalNotes.filter((n) => n.id !== noteId),
  });
}
