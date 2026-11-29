import { ExploreBook, findExploreBookById } from '../data/exploreCatalogue';

const EXTERNAL_BOOKS_KEY = 'folio-room-external-books-v1';

const memoryRegistry = new Map<string, ExploreBook>();

function loadStoredRegistry(): Record<string, ExploreBook> {
  try {
    const raw = localStorage.getItem(EXTERNAL_BOOKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ExploreBook>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function registerExternalBooks(books: ExploreBook[]): void {
  if (!books.length) return;
  const current = loadStoredRegistry();
  let changed = false;

  for (const book of books) {
    if (!book?.id) continue;
    memoryRegistry.set(book.id, book);
    if (!findExploreBookById(book.id)) {
      current[book.id] = book;
      changed = true;
    }
  }

  if (changed) {
    try {
      // Keep registry capped at 250 most recent external books
      const entries = Object.entries(current);
      const trimmed =
        entries.length > 250
          ? Object.fromEntries(entries.slice(entries.length - 250))
          : current;
      localStorage.setItem(EXTERNAL_BOOKS_KEY, JSON.stringify(trimmed));
    } catch {
      // ignore storage quota errors
    }
  }
}

export function resolveExploreBookById(bookId: string | null): ExploreBook | null {
  if (!bookId) return null;
  const staticBook = findExploreBookById(bookId);
  if (staticBook) return staticBook;

  const mem = memoryRegistry.get(bookId);
  if (mem) return mem;

  const stored = loadStoredRegistry();
  if (stored[bookId]) {
    memoryRegistry.set(bookId, stored[bookId]);
    return stored[bookId];
  }
  return null;
}

export function getCachedExternalBooks(): ExploreBook[] {
  const stored = loadStoredRegistry();
  return Object.values(stored);
}
