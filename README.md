# LeafNote (Folio Room) — Your Personal Reading Space

A modern reading platform that brings book discovery, free-to-read books, an in-browser reader, automatic reading progress, and personal reading memories into one place.

The goal is to make reading feel continuous: discover a book, add it to your library, read it on the website when a lawful full text is available, and return later to the exact place where you stopped.

> **Project status:** Hackathon prototype.

---

## Table of Contents

- [What the project does](#what-the-project-does)
- [Key features](#key-features)
- [How reading progress works](#how-reading-progress-works)
- [Book catalogue and content](#book-catalogue-and-content)
- [Authentication](#authentication)
- [Data and storage](#data-and-storage)
- [Getting started](#getting-started)
- [Deployment (Render & Vercel)](#deployment-render--vercel)
- [Project structure](#project-structure)
- [Privacy and security](#privacy-and-security)
- [Copyright and content licensing](#copyright-and-content-licensing)
- [Testing checklist](#testing-checklist)
- [Known prototype limitations](#known-prototype-limitations)
- [Roadmap](#roadmap)
- [Contributing](#contributing)

---

## What the project does

Most book trackers help readers record what they have read. LeafNote brings the actual reading experience and the reader's personal archive together.

Readers can explore a curated catalogue, save books to a personal library, upload their own authorized `.txt` files, and open full-text books in a built-in reader (`/read/:bookId`). Progress is tracked automatically from real page navigation rather than asking users to type a page number or drag a progress slider.

---

## Key features

### 1. Book discovery (`/explore`)
- Browse books by category and genre (`Fiction`, `Classical Literature`, `Mystery`, `Romance`, `Nonfiction`, and more).
- Search by title, author, or mood prompt.
- Filter by mood and reading pace (`slow`, `medium`, `fast`).
- View book descriptions, covers, and reading availability.
- Distinguish books with complete in-app text (**Free to Read**) from metadata-only entries (**Tracking Only**).

### 2. Built-in ebook reader (`/read/:bookId`)
- Read complete bundled public-domain books or user-uploaded `.txt` books directly in the browser.
- Navigate through DOM-measured digital pages and Table of Contents chapters (keyboard arrows, Space, touch swipe, or Previous/Next controls).
- Customize reading preferences: font size, typeface (`serif` / `sans`), line height, reading width (`narrow` / `medium` / `wide`), and colour theme (`light` / `sepia` / `dark`).
- Create bookmarks, colour-coded highlights (`amber`, `sage`, `rose`), and passage notes.
- Resume from the exact saved reading position across reloads.

### 3. Automatic reading progress
Progress for readable books is derived exclusively from real reader navigation events in `src/lib/paginationEngine.ts`:
- The reader paginates actual book content using an off-screen DOM measurement container matching the active reader dimensions and typography.
- Each digital page maps to a stable word-offset range (`startWordOffset`–`endWordOffset`) in the source text.
- Moving forward sequentially updates both `currentPageIndex` and `furthestReadWordOffset`.
- Moving backward updates the current page without erasing the furthest position reached.
- Jumping via the Table of Contents moves the reader without inflating furthest progress.
- Changing font size, reading width, or viewport dimensions repaginates the book while preserving the reader's stable word offset.
- **No manual page-number or progress-percentage inputs** exist anywhere for readable books.

For **Tracking Only** books without in-app text, no fabricated page progress is shown.

### 4. Personal library (`/library`)
- Organize saved books by status: `Want to Read`, `Reading`, `Finished`, and `Did Not Finish`.
- Displays a **Continue where you left off** banner for the most recently read readable book with live page count and percentage.
- Includes an **Add Book** modal supporting both custom `.txt` uploads (stored in IndexedDB with rights confirmation) and metadata-only tracking entries.

### 5. Notes, highlights, and book memories
- Keep private reading memories per book: why it was saved, recommendation source, discovery context, expectations, reflections, and private notes.
- Saved reader highlights bridge into the **Notes & Highlights** carousel (`Section04Quotes`) on the landing page.

### 6. Reader statistics (`Section02Stats`)
- Summarizes completed books, completion milestones, and unique digital pages navigated (computed from `furthestDigitalPageIndex` so revisiting pages never double-counts).

### 7. Authentication
- **Prototype local demo sign-in:** `reader@folioroom.local` / `folio1234` (seeded in `src/lib/authStore.ts` for hackathon demonstration; not for production identity verification).
- **Firebase Authentication (optional):** Supports Google sign-in and Firestore reading-list sync when configured in `firebase-applet-config.json`.

---

## How reading progress works

```text
current position  = active digital page & word offset
furthest position = furthest word offset reached via sequential forward turns
progress          = furthestReadWordOffset / totalWordCount
```

1. Raw text is parsed into chapters and paragraphs with stable word offsets (`parseBookContent`).
2. `paginateInBrowserDom` measures paragraphs against the active container width, height, font, size, and line height.
3. Sequential forward page turns (`applySequentialForwardTurn`) advance `furthestReadWordOffset`.
4. Backward turns (`applySequentialBackwardTurn`) and TOC jumps (`applyDirectJump`) never inflate `furthestReadWordOffset`.
5. Completion triggers only when reaching the final page sequentially, with an undo option (`undoBookCompletion`).

---

## Book catalogue and content

- **Catalogue metadata:** `src/data/books.json` (12 verified public-domain readable books + 4 tracking-only entries).
- **Full texts:** Stored separately in `public/books/<slug>.txt` (not in `localStorage` or JS bundles):
  - `pride-and-prejudice.txt`
  - `persuasion.txt`
  - `frankenstein.txt`
  - `a-tale-of-two-cities.txt`
  - `alices-adventures-in-wonderland.txt`
  - `dracula.txt`
  - `treasure-island.txt`
  - `the-moonstone.txt`
  - `the-secret-garden.txt`
  - `the-time-machine.txt`
  - `the-wonderful-wizard-of-oz.txt`
  - `hound-of-the-baskervilles.txt`

---

## Authentication

- Demo credentials (for prototype testing only):
  - **Email:** `reader@folioroom.local`
  - **Password:** `folio1234`
- For Firebase Google OAuth in production, configure authorized origins and redirect URLs in Firebase Console and Google Cloud Console matching `firebase-applet-config.json`.

---

## Data and storage

| Data | Prototype Storage |
| --- | --- |
| Seed book metadata | `src/data/books.json` |
| Bundled public-domain texts | `public/books/*.txt` |
| Reading position & progress | `localStorage` (`folio-reading-states-v1`) |
| Bookmarks, highlights & settings | `localStorage` (`folio-bookmarks-v1`, `folio-highlights-v1`, `folio-reader-settings-v1`) |
| User library & journals | `localStorage` + IndexedDB (`folio-room-db`) / optional Firestore |
| Custom uploaded `.txt` & cached offline books | IndexedDB (`bookTexts` store) + Service Worker (`public/sw.js`) |

---

## Getting started

### Prerequisites
- Node.js 20+ and npm

### Install dependencies
```bash
npm install
```
*(Note: `.npmrc` sets `legacy-peer-deps=true` for clean installation with Vite 8.)*

### Configure environment variables
```bash
cp .env.example .env.local
```
Set `GEMINI_API_KEY` in `.env.local` if you want to enable the optional AI book-search endpoint (`/api/ai/book-search`). Never commit `.env.local` or private keys.

### Run the development server
```bash
npm run dev
```
The server starts on `http://localhost:3000`.

### Type-check and build for production
```bash
npm run lint
npm run build
```

---

## Deployment (Render & Vercel)

### Render (Full-Stack: Frontend + Express `/api/*` Server)
1. Connect `raj-x3/clone-and-conquer-team-kitkat` (`main`) in Render as a **Blueprint** (uses `render.yaml`) or **Web Service**.
2. Build command: `npm install --include=dev && npm run build`
3. Start command: `npm start`
4. Health check path: `/api/health`
5. Set `NODE_ENV=production` (and optional `GEMINI_API_KEY`).

### Vercel (Frontend SPA + Built-in Reader)
1. Import `raj-x3/clone-and-conquer-team-kitkat` (`main`) in Vercel.
2. Framework preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist` (configured in `vercel.json` with SPA rewrites).

---

## Project structure

```text
folio-room/
├── public/
│   ├── books/                  # Bundled public-domain .txt books
│   └── sw.js                   # Service worker caching app shell & /books/*.txt
├── src/
│   ├── components/
│   │   ├── ReaderPage.tsx      # Built-in paginated ebook reader
│   │   ├── LibraryPage.tsx     # Personal library + Add Book modal
│   │   ├── ExplorePage.tsx     # Catalogue discovery & FLIP transitions
│   │   ├── AuthPage.tsx        # Sign in / Sign up
│   │   └── sections/           # Landing page sections (Hero, Stats, Quotes, Closing)
│   ├── data/
│   │   ├── books.json          # Local book metadata & licensing info
│   │   └── exploreCatalogue.ts # Merged explore catalogue
│   ├── lib/
│   │   ├── paginationEngine.ts # DOM-measured pagination & progress rules
│   │   ├── readingStore.ts     # Reading state, bookmarks, highlights, settings
│   │   ├── customBooksStore.ts # User-added custom book metadata
│   │   ├── offlineDb.ts        # IndexedDB state, sync queue & bookTexts store
│   │   └── authStore.ts        # Auth & per-user reading list storage
│   └── App.tsx                 # SPA router & state orchestration
├── server.ts                   # Express server + Vite middleware + /api/* routes
├── render.yaml                 # Render deployment blueprint
├── vercel.json                 # Vercel SPA rewrite configuration
└── package.json
```

---

## Privacy and security

- Personal notes, memories, bookmarks, and highlights remain private to the local browser profile (or authenticated user) by default.
- Never commit `.env.local` or service-role keys.
- `firestore.rules` defines user-scoped ownership rules when Firestore is enabled.

---

## Copyright and content licensing

All 12 bundled full-text books are pre-1927 public-domain works with source URLs, licenses, and attributions recorded in `src/data/books.json`. Books without cleared full text are marked **Tracking Only** (`contentAvailable: false`).

---

## Testing checklist

### Verified in this build
- [x] `npx tsc --noEmit` passes with `0` errors and `npm run build` succeeds.
- [x] Local catalogue loads without requiring a third-party book API.
- [x] Bundled full-text book (`/read/pride-and-prejudice`) opens in the built-in reader and paginates from actual content (`490` pages).
- [x] Forward and backward page turns update navigation state, and closing/reopening the reader restores the exact saved page.
- [x] `/library` displays **Continue where you left off** for readable books with live page progress and no manual page-entry inputs.
- [x] **Add Book** modal in `/library` contains no manual page-number or progress-percentage fields.

### Remaining manual checks
- [ ] Verify Google OAuth sign-in against a configured Firebase OAuth domain in production.
- [ ] Verify offline reading flow end-to-end after disconnecting network in DevTools.
- [ ] Verify multi-viewport responsive layout across mobile, tablet, and desktop breakpoints.

---

## Known prototype limitations

- Demo email/password sign-in uses local browser storage rather than a production identity server unless Firebase is configured.
- Local reading states, bookmarks, and highlights persist in `localStorage` / IndexedDB rather than cross-device cloud sync.
- Curated catalogue contains 12 full-text public-domain titles plus tracking-only entries rather than a commercial book database.
- Digital page numbers are dynamically generated from reader dimensions and differ from printed editions.

---

## Roadmap

- [ ] Complete production Google OAuth domain verification.
- [ ] Add cross-device cloud sync for reading progress, highlights, and custom books.
- [ ] Expand the curated catalogue of verified public-domain and open-licensed books.
- [ ] Code-split `ReaderPage` for smaller initial bundle size.

---

## Contributing

Contributions should preserve the application's core principles:
1. Reading progress must be derived from actual reader navigation, never manually fabricated.
2. Book content must have verified rights for the intended distribution.
3. Personal reading notes and memories must remain private by default.
4. User statistics must come from real stored activity.
5. New features must not alter the protected 3D hero, Notes & Highlights slider, or final closing section.

*Discover your next story. Read at your own pace. We'll remember where you left off.*
