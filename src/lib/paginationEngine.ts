import { ReadingStateRecord } from '../types/reading';

export interface ParsedBlock {
  blockId: string;
  chapterId: string;
  chapterTitle: string;
  type: 'heading' | 'paragraph';
  text: string;
  words: string[];
  wordCount: number;
  startWordOffset: number;
  endWordOffset: number;
}

export interface ParsedChapter {
  id: string;
  title: string;
  startBlockIndex: number;
  startWordOffset: number;
  endWordOffset: number;
}

export interface ParsedBook {
  chapters: ParsedChapter[];
  blocks: ParsedBlock[];
  totalWordCount: number;
}

export interface PageSegment {
  blockId: string;
  chapterId: string;
  chapterTitle: string;
  type: 'heading' | 'paragraph';
  text: string;
  startWordOffset: number;
  endWordOffset: number;
  continuesPrevious?: boolean;
}

export interface DigitalPage {
  pageIndex: number;
  chapterId: string;
  chapterTitle: string;
  startBlockId: string;
  startWordOffset: number;
  endWordOffset: number;
  segments: PageSegment[];
  content: string;
}

const CHAPTER_HEADING_RE =
  /^(?:chapter|book|part|letter|stave|act|scene|canto|section|epilogue|prologue|preface|introduction)\b[\s.:—–-]*(?:[ivxlcdm\d]+)?(?:[\s.:—–-]+.*)?$/i;

const NUMBERED_CHAPTER_RE = /^\d{1,2}\.\s+[A-Z“"'][\w\s’',:;—–-]{2,68}$/;
const ROMAN_TITLE_RE = /^[IVXLCDM]{1,6}(?:\.\s+|\s+)[A-Z“"'][\w\s’',:;—–-]{2,68}$/;
const STANDALONE_ROMAN_RE = /^[IVXLCDM]{1,7}\.?$/;

function isLikelyChapterHeading(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 90) return false;
  // Reject TOC lines ending in trailing page numbers (e.g. "... 14" or "Page")
  if (/(?:\.{2,}\s*\d+|\s{3,}\d+)$/.test(trimmed)) return false;

  if (CHAPTER_HEADING_RE.test(trimmed)) {
    const wordCount = trimmed.split(/\s+/).length;
    if (wordCount > 13) return false;
    if (/[!?]$/.test(trimmed) && wordCount > 4) return false;
    return true;
  }
  if (NUMBERED_CHAPTER_RE.test(trimmed)) {
    const wordCount = trimmed.split(/\s+/).length;
    return wordCount <= 12 && !/[.!?]$/.test(trimmed);
  }
  if (ROMAN_TITLE_RE.test(trimmed)) {
    const wordCount = trimmed.split(/\s+/).length;
    return wordCount <= 12 && !/[.!?]$/.test(trimmed);
  }
  if (STANDALONE_ROMAN_RE.test(trimmed) && trimmed !== 'I') {
    return true;
  }
  return false;
}

function tokenizeWords(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  return trimmed.split(/\s+/);
}

/**
 * Parses normalized plain-text book content into chapters, paragraphs, and sequential word offsets.
 */
export function parseBookContent(rawText: string): ParsedBook {
  const normalized = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\uFEFF/g, '')
    .replace(/\[Illustration[^\]]*\]/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!normalized) {
    return {
      chapters: [
        {
          id: 'chapter-1',
          title: 'Full Text',
          startBlockIndex: 0,
          startWordOffset: 0,
          endWordOffset: 0,
        },
      ],
      blocks: [],
      totalWordCount: 0,
    };
  }

  // Split by blank lines into raw chunks
  const rawChunks = normalized
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  const chapters: ParsedChapter[] = [];
  const blocks: ParsedBlock[] = [];

  let currentChapterId = 'chapter-1';
  let currentChapterTitle = 'Opening';
  let wordCursor = 0;
  let blockCounter = 0;
  let chapterCounter = 0;
  let seenFirstHeading = false;

  const startNewChapter = (title: string) => {
    chapterCounter += 1;
    currentChapterId = `chapter-${chapterCounter}`;
    currentChapterTitle = title.replace(/\s{2,}/g, ' ').trim();
    chapters.push({
      id: currentChapterId,
      title: currentChapterTitle,
      startBlockIndex: blocks.length,
      startWordOffset: wordCursor,
      endWordOffset: wordCursor,
    });
  };

  for (let i = 0; i < rawChunks.length; i++) {
    const chunk = rawChunks[i];
    const lines = chunk
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) continue;

    // Skip Gutenberg CONTENTS / TABLE OF CONTENTS blocks near the beginning of the file
    if (
      i < 45 &&
      blocks.length < 35 &&
      /^(?:CONTENTS|TABLE OF CONTENTS)\b/i.test(lines[0])
    ) {
      // Advance past consecutive short TOC chunks (lists of chapters / page numbers)
      while (i + 1 < rawChunks.length) {
        const peek = rawChunks[i + 1];
        const peekLines = peek.split('\n').map((l) => l.trim()).filter(Boolean);
        const avgLen =
          peekLines.reduce((acc, l) => acc + l.length, 0) /
          Math.max(1, peekLines.length);
        const looksLikeTocList =
          peekLines.length >= 2 &&
          avgLen < 68 &&
          !peekLines.some((l) => l.length > 110);
        const looksLikeSingleTocLine =
          peekLines.length === 1 &&
          (isLikelyChapterHeading(peekLines[0]) ||
            /(?:\.{2,}|\s{2,}\d+)$/.test(peekLines[0])) &&
          i + 2 < rawChunks.length &&
          rawChunks[i + 2].length < 110;
        if (looksLikeTocList || looksLikeSingleTocLine) {
          i += 1;
        } else {
          break;
        }
      }
      continue;
    }

    // Also skip multi-line TOC chunks right at the very top even without a CONTENTS header
    if (
      !seenFirstHeading &&
      i < 25 &&
      lines.length >= 4 &&
      lines.filter((l) => isLikelyChapterHeading(l)).length >= 3
    ) {
      continue;
    }

    // Check if the first line of this chunk is a chapter heading
    if (lines.length <= 2 && isLikelyChapterHeading(lines[0])) {
      // Avoid creating an empty chapter for back-to-back TOC entries
      const nextChunk = rawChunks[i + 1];
      const nextFirstLine = nextChunk?.split('\n')[0]?.trim() || '';
      const isTocEntry =
        lines.length === 1 &&
        Boolean(nextChunk) &&
        isLikelyChapterHeading(nextFirstLine) &&
        !/^(?:book|part|volume|first|second|third)/i.test(lines[0]) &&
        blocks.length < 30;

      if (!isTocEntry) {
        let headingText = lines.join(' — ').replace(/\s{2,}/g, ' ').trim();
        // If next chunk is a short subtitle line followed by body text, fold it into the heading
        if (
          lines.length === 1 &&
          nextChunk &&
          nextChunk.length < 72 &&
          !nextChunk.includes('\n') &&
          !/[.!?]$/.test(nextChunk) &&
          !isLikelyChapterHeading(nextChunk)
        ) {
          headingText = `${headingText} — ${nextChunk.replace(/\s{2,}/g, ' ').trim()}`;
          i += 1;
        }
        seenFirstHeading = true;
        startNewChapter(headingText);

        const words = tokenizeWords(headingText);
        const startWordOffset = wordCursor;
        const endWordOffset = wordCursor + words.length;
        wordCursor = endWordOffset;

        blocks.push({
          blockId: `block-${blockCounter++}`,
          chapterId: currentChapterId,
          chapterTitle: currentChapterTitle,
          type: 'heading',
          text: headingText,
          words,
          wordCount: words.length,
          startWordOffset,
          endWordOffset,
        });
        chapters[chapters.length - 1].endWordOffset = wordCursor;
        continue;
      }
    }

    if (!seenFirstHeading && chapters.length === 0) {
      startNewChapter('Opening');
    }

    const paragraphText = lines.join(' ').replace(/\s+/g, ' ').trim();
    if (!paragraphText) continue;

    const words = tokenizeWords(paragraphText);
    const startWordOffset = wordCursor;
    const endWordOffset = wordCursor + words.length;
    wordCursor = endWordOffset;

    blocks.push({
      blockId: `block-${blockCounter++}`,
      chapterId: currentChapterId,
      chapterTitle: currentChapterTitle,
      type: 'paragraph',
      text: paragraphText,
      words,
      wordCount: words.length,
      startWordOffset,
      endWordOffset,
    });
    if (chapters.length > 0) {
      chapters[chapters.length - 1].endWordOffset = wordCursor;
    }
  }

  return {
    chapters:
      chapters.length > 0
        ? chapters
        : [
            {
              id: 'chapter-1',
              title: 'Full Text',
              startBlockIndex: 0,
              startWordOffset: 0,
              endWordOffset: wordCursor,
            },
          ],
    blocks,
    totalWordCount: wordCursor,
  };
}

/**
 * Splits a block's words cleanly into two segments at `splitCount` words.
 */
function splitWordsSlice(
  block: ParsedBlock,
  localStart: number,
  localEnd: number,
  continuesPrevious: boolean
): PageSegment {
  const slice = block.words.slice(localStart, localEnd);
  return {
    blockId: block.blockId,
    chapterId: block.chapterId,
    chapterTitle: block.chapterTitle,
    type: block.type,
    text: slice.join(' '),
    startWordOffset: block.startWordOffset + localStart,
    endWordOffset: block.startWordOffset + localEnd,
    continuesPrevious,
  };
}

/**
 * Estimates whether a block should stay as a clean break boundary (chapters) or be measured
 * against an actual off-screen DOM measurer matching the reader's typography and viewport.
 */
export interface MeasurerHarness {
  containerHeight: number;
  measureSegmentsHeight: (segments: PageSegment[]) => number;
}

/**
 * Real content-based DOM-measured pagination engine.
 * Preserves chapter boundaries and paragraphs where possible, and binary-searches word splits
 * when a long paragraph exceeds remaining page space—guaranteeing zero overflow/clipping.
 */
export function paginateWithMeasurer(
  parsed: ParsedBook,
  harness: MeasurerHarness
): DigitalPage[] {
  if (parsed.blocks.length === 0) {
    return [
      {
        pageIndex: 0,
        chapterId: parsed.chapters[0]?.id || 'chapter-1',
        chapterTitle: parsed.chapters[0]?.title || 'Full Text',
        startBlockId: 'block-0',
        startWordOffset: 0,
        endWordOffset: 0,
        segments: [],
        content: '',
      },
    ];
  }

  const maxH = Math.max(180, harness.containerHeight);
  const pages: DigitalPage[] = [];
  let currentSegments: PageSegment[] = [];

  const finalizePage = () => {
    if (!currentSegments.length) return;
    const first = currentSegments[0];
    const last = currentSegments[currentSegments.length - 1];
    pages.push({
      pageIndex: pages.length,
      chapterId: first.chapterId,
      chapterTitle: first.chapterTitle,
      startBlockId: first.blockId,
      startWordOffset: first.startWordOffset,
      endWordOffset: last.endWordOffset,
      segments: currentSegments,
      content: currentSegments.map((s) => s.text).join('\n\n'),
    });
    currentSegments = [];
  };

  for (let bIdx = 0; bIdx < parsed.blocks.length; bIdx++) {
    const block = parsed.blocks[bIdx];

    // Start new chapters on a fresh digital page if current page already has content
    if (block.type === 'heading' && currentSegments.length > 0) {
      finalizePage();
    }

    let localCursor = 0;
    while (localCursor < block.wordCount) {
      const remainingSegment = splitWordsSlice(
        block,
        localCursor,
        block.wordCount,
        localCursor > 0
      );

      const candidate = [...currentSegments, remainingSegment];
      const measured = harness.measureSegmentsHeight(candidate);

      if (measured <= maxH) {
        currentSegments = candidate;
        localCursor = block.wordCount;
        break;
      }

      // If this is a heading that wouldn't fit alongside next paragraph, or fits alone on empty page
      if (block.type === 'heading') {
        if (currentSegments.length > 0) {
          finalizePage();
          continue;
        }
        currentSegments = [remainingSegment];
        localCursor = block.wordCount;
        break;
      }

      // Binary search maximum words from `block` starting at `localCursor` that fit in remaining page height
      let lo = 1;
      let hi = block.wordCount - localCursor;
      let best = 0;

      // Quick check if even 1 word fits on current page
      const oneWordSeg = splitWordsSlice(
        block,
        localCursor,
        localCursor + 1,
        localCursor > 0
      );
      if (
        currentSegments.length > 0 &&
        harness.measureSegmentsHeight([...currentSegments, oneWordSeg]) > maxH
      ) {
        finalizePage();
        continue;
      }

      // If paragraph is short enough and current page already has content, prefer keeping paragraph intact on next page
      if (currentSegments.length > 0 && block.wordCount <= 95 && localCursor === 0) {
        const emptyPageHeight = harness.measureSegmentsHeight([remainingSegment]);
        if (emptyPageHeight <= maxH) {
          finalizePage();
          continue;
        }
      }

      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const partial = splitWordsSlice(
          block,
          localCursor,
          localCursor + mid,
          localCursor > 0
        );
        const h = harness.measureSegmentsHeight([...currentSegments, partial]);
        if (h <= maxH) {
          best = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }

      if (best <= 0) {
        if (currentSegments.length > 0) {
          finalizePage();
          continue;
        }
        // Guarantee at least 1 word per page to prevent infinite loops
        best = 1;
      }

      // Prefer breaking cleanly at a sentence boundary near `best` when splitting long paragraphs
      if (best < block.wordCount - localCursor && best > 18) {
        const lookbackLimit = Math.max(10, best - 18);
        for (let k = best; k >= lookbackLimit; k--) {
          const w = block.words[localCursor + k - 1];
          if (/[.!?]["'”’)]?$/.test(w)) {
            best = k;
            break;
          }
        }
      }

      currentSegments.push(
        splitWordsSlice(
          block,
          localCursor,
          localCursor + best,
          localCursor > 0
        )
      );
      localCursor += best;
      finalizePage();
    }
  }

  finalizePage();
  return pages;
}

/**
 * Creates a hidden DOM measurer matched to reader width, font family, font size, line height, and spacing.
 */
export function paginateInBrowserDom(
  parsed: ParsedBook,
  params: {
    containerWidthPx: number;
    containerHeightPx: number;
    fontFamilyCss: string;
    fontSizePx: number;
    lineHeight: number;
    paragraphSpacingPx?: number;
  }
): DigitalPage[] {
  if (typeof document === 'undefined') {
    return paginateHeuristic(parsed, {
      wordsPerPage: estimateWordsPerPage(params),
    });
  }

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.left = '-99999px';
  host.style.top = '0';
  host.style.visibility = 'hidden';
  host.style.pointerEvents = 'none';
  host.style.width = `${Math.max(240, Math.round(params.containerWidthPx))}px`;
  host.style.fontFamily = params.fontFamilyCss;
  host.style.fontSize = `${params.fontSizePx}px`;
  host.style.lineHeight = String(params.lineHeight);
  host.style.boxSizing = 'border-box';
  document.body.appendChild(host);

  const paragraphSpacing = params.paragraphSpacingPx ?? Math.round(params.fontSizePx * 0.95);

  try {
    return paginateWithMeasurer(parsed, {
      containerHeight: params.containerHeightPx,
      measureSegmentsHeight: (segments) => {
        host.innerHTML = '';
        for (let i = 0; i < segments.length; i++) {
          const seg = segments[i];
          const el = document.createElement(seg.type === 'heading' ? 'h2' : 'p');
          el.textContent = seg.text;
          el.style.margin = '0';
          if (seg.type === 'heading') {
            el.style.fontSize = `${Math.round(params.fontSizePx * 1.48)}px`;
            el.style.lineHeight = '1.22';
            el.style.fontWeight = '600';
            el.style.marginBottom = `${Math.round(paragraphSpacing * 1.35)}px`;
          } else {
            el.style.fontSize = `${params.fontSizePx}px`;
            el.style.lineHeight = String(params.lineHeight);
            if (i < segments.length - 1) {
              el.style.marginBottom = `${paragraphSpacing}px`;
            }
          }
          host.appendChild(el);
        }
        return host.scrollHeight;
      },
    });
  } finally {
    host.remove();
  }
}

export function estimateWordsPerPage(params: {
  containerWidthPx: number;
  containerHeightPx: number;
  fontSizePx: number;
  lineHeight: number;
}): number {
  const charsPerLine = Math.max(28, Math.floor(params.containerWidthPx / (params.fontSizePx * 0.52)));
  const linePx = params.fontSizePx * params.lineHeight;
  const linesPerPage = Math.max(8, Math.floor(params.containerHeightPx / linePx) - 2);
  const wordsPerLine = charsPerLine / 5.6;
  return Math.max(60, Math.round(linesPerPage * wordsPerLine * 0.88));
}

/**
 * Pure heuristic layout measurer usable in headless/Node unit tests as well as SSR fallback.
 */
export function paginateHeuristic(
  parsed: ParsedBook,
  options?: { wordsPerPage?: number; maxLinesPerPage?: number; charsPerLine?: number }
): DigitalPage[] {
  const charsPerLine = options?.charsPerLine ?? 64;
  const maxLines =
    options?.maxLinesPerPage ??
    Math.max(8, Math.round(((options?.wordsPerPage ?? 240) * 5.6) / charsPerLine));

  return paginateWithMeasurer(parsed, {
    containerHeight: maxLines * 24,
    measureSegmentsHeight: (segments) => {
      let totalLines = 0;
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (seg.type === 'heading') {
          const lines = Math.max(1, Math.ceil(seg.text.length / Math.max(20, charsPerLine * 0.72)));
          totalLines += lines * 1.6 + 1.4;
        } else {
          const lines = Math.max(1, Math.ceil(seg.text.length / charsPerLine));
          totalLines += lines + (i < segments.length - 1 ? 0.95 : 0);
        }
      }
      return Math.ceil(totalLines * 24);
    },
  });
}

export function findPageIndexForWordOffset(
  pages: DigitalPage[],
  wordOffset: number
): number {
  if (!pages.length) return 0;
  if (wordOffset <= 0) return 0;
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    if (wordOffset >= p.startWordOffset && wordOffset < p.endWordOffset) {
      return i;
    }
  }
  return pages.length - 1;
}

export function calculateProgressPercentage(
  furthestReadWordOffset: number,
  totalWordCount: number
): number {
  if (totalWordCount <= 0) return 0;
  return Math.min(
    100,
    Math.max(0, Math.floor((furthestReadWordOffset / totalWordCount) * 100))
  );
}

/**
 * Creates a clean initial reading state for a book.
 */
export function createInitialReadingState(
  userId: string,
  bookId: string,
  pages: DigitalPage[],
  totalWordCount: number
): ReadingStateRecord {
  const firstPage = pages[0];
  return {
    id: `${userId}::${bookId}`,
    userId,
    bookId,
    status: 'Reading',
    currentChapterId: firstPage?.chapterId || 'chapter-1',
    currentPageIndex: 0,
    totalDigitalPages: Math.max(1, pages.length),
    currentWordOffset: firstPage?.startWordOffset ?? 0,
    furthestReadWordOffset: 0,
    totalWordCount,
    progressPercentage: 0,
    lastReadAt: Date.now(),
    completedAt: null,
    furthestDigitalPageIndex: 0,
  };
}

/**
 * Re-aligns an existing reading state after font/viewport/layout re-pagination
 * WITHOUT altering furthestReadWordOffset or inflating progressPercentage.
 */
export function reconcileStateAfterRepagination(
  prev: ReadingStateRecord,
  pages: DigitalPage[],
  totalWordCount: number
): ReadingStateRecord {
  const safeTotalWords = totalWordCount || prev.totalWordCount;
  const pageIdx = findPageIndexForWordOffset(pages, prev.currentWordOffset);
  const activePage = pages[pageIdx];
  const furthestPageIdx =
    prev.furthestReadWordOffset > 0
      ? findPageIndexForWordOffset(pages, Math.max(0, prev.furthestReadWordOffset - 1))
      : 0;

  return {
    ...prev,
    currentChapterId: activePage?.chapterId || prev.currentChapterId,
    currentPageIndex: pageIdx,
    totalDigitalPages: Math.max(1, pages.length),
    totalWordCount: safeTotalWords,
    progressPercentage:
      prev.status === 'Finished'
        ? 100
        : calculateProgressPercentage(prev.furthestReadWordOffset, safeTotalWords),
    furthestDigitalPageIndex: furthestPageIdx,
  };
}

/**
 * Advances sequentially to the next digital page, or completes the book if turning past the final boundary
 * AND the user reached the final page sequentially (`leftPage.startWordOffset <= prev.furthestReadWordOffset`).
 */
export function applySequentialForwardTurn(
  prev: ReadingStateRecord,
  pages: DigitalPage[],
  totalWordCount: number
): { nextState: ReadingStateRecord; justCompleted: boolean; blockedJumpCompletion: boolean } {
  if (!pages.length) {
    return { nextState: prev, justCompleted: false, blockedJumpCompletion: false };
  }

  const currentIdx = Math.max(0, Math.min(pages.length - 1, prev.currentPageIndex));
  const leftPage = pages[currentIdx];
  const isContiguousWithFrontier =
    leftPage.startWordOffset <= prev.furthestReadWordOffset;

  // Turning past final page boundary
  if (currentIdx >= pages.length - 1) {
    if (!isContiguousWithFrontier && prev.status !== 'Finished') {
      return {
        nextState: { ...prev, lastReadAt: Date.now() },
        justCompleted: false,
        blockedJumpCompletion: true,
      };
    }

    const now = Date.now();
    const alreadyCompleted = prev.status === 'Finished';
    const nextState: ReadingStateRecord = {
      ...prev,
      status: 'Finished',
      currentChapterId: leftPage.chapterId,
      currentPageIndex: currentIdx,
      totalDigitalPages: pages.length,
      currentWordOffset: leftPage.startWordOffset,
      furthestReadWordOffset: totalWordCount,
      totalWordCount,
      progressPercentage: 100,
      lastReadAt: now,
      completedAt: prev.completedAt ?? now,
      furthestDigitalPageIndex: pages.length - 1,
    };
    return {
      nextState,
      justCompleted: !alreadyCompleted,
      blockedJumpCompletion: false,
    };
  }

  const nextIdx = currentIdx + 1;
  const targetPage = pages[nextIdx];

  // Only advance furthestReadWordOffset when turning forward along the sequential frontier
  const nextFurthestWord = isContiguousWithFrontier
    ? Math.max(prev.furthestReadWordOffset, leftPage.endWordOffset)
    : prev.furthestReadWordOffset;

  const nextProgress =
    prev.status === 'Finished'
      ? 100
      : Math.min(99, calculateProgressPercentage(nextFurthestWord, totalWordCount));

  const furthestPageIdx =
    nextFurthestWord > 0
      ? findPageIndexForWordOffset(pages, Math.max(0, nextFurthestWord - 1))
      : 0;

  return {
    nextState: {
      ...prev,
      status: prev.status === 'Finished' ? 'Finished' : 'Reading',
      currentChapterId: targetPage.chapterId,
      currentPageIndex: nextIdx,
      totalDigitalPages: pages.length,
      currentWordOffset: targetPage.startWordOffset,
      furthestReadWordOffset: nextFurthestWord,
      totalWordCount,
      progressPercentage: nextProgress,
      lastReadAt: Date.now(),
      furthestDigitalPageIndex: furthestPageIdx,
    },
    justCompleted: false,
    blockedJumpCompletion: false,
  };
}

/**
 * Navigates backward without decreasing furthestReadWordOffset or progressPercentage.
 */
export function applySequentialBackwardTurn(
  prev: ReadingStateRecord,
  pages: DigitalPage[]
): ReadingStateRecord {
  if (!pages.length) return prev;
  const currentIdx = Math.max(0, Math.min(pages.length - 1, prev.currentPageIndex));
  if (currentIdx === 0) return prev;

  const targetIdx = currentIdx - 1;
  const targetPage = pages[targetIdx];

  return {
    ...prev,
    currentChapterId: targetPage.chapterId,
    currentPageIndex: targetIdx,
    totalDigitalPages: pages.length,
    currentWordOffset: targetPage.startWordOffset,
    lastReadAt: Date.now(),
  };
}

/**
 * Jumps directly to a chapter or bookmark location WITHOUT advancing furthestReadWordOffset
 * and WITHOUT falsely marking skipped chapters as completed.
 */
export function applyDirectJump(
  prev: ReadingStateRecord,
  pages: DigitalPage[],
  targetPageIndex: number
): ReadingStateRecord {
  if (!pages.length) return prev;
  const clampedIdx = Math.max(0, Math.min(pages.length - 1, targetPageIndex));
  const targetPage = pages[clampedIdx];

  return {
    ...prev,
    currentChapterId: targetPage.chapterId,
    currentPageIndex: clampedIdx,
    totalDigitalPages: pages.length,
    currentWordOffset: targetPage.startWordOffset,
    lastReadAt: Date.now(),
  };
}

/**
 * Undoes an accidental completion, returning progress to the start of the final page.
 */
export function undoBookCompletion(
  prev: ReadingStateRecord,
  pages: DigitalPage[],
  totalWordCount: number
): ReadingStateRecord {
  const lastIdx = Math.max(0, pages.length - 1);
  const lastPage = pages[lastIdx];
  const restoredFurthest = Math.min(
    prev.furthestReadWordOffset,
    lastPage ? lastPage.startWordOffset : Math.max(0, totalWordCount - 1)
  );
  return {
    ...prev,
    status: 'Reading',
    completedAt: null,
    furthestReadWordOffset: restoredFurthest,
    progressPercentage: Math.min(
      99,
      calculateProgressPercentage(restoredFurthest, totalWordCount)
    ),
    furthestDigitalPageIndex: Math.max(0, lastIdx - 1),
    lastReadAt: Date.now(),
  };
}
