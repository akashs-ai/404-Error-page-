import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Compass, Globe, Search, Shuffle, X } from 'lucide-react';
import { buildSignalProfile, KNOWN_ROUTES, suggestRoutes } from '../lib/signalEngine';

interface LobbyUrlFinderCardProps {
  onNavigate: (path: string) => void;
  onTrigger404: (path: string) => void;
}

const KNOWN_SET = new Set(KNOWN_ROUTES.map((r) => r.path));

const HAUNTED_TEST_PRESETS = [
  { path: '/ghost', label: 'Shallow 404' },
  { path: '/deep/lost/page', label: 'Nested 404' },
  { path: '/abotu', label: 'Typo Recovery' },
  { path: '/harbor/foghorn', label: 'Haunted Signal' },
];

const RANDOM_HAUNTED_PATHS = [
  '/lighthouse/fog-1974',
  '/basement/reel-09',
  '/harbor/missing-ferry',
  '/corridor/room-404',
  '/weather/moon',
  '/cable/north-trench',
  '/abotu',
  '/deep/lost/page',
];

const LUXURY_EASE = [0.16, 1, 0.3, 1] as const;

function normalizeInputToPath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '/this-does-not-exist';
  const withoutOrigin = trimmed
    .replace(/^https?:\/\/[^/]+/i, '')
    .split('#')[0]
    .trim();
  if (!withoutOrigin || withoutOrigin === '/') return '/';
  const withLeadingSlash = withoutOrigin.startsWith('/') ? withoutOrigin : `/${withoutOrigin}`;
  const cleaned = withLeadingSlash.replace(/\/+$/, '');
  return cleaned || '/';
}

export const LobbyUrlFinderCard: React.FC<LobbyUrlFinderCardProps> = ({
  onNavigate,
  onTrigger404,
}) => {
  const [rawInput, setRawInput] = useState('/deep/lost/page');
  const [randomIdx, setRandomIdx] = useState(0);
  const [serverVerifiedStatus, setServerVerifiedStatus] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const normalizedPath = useMemo(() => normalizeInputToPath(rawInput), [rawInput]);
  const isKnownRoute = KNOWN_SET.has(normalizedPath);
  const signalPreview = useMemo(() => buildSignalProfile(normalizedPath), [normalizedPath]);
  const typoSuggestions = useMemo(
    () => (isKnownRoute ? [] : suggestRoutes(normalizedPath)),
    [isKnownRoute, normalizedPath]
  );

  // Instant search across working station pages as the user types
  const matchingWorkingRoutes = useMemo(() => {
    const query = rawInput.trim().toLowerCase().replace(/^\/+/, '');
    if (!query) return KNOWN_ROUTES;
    return KNOWN_ROUTES.filter(
      (route) =>
        route.path.toLowerCase().includes(query) ||
        route.title.toLowerCase().includes(query) ||
        route.summary.toLowerCase().includes(query) ||
        route.keywords.some((kw) => kw.includes(query))
    );
  }, [rawInput]);

  // Press "/" anywhere on the lobby (outside inputs) to jump straight to & focus the URL bar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;
      if (inField) return;
      if (e.key === '/') {
        e.preventDefault();
        inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        window.setTimeout(() => {
          inputRef.current?.focus();
          inputRef.current?.select();
        }, 120);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Live probe against backend /api/probe to confirm real server HTTP status
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/probe?path=${encodeURIComponent(normalizedPath)}`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && typeof data.expectedStatus === 'number') {
            setServerVerifiedStatus(data.expectedStatus);
          }
        })
        .catch(() => undefined);
    }, 140);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [normalizedPath]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isKnownRoute) {
      onNavigate(normalizedPath);
    } else {
      onTrigger404(normalizedPath);
    }
  };

  const handleRandomHaunted = () => {
    const nextIdx = (randomIdx + 1) % RANDOM_HAUNTED_PATHS.length;
    setRandomIdx(nextIdx);
    setRawInput(RANDOM_HAUNTED_PATHS[nextIdx]);
    inputRef.current?.focus();
  };

  const displayStatus = serverVerifiedStatus ?? (isKnownRoute ? 200 : 404);
  const hostDisplay =
    typeof window !== 'undefined' && window.location.host ? window.location.host : 'meridian-404';

  return (
    <motion.section
      id="url-finder-card"
      aria-labelledby="url-finder-heading"
      initial={{ opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.78, ease: LUXURY_EASE }}
      className="relative overflow-hidden rounded-2xl border border-[#ff5c61]/22 bg-[#12090c]/84 backdrop-blur-xl p-6 sm:p-9 shadow-[0_28px_72px_rgba(0,0,0,0.72)] ring-1 ring-inset ring-white/[0.05] space-y-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#ff5c61]/65 to-transparent"
      />

      {/* Top Editorial Header + Keyboard Hint */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="font-mono text-xs text-[#ff5c61] tracking-[0.06em]">
            Address Finder &amp; Dead-Letter Switchboard · World: Haunted
          </p>
          <h2
            id="url-finder-heading"
            className="font-valley font-normal text-4xl sm:text-5xl text-[#fbf7ee] tracking-[-0.014em] leading-[1.02]"
          >
            Search any station page or type a missing URL to enter 404.
          </h2>
          <p className="font-manrope text-sm sm:text-[15px] text-[#d6cdbe] leading-relaxed">
            Type a working page name like <code className="font-mono text-[#e6c79c]">archive</code>{' '}
            or invent any broken path like{' '}
            <code className="font-mono text-[#e6c79c]">/ghost</code> or{' '}
            <code className="font-mono text-[#e6c79c]">/deep/lost/page</code>. Missing paths open
            with a genuine HTTP 404 response.
          </p>
        </div>

        <p className="font-mono text-xs text-[#a89f8f] shrink-0">
          Shortcut: Press <kbd className="px-1.5 py-0.5 rounded border border-[#f5efe2]/20 bg-[#0d100d] text-[#fbf7ee]">/</kbd> to type anywhere
        </p>
      </div>

      {/* Prominent Browser-Style URL Input Bar */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <label htmlFor="bench-test-path" className="sr-only">
          Enter a page name or URL path to visit or test HTTP 404
        </label>

        <div className="flex flex-col lg:flex-row items-stretch gap-3">
          <div className="flex-1 min-w-0 flex items-center rounded-xl border border-[#f5efe2]/22 bg-[#0c0e0c]/95 focus-within:border-[#e6c79c] focus-within:ring-2 focus-within:ring-[#e6c79c]/25 transition-all px-3.5 sm:px-4 min-h-[56px] gap-2.5">
            <Search className="w-4 h-4 text-[#e6c79c] shrink-0" aria-hidden="true" />
            <span
              aria-hidden="true"
              className="hidden sm:inline font-mono text-xs text-[#8f8778] truncate max-w-[180px] select-none"
            >
              {hostDisplay}
            </span>
            <input
              ref={inputRef}
              id="bench-test-path"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder="/ghost, /deep/lost/page, archive, map, about..."
              className="flex-1 min-w-0 bg-transparent font-mono text-sm sm:text-base text-[#fbf7ee] placeholder:text-[#7c7568] focus:outline-none py-3"
            />
            {rawInput.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setRawInput('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear URL input"
                className="p-1.5 rounded-lg text-[#a89f8f] hover:text-[#fbf7ee] hover:bg-[#f5efe2]/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-stretch gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleRandomHaunted}
              className="inline-flex items-center justify-center gap-2 min-h-[56px] px-4 rounded-xl border border-[#f5efe2]/18 bg-[#101210]/90 text-xs sm:text-sm font-manrope font-medium text-[#e6c79c] hover:border-[#e6c79c]/60 hover:text-[#fbf7ee] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Shuffle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Random 404</span>
            </button>

            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex items-center justify-center gap-2 min-h-[56px] px-6 text-sm font-manrope font-semibold rounded-xl bg-[#fbf7ee] text-[#151510] hover:bg-[#e6c79c] transition-colors cursor-pointer whitespace-nowrap shadow-[0_8px_24px_rgba(245,239,226,0.18)]"
            >
              <span>{isKnownRoute ? 'Open Live Page' : 'Open Haunted 404'}</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </motion.button>
          </div>
        </div>

        {/* Live Unboxed Route Resolution Preview Strip */}
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-xs tabular-nums"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className={displayStatus === 200 ? 'text-[#9dff7a]' : 'text-[#ff5c61]'}>
              {displayStatus === 200
                ? `HTTP 200 OK · Working route (${normalizedPath})`
                : `HTTP 404 Not Found · Haunted channel ${signalPreview.targetFreq.toFixed(2)} MHz`}
            </span>
            {displayStatus === 404 && (
              <>
                <span aria-hidden="true" className="text-[#f5efe2]/25">
                  ·
                </span>
                <span className="text-[#b4ab9a]">
                  {signalPreview.trunkCode} · {signalPreview.sectorName}
                </span>
              </>
            )}
          </div>

          {typoSuggestions.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate(typoSuggestions[0].route.path)}
              className="text-[#e6c79c] hover:text-[#fbf7ee] underline decoration-[#e6c79c]/50 underline-offset-4 cursor-pointer"
            >
              Did you mean {typoSuggestions[0].route.path}? ({typoSuggestions[0].route.title})
            </button>
          )}
        </div>
      </form>

      {/* Scannable Two-Column Quick Routes & Instant Filtered Matches */}
      <div className="pt-5 border-t border-[#f5efe2]/12 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Hackathon 404 Quick-Test Presets */}
        <div className="lg:col-span-6 space-y-2.5">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#ff5c61]">
            <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>One-Click Haunted 404 Tests</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {HAUNTED_TEST_PRESETS.map((sample) => (
              <a
                key={sample.path}
                href={sample.path}
                onClick={(e) => {
                  e.preventDefault();
                  onTrigger404(sample.path);
                }}
                className="group flex items-center justify-between gap-2 rounded-xl border border-[#f5efe2]/12 bg-[#0a0507]/85 px-3.5 py-2.5 hover:border-[#ff5c61]/65 transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-[#fbf7ee] truncate">
                    {sample.path}
                  </p>
                  <p className="font-manrope text-xs text-[#a89f8f] truncate">{sample.label}</p>
                </div>
                <ArrowUpRight
                  className="w-3.5 h-3.5 text-[#a89f8f] group-hover:text-[#ff5c61] shrink-0 transition-colors"
                  aria-hidden="true"
                />
              </a>
            ))}
          </div>
        </div>

        {/* Right: Live Searchable Working Pages */}
        <div className="lg:col-span-6 space-y-2.5">
          <div className="flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#9dff7a]">
            <span className="inline-flex items-center gap-2">
              <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Working Station Pages (HTTP 200)</span>
            </span>
            <span className="text-[#8f8778] tabular-nums">{matchingWorkingRoutes.length} shown</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(matchingWorkingRoutes.length > 0 ? matchingWorkingRoutes : KNOWN_ROUTES).map(
              (route) => (
                <a
                  key={route.path}
                  href={route.path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(route.path);
                  }}
                  className="group flex items-center justify-between gap-2 rounded-xl border border-[#f5efe2]/12 bg-[#0a0507]/85 px-3.5 py-2.5 hover:border-[#9dff7a]/55 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-[#e6c79c] truncate">
                      {route.path}
                    </p>
                    <p className="font-manrope text-xs text-[#d6cdbe] truncate">{route.title}</p>
                  </div>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 text-[#a89f8f] group-hover:text-[#9dff7a] shrink-0 transition-colors"
                    aria-hidden="true"
                  />
                </a>
              )
            )}
          </div>
        </div>
      </div>
    </motion.section>
  );
};
