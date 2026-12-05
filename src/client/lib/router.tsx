import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

interface RouterContextValue {
  pathname: string;
  search: string;
  hash: string;
  navigate: (to: string, replace?: boolean) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function scrollToHashElement(rawHash: string) {
  const id = rawHash.replace(/^#/, '');
  if (!id) return false;
  const el = document.getElementById(decodeURIComponent(id));
  if (!el) return false;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return true;
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [locationState, setLocationState] = useState(() => ({
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
    hash: window.location.hash || '',
  }));

  useEffect(() => {
    const onPopState = () => {
      setLocationState({
        pathname: window.location.pathname || '/',
        search: window.location.search || '',
        hash: window.location.hash || '',
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!locationState.hash) return;
    if (scrollToHashElement(locationState.hash)) return;

    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (scrollToHashElement(locationState.hash) || attempts >= 15) {
        window.clearInterval(timer);
      }
    }, 50);

    return () => window.clearInterval(timer);
  }, [locationState.pathname, locationState.search, locationState.hash]);

  const navigate = useCallback((to: string, replace = false) => {
    const url = new URL(to, window.location.origin);
    const nextUrl = url.pathname + url.search + url.hash;
    if (replace) {
      window.history.replaceState({}, '', nextUrl);
    } else {
      window.history.pushState({}, '', nextUrl);
    }
    setLocationState({
      pathname: url.pathname || '/',
      search: url.search || '',
      hash: url.hash || '',
    });

    if (url.hash) {
      window.requestAnimationFrame(() => {
        scrollToHashElement(url.hash);
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, []);

  return (
    <RouterContext.Provider value={{ ...locationState, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter doit être utilisé dans RouterProvider');
  return ctx;
}
