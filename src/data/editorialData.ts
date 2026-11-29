import { JournalMap, SavedPassage } from '../types/reading';

export const EDITORIAL_PHOTOS = {
  readingDesk: '/src/assets/images/editorial_reading_desk_1795933778958.jpg',
  libraryShelf: '/src/assets/images/editorial_library_shelf_1795933780147.jpg',
  openPages: '/src/assets/images/editorial_open_pages_1795933780754.jpg',
  readerOne: '/src/assets/images/editorial_reader_one_1795933780520.jpg',
  readerTwo: '/src/assets/images/editorial_reader_two_1795933782003.jpg',
  readerThree: '/src/assets/images/editorial_reader_three_1795933781263.jpg',
};

export const CLOSING_PHOTOS = {
  openOverhead: '/src/assets/images/closing_open_overhead_1795934860590.jpg',
  hardcoverStack: '/src/assets/images/closing_hardcover_stack_1795934861273.jpg',
  marginalNotes: '/src/assets/images/closing_marginal_notes_1795934862015.jpg',
  pageDetail: '/src/assets/images/closing_page_detail_1795934861352.jpg',
  coversFlatlay: '/src/assets/images/closing_covers_flatlay_1795934862225.jpg',
};

export const PASSAGE_PHOTOS = {
  solitudeBook: '/src/assets/images/passage_solitude_book_1795936612331.jpg',
  letterPages: '/src/assets/images/passage_letter_pages_1795936612911.jpg',
  underlinedMargin: '/src/assets/images/passage_underlined_margin_1795936613018.jpg',
  botanicalEdition: '/src/assets/images/passage_botanical_edition_1795936613229.jpg',
};

export const PASSAGE_TAG_PRESETS = [
  'Love this',
  'Remember',
  'Important',
  'Inspiration',
] as const;

export const BOOK_PASSAGE_IMAGE_MAP: Record<
  string,
  { src: string; caption: string }
> = {
  piranesi: {
    src: PASSAGE_PHOTOS.solitudeBook,
    caption: 'Open linen-bound edition in morning window light',
  },
  persuasion: {
    src: PASSAGE_PHOTOS.letterPages,
    caption: 'Clothbound novel resting on warm travertine stone',
  },
  'braiding-sweetgrass': {
    src: PASSAGE_PHOTOS.botanicalEdition,
    caption: 'Forest-linen hardcover with pressed fern & reading notebook',
  },
  'the-remains-of-the-day': {
    src: PASSAGE_PHOTOS.underlinedMargin,
    caption: 'Annotated page underlined in graphite on oak desk',
  },
  'the-secret-history': {
    src: CLOSING_PHOTOS.hardcoverStack,
    caption: 'Stacked clothbound editions in winter daylight',
  },
  'the-moonstone': {
    src: CLOSING_PHOTOS.marginalNotes,
    caption: 'Marginal pencil notes and brass bookmark',
  },
  'invisible-cities': {
    src: CLOSING_PHOTOS.openOverhead,
    caption: 'Overhead spread of open linen-bound pages',
  },
  'just-kids': {
    src: EDITORIAL_PHOTOS.readingDesk,
    caption: 'Reading desk notebook beside clothbound volume',
  },
  'normal-people': {
    src: CLOSING_PHOTOS.pageDetail,
    caption: 'Curling cream pages in afternoon sun',
  },
  'the-architecture-of-happiness': {
    src: EDITORIAL_PHOTOS.libraryShelf,
    caption: 'Sunlit home library wooden shelf',
  },
  'the-thursday-murder-club': {
    src: CLOSING_PHOTOS.coversFlatlay,
    caption: 'Hardcover editions arranged on alabaster linen',
  },
  'the-song-of-achilles': {
    src: EDITORIAL_PHOTOS.openPages,
    caption: 'Textured printed pages in warm afternoon light',
  },
};

export function resolvePassageImage(
  bookId: string,
  explicitImage?: string
): { src: string; caption: string } {
  if (explicitImage) {
    const matched = Object.values(BOOK_PASSAGE_IMAGE_MAP).find(
      (item) => item.src === explicitImage
    );
    return {
      src: explicitImage,
      caption: matched?.caption || 'Photographed reading edition',
    };
  }
  return (
    BOOK_PASSAGE_IMAGE_MAP[bookId] || {
      src: PASSAGE_PHOTOS.solitudeBook,
      caption: 'Open reading edition in natural light',
    }
  );
}

export interface PeriodStats {
  label: string;
  booksCompleted: number;
  pagesRead: number;
  readingDays: number;
  currentStreak: number;
  genres: { name: string; share: number; books: number }[];
  moods: { name: string; share: number }[];
  paceBreakdown: { slow: number; medium: number; fast: number };
  timeline: { label: string; pages: number; books: number }[];
  milestones: { date: string; title: string; detail: string }[];
}

export const SAMPLE_STATS: Record<'monthly' | 'yearly' | 'all-time', PeriodStats> = {
  monthly: {
    label: 'November sample snapshot',
    booksCompleted: 3,
    pagesRead: 912,
    readingDays: 22,
    currentStreak: 11,
    genres: [
      { name: 'Fiction', share: 42, books: 2 },
      { name: 'Nonfiction', share: 28, books: 1 },
      { name: 'Mystery', share: 18, books: 0 },
      { name: 'Romance', share: 12, books: 0 },
    ],
    moods: [
      { name: 'Thought-provoking', share: 38 },
      { name: 'Emotional', share: 27 },
      { name: 'Mysterious', share: 21 },
      { name: 'Uplifting', share: 14 },
    ],
    paceBreakdown: { slow: 48, medium: 36, fast: 16 },
    timeline: [
      { label: 'Wk 1', pages: 194, books: 1 },
      { label: 'Wk 2', pages: 248, books: 1 },
      { label: 'Wk 3', pages: 210, books: 0 },
      { label: 'Wk 4', pages: 260, books: 1 },
    ],
    milestones: [
      { date: 'Nov 04', title: 'Finished Invisible Cities', detail: '165 pages · Saved 2 reflections' },
      { date: 'Nov 14', title: '10-day evening reading streak', detail: 'Averaging 32 pages before sleep' },
      { date: 'Nov 23', title: 'Completed Piranesi', detail: 'Annotated tidal calendar notes' },
    ],
  },
  yearly: {
    label: '2026 sample reading year',
    booksCompleted: 19,
    pagesRead: 6140,
    readingDays: 218,
    currentStreak: 11,
    genres: [
      { name: 'Fiction', share: 37, books: 7 },
      { name: 'Nonfiction', share: 26, books: 5 },
      { name: 'Mystery', share: 21, books: 4 },
      { name: 'Romance', share: 16, books: 3 },
    ],
    moods: [
      { name: 'Thought-provoking', share: 34 },
      { name: 'Emotional', share: 28 },
      { name: 'Mysterious', share: 22 },
      { name: 'Uplifting', share: 16 },
    ],
    paceBreakdown: { slow: 44, medium: 40, fast: 16 },
    timeline: [
      { label: 'Jan', pages: 480, books: 2 },
      { label: 'Feb', pages: 390, books: 1 },
      { label: 'Mar', pages: 610, books: 2 },
      { label: 'Apr', pages: 520, books: 2 },
      { label: 'May', pages: 445, books: 1 },
      { label: 'Jun', pages: 690, books: 2 },
      { label: 'Jul', pages: 740, books: 2 },
      { label: 'Aug', pages: 580, books: 2 },
      { label: 'Sep', pages: 495, books: 1 },
      { label: 'Oct', pages: 678, books: 2 },
      { label: 'Nov', pages: 512, books: 2 },
    ],
    milestones: [
      { date: 'Mar 19', title: 'Crossed 1,500 pages', detail: 'Spring nonfiction sequence' },
      { date: 'Jul 28', title: 'Peak reading month', detail: '740 pages across coastal holidays' },
      { date: 'Oct 11', title: '4-genre breadth reached', detail: 'Fiction, Mystery, Romance & Nonfiction' },
    ],
  },
  'all-time': {
    label: 'Multi-year sample archive',
    booksCompleted: 84,
    pagesRead: 26480,
    readingDays: 742,
    currentStreak: 11,
    genres: [
      { name: 'Fiction', share: 39, books: 33 },
      { name: 'Nonfiction', share: 25, books: 21 },
      { name: 'Mystery', share: 19, books: 16 },
      { name: 'Romance', share: 17, books: 14 },
    ],
    moods: [
      { name: 'Thought-provoking', share: 36 },
      { name: 'Emotional', share: 29 },
      { name: 'Mysterious', share: 20 },
      { name: 'Uplifting', share: 15 },
    ],
    paceBreakdown: { slow: 42, medium: 41, fast: 17 },
    timeline: [
      { label: '2022', pages: 5420, books: 17 },
      { label: '2023', pages: 6890, books: 22 },
      { label: '2024', pages: 7110, books: 23 },
      { label: '2025', pages: 4920, books: 16 },
      { label: '2026', pages: 2140, books: 6 },
    ],
    milestones: [
      { date: '2023', title: '50th book remembered', detail: 'Started recording who recommended each volume' },
      { date: '2024', title: 'Longest notebook streak', detail: '34 consecutive days of margin passages' },
      { date: '2026', title: 'Personal reading archive', detail: '84 titles indexed with memories & passages' },
    ],
  },
};

export const INITIAL_MEMORIES: JournalMap = {
  piranesi: {
    status: 'Finished',
    whySaved:
      'Picked this up after a late-night conversation about architecture, memory, and spaces that feel larger on the inside.',
    recommendedBy: 'Hannah K., over coffee on Rainey Street',
    discoveredWhere: 'Independent bookshop display table — handwritten staff card',
    expectations: 'Expected a dense fantasy; found an extraordinarily tender study of solitude.',
    privateNotes:
      'Keep coming back to the way the narrator indexes his journals by tides and albatross nests rather than years.',
    tags: ['autumn-read', 'architecture', 'reread-worthy'],
    dateSaved: '2026-09-14',
    reminderDate: '2026-12-20',
    reminderNote: 'Lend hardcover copy to Sam before the winter break',
    rating: 4.75,
    ownedStatus: 'Owned · Hardcover',
    contentWarnings: ['Isolation', 'Captivity themes'],
    reviewNote: 'Quiet, hypnotic, and unusually kind.',
    passages: [
      {
        id: 'seed-p1',
        quote: 'The Beauty of the House is immeasurable; its Kindness infinite.',
        page: '19',
        chapter: 'The First Entry',
        reflection:
          'Notice how awe and gratitude live together in his voice before he understands his captivity.',
        collection: 'On Solitude',
        tag: 'Remember',
        bookImage: PASSAGE_PHOTOS.solitudeBook,
        isSample: true,
        createdAt: 1730100000000,
      },
    ],
    updatedAt: 1730100000000,
  },
  persuasion: {
    status: 'Finished',
    whySaved:
      'Wanted a quieter, wiser romance about second chances after twenty-seven rather than first youth.',
    recommendedBy: 'Clara Mercer (Reading Circle)',
    discoveredWhere: 'Penguin Clothbound shelf at a secondhand book fair',
    expectations: 'Hoped for Austen’s sharpest prose on patience and regret.',
    privateNotes:
      'The walk from Lyme Regis and the letter in Chapter 23 still hit harder on a third reading.',
    tags: ['classics', 'letters', 'coastal'],
    dateSaved: '2026-08-03',
    reminderDate: '2027-02-14',
    reminderNote: 'Re-read Chapter 23 aloud with tea',
    rating: 5,
    ownedStatus: 'Owned · Hardcover',
    contentWarnings: ['Grief (past family loss)'],
    reviewNote: 'Austen’s most luminous autumn novel.',
    passages: [
      {
        id: 'seed-p2',
        quote: 'You pierce my soul. I am half agony, half hope.',
        page: '224',
        chapter: 'Chapter 23',
        reflection:
          'Every sentence before this builds the restraint that makes Wentworth’s letter unforgettable.',
        collection: 'On Memory',
        tag: 'Love this',
        bookImage: PASSAGE_PHOTOS.letterPages,
        isSample: true,
        createdAt: 1730090000000,
      },
    ],
    updatedAt: 1730090000000,
  },
  'braiding-sweetgrass': {
    status: 'Reading',
    whySaved:
      'Saving this for slow Sunday mornings outside; every chapter feels like an invitation to notice more closely.',
    recommendedBy: 'Botanical garden volunteer newsletter',
    discoveredWhere: 'Public library new nonfiction shelf',
    expectations: 'Botany grounded in gratitude and reciprocity rather than dry taxonomy.',
    privateNotes:
      'Currently reading the chapter on the Three Sisters garden—taking notes for spring planting.',
    tags: ['nature', 'slow-morning', 'essays'],
    dateSaved: '2026-10-18',
    reminderDate: '2026-12-05',
    reminderNote: 'Finish final section before book-club Sunday',
    rating: 4.5,
    ownedStatus: 'Library Copy',
    contentWarnings: ['Colonial displacement history'],
    reviewNote: 'Each essay reads like a gift.',
    passages: [
      {
        id: 'seed-p3',
        quote:
          'Sample reading note: Paying close attention to the living world turns ordinary morning walks into a quiet practice of gratitude.',
        page: '128',
        chapter: 'The Three Sisters',
        reflection:
          'Saved to revisit before spring planting—a reminder that stewardship begins with noticing.',
        collection: 'On Place',
        tag: 'Inspiration',
        bookImage: PASSAGE_PHOTOS.botanicalEdition,
        isSample: true,
        createdAt: 1730080000000,
      },
    ],
    updatedAt: 1730080000000,
  },
  'the-remains-of-the-day': {
    status: 'Finished',
    whySaved:
      'Recommended as a masterclass in unreliable narration and what goes unspoken across decades.',
    recommendedBy: 'Clara Mercer',
    discoveredWhere: 'Evening reading shelf',
    expectations: 'Quiet character study set in postwar England.',
    privateNotes:
      'The contrast between measured politeness and deep regret builds slowly on every page.',
    tags: ['fiction', 'memory', 'character-study'],
    dateSaved: '2026-07-19',
    rating: 4.75,
    ownedStatus: 'Owned · Hardcover',
    passages: [
      {
        id: 'seed-p4',
        quote:
          'Sample reading note: What goes unsaid in polite conversation often weighs far more than every formal speech delivered aloud.',
        page: '168',
        chapter: 'Day Three — Evening',
        reflection:
          'Annotated in the margin on my second reading—notice how the tone shifts by evening.',
        collection: 'On Memory',
        tag: 'Important',
        bookImage: PASSAGE_PHOTOS.underlinedMargin,
        isSample: true,
        createdAt: 1730070000000,
      },
    ],
    updatedAt: 1730070000000,
  },
  'invisible-cities': {
    status: 'Finished',
    whySaved:
      'A slender volume of imagined cities that reads like prose poetry on memory and place.',
    recommendedBy: 'Julian Osei',
    discoveredWhere: 'Architecture studio reading list',
    expectations: 'Brief, luminous vignettes to read one city per night.',
    privateNotes: 'Every city turns out to be a different angle on Venice.',
    tags: ['architecture', 'short-chapters'],
    dateSaved: '2026-11-04',
    rating: 4.5,
    ownedStatus: 'Owned · Paperback',
    passages: [
      {
        id: 'seed-p5',
        quote:
          'Sample reading note: Every imagined city in Marco Polo’s account becomes a mirror for memory, desire, and the places we carry home.',
        page: '74',
        chapter: 'Thin Cities',
        reflection:
          'Kept open beside the desk—ideal for reading two pages slowly before sleep.',
        collection: 'On Place',
        tag: 'Remember',
        bookImage: CLOSING_PHOTOS.openOverhead,
        isSample: true,
        createdAt: 1730060000000,
      },
    ],
    updatedAt: 1730060000000,
  },
  'the-moonstone': {
    status: 'Want to Read',
    whySaved:
      'Curiosity about where the modern English detective novel actually began—complete with multiple narrators.',
    recommendedBy: 'Julian Osei',
    discoveredWhere: 'Mystery reading list exchange',
    expectations: 'Victorian country house mystery with dry humor and Sergeant Cuff.',
    privateNotes: 'Start after finishing Braiding Sweetgrass.',
    tags: ['victorian', 'detective', 'buddy-read'],
    dateSaved: '2026-11-02',
    reminderDate: '2026-12-10',
    reminderNote: 'Check buddy-read schedule for Part I',
    rating: 0,
    ownedStatus: 'Owned · Paperback',
    contentWarnings: ['19th-century colonial attitudes'],
    reviewNote: '',
    passages: [],
    updatedAt: 1730150000000,
  },
};

export interface ReaderProfile {
  id: string;
  name: string;
  city: string;
  bio: string;
  portrait: string;
  sharedInterests: string[];
  currentlyReadingId: string;
  progressPercent: number;
  currentPage: number;
  publicNote: string;
  spoilerNoteChapter: string;
  spoilerNote: string;
  sharedListTitle: string;
  sharedBookIds: string[];
}

export const SAMPLE_READERS: ReaderProfile[] = [
  {
    id: 'clara-mercer',
    name: 'Clara Mercer',
    city: 'Edinburgh',
    bio: 'Reads slowly by the window with a pencil in hand. Keeps notebooks of epistolary fiction and coastal essays.',
    portrait: EDITORIAL_PHOTOS.readerOne,
    sharedInterests: ['Fiction', 'Romance', 'Epistolary prose'],
    currentlyReadingId: 'persuasion',
    progressPercent: 78,
    currentPage: 194,
    publicNote:
      'Re-reading the Lyme Regis chapters tonight—still struck by how much silence carries the whole plot.',
    spoilerNoteChapter: 'Chapter 23',
    spoilerNote:
      'When Captain Wentworth drops his pen in the White Hart parlor while Anne and Harville speak, every held-back year converges in one quiet room.',
    sharedListTitle: 'Letters, Tidewater & Quiet Second Chances',
    sharedBookIds: ['persuasion', 'piranesi', 'the-remains-of-the-day'],
  },
  {
    id: 'julian-osei',
    name: 'Julian Osei',
    city: 'Bristol',
    bio: 'Architect by day, collector of Victorian mysteries and essays on built space by night.',
    portrait: EDITORIAL_PHOTOS.readerTwo,
    sharedInterests: ['Mystery', 'Nonfiction', 'Architecture'],
    currentlyReadingId: 'the-architecture-of-happiness',
    progressPercent: 62,
    currentPage: 174,
    publicNote:
      'Pair reading de Botton with Invisible Cities—two completely different lenses on why rooms change our mood.',
    spoilerNoteChapter: 'Part IV',
    spoilerNote:
      'De Botton’s argument that buildings hold our promises of who we hope to become reframes every ordinary street corner.',
    sharedListTitle: 'Spaces That Shape How We Think',
    sharedBookIds: ['the-architecture-of-happiness', 'invisible-cities', 'the-moonstone'],
  },
  {
    id: 'beatrice-lind',
    name: 'Beatrice Lind',
    city: 'Copenhagen',
    bio: 'Leads a Sunday morning slow-reading circle. Fond of translated fiction, memoirs and botanical prose.',
    portrait: EDITORIAL_PHOTOS.readerThree,
    sharedInterests: ['Nonfiction', 'Fiction', 'Slow reading'],
    currentlyReadingId: 'braiding-sweetgrass',
    progressPercent: 54,
    currentPage: 211,
    publicNote:
      'Reading twenty pages before breakfast with our circle—taking turns sharing one line that stayed.',
    spoilerNoteChapter: 'Epiphany in the Beans',
    spoilerNote:
      'The realization that the garden itself teaches reciprocity—not as metaphor, but as literal biological interdependence.',
    sharedListTitle: 'Sunday Morning Circle Selections',
    sharedBookIds: ['braiding-sweetgrass', 'just-kids', 'the-song-of-achilles'],
  },
];

export interface ReadingChallenge {
  id: string;
  title: string;
  subtitle: string;
  target: number;
  unit: string;
  category: 'Genre' | 'Habit' | 'Community';
}

export const SAMPLE_CHALLENGES: ReadingChallenge[] = [
  {
    id: 'four-genres',
    title: 'Four Distinct Voices',
    subtitle: 'Read across Fiction, Mystery, Romance and Nonfiction this year',
    target: 4,
    unit: 'genres',
    category: 'Genre',
  },
  {
    id: 'evening-habit',
    title: '30 Quiet Evenings',
    subtitle: 'Log at least fifteen unhurried minutes of reading for 30 days',
    target: 30,
    unit: 'evenings',
    category: 'Habit',
  },
  {
    id: 'small-press',
    title: 'Circle Buddy Read',
    subtitle: 'Share three spoiler-safe chapter reflections with a reading circle',
    target: 3,
    unit: 'reflections',
    category: 'Community',
  },
];

export const QUOTE_COLLECTIONS = [
  'All passages',
  'On Solitude',
  'On Memory',
  'On Place',
  'Personal Notes',
] as const;

export const FAQ_ITEMS = [
  {
    q: 'What is Folio Room?',
    a: 'Folio Room is a personal space for your reading life—combining book discovery, reading progress, personal reading memories (why you saved a title and who recommended it), saved passages, and thoughtful reader circles in one quiet editorial workspace.',
  },
  {
    q: 'How do I track books?',
    a: 'Click any book in the 3D orbit or in the Discovery shelf below to add it to My Shelf, set its reading status (Want to Read, Reading, Finished, or Did Not Finish), record half- or quarter-star ratings, log weekly pages, and organize your Up Next queue.',
  },
  {
    q: 'Can I save personal notes and quotations?',
    a: 'Yes. Every book holds both a private Reading Memory (who recommended it, where you found it, private reflections, tags, and reminders) and a Saved Passages notebook with page numbers, chapters, collections, and printable quote-card exports.',
  },
  {
    q: 'How does offline library access work?',
    a: 'Folio Room caches its app shell via a Service Worker and persists your shelf, reading memories, passages, goals, and queued progress updates in browser IndexedDB. When connectivity returns, queued updates synchronize cleanly. Offline storage covers your personal metadata, notes, quotes, and progress—never copyrighted full-text novels.',
  },
  {
    q: 'Can I discover and connect with other readers?',
    a: 'In this demonstration build, the Reading Together section showcases sample reader profiles, follow states, buddy-read progress, and spoiler-aware chapter discussions locally in your browser. Multi-user live synchronization is not connected to a remote social backend yet.',
  },
  {
    q: 'Can I import my existing reading list?',
    a: 'Direct CSV/Goodreads file import is planned for a future release and is not wired to a backend parser yet. Today you can curate and persist your shelf, Up Next queue, memories, and quotes locally across sessions.',
  },
  {
    q: 'Is the platform free?',
    a: 'This Folio Room interactive reading space runs completely free as a local browser demonstration with no sign-up wall or paid subscription required.',
  },
  {
    q: 'Can I use it on mobile?',
    a: 'Yes. Both the 3D orbit hero (with touch drag-to-throw, 3-column grid morph, and mobile focus layout) and every editorial section below adapt cleanly to phones and tablets.',
  },
];

export function extractAllQuotes(
  journals: JournalMap,
  books: { id: string; title: string; author: string }[]
): Array<
  SavedPassage & {
    bookId: string;
    bookTitle: string;
    author: string;
    bookImage: string;
    bookImageCaption: string;
    isSample: boolean;
  }
> {
  const list: Array<
    SavedPassage & {
      bookId: string;
      bookTitle: string;
      author: string;
      bookImage: string;
      bookImageCaption: string;
      isSample: boolean;
    }
  > = [];
  for (const b of books) {
    const entry = journals[b.id];
    if (!entry?.passages?.length) continue;
    for (const p of entry.passages) {
      const resolved = resolvePassageImage(b.id, p.bookImage);
      list.push({
        ...p,
        bookId: b.id,
        bookTitle: b.title,
        author: b.author,
        bookImage: resolved.src,
        bookImageCaption: resolved.caption,
        isSample: p.isSample ?? p.id.startsWith('seed-'),
      });
    }
  }
  return list.sort((a, b) => b.createdAt - a.createdAt);
}
