import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { CATALOGUE_SUMMARIES } from './src/data/catalogueSummary.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const VALID_IDS = new Set(CATALOGUE_SUMMARIES.map((b) => b.id));

type BookSource =
  | 'Folio Room'
  | 'Open Library'
  | 'Google Books'
  | 'Project Gutenberg';

interface NormalizedExternalBook {
  id: string;
  index: number;
  title: string;
  author: string;
  category: 'Fiction' | 'Mystery' | 'Romance' | 'Nonfiction';
  moods: string[];
  pace: 'Slow' | 'Medium' | 'Fast';
  pages: number;
  year: number;
  format: 'Hardcover' | 'Paperback';
  colors: {
    cover: string;
    spine: string;
    endpaper: string;
    ink: string;
    mutedInk: string;
  };
  note: string;
  description: string;
  baseTilt: number;
  seed: number;
  coverImage: string;
  artPlacement: 'svg-cover';
  exploreCategories: string[];
  primaryType: 'Fiction' | 'Nonfiction';
  exploreMoods: string[];
  isbn: string;
  contentWarnings: string[];
  source: BookSource;
  matchReason?: string;
  externalUrl?: string;
}

const PALETTES = [
  { cover: '#1E3148', spine: '#132030', endpaper: '#E8DFC8', ink: '#F5EFE2', mutedInk: '#B8C6D6' },
  { cover: '#7D2E29', spine: '#541D1A', endpaper: '#F0DFB8', ink: '#FAF5EC', mutedInk: '#E6C6C1' },
  { cover: '#273E33', spine: '#192921', endpaper: '#EAD785', ink: '#F4F1EA', mutedInk: '#B8CCC1' },
  { cover: '#E9E3D5', spine: '#B6AC98', endpaper: '#1E2A38', ink: '#1D2229', mutedInk: '#5F6369' },
  { cover: '#C97236', spine: '#8A481E', endpaper: '#2A1A12', ink: '#FAF4EB', mutedInk: '#F4D8C1' },
  { cover: '#342B38', spine: '#221C25', endpaper: '#E4C878', ink: '#F5EFE4', mutedInk: '#C4B9C9' },
  { cover: '#DFCED1', spine: '#6A3842', endpaper: '#3B1F25', ink: '#3B1F25', mutedInk: '#6E4C53' },
  { cover: '#21272D', spine: '#14181C', endpaper: '#D9A85B', ink: '#F4F1EA', mutedInk: '#B7BDC2' },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function makeFallbackCoverSvg(title: string, palette: (typeof PALETTES)[number]): string {
  const h = hashString(title);
  const cx = 120 + (h % 60);
  const cy = 225 + ((h >> 4) % 40);
  const r = 42 + ((h >> 8) % 24);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
    <rect width="300" height="398" fill="${palette.cover}"/>
    <rect x="20" y="20" width="260" height="358" stroke="${palette.endpaper}" stroke-opacity="0.28" stroke-width="1"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" stroke="${palette.endpaper}" stroke-opacity="0.65" stroke-width="1.5"/>
    <circle cx="${300 - cx}" cy="${cy + 16}" r="${Math.round(r * 0.62)}" fill="${palette.endpaper}" fill-opacity="0.18"/>
    <line x1="48" y1="322" x2="252" y2="322" stroke="${palette.endpaper}" stroke-opacity="0.35" stroke-width="1"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 120);
  return cleaned || `book-${Date.now()}`;
}

function mapSubjectToCategories(rawSubjects: string[]): {
  category: 'Fiction' | 'Mystery' | 'Romance' | 'Nonfiction';
  exploreCategories: string[];
  primaryType: 'Fiction' | 'Nonfiction';
} {
  const joined = rawSubjects.join(' ').toLowerCase();
  const cats = new Set<string>();
  let primaryType: 'Fiction' | 'Nonfiction' = 'Fiction';
  let category: 'Fiction' | 'Mystery' | 'Romance' | 'Nonfiction' = 'Fiction';

  if (joined.includes('mystery') || joined.includes('thriller') || joined.includes('detective') || joined.includes('crime')) {
    category = 'Mystery';
    cats.add('Mystery & Thriller');
  }
  if (joined.includes('romance') || joined.includes('love stories')) {
    if (category === 'Fiction') category = 'Romance';
    cats.add('Romance');
  }
  if (joined.includes('fantasy') || joined.includes('magic') || joined.includes('myth')) {
    cats.add('Fantasy');
  }
  if (joined.includes('science fiction') || joined.includes('sci-fi') || joined.includes('dystopia') || joined.includes('space')) {
    cats.add('Science Fiction');
  }
  if (joined.includes('poetry') || joined.includes('poems')) {
    cats.add('Poetry');
  }
  if (joined.includes('biography') || joined.includes('memoir') || joined.includes('autobiography')) {
    category = 'Nonfiction';
    primaryType = 'Nonfiction';
    cats.add('Biography');
    cats.add('Nonfiction');
  }
  if (joined.includes('history') || joined.includes('historical')) {
    if (!joined.includes('historical fiction')) {
      category = 'Nonfiction';
      primaryType = 'Nonfiction';
      cats.add('Nonfiction');
    }
    cats.add('History');
  }
  if (joined.includes('psychology') || joined.includes('philosophy') || joined.includes('self-help') || joined.includes('mindfulness')) {
    category = 'Nonfiction';
    primaryType = 'Nonfiction';
    cats.add('Psychology & Self-Help');
    cats.add('Nonfiction');
  }
  if (joined.includes('essay') || joined.includes('nonfiction') || joined.includes('non-fiction') || joined.includes('science') || joined.includes('nature')) {
    category = 'Nonfiction';
    primaryType = 'Nonfiction';
    cats.add('Nonfiction');
  }

  if (primaryType === 'Fiction') {
    cats.add('Fiction');
    if (cats.size === 1 || joined.includes('classic') || joined.includes('literary')) {
      cats.add('Literary Fiction');
    }
  }

  return {
    category,
    exploreCategories: Array.from(cats),
    primaryType,
  };
}

interface EmotionRule {
  label: string;
  triggers: string[];
  moods: string[];
  libraryQueries: string[];
  reasonHint: string;
}

const EMOTION_LEXICON: EmotionRule[] = [
  {
    label: 'Solitude & Loneliness',
    triggers: ['lonely', 'loneliness', 'alone', 'isolated', 'isolation', 'solitude', 'empty', 'homesick'],
    moods: ['Emotional', 'Thought-provoking', 'Mysterious'],
    libraryQueries: ['solitude loneliness literary fiction', 'quiet reflection isolation novel'],
    reasonHint: 'explores solitude, quiet longing and finding belonging',
  },
  {
    label: 'Heartbreak & Grief',
    triggers: ['heartbreak', 'heartbroken', 'breakup', 'grief', 'grieving', 'loss', 'mourning', 'sad', 'cry', 'tears', 'sorrow', 'melancholy'],
    moods: ['Emotional', 'Thought-provoking'],
    libraryQueries: ['grief healing love loss fiction', 'melancholy emotional novel'],
    reasonHint: 'moves tenderly through loss, memory and emotional healing',
  },
  {
    label: 'Anxiety & Seeking Calm',
    triggers: ['anxious', 'anxiety', 'stressed', 'stress', 'overwhelmed', 'panic', 'calm', 'peace', 'peaceful', 'soothing', 'gentle', 'comfort', 'comforting', 'cozy'],
    moods: ['Relaxing', 'Uplifting'],
    libraryQueries: ['cozy gentle comforting fiction', 'nature mindfulness calm essays'],
    reasonHint: 'offers calm pacing, warmth and unhurried stillness',
  },
  {
    label: 'Hope & Uplift',
    triggers: ['hope', 'hopeful', 'uplifting', 'joy', 'happy', 'cheerful', 'inspire', 'inspired', 'inspiring', 'purpose', 'meaning', 'resilience', 'bright'],
    moods: ['Uplifting', 'Emotional'],
    libraryQueries: ['hopeful uplifting human spirit fiction', 'meaning purpose memoir'],
    reasonHint: 'carries quiet resilience, warmth and renewed purpose',
  },
  {
    label: 'Nostalgia & Memory',
    triggers: ['nostalgia', 'nostalgic', 'memory', 'memories', 'childhood', 'past', 'summer', 'old times', 'remembrance'],
    moods: ['Emotional', 'Relaxing', 'Thought-provoking'],
    libraryQueries: ['nostalgia memory coming of age fiction', 'childhood summer literary novel'],
    reasonHint: 'lingers over memory, time passing and unforgettable places',
  },
  {
    label: 'Wanderlust & Escape',
    triggers: ['wanderlust', 'travel', 'journey', 'escape', 'adventure', 'explore', 'ocean', 'island', 'mountains', 'road trip'],
    moods: ['Adventurous', 'Uplifting'],
    libraryQueries: ['literary travel adventure journey', 'island sea voyage fiction'],
    reasonHint: 'opens wide horizons of travel, discovery and wonder',
  },
  {
    label: 'Love & Longing',
    triggers: ['love', 'romance', 'longing', 'yearning', 'crush', 'tenderness', 'devotion', 'affection', 'romantic'],
    moods: ['Emotional', 'Uplifting'],
    libraryQueries: ['literary romance yearning second chance love', 'intimate relationship fiction'],
    reasonHint: 'captures tender attachment, longing and quiet devotion',
  },
  {
    label: 'Eerie, Dark & Haunted',
    triggers: ['dark', 'eerie', 'gothic', 'creepy', 'haunted', 'obsessed', 'obsession', 'rainy', 'storm', 'night', 'brooding', 'mystery', 'secret'],
    moods: ['Dark', 'Mysterious'],
    libraryQueries: ['gothic atmospheric mystery fiction', 'dark academia suspense novel'],
    reasonHint: 'wraps an atmospheric mystery in shadows and tension',
  },
  {
    label: 'Existential Wonder & Philosophy',
    triggers: ['existential', 'lost', 'confused', 'meaning of life', 'philosophy', 'deep', 'universe', 'time', 'identity', 'think'],
    moods: ['Thought-provoking', 'Mysterious'],
    libraryQueries: ['philosophical literary fiction identity', 'speculative philosophy novel'],
    reasonHint: 'invites deep reflection on identity, time and human nature',
  },
  {
    label: 'Warm Humor & Wit',
    triggers: ['funny', 'laugh', 'humor', 'humour', 'witty', 'lighthearted', 'amusing', 'cheer me up', 'smile'],
    moods: ['Funny', 'Uplifting'],
    libraryQueries: ['witty charming humorous literary fiction', 'cozy comedy mystery'],
    reasonHint: 'brings dry wit, eccentric warmth and welcome levity',
  },
  {
    label: 'Burnout & Slow Living',
    triggers: ['burnout', 'tired', 'exhausted', 'slow', 'rest', 'autumn', 'rain', 'tea', 'garden', 'quiet'],
    moods: ['Relaxing', 'Thought-provoking'],
    libraryQueries: ['slow living nature garden fiction', 'autumn quiet literary novel'],
    reasonHint: 'slows the tempo with quiet observation and natural beauty',
  },
];

function interpretEmotionAndIntent(rawQuery: string): {
  detectedEmotions: string[];
  matchedMoods: string[];
  libraryQueries: string[];
  reasonMap: Map<string, string>;
} {
  const lower = rawQuery.toLowerCase();
  const detectedEmotions: string[] = [];
  const moodSet = new Set<string>();
  const querySet = new Set<string>([rawQuery.trim()]);
  const reasonMap = new Map<string, string>();

  for (const rule of EMOTION_LEXICON) {
    if (rule.triggers.some((t) => lower.includes(t))) {
      detectedEmotions.push(rule.label);
      rule.moods.forEach((m) => moodSet.add(m));
      rule.libraryQueries.forEach((lq) => querySet.add(lq));
      rule.moods.forEach((m) => {
        if (!reasonMap.has(m)) reasonMap.set(m, rule.reasonHint);
      });
    }
  }

  return {
    detectedEmotions,
    matchedMoods: Array.from(moodSet),
    libraryQueries: Array.from(querySet).slice(0, 3),
    reasonMap,
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4500): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'FolioRoomLibrary/1.0 (https://folioroom.local)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOpenLibraryBooks(
  queryStr: string,
  limit = 14,
  reasonNote?: string
): Promise<NormalizedExternalBook[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(
    queryStr
  )}&limit=${limit}&fields=key,title,author_name,first_publish_year,cover_i,number_of_pages_median,subject,first_sentence,isbn`;
  const data = (await fetchJsonWithTimeout(url)) as {
    docs?: Array<{
      key?: string;
      title?: string;
      author_name?: string[];
      first_publish_year?: number;
      cover_i?: number;
      number_of_pages_median?: number;
      subject?: string[];
      first_sentence?: string[] | string;
      isbn?: string[];
    }>;
  } | null;

  if (!data?.docs || !Array.isArray(data.docs)) return [];

  const results: NormalizedExternalBook[] = [];
  for (const doc of data.docs) {
    if (!doc.title || !doc.author_name?.length) continue;
    const rawKey = (doc.key || doc.title).replace('/works/', '');
    const id = sanitizeId(`ol-${rawKey}`);
    const title = doc.title.trim().slice(0, 140);
    const author = doc.author_name.slice(0, 2).join(', ').slice(0, 100);
    const year =
      typeof doc.first_publish_year === 'number' &&
      doc.first_publish_year >= 1450 &&
      doc.first_publish_year <= 2026
        ? doc.first_publish_year
        : 1995;
    const pages =
      typeof doc.number_of_pages_median === 'number' && doc.number_of_pages_median > 30
        ? Math.min(1400, doc.number_of_pages_median)
        : 272;
    const subjects = Array.isArray(doc.subject) ? doc.subject.slice(0, 8) : [];
    const { category, exploreCategories, primaryType } = mapSubjectToCategories(subjects);
    const palette = PALETTES[hashString(title) % PALETTES.length];
    const coverImage = doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
      : makeFallbackCoverSvg(title, palette);

    const firstSentence = Array.isArray(doc.first_sentence)
      ? doc.first_sentence[0]
      : typeof doc.first_sentence === 'string'
      ? doc.first_sentence
      : '';

    const subjectSnippet = subjects.slice(0, 3).join(', ');
    const description = firstSentence
      ? firstSentence.slice(0, 280)
      : subjectSnippet
      ? `Catalogued in Open Library under ${subjectSnippet}. Published in ${year} by ${author}.`
      : `An edition by ${author} (${year}) archived in the Open Library catalogue.`;

    const pace: 'Slow' | 'Medium' | 'Fast' =
      pages > 420 ? 'Slow' : pages < 230 ? 'Fast' : 'Medium';

    const exploreMoods: string[] = [];
    const subLower = subjects.join(' ').toLowerCase();
    if (subLower.includes('mystery') || subLower.includes('suspense')) exploreMoods.push('Mysterious');
    if (subLower.includes('love') || subLower.includes('family') || subLower.includes('grief')) exploreMoods.push('Emotional');
    if (subLower.includes('adventure') || subLower.includes('voyage')) exploreMoods.push('Adventurous');
    if (subLower.includes('humor') || subLower.includes('comedy')) exploreMoods.push('Funny');
    if (subLower.includes('philosophy') || subLower.includes('psychology')) exploreMoods.push('Thought-provoking');
    if (!exploreMoods.length) exploreMoods.push('Thought-provoking', 'Emotional');

    results.push({
      id,
      index: 100 + results.length,
      title,
      author,
      category,
      moods: exploreMoods.filter((m) => m !== 'Dark' && m !== 'Relaxing'),
      pace,
      pages,
      year,
      format: pages > 320 ? 'Hardcover' : 'Paperback',
      colors: palette,
      note: description,
      description,
      baseTilt: 0,
      seed: (hashString(id) % 100) / 100,
      coverImage,
      artPlacement: 'svg-cover',
      exploreCategories,
      primaryType,
      exploreMoods,
      isbn: doc.isbn?.[0] || `OL-${rawKey.slice(0, 12)}`,
      contentWarnings: [],
      source: 'Open Library',
      matchReason: reasonNote,
      externalUrl: doc.key ? `https://openlibrary.org${doc.key}` : undefined,
    });
  }
  return results;
}

async function fetchGoogleBooks(
  queryStr: string,
  limit = 12,
  reasonNote?: string
): Promise<NormalizedExternalBook[]> {
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(
    queryStr
  )}&maxResults=${Math.min(20, limit)}&printType=books&langRestrict=en`;
  const data = (await fetchJsonWithTimeout(url)) as {
    items?: Array<{
      id?: string;
      volumeInfo?: {
        title?: string;
        authors?: string[];
        publishedDate?: string;
        description?: string;
        pageCount?: number;
        categories?: string[];
        imageLinks?: { thumbnail?: string; smallThumbnail?: string };
        industryIdentifiers?: Array<{ type?: string; identifier?: string }>;
        infoLink?: string;
      };
    }>;
  } | null;

  if (!data?.items || !Array.isArray(data.items)) return [];

  const results: NormalizedExternalBook[] = [];
  for (const item of data.items) {
    const info = item.volumeInfo;
    if (!item.id || !info?.title || !info.authors?.length) continue;
    const id = sanitizeId(`gb-${item.id}`);
    const title = info.title.trim().slice(0, 140);
    const author = info.authors.slice(0, 2).join(', ').slice(0, 100);
    const yearMatch = info.publishedDate?.match(/\d{4}/);
    const year = yearMatch ? Number(yearMatch[0]) : 2005;
    const pages =
      typeof info.pageCount === 'number' && info.pageCount > 25
        ? Math.min(1400, info.pageCount)
        : 288;
    const rawCats = Array.isArray(info.categories) ? info.categories : [];
    const { category, exploreCategories, primaryType } = mapSubjectToCategories(rawCats);
    const palette = PALETTES[(hashString(title) + 3) % PALETTES.length];

    let coverUrl = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || '';
    if (coverUrl) {
      coverUrl = coverUrl.replace(/^http:\/\//i, 'https://').replace('&edge=curl', '');
    }

    const description = info.description
      ? info.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 320)
      : `Published in ${year} by ${author}. Indexed via Google Books public library catalog.`;

    const isbn =
      info.industryIdentifiers?.find((x) => x.type?.includes('ISBN_13'))?.identifier ||
      info.industryIdentifiers?.[0]?.identifier ||
      `GB-${item.id.slice(0, 10)}`;

    const pace: 'Slow' | 'Medium' | 'Fast' =
      pages > 420 ? 'Slow' : pages < 230 ? 'Fast' : 'Medium';

    results.push({
      id,
      index: 200 + results.length,
      title,
      author,
      category,
      moods: ['Thought-provoking', 'Emotional'],
      pace,
      pages,
      year: year >= 1450 && year <= 2026 ? year : 2005,
      format: pages > 320 ? 'Hardcover' : 'Paperback',
      colors: palette,
      note: description,
      description,
      baseTilt: 0,
      seed: (hashString(id) % 100) / 100,
      coverImage: coverUrl || makeFallbackCoverSvg(title, palette),
      artPlacement: 'svg-cover',
      exploreCategories,
      primaryType,
      exploreMoods: ['Thought-provoking', 'Emotional'],
      isbn,
      contentWarnings: [],
      source: 'Google Books',
      matchReason: reasonNote,
      externalUrl: info.infoLink,
    });
  }
  return results;
}

async function fetchGutendexBooks(
  queryStr: string,
  limit = 10,
  reasonNote?: string
): Promise<NormalizedExternalBook[]> {
  const url = `https://gutendex.com/books/?search=${encodeURIComponent(queryStr)}`;
  const data = (await fetchJsonWithTimeout(url)) as {
    results?: Array<{
      id?: number;
      title?: string;
      authors?: Array<{ name?: string; birth_year?: number; death_year?: number }>;
      subjects?: string[];
      bookshelves?: string[];
      formats?: Record<string, string>;
      summaries?: string[];
    }>;
  } | null;

  if (!data?.results || !Array.isArray(data.results)) return [];

  const results: NormalizedExternalBook[] = [];
  for (const item of data.results.slice(0, limit)) {
    if (!item.id || !item.title || !item.authors?.length) continue;
    const id = sanitizeId(`pg-${item.id}`);
    const title = item.title.split(';')[0].trim().slice(0, 140);
    const rawAuthor = item.authors[0]?.name || 'Unknown Author';
    // Gutendex uses "Last, First"
    const authorParts = rawAuthor.split(',').map((s) => s.trim());
    const author =
      authorParts.length === 2 ? `${authorParts[1]} ${authorParts[0]}` : rawAuthor;
    const estYear =
      typeof item.authors[0]?.death_year === 'number'
        ? Math.max(1600, Math.min(1945, item.authors[0].death_year - 15))
        : 1895;

    const subjects = [...(item.subjects || []), ...(item.bookshelves || [])];
    const { category, exploreCategories, primaryType } = mapSubjectToCategories(subjects);
    const palette = PALETTES[(hashString(title) + 5) % PALETTES.length];
    const coverImage =
      item.formats?.['image/jpeg'] || makeFallbackCoverSvg(title, palette);

    const summary = item.summaries?.[0];
    const description = summary
      ? summary.slice(0, 300)
      : `Classic edition by ${author}, preserved in the Project Gutenberg public literary archive.`;

    results.push({
      id,
      index: 300 + results.length,
      title,
      author: author.slice(0, 100),
      category,
      moods: ['Thought-provoking', 'Emotional'],
      pace: 'Medium',
      pages: 260,
      year: estYear,
      format: 'Hardcover',
      colors: palette,
      note: description,
      description,
      baseTilt: 0,
      seed: (hashString(id) % 100) / 100,
      coverImage,
      artPlacement: 'svg-cover',
      exploreCategories,
      primaryType,
      exploreMoods: ['Thought-provoking', 'Emotional'],
      isbn: `PG-${item.id}`,
      contentWarnings: [],
      source: 'Project Gutenberg',
      matchReason: reasonNote,
      externalUrl: `https://www.gutenberg.org/ebooks/${item.id}`,
    });
  }
  return results;
}

function deduplicateBooks<T extends { title: string; author: string }>(books: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const b of books) {
    const key = `${b.title.toLowerCase().replace(/[^a-z0-9]/g, '')}::${b.author
      .toLowerCase()
      .split(',')[0]
      .replace(/[^a-z0-9]/g, '')}`;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(b);
  }
  return out;
}

let cachedFeed: { timestamp: number; books: NormalizedExternalBook[] } | null = null;
const FEED_TTL_MS = 15 * 60 * 1000;

async function getExpandedLibraryFeed(): Promise<NormalizedExternalBook[]> {
  if (cachedFeed && Date.now() - cachedFeed.timestamp < FEED_TTL_MS) {
    return cachedFeed.books;
  }

  const [olLit, olMystery, olSciFi, olPoetry, gbBio, pgClassics] = await Promise.all([
    fetchOpenLibraryBooks('subject:literary_fiction award', 10),
    fetchOpenLibraryBooks('subject:mystery detective classic', 8),
    fetchOpenLibraryBooks('subject:science_fiction classic', 8),
    fetchOpenLibraryBooks('subject:poetry anthology nature', 6),
    fetchGoogleBooks('subject:biography history essays literary', 10),
    fetchGutendexBooks('jane austen bronte dostoevsky woolf', 8),
  ]);

  const combined = deduplicateBooks([
    ...olLit,
    ...olMystery,
    ...olSciFi,
    ...olPoetry,
    ...gbBio,
    ...pgClassics,
  ]).slice(0, 42);

  if (combined.length > 0) {
    cachedFeed = { timestamp: Date.now(), books: combined };
  }
  return combined;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await sleep(300 * Math.pow(2, attempt));
    }
  }
  throw lastErr;
}

interface AiBookSearchResponse {
  curatorSummary: string;
  matchedCatalogue: { id: string; reason: string }[];
  externalSearchQueries?: string[];
  beyondShelfRecommendations: {
    title: string;
    author: string;
    year: number;
    genre: string;
    pace: string;
    description: string;
    whyItFits: string;
  }[];
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Expanded multi-library catalogue feed so Explore Books has 65+ books
  app.get('/api/books/library-feed', async (_req, res) => {
    try {
      const books = await getExpandedLibraryFeed();
      res.json({ books });
    } catch (err) {
      console.error('Library feed error:', err);
      res.json({ books: [] });
    }
  });

  // Unified search endpoint: emotion/mood understanding + Folio Room + Open Library + Google Books + Gutenberg + optional Gemini enrichment
  app.post('/api/books/search', async (req, res) => {
    const rawQuery = req.body?.query;
    if (typeof rawQuery !== 'string') {
      res.status(400).json({ error: 'Search query must be text.' });
      return;
    }

    const query = rawQuery.trim();
    if (query.length < 2 || query.length > 400) {
      res.status(400).json({
        error: 'Please enter a book search or emotion between 2 and 400 characters.',
      });
      return;
    }

    const { detectedEmotions, matchedMoods, libraryQueries, reasonMap } =
      interpretEmotionAndIntent(query);

    // Score local Folio Room catalogue semantically + by keyword + by emotion/mood
    const lowerQ = query.toLowerCase();
    const queryWords = lowerQ
      .split(/\s+/)
      .map((w) => w.replace(/[^a-z0-9]/g, ''))
      .filter((w) => w.length >= 3);

    const localScored = CATALOGUE_SUMMARIES.map((book) => {
      let score = 0;
      const reasons: string[] = [];

      const titleLower = book.title.toLowerCase();
      const authorLower = book.author.toLowerCase();
      const descLower = book.description.toLowerCase();
      const catsLower = book.categories.join(' ').toLowerCase();

      if (titleLower.includes(lowerQ)) {
        score += 12;
        reasons.push('Direct title match');
      }
      if (authorLower.includes(lowerQ)) {
        score += 11;
        reasons.push('Author match');
      }
      for (const word of queryWords) {
        if (titleLower.includes(word)) score += 5;
        if (authorLower.includes(word)) score += 5;
        if (descLower.includes(word)) score += 2.5;
        if (catsLower.includes(word)) score += 3;
      }

      const moodHits = book.moods.filter((m) => matchedMoods.includes(m));
      if (moodHits.length > 0) {
        score += moodHits.length * 4.5;
        const hint = reasonMap.get(moodHits[0]);
        if (hint) {
          reasons.push(`Matches ${moodHits.join(' & ').toLowerCase()} mood — ${hint}`);
        }
      }

      return { book, score, reason: reasons[0] || '' };
    })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    // Optional Gemini enhancement when configured with a valid key
    let aiSummary: string | null = null;
    let aiStatus: 'active' | 'unavailable' = 'unavailable';
    const aiMatchedReasons = new Map<string, string>();
    let extraSearchQueries: string[] = [];

    const ai = getGeminiClient();
    if (ai) {
      const catalogueText = CATALOGUE_SUMMARIES.map(
        (b) =>
          `- id: "${b.id}" | "${b.title}" by ${b.author} (${b.year}) | Categories: ${b.categories.join(', ')} | Moods: ${b.moods.join(', ')} | ${b.description}`
      ).join('\n');

      try {
        const aiRes = await generateWithRetry(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: [
              `Reader query or emotion: "${query}"`,
              'Select up to 5 matching Folio Room books and provide 2 crisp library search terms to fetch additional books from Open Library and Google Books.',
              catalogueText,
            ].join('\n\n'),
            config: {
              systemInstruction:
                'You are an empathetic literary bookseller. Interpret emotions, moods, and topics into fitting books without hype.',
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  curatorSummary: { type: Type.STRING },
                  matchedCatalogue: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        reason: { type: Type.STRING },
                      },
                      required: ['id', 'reason'],
                    },
                  },
                  externalSearchQueries: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['curatorSummary', 'matchedCatalogue', 'externalSearchQueries'],
              },
            },
          })
        );

        const parsed = JSON.parse((aiRes.text ?? '{}').trim()) as {
          curatorSummary?: string;
          matchedCatalogue?: { id: string; reason: string }[];
          externalSearchQueries?: string[];
        };
        aiStatus = 'active';
        if (parsed.curatorSummary?.trim()) {
          aiSummary = parsed.curatorSummary.trim().slice(0, 360);
        }
        if (Array.isArray(parsed.matchedCatalogue)) {
          for (const item of parsed.matchedCatalogue) {
            if (item?.id && VALID_IDS.has(item.id) && item.reason) {
              aiMatchedReasons.set(item.id, item.reason.slice(0, 220));
            }
          }
        }
        if (Array.isArray(parsed.externalSearchQueries)) {
          extraSearchQueries = parsed.externalSearchQueries
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 1)
            .slice(0, 2);
        }
      } catch (err) {
        console.warn(
          'Gemini enrichment unavailable, continuing with external library & mood search:',
          err instanceof Error ? err.message : String(err)
        );
      }
    }

    const searchQueries = Array.from(
      new Set([...extraSearchQueries, ...libraryQueries])
    ).slice(0, 3);

    const emotionTag =
      detectedEmotions.length > 0
        ? `Recommended for ${detectedEmotions.slice(0, 2).join(' & ').toLowerCase()}`
        : `Extracted from external library search for “${query.slice(0, 48)}”`;

    // Extract books from Open Library, Google Books & Project Gutenberg in parallel
    const [olPrimary, olEmotion, gbPrimary, pgPrimary] = await Promise.all([
      fetchOpenLibraryBooks(searchQueries[0], 14, emotionTag),
      searchQueries[1]
        ? fetchOpenLibraryBooks(searchQueries[1], 10, emotionTag)
        : Promise.resolve([]),
      fetchGoogleBooks(searchQueries[0], 12, emotionTag),
      fetchGutendexBooks(searchQueries[0], 6, emotionTag),
    ]);

    // Convert local matched items into normalized result objects (reference by id so client enriches full cover art)
    const localIdsOrdered = Array.from(
      new Set([
        ...Array.from(aiMatchedReasons.keys()),
        ...localScored.map((x) => x.book.id),
      ])
    ).slice(0, 8);

    const localResults = localIdsOrdered.map((id) => ({
      id,
      source: 'Folio Room' as const,
      matchReason:
        aiMatchedReasons.get(id) ||
        localScored.find((x) => x.book.id === id)?.reason ||
        emotionTag,
    }));

    const externalDeduped = deduplicateBooks([
      ...olPrimary,
      ...gbPrimary,
      ...olEmotion,
      ...pgPrimary,
    ]).slice(0, 22);

    res.json({
      query,
      detectedEmotions,
      aiSummary,
      aiStatus,
      localMatches: localResults,
      externalBooks: externalDeduped,
      sources: {
        folioRoom: localResults.length,
        openLibrary: externalDeduped.filter((b) => b.source === 'Open Library').length,
        googleBooks: externalDeduped.filter((b) => b.source === 'Google Books').length,
        gutenberg: externalDeduped.filter((b) => b.source === 'Project Gutenberg').length,
      },
    });
  });

  app.post('/api/ai/book-search', async (req, res) => {
    const rawQuery = req.body?.query;
    if (typeof rawQuery !== 'string') {
      res.status(400).json({ error: 'Search request must be a text query.' });
      return;
    }

    const query = rawQuery.trim();
    if (query.length < 2 || query.length > 400) {
      res.status(400).json({
        error: 'Please enter a book search request between 2 and 400 characters.',
      });
      return;
    }

    const filters =
      typeof req.body?.filters === 'object' && req.body.filters !== null
        ? {
            category:
              typeof req.body.filters.category === 'string'
                ? req.body.filters.category.slice(0, 60)
                : 'All Books',
            mood:
              typeof req.body.filters.mood === 'string'
                ? req.body.filters.mood.slice(0, 40)
                : 'All',
            pace:
              typeof req.body.filters.pace === 'string'
                ? req.body.filters.pace.slice(0, 30)
                : 'All',
          }
        : { category: 'All Books', mood: 'All', pace: 'All' };

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable AI book search.',
      });
      return;
    }

    const catalogueText = CATALOGUE_SUMMARIES.map(
      (b) =>
        `- id: "${b.id}" | "${b.title}" by ${b.author} (${b.year}, ${b.pages}p, ${b.pace} pace, ${b.primaryType}) | Categories: ${b.categories.join(', ')} | Moods: ${b.moods.join(', ')} | ${b.description}`
    ).join('\n');

    const prompt = [
      `Reader request: "${query}"`,
      `Active UI filters context: Category=${filters.category}, Mood=${filters.mood}, Pace=${filters.pace}.`,
      '',
      'Folio Room Catalogue:',
      catalogueText,
      '',
      'Instructions:',
      '1. Pick up to 6 books from the Folio Room Catalogue above that genuinely match the reader request, ordered from strongest match to weakest match. Only use exact `id` values from the catalogue above. Explain in one warm, specific sentence why each selected book fits.',
      '2. Also suggest up to 3 real, well-known published books NOT in the Folio Room Catalogue above that fit the reader request closely. Never invent fake books or fake authors.',
      '3. Write a concise 1–2 sentence curatorSummary addressing the reader request directly.',
    ].join('\n');

    try {
      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are a knowledgeable literary bookseller and curator for Folio Room. Return strictly factual book metadata and concise, editorial explanations without hype or emojis.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                curatorSummary: { type: Type.STRING },
                matchedCatalogue: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      reason: { type: Type.STRING },
                    },
                    required: ['id', 'reason'],
                  },
                },
                beyondShelfRecommendations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      author: { type: Type.STRING },
                      year: { type: Type.INTEGER },
                      genre: { type: Type.STRING },
                      pace: { type: Type.STRING },
                      description: { type: Type.STRING },
                      whyItFits: { type: Type.STRING },
                    },
                    required: [
                      'title',
                      'author',
                      'year',
                      'genre',
                      'pace',
                      'description',
                      'whyItFits',
                    ],
                  },
                },
              },
              required: [
                'curatorSummary',
                'matchedCatalogue',
                'beyondShelfRecommendations',
              ],
            },
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as Partial<AiBookSearchResponse>;

      const seen = new Set<string>();
      const matchedCatalogue = Array.isArray(parsed.matchedCatalogue)
        ? parsed.matchedCatalogue
            .filter(
              (item): item is { id: string; reason: string } =>
                Boolean(item) &&
                typeof item.id === 'string' &&
                VALID_IDS.has(item.id) &&
                !seen.has(item.id) &&
                Boolean(seen.add(item.id))
            )
            .slice(0, 6)
            .map((item) => ({
              id: item.id,
              reason:
                typeof item.reason === 'string'
                  ? item.reason.slice(0, 260)
                  : 'Matches your reading request.',
            }))
        : [];

      const beyondShelfRecommendations = Array.isArray(
        parsed.beyondShelfRecommendations
      )
        ? parsed.beyondShelfRecommendations
            .filter(
              (rec) =>
                rec &&
                typeof rec.title === 'string' &&
                typeof rec.author === 'string'
            )
            .slice(0, 3)
            .map((rec) => ({
              title: rec.title.slice(0, 140),
              author: rec.author.slice(0, 100),
              year: typeof rec.year === 'number' ? rec.year : 2000,
              genre:
                typeof rec.genre === 'string'
                  ? rec.genre.slice(0, 60)
                  : 'Literary Fiction',
              pace:
                typeof rec.pace === 'string' ? rec.pace.slice(0, 30) : 'Medium',
              description:
                typeof rec.description === 'string'
                  ? rec.description.slice(0, 300)
                  : '',
              whyItFits:
                typeof rec.whyItFits === 'string'
                  ? rec.whyItFits.slice(0, 220)
                  : '',
            }))
        : [];

      res.json({
        curatorSummary:
          typeof parsed.curatorSummary === 'string' && parsed.curatorSummary.trim()
            ? parsed.curatorSummary.trim().slice(0, 400)
            : `Here are the closest matches for “${query}”.`,
        matchedCatalogue,
        beyondShelfRecommendations,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('AI book search error:', msg);

      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
        res.status(403).json({
          error:
            'Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({
          error:
            'Gemini API rate limit reached. Please wait a moment and try your search again.',
        });
        return;
      }
      res.status(500).json({
        error: 'Unable to complete AI book search right now. Please try again.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Folio Room server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
