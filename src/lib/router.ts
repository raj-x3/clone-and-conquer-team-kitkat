import { useCallback, useEffect, useState } from 'react';

export type AppRoute = '/' | '/explore' | '/signin' | '/signup' | '/library' | '/read' | '/profile' | '/stats';

export interface RouteLocation {
  pathname: AppRoute;
  rawPathname: string;
  readerBookId: string | null;
  search: string;
  hash: string;
  fullPath: string;
}

const VALID_ROUTES: AppRoute[] = ['/', '/explore', '/signin', '/signup', '/library', '/read', '/profile', '/stats'];

export function getReaderBookIdFromPath(rawPathname: string): string | null {
  const clean = rawPathname.replace(/\/+$/, '') || '/';
  if (!clean.startsWith('/read/')) return null;
  const slug = clean.slice('/read/'.length).split('/')[0];
  return slug ? decodeURIComponent(slug) : null;
}

export function normalizeRoutePath(rawPathname: string): AppRoute {
  const clean = rawPathname.replace(/\/+$/, '') || '/';
  if (clean.startsWith('/read/')) {
    return getReaderBookIdFromPath(clean) ? '/read' : '/';
  }
  if (VALID_ROUTES.includes(clean as AppRoute)) {
    return clean as AppRoute;
  }
  return '/';
}

export function getCurrentLocation(): RouteLocation {
  if (typeof window === 'undefined') {
    return {
      pathname: '/',
      rawPathname: '/',
      readerBookId: null,
      search: '',
      hash: '',
      fullPath: '/',
    };
  }
  const rawPathname = window.location.pathname;
  const pathname = normalizeRoutePath(rawPathname);
  const readerBookId = pathname === '/read' ? getReaderBookIdFromPath(rawPathname) : null;
  const search = window.location.search || '';
  const hash = window.location.hash || '';
  return {
    pathname,
    rawPathname,
    readerBookId,
    search,
    hash,
    fullPath: `${rawPathname}${search}${hash}`,
  };
}

export function navigate(
  to: string,
  options?: { replace?: boolean; preserveScroll?: boolean }
): void {
  if (typeof window === 'undefined') return;
  const current = window.location.pathname + window.location.search + window.location.hash;
  if (to === current) {
    if (to.includes('#')) {
      const hashId = to.split('#')[1];
      const target = hashId ? document.getElementById(hashId) : null;
      target?.scrollIntoView({ behavior: 'smooth' });
    }
    return;
  }

  if (options?.replace) {
    window.history.replaceState({}, '', to);
  } else {
    window.history.pushState({}, '', to);
  }

  window.dispatchEvent(new CustomEvent('folio:navigate'));

  if (!options?.preserveScroll) {
    const hashIdx = to.indexOf('#');
    if (hashIdx !== -1) {
      const hashId = to.slice(hashIdx + 1);
      window.setTimeout(() => {
        const el = document.getElementById(hashId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }
}

export function useAppRoute() {
  const [loc, setLoc] = useState<RouteLocation>(() => getCurrentLocation());

  useEffect(() => {
    const sync = () => {
      setLoc(getCurrentLocation());
    };
    window.addEventListener('popstate', sync);
    window.addEventListener('folio:navigate', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('folio:navigate', sync);
    };
  }, []);

  const go = useCallback(
    (to: string, options?: { replace?: boolean; preserveScroll?: boolean }) => {
      navigate(to, options);
    },
    []
  );

  return { ...loc, navigate: go };
}
