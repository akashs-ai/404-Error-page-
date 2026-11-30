import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Flame,
  Gamepad2,
  Home,
  Radio,
  Search,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioEngine } from '../lib/audioEngine';
import { LangCode, TRANSLATIONS } from '../lib/i18n';
import {
  buildSignalProfile,
  downloadSignalReceiptSVG,
  getHauntedVisitStage,
  KNOWN_ROUTES,
  markSecretUnlocked,
  recordLostVisit,
  suggestRoutes,
  VisitHistory,
} from '../lib/signalEngine';
import { HauntedAtmosphereLayer } from './HauntedAtmosphereLayer';
import { HauntedMistCursor } from './HauntedMistCursor';
import {
  HauntedEntryReveal,
  HauntedExitCurtain,
  HauntedTransitionState,
  writeTransitionHandoff,
} from './HauntedTransitionCurtain';
import { OfflineArcadeDeck } from './OfflineArcadeDeck';
import { OscilloscopeCanvas } from './OscilloscopeCanvas';
import { ParticleField3D } from './ParticleField3D';
import { SlowMarquee } from './SlowMarquee';

interface GuestbookEntry {
  id: string;
  callsign: string;
  brokenPath: string;
  note: string;
  frequency: string;
  createdAt: string;
  echoes?: number;
}

interface PhantomTrace {
  path: string;
  frequency: number;
  seenAt: string;
}

interface QueuedGuestbookNote {
  callsign: string;
  brokenPath: string;
  note: string;
  frequency: string;
}

interface NotFoundExperienceProps {
  brokenPath: string;
  isOnline: boolean;
}

const SECRET_FREQ = 40.4;
const GUESTBOOK_CACHE_KEY = 'meridian404_cached_guestbook_v1';
const PHANTOM_CACHE_KEY = 'meridian404_phantom_traces_v1';
const OUTBOX_STORAGE_KEY = 'meridian404_guestbook_outbox_v1';

const LUXURY_EASE = [0.16, 1, 0.3, 1] as const;

const CARD_SURFACE =
  'relative overflow-hidden rounded-2xl border border-[#faf5ec]/12 bg-[#12090c]/82 backdrop-blur-xl shadow-[0_24px_64px_rgba(0,0,0,0.68)] ring-1 ring-inset ring-white/[0.04] transition-colors duration-300 hover:border-[#ff5c61]/30';

const SECTION_REVEAL = {
  initial: { opacity: 0, y: 36 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.1 },
  transition: { duration: 0.75, ease: LUXURY_EASE },
};

export const NotFoundExperience: React.FC<NotFoundExperienceProps> = ({ brokenPath, isOnline }) => {
  const [lang, setLang] = useState<LangCode>('en');
  const t = TRANSLATIONS[lang];

  const profile = useMemo(() => buildSignalProfile(brokenPath), [brokenPath]);
  const suggestions = useMemo(() => suggestRoutes(brokenPath), [brokenPath]);

  const [frequency, setFrequency] = useState<number>(() => {
    return profile.targetFreq > 43 ? 39.4 : 45.2;
  });

  const [audioOn, setAudioOn] = useState<boolean>(false);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const [reduceMotion, setReduceMotion] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  });

  const [routeSearch, setRouteSearch] = useState('');
  const [forceDecoded, setForceDecoded] = useState(false);
  const [visitHistory, setVisitHistory] = useState<VisitHistory | null>(null);
  const [morseTaps, setMorseTaps] = useState(0);
  const [morsePulse, setMorsePulse] = useState(0);
  const [particlePulse, setParticlePulse] = useState(0);
  const [shapeOverride, setShapeOverride] = useState<number | null>(null);
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [sweepActive, setSweepActive] = useState(false);
  const [lanternOn, setLanternOn] = useState(false);
  const [copiedCard, setCopiedCard] = useState(false);
  const [exitTransition, setExitTransition] = useState<HauntedTransitionState | null>(null);

  // Guestbook & live server phantom traces state
  const [entries, setEntries] = useState<GuestbookEntry[]>([]);
  const [recentLostPaths, setRecentLostPaths] = useState<PhantomTrace[]>([]);
  const [echoedIds, setEchoedIds] = useState<Record<string, boolean>>({});
  const [loadingGuestbook, setLoadingGuestbook] = useState(true);
  const [callsign, setCallsign] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [guestbookFeedback, setGuestbookFeedback] = useState<string | null>(null);

  const wasLockedRef = useRef(false);
  const lanternOverlayRef = useRef<HTMLDivElement | null>(null);
  const arcadePlayingRef = useRef(false);
  const handleArcadePlayChange = useCallback((playing: boolean) => {
    arcadePlayingRef.current = playing;
  }, []);

  const distToTarget = Math.abs(frequency - profile.targetFreq);
  const distToSecret = Math.abs(frequency - SECRET_FREQ);
  const isSecretChannel = distToSecret <= 0.1;
  const isLocked = distToTarget <= 0.15;
  const clarity = useMemo(() => {
    const bestDist = Math.min(distToTarget, isSecretChannel ? distToSecret : 99);
    return Math.max(0.06, Math.min(1, 1 - bestDist / 2.2));
  }, [distToTarget, distToSecret, isSecretChannel]);

  const transcriptDecoded = isLocked || forceDecoded;

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const history = recordLostVisit(profile.path, profile.targetFreq);
    setVisitHistory(history);
    if (history.secretUnlocked) {
      setVaultUnlocked(true);
    }
  }, [profile.path, profile.targetFreq]);

  const hauntedStage = useMemo(
    () => (visitHistory ? getHauntedVisitStage(visitHistory, profile.path) : null),
    [visitHistory, profile.path]
  );

  useEffect(() => {
    let mounted = true;
    try {
      const cached = window.localStorage.getItem(GUESTBOOK_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as GuestbookEntry[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setEntries(parsed);
        }
      }
      const cachedTraces = window.localStorage.getItem(PHANTOM_CACHE_KEY);
      if (cachedTraces) {
        const parsedTraces = JSON.parse(cachedTraces) as PhantomTrace[];
        if (Array.isArray(parsedTraces) && parsedTraces.length > 0) {
          setRecentLostPaths(parsedTraces);
        }
      }
    } catch {
      // Ignore storage read errors
    }

    fetch('/api/guestbook')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed'))))
      .then((data) => {
        if (!mounted) return;
        if (Array.isArray(data.entries)) {
          setEntries(data.entries);
          try {
            window.localStorage.setItem(GUESTBOOK_CACHE_KEY, JSON.stringify(data.entries));
          } catch {
            // Ignore storage write errors
          }
        }
        if (Array.isArray(data.recentLostPaths)) {
          setRecentLostPaths(data.recentLostPaths);
          try {
            window.localStorage.setItem(PHANTOM_CACHE_KEY, JSON.stringify(data.recentLostPaths));
          } catch {
            // Ignore storage write errors
          }
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (mounted) setLoadingGuestbook(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Automatically flush any offline-queued guestbook notes once connectivity returns
  useEffect(() => {
    if (!isOnline) return;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(OUTBOX_STORAGE_KEY);
    } catch {
      return;
    }
    if (!raw) return;

    let queued: QueuedGuestbookNote[] = [];
    try {
      const parsed = JSON.parse(raw) as QueuedGuestbookNote[];
      if (Array.isArray(parsed)) queued = parsed;
    } catch {
      return;
    }
    if (queued.length === 0) return;

    let cancelled = false;
    (async () => {
      let latestEntries: GuestbookEntry[] | null = null;
      const remaining: QueuedGuestbookNote[] = [];

      for (const item of queued) {
        try {
          const res = await fetch('/api/guestbook', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(item),
          });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.entries)) {
              latestEntries = data.entries;
            }
          } else {
            remaining.push(item);
          }
        } catch {
          remaining.push(item);
        }
      }

      if (cancelled) return;
      try {
        if (remaining.length === 0) {
          window.localStorage.removeItem(OUTBOX_STORAGE_KEY);
        } else {
          window.localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(remaining));
        }
      } catch {
        // Ignore storage write errors
      }

      if (latestEntries) {
        setEntries(latestEntries);
        try {
          window.localStorage.setItem(GUESTBOOK_CACHE_KEY, JSON.stringify(latestEntries));
        } catch {
          // Ignore storage write errors
        }
        setGuestbookFeedback('Queued offline note synced onto the station logbook.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  useEffect(() => {
    audioEngine.updateClarity(clarity, frequency);
    if ((isLocked || isSecretChannel) && !wasLockedRef.current) {
      wasLockedRef.current = true;
      audioEngine.playLockChime();
      setParticlePulse((p) => p + 1);
    } else if (!isLocked && !isSecretChannel) {
      wasLockedRef.current = false;
    }
  }, [clarity, frequency, isLocked, isSecretChannel]);

  useEffect(() => {
    if (isSecretChannel && !vaultUnlocked) {
      setVaultUnlocked(true);
      const updated = markSecretUnlocked();
      if (updated) setVisitHistory(updated);
    }
  }, [isSecretChannel, vaultUnlocked]);

  useEffect(() => {
    return () => {
      audioEngine.disable();
    };
  }, []);

  useEffect(() => {
    if (!sweepActive) return;
    if (reduceMotion) {
      setFrequency(profile.targetFreq);
      setSweepActive(false);
      return;
    }
    const timer = window.setInterval(() => {
      setFrequency((prev) => {
        const diff = profile.targetFreq - prev;
        if (Math.abs(diff) <= 0.08) {
          setSweepActive(false);
          return profile.targetFreq;
        }
        const step = Math.sign(diff) * Math.max(0.05, Math.abs(diff) * 0.16);
        return Math.round((prev + step) * 20) / 20;
      });
    }, 35);
    return () => window.clearInterval(timer);
  }, [sweepActive, profile.targetFreq, reduceMotion]);

  const handleToggleAudio = () => {
    const next = audioEngine.toggle();
    setAudioOn(next);
  };

  const handleStepFreq = useCallback((delta: number) => {
    setSweepActive(false);
    setFrequency((prev) => {
      return Math.max(38.0, Math.min(48.0, Math.round((prev + delta) * 20) / 20));
    });
  }, []);

  const handleMorseTap = useCallback(() => {
    audioEngine.playMorsePip(110);
    setMorsePulse((p) => p + 1);
    setParticlePulse((p) => p + 1);
    setMorseTaps((prev) => {
      const next = prev + 1;
      if (next >= 3) {
        setVaultUnlocked(true);
        const updated = markSecretUnlocked();
        if (updated) setVisitHistory(updated);
      }
      return next;
    });
  }, []);

  // Lightweight zero-rerender pointer tracking for Ghost Lantern spotlight
  useEffect(() => {
    if (!lanternOn || reduceMotion) return;
    const onPointerMove = (e: PointerEvent) => {
      if (!lanternOverlayRef.current) return;
      lanternOverlayRef.current.style.background = `radial-gradient(360px circle at ${e.clientX}px ${e.clientY}px, rgba(230, 199, 156, 0.14) 0%, rgba(229, 141, 99, 0.05) 38%, rgba(9, 9, 12, 0.36) 76%, rgba(5, 5, 7, 0.56) 100%)`;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [lanternOn, reduceMotion]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (arcadePlayingRef.current) return;
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;
      if (isInput) return;

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        const next = audioEngine.toggle();
        setAudioOn(next);
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        setLanternOn((prev) => !prev);
        audioEngine.playRelayClick();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        handleMorseTap();
      } else if (e.key === '[' || e.key === 'j') {
        e.preventDefault();
        handleStepFreq(-0.05);
      } else if (e.key === ']' || e.key === 'k') {
        e.preventDefault();
        handleStepFreq(0.05);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMorseTap, handleStepFreq]);

  const handleCopySignalCard = useCallback(() => {
    const slip = [
      'MERIDIAN RELAY 404 · HAUNTED SIGNAL RECEIPT',
      `Intercepted Route: ${profile.path}`,
      `Resonant Channel: ${profile.targetFreq.toFixed(2)} MHz · ${profile.trunkCode}`,
      `Sector: ${profile.sectorName}`,
      `Crossing: #${visitHistory?.count || 1} · Vault 40.40 MHz Unlocked`,
      `"${profile.operatorQuote}"`,
    ].join('\n');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(slip)
        .then(() => {
          setCopiedCard(true);
          window.setTimeout(() => setCopiedCard(false), 2400);
        })
        .catch(() => undefined);
    }
  }, [profile, visitHistory]);

  const handleEchoEntry = useCallback(
    async (entryId: string) => {
      if (echoedIds[entryId] || entryId.startsWith('offline-')) return;
      setEchoedIds((prev) => ({ ...prev, [entryId]: true }));
      audioEngine.playRelayClick();

      // Optimistic count bump
      setEntries((prev) =>
        prev.map((item) =>
          item.id === entryId ? { ...item, echoes: (item.echoes ?? 0) + 1 } : item
        )
      );

      if (!isOnline) return;
      try {
        const res = await fetch(`/api/guestbook/${encodeURIComponent(entryId)}/echo`, {
          method: 'POST',
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.entries)) {
            setEntries(data.entries);
            try {
              window.localStorage.setItem(GUESTBOOK_CACHE_KEY, JSON.stringify(data.entries));
            } catch {
              // Ignore storage write errors
            }
          }
        }
      } catch {
        // Keep optimistic state if network flakes
      }
    },
    [echoedIds, isOnline]
  );

  const triggerSurfaceReturn = useCallback(
    (targetPath = '/', e?: React.MouseEvent<HTMLAnchorElement>) => {
      if (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
          return;
        }
        e.preventDefault();
      }
      const next: HauntedTransitionState = {
        mode: 'to-surface',
        targetPath,
      };
      writeTransitionHandoff(next);
      if (reduceMotion) {
        window.location.href = targetPath;
        return;
      }
      setExitTransition(next);
      window.setTimeout(() => {
        window.location.href = targetPath;
      }, 440);
    },
    [reduceMotion]
  );

  const handleGoBack = () => {
    if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) {
      window.history.back();
    } else {
      triggerSurfaceReturn('/');
    }
  };

  const filteredRoutes = useMemo(() => {
    const q = routeSearch.trim().toLowerCase();
    if (!q) return KNOWN_ROUTES;
    return KNOWN_ROUTES.filter(
      (r) =>
        r.path.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q)
    );
  }, [routeSearch]);

  const queueOfflineNote = (payload: QueuedGuestbookNote) => {
    try {
      const existingRaw = window.localStorage.getItem(OUTBOX_STORAGE_KEY);
      const existing = existingRaw ? (JSON.parse(existingRaw) as QueuedGuestbookNote[]) : [];
      const nextQueue = [...(Array.isArray(existing) ? existing : []), payload].slice(-10);
      window.localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(nextQueue));
    } catch {
      // Ignore storage errors
    }
    const localEntry: GuestbookEntry = {
      id: `offline-${Date.now()}`,
      callsign: `${payload.callsign} (Queued Offline)`,
      brokenPath: payload.brokenPath,
      note: payload.note,
      frequency: payload.frequency,
      createdAt: new Date().toISOString(),
    };
    setEntries((prev) => [localEntry, ...prev].slice(0, 30));
    setNote('');
    setGuestbookFeedback(
      'Saved locally — will stamp onto the server logbook automatically when back online.'
    );
  };

  const handleGuestbookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    setSubmitting(true);
    setGuestbookFeedback(null);

    const payload: QueuedGuestbookNote = {
      callsign: callsign.trim() || 'Anonymous Listener',
      brokenPath: profile.path,
      note: note.trim(),
      frequency: `${frequency.toFixed(2)} MHz`,
    };

    if (!isOnline) {
      queueOfflineNote(payload);
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch('/api/guestbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setGuestbookFeedback(data.error || 'Could not record entry.');
      } else {
        if (Array.isArray(data.entries)) {
          setEntries(data.entries);
          try {
            window.localStorage.setItem(GUESTBOOK_CACHE_KEY, JSON.stringify(data.entries));
          } catch {
            // Ignore storage write errors
          }
        }
        setNote('');
        setGuestbookFeedback('Entry stamped onto the station log.');
      }
    } catch {
      queueOfflineNote(payload);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <div className="relative min-h-screen bg-[#0a0507] text-[#faf5ec] font-manrope flex flex-col">
        <a
          href="#main-404-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[#faf5ec] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#0c0b0e] focus:shadow-lg"
        >
          Skip to main content
        </a>

        {/* World: Haunted Blackout Cabinet Atmosphere (Mist, Scanlines & Vignette) */}
        <HauntedAtmosphereLayer variant="error" reduceMotion={reduceMotion} />

        {/* Paired Arrival & Return Haunted Carrier Transition Curtains */}
        <HauntedEntryReveal mode="404" reduceMotion={reduceMotion} />
        <HauntedExitCurtain transition={exitTransition} reduceMotion={reduceMotion} />

        {/* Optional Ghost Lantern Atmospheric Beam (World: Haunted) */}
        {lanternOn && !reduceMotion && (
          <div
            ref={lanternOverlayRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[25] transition-opacity duration-300"
            style={{
              background:
                'radial-gradient(360px circle at 50% 40%, rgba(255, 92, 97, 0.14) 0%, rgba(230, 199, 156, 0.06) 38%, rgba(10, 5, 7, 0.36) 76%, rgba(5, 3, 4, 0.6) 100%)',
            }}
          />
        )}

        {/* 60,000-Particle Morphing WebGL Sculptures + Twinkling Grain Shader */}
        <ParticleField3D
          clarity={clarity}
          isLocked={isLocked}
          isSecretChannel={isSecretChannel}
          reduceMotion={reduceMotion}
          pulseSignal={particlePulse}
          shapeOverride={shapeOverride}
        />

        {/* Haunted Spectral Mist Cursor Trail (Desktop fine pointer) */}
        <HauntedMistCursor enabled={!reduceMotion} variant="error" />

        {/* Frosted Haunted Blackout Sticky Top Escape & Utility Bar */}
        <header
          className={`sticky top-0 z-30 backdrop-blur-md border-b transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isScrolled
              ? 'bg-[#0a0507]/86 border-[#ff5c61]/22 shadow-[0_12px_36px_rgba(0,0,0,0.62)]'
              : 'bg-[#0a0507]/56 border-transparent shadow-none'
          }`}
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Radio className="w-4 h-4 text-[#ff5c61] shrink-0" aria-hidden="true" />
              <a
                href="/"
                onClick={(e) => triggerSurfaceReturn('/', e)}
                data-cursor="220"
                className="font-manrope text-base sm:text-lg font-medium tracking-[-0.02em] text-[#faf5ec] hover:opacity-80 transition-opacity whitespace-nowrap"
              >
                {t.stationName}
              </a>
              <span aria-hidden="true" className="text-[#faf5ec]/20 hidden sm:inline">
                ·
              </span>
              <span className="font-mono text-xs text-[#ff5c61] whitespace-nowrap hidden sm:inline tabular-nums">
                {t.statusTag}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Language selection"
                className="flex items-center rounded-lg border border-[#faf5ec]/12 bg-[#12090c]/82 p-0.5"
              >
                {(['en', 'hi', 'ja'] as LangCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    data-cursor="60"
                    onClick={() => {
                      setLang(code);
                      audioEngine.playRelayClick();
                    }}
                    aria-pressed={lang === code}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                      lang === code
                        ? 'bg-[#faf5ec] text-[#0c0b0e]'
                        : 'text-[#b8afa2] hover:text-[#faf5ec]'
                    }`}
                  >
                    {TRANSLATIONS[code].label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                data-cursor="80"
                onClick={handleToggleAudio}
                aria-pressed={audioOn}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  audioOn
                    ? 'border-[#9dff7a]/55 bg-[#121d12]/90 text-[#faf5ec]'
                    : 'border-[#faf5ec]/12 bg-[#12090c]/82 text-[#c8bfb0] hover:border-[#faf5ec]/25 hover:text-[#faf5ec]'
                }`}
              >
                {audioOn ? (
                  <Volume2 className="w-3.5 h-3.5 shrink-0 text-[#9dff7a]" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{audioOn ? t.audioActive : t.audioMuted}</span>
              </button>

              <button
                type="button"
                data-cursor="80"
                onClick={() => {
                  setLanternOn((prev) => !prev);
                  audioEngine.playRelayClick();
                }}
                aria-pressed={lanternOn}
                title="Toggle Ghost Lantern to illuminate hidden spectral operator notes (Shortcut: L)"
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  lanternOn
                    ? 'border-[#ff5c61]/65 bg-[#241015]/90 text-[#faf5ec]'
                    : 'border-[#faf5ec]/12 bg-[#12090c]/82 text-[#c8bfb0] hover:border-[#faf5ec]/25 hover:text-[#faf5ec]'
                }`}
              >
                <Flame
                  className={`w-3.5 h-3.5 shrink-0 ${lanternOn ? 'text-[#ff5c61]' : ''}`}
                  aria-hidden="true"
                />
                <span>{lanternOn ? 'Lantern On' : 'Lantern'}</span>
              </button>

              <button
                type="button"
                data-cursor="80"
                onClick={() => setReduceMotion((r) => !r)}
                aria-pressed={reduceMotion}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  reduceMotion
                    ? 'border-[#e6c79c]/50 bg-[#1f1713]/90 text-[#faf5ec]'
                    : 'border-[#faf5ec]/12 bg-[#12090c]/82 text-[#c8bfb0] hover:border-[#faf5ec]/25 hover:text-[#faf5ec]'
                }`}
              >
                {reduceMotion ? t.calmOn : t.calmOff}
              </button>

              <a
                href="/"
                onClick={(e) => triggerSurfaceReturn('/', e)}
                data-cursor="110"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-full bg-[#faf5ec] text-[#0c0b0e] hover:bg-[#e6c79c] transition-colors duration-200 whitespace-nowrap shrink-0 shadow-[0_4px_18px_rgba(250,245,236,0.14)]"
              >
                <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.returnHome}</span>
              </a>
            </div>
          </div>

          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-[#ff5c61]/45 to-transparent transition-opacity duration-500 ${
              isScrolled ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </header>

        {!isOnline && (
          <div
            role="status"
            className="relative z-20 border-b border-[#e58d63]/25 bg-[#1b120e]/90 backdrop-blur-md px-4 py-2 text-center text-xs font-mono text-[#e58d63] flex flex-wrap items-center justify-center gap-3"
          >
            <span>{t.offlineBanner}</span>
            <a
              href="#offline-arcade"
              className="text-[#faf5ec] underline underline-offset-4 decoration-[#e6c79c]/60 hover:text-[#e6c79c]"
            >
              Play Offline Games
            </a>
          </div>
        )}

        <main id="main-404-content" className="relative z-10 flex-1">
          {/* CHAPTER 1: Open Upper Stage for 3D Beacon Sculpture + Animated Editorial Hero */}
          <section
            aria-labelledby="lost-route-heading"
            className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 pb-16 min-h-[88vh] flex flex-col justify-between"
          >
            {/* Top Coordinate Strip + 3D Form Control */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: LUXURY_EASE }}
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <p className="font-mono text-xs text-[#e6c79c]/90 tabular-nums tracking-[0.04em]">
                {t.statusTag} · {profile.trunkCode} · {profile.sectorName}
              </p>

              <div
                role="group"
                aria-label="3D Particle Sculpture Mode"
                className="flex items-center gap-1 rounded-xl border border-[#faf5ec]/12 bg-[#111014]/75 backdrop-blur-md p-1 text-[11px] font-mono"
              >
                {[
                  { label: 'Scroll Morph', val: null },
                  { label: 'Beacon', val: 0 },
                  { label: 'Dome', val: 0.5 },
                  { label: 'Column', val: 1 },
                ].map((opt) => {
                  const active = shapeOverride === opt.val;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      data-cursor="60"
                      onClick={() => {
                        setShapeOverride(opt.val);
                        setParticlePulse((p) => p + 1);
                      }}
                      className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#e6c79c] text-[#0c0b0e] font-semibold'
                          : 'text-[#b8afa2] hover:text-[#faf5ec]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </motion.div>

            {/* Unobstructed Open Viewport Stage for the 3D Pavilion Beacon */}
            <div className="h-[24vh] sm:h-[34vh] pointer-events-none" aria-hidden="true" />

            {/* Grounded Lower Hero Block with Split-Word Masked Typography Reveal */}
            <div className="space-y-8 pt-7 border-t border-[#faf5ec]/10">
              <div className="space-y-4">
                <div
                  aria-hidden="true"
                  className="font-valley font-normal leading-[0.9] tracking-[-0.02em] text-[clamp(3.25rem,10vw,7.25rem)] text-[#faf5ec] select-none flex flex-wrap items-baseline gap-x-4 sm:gap-x-6"
                >
                  <span className="overflow-hidden inline-block pb-1">
                    <motion.span
                      initial={{ y: '105%', opacity: 0 }}
                      animate={{ y: '0%', opacity: 1 }}
                      transition={{ duration: 0.85, delay: 0.04, ease: LUXURY_EASE }}
                      className="inline-block"
                    >
                      Signal
                    </motion.span>
                  </span>
                  <span className="overflow-hidden inline-block pb-1">
                    <motion.span
                      initial={{ y: '105%', opacity: 0 }}
                      animate={{ y: '0%', opacity: 1 }}
                      transition={{ duration: 0.88, delay: 0.14, ease: LUXURY_EASE }}
                      className={`inline-block tabular-nums ${
                        reduceMotion ? 'text-[#ff5c61]' : 'text-luxury-shimmer haunted-flicker'
                      }`}
                    >
                      404
                    </motion.span>
                  </span>
                  <span className="overflow-hidden inline-block pb-1">
                    <motion.span
                      initial={{ y: '105%', opacity: 0 }}
                      animate={{ y: '0%', opacity: 1 }}
                      transition={{ duration: 0.9, delay: 0.24, ease: LUXURY_EASE }}
                      className="inline-block text-outline-accent"
                    >
                      Lost
                    </motion.span>
                  </span>
                </div>

                <motion.h1
                  id="lost-route-heading"
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.72, delay: 0.28, ease: LUXURY_EASE }}
                  className="font-valley text-2xl sm:text-3xl lg:text-[34px] font-normal tracking-[-0.01em] text-[#faf5ec] leading-snug max-w-3xl"
                >
                  {t.headlinePrefix}{' '}
                  <code className="font-mono text-[0.78em] text-[#ff5c61] bg-[#ff5c61]/[0.08] border border-[#ff5c61]/30 rounded-md px-2 py-0.5 break-all">
                    {profile.path}
                  </code>{' '}
                  {t.headlineSuffix}
                </motion.h1>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left: Human Explanation, Escape Actions, and Visit Memory */}
                <motion.div
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.75, delay: 0.36, ease: LUXURY_EASE }}
                  className="lg:col-span-6 space-y-6"
                >
                  <p className="text-[15px] sm:text-base text-[#d4cbbd] leading-[1.7] max-w-xl">
                    {t.explanation}
                  </p>

                  <div className="flex flex-wrap items-center gap-3">
                    <motion.a
                      href="/"
                      onClick={(e) => triggerSurfaceReturn('/', e)}
                      data-cursor="110"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      transition={{ duration: 0.2, ease: LUXURY_EASE }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-full bg-[#faf5ec] text-[#0c0b0e] hover:bg-[#e6c79c] transition-colors duration-200 whitespace-nowrap shadow-[0_8px_24px_rgba(250,245,236,0.16)]"
                    >
                      <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.returnHome}</span>
                    </motion.a>
                    <motion.button
                      type="button"
                      data-cursor="100"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      transition={{ duration: 0.2, ease: LUXURY_EASE }}
                      onClick={handleGoBack}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-full border border-[#faf5ec]/18 bg-[#111014]/75 backdrop-blur-md text-[#faf5ec] hover:border-[#e6c79c]/60 transition-colors duration-200 whitespace-nowrap cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.goBack}</span>
                    </motion.button>
                    <motion.a
                      href="#offline-arcade"
                      data-cursor="90"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      transition={{ duration: 0.2, ease: LUXURY_EASE }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-full border border-[#e6c79c]/45 bg-[#1b1713]/85 backdrop-blur-md text-[#faf5ec] hover:border-[#faf5ec] hover:bg-[#241e18] transition-colors whitespace-nowrap"
                    >
                      <Gamepad2 className="w-4 h-4 shrink-0 text-[#e6c79c]" aria-hidden="true" />
                      <span>Play Offline Games</span>
                    </motion.a>
                    <a
                      href="#receiver-deck"
                      data-cursor="80"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-mono rounded-full border border-[#faf5ec]/12 bg-[#111014]/60 text-[#e6c79c] hover:border-[#faf5ec]/40 hover:text-[#faf5ec] transition-colors whitespace-nowrap"
                    >
                      <span>Tune Receiver</span>
                      <ArrowDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  </div>

                  {visitHistory && hauntedStage && (
                    <div className="pt-4 border-t border-[#faf5ec]/10 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <span className="text-[#ff5c61] uppercase tracking-[0.08em]">
                          {hauntedStage.chapter}
                        </span>
                        <span aria-hidden="true" className="text-[#faf5ec]/20">
                          ·
                        </span>
                        <span className="text-[#faf5ec]">{hauntedStage.headline}</span>
                      </div>
                      <p className="text-xs sm:text-[13px] text-[#b8afa2] leading-relaxed">
                        {hauntedStage.whisper}
                      </p>
                      {visitHistory.recentPaths.length > 1 && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-mono pt-0.5">
                          <span className="text-[#8e8679]">{t.priorDetoursLabel}:</span>
                          {visitHistory.recentPaths.slice(0, 4).map((item) => (
                            <button
                              key={item.path}
                              type="button"
                              onClick={() => {
                                setSweepActive(false);
                                setFrequency(item.freq);
                                audioEngine.playRelayClick();
                              }}
                              className="text-[#e6c79c] hover:text-[#faf5ec] underline decoration-[#e6c79c]/45 hover:decoration-[#faf5ec] underline-offset-4 transition-colors cursor-pointer tabular-nums"
                            >
                              {item.path} ({item.freq.toFixed(2)} MHz)
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>

                {/* Right: Blackout-Cabinet Glass Route Recovery Card */}
                <motion.div
                  initial={{ opacity: 0, y: 26 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.78, delay: 0.42, ease: LUXURY_EASE }}
                  className={`lg:col-span-6 p-6 sm:p-7 space-y-5 ${CARD_SURFACE}`}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#ff5c61]/50 to-transparent"
                  />

                  <div className="space-y-1.5">
                    <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9dff7a]">
                      Route Recovery
                    </p>
                    <h2 className="font-valley text-2xl sm:text-[26px] font-normal tracking-[-0.01em] text-[#faf5ec]">
                      {t.suggestedPatchTitle}
                    </h2>
                    {suggestions.length === 0 && (
                      <p className="text-xs text-[#b8afa2]">{t.noExactGuess}</p>
                    )}
                  </div>

                  {suggestions.length > 0 && (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {suggestions.map(({ route, reason }) => (
                        <li key={route.path}>
                          <motion.a
                            href={route.path}
                            onClick={(e) => triggerSurfaceReturn(route.path, e)}
                            data-cursor="90"
                            whileHover={{ y: -2 }}
                            transition={{ duration: 0.2, ease: LUXURY_EASE }}
                            className="group flex items-center justify-between gap-3 rounded-xl border border-[#faf5ec]/12 bg-[#0b0608]/88 px-4 py-3 hover:border-[#9dff7a]/55 transition-colors duration-200"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-semibold text-[#9dff7a]">
                                  {route.path}
                                </span>
                                <span className="text-xs text-[#faf5ec] truncate">
                                  {route.title}
                                </span>
                              </div>
                              <p className="text-xs text-[#a79e91] truncate mt-0.5">{reason}</p>
                            </div>
                            <ArrowUpRight
                              className="w-4 h-4 text-[#a79e91] group-hover:text-[#9dff7a] shrink-0 transition-colors"
                              aria-hidden="true"
                            />
                          </motion.a>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="pt-4 border-t border-[#faf5ec]/10 space-y-3">
                    <div className="relative">
                      <Search
                        className="w-4 h-4 text-[#8e8679] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="route-search"
                        type="search"
                        value={routeSearch}
                        onChange={(e) => setRouteSearch(e.target.value)}
                        placeholder={t.searchPlaceholder}
                        aria-label={t.searchPlaceholder}
                        className="w-full rounded-xl border border-[#faf5ec]/14 bg-[#0b0a0e]/90 pl-10 pr-3.5 py-2.5 text-sm text-[#faf5ec] placeholder:text-[#7e776c] focus:border-[#e6c79c]/60 focus:outline-none transition-colors"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {filteredRoutes.map((route) => (
                        <a
                          key={route.path}
                          href={route.path}
                          onClick={(e) => triggerSurfaceReturn(route.path, e)}
                          data-cursor="70"
                          className="wipe-item rounded-xl border border-[#faf5ec]/10 bg-[#0b0608]/85 px-3.5 py-2.5 text-xs block"
                        >
                          <div className="wipe-item-inner flex flex-col">
                            <span className="font-mono font-semibold text-[#faf5ec] truncate">
                              {route.path}
                            </span>
                            <span className="text-[#b8afa2] truncate mt-0.5">{route.title}</span>
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>
          </section>

          {/* Soft-Masked Editorial Marquee Band */}
          <div className="border-y border-[#ff5c61]/18 bg-[#0b0508]/88 backdrop-blur-md py-6">
            <SlowMarquee
              duration={32}
              reduceMotion={reduceMotion}
              className="text-4xl sm:text-6xl lg:text-[68px] leading-none"
              items={[
                { text: 'HTTP 404', outlined: true },
                { text: 'Carrier Lost', outlined: false },
                { text: 'Sweep the Receiver', outlined: true },
                { text: '40.40 MHz', outlined: false },
              ]}
            />
          </div>

          {/* CHAPTER 2: Sub-Band Receiver Deck & Recovered Dispatch */}
          <motion.section
            {...SECTION_REVEAL}
            id="receiver-deck"
            aria-labelledby="receiver-heading"
            className="mx-auto max-w-6xl px-4 sm:px-6 pt-16 sm:pt-24 pb-12"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left: Sub-Band Receiver Glass Console */}
              <div className={`lg:col-span-7 p-6 sm:p-8 space-y-6 ${CARD_SURFACE}`}>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#ff5c61]/48 to-transparent"
                />

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-mono text-xs text-[#9dff7a] tracking-[0.04em]">
                      {profile.sectorName} · {profile.tapeTimestamp}
                    </p>
                    <h2
                      id="receiver-heading"
                      className="font-valley text-3xl sm:text-[36px] font-normal tracking-[-0.012em] text-[#faf5ec] leading-tight"
                    >
                      {t.receiverTitle}
                    </h2>
                  </div>

                  <div className="text-right">
                    <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#faf5ec]">
                      {frequency.toFixed(2)}{' '}
                      <span className="text-xs font-normal text-[#b8afa2]">MHz</span>
                    </div>
                    <div
                      role="status"
                      aria-live="polite"
                      className={`font-mono text-xs tabular-nums mt-0.5 ${
                        isSecretChannel
                          ? 'text-[#ff5c61]'
                          : isLocked
                            ? 'text-[#9dff7a]'
                            : 'text-[#e6c79c]'
                      }`}
                    >
                      {isSecretChannel
                        ? `◆ ${t.secretChannelUnlocked}`
                        : isLocked
                          ? `● ${t.signalLocked}`
                          : `▲ ${t.signalDrifting} · ${t.targetHint} ${profile.targetFreq.toFixed(2)} MHz`}
                    </div>
                  </div>
                </div>

                <OscilloscopeCanvas
                  frequency={frequency}
                  targetFrequency={isSecretChannel ? SECRET_FREQ : profile.targetFreq}
                  clarity={clarity}
                  isLocked={isLocked}
                  isSecretChannel={isSecretChannel}
                  reduceMotion={reduceMotion}
                  morsePulse={morsePulse}
                />

                <div className="space-y-3.5">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#9b9284]">
                    <span>38.00 MHz</span>
                    <button
                      type="button"
                      data-cursor="60"
                      onClick={() => {
                        setSweepActive(false);
                        setFrequency(SECRET_FREQ);
                        audioEngine.playRelayClick();
                      }}
                      className="hover:text-[#e58d63] transition-colors cursor-pointer"
                      title="Jump to 40.40 MHz"
                    >
                      40.40
                    </button>
                    <span>43.00 MHz</span>
                    <span>48.00 MHz</span>
                  </div>

                  <label htmlFor="frequency-tuner" className="sr-only">
                    Tune receiver frequency in megahertz
                  </label>
                  <input
                    id="frequency-tuner"
                    type="range"
                    min={38}
                    max={48}
                    step={0.05}
                    value={frequency}
                    onChange={(e) => {
                      setSweepActive(false);
                      setFrequency(parseFloat(e.target.value));
                    }}
                    className="meridian-slider w-full"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-cursor="60"
                        onClick={() => handleStepFreq(-0.05)}
                        className="px-3.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-[#faf5ec]/14 bg-[#0b0a0e]/85 text-[#faf5ec] hover:border-[#e6c79c]/60 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {t.stepDown}
                      </button>
                      <button
                        type="button"
                        data-cursor="60"
                        onClick={() => handleStepFreq(0.05)}
                        className="px-3.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-[#faf5ec]/14 bg-[#0b0a0e]/85 text-[#faf5ec] hover:border-[#e6c79c]/60 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {t.stepUp}
                      </button>
                      <button
                        type="button"
                        data-cursor="90"
                        onClick={() => {
                          audioEngine.playRelayClick();
                          setSweepActive(true);
                        }}
                        className="px-4 py-2 text-xs font-semibold rounded-full bg-[#e6c79c] text-[#0c0b0e] hover:bg-[#faf5ec] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {t.autoSweep}
                      </button>
                    </div>

                    <button
                      type="button"
                      data-cursor="80"
                      onClick={handleMorseTap}
                      className="px-3.5 py-2 text-xs font-mono rounded-lg border border-[#e58d63]/35 bg-[#0b0a0e]/85 text-[#faf5ec] hover:border-[#e58d63] hover:text-[#e58d63] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.morseKeyLabel} {morseTaps > 0 && !vaultUnlocked ? `(${morseTaps}/3)` : ''}
                    </button>
                  </div>
                </div>

                <AnimatePresence>
                  {lanternOn && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.35, ease: LUXURY_EASE }}
                      className="rounded-xl border border-[#e6c79c]/28 bg-[#15120f]/90 px-4 py-3 text-xs font-mono text-[#e6c79c] leading-relaxed"
                    >
                      Spectral Margin Note · Oct 1974: &ldquo;If the copper goes quiet on{' '}
                      {profile.trunkCode}, tune straight to 40.40 MHz or strike the Morse key (S)
                      three times before the watch changes.&rdquo;
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {vaultUnlocked && (
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.45, ease: LUXURY_EASE }}
                      className="rounded-xl border border-[#ff5c61]/45 bg-[#1f0c11]/88 p-4 flex flex-col gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs font-mono text-[#ff5c61]">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.secretChannelUnlocked}</span>
                        </div>
                        <p className="text-sm text-[#faf5ec] leading-relaxed">
                          &ldquo;{profile.operatorQuote}&rdquo;
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          data-cursor="80"
                          onClick={() => downloadSignalReceiptSVG(profile, visitHistory?.count || 1)}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-full border border-[#e6c79c]/45 bg-[#0b0608] text-[#faf5ec] hover:border-[#faf5ec] transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.downloadKeepsake}</span>
                        </button>
                        <button
                          type="button"
                          data-cursor="80"
                          onClick={handleCopySignalCard}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-full border border-[#faf5ec]/18 bg-[#0b0608]/80 text-[#e6c79c] hover:border-[#e6c79c] hover:text-[#faf5ec] transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                        >
                          {copiedCard ? (
                            <Check className="w-3.5 h-3.5 shrink-0 text-[#9dff7a]" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{copiedCard ? 'Copied Signal Card' : 'Copy Signal Card'}</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Right: Recovered Operator Dispatch with Animated Decode Cascade */}
              <div className={`lg:col-span-5 p-6 sm:p-8 space-y-6 ${CARD_SURFACE}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-valley text-2xl sm:text-[28px] font-normal tracking-[-0.012em] text-[#faf5ec]">
                    {t.transcriptTitle}
                  </h3>
                  <span
                    className={`font-mono text-xs tracking-[0.08em] ${
                      transcriptDecoded ? 'text-[#9dff7a]' : 'text-[#ff5c61]'
                    }`}
                  >
                    {transcriptDecoded ? 'Decoded' : 'Scrambled'}
                  </span>
                </div>

                <AnimatePresence mode="wait">
                  {transcriptDecoded ? (
                    <motion.div
                      key="decoded"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.35 }}
                      className="space-y-3 font-mono text-xs sm:text-[13px] leading-relaxed text-[#e9e0d3] bg-[#0b0a0e]/85 border border-[#e6c79c]/22 rounded-xl p-5"
                    >
                      {profile.fragments.map((line, i) => (
                        <motion.p
                          key={i}
                          initial={{ opacity: 0, y: 10, filter: 'blur(5px)' }}
                          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                          transition={{
                            duration: 0.55,
                            delay: i * 0.12,
                            ease: LUXURY_EASE,
                          }}
                        >
                          {line}
                        </motion.p>
                      ))}
                    </motion.div>
                  ) : (
                    <motion.div
                      key="scrambled"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="space-y-4 bg-[#0b0a0e]/85 border border-[#faf5ec]/10 rounded-xl p-5"
                    >
                      <p className="text-sm text-[#c8bfb0] leading-relaxed">
                        {t.transcriptLockedHint}
                      </p>
                      <div
                        className="font-mono text-xs text-[#7c7468] select-none tracking-wider"
                        aria-hidden="true"
                      >
                        ..-. --- .-. / -.-. .- -... .-.. . / {profile.trunkCode} / ... --- ...
                      </div>
                      <button
                        type="button"
                        data-cursor="80"
                        onClick={() => setForceDecoded(true)}
                        className="px-4 py-2 text-xs font-medium rounded-full border border-[#faf5ec]/20 text-[#faf5ec] hover:border-[#e6c79c] hover:text-[#e6c79c] transition-colors cursor-pointer"
                      >
                        {t.revealTranscript}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {recentLostPaths.length > 0 && (
                  <div className="pt-4 border-t border-[#faf5ec]/10 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#ff5c61]">
                        Recent Phantom Traces
                      </p>
                      <span className="font-mono text-[11px] text-[#8e8679]">
                        Click to tune dial
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 text-xs font-mono">
                      {recentLostPaths.slice(0, 6).map((trace) => (
                        <button
                          key={trace.path}
                          type="button"
                          onClick={() => {
                            setSweepActive(false);
                            setFrequency(trace.frequency);
                            audioEngine.playRelayClick();
                          }}
                          className="text-[#e6c79c] hover:text-[#faf5ec] underline decoration-[#e6c79c]/35 hover:decoration-[#faf5ec] underline-offset-4 transition-colors cursor-pointer tabular-nums"
                        >
                          {trace.path} · {trace.frequency.toFixed(2)} MHz
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-[#faf5ec]/10 space-y-3">
                  <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#9b9284]">
                    Switchboard Diagnostics
                  </p>
                  <ul className="space-y-2.5 text-sm">
                    <li className="wipe-item rounded-xl border border-[#faf5ec]/10 bg-[#0b0608]/85 px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setParticlePulse((p) => p + 1)}
                        className="wipe-item-inner w-full flex items-center justify-between text-left cursor-pointer text-[#e6ddd0]"
                      >
                        <span>Emit Sonar Particle Pulse</span>
                        <span className="font-mono text-xs">Trigger</span>
                      </button>
                    </li>
                    <li className="wipe-item rounded-xl border border-[#faf5ec]/10 bg-[#0b0608]/85 px-4 py-3">
                      <a
                        href="/archive"
                        onClick={(e) => triggerSurfaceReturn('/archive', e)}
                        className="wipe-item-inner w-full flex items-center justify-between text-[#e6ddd0]"
                      >
                        <span>Verify HTTP 404 Curl Bench</span>
                        <span className="font-mono text-xs">/archive ↗</span>
                      </a>
                    </li>
                    <li className="wipe-item rounded-xl border border-[#faf5ec]/10 bg-[#0b0608]/85 px-4 py-3">
                      <a
                        href="/about"
                        onClick={(e) => triggerSurfaceReturn('/about', e)}
                        className="wipe-item-inner w-full flex items-center justify-between text-[#e6ddd0]"
                      >
                        <span>Open-Source &amp; AI Disclosure</span>
                        <span className="font-mono text-xs">/about ↗</span>
                      </a>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </motion.section>

          {/* OFFLINE ARCADE DECK: 4 Playable Local Switchboard Games */}
          <motion.div {...SECTION_REVEAL}>
            <OfflineArcadeDeck
              isOnline={isOnline}
              reduceMotion={reduceMotion}
              onActivePlayChange={handleArcadePlayChange}
            />
          </motion.div>

          {/* CHAPTER 3: Guestbook of the Lost + Surface Return */}
          <motion.section
            {...SECTION_REVEAL}
            aria-labelledby="guestbook-heading"
            className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 pb-20"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className={`lg:col-span-7 p-6 sm:p-8 space-y-6 ${CARD_SURFACE}`}>
                <div className="space-y-1.5">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#e6c79c]">
                    Station Logbook
                  </p>
                  <h2
                    id="guestbook-heading"
                    className="font-valley text-3xl sm:text-[34px] font-normal tracking-[-0.012em] text-[#faf5ec]"
                  >
                    {t.guestbookTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#c8bfb0] leading-relaxed">
                    {t.guestbookSubtitle}
                  </p>
                </div>

                <form onSubmit={handleGuestbookSubmit} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor="guestbook-callsign"
                        className="block text-xs text-[#b8afa2] mb-1.5"
                      >
                        {t.callsignLabel}
                      </label>
                      <input
                        id="guestbook-callsign"
                        type="text"
                        maxLength={36}
                        value={callsign}
                        onChange={(e) => setCallsign(e.target.value)}
                        placeholder="K. Vance"
                        className="w-full rounded-xl border border-[#faf5ec]/14 bg-[#0b0a0e]/90 px-3.5 py-2.5 text-sm text-[#faf5ec] placeholder:text-[#736c61] focus:border-[#e6c79c]/60 focus:outline-none transition-colors"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="guestbook-note"
                        className="block text-xs text-[#b8afa2] mb-1.5"
                      >
                        {t.noteLabel}
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="guestbook-note"
                          type="text"
                          required
                          maxLength={160}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Took a wrong turn, left a signal..."
                          className="flex-1 min-w-0 rounded-xl border border-[#faf5ec]/14 bg-[#0b0a0e]/90 px-3.5 py-2.5 text-sm text-[#faf5ec] placeholder:text-[#736c61] focus:border-[#e6c79c]/60 focus:outline-none transition-colors"
                        />
                        <button
                          type="submit"
                          data-cursor="80"
                          disabled={submitting || !note.trim()}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-full bg-[#faf5ec] text-[#0c0b0e] hover:bg-[#e6c79c] disabled:opacity-45 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{submitting ? t.submittingNote : t.submitNote}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                  {guestbookFeedback && (
                    <p role="status" className="text-xs font-mono text-[#e6c79c]">
                      {guestbookFeedback}
                    </p>
                  )}
                </form>

                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {loadingGuestbook ? (
                    <p className="text-xs font-mono text-[#9b9284]">Loading paper log...</p>
                  ) : entries.length === 0 ? (
                    <p className="text-xs font-mono text-[#9b9284]">No entries logged yet.</p>
                  ) : (
                    entries.slice(0, 8).map((entry) => {
                      const hasEchoed = Boolean(echoedIds[entry.id]);
                      const echoCount = entry.echoes ?? 0;
                      return (
                        <article
                          key={entry.id}
                          className="rounded-xl border border-[#faf5ec]/10 bg-[#0b0a0e]/80 px-4 py-3 space-y-2 hover:border-[#faf5ec]/18 transition-colors"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#9b9284]">
                            <span className="text-[#faf5ec] font-medium">{entry.callsign}</span>
                            <span className="tabular-nums text-[#e6c79c]/80">
                              {entry.brokenPath} · {entry.frequency}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-[#d4cbbd] leading-relaxed">
                            {entry.note}
                          </p>
                          <div className="flex items-center justify-between pt-0.5">
                            <span className="font-mono text-[10px] text-[#7c7468]">
                              {entry.id.startsWith('offline-')
                                ? 'Queued for sync'
                                : 'Persisted in station log'}
                            </span>
                            {!entry.id.startsWith('offline-') && (
                              <button
                                type="button"
                                onClick={() => void handleEchoEntry(entry.id)}
                                disabled={hasEchoed}
                                aria-label={`Leave a lantern echo on ${entry.callsign}'s note (${echoCount} echoes)`}
                                className={`inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                                  hasEchoed
                                    ? 'text-[#e58d63] cursor-default'
                                    : 'text-[#9b9284] hover:text-[#e6c79c]'
                                }`}
                              >
                                <Flame className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>
                                  {hasEchoed ? 'Echoed' : 'Echo'} · {echoCount}
                                </span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>

                {lanternOn && (
                  <p className="pt-2 border-t border-[#faf5ec]/10 font-mono text-xs text-[#e58d63]/90">
                    Lantern Reveal: Every echo stamped here stays warm in{' '}
                    <code className="text-[#faf5ec]">data/guestbook.json</code> for the next lost
                    traveler.
                  </p>
                )}
              </div>

              {/* Right Column stays open for the 3D Ionic Column, with refined bottom return card */}
              <div className="lg:col-span-5 flex flex-col justify-end min-h-[180px] lg:min-h-[420px]">
                <div className={`p-6 sm:p-7 space-y-4 mt-auto ${CARD_SURFACE}`}>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#ff5c61]/45 to-transparent"
                  />
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9dff7a]">
                    End of Line · Surface Return
                  </p>
                  <p className="text-sm text-[#d4cbbd] leading-relaxed">
                    Every lost visitor leaves a trace in the chamber dust. Ready to step back to the
                    working station lobby?
                  </p>
                  <a
                    href="/"
                    onClick={(e) => triggerSurfaceReturn('/', e)}
                    data-cursor="110"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-full bg-[#faf5ec] text-[#0c0b0e] hover:bg-[#e6c79c] transition-colors whitespace-nowrap shadow-[0_6px_20px_rgba(250,245,236,0.14)]"
                  >
                    <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.returnHome}</span>
                  </a>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Reverse Marquee Footer Band */}
          <div className="border-t border-[#ff5c61]/18 bg-[#090406]/92 backdrop-blur-md py-6">
            <SlowMarquee
              duration={36}
              reverse
              reduceMotion={reduceMotion}
              className="text-2xl sm:text-4xl leading-none"
              items={[
                { text: 'Recovered Trunks', outlined: false },
                { text: '40.40 MHz', outlined: true },
                { text: 'North Atlantic Relay', outlined: false },
                { text: 'True HTTP 404', outlined: true },
              ]}
            />
          </div>
        </main>

        <footer className="relative z-10 border-t border-[#faf5ec]/10 bg-[#090406]/95 backdrop-blur-md">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-3 text-xs font-manrope text-[#9c9486]">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <span>Meridian 404 · World 04-A Haunted Entry</span>
              <div className="flex flex-wrap items-center gap-5">
                <a
                  href="/"
                  onClick={(e) => triggerSurfaceReturn('/', e)}
                  className="hover:text-[#faf5ec] transition-colors"
                >
                  Lobby
                </a>
                <a
                  href="/archive"
                  onClick={(e) => triggerSurfaceReturn('/archive', e)}
                  className="hover:text-[#faf5ec] transition-colors"
                >
                  Archive
                </a>
                <a
                  href="/map"
                  onClick={(e) => triggerSurfaceReturn('/map', e)}
                  className="hover:text-[#faf5ec] transition-colors"
                >
                  Directory
                </a>
                <a
                  href="/about"
                  onClick={(e) => triggerSurfaceReturn('/about', e)}
                  className="hover:text-[#faf5ec] transition-colors"
                >
                  Credits
                </a>
              </div>
            </div>
            <div className="pt-3 border-t border-[#faf5ec]/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[#ff5c61]">Crafted by Team Rocket</span>
              <span className="text-[#d4cbbd]">
                Akash Samanta · Sayan Das · Dipanwita Maity
              </span>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
};
