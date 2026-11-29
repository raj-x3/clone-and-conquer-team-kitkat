/**
 * customBooksStore.ts
 * Persists user-added custom books (metadata in localStorage, optional text in IndexedDB).
 */

import { CustomBookRecord } from '../types/reading';

const CUSTOM_BOOKS_KEY = 'folio-custom-books-v1';

export function getAllCustomBooks(): CustomBookRecord[] {
  try {
    const raw = localStorage.getItem(CUSTOM_BOOKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomBookRecord[]) : [];
  } catch {
    return [];
  }
}

export function getCustomBooksForUser(userId: string): CustomBookRecord[] {
  return getAllCustomBooks().filter((b) => b.userId === userId);
}

export function getCustomBookById(bookId: string): CustomBookRecord | null {
  return getAllCustomBooks().find((b) => b.id === bookId) ?? null;
}

export function saveCustomBook(book: CustomBookRecord): void {
  const all = getAllCustomBooks();
  const idx = all.findIndex((b) => b.id === book.id);
  if (idx >= 0) {
    all[idx] = book;
  } else {
    all.unshift(book);
  }
  try {
    localStorage.setItem(CUSTOM_BOOKS_KEY, JSON.stringify(all));
  } catch {
    // ignore storage quota errors
  }
}

export function deleteCustomBook(bookId: string): void {
  const all = getAllCustomBooks().filter((b) => b.id !== bookId);
  try {
    localStorage.setItem(CUSTOM_BOOKS_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}
