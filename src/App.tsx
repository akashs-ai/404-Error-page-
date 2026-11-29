import { useEffect, useState } from 'react';
import { NotFoundExperience } from './components/NotFoundExperience';
import { SurfacePages } from './components/SurfacePages';

declare global {
  interface Window {
    __MERIDIAN_STATUS__?: number;
    __MERIDIAN_PATH__?: string;
  }
}

const KNOWN_SURFACE_PATHS = new Set(['/', '/archive', '/map', '/about']);

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned || '/';
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    normalizePathname(window.location.pathname)
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Sync popstate & online/offline status
  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePathname(window.location.pathname));
    };
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('popstate', onPopState);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Register offline service worker so 404 relay works even offline
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  const isKnownSurface =
    KNOWN_SURFACE_PATHS.has(pathname) && window.__MERIDIAN_STATUS__ !== 404;

  const handleSurfaceNavigate = (target: string) => {
    const normalized = normalizePathname(target);
    if (window.__MERIDIAN_STATUS__ === 404) {
      window.location.href = normalized;
      return;
    }
    window.history.pushState({}, '', normalized);
    setPathname(normalized);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (!isKnownSurface) {
    return <NotFoundExperience brokenPath={window.location.pathname} isOnline={isOnline} />;
  }

  return <SurfacePages currentPath={pathname} onNavigate={handleSurfaceNavigate} />;
}
