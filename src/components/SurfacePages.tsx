import React, { useCallback, useEffect, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import { ArrowUpRight, Radio, Search, ShieldCheck, Terminal } from 'lucide-react';
import archiveTapeImg from '../assets/images/archive_tape_reel_1795954749714.jpg';
import { buildSignalProfile, KNOWN_ROUTES } from '../lib/signalEngine';
import { FernhollowValleyLobby } from './FernhollowValleyLobby';
import { HauntedAtmosphereLayer } from './HauntedAtmosphereLayer';
import { HauntedMistCursor } from './HauntedMistCursor';
import {
  HauntedEntryReveal,
  HauntedExitCurtain,
  HauntedTransitionState,
  writeTransitionHandoff,
} from './HauntedTransitionCurtain';
import { LobbyUrlFinderCard } from './LobbyUrlFinderCard';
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
  const [stats, setStats] = useState<StationStats | null>(null);
  const [archiveImgError, setArchiveImgError] = useState(false);
  const [directoryQuery, setDirectoryQuery] = useState('');
  const [reduceMotion, setReduceMotion] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [lobbyIntroReady, setLobbyIntroReady] = useState(false);
  const [exitTransition, setExitTransition] = useState<HauntedTransitionState | null>(null);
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

  const triggerReal404Navigation = useCallback(
    (targetPath: string) => {
      const clean = targetPath.trim() || '/this-does-not-exist';
      const normalized = clean.startsWith('/') ? clean : `/${clean}`;
      const profile = buildSignalProfile(normalized);
      const handoff: HauntedTransitionState = {
        mode: 'to-404',
        targetPath: normalized,
        frequencyLabel: `${profile.targetFreq.toFixed(2)} MHz`,
        trunkCode: profile.trunkCode,
      };
      writeTransitionHandoff(handoff);

      if (reduceMotion) {
        window.location.href = normalized;
        return;
      }

      setExitTransition(handoff);
      window.setTimeout(() => {
        window.location.href = normalized;
      }, 520);
    },
    [reduceMotion]
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-[#0a0608] text-[#f5efe2] flex flex-col">
        <HauntedAtmosphereLayer variant="surface" reduceMotion={reduceMotion} />
        <HauntedMistCursor enabled={!reduceMotion} variant="surface" />
        <HauntedEntryReveal mode="surface" reduceMotion={reduceMotion} />
        <HauntedExitCurtain transition={exitTransition} reduceMotion={reduceMotion} />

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
              ? 'bg-[#0e070a]/82 border-[#ff5c61]/20 shadow-[0_12px_36px_rgba(0,0,0,0.52)]'
              : isLobby
                ? 'bg-transparent border-transparent shadow-none'
                : 'bg-[#0e070a]/62 border-transparent shadow-none'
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

              {/* Flagship Browser-Style URL Finder & Live 404 Dispatcher */}
              <LobbyUrlFinderCard
                onNavigate={onNavigate}
                onTrigger404={triggerReal404Navigation}
              />

              {/* Smoked-Glass Station Telemetry Strip */}
              <motion.section
                aria-label="Station metrics"
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="grid grid-cols-2 lg:grid-cols-4 rounded-2xl border border-[#f5efe2]/14 bg-[#12090c]/80 backdrop-blur-xl shadow-[0_22px_56px_rgba(0,0,0,0.65)] ring-1 ring-inset ring-white/[0.05] divide-y sm:divide-y-0 lg:divide-x divide-[#f5efe2]/10 overflow-hidden"
              >
                <motion.div
                  custom={0}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  className="p-6 sm:p-7 hover:bg-[#ff5c61]/[0.04] transition-colors duration-300"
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
                  className="p-6 sm:p-7 hover:bg-[#ff5c61]/[0.04] transition-colors duration-300"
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
                  className="p-6 sm:p-7 hover:bg-[#ff5c61]/[0.04] transition-colors duration-300"
                >
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#b4ab9a]">
                    Missing Document Status
                  </p>
                  <p className="mt-2.5 font-valley text-4xl sm:text-[42px] font-normal tabular-nums text-[#ff5c61] tracking-[-0.01em] leading-none">
                    HTTP 404
                  </p>
                </motion.div>
                <motion.div
                  custom={3}
                  variants={CASCADE_ITEM}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.12 }}
                  className="p-6 sm:p-7 hover:bg-[#ff5c61]/[0.04] transition-colors duration-300"
                >
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#b4ab9a]">
                    Supported Languages
                  </p>
                  <p className="mt-2.5 font-valley text-4xl sm:text-[42px] font-normal tabular-nums text-[#9dff7a] tracking-[-0.01em] leading-none">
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
                  className="group rounded-2xl border border-[#f5efe2]/14 bg-[#12090c]/82 backdrop-blur-xl p-7 space-y-3 shadow-[0_20px_52px_rgba(0,0,0,0.62)] ring-1 ring-inset ring-white/[0.05] hover:border-[#ff5c61]/45 transition-colors duration-300"
                >
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#ff5c61]">
                    01 · True HTTP 404 Gate
                  </p>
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
                  className="group rounded-2xl border border-[#f5efe2]/14 bg-[#12090c]/82 backdrop-blur-xl p-7 space-y-3 shadow-[0_20px_52px_rgba(0,0,0,0.62)] ring-1 ring-inset ring-white/[0.05] hover:border-[#9dff7a]/45 transition-colors duration-300"
                >
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9dff7a]">
                    02 · Helpful Wayfinding
                  </p>
                  <h3 className="font-valley text-[28px] font-normal text-[#fbf7ee] tracking-[-0.012em] leading-[1.12]">
                    Typo recovery &amp; zero-history escape
                  </h3>
                  <p className="font-manrope text-[14.5px] text-[#dcd3c4] leading-relaxed">
                    Levenshtein path matching guesses intended destinations (try{' '}
                    <a
                      href="/abotu"
                      onClick={(e) => {
                        e.preventDefault();
                        triggerReal404Navigation('/abotu');
                      }}
                      className="font-mono text-[#fbf7ee] underline decoration-[#ff5c61]/65 hover:decoration-[#fbf7ee] underline-offset-4"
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
                  className="group rounded-2xl border border-[#f5efe2]/14 bg-[#12090c]/82 backdrop-blur-xl p-7 space-y-3 shadow-[0_20px_52px_rgba(0,0,0,0.62)] ring-1 ring-inset ring-white/[0.05] hover:border-[#e6c79c]/45 transition-colors duration-300"
                >
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#e6c79c]">
                    03 · Haunted Multi-Visit Secret
                  </p>
                  <h3 className="font-valley text-[28px] font-normal text-[#fbf7ee] tracking-[-0.012em] leading-[1.12]">
                    Vault Channel 40.40 MHz
                  </h3>
                  <p className="font-manrope text-[14.5px] text-[#dcd3c4] leading-relaxed">
                    The night operator remembers prior detours, illuminates spectral whispers under
                    Ghost Lantern Mode, and unseals a downloadable SVG receipt on your 3rd crossing.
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
            className="relative z-10 flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-10 sm:py-14 space-y-14"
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
                    <p className="font-mono text-xs text-[#ff5c61] tracking-[0.06em]">
                      Relay Archive · HTTP 200 · World: Haunted
                    </p>
                    <h1 className="font-valley text-4xl sm:text-5xl font-normal text-[#f5efe2] tracking-[-0.01em]">
                      Magnetic Tape Logs &amp; 404 Verification
                    </h1>
                    <p className="font-manrope text-sm sm:text-base text-[#d2c5b2] leading-relaxed">
                      Every missing URL is hashed deterministically to a haunted 1974 trunk code
                      and resonant frequency between 38.20 and 47.80 MHz. Verify the true server
                      status directly in your terminal or browser DevTools.
                    </p>
                  </motion.div>

                  <motion.div
                    custom={1}
                    variants={CASCADE_ITEM}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true, amount: 0.12 }}
                    className="relative overflow-hidden rounded-2xl border border-[#f5efe2]/14 bg-[#12090c]/82 backdrop-blur-xl p-6 space-y-3 shadow-[0_20px_52px_rgba(0,0,0,0.62)]"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#ff5c61]/55 to-transparent"
                    />
                    <div className="flex items-center gap-2 font-mono text-xs text-[#9dff7a]">
                      <Terminal className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Terminal HTTP 404 Verification</span>
                    </div>
                    <pre className="overflow-x-auto rounded-xl bg-[#0a0507] border border-[#f5efe2]/10 p-4 font-mono text-xs text-[#f5efe2] leading-relaxed">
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
                  className="lg:col-span-5 rounded-2xl border border-[#f5efe2]/14 bg-[#12090c]/82 backdrop-blur-xl overflow-hidden shadow-[0_20px_52px_rgba(0,0,0,0.62)]"
                >
                  {!archiveImgError ? (
                    <img
                      src={archiveTapeImg}
                      alt="Vintage aluminum magnetic tape reel resting beside brass toggle switches and a warm glowing vacuum tube"
                      referrerPolicy="no-referrer"
                      onError={() => setArchiveImgError(true)}
                      className="w-full aspect-[4/3] object-cover"
                    />
                  ) : (
                    <div className="aspect-[4/3] flex items-center justify-center bg-[#12090c] p-6">
                      <Radio className="w-8 h-8 text-[#ff5c61]" aria-hidden="true" />
                    </div>
                  )}
                  <div className="p-5 space-y-2 border-t border-[#f5efe2]/10">
                    <p className="font-mono text-xs text-[#ff5c61]">REEL 10/72 · MASTER LOOP</p>
                    <p className="font-manrope text-sm text-[#d2c5b2]">
                      Offline service worker active at <code className="font-mono text-[#9dff7a]">/sw.js</code> so
                      the haunted 404 switchboard and all four arcade games stay reachable offline.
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
                    <p className="font-mono text-xs text-[#9dff7a] tracking-[0.06em]">
                      Station Directory · HTTP 200 · World: Haunted
                    </p>
                    <h1 className="font-valley text-4xl sm:text-5xl font-normal text-[#f5efe2] tracking-[-0.01em]">
                      Live Cable Map &amp; Haunted Test Frequencies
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
                      className="w-full rounded-xl border border-[#f5efe2]/16 bg-[#12090c]/88 pl-9 pr-3 py-2.5 text-sm text-[#f5efe2] placeholder:text-[#7e7060] focus:border-[#e6c79c]/70 focus:outline-none"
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
                      className="rounded-2xl border border-[#f5efe2]/14 bg-[#12090c]/82 backdrop-blur-xl p-5 shadow-[0_14px_34px_rgba(0,0,0,0.52)] hover:border-[#9dff7a]/55 transition-colors duration-300 flex items-start justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="font-mono text-xs uppercase tracking-[0.12em] font-semibold text-[#9dff7a]">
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
                  className="relative overflow-hidden rounded-2xl border border-[#ff5c61]/22 bg-[#12090c]/84 backdrop-blur-xl p-6 space-y-4 shadow-[0_20px_52px_rgba(0,0,0,0.62)]"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#ff5c61]/55 to-transparent"
                  />
                  <h2 className="font-valley text-2xl font-normal text-[#f5efe2]">
                    Direct 404 Route Tests (Haunted Carrier-Drop Navigation)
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
                        onClick={(e) => {
                          e.preventDefault();
                          triggerReal404Navigation(item.path);
                        }}
                        className="rounded-xl border border-[#f5efe2]/12 bg-[#0a0507]/88 p-3.5 hover:border-[#ff5c61]/65 transition-colors duration-300 space-y-1"
                      >
                        <p className="font-mono text-xs text-[#ff5c61]">{item.path}</p>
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
                  <p className="font-mono text-xs text-[#ff5c61] tracking-[0.06em]">
                    Credits &amp; Disclosure · HTTP 200 · World: Haunted
                  </p>
                  <h1 className="font-valley text-4xl sm:text-5xl font-normal text-[#f5efe2] tracking-[-0.01em]">
                    About Meridian 404
                  </h1>
                  <p className="font-manrope text-base text-[#d2c5b2] leading-relaxed">
                    Built for the haX.baby 404 Hackathon under World: Haunted (The Last
                    Transmission). Missing routes descend through a 1974 sub-Atlantic cable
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
                  className="relative overflow-hidden rounded-2xl border border-[#f5efe2]/14 bg-[#12090c]/82 backdrop-blur-xl p-6 space-y-4 shadow-[0_20px_52px_rgba(0,0,0,0.62)]"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#ff5c61]/55 to-transparent"
                  />
                  <div className="flex items-center gap-2 font-mono text-xs text-[#9dff7a]">
                    <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Open-Source Stack &amp; AI Disclosure (Gate 04)</span>
                  </div>
                  <ul className="space-y-2.5 font-manrope text-sm text-[#cbbda8] leading-relaxed">
                    <li>
                      <strong className="text-[#f5efe2]">Team Rocket:</strong> Akash Samanta, Sayan
                      Das, and Dipanwita Maity.
                    </li>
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
          className={`relative z-20 border-t border-[#ff5c61]/18 ${
            isLobby ? 'bg-[#090406]/78 backdrop-blur-md' : 'bg-[#090406]/95'
          }`}
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8 py-6 space-y-3 text-xs font-manrope text-[#9c9486]">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <span>Meridian 404 · World 04-A Haunted Entry</span>
              <div className="flex flex-wrap items-center gap-5">
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/');
                  }}
                  className="hover:text-[#f5efe2] transition-colors"
                >
                  Lobby
                </a>
                <a
                  href="/archive"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/archive');
                  }}
                  className="hover:text-[#f5efe2] transition-colors"
                >
                  Archive
                </a>
                <a
                  href="/map"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/map');
                  }}
                  className="hover:text-[#f5efe2] transition-colors"
                >
                  Directory
                </a>
                <a
                  href="/about"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/about');
                  }}
                  className="hover:text-[#f5efe2] transition-colors"
                >
                  Credits
                </a>
              </div>
            </div>
            <div className="pt-3 border-t border-[#f5efe2]/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[#ff5c61]">Crafted by Team Rocket</span>
              <span className="text-[#d2c5b2]">
                Akash Samanta · Sayan Das · Dipanwita Maity
              </span>
            </div>
          </div>
        </motion.footer>
      </div>
    </MotionConfig>
  );
};
