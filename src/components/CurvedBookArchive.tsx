import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ExternalLink,
  Loader2,
  Search,
  Trash2,
} from 'lucide-react';
import { ExploreBook } from '../data/exploreCatalogue';
import { ReadingStatus } from '../types/reading';
import { BookCoverArt } from './BookCoverArt';

interface CurvedBookArchiveProps {
  books: ExploreBook[];
  query: string;
  detectedEmotions: string[];
  aiSummary: string | null;
  sources: {
    nodeLeaf: number;
    openLibrary: number;
    googleBooks: number;
    gutenberg: number;
  };
  savedIds: Set<string>;
  savedStatuses: Map<string, ReadingStatus>;
  searchLoading?: boolean;
  onSearchSubmit?: (nextQuery: string) => void;
  onAddToRead: (book: ExploreBook) => void;
  onRemoveFromLibrary: (bookId: string) => void;
  onUpdateStatus?: (bookId: string, status: ReadingStatus) => void;
  onOpenLibrary?: () => void;
  onSwitchToGrid: () => void;
  onClearSearch: () => void;
  onNavigate?: (path: string) => void;
}

const INK_CIRCLES: [number, number, number][] = [
  [150, 330, 0],
  [340, 600, 120],
  [250, 120, 220],
  [90, 760, 300],
  [400, 250, 360],
  [260, 860, 420],
  [230, 470, 180],
];

function smoothstep(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function getSurname(author: string): string {
  const parts = author.trim().split(/[\s,]+/).filter(Boolean);
  return (parts[parts.length - 1] || author).toUpperCase().slice(0, 14);
}

function getShortSource(source?: ExploreBook['source']): string {
  if (source === 'Open Library') return 'OPEN LIB';
  if (source === 'Google Books') return 'G-BOOKS';
  if (source === 'Project Gutenberg') return 'GUTENBERG';
  return 'FOLIO';
}

export const CurvedBookArchive: React.FC<CurvedBookArchiveProps> = ({
  books,
  query,
  detectedEmotions,
  aiSummary,
  sources,
  savedIds,
  savedStatuses,
  searchLoading = false,
  onSearchSubmit,
  onAddToRead,
  onRemoveFromLibrary,
  onUpdateStatus,
  onOpenLibrary,
  onSwitchToGrid,
  onClearSearch,
  onNavigate,
}) => {
  const [inlineQuery, setInlineQuery] = useState(query);
  useEffect(() => {
    setInlineQuery(query);
  }, [query]);
  const rootRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const shelfRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const playRingRef = useRef<HTMLButtonElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const circleRefs = useRef<(SVGCircleElement | null)[]>([]);
  const tapeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const spineShadeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const coverShadeRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Caption mask containers for WAAPI swap animations
  const titleMaskRef = useRef<HTMLDivElement>(null);
  const subMaskRef = useRef<HTMLDivElement>(null);
  const metaMaskRef = useRef<HTMLDivElement>(null);

  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Ensure a rich bowl of ~12+ books per loop (total 3 loops = 36+ books)
  const loopBooks = useMemo(() => {
    if (!books.length) return [];
    const out: ExploreBook[] = [...books];
    while (out.length < 12) {
      out.push(...books);
    }
    return out.slice(0, Math.max(12, books.length));
  }, [books]);

  const virtualTapes = useMemo(() => {
    if (!loopBooks.length) return [];
    const list: { book: ExploreBook; vIdx: number; loopIdx: number }[] = [];
    for (let copy = 0; copy < 3; copy++) {
      for (let i = 0; i < loopBooks.length; i++) {
        list.push({
          book: loopBooks[i],
          vIdx: copy * loopBooks.length + i,
          loopIdx: i,
        });
      }
    }
    return list;
  }, [loopBooks]);

  const N = loopBooks.length || 1;
  const TOTAL = N * 3;

  const [activeIndex, setActiveIndex] = useState(0);
  const [detailBook, setDetailBook] = useState<ExploreBook | null>(null);
  const detailOpenRef = useRef(false);
  detailOpenRef.current = Boolean(detailBook);

  // Adaptive timeline range from returned book years
  const timelineRange = useMemo(() => {
    const years = books
      .map((b) => b.year)
      .filter((y) => Number.isFinite(y) && y >= 1500 && y <= 2026);
    const minRaw = years.length ? Math.min(...years) : 1950;
    const maxRaw = years.length ? Math.max(...years) : 2025;
    const startYear = Math.floor(minRaw / 10) * 10;
    let endYear = Math.ceil(maxRaw / 5) * 5;
    if (endYear - startYear < 25) {
      endYear = Math.min(2026, startYear + 25);
    }
    const span = endYear - startYear;
    const majorStep = span > 120 ? 30 : span > 70 ? 20 : span > 40 ? 10 : 5;
    const minorStep = span > 120 ? 10 : span > 70 ? 5 : 1;
    const ticks: { year: number; major: boolean; pct: number }[] = [];
    for (let y = startYear; y <= endYear; y += minorStep) {
      const major = (y - startYear) % majorStep === 0 || y === endYear;
      ticks.push({
        year: y,
        major,
        pct: ((y - startYear) / (endYear - startYear || 1)) * 100,
      });
    }
    return { startYear, endYear, span: endYear - startYear || 1, ticks };
  }, [books]);

  const activeBook = loopBooks[activeIndex % N] || books[0];

  // Mutable simulation state inside ref for zero-restart rAF loop
  const simRef = useRef({
    s: N,
    T: N,
    H: 340,
    W: 1200,
    SH: 440,
    ws: 58,
    d: 180,
    gap: 12,
    U: 440,
    P: 1400,
    XS: new Float32Array(1),
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragMoved: false,
    pointerDownVIdx: -1,
    lastActivatedAt: 0,
    T0: N,
    mx: 600,
    my: 240,
    tiltX: 0,
    tiltY: 0,
    hoverVIdx: -1,
    lifts: new Float32Array(0),
    dotYear: 2000,
    lastActiveMod: 0,
    wheelTimer: 0 as number,
    animAnims: [] as Animation[],
  });

  // Reset shelf center when search results change
  useEffect(() => {
    const sim = simRef.current;
    sim.s = N;
    sim.T = N;
    sim.T0 = N;
    sim.lifts = new Float32Array(TOTAL);
    sim.lastActiveMod = 0;
    sim.dotYear = loopBooks[0]?.year || 2000;
    setActiveIndex(0);
    setDetailBook(null);
  }, [N, TOTAL, loopBooks]);

  // Helper to swap masked text with WAAPI slide
  const swapMaskedLine = useCallback(
    (
      container: HTMLDivElement | null,
      text: string,
      dir: number,
      className: string
    ) => {
      if (!container) return;
      const oldKids = Array.from(container.children) as HTMLElement[];
      const nextEl = document.createElement('span');
      nextEl.className = className;
      nextEl.textContent = text;
      container.appendChild(nextEl);

      if (reducedMotion || dir === 0) {
        oldKids.forEach((k) => k.remove());
        return;
      }

      const dSign = dir >= 0 ? 1 : -1;
      nextEl.animate(
        [
          { transform: `translateY(${dSign * 105}%)` },
          { transform: 'translateY(0%)' },
        ],
        {
          duration: 650,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          fill: 'both',
        }
      );

      oldKids.forEach((old) => {
        const anim = old.animate(
          [
            { transform: 'translateY(0%)' },
            { transform: `translateY(${-dSign * 105}%)` },
          ],
          {
            duration: 650,
            easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
            fill: 'both',
          }
        );
        anim.onfinish = () => old.remove();
      });
    },
    [reducedMotion]
  );

  // Sync initial caption when books list resets
  useEffect(() => {
    if (!activeBook) return;
    if (titleMaskRef.current && !titleMaskRef.current.children.length) {
      swapMaskedLine(titleMaskRef.current, activeBook.title, 0, 'ca-cap-title-span');
    }
    if (subMaskRef.current && !subMaskRef.current.children.length) {
      swapMaskedLine(
        subMaskRef.current,
        `${activeBook.author.toUpperCase()} / ${getShortSource(activeBook.source)}`,
        0,
        'ca-cap-sub-span'
      );
    }
    if (metaMaskRef.current && !metaMaskRef.current.children.length) {
      swapMaskedLine(
        metaMaskRef.current,
        `${activeBook.year} — ${activeBook.exploreCategories[0]?.toUpperCase() || activeBook.category.toUpperCase()}`,
        0,
        'ca-cap-meta-span'
      );
    }
  }, [activeBook, swapMaskedLine]);

  // Open detail sheet with clip-path expansion from center cover rect + 7-circle ink blot reveal
  const openDetailForBook = useCallback(
    (book: ExploreBook) => {
      // For FREE TO READ books, go directly to the reader
      if (book.accessType === 'FREE TO READ' && onNavigate) {
        onNavigate(`/read/${book.id}`);
        return;
      }

      const sim = simRef.current;
      sim.T = Math.round(sim.s);
      sim.s = sim.T;
      setDetailBook(book);

      // Find current active cover element rect
      let coverRect: DOMRect | null = null;
      const centerVIdx = ((Math.round(sim.s) % TOTAL) + TOTAL) % TOTAL;
      const centerTape = tapeRefs.current[centerVIdx];
      const coverFace = centerTape?.querySelector('.ca-cv') as HTMLElement | null;
      if (coverFace) {
        coverRect = coverFace.getBoundingClientRect();
      }

      requestAnimationFrame(() => {
        const sheet = detailRef.current;
        if (!sheet) return;
        sim.animAnims.forEach((a) => a.cancel());
        sim.animAnims = [];

        const vw = window.innerWidth;
        const vh = window.innerHeight;
        let fromClip = 'inset(24% 38% 24% 38% round 3px)';
        if (coverRect && coverRect.width > 10 && coverRect.height > 10) {
          const top = Math.max(0, coverRect.top);
          const left = Math.max(0, coverRect.left);
          const right = Math.max(0, vw - coverRect.right);
          const bottom = Math.max(0, vh - coverRect.bottom);
          fromClip = `inset(${top}px ${right}px ${bottom}px ${left}px round 3px)`;
        }

        const clipAnim = sheet.animate(
          [
            { clipPath: fromClip },
            { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
          ],
          {
            duration: reducedMotion ? 1 : 1050,
            easing: 'cubic-bezier(0.76, 0, 0.18, 1)',
            fill: 'both',
          }
        );
        clipAnim.onfinish = () => {
          sheet.style.clipPath = 'none';
        };
        sim.animAnims.push(clipAnim);

        // Masked text lines rising sequentially
        const lines = Array.from(
          sheet.querySelectorAll('.ca-detail-rise')
        ) as HTMLElement[];
        lines.forEach((el, i) => {
          const anim = el.animate(
            [
              { transform: 'translateY(110%)' },
              { transform: 'translateY(0%)' },
            ],
            {
              duration: reducedMotion ? 1 : 900,
              delay: reducedMotion ? 0 : 620 + i * 75,
              easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
              fill: 'both',
            }
          );
          sim.animAnims.push(anim);
        });

        // 7 ink-blot circles bleeding into the poster
        circleRefs.current.forEach((circle, idx) => {
          if (!circle) return;
          const [, , delay] = INK_CIRCLES[idx] || [200, 400, 0];
          const anim = circle.animate([{ r: 0 }, { r: 720 }], {
            duration: reducedMotion ? 1 : 1250,
            delay: reducedMotion ? 0 : 520 + delay,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          });
          if (reducedMotion) {
            anim.currentTime = 5000;
          }
          sim.animAnims.push(anim);
        });
      });
    },
    [TOTAL, reducedMotion]
  );

  const closeDetailSheet = useCallback(() => {
    const sheet = detailRef.current;
    const sim = simRef.current;
    if (!sheet || reducedMotion) {
      sim.animAnims.forEach((a) => a.cancel());
      sim.animAnims = [];
      setDetailBook(null);
      return;
    }

    const centerVIdx = ((Math.round(sim.s) % TOTAL) + TOTAL) % TOTAL;
    const centerTape = tapeRefs.current[centerVIdx];
    const coverFace = centerTape?.querySelector('.ca-cv') as HTMLElement | null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let toClip = 'inset(24% 38% 24% 38% round 3px)';
    if (coverFace) {
      const r = coverFace.getBoundingClientRect();
      if (r.width > 10 && r.height > 10) {
        toClip = `inset(${Math.max(0, r.top)}px ${Math.max(0, vw - r.right)}px ${Math.max(0, vh - r.bottom)}px ${Math.max(0, r.left)}px round 3px)`;
      }
    }

    const closeAnim = sheet.animate(
      [
        { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
        { clipPath: toClip },
      ],
      {
        duration: 850,
        easing: 'cubic-bezier(0.76, 0, 0.18, 1)',
        fill: 'both',
      }
    );
    closeAnim.onfinish = () => {
      sim.animAnims.forEach((a) => a.cancel());
      sim.animAnims = [];
      setDetailBook(null);
    };
  }, [TOTAL, reducedMotion]);

  const stepShelf = useCallback((dir: 1 | -1) => {
    simRef.current.T = Math.round(simRef.current.T) + dir;
  }, []);

  // Keyboard navigation when Curved Archive is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === 'Escape' && detailOpenRef.current) {
        e.preventDefault();
        closeDetailSheet();
        return;
      }
      if (detailOpenRef.current) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepShelf(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepShelf(1);
      } else if (e.key === 'Enter' && activeBook) {
        e.preventDefault();
        openDetailForBook(activeBook);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeBook, closeDetailSheet, openDetailForBook, stepShelf]);

  // Main measurement + single requestAnimationFrame physics & arc loop
  useEffect(() => {
    if (!virtualTapes.length) return;
    const sim = simRef.current;

    const measure = () => {
      const H = probeRef.current?.getBoundingClientRect().height || 300;
      const shelfRect = shelfRef.current?.getBoundingClientRect();
      const rootRect = rootRef.current?.getBoundingClientRect();
      const W = shelfRect?.width || rootRect?.width || window.innerWidth;
      const SH = shelfRect?.height || 380;
      const ws = (H * 142) / 840;
      const d = (H * 474) / 900;
      const gap = H * 0.035;
      const U = W < 768 ? H * 1.05 : H * 1.3;

      const maxSteps = Math.ceil((3 * U) / 2) + 2;
      const XS = new Float32Array(maxSteps);
      for (let i = 1; i < maxSteps; i++) {
        const u = i * 2;
        XS[i] = XS[i - 1] + 2 / (1 + Math.pow(u / U, 1.6));
      }

      sim.H = H;
      sim.W = W;
      sim.SH = SH;
      sim.ws = ws;
      sim.d = d;
      sim.gap = gap;
      sim.U = U;
      sim.XS = XS;

      if (rootRef.current) {
        rootRef.current.style.setProperty('--ca-ws', `${ws}px`);
        rootRef.current.style.setProperty('--ca-d', `${d}px`);
      }
    };

    measure();
    window.addEventListener('resize', measure);

    const scl = (u: number) => 1 / (1 + Math.pow(Math.abs(u) / sim.U, 1.6));
    const xsc = (u: number) => {
      const idx = Math.min(
        sim.XS.length - 1,
        Math.floor(Math.abs(u) / 2)
      );
      return Math.sign(u) * (sim.XS[idx] || 0);
    };
    const F = (r: number) => {
      const B =
        Math.abs(r) < 1
          ? (r + Math.sin(Math.PI * r) / Math.PI) / 2
          : Math.sign(r) * 0.5;
      return r * (sim.ws + sim.gap) + (sim.d - sim.ws + 1.4 * sim.gap) * B;
    };

    const onPointerMove = (e: PointerEvent) => {
      const shelfRect = shelfRef.current?.getBoundingClientRect();
      if (shelfRect) {
        sim.mx = e.clientX - shelfRect.left;
        sim.my = e.clientY - shelfRect.top;
      }

      if (sim.dragging) {
        const dx = e.clientX - sim.dragStartX;
        const dy = e.clientY - sim.dragStartY;
        if (Math.hypot(dx, dy) > 10) {
          sim.dragMoved = true;
        }
        if (sim.dragMoved) {
          sim.T = sim.T0 - dx / (sim.ws + sim.gap);
        }
      }
    };

    const onPointerUp = () => {
      if (sim.dragging) {
        const wasMoved = sim.dragMoved;
        const downVIdx = sim.pointerDownVIdx;
        sim.dragging = false;
        sim.pointerDownVIdx = -1;
        if (wasMoved) {
          sim.T = Math.round(sim.T);
        } else if (downVIdx !== -1 && !detailOpenRef.current) {
          const targetBook = loopBooks[((downVIdx % N) + N) % N];
          if (targetBook) {
            sim.lastActivatedAt = performance.now();
            let r = (((downVIdx - sim.s) % TOTAL) + TOTAL) % TOTAL;
            if (r >= TOTAL / 2) r -= TOTAL;
            if (Math.abs(r) < 0.45 && Math.abs(sim.T - sim.s) < 0.45) {
              openDetailForBook(targetBook);
            } else {
              sim.T = Math.round(sim.T + r);
            }
          }
        }
      }
    };

    const shelfEl = shelfRef.current;
    const onWheel = (e: WheelEvent) => {
      if (detailOpenRef.current) return;
      const delta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 1) return;
      e.preventDefault();
      sim.T += (delta / (sim.ws + sim.gap)) * 0.5;
      window.clearTimeout(sim.wheelTimer);
      sim.wheelTimer = window.setTimeout(() => {
        sim.T = Math.round(sim.T);
      }, 160);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    shelfEl?.addEventListener('wheel', onWheel, { passive: false });

    let last = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      // Wrap s & T smoothly inside loop range
      if (sim.s > N * 4) {
        sim.s -= N * 2;
        sim.T -= N * 2;
        sim.T0 -= N * 2;
      } else if (sim.s < -N * 2) {
        sim.s += N * 2;
        sim.T += N * 2;
        sim.T0 += N * 2;
      }

      if (reducedMotion) {
        sim.s = sim.T;
      } else {
        const springK = sim.dragging ? 18 : 5.2;
        sim.s += (sim.T - sim.s) * (1 - Math.exp(-springK * dt));
      }

      // Check active film change & trigger caption mask swap
      const roundedMod = ((Math.round(sim.s) % N) + N) % N;
      if (roundedMod !== sim.lastActiveMod) {
        const dir = sim.T >= sim.s ? 1 : -1;
        sim.lastActiveMod = roundedMod;
        setActiveIndex(roundedMod);
        const nextBook = loopBooks[roundedMod];
        if (nextBook) {
          swapMaskedLine(
            titleMaskRef.current,
            nextBook.title,
            dir,
            'ca-cap-title-span'
          );
          swapMaskedLine(
            subMaskRef.current,
            `${nextBook.author.toUpperCase()} / ${getShortSource(nextBook.source)}`,
            dir,
            'ca-cap-sub-span'
          );
          swapMaskedLine(
            metaMaskRef.current,
            `${nextBook.year} — ${nextBook.exploreCategories[0]?.toUpperCase() || nextBook.category.toUpperCase()}`,
            dir,
            'ca-cap-meta-span'
          );
        }
      }

      // Cover tilt when pointer sits over the settled center cover
      const cyPx = sim.SH * 0.5;
      const onCover =
        !detailOpenRef.current &&
        Math.abs(sim.T - sim.s) < 0.3 &&
        Math.abs(sim.mx - sim.W / 2) < 0.55 * sim.d &&
        Math.abs(sim.my - cyPx) < 0.55 * sim.H;

      const targetTiltY = onCover
        ? ((sim.mx - sim.W / 2) / (0.55 * sim.d || 1)) * 8
        : ((sim.mx - sim.W / 2) / (sim.W || 1)) * 4;
      const targetTiltX = onCover
        ? -((sim.my - cyPx) / (sim.H / 2 || 1)) * 5
        : 0;

      const tiltEase = reducedMotion ? 1 : 1 - Math.exp(-7 * dt);
      sim.tiltY += (targetTiltY - sim.tiltY) * tiltEase;
      sim.tiltX += (targetTiltX - sim.tiltX) * tiltEase;

      // Per-tape transform, z-index, and shading
      for (let v = 0; v < TOTAL; v++) {
        const el = tapeRefs.current[v];
        if (!el) continue;

        let r = (((v - sim.s) % TOTAL) + TOTAL) % TOTAL;
        if (r >= TOTAL / 2) r -= TOTAL;

        const u = F(r);
        if (Math.abs(u) > sim.U * 1.95) {
          el.style.display = 'none';
          continue;
        }
        el.style.display = 'block';

        const o = smoothstep(Math.max(0, 1 - Math.abs(r)));
        const sc = scl(u);
        const k = 1 / sc;

        // Hover lift easing
        const targetLift =
          !sim.dragging && sim.hoverVIdx === v && Math.abs(r) > 0.5 ? 1 : 0;
        const liftEase = reducedMotion ? 1 : 1 - Math.exp(-12 * dt);
        sim.lifts[v] += (targetLift - sim.lifts[v]) * liftEase;
        const lift = sim.lifts[v];

        const z = sim.P * (1 - k) + o * sim.H * 0.1;
        const x = xsc(u) * k;
        const y =
          (sim.H * 0.5 * (1 - sc) * 0.42 +
            o * sim.H * 0.012 -
            lift * sim.H * 0.05) *
          k;

        const rotY =
          Math.sign(u) * Math.min(1, Math.abs(u) / sim.U) * 26 * (1 - o) -
          90 * o +
          sim.tiltY * o;
        const rotX = sim.tiltX * o;

        el.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
        el.style.zIndex = `${Math.round(3000 + z)}`;

        const spShade = spineShadeRefs.current[v];
        if (spShade) {
          spShade.style.opacity = `${Math.min(0.6, o * 0.55 + (1 - sc) * 0.32)}`;
        }
        const cvShade = coverShadeRefs.current[v];
        if (cvShade) {
          cvShade.style.opacity = `${(1 - o) * 0.82}`;
        }
      }

      // Play / Open ring scale & placement at lower-left outside corner of center cover
      if (playRingRef.current) {
        const ringScale = detailOpenRef.current
          ? 0
          : smoothstep(Math.max(0, 1 - Math.abs(sim.T - sim.s) * 3));
        const ringLeft = sim.W / 2 - sim.d / 2 - 28;
        const ringTop = cyPx + sim.H * 0.38;
        playRingRef.current.style.left = `${ringLeft}px`;
        playRingRef.current.style.top = `${ringTop}px`;
        playRingRef.current.style.transform = `translate(-50%, -50%) scale(${ringScale})`;
        playRingRef.current.style.pointerEvents = ringScale > 0.4 ? 'auto' : 'none';
      }

      // Timeline dot interpolation
      if (dotRef.current) {
        const fIdx = ((Math.floor(sim.s) % N) + N) % N;
        const nIdx = (fIdx + 1) % N;
        const frac = sim.s - Math.floor(sim.s);
        const yA = loopBooks[fIdx]?.year || timelineRange.startYear;
        const yB = loopBooks[nIdx]?.year || yA;
        let targetYear = yA + (yB - yA) * frac;
        if (Math.abs(yB - yA) > 12) {
          targetYear = frac < 0.5 ? yA : yB;
        }

        if (Math.abs(targetYear - sim.dotYear) > 6 || reducedMotion) {
          sim.dotYear = targetYear;
        } else {
          sim.dotYear += (targetYear - sim.dotYear) * (1 - Math.exp(-14 * dt));
        }

        const pct = Math.max(
          0,
          Math.min(
            100,
            ((sim.dotYear - timelineRange.startYear) / timelineRange.span) * 100
          )
        );
        dotRef.current.style.left = `${pct}%`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(sim.wheelTimer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      shelfEl?.removeEventListener('wheel', onWheel);
    };
  }, [
    N,
    TOTAL,
    loopBooks,
    openDetailForBook,
    reducedMotion,
    swapMaskedLine,
    timelineRange.span,
    timelineRange.startYear,
    virtualTapes.length,
  ]);

  const handleTapeClick = (vIdx: number, book: ExploreBook) => {
    const sim = simRef.current;
    if (performance.now() - sim.lastActivatedAt < 220) return;
    if (sim.dragMoved) return;
    sim.lastActivatedAt = performance.now();
    let r = (((vIdx - sim.s) % TOTAL) + TOTAL) % TOTAL;
    if (r >= TOTAL / 2) r -= TOTAL;

    if (Math.abs(r) < 0.45 && Math.abs(sim.T - sim.s) < 0.45) {
      openDetailForBook(book);
    } else {
      sim.T = Math.round(sim.T + r);
    }
  };

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const clickedYear = timelineRange.startYear + pct * timelineRange.span;

    // Find book with nearest publication year
    let bestIdx = 0;
    let bestDiff = Infinity;
    loopBooks.forEach((b, i) => {
      const diff = Math.abs(b.year - clickedYear);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    });

    const sim = simRef.current;
    const curMod = ((Math.round(sim.T) % N) + N) % N;
    let delta = bestIdx - curMod;
    if (delta > N / 2) delta -= N;
    if (delta < -N / 2) delta += N;
    sim.T = Math.round(sim.T) + delta;
  };

  if (!books.length) {
    return null;
  }

  const isActiveSaved = Boolean(activeBook && savedIds.has(activeBook.id));
  const isDetailSaved = Boolean(detailBook && savedIds.has(detailBook.id));

  return (
    <div
      ref={rootRef}
      className="curved-archive-root relative w-full overflow-hidden border-y border-[#E7E3DC]"
    >
      {/* Hidden probe to read responsive CSS --ca-H */}
      <div
        ref={probeRef}
        aria-hidden="true"
        className="pointer-events-none fixed opacity-0"
        style={{ height: 'var(--ca-H)' }}
      />

      {/* Top Full-Page Archive Bar with Inline Search & Controls */}
      <div className="relative z-30 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-9 pt-4 pb-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="ca-lbl text-[#1F3FB0]">
            SEARCH ARCHIVE · {books.length} VOLUMES
          </span>
          <span
            aria-hidden="true"
            className="hidden sm:inline-block w-6 h-[1px] bg-[#1F3FB0]"
          />
          <span className="ca-lbl text-[#141414]/75 truncate max-w-[32ch]">
            {detectedEmotions.length > 0
              ? `MOOD: ${detectedEmotions.join(' · ').toUpperCase()}`
              : `QUERY: “${query.toUpperCase()}”`}
          </span>
          <span className="hidden xl:inline text-[10px] uppercase tracking-[0.12em] text-[#6D6A63]">
            Folio ({sources.nodeLeaf}) · Open Library ({sources.openLibrary}) ·
            Google ({sources.googleBooks}) · Gutenberg ({sources.gutenberg})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onSearchSubmit && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (inlineQuery.trim().length >= 2) {
                  onSearchSubmit(inlineQuery.trim());
                }
              }}
              className="flex items-center gap-1.5"
            >
              <div className="relative flex items-center">
                <Search
                  className="w-3.5 h-3.5 text-[#1F3FB0] absolute left-2.5 pointer-events-none"
                  strokeWidth={2}
                />
                <input
                  type="text"
                  value={inlineQuery}
                  onChange={(e) => setInlineQuery(e.target.value)}
                  placeholder="Search again or mood..."
                  aria-label="Search books or emotions"
                  className="h-7 w-[170px] sm:w-[220px] pl-7 pr-2.5 bg-[#FFFFFF]/90 border border-[#141414]/35 focus:border-[#1F3FB0] text-[12px] text-[#141414] placeholder:text-[#6D6A63] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searchLoading}
                className="ca-lbl h-7 px-2.5 bg-[#1F3FB0] text-[#F3F0EA] border border-[#1F3FB0] inline-flex items-center gap-1 hover:bg-[#162f87] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {searchLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Search className="w-3 h-3" />
                )}
                <span>Search</span>
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={onSwitchToGrid}
            className="ca-lbl ca-box text-[#141414] hover:border-[#1F3FB0] hover:text-[#1F3FB0] transition-colors bg-[#F3F0EA]/95 cursor-pointer"
          >
            Grid View
          </button>
          <button
            type="button"
            onClick={onClearSearch}
            className="ca-lbl ca-box text-[#1F3FB0] border-[#1F3FB0] hover:bg-[#1F3FB0] hover:text-[#F3F0EA] transition-colors bg-[#F3F0EA]/95 cursor-pointer"
          >
            Back to All Books
          </button>
        </div>
      </div>

      {/* Optional Gemini AI Curator Summary */}
      {aiSummary && (
        <div className="relative z-30 max-w-[780px] mx-auto px-5 text-center mt-1">
          <p className="text-[13px] leading-[1.5] text-[#141414]/80 font-serif-editorial italic">
            {aiSummary}
          </p>
        </div>
      )}

      {/* Row 2: 3D Curved Shelf Stage (flex-1 centered area) */}
      <div className="ca-shelf-stage">
        <div aria-hidden="true" className="ca-kanji ca-kanji-left">
          本
        </div>
        <div aria-hidden="true" className="ca-kanji ca-kanji-right">
          の記憶
        </div>

        <div aria-hidden="true" className="ca-floor-shadow" />

        <section
          ref={shelfRef}
          aria-label="Curved 3D Book Archive Shelf"
          className="ca-shelf"
          onPointerDown={(e) => {
            simRef.current.dragging = true;
            simRef.current.dragMoved = false;
            simRef.current.dragStartX = e.clientX;
            simRef.current.dragStartY = e.clientY;
            simRef.current.T0 = simRef.current.T;
          }}
        >
          <div ref={stageRef} className="ca-stage">
            {virtualTapes.map(({ book, vIdx }) => (
              <div
                key={`${book.id}-${vIdx}`}
                ref={(el) => {
                  tapeRefs.current[vIdx] = el;
                }}
                className="ca-tape"
                onPointerDown={() => {
                  simRef.current.pointerDownVIdx = vIdx;
                }}
                onPointerEnter={() => {
                  simRef.current.hoverVIdx = vIdx;
                }}
                onPointerLeave={() => {
                  if (simRef.current.hoverVIdx === vIdx) {
                    simRef.current.hoverVIdx = -1;
                  }
                }}
                onClick={() => handleTapeClick(vIdx, book)}
                onDoubleClick={() => {
                  const sim = simRef.current;
                  let r = (((vIdx - sim.s) % TOTAL) + TOTAL) % TOTAL;
                  if (r >= TOTAL / 2) r -= TOTAL;
                  sim.T = Math.round(sim.T + r);
                  sim.s = sim.T;
                  openDetailForBook(book);
                }}
              >
                {/* Spine Face (.sp) */}
                <div
                  className="ca-face ca-sp"
                  style={{
                    backgroundColor: book.colors.spine,
                    color: book.colors.ink,
                  }}
                >
                  <div className="ca-sp-inner">
                    <span
                      className="ca-sp-pip"
                      style={{ backgroundColor: book.colors.endpaper }}
                    />
                    <span className="ca-sp-title">{book.title}</span>
                    <div className="ca-sp-foot">
                      <span className="ca-sp-author">
                        {getSurname(book.author)}
                      </span>
                      <span className="ca-sp-badge">
                        {getShortSource(book.source)}
                      </span>
                    </div>
                  </div>
                  <div
                    ref={(el) => {
                      spineShadeRefs.current[vIdx] = el;
                    }}
                    className="ca-shade"
                  />
                </div>

                {/* Front Cover Face (.cv) */}
                <div
                  className="ca-face ca-cv"
                  style={{ backgroundColor: book.colors.cover }}
                >
                  <div
                    className="w-full h-full relative pointer-events-none"
                    style={{ '--w': 'var(--ca-d)' } as React.CSSProperties}
                  >
                    <BookCoverArt book={book} size="full" />
                  </div>
                  <div
                    ref={(el) => {
                      coverShadeRefs.current[vIdx] = el;
                    }}
                    className="ca-shade"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Lower-left Cobalt Play / Open Ring */}
          <button
            ref={playRingRef}
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (activeBook) openDetailForBook(activeBook);
            }}
            aria-label={`Open Page 1 & Description for ${activeBook?.title}`}
            className="ca-play-ring"
          >
            <svg viewBox="0 0 12 14" className="w-3 h-3.5 fill-[#1F3FB0] ml-0.5">
              <polygon points="1,1 11,7 1,13" />
            </svg>
          </button>
        </section>
      </div>

      {/* Row 3: Non-Overlapping Caption, Action Buttons & Timeline Stack */}
      <div className="ca-bottom-stack">
        <div className="ca-caption-area">
          <button
            type="button"
            onClick={() => stepShelf(-1)}
            aria-label="Previous book"
            className="ca-arrow ca-arrow-left"
          >
            <svg
              viewBox="0 0 24 12"
              fill="none"
              className="w-6 h-3 stroke-[#1F3FB0]"
              strokeWidth="1.2"
            >
              <path d="M6 1L1 6l5 5M1 6h23" />
            </svg>
          </button>

          <div className="ca-caption-stack">
            <div ref={titleMaskRef} className="ca-mask ca-mask-title" />
            <div ref={subMaskRef} className="ca-mask ca-mask-sub" />
            <div className="ca-cap-rule" />
            <div ref={metaMaskRef} className="ca-mask ca-mask-meta" />

            {activeBook?.matchReason && (
              <p className="text-[12px] text-[#6D6A63] max-w-[54ch] mx-auto line-clamp-1">
                {activeBook.matchReason}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => stepShelf(1)}
            aria-label="Next book"
            className="ca-arrow ca-arrow-right"
          >
            <svg
              viewBox="0 0 24 12"
              fill="none"
              className="w-6 h-3 stroke-[#1F3FB0] scale-x-[-1]"
              strokeWidth="1.2"
            >
              <path d="M6 1L1 6l5 5M1 6h23" />
            </svg>
          </button>
        </div>

        {/* Dedicated Action Buttons Row (cleanly separated above timeline) */}
        {activeBook && (
          <div className="relative z-30 flex flex-wrap items-center justify-center gap-3 py-1">
            <button
              type="button"
              onClick={() =>
                isActiveSaved
                  ? onRemoveFromLibrary(activeBook.id)
                  : onAddToRead(activeBook)
              }
              className={`press-btn inline-flex items-center gap-1.5 h-9 px-4 text-[11px] uppercase tracking-[0.12em] font-semibold border transition-colors cursor-pointer ${
                isActiveSaved
                  ? 'bg-[#1F3FB0] text-[#F3F0EA] border-[#1F3FB0]'
                  : 'bg-[#FFFFFF]/80 text-[#1F3FB0] border-[#1F3FB0] hover:bg-[#1F3FB0] hover:text-[#F3F0EA]'
              }`}
            >
              {isActiveSaved ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>In Reading List</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Add to Read</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => openDetailForBook(activeBook)}
              className="press-btn inline-flex items-center gap-1.5 h-9 px-4 text-[11px] uppercase tracking-[0.12em] font-semibold border border-[#141414]/45 bg-[#FFFFFF]/80 text-[#141414] hover:border-[#1F3FB0] hover:text-[#1F3FB0] transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Open Page 1 &amp; Description</span>
            </button>

            {activeBook.accessType === 'FREE TO READ' && onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate(`/read/${activeBook.id}`)}
                className="press-btn inline-flex items-center gap-1.5 h-9 px-4 text-[11px] uppercase tracking-[0.12em] font-semibold border border-[#2D6A4F] bg-[#2D6A4F] text-[#F3F0EA] hover:bg-[#1f4d38] transition-colors cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Read Now</span>
              </button>
            )}

          </div>
        )}

        {/* Interactive Year Timeline Ruler */}
        <div className="ca-timeline-wrap">
          <div
            className="ca-timeline"
            onClick={handleTimelineClick}
            role="slider"
            aria-label="Publication year timeline"
            aria-valuemin={timelineRange.startYear}
            aria-valuemax={timelineRange.endYear}
            aria-valuenow={activeBook?.year || timelineRange.startYear}
            tabIndex={0}
          >
            <div className="ca-tl-line" />
            {timelineRange.ticks.map((tick) => (
              <div
                key={tick.year}
                className={`ca-tl-tick ${tick.major ? 'major' : 'minor'}`}
                style={{ left: `${tick.pct}%` }}
              >
                {tick.major && (
                  <span className="ca-tl-year">{tick.year}</span>
                )}
              </div>
            ))}
            <div ref={dotRef} className="ca-tl-dot" />
          </div>

          <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-[#1F3FB0]/80 mt-2">
            <span>DRAG SHELF · SCROLL · CLICK COVER FOR PAGE 1</span>
            <span>
              {activeIndex + 1} / {loopBooks.length} VOLUMES
            </span>
          </div>
        </div>
      </div>

      {/* Full-Screen Detail Sheet (Clip-Path Expansion + 7-Circle Ink-Blot Poster) */}
      {detailBook && (
        <div
          ref={detailRef}
          role="dialog"
          aria-modal="true"
          aria-label={`${detailBook.title} archive detail sheet`}
          className="ca-detail"
        >
          <button
            type="button"
            onClick={closeDetailSheet}
            className="ca-detail-close ca-lbl ca-box"
          >
            CLOSE / 閉じる
          </button>

          <div className="ca-detail-brand ca-lbl hidden sm:flex items-center gap-3 text-[#1F3FB0]">
            <span>NODE LEAF</span>
            <span className="w-8 h-[1px] bg-[#1F3FB0]" />
            <span>{detailBook.source?.toUpperCase() || 'CURATED ARCHIVE'}</span>
          </div>

          <div className="ca-detail-grid">
            {/* Left Column: First Page / Description Page & Full Reading Actions */}
            <div className="ca-detail-left">
              <div className="ca-mask">
                <div className="ca-detail-rise ca-lbl text-[#1F3FB0]">
                  FIRST PAGE &amp; DESCRIPTION ·{' '}
                  {detailBook.source?.toUpperCase() || 'NODE LEAF'}
                </div>
              </div>

              <div className="ca-mask">
                <h2 className="ca-detail-rise ca-detail-title">
                  {detailBook.title}
                </h2>
              </div>

              <div className="ca-mask">
                <div className="ca-detail-rise ca-detail-meta">
                  BY {detailBook.author.toUpperCase()} · {detailBook.year} ·{' '}
                  {detailBook.exploreCategories[0]?.toUpperCase() ||
                    detailBook.category.toUpperCase()}{' '}
                  · {detailBook.pages} PAGES · {detailBook.pace.toUpperCase()}{' '}
                  PACE
                </div>
              </div>

              {/* First Page / Description Paper Sheet */}
              <div className="ca-mask">
                <div className="ca-detail-rise bg-[#FFFFFF] border border-[#141414]/15 p-5 sm:p-6 shadow-[0_8px_24px_rgba(20,16,10,0.06)]">
                  <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-[#141414]/12 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6D6A63]">
                    <span>PAGE 01 · OPENING &amp; SYNOPSIS</span>
                    <span>ISBN / REF: {detailBook.isbn}</span>
                  </div>

                  {detailBook.note &&
                    detailBook.note.trim() !== detailBook.description.trim() && (
                      <blockquote className="font-serif-editorial italic text-[17px] leading-[1.58] text-[#141414] pb-3.5 mb-3.5 border-b border-[#141414]/10">
                        “{detailBook.note}”
                      </blockquote>
                    )}

                  <p className="ca-detail-synopsis">{detailBook.description}</p>

                  <div className="mt-4 pt-3 border-t border-[#141414]/10 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#6D6A63]">
                    <span>
                      Moods:{' '}
                      <strong className="font-medium text-[#141414]">
                        {detailBook.exploreMoods.join(' · ')}
                      </strong>
                    </span>
                    {detailBook.matchReason && (
                      <span className="text-[#1F3FB0] font-medium">
                        {detailBook.matchReason}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Add to Read, Status Selector & Navigation Actions */}
              <div className="ca-mask pt-1">
                <div className="ca-detail-rise flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      isDetailSaved
                        ? onRemoveFromLibrary(detailBook.id)
                        : onAddToRead(detailBook)
                    }
                    className={`press-btn h-11 px-5 border border-[#1F3FB0] ca-lbl inline-flex items-center gap-2 transition-colors cursor-pointer ${
                      isDetailSaved
                        ? 'bg-[#1F3FB0] text-[#F3F0EA]'
                        : 'bg-[#1F3FB0] text-[#F3F0EA] hover:bg-[#162f87]'
                    }`}
                  >
                    {isDetailSaved ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>IN READING LIST</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-3.5 h-3.5" />
                        <span>ADD TO READ</span>
                      </>
                    )}
                  </button>

                  {/* Read Now button — only for FREE TO READ books */}
                  {detailBook.accessType === 'FREE TO READ' && onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate(`/read/${detailBook.id}`)}
                      className="press-btn h-11 px-5 border border-[#2D6A4F] bg-[#2D6A4F] text-[#F3F0EA] ca-lbl inline-flex items-center gap-2 hover:bg-[#1f4d38] transition-colors cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>READ NOW</span>
                    </button>
                  )}

                  {isDetailSaved && onUpdateStatus && (
                    <select
                      aria-label="Reading status"
                      value={
                        savedStatuses.get(detailBook.id) || 'Want to Read'
                      }
                      onChange={(e) =>
                        onUpdateStatus(
                          detailBook.id,
                          e.target.value as ReadingStatus
                        )
                      }
                      className="h-11 px-3 bg-[#FFFFFF] border border-[#141414]/25 text-[12px] font-medium text-[#141414] focus:outline-none focus:border-[#1F3FB0]"
                    >
                      <option value="Want to Read">Want to Read</option>
                      <option value="Reading">Reading</option>
                      <option value="Finished">Finished</option>
                      <option value="Did Not Finish">Did Not Finish</option>
                    </select>
                  )}

                  {isDetailSaved && onOpenLibrary && (
                    <button
                      type="button"
                      onClick={onOpenLibrary}
                      className="h-11 px-4 border border-[#141414]/35 bg-[#FFFFFF] text-[#141414] ca-lbl inline-flex items-center gap-1.5 hover:border-[#1F3FB0] hover:text-[#1F3FB0] transition-colors cursor-pointer"
                    >
                      <span>MY LIBRARY</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {isDetailSaved && (
                    <button
                      type="button"
                      onClick={() => onRemoveFromLibrary(detailBook.id)}
                      className="h-11 px-3 text-[11px] uppercase tracking-[0.12em] font-semibold text-[#6D6A63] hover:text-[#9A3412] inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}

                  {detailBook.externalUrl && (
                    <a
                      href={detailBook.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ca-lbl inline-flex items-center gap-1.5 text-[#141414]/75 hover:text-[#1F3FB0] px-2 py-2 transition-colors"
                    >
                      <span>LIBRARY RECORD</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              {/* Flip between books inside First Page view */}
              <div className="ca-mask">
                <div className="ca-detail-rise flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const curIdx = books.findIndex(
                        (b) => b.id === detailBook.id
                      );
                      const prevIdx =
                        (curIdx - 1 + books.length) % books.length;
                      stepShelf(-1);
                      setDetailBook(books[prevIdx]);
                    }}
                    className="ca-lbl inline-flex items-center gap-1.5 text-[#6D6A63] hover:text-[#1F3FB0] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>PREVIOUS BOOK</span>
                  </button>
                  <span className="text-[#141414]/25">|</span>
                  <button
                    type="button"
                    onClick={() => {
                      const curIdx = books.findIndex(
                        (b) => b.id === detailBook.id
                      );
                      const nextIdx = (curIdx + 1) % books.length;
                      stepShelf(1);
                      setDetailBook(books[nextIdx]);
                    }}
                    className="ca-lbl inline-flex items-center gap-1.5 text-[#6D6A63] hover:text-[#1F3FB0] transition-colors cursor-pointer"
                  >
                    <span>NEXT BOOK</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: SVG Poster with 7-Circle Ink-Blot Mask */}
            <div className="ca-detail-right">
              <svg
                viewBox="0 0 474 900"
                className="ca-detail-poster"
                aria-label={`${detailBook.title} cover artwork`}
              >
                <defs>
                  <filter id="ca-ink-filter" x="-20%" y="-20%" width="140%" height="140%">
                    <feTurbulence
                      type="fractalNoise"
                      baseFrequency="0.011"
                      numOctaves="3"
                      seed="7"
                      result="noise"
                    />
                    <feDisplacementMap
                      in="SourceGraphic"
                      in2="noise"
                      scale="120"
                      xChannelSelector="R"
                      yChannelSelector="G"
                    />
                  </filter>

                  <mask id="ca-ink-mask">
                    <rect width="474" height="900" fill="black" />
                    <g filter="url(#ca-ink-filter)">
                      {INK_CIRCLES.map(([cx, cy], idx) => (
                        <circle
                          key={idx}
                          ref={(el) => {
                            circleRefs.current[idx] = el;
                          }}
                          cx={cx}
                          cy={cy}
                          r={0}
                          fill="white"
                        />
                      ))}
                    </g>
                  </mask>
                </defs>

                <g mask="url(#ca-ink-mask)">
                  <rect
                    width="474"
                    height="900"
                    fill={detailBook.colors.cover}
                  />
                  <image
                    href={detailBook.coverImage}
                    x="0"
                    y="0"
                    width="474"
                    height="900"
                    preserveAspectRatio="xMidYMid slice"
                  />
                  {/* Subtle edge ink frame */}
                  <rect
                    x="1"
                    y="1"
                    width="472"
                    height="898"
                    fill="none"
                    stroke="rgba(20,20,20,0.16)"
                    strokeWidth="2"
                  />
                </g>
              </svg>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
