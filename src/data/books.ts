export type BookCategory = 'Fiction' | 'Mystery' | 'Romance' | 'Nonfiction';
export type BookMood =
  | 'Adventurous'
  | 'Emotional'
  | 'Mysterious'
  | 'Funny'
  | 'Uplifting'
  | 'Thought-provoking';
export type BookPace = 'Slow' | 'Medium' | 'Fast';

export interface BookItem {
  id: string;
  index: number;
  title: string;
  author: string;
  category: BookCategory;
  moods: BookMood[];
  pace: BookPace;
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
  baseTilt: number;
  seed: number;
  coverImage: string;
  artPlacement: 'top-open' | 'top-dark' | 'editorial-band' | 'svg-cover';
}

export const CATEGORIES: BookCategory[] = ['Fiction', 'Mystery', 'Romance', 'Nonfiction'];
export const MOODS: BookMood[] = [
  'Adventurous',
  'Emotional',
  'Mysterious',
  'Funny',
  'Uplifting',
  'Thought-provoking',
];
export const PACES: BookPace[] = ['Slow', 'Medium', 'Fast'];

export const BASE_TILTS = [-16, 12, -8, 15, -13, 9, -18, 11, -6, 17, -12, 7];

function svgUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

const SVG_REMAINS = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#22303c"/>
  <rect x="20" y="20" width="260" height="358" stroke="#e8dfc8" stroke-opacity="0.22" stroke-width="1"/>
  <path d="M90 326 V202 C90 160 118 136 150 136 C182 136 210 160 210 202 V326 Z" fill="#18232c" stroke="#e8dfc8" stroke-opacity="0.5" stroke-width="1.2"/>
  <line x1="150" y1="136" x2="150" y2="326" stroke="#e8dfc8" stroke-opacity="0.28" stroke-width="1"/>
  <line x1="90" y1="214" x2="210" y2="214" stroke="#e8dfc8" stroke-opacity="0.28" stroke-width="1"/>
  <line x1="90" y1="270" x2="210" y2="270" stroke="#e8dfc8" stroke-opacity="0.22" stroke-width="1"/>
  <circle cx="150" cy="182" r="22" fill="#e8dfc8" fill-opacity="0.16"/>
  <path d="M74 326 H226" stroke="#e8dfc8" stroke-opacity="0.45" stroke-width="1.2"/>
</svg>
`);

const SVG_MOONSTONE = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#253b34"/>
  <rect x="20" y="20" width="260" height="358" stroke="#ead785" stroke-opacity="0.26" stroke-width="1"/>
  <circle cx="150" cy="240" r="76" stroke="#ead785" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="3 4"/>
  <circle cx="150" cy="240" r="56" stroke="#ead785" stroke-opacity="0.45" stroke-width="1"/>
  <polygon points="150,174 188,202 188,278 150,306 112,278 112,202" fill="#ead785" fill-opacity="0.88" stroke="#172722" stroke-width="1.5"/>
  <polygon points="150,192 174,212 174,268 150,288 126,268 126,212" fill="none" stroke="#172722" stroke-opacity="0.55" stroke-width="1.1"/>
  <line x1="112" y1="202" x2="174" y2="268" stroke="#172722" stroke-opacity="0.25" stroke-width="1"/>
  <line x1="188" y1="202" x2="126" y2="268" stroke="#172722" stroke-opacity="0.25" stroke-width="1"/>
  <line x1="150" y1="146" x2="150" y2="174" stroke="#ead785" stroke-opacity="0.45" stroke-width="1"/>
  <line x1="150" y1="306" x2="150" y2="334" stroke="#ead785" stroke-opacity="0.45" stroke-width="1"/>
</svg>
`);

const SVG_THURSDAY = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#c9412b"/>
  <rect x="20" y="20" width="260" height="358" stroke="#f4f1ea" stroke-opacity="0.32" stroke-width="1"/>
  <path d="M114 294 C114 274 128 260 150 260 C172 260 186 274 186 294 C186 308 178 318 166 323 L175 352 H125 L134 323 C122 318 114 308 114 294 Z" fill="#f4f1ea" fill-opacity="0.92"/>
  <circle cx="150" cy="216" r="46" stroke="#f4f1ea" stroke-opacity="0.55" stroke-width="1.4"/>
  <line x1="150" y1="182" x2="150" y2="216" stroke="#f4f1ea" stroke-width="1.8" stroke-linecap="round"/>
  <line x1="150" y1="216" x2="173" y2="226" stroke="#f4f1ea" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="150" cy="216" r="3.2" fill="#f4f1ea"/>
</svg>
`);

const SVG_NORMAL_PEOPLE = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#3668a8"/>
  <rect x="20" y="20" width="260" height="358" stroke="#f6e27f" stroke-opacity="0.28" stroke-width="1"/>
  <circle cx="128" cy="242" r="56" stroke="#f6e27f" stroke-opacity="0.92" stroke-width="2"/>
  <circle cx="172" cy="242" r="56" stroke="#ffffff" stroke-opacity="0.86" stroke-width="2"/>
  <circle cx="150" cy="242" r="10" fill="#f6e27f" fill-opacity="0.28"/>
  <line x1="60" y1="336" x2="240" y2="336" stroke="#ffffff" stroke-opacity="0.3" stroke-width="1"/>
</svg>
`);

const SVG_ACHILLES = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#e6c86e"/>
  <rect x="20" y="20" width="260" height="358" stroke="#1d283a" stroke-opacity="0.25" stroke-width="1"/>
  <circle cx="150" cy="246" r="64" fill="#1d283a" fill-opacity="0.08" stroke="#1d283a" stroke-width="1.4"/>
  <path d="M122 308 L150 174 L178 308" stroke="#1d283a" stroke-width="2" fill="none"/>
  <line x1="150" y1="152" x2="150" y2="332" stroke="#1d283a" stroke-width="1.5"/>
  <circle cx="150" cy="246" r="24" fill="#1d283a"/>
  <circle cx="150" cy="246" r="10" fill="#e6c86e"/>
</svg>
`);

const SVG_ARCHITECTURE = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 398" fill="none">
  <rect width="300" height="398" fill="#ebe5d9"/>
  <rect x="20" y="20" width="260" height="358" stroke="#1e3a5f" stroke-opacity="0.22" stroke-width="1"/>
  <polygon points="74,218 150,174 226,218" stroke="#1e3a5f" stroke-width="1.6" fill="#1e3a5f" fill-opacity="0.07"/>
  <line x1="74" y1="226" x2="226" y2="226" stroke="#1e3a5f" stroke-width="1.5"/>
  <rect x="92" y="226" width="12" height="94" stroke="#1e3a5f" stroke-width="1.2" fill="none"/>
  <rect x="126" y="226" width="12" height="94" stroke="#1e3a5f" stroke-width="1.2" fill="none"/>
  <rect x="162" y="226" width="12" height="94" stroke="#1e3a5f" stroke-width="1.2" fill="none"/>
  <rect x="196" y="226" width="12" height="94" stroke="#1e3a5f" stroke-width="1.2" fill="none"/>
  <line x1="68" y1="320" x2="232" y2="320" stroke="#1e3a5f" stroke-width="1.8"/>
  <line x1="60" y1="328" x2="240" y2="328" stroke="#1e3a5f" stroke-opacity="0.5" stroke-width="1.2"/>
</svg>
`);

const RAW_BOOKS: Omit<BookItem, 'index' | 'baseTilt' | 'seed'>[] = [
  {
    id: 'piranesi',
    title: 'Piranesi',
    author: 'Susanna Clarke',
    category: 'Fiction',
    moods: ['Mysterious', 'Thought-provoking', 'Adventurous'],
    pace: 'Medium',
    pages: 245,
    year: 2020,
    format: 'Hardcover',
    colors: {
      cover: '#e8e3d8',
      spine: '#c7bfb0',
      endpaper: '#1c2630',
      ink: '#1a2026',
      mutedInk: '#5f676e',
    },
    note: 'Inside an infinite House of tiled halls and crashing tides, a solitary scholar maps the statues and uncovers the quiet truth of his own memory.',
    coverImage: '/src/assets/images/cover_piranesi_1795933141051.jpg',
    artPlacement: 'top-open',
  },
  {
    id: 'the-secret-history',
    title: 'The Secret History',
    author: 'Donna Tartt',
    category: 'Mystery',
    moods: ['Mysterious', 'Emotional', 'Thought-provoking'],
    pace: 'Slow',
    pages: 559,
    year: 1992,
    format: 'Hardcover',
    colors: {
      cover: '#181715',
      spine: '#0d0c0b',
      endpaper: '#c9b37e',
      ink: '#f4efe6',
      mutedInk: '#bfb7a4',
    },
    note: 'Six classics students at a snowbound Vermont college cross a moral boundary they cannot unmake, told backward from the confession on page one.',
    coverImage: '/src/assets/images/cover_secret_history_1795933142672.jpg',
    artPlacement: 'top-dark',
  },
  {
    id: 'persuasion',
    title: 'Persuasion',
    author: 'Jane Austen',
    category: 'Romance',
    moods: ['Emotional', 'Uplifting'],
    pace: 'Slow',
    pages: 249,
    year: 1817,
    format: 'Hardcover',
    colors: {
      cover: '#d4ddd2',
      spine: '#96a593',
      endpaper: '#1e2a24',
      ink: '#1a241f',
      mutedInk: '#546159',
    },
    note: 'Eight years after breaking off an engagement under family pressure, Anne Elliot meets Captain Wentworth again—older, quieter and changed by time.',
    coverImage: '/src/assets/images/cover_persuasion_1795933142837.jpg',
    artPlacement: 'top-open',
  },
  {
    id: 'braiding-sweetgrass',
    title: 'Braiding Sweetgrass',
    author: 'Robin Wall Kimmerer',
    category: 'Nonfiction',
    moods: ['Uplifting', 'Thought-provoking', 'Emotional'],
    pace: 'Slow',
    pages: 390,
    year: 2013,
    format: 'Hardcover',
    colors: {
      cover: '#3b593f',
      spine: '#273d2a',
      endpaper: '#efe6d4',
      ink: '#182419',
      mutedInk: '#4d5d4e',
    },
    note: 'A botanist and Citizen Potawatomi scholar weaves Indigenous wisdom with plant science to ask what it means to live in reciprocity with the living world.',
    coverImage: '/src/assets/images/cover_braiding_sweetgrass_1795933143620.jpg',
    artPlacement: 'editorial-band',
  },
  {
    id: 'the-remains-of-the-day',
    title: 'The Remains of the Day',
    author: 'Kazuo Ishiguro',
    category: 'Fiction',
    moods: ['Emotional', 'Thought-provoking'],
    pace: 'Slow',
    pages: 258,
    year: 1989,
    format: 'Hardcover',
    colors: {
      cover: '#22303c',
      spine: '#162029',
      endpaper: '#e8dfc8',
      ink: '#f4efe6',
      mutedInk: '#b7c0c7',
    },
    note: 'A head butler drives across the English countryside in 1956, piecing together decades of quiet duty, unspoken devotion and a life measured in service.',
    coverImage: SVG_REMAINS,
    artPlacement: 'svg-cover',
  },
  {
    id: 'the-moonstone',
    title: 'The Moonstone',
    author: 'Wilkie Collins',
    category: 'Mystery',
    moods: ['Mysterious', 'Adventurous'],
    pace: 'Medium',
    pages: 472,
    year: 1868,
    format: 'Hardcover',
    colors: {
      cover: '#253b34',
      spine: '#172722',
      endpaper: '#ead785',
      ink: '#f6f1e4',
      mutedInk: '#b9c9c2',
    },
    note: 'When a yellow diamond vanishes from a Yorkshire country house, Sergeant Cuff follows a trail of shifting testimonies in an early landmark of detective fiction.',
    coverImage: SVG_MOONSTONE,
    artPlacement: 'svg-cover',
  },
  {
    id: 'normal-people',
    title: 'Normal People',
    author: 'Sally Rooney',
    category: 'Romance',
    moods: ['Emotional', 'Thought-provoking'],
    pace: 'Fast',
    pages: 266,
    year: 2018,
    format: 'Paperback',
    colors: {
      cover: '#3668a8',
      spine: '#244a7c',
      endpaper: '#f6e27f',
      ink: '#ffffff',
      mutedInk: '#d2e0f4',
    },
    note: 'From a small town in Sligo to Trinity College Dublin, Connell and Marianne orbit each other across years of misreading, intimacy and quiet tenderness.',
    coverImage: SVG_NORMAL_PEOPLE,
    artPlacement: 'svg-cover',
  },
  {
    id: 'the-architecture-of-happiness',
    title: 'The Architecture of Happiness',
    author: 'Alain de Botton',
    category: 'Nonfiction',
    moods: ['Thought-provoking', 'Uplifting'],
    pace: 'Medium',
    pages: 280,
    year: 2006,
    format: 'Hardcover',
    colors: {
      cover: '#ebe5d9',
      spine: '#c8c0b0',
      endpaper: '#1e3a5f',
      ink: '#1e3a5f',
      mutedInk: '#5c6c80',
    },
    note: 'Why do certain rooms calm us while others unsettle us? A philosophical walk through brick, glass and the buildings that shape our inner weather.',
    coverImage: SVG_ARCHITECTURE,
    artPlacement: 'svg-cover',
  },
  {
    id: 'invisible-cities',
    title: 'Invisible Cities',
    author: 'Italo Calvino',
    category: 'Fiction',
    moods: ['Adventurous', 'Thought-provoking'],
    pace: 'Medium',
    pages: 165,
    year: 1972,
    format: 'Paperback',
    colors: {
      cover: '#f2ece1',
      spine: '#a84420',
      endpaper: '#d96236',
      ink: '#1b1715',
      mutedInk: '#785a4c',
    },
    note: 'Marco Polo describes fifty-five impossible cities to an aging Kublai Khan—each one a meditation on memory, desire and the hidden architecture of Venice.',
    coverImage: '/src/assets/images/cover_invisible_cities_1795933142221.jpg',
    artPlacement: 'top-open',
  },
  {
    id: 'the-thursday-murder-club',
    title: 'The Thursday Murder Club',
    author: 'Richard Osman',
    category: 'Mystery',
    moods: ['Funny', 'Mysterious', 'Uplifting'],
    pace: 'Fast',
    pages: 382,
    year: 2020,
    format: 'Hardcover',
    colors: {
      cover: '#c9412b',
      spine: '#962c1b',
      endpaper: '#f4f1ea',
      ink: '#faf6ef',
      mutedInk: '#f4c8bf',
    },
    note: 'Four sharp-witted residents of a quiet retirement village meet each week in the Jigsaw Room to reopen unsolved files—until a real body turns up at their gate.',
    coverImage: SVG_THURSDAY,
    artPlacement: 'svg-cover',
  },
  {
    id: 'the-song-of-achilles',
    title: 'The Song of Achilles',
    author: 'Madeline Miller',
    category: 'Romance',
    moods: ['Emotional', 'Adventurous'],
    pace: 'Medium',
    pages: 378,
    year: 2011,
    format: 'Hardcover',
    colors: {
      cover: '#e6c86e',
      spine: '#bfa045',
      endpaper: '#1d283a',
      ink: '#1d283a',
      mutedInk: '#495261',
    },
    note: 'Exiled prince Patroclus grows up beside golden Achilles, forging a bond tested by prophecy, pride and the long shadow of Troy.',
    coverImage: SVG_ACHILLES,
    artPlacement: 'svg-cover',
  },
  {
    id: 'just-kids',
    title: 'Just Kids',
    author: 'Patti Smith',
    category: 'Nonfiction',
    moods: ['Emotional', 'Uplifting', 'Thought-provoking'],
    pace: 'Fast',
    pages: 304,
    year: 2010,
    format: 'Hardcover',
    colors: {
      cover: '#24211f',
      spine: '#141211',
      endpaper: '#e8e3d8',
      ink: '#141414',
      mutedInk: '#5c5852',
    },
    note: 'New York in the late sixties: two young artists sharing bread, notebooks and the Chelsea Hotel before the world knew their names.',
    coverImage: '/src/assets/images/cover_just_kids_1795933143697.jpg',
    artPlacement: 'editorial-band',
  },
];

export const BOOKS: BookItem[] = RAW_BOOKS.map((book, i) => ({
  ...book,
  index: i,
  baseTilt: BASE_TILTS[i],
  seed: Math.sin(i * 91.7) * 0.5 + 0.5,
}));
