import { BOOKS, BookCategory, BookItem, BookMood } from './books';
import LOCAL_BOOKS_JSON from './books.json';
import {
  AccessType,
  CatalogBookRecord,
  CatalogBookSource,
  RightsStatus,
} from '../types/reading';

export type ExploreCategory =
  | 'All Books'
  | 'Classical Literature'
  | 'Fiction'
  | 'Literary Fiction'
  | 'Mystery & Thriller'
  | 'Romance'
  | 'Fantasy'
  | 'Science Fiction'
  | 'Nonfiction'
  | 'Biography'
  | 'History'
  | 'Psychology & Self-Help'
  | 'Poetry';

export type ExploreMood =
  | BookMood
  | 'Dark'
  | 'Relaxing';

export type PrimaryBookType = 'Fiction' | 'Nonfiction';

export type BookSource =
  | 'Folio Room'
  | 'Open Library'
  | 'Google Books'
  | 'Project Gutenberg'
  | 'Personal Upload';

export interface ExploreBook extends BookItem {
  exploreCategories: Exclude<ExploreCategory, 'All Books'>[];
  primaryType: PrimaryBookType;
  exploreMoods: ExploreMood[];
  isbn?: string;
  contentWarnings: string[];
  description: string;
  source?: BookSource;
  matchReason?: string;
  externalUrl?: string;
  contentFile?: string | null;
  contentAvailable?: boolean;
  rightsStatus?: RightsStatus;
  accessType?: AccessType;
  sourceMeta?: CatalogBookSource;
  isCustomBook?: boolean;
}

export const EXPLORE_CATEGORIES: ExploreCategory[] = [
  'All Books',
  'Classical Literature',
  'Fiction',
  'Literary Fiction',
  'Mystery & Thriller',
  'Romance',
  'Fantasy',
  'Science Fiction',
  'Nonfiction',
  'Biography',
  'History',
  'Psychology & Self-Help',
  'Poetry',
];

export const EXPLORE_MOODS: ExploreMood[] = [
  'Adventurous',
  'Emotional',
  'Uplifting',
  'Dark',
  'Funny',
  'Thought-provoking',
  'Mysterious',
  'Relaxing',
];

function svgUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

// Bespoke vector covers matched individually to each book in the catalogue
const SVG_CIRCE = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#172421"/>
  <rect x="20" y="20" width="260" height="358" stroke="#d8b56a" stroke-opacity="0.28" stroke-width="1"/>
  <circle cx="150" cy="242" r="70" stroke="#d8b56a" stroke-opacity="0.35" stroke-width="1.2"/>
  <path d="M168 190 C138 196 124 226 130 256 C136 286 168 296 190 282 C164 282 148 264 148 240 C148 216 158 200 168 190 Z" fill="#d8b56a" fill-opacity="0.9"/>
  <path d="M98 308 Q150 264 202 308" stroke="#d8b56a" stroke-opacity="0.55" stroke-width="1.2"/>
  <path d="M150 286 V336" stroke="#d8b56a" stroke-opacity="0.5" stroke-width="1.2"/>
  <circle cx="116" cy="224" r="2.2" fill="#d8b56a"/>
  <circle cx="192" cy="214" r="1.8" fill="#d8b56a"/>
</svg>
`);

const SVG_DUNE = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#c97236"/>
  <rect x="20" y="20" width="260" height="358" stroke="#1f1510" stroke-opacity="0.22" stroke-width="1"/>
  <circle cx="150" cy="206" r="48" fill="#f2d59b"/>
  <circle cx="158" cy="202" r="38" fill="#c97236"/>
  <path d="M20 294 Q100 246 185 284 T280 266 V378 H20 Z" fill="#8f451d"/>
  <path d="M20 330 Q120 294 210 326 T280 314 V378 H20 Z" fill="#2a1a12"/>
</svg>
`);

const SVG_LEFT_HAND = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#dfe8ef"/>
  <rect x="20" y="20" width="260" height="358" stroke="#1d2f40" stroke-opacity="0.22" stroke-width="1"/>
  <circle cx="118" cy="212" r="26" fill="#1d2f40" fill-opacity="0.88"/>
  <circle cx="178" cy="212" r="38" fill="#7094b2" fill-opacity="0.45" stroke="#1d2f40" stroke-width="1.2"/>
  <path d="M20 306 L94 264 L152 296 L218 254 L280 292 V378 H20 Z" fill="#1d2f40" fill-opacity="0.16"/>
  <path d="M20 326 L112 288 L184 322 L280 282 V378 H20 Z" fill="#1d2f40" fill-opacity="0.3"/>
</svg>
`);

const SVG_STATION_ELEVEN = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#182230"/>
  <rect x="20" y="20" width="260" height="358" stroke="#e9e2d0" stroke-opacity="0.25" stroke-width="1"/>
  <circle cx="150" cy="240" r="68" stroke="#e9e2d0" stroke-opacity="0.4" stroke-width="1.2"/>
  <circle cx="150" cy="240" r="46" stroke="#c89e5a" stroke-opacity="0.6" stroke-width="1"/>
  <path d="M98 282 L150 184 L202 282 Z" stroke="#e9e2d0" stroke-width="1.4" fill="#e9e2d0" fill-opacity="0.08"/>
  <circle cx="150" cy="176" r="4" fill="#c89e5a"/>
  <circle cx="102" cy="186" r="2" fill="#e9e2d0"/>
  <circle cx="204" cy="196" r="2" fill="#e9e2d0"/>
</svg>
`);

const SVG_EDUCATED = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#f2ece0"/>
  <rect x="20" y="20" width="260" height="358" stroke="#2c3e50" stroke-opacity="0.2" stroke-width="1"/>
  <polygon points="72,306 146,192 228,306" fill="#2c3e50" fill-opacity="0.12" stroke="#2c3e50" stroke-width="1.6"/>
  <polygon points="118,306 168,224 228,306" fill="#8b3e2f" fill-opacity="0.25"/>
  <line x1="60" y1="306" x2="240" y2="306" stroke="#2c3e50" stroke-width="1.5"/>
  <line x1="146" y1="192" x2="146" y2="338" stroke="#8b3e2f" stroke-width="1.4"/>
</svg>
`);

const SVG_WARMTH_SUNS = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#291f1a"/>
  <rect x="20" y="20" width="260" height="358" stroke="#e4a95a" stroke-opacity="0.28" stroke-width="1"/>
  <circle cx="150" cy="236" r="54" fill="#e4a95a" fill-opacity="0.9"/>
  <path d="M56 306 H244" stroke="#f5efe2" stroke-opacity="0.7" stroke-width="1.6"/>
  <path d="M84 326 L112 246 M216 326 L188 246" stroke="#f5efe2" stroke-opacity="0.65" stroke-width="1.4"/>
  <line x1="94" y1="292" x2="206" y2="292" stroke="#f5efe2" stroke-opacity="0.4" stroke-width="1"/>
</svg>
`);

const SVG_WRIGHT_BROTHERS = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#1e3547"/>
  <rect x="20" y="20" width="260" height="358" stroke="#ebe3d1" stroke-opacity="0.25" stroke-width="1"/>
  <line x1="56" y1="228" x2="244" y2="228" stroke="#ebe3d1" stroke-width="2"/>
  <line x1="56" y1="252" x2="244" y2="252" stroke="#ebe3d1" stroke-width="2"/>
  <line x1="94" y1="228" x2="94" y2="252" stroke="#ebe3d1" stroke-width="1.3"/>
  <line x1="150" y1="228" x2="150" y2="252" stroke="#ebe3d1" stroke-width="1.3"/>
  <line x1="206" y1="228" x2="206" y2="252" stroke="#ebe3d1" stroke-width="1.3"/>
  <path d="M68 296 Q150 274 232 296" stroke="#d9b26a" stroke-opacity="0.7" stroke-width="1.2" stroke-dasharray="3 4"/>
</svg>
`);

const SVG_THINKING_FAST = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#f4efe5"/>
  <rect x="20" y="20" width="260" height="358" stroke="#1b1a18" stroke-opacity="0.2" stroke-width="1"/>
  <path d="M150 180 A64 64 0 0 0 150 308 Z" fill="#1b1a18"/>
  <path d="M150 180 A64 64 0 0 1 150 308 Z" fill="#c44d34" fill-opacity="0.88"/>
  <line x1="150" y1="164" x2="150" y2="324" stroke="#f4efe5" stroke-width="3"/>
</svg>
`);

const SVG_MANS_SEARCH = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#2c3531"/>
  <rect x="20" y="20" width="260" height="358" stroke="#e9dec8" stroke-opacity="0.24" stroke-width="1"/>
  <path d="M40 304 Q150 226 260 304" stroke="#e9dec8" stroke-opacity="0.45" stroke-width="1.4"/>
  <circle cx="150" cy="238" r="24" fill="#d9a85b" fill-opacity="0.92"/>
  <line x1="150" y1="176" x2="150" y2="202" stroke="#d9a85b" stroke-width="1.4"/>
  <line x1="112" y1="196" x2="128" y2="212" stroke="#d9a85b" stroke-width="1.4"/>
  <line x1="188" y1="196" x2="172" y2="212" stroke="#d9a85b" stroke-width="1.4"/>
</svg>
`);

const SVG_DEVOTIONS = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#e9ece3"/>
  <rect x="20" y="20" width="260" height="358" stroke="#2d4032" stroke-opacity="0.22" stroke-width="1"/>
  <path d="M98 326 Q114 252 132 198" stroke="#2d4032" stroke-width="1.6"/>
  <path d="M136 326 Q146 244 156 184" stroke="#2d4032" stroke-width="1.8"/>
  <path d="M174 326 Q178 258 192 208" stroke="#2d4032" stroke-width="1.4"/>
  <path d="M114 200 Q122 194 130 200 Q138 194 146 200" stroke="#47624e" stroke-width="1.5" fill="none"/>
  <path d="M168 182 Q176 176 184 182 Q192 176 200 182" stroke="#47624e" stroke-width="1.5" fill="none"/>
  <line x1="62" y1="326" x2="238" y2="326" stroke="#2d4032" stroke-opacity="0.45" stroke-width="1.2"/>
</svg>
`);

const SVG_CITIZEN = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#f7f5f0"/>
  <rect x="20" y="20" width="260" height="358" stroke="#161616" stroke-opacity="0.22" stroke-width="1"/>
  <rect x="86" y="188" width="128" height="128" fill="#161616"/>
  <line x1="86" y1="252" x2="214" y2="252" stroke="#f7f5f0" stroke-width="1.4"/>
  <circle cx="150" cy="252" r="14" stroke="#f7f5f0" stroke-width="1.4"/>
</svg>
`);

const SVG_PRIDE = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#dfced1"/>
  <rect x="20" y="20" width="260" height="358" stroke="#4d2630" stroke-opacity="0.25" stroke-width="1"/>
  <ellipse cx="150" cy="248" rx="64" ry="82" fill="#f7f2eb" stroke="#4d2630" stroke-width="1.5"/>
  <path d="M126 248 Q150 206 174 248 Q150 290 126 248 Z" fill="#4d2630" fill-opacity="0.82"/>
  <circle cx="150" cy="248" r="8" fill="#f7f2eb"/>
</svg>
`);

const SVG_HOBBIT = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#2c4430"/>
  <rect x="20" y="20" width="260" height="358" stroke="#e4c678" stroke-opacity="0.3" stroke-width="1"/>
  <circle cx="150" cy="252" r="64" fill="#466b47" stroke="#e4c678" stroke-width="2.2"/>
  <circle cx="150" cy="252" r="48" stroke="#e4c678" stroke-opacity="0.5" stroke-width="1"/>
  <circle cx="150" cy="252" r="6" fill="#e4c678"/>
  <line x1="150" y1="188" x2="150" y2="316" stroke="#2c4430" stroke-width="1.4"/>
</svg>
`);

const SVG_BASKERVILLES = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#1b1d1f"/>
  <rect x="20" y="20" width="260" height="358" stroke="#c8beaa" stroke-opacity="0.24" stroke-width="1"/>
  <circle cx="150" cy="222" r="34" fill="#e4d6a8" fill-opacity="0.85"/>
  <rect x="136" y="204" width="28" height="36" stroke="#1b1d1f" stroke-width="1.6"/>
  <path d="M20 318 Q105 292 168 312 T280 302 V378 H20 Z" fill="#2b2f33"/>
</svg>
`);

const SVG_GENTLEMAN_MOSCOW = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#7d2e29"/>
  <rect x="20" y="20" width="260" height="358" stroke="#f0dfb8" stroke-opacity="0.3" stroke-width="1"/>
  <path d="M98 326 V228 C98 194 121 174 150 174 C179 174 202 194 202 228 V326" stroke="#f0dfb8" stroke-width="1.6" fill="none"/>
  <circle cx="150" cy="236" r="14" stroke="#f0dfb8" stroke-width="1.8"/>
  <line x1="150" y1="250" x2="150" y2="300" stroke="#f0dfb8" stroke-width="1.8"/>
  <line x1="150" y1="282" x2="164" y2="282" stroke="#f0dfb8" stroke-width="1.8"/>
  <line x1="150" y1="294" x2="160" y2="294" stroke="#f0dfb8" stroke-width="1.8"/>
</svg>
`);

const SVG_SAPIENS = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#efe6d3"/>
  <rect x="20" y="20" width="260" height="358" stroke="#472d1b" stroke-opacity="0.24" stroke-width="1"/>
  <circle cx="150" cy="242" r="62" stroke="#a64829" stroke-width="1.5" stroke-dasharray="4 4"/>
  <circle cx="150" cy="242" r="36" fill="#a64829" fill-opacity="0.14" stroke="#472d1b" stroke-width="1.5"/>
  <path d="M126 242 H174 M150 218 V266" stroke="#472d1b" stroke-width="1.5"/>
</svg>
`);

const SVG_FRANKENSTEIN = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#20282c"/>
  <rect x="20" y="20" width="260" height="358" stroke="#d5d1c6" stroke-opacity="0.24" stroke-width="1"/>
  <polygon points="48,326 118,224 186,326" fill="#2d383d" stroke="#d5d1c6" stroke-opacity="0.4" stroke-width="1.2"/>
  <polygon points="124,326 192,208 258,326" fill="#171d20" stroke="#d5d1c6" stroke-opacity="0.55" stroke-width="1.2"/>
  <polyline points="164,158 148,196 168,198 144,242" stroke="#e4c878" stroke-width="1.8" fill="none"/>
</svg>
`);

const SVG_SECRET_GARDEN = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#dfe6d5"/>
  <rect x="20" y="20" width="260" height="358" stroke="#314933" stroke-opacity="0.24" stroke-width="1"/>
  <path d="M104 326 V228 C104 196 124 176 150 176 C176 176 196 196 196 228 V326 Z" stroke="#314933" stroke-width="1.8" fill="#314933" fill-opacity="0.08"/>
  <line x1="150" y1="176" x2="150" y2="326" stroke="#314933" stroke-width="1.2"/>
  <circle cx="128" cy="242" r="10" fill="#c97d7f" fill-opacity="0.7"/>
  <circle cx="172" cy="224" r="8" fill="#c97d7f" fill-opacity="0.7"/>
  <circle cx="164" cy="272" r="9" fill="#c97d7f" fill-opacity="0.7"/>
</svg>
`);

const SVG_TWO_CITIES = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#1e242b"/>
  <rect x="20" y="20" width="260" height="358" stroke="#e4d6b5" stroke-opacity="0.26" stroke-width="1"/>
  <path d="M56 320 H134 V246 C134 222 114 206 95 206 C76 206 56 222 56 246 Z" fill="#e4d6b5" fill-opacity="0.14" stroke="#e4d6b5" stroke-width="1.3"/>
  <path d="M166 320 H244 V246 C244 222 224 206 205 206 C186 206 166 222 166 246 Z" fill="#a83d2c" fill-opacity="0.35" stroke="#e4d6b5" stroke-width="1.3"/>
  <line x1="48" y1="320" x2="252" y2="320" stroke="#e4d6b5" stroke-opacity="0.6" stroke-width="1.4"/>
  <circle cx="150" cy="184" r="7" fill="#a83d2c"/>
</svg>
`);

const SVG_TREASURE_ISLAND = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#18323a"/>
  <rect x="20" y="20" width="260" height="358" stroke="#e2c374" stroke-opacity="0.3" stroke-width="1"/>
  <circle cx="150" cy="242" r="64" stroke="#e2c374" stroke-opacity="0.45" stroke-width="1.4" stroke-dasharray="4 4"/>
  <path d="M150 184 L164 232 L212 242 L164 252 L150 300 L136 252 L88 242 L136 232 Z" fill="#e2c374" fill-opacity="0.88"/>
  <circle cx="150" cy="242" r="8" fill="#18323a"/>
</svg>
`);

const SVG_ALICE = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#e3ebf2"/>
  <rect x="20" y="20" width="260" height="358" stroke="#264059" stroke-opacity="0.24" stroke-width="1"/>
  <circle cx="150" cy="246" r="58" fill="#ffffff" stroke="#264059" stroke-width="2"/>
  <circle cx="150" cy="246" r="46" stroke="#c94b3b" stroke-opacity="0.6" stroke-width="1" stroke-dasharray="2 4"/>
  <line x1="150" y1="246" x2="150" y2="210" stroke="#264059" stroke-width="2" stroke-linecap="round"/>
  <line x1="150" y1="246" x2="176" y2="256" stroke="#c94b3b" stroke-width="2" stroke-linecap="round"/>
  <circle cx="150" cy="246" r="4" fill="#264059"/>
</svg>
`);

const SVG_DRACULA = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#161214"/>
  <rect x="20" y="20" width="260" height="358" stroke="#9e242a" stroke-opacity="0.45" stroke-width="1"/>
  <circle cx="150" cy="222" r="48" fill="#9e242a" fill-opacity="0.88"/>
  <path d="M90 326 L124 238 L150 284 L176 238 L210 326 Z" fill="#161214"/>
  <path d="M52 326 H248" stroke="#e8dfd3" stroke-opacity="0.4" stroke-width="1.2"/>
</svg>
`);

const SVG_OZ = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#1b3a2e"/>
  <rect x="20" y="20" width="260" height="358" stroke="#e9c85b" stroke-opacity="0.32" stroke-width="1"/>
  <path d="M126 336 Q142 268 150 218 Q158 268 174 336 Z" fill="#e9c85b" fill-opacity="0.9"/>
  <polygon points="150,174 168,214 150,232 132,214" fill="#63b385" stroke="#e9c85b" stroke-width="1.5"/>
</svg>
`);

const SVG_TIME_MACHINE = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#231f1b"/>
  <rect x="20" y="20" width="260" height="358" stroke="#d8a85a" stroke-opacity="0.32" stroke-width="1"/>
  <circle cx="150" cy="242" r="64" stroke="#d8a85a" stroke-width="1.6"/>
  <circle cx="150" cy="242" r="44" stroke="#d8a85a" stroke-opacity="0.55" stroke-dasharray="5 4" stroke-width="1.4"/>
  <circle cx="150" cy="242" r="22" fill="#d8a85a" fill-opacity="0.2" stroke="#d8a85a" stroke-width="1.4"/>
  <line x1="150" y1="168" x2="150" y2="316" stroke="#d8a85a" stroke-opacity="0.4" stroke-width="1"/>
</svg>
`);

// Extra metadata mapped to the 12 core hero books so all volumes share one schema
const CORE_BOOK_META: Record<
  string,
  {
    exploreCategories: Exclude<ExploreCategory, 'All Books'>[];
    primaryType: PrimaryBookType;
    exploreMoods: ExploreMood[];
    isbn?: string;
    contentWarnings: string[];
  }
> = {
  piranesi: {
    exploreCategories: ['Fiction', 'Fantasy', 'Literary Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Mysterious', 'Thought-provoking', 'Adventurous'],
    isbn: '978-1635575637',
    contentWarnings: ['Isolation'],
  },
  'the-secret-history': {
    exploreCategories: ['Mystery & Thriller', 'Literary Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Dark', 'Mysterious', 'Emotional', 'Thought-provoking'],
    isbn: '978-1400031702',
    contentWarnings: ['Murder', 'Substance use'],
  },
  persuasion: {
    exploreCategories: ['Romance', 'Fiction', 'Literary Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Emotional', 'Uplifting', 'Relaxing'],
    isbn: '978-0141439686',
    contentWarnings: [],
  },
  'braiding-sweetgrass': {
    exploreCategories: ['Nonfiction', 'Psychology & Self-Help'],
    primaryType: 'Nonfiction',
    exploreMoods: ['Uplifting', 'Thought-provoking', 'Relaxing'],
    isbn: '978-1571313560',
    contentWarnings: [],
  },
  'the-remains-of-the-day': {
    exploreCategories: ['Fiction', 'Literary Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Emotional', 'Thought-provoking'],
    isbn: '978-0679731726',
    contentWarnings: ['Grief'],
  },
  'the-moonstone': {
    exploreCategories: ['Mystery & Thriller', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Mysterious', 'Adventurous'],
    isbn: '978-0140434088',
    contentWarnings: [],
  },
  'normal-people': {
    exploreCategories: ['Romance', 'Literary Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Emotional', 'Thought-provoking'],
    isbn: '978-1984822185',
    contentWarnings: ['Mental health'],
  },
  'the-architecture-of-happiness': {
    exploreCategories: ['Nonfiction', 'Psychology & Self-Help'],
    primaryType: 'Nonfiction',
    exploreMoods: ['Thought-provoking', 'Uplifting', 'Relaxing'],
    isbn: '978-0307277244',
    contentWarnings: [],
  },
  'invisible-cities': {
    exploreCategories: ['Fiction', 'Literary Fiction', 'Fantasy'],
    primaryType: 'Fiction',
    exploreMoods: ['Adventurous', 'Thought-provoking', 'Relaxing'],
    isbn: '978-0156453806',
    contentWarnings: [],
  },
  'the-thursday-murder-club': {
    exploreCategories: ['Mystery & Thriller', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Funny', 'Mysterious', 'Uplifting'],
    isbn: '978-1984880963',
    contentWarnings: ['Murder'],
  },
  'the-song-of-achilles': {
    exploreCategories: ['Romance', 'Fantasy', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Emotional', 'Adventurous'],
    isbn: '978-0062060624',
    contentWarnings: ['War', 'Grief'],
  },
  'just-kids': {
    exploreCategories: ['Nonfiction', 'Biography'],
    primaryType: 'Nonfiction',
    exploreMoods: ['Emotional', 'Uplifting', 'Thought-provoking'],
    isbn: '978-0060936228',
    contentWarnings: ['Grief'],
  },
};

const CORE_EXPLORE_BOOKS: ExploreBook[] = BOOKS.map((book) => {
  const extra = CORE_BOOK_META[book.id];
  return {
    ...book,
    exploreCategories: extra.exploreCategories,
    primaryType: extra.primaryType,
    exploreMoods: extra.exploreMoods,
    isbn: extra.isbn,
    contentWarnings: extra.contentWarnings,
    description: book.note,
  };
});

interface AdditionalBookInput {
  id: string;
  title: string;
  author: string;
  category: BookCategory;
  exploreCategories: Exclude<ExploreCategory, 'All Books'>[];
  primaryType: PrimaryBookType;
  exploreMoods: ExploreMood[];
  pace: 'Slow' | 'Medium' | 'Fast';
  pages: number;
  year: number;
  format: 'Hardcover' | 'Paperback';
  isbn?: string;
  contentWarnings: string[];
  colors: BookItem['colors'];
  description: string;
  coverImage: string;
}

const ADDITIONAL_RAW: AdditionalBookInput[] = [
  {
    id: 'circe',
    title: 'Circe',
    author: 'Madeline Miller',
    category: 'Fiction',
    exploreCategories: ['Fantasy', 'Fiction', 'Literary Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Emotional', 'Adventurous', 'Mysterious'],
    pace: 'Medium',
    pages: 393,
    year: 2018,
    format: 'Hardcover',
    isbn: '978-0316556347',
    contentWarnings: ['Violence'],
    colors: {
      cover: '#172421',
      spine: '#0f1715',
      endpaper: '#d8b56a',
      ink: '#f6efe0',
      mutedInk: '#c8be9d',
    },
    description:
      'Banished to the island of Aiaia, the witch Circe hones her craft among lions, herbs and visiting mortals, claiming a fierce voice inside ancient myth.',
    coverImage: SVG_CIRCE,
  },
  {
    id: 'dune',
    title: 'Dune',
    author: 'Frank Herbert',
    category: 'Fiction',
    exploreCategories: ['Science Fiction', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Adventurous', 'Dark', 'Thought-provoking'],
    pace: 'Slow',
    pages: 688,
    year: 1965,
    format: 'Hardcover',
    isbn: '978-0441172719',
    contentWarnings: ['Violence', 'War'],
    colors: {
      cover: '#c97236',
      spine: '#8f451d',
      endpaper: '#2a1a12',
      ink: '#1f1510',
      mutedInk: '#54311e',
    },
    description:
      'Set on the desert planet Arrakis, young Paul Atreides navigates imperial betrayal, ecology and prophecy over the universe’s most coveted substance.',
    coverImage: SVG_DUNE,
  },
  {
    id: 'left-hand-of-darkness',
    title: 'The Left Hand of Darkness',
    author: 'Ursula K. Le Guin',
    category: 'Fiction',
    exploreCategories: ['Science Fiction', 'Literary Fiction', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Thought-provoking', 'Emotional', 'Adventurous'],
    pace: 'Medium',
    pages: 304,
    year: 1969,
    format: 'Paperback',
    isbn: '978-0441478125',
    contentWarnings: ['Isolation'],
    colors: {
      cover: '#dfe8ef',
      spine: '#7094b2',
      endpaper: '#1d2f40',
      ink: '#1d2f40',
      mutedInk: '#50677c',
    },
    description:
      'An envoy from an interstellar union crosses a frozen planet alongside a disgraced minister, discovering loyalty where every certainty shifts.',
    coverImage: SVG_LEFT_HAND,
  },
  {
    id: 'station-eleven',
    title: 'Station Eleven',
    author: 'Emily St. John Mandel',
    category: 'Fiction',
    exploreCategories: ['Science Fiction', 'Literary Fiction', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Emotional', 'Thought-provoking', 'Mysterious'],
    pace: 'Medium',
    pages: 333,
    year: 2014,
    format: 'Paperback',
    isbn: '978-0804172448',
    contentWarnings: ['Pandemic', 'Grief'],
    colors: {
      cover: '#182230',
      spine: '#0f1620',
      endpaper: '#c89e5a',
      ink: '#f4efe4',
      mutedInk: '#b7c0cc',
    },
    description:
      'Twenty years after a collapse reshapes the world, a traveling troupe performs Shakespeare across Great Lakes settlements—bound together by an obscure comic book.',
    coverImage: SVG_STATION_ELEVEN,
  },
  {
    id: 'educated',
    title: 'Educated',
    author: 'Tara Westover',
    category: 'Nonfiction',
    exploreCategories: ['Biography', 'Nonfiction'],
    primaryType: 'Nonfiction',
    exploreMoods: ['Emotional', 'Thought-provoking', 'Uplifting'],
    pace: 'Fast',
    pages: 334,
    year: 2018,
    format: 'Hardcover',
    isbn: '978-0399590504',
    contentWarnings: ['Family trauma'],
    colors: {
      cover: '#f2ece0',
      spine: '#8b3e2f',
      endpaper: '#2c3e50',
      ink: '#2c3e50',
      mutedInk: '#616e7a',
    },
    description:
      'Raised off the grid in the mountains of Idaho, Westover steps into a classroom for the first time at seventeen and charts an unforgettable passage toward self-invention.',
    coverImage: SVG_EDUCATED,
  },
  {
    id: 'warmth-of-other-suns',
    title: 'The Warmth of Other Suns',
    author: 'Isabel Wilkerson',
    category: 'Nonfiction',
    exploreCategories: ['History', 'Nonfiction', 'Biography'],
    primaryType: 'Nonfiction',
    exploreMoods: ['Emotional', 'Thought-provoking'],
    pace: 'Slow',
    pages: 622,
    year: 2010,
    format: 'Hardcover',
    isbn: '978-0679763888',
    contentWarnings: ['Racial violence'],
    colors: {
      cover: '#291f1a',
      spine: '#18120f',
      endpaper: '#e4a95a',
      ink: '#f5efe2',
      mutedInk: '#cbbca6',
    },
    description:
      'Through three intimate life stories, Wilkerson chronicles the decades-long Great Migration that reshaped American cities, culture and family memory.',
    coverImage: SVG_WARMTH_SUNS,
  },
  {
    id: 'the-wright-brothers',
    title: 'The Wright Brothers',
    author: 'David McCullough',
    category: 'Nonfiction',
    exploreCategories: ['History', 'Biography', 'Nonfiction'],
    primaryType: 'Nonfiction',
    exploreMoods: ['Uplifting', 'Adventurous'],
    pace: 'Fast',
    pages: 320,
    year: 2015,
    format: 'Hardcover',
    isbn: '978-1476728742',
    contentWarnings: [],
    colors: {
      cover: '#1e3547',
      spine: '#132330',
      endpaper: '#ebe3d1',
      ink: '#f6f1e4',
      mutedInk: '#bac7d1',
    },
    description:
      'Drawn from diaries, letters and scrapbooks, the story of two bicycle mechanics from Dayton whose patient notebooks taught humanity how to fly.',
    coverImage: SVG_WRIGHT_BROTHERS,
  },
  {
    id: 'thinking-fast-and-slow',
    title: 'Thinking, Fast and Slow',
    author: 'Daniel Kahneman',
    category: 'Nonfiction',
    exploreCategories: ['Psychology & Self-Help', 'Nonfiction'],
    primaryType: 'Nonfiction',
    exploreMoods: ['Thought-provoking'],
    pace: 'Slow',
    pages: 499,
    year: 2011,
    format: 'Paperback',
    isbn: '978-0374533557',
    contentWarnings: [],
    colors: {
      cover: '#f4efe5',
      spine: '#c44d34',
      endpaper: '#1b1a18',
      ink: '#1b1a18',
      mutedInk: '#646058',
    },
    description:
      'Nobel laureate Daniel Kahneman maps the two systems that guide human judgment—fast intuition and deliberate reason—and the quiet biases woven into both.',
    coverImage: SVG_THINKING_FAST,
  },
  {
    id: 'mans-search-for-meaning',
    title: "Man's Search for Meaning",
    author: 'Viktor E. Frankl',
    category: 'Nonfiction',
    exploreCategories: ['Psychology & Self-Help', 'Biography', 'Nonfiction'],
    primaryType: 'Nonfiction',
    exploreMoods: ['Thought-provoking', 'Emotional', 'Uplifting'],
    pace: 'Fast',
    pages: 165,
    year: 1946,
    format: 'Paperback',
    isbn: '978-0807014271',
    contentWarnings: ['Holocaust', 'Grief'],
    colors: {
      cover: '#2c3531',
      spine: '#1b211e',
      endpaper: '#d9a85b',
      ink: '#f5efe2',
      mutedInk: '#b7c1bc',
    },
    description:
      'Psychiatrist Viktor Frankl reflects on survival inside wartime camps and introduces logotherapy—the conviction that purpose sustains us through suffering.',
    coverImage: SVG_MANS_SEARCH,
  },
  {
    id: 'devotions',
    title: 'Devotions',
    author: 'Mary Oliver',
    category: 'Fiction',
    exploreCategories: ['Poetry'],
    primaryType: 'Nonfiction',
    exploreMoods: ['Relaxing', 'Uplifting', 'Emotional'],
    pace: 'Slow',
    pages: 480,
    year: 2017,
    format: 'Hardcover',
    isbn: '978-0399563249',
    contentWarnings: [],
    colors: {
      cover: '#e9ece3',
      spine: '#47624e',
      endpaper: '#2d4032',
      ink: '#2d4032',
      mutedInk: '#5c6e5f',
    },
    description:
      'Over two hundred poems selected by Mary Oliver across five decades of attentive walking—wild geese, salt marshes, morning dew and quiet wonder.',
    coverImage: SVG_DEVOTIONS,
  },
  {
    id: 'citizen',
    title: 'Citizen: An American Lyric',
    author: 'Claudia Rankine',
    category: 'Nonfiction',
    exploreCategories: ['Poetry', 'Nonfiction'],
    primaryType: 'Nonfiction',
    exploreMoods: ['Thought-provoking', 'Emotional', 'Dark'],
    pace: 'Medium',
    pages: 169,
    year: 2014,
    format: 'Paperback',
    isbn: '978-1555976903',
    contentWarnings: ['Racial prejudice'],
    colors: {
      cover: '#f7f5f0',
      spine: '#161616',
      endpaper: '#161616',
      ink: '#161616',
      mutedInk: '#6a665f',
    },
    description:
      'A boundary-crossing book of prose poems, essays and visual art examining everyday encounters, public memory and what goes unspoken.',
    coverImage: SVG_CITIZEN,
  },
  {
    id: 'pride-and-prejudice',
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    category: 'Romance',
    exploreCategories: ['Romance', 'Literary Fiction', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Funny', 'Uplifting', 'Emotional'],
    pace: 'Medium',
    pages: 432,
    year: 1813,
    format: 'Hardcover',
    isbn: '978-0141439518',
    contentWarnings: [],
    colors: {
      cover: '#dfced1',
      spine: '#4d2630',
      endpaper: '#f7f2eb',
      ink: '#4d2630',
      mutedInk: '#78505a',
    },
    description:
      'Sparkling conversation, social comedy and hard-won humility unfold between Elizabeth Bennet and Mr. Darcy across drawing rooms in rural Hertfordshire.',
    coverImage: SVG_PRIDE,
  },
  {
    id: 'the-hobbit',
    title: 'The Hobbit',
    author: 'J.R.R. Tolkien',
    category: 'Fiction',
    exploreCategories: ['Fantasy', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Adventurous', 'Uplifting', 'Funny'],
    pace: 'Medium',
    pages: 310,
    year: 1937,
    format: 'Hardcover',
    isbn: '978-0547928227',
    contentWarnings: [],
    colors: {
      cover: '#2c4430',
      spine: '#1e3021',
      endpaper: '#e4c678',
      ink: '#f6f1e4',
      mutedInk: '#c5d1c6',
    },
    description:
      'Reluctant homebody Bilbo Baggins leaves his round green door behind for dwarves, riddles in the dark and a dragon guarding treasure beneath the Lonely Mountain.',
    coverImage: SVG_HOBBIT,
  },
  {
    id: 'hound-of-the-baskervilles',
    title: 'The Hound of the Baskervilles',
    author: 'Arthur Conan Doyle',
    category: 'Mystery',
    exploreCategories: ['Mystery & Thriller', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Mysterious', 'Dark', 'Adventurous'],
    pace: 'Fast',
    pages: 256,
    year: 1902,
    format: 'Paperback',
    isbn: '978-0140437867',
    contentWarnings: [],
    colors: {
      cover: '#1b1d1f',
      spine: '#111214',
      endpaper: '#e4d6a8',
      ink: '#f4efe6',
      mutedInk: '#aba79c',
    },
    description:
      'Sherlock Holmes and Dr. Watson investigate an ancient Dartmoor family curse where lantern light flickers across fog-drenched bogs.',
    coverImage: SVG_BASKERVILLES,
  },
  {
    id: 'a-gentleman-in-moscow',
    title: 'A Gentleman in Moscow',
    author: 'Amor Towles',
    category: 'Fiction',
    exploreCategories: ['Literary Fiction', 'Fiction', 'History'],
    primaryType: 'Fiction',
    exploreMoods: ['Uplifting', 'Funny', 'Relaxing'],
    pace: 'Medium',
    pages: 462,
    year: 2016,
    format: 'Hardcover',
    isbn: '978-0670026197',
    contentWarnings: [],
    colors: {
      cover: '#7d2e29',
      spine: '#571e1a',
      endpaper: '#f0dfb8',
      ink: '#fbf6ec',
      mutedInk: '#e8cbc6',
    },
    description:
      'Ordered in 1922 to spend the rest of his life inside Moscow’s Hotel Metropol, Count Alexander Rostov builds an astonishingly rich world within four walls.',
    coverImage: SVG_GENTLEMAN_MOSCOW,
  },
  {
    id: 'sapiens',
    title: 'Sapiens: A Brief History of Humankind',
    author: 'Yuval Noah Harari',
    category: 'Nonfiction',
    exploreCategories: ['History', 'Nonfiction'],
    primaryType: 'Nonfiction',
    exploreMoods: ['Thought-provoking', 'Adventurous'],
    pace: 'Medium',
    pages: 443,
    year: 2011,
    format: 'Paperback',
    isbn: '978-0062316110',
    contentWarnings: ['War'],
    colors: {
      cover: '#efe6d3',
      spine: '#a64829',
      endpaper: '#472d1b',
      ink: '#472d1b',
      mutedInk: '#785a45',
    },
    description:
      'From early foraging bands to shared myths, agriculture and modern science, a sweeping synthesis of how Homo sapiens reshaped the planet.',
    coverImage: SVG_SAPIENS,
  },
  {
    id: 'frankenstein',
    title: 'Frankenstein',
    author: 'Mary Shelley',
    category: 'Fiction',
    exploreCategories: ['Science Fiction', 'Literary Fiction', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Dark', 'Emotional', 'Thought-provoking'],
    pace: 'Medium',
    pages: 280,
    year: 1818,
    format: 'Hardcover',
    isbn: '978-0141439471',
    contentWarnings: ['Grief', 'Violence'],
    colors: {
      cover: '#20282c',
      spine: '#151a1d',
      endpaper: '#e4c878',
      ink: '#f4efe6',
      mutedInk: '#b7c0c4',
    },
    description:
      'Written when Shelley was eighteen, the haunting chronicle of Victor Frankenstein and the articulate creature left to reckon with abandonment.',
    coverImage: SVG_FRANKENSTEIN,
  },
  {
    id: 'the-secret-garden',
    title: 'The Secret Garden',
    author: 'Frances Hodgson Burnett',
    category: 'Fiction',
    exploreCategories: ['Classical Literature', 'Fiction', 'Fantasy'],
    primaryType: 'Fiction',
    exploreMoods: ['Relaxing', 'Uplifting', 'Mysterious'],
    pace: 'Slow',
    pages: 331,
    year: 1911,
    format: 'Hardcover',
    contentWarnings: ['Grief'],
    colors: {
      cover: '#dfe6d5',
      spine: '#314933',
      endpaper: '#c97d7f',
      ink: '#314933',
      mutedInk: '#5c6f5d',
    },
    description:
      'Inside a sprawling Yorkshire manor, lonely Mary Lennox discovers a rusted key beneath ivy and coaxes an overgrown walled garden—and two households—back to life.',
    coverImage: SVG_SECRET_GARDEN,
  },
  {
    id: 'a-tale-of-two-cities',
    title: 'A Tale of Two Cities',
    author: 'Charles Dickens',
    category: 'Fiction',
    exploreCategories: ['Classical Literature', 'History', 'Literary Fiction', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Emotional', 'Dark', 'Thought-provoking'],
    pace: 'Medium',
    pages: 489,
    year: 1859,
    format: 'Hardcover',
    contentWarnings: ['War'],
    colors: {
      cover: '#1e242b',
      spine: '#12161b',
      endpaper: '#e4d6b5',
      ink: '#f5efe2',
      mutedInk: '#c7bdab',
    },
    description:
      'Set between London and Paris before and during the French Revolution, following Lucie Manette, Charles Darnay and Sydney Carton across sacrifice and upheaval.',
    coverImage: SVG_TWO_CITIES,
  },
  {
    id: 'treasure-island',
    title: 'Treasure Island',
    author: 'Robert Louis Stevenson',
    category: 'Fiction',
    exploreCategories: ['Classical Literature', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Adventurous', 'Mysterious'],
    pace: 'Fast',
    pages: 292,
    year: 1883,
    format: 'Hardcover',
    contentWarnings: [],
    colors: {
      cover: '#18323a',
      spine: '#0f2025',
      endpaper: '#e2c374',
      ink: '#f6f1e4',
      mutedInk: '#c4d2d6',
    },
    description:
      'Young Jim Hawkins sets sail aboard the Hispaniola with an old sea chest’s tattered map, crossing paths with Long John Silver in a classic tale of sea-faring adventure.',
    coverImage: SVG_TREASURE_ISLAND,
  },
  {
    id: 'alices-adventures-in-wonderland',
    title: "Alice's Adventures in Wonderland",
    author: 'Lewis Carroll',
    category: 'Fiction',
    exploreCategories: ['Classical Literature', 'Fantasy', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Funny', 'Adventurous', 'Mysterious'],
    pace: 'Fast',
    pages: 192,
    year: 1865,
    format: 'Paperback',
    contentWarnings: [],
    colors: {
      cover: '#e3ebf2',
      spine: '#264059',
      endpaper: '#c94b3b',
      ink: '#264059',
      mutedInk: '#556c82',
    },
    description:
      'Following a hurried white rabbit down a burrow, Alice tumbles into a dreamworld of shifting logic, tea parties and unforgettable wordplay.',
    coverImage: SVG_ALICE,
  },
  {
    id: 'dracula',
    title: 'Dracula',
    author: 'Bram Stoker',
    category: 'Mystery',
    exploreCategories: ['Classical Literature', 'Mystery & Thriller', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Dark', 'Mysterious', 'Adventurous'],
    pace: 'Medium',
    pages: 488,
    year: 1897,
    format: 'Hardcover',
    contentWarnings: ['Violence'],
    colors: {
      cover: '#161214',
      spine: '#0c090a',
      endpaper: '#9e242a',
      ink: '#f4ece3',
      mutedInk: '#b7a9a5',
    },
    description:
      'Told through journals, letters and ship logs, Jonathan Harker and Van Helsing confront an ancient Transylvanian count arriving on English shores.',
    coverImage: SVG_DRACULA,
  },
  {
    id: 'the-wonderful-wizard-of-oz',
    title: 'The Wonderful Wizard of Oz',
    author: 'L. Frank Baum',
    category: 'Fiction',
    exploreCategories: ['Classical Literature', 'Fantasy', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Uplifting', 'Adventurous', 'Relaxing'],
    pace: 'Fast',
    pages: 216,
    year: 1900,
    format: 'Hardcover',
    contentWarnings: [],
    colors: {
      cover: '#1b3a2e',
      spine: '#11261e',
      endpaper: '#e9c85b',
      ink: '#f8f3e6',
      mutedInk: '#bdd1c6',
    },
    description:
      'Swept from the Kansas prairie by a cyclone, Dorothy follows the yellow brick road with a Scarecrow, Tin Woodman and Lion in search of home.',
    coverImage: SVG_OZ,
  },
  {
    id: 'the-time-machine',
    title: 'The Time Machine',
    author: 'H.G. Wells',
    category: 'Fiction',
    exploreCategories: ['Classical Literature', 'Science Fiction', 'Fiction'],
    primaryType: 'Fiction',
    exploreMoods: ['Thought-provoking', 'Adventurous', 'Dark'],
    pace: 'Fast',
    pages: 148,
    year: 1895,
    format: 'Paperback',
    contentWarnings: [],
    colors: {
      cover: '#231f1b',
      spine: '#161310',
      endpaper: '#d8a85a',
      ink: '#f5efe2',
      mutedInk: '#c7b8a0',
    },
    description:
      'An English inventor journeys across millennia into a distant future of sunlit gardens and subterranean shadows, pioneering modern time-travel fiction.',
    coverImage: SVG_TIME_MACHINE,
  },
];

const ADDITIONAL_EXPLORE_BOOKS: ExploreBook[] = ADDITIONAL_RAW.map((item, idx) => {
  const index = CORE_EXPLORE_BOOKS.length + idx;
  return {
    id: item.id,
    index,
    title: item.title,
    author: item.author,
    category: item.category,
    moods: item.exploreMoods.filter(
      (m): m is BookMood => m !== 'Dark' && m !== 'Relaxing'
    ),
    pace: item.pace,
    pages: item.pages,
    year: item.year,
    format: item.format,
    colors: item.colors,
    note: item.description,
    description: item.description,
    baseTilt: 0,
    seed: Math.sin(index * 91.7) * 0.5 + 0.5,
    coverImage: item.coverImage,
    artPlacement: 'svg-cover',
    exploreCategories: item.exploreCategories,
    primaryType: item.primaryType,
    exploreMoods: item.exploreMoods,
    isbn: item.isbn,
    contentWarnings: item.contentWarnings,
  };
});

export const LOCAL_CATALOGUE_RECORDS: CatalogBookRecord[] =
  LOCAL_BOOKS_JSON as CatalogBookRecord[];

const LOCAL_RECORD_MAP = new Map<string, CatalogBookRecord>(
  LOCAL_CATALOGUE_RECORDS.map((r) => [r.id, r])
);

function enrichWithLocalCatalogueRecord(book: ExploreBook): ExploreBook {
  const rec = LOCAL_RECORD_MAP.get(book.id);
  if (!rec) {
    return {
      ...book,
      contentAvailable: Boolean(book.contentAvailable && book.contentFile),
      rightsStatus: book.rightsStatus || 'tracking-only',
      accessType: book.accessType || 'TRACKING ONLY',
    };
  }

  const nextCategories = [...book.exploreCategories];
  if (
    rec.genre.some((g) => g.toLowerCase() === 'classical literature') &&
    !nextCategories.includes('Classical Literature')
  ) {
    nextCategories.unshift('Classical Literature');
  }

  return {
    ...book,
    title: rec.title,
    author: rec.author,
    description: rec.description,
    year: rec.publicationYear,
    exploreCategories: nextCategories,
    contentFile: rec.contentFile,
    contentAvailable: rec.contentAvailable,
    rightsStatus: rec.rightsStatus,
    accessType: rec.accessType,
    sourceMeta: rec.source,
    source: rec.contentAvailable ? 'Project Gutenberg' : book.source || 'Folio Room',
    // Preserve clean metadata without fabricated ISBNs for books.json entries
    isbn: undefined,
  };
}

export const EXPLORE_CATALOGUE: ExploreBook[] = [
  ...CORE_EXPLORE_BOOKS,
  ...ADDITIONAL_EXPLORE_BOOKS,
].map(enrichWithLocalCatalogueRecord);

export function findExploreBookById(bookId: string | null): ExploreBook | null {
  if (!bookId) return null;
  return EXPLORE_CATALOGUE.find((b) => b.id === bookId) || null;
}
