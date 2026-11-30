import React, { useCallback, useEffect, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import { ArrowUpRight, Radio, Search, ShieldCheck, Terminal } from 'lucide-react';
import { KNOWN_ROUTES } from '../lib/signalEngine';
import { FernhollowValleyLobby } from './FernhollowValleyLobby';
import { SurfaceHeader } from './SurfaceHeader';

interface SurfacePagesProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

interface StationStats {
  interceptedCount: number;
  guestbookCount: number;
}

const SAMPLE_BROKEN_ROUTES = [
  { path: '/ghost', note: 'Shallow missing path' },
  { path: '/deep/lost/page', note: 'Nested missing path' },
  { path: '/abotu', note: 'Typo route recovery test' },
  { path: '/weather/moon', note: 'World 04-A benchmark path' },
];

const LUXURY_EASE = [0.16, 1, 0.3, 1] as const;

const SECTION_REVEAL = {
  initial: { opacity: 0, y: 50 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.12 },
  transition: { duration: 0.8, ease: 'easeOut' as const },
};

const CASCADE_ITEM = {
  hidden: { opacity: 0, y: 30, scale: 0.985 },
  visible: (index: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.76,
      delay: 0.08 + index * 0.09,
      ease: LUXURY_EASE,
    },
  }),
};

export const SurfacePages: React.FC<SurfacePagesProps> = ({ currentPath, onNavigate }) => {
  const [customBrokenPath, setCustomBrokenPath] = useState('/deep/lost/page');
  const [stats, setStats] = useState<StationStats | null>(null);
  const [archiveImgError, setArchiveImgError] = useState(false);
  const [directoryQuery, setDirectoryQuery] = useState('');
  const [reduceMotion, setReduceMotion] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [lobbyIntroReady, setLobbyIntroReady] = useState(false);
  const handleLobbyIntroRevealed = useCallback(() => setLobbyIntroReady(true), []);

  const isLobby = currentPath === '/';

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduceMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduceMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [currentPath]);

  useEffect(() => {
    fetch('/api/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.interceptedCount === 'number') {
          setStats(data);
        }
      })
      .catch(() => undefined);
  }, [currentPath]);

  const triggerReal404Navigation = (targetPath: string) => {
    const clean = targetPath.trim() || '/this-does-not-exist';
    const normalized = clean.startsWith('/') ? clean : `/${clean}`;
    window.location.href = normalized;
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#0b0a08] text-[#f5efe2] flex flex-col">
        <a
          href={isLobby ? '#bench-tester' : '#surface-main'}
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[#f5efe2] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#151510] focus:shadow-lg"
        >
          Skip to main content
        </a>
        <SurfaceHeader
          currentPath={currentPath}
          onNavigate={onNavigate}
          onTest404={() => triggerReal404Navigation('/this-does-not-exist')}
          overlay={isLobby}
          revealed={!isLobby || lobbyIntroReady}
          scrolled={isScrolled}
          className={`backdrop-blur-md border-b transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isScrolled
              ? 'bg-[#0b0a08]/78 border-[#f5efe2]/15 shadow-[0_12px_36px_rgba(0,0,0,0.42)]'
              : isLobby
                ? 'bg-transparent border-transparent shadow-none'
                : 'bg-[#0b0a08]/55 border-transparent shadow-none'
          }`}
        />

        {isLobby && (
          <FernhollowValleyLobby
            reduceMotion={reduceMotion}
            onIntroRevealed={handleLobbyIntroRevealed}
          >
            <div className="mx-auto max-w-6xl px-5 sm:px-8 py-12 sm:py-20 space-y-16">
              {/* Compact mobile sub-page strip */}
              <motion.nav
                aria-label="Station subpages"
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className={`flex min-[821px]:hidden flex-wrap items-center gap-4 pb-4 border-b backdrop-blur-md transition-colors duration-500 font-manrope text-xs uppercase tracking-[0.14em] ${
                  isScrolled ? 'border-[#f5efe2]/18' : 'border-transparent'
                }`}
              >
                <a
                  href="/archive"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/archive');
                  }}
                  className="text-[#d9b892] hover:text-[#f5efe2]"
                >
                  Archive
                </a>
                <span className="text-[#f5efe2]/25">/</span>
                <a
                  href="/map"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/map');
                  }}
                  className="text-[#d9b892] hover:text-[#f5efe2]"
                >
                  Directory
                </a>
                <span className="text-[#f5efe2]/25">/</span>
                <a
                  href="/about"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/about');
                  }}
                  className="text-[#d9b892] hover:text-[#f5efe2]"
                >
                  Credits
                </a>
              </motion.nav>

              {/* Smoked-Obsidian Asymmetric Switchboard Dispatch */}
              <motion.section
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch"
              >
                <motion.div
                  custom={0}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  whileHover={{ y: -3, transition: { duration: 0.28, ease: LUXURY_EASE } }}
                  className="lg:col-span-6 rounded-2xl border border-[#f5efe2]/14 bg-[#060706]/76 backdrop-blur-xl p-7 sm:p-9 shadow-[0_24px_64px_rgba(0,0,0,0.62)] ring-1 ring-inset ring-white/[0.05] flex flex-col justify-center space-y-4"
                >
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#b8cca9]">
                    Surface Relay · HTTP 200
                  </p>
                  <h2 className="font-valley font-normal text-4xl sm:text-5xl lg:text-[54px] text-[#fbf7ee] tracking-[-0.014em] leading-[1.02]">
                    Dispatch any missing address onto shortwave tape.
                  </h2>
                  <p className="font-manrope text-[15px] sm:text-base text-[#dfd6c7] leading-[1.68] max-w-xl">
                    Valid station routes resolve cleanly with HTTP 200. Every mistyped or missing
                    address returns a genuine HTTP 404 header and opens the 3D particle
                    switchboard.
                  </p>
                </motion.div>

                <motion.form
                  custom={1}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  whileHover={{ y: -3, transition: { duration: 0.28, ease: LUXURY_EASE } }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    triggerReal404Navigation(customBrokenPath);
                  }}
                  className="lg:col-span-6 rounded-2xl border border-[#f5efe2]/16 bg-[#060706]/80 backdrop-blur-xl p-7 sm:p-9 shadow-[0_24px_64px_rgba(0,0,0,0.65)] ring-1 ring-inset ring-white/[0.06] flex flex-col justify-center space-y-5"
                >
                  <label
                    htmlFor="bench-test-path"
                    className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#d9c9b2]"
                  >
                    Test any broken URL · Full navigation with real HTTP 404
                  </label>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      id="bench-test-path"
                      type="text"
                      value={customBrokenPath}
                      onChange={(e) => setCustomBrokenPath(e.target.value)}
                      placeholder="/a/b/c"
                      className="flex-1 min-w-0 h-12 rounded-xl border border-[#f5efe2]/20 bg-[#0c0e0c]/90 px-4 font-mono text-sm text-[#fbf7ee] placeholder:text-[#847c6e] focus:border-[#e6c79c]/70 focus:outline-none transition-colors"
                    />
                    <motion.button
                      type="submit"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      className="inline-flex items-center justify-center gap-2 h-12 px-6 text-sm font-manrope font-semibold rounded-full bg-[#fbf7ee] text-[#151510] hover:bg-[#e6c79c] transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_20px_rgba(245,239,226,0.16)]"
                    >
                      <span>Open 404 Page</span>
                      <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </motion.button>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs font-mono">
                    <span className="text-[#a89f8f]">Quick routes:</span>
                    {SAMPLE_BROKEN_ROUTES.map((sample) => (
                      <a
                        key={sample.path}
                        href={sample.path}
                        className="text-[#e6c79c] hover:text-[#fbf7ee] underline decoration-[#e6c79c]/45 hover:decoration-[#fbf7ee] underline-offset-4 transition-colors"
                      >
                        {sample.path}
                      </a>
                    ))}
                  </div>
                </motion.form>
              </motion.section>

              {/* Smoked-Glass Station Telemetry Strip */}
              <motion.section
                aria-label="Station metrics"
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="grid grid-cols-2 lg:grid-cols-4 rounded-2xl border border-[#f5efe2]/15 bg-[#060706]/78 backdrop-blur-xl shadow-[0_22px_56px_rgba(0,0,0,0.6)] ring-1 ring-inset ring-white/[0.05] divide-y sm:divide-y-0 lg:divide-x divide-[#f5efe2]/12 overflow-hidden"
              >
                <motion.div
                  custom={0}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  className="p-6 sm:p-7 hover:bg-[#f5efe2]/[0.03] transition-colors duration-300"
                >
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#b4ab9a]">
                    Missing Routes Logged
                  </p>
                  <p className="mt-2.5 font-valley text-4xl sm:text-[42px] font-normal tabular-nums text-[#fbf7ee] tracking-[-0.01em] leading-none">
                    {stats ? stats.interceptedCount : '—'}
                  </p>
                </motion.div>
                <motion.div
                  custom={1}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  className="p-6 sm:p-7 hover:bg-[#f5efe2]/[0.03] transition-colors duration-300"
                >
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#b4ab9a]">
                    Guestbook Notes
                  </p>
                  <p className="mt-2.5 font-valley text-4xl sm:text-[42px] font-normal tabular-nums text-[#fbf7ee] tracking-[-0.01em] leading-none">
                    {stats ? stats.guestbookCount : '—'}
                  </p>
                </motion.div>
                <motion.div
                  custom={2}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  className="p-6 sm:p-7 hover:bg-[#f5efe2]/[0.03] transition-colors duration-300"
                >
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#b4ab9a]">
                    Missing Document Status
                  </p>
                  <p className="mt-2.5 font-valley text-4xl sm:text-[42px] font-normal tabular-nums text-[#f0966b] tracking-[-0.01em] leading-none">
                    HTTP 404
                  </p>
                </motion.div>
                <motion.div
                  custom={3}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  className="p-6 sm:p-7 hover:bg-[#f5efe2]/[0.03] transition-colors duration-300"
                >
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#b4ab9a]">
                    Supported Languages
                  </p>
                  <p className="mt-2.5 font-valley text-4xl sm:text-[42px] font-normal tabular-nums text-[#e6c79c] tracking-[-0.01em] leading-none">
                    EN · HI · JA
                  </p>
                </motion.div>
              </motion.section>

              {/* Smoked-Obsidian Editorial Architecture Cards */}
              <motion.section
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8"
              >
                <motion.article
                  custom={0}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  whileHover={{ y: -5, transition: { duration: 0.28, ease: LUXURY_EASE } }}
                  className="group rounded-2xl border border-[#f5efe2]/15 bg-[#060706]/78 backdrop-blur-xl p-7 space-y-3 shadow-[0_20px_52px_rgba(0,0,0,0.58)] ring-1 ring-inset ring-white/[0.05] hover:border-[#e6c79c]/45 transition-colors duration-300"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#b8cca9]">
                      01 · True HTTP 404 Gate
                    </p>
                    <span className="h-1.5 w-1.5 rounded-full bg-[#b8cca9]/70 group-hover:bg-[#e6c79c] transition-colors" />
                  </div>
                  <h3 className="font-valley text-[28px] font-normal text-[#fbf7ee] tracking-[-0.012em] leading-[1.12]">
                    Never masked as 200 OK
                  </h3>
                  <p className="font-manrope text-[14.5px] text-[#dcd3c4] leading-relaxed">
                    Express serves known routes with 200 OK and intercepts every shallow or nested
                    missing URL with a genuine 404 Not Found status before React mounts.
                  </p>
                </motion.article>

                <motion.article
                  custom={1}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  whileHover={{ y: -5, transition: { duration: 0.28, ease: LUXURY_EASE } }}
                  className="group rounded-2xl border border-[#f5efe2]/15 bg-[#060706]/78 backdrop-blur-xl p-7 space-y-3 shadow-[0_20px_52px_rgba(0,0,0,0.58)] ring-1 ring-inset ring-white/[0.05] hover:border-[#e6c79c]/45 transition-colors duration-300"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#b8cca9]">
                      02 · Helpful Wayfinding
                    </p>
                    <span className="h-1.5 w-1.5 rounded-full bg-[#b8cca9]/70 group-hover:bg-[#e6c79c] transition-colors" />
                  </div>
                  <h3 className="font-valley text-[28px] font-normal text-[#fbf7ee] tracking-[-0.012em] leading-[1.12]">
                    Typo recovery &amp; zero-history escape
                  </h3>
                  <p className="font-manrope text-[14.5px] text-[#dcd3c4] leading-relaxed">
                    Levenshtein path matching guesses intended destinations (try{' '}
                    <a
                      href="/abotu"
                      className="font-mono text-[#fbf7ee] underline decoration-[#e6c79c]/60 hover:decoration-[#fbf7ee] underline-offset-4"
                    >
                      /abotu
                    </a>
                    ), while direct Home links work even inside fresh tabs.
                  </p>
                </motion.article>

                <motion.article
                  custom={2}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  whileHover={{ y: -5, transition: { duration: 0.28, ease: LUXURY_EASE } }}
                  className="group rounded-2xl border border-[#f5efe2]/15 bg-[#060706]/78 backdrop-blur-xl p-7 space-y-3 shadow-[0_20px_52px_rgba(0,0,0,0.58)] ring-1 ring-inset ring-white/[0.05] hover:border-[#e6c79c]/45 transition-colors duration-300"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#b8cca9]">
                      03 · Multi-Visit Secret
                    </p>
                    <span className="h-1.5 w-1.5 rounded-full bg-[#b8cca9]/70 group-hover:bg-[#e6c79c] transition-colors" />
                  </div>
                  <h3 className="font-valley text-[28px] font-normal text-[#fbf7ee] tracking-[-0.012em] leading-[1.12]">
                    Vault Channel 40.40 MHz
                  </h3>
                  <p className="font-manrope text-[14.5px] text-[#dcd3c4] leading-relaxed">
                    The operator remembers prior detours, unlocks a downloadable SVG receipt on your
                    3rd lost visit or Morse tap, and saves traveler notes in the logbook.
                  </p>
                </motion.article>
              </motion.section>
            </div>
          </FernhollowValleyLobby>
        )}

        {!isLobby && (
          <main
            id="surface-main"
            key={currentPath}
            className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-10 sm:py-14 space-y-14"
          >
            {currentPath === '/archive' && (
              <motion.section
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
              >
                <div className="lg:col-span-7 space-y-6">
                  <motion.div
                    custom={0}
                    variants={CASCADE_ITEM}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true, amount: 0.12 }}
                    className="space-y-2"
                  >
                    <p className="font-mono text-xs text-[#d9b892]">Relay Archive · HTTP 200</p>
                    <h1 className="font-valley text-4xl sm:text-5xl font-normal text-[#f5efe2] tracking-[-0.01em]">
                      Magnetic Tape Logs &amp; 404 Verification
                    </h1>
                    <p className="font-manrope text-sm sm:text-base text-[#cbbda8] leading-relaxed">
                      Every missing URL is hashed deterministically to a trunk code and resonant
                      frequency between 38.20 and 47.80 MHz. Verify the server status directly in
                      your terminal or browser DevTools.
                    </p>
                  </motion.div>

                  <motion.div
                    custom={1}
                    variants={CASCADE_ITEM}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true, amount: 0.12 }}
                    className="rounded-xl border border-[#2c251d] bg-[#15120e] p-5 space-y-3"
                  >
                    <div className="flex items-center gap-2 font-mono text-xs text-[#d9b892]">
                      <Terminal className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Terminal HTTP 404 Verification</span>
                    </div>
                    <pre className="overflow-x-auto rounded-lg bg-[#0b0a08] border border-[#f5efe2]/10 p-4 font-mono text-xs text-[#f5efe2] leading-relaxed">
{`curl -I http://localhost:3000/this-does-not-exist
# HTTP/1.1 404 Not Found

curl -I http://localhost:3000/a/b/c
# HTTP/1.1 404 Not Found

curl -I http://localhost:3000/
# HTTP/1.1 200 OK`}
                    </pre>
                  </motion.div>
                </div>

                <motion.div
                  custom={2}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  className="lg:col-span-5 rounded-xl border border-[#2c251d] bg-[#15120e] overflow-hidden"
                >
                  {!archiveImgError ? (
                    <img
                      src="/src/assets/images/archive_tape_reel_1795954749714.jpg"
                      alt="Vintage aluminum magnetic tape reel resting beside brass toggle switches and a warm glowing vacuum tube"
                      referrerPolicy="no-referrer"
                      onError={() => setArchiveImgError(true)}
                      className="w-full aspect-[4/3] object-cover"
                    />
                  ) : (
                    <div className="aspect-[4/3] flex items-center justify-center bg-[#15120e] p-6">
                      <Radio className="w-8 h-8 text-[#c47a52]" aria-hidden="true" />
                    </div>
                  )}
                  <div className="p-5 space-y-2 border-t border-[#2c251d]">
                    <p className="font-mono text-xs text-[#c47a52]">REEL 10/72 · MASTER LOOP</p>
                    <p className="font-manrope text-sm text-[#cbbda8]">
                      Offline service worker active at <code className="font-mono">/sw.js</code> so
                      the 404 switchboard remains reachable when network connectivity drops.
                    </p>
                  </div>
                </motion.div>
              </motion.section>
            )}

            {currentPath === '/map' && (
              <motion.section
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="space-y-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-2">
                    <p className="font-mono text-xs text-[#d9b892]">Station Directory · HTTP 200</p>
                    <h1 className="font-valley text-4xl sm:text-5xl font-normal text-[#f5efe2] tracking-[-0.01em]">
                      Live Cable Map &amp; Test Frequencies
                    </h1>
                  </div>
                  <div className="relative w-full sm:w-72">
                    <Search
                      className="w-4 h-4 text-[#8e7f6d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={directoryQuery}
                      onChange={(e) => setDirectoryQuery(e.target.value)}
                      placeholder="Filter working routes..."
                      className="w-full rounded-lg border border-[#2c251d] bg-[#15120e] pl-9 pr-3 py-2 text-sm text-[#f5efe2] placeholder:text-[#7e7060]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {KNOWN_ROUTES.filter(
                    (r) =>
                      !directoryQuery.trim() ||
                      r.path.toLowerCase().includes(directoryQuery.toLowerCase()) ||
                      r.title.toLowerCase().includes(directoryQuery.toLowerCase()) ||
                      r.summary.toLowerCase().includes(directoryQuery.toLowerCase())
                  ).map((route, idx) => (
                    <motion.a
                      key={route.path}
                      href={route.path}
                      custom={idx}
                      variants={CASCADE_ITEM}
                      initial="hidden"
                      whileInView="visible"
                      viewport={{ once: true, amount: 0.12 }}
                      whileHover={{ y: -3, transition: { duration: 0.25, ease: LUXURY_EASE } }}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(route.path);
                      }}
                      className="rounded-2xl border border-[#2c251d] bg-[#15120e]/90 p-5 shadow-[0_14px_34px_rgba(0,0,0,0.42)] hover:border-[#e6c79c]/55 transition-colors duration-300 flex items-start justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="font-mono text-xs uppercase tracking-[0.12em] font-semibold text-[#e6c79c]">
                          {route.path} · 200 OK
                        </p>
                        <h2 className="font-valley text-2xl font-normal text-[#fbf7ee]">
                          {route.title}
                        </h2>
                        <p className="font-manrope text-sm text-[#d2c5b2]">{route.summary}</p>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-[#d2c5b2] shrink-0 mt-1" aria-hidden="true" />
                    </motion.a>
                  ))}
                </div>

                <motion.div
                  {...SECTION_REVEAL}
                  className="rounded-xl border border-[#2c251d] bg-[#15120e] p-6 space-y-3"
                >
                  <h2 className="font-valley text-2xl font-normal text-[#f5efe2]">
                    Direct 404 Route Tests (Full Page Navigation)
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {SAMPLE_BROKEN_ROUTES.map((item, idx) => (
                      <motion.a
                        key={item.path}
                        custom={idx}
                        variants={CASCADE_ITEM}
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true, amount: 0.12 }}
                        whileHover={{ y: -2, transition: { duration: 0.22, ease: LUXURY_EASE } }}
                        href={item.path}
                        className="rounded-xl border border-[#2c251d] bg-[#0b0a08] p-3.5 hover:border-[#f0966b]/65 transition-colors duration-300 space-y-1"
                      >
                        <p className="font-mono text-xs text-[#f0966b]">{item.path}</p>
                        <p className="font-manrope text-xs text-[#d2c5b2]">{item.note}</p>
                      </motion.a>
                    ))}
                  </div>
                </motion.div>
              </motion.section>
            )}

            {currentPath === '/about' && (
              <motion.section
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="max-w-3xl space-y-8"
              >
                <motion.div
                  custom={0}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  className="space-y-3"
                >
                  <p className="font-mono text-xs text-[#d9b892]">Credits &amp; Disclosure · HTTP 200</p>
                  <h1 className="font-valley text-4xl sm:text-5xl font-normal text-[#f5efe2] tracking-[-0.01em]">
                    About Meridian 404
                  </h1>
                  <p className="font-manrope text-base text-[#cbbda8] leading-relaxed">
                    Built for the haX.baby 404 Hackathon under World 04-A: Haunted (The Last
                    Transmission). Missing routes are routed through a 1974 sub-Atlantic cable
                    repeater switchboard, while the surface lobby greets visitors in a quiet
                    interactive night flower valley.
                  </p>
                </motion.div>

                <motion.div
                  custom={1}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  className="rounded-xl border border-[#2c251d] bg-[#15120e] p-6 space-y-4"
                >
                  <div className="flex items-center gap-2 font-mono text-xs text-[#d9b892]">
                    <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Open-Source Stack &amp; AI Disclosure (Gate 04)</span>
                  </div>
                  <ul className="space-y-2.5 font-manrope text-sm text-[#cbbda8] leading-relaxed">
                    <li>
                      <strong className="text-[#f5efe2]">Core Stack:</strong> React 19, TypeScript,
                      Three.js (custom botanical &amp; architectural shaders, UnrealBloomPass,
                      split-RGB post-processing), Framer Motion, GSAP, Express, Vite, and Tailwind
                      CSS.
                    </li>
                    <li>
                      <strong className="text-[#f5efe2]">Offline 404 Arcade &amp; PWA:</strong>{' '}
                      Four local offline-capable games built directly into the 404 switchboard
                      (Guess the Frequency, Signal Runner, Trunk Snake, and Relay Memory), backed
                      by a Web App Manifest, offline Service Worker (<code className="font-mono">/sw.js</code>),
                      and persistent JSON storage (<code className="font-mono">data/guestbook.json</code>).
                    </li>
                    <li>
                      <strong className="text-[#f5efe2]">Typography &amp; Icons:</strong> Google
                      Fonts (Antonio, Manrope, Oswald, Plus Jakarta Sans, IBM Plex Mono) and Lucide
                      React.
                    </li>
                    <li>
                      <strong className="text-[#f5efe2]">Procedural Audio:</strong> Real-time Web
                      Audio API synthesis for nocturnal valley ambience, switchboard static/carrier
                      waves, and arcade SFX — strictly muted by default until explicitly toggled on
                      by the visitor.
                    </li>
                    <li>
                      <strong className="text-[#f5efe2]">AI Assistance Disclosure:</strong> Built
                      with AI engineering assistance for Express HTTP 404 routing, atomic JSON
                      persistence, procedural WebGL shaders, Canvas oscilloscope &amp; arcade
                      rendering, multi-language translations, and station photography/PWA icons
                      generated during the build.
                    </li>
                  </ul>
                </motion.div>
              </motion.section>
            )}
          </main>
        )}

        <motion.footer
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className={`relative z-20 border-t border-[#f5efe2]/12 ${
            isLobby ? 'bg-[#050605]/45 backdrop-blur-md' : 'bg-[#050605]'
          }`}
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs font-manrope text-[#9c9486]">
            <span>Meridian 404 · World 04-A Haunted Entry</span>
            <div className="flex flex-wrap items-center gap-5">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/');
                }}
                className="hover:text-[#f5efe2]"
              >
                Lobby
              </a>
              <a
                href="/archive"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/archive');
                }}
                className="hover:text-[#f5efe2]"
              >
                Archive
              </a>
              <a
                href="/map"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/map');
                }}
                className="hover:text-[#f5efe2]"
              >
                Directory
              </a>
              <a
                href="/about"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/about');
                }}
                className="hover:text-[#f5efe2]"
              >
                Credits
              </a>
            </div>
          </div>
        </motion.footer>
      </div>
    </MotionConfig>
  );
};
