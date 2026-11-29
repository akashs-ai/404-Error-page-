import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  Download,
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
  KNOWN_ROUTES,
  markSecretUnlocked,
  recordLostVisit,
  suggestRoutes,
  VisitHistory,
} from '../lib/signalEngine';
import { DifferenceCursor } from './DifferenceCursor';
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
}

interface NotFoundExperienceProps {
  brokenPath: string;
  isOnline: boolean;
}

const SECRET_FREQ = 40.4;

export const NotFoundExperience: React.FC<NotFoundExperienceProps> = ({ brokenPath, isOnline }) => {
  const [lang, setLang] = useState<LangCode>('en');
  const t = TRANSLATIONS[lang];

  const profile = useMemo(() => buildSignalProfile(brokenPath), [brokenPath]);
  const suggestions = useMemo(() => suggestRoutes(brokenPath), [brokenPath]);

  const [frequency, setFrequency] = useState<number>(() => {
    return profile.targetFreq > 43 ? 39.4 : 45.2;
  });

  const [audioOn, setAudioOn] = useState<boolean>(false);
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

  // Guestbook state
  const [entries, setEntries] = useState<GuestbookEntry[]>([]);
  const [loadingGuestbook, setLoadingGuestbook] = useState(true);
  const [callsign, setCallsign] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [guestbookFeedback, setGuestbookFeedback] = useState<string | null>(null);

  const wasLockedRef = useRef(false);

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
    const history = recordLostVisit(profile.path, profile.targetFreq);
    setVisitHistory(history);
    if (history.secretUnlocked) {
      setVaultUnlocked(true);
    }
  }, [profile.path, profile.targetFreq]);

  useEffect(() => {
    let mounted = true;
    fetch('/api/guestbook')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed'))))
      .then((data) => {
        if (mounted && Array.isArray(data.entries)) {
          setEntries(data.entries);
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;
      if (isInput) return;

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        const next = audioEngine.toggle();
        setAudioOn(next);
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

  const handleGoBack = () => {
    if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) {
      window.history.back();
    } else {
      window.location.href = '/';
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

  const handleGuestbookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    setSubmitting(true);
    setGuestbookFeedback(null);

    try {
      const res = await fetch('/api/guestbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          callsign: callsign.trim() || 'Anonymous Listener',
          brokenPath: profile.path,
          note: note.trim(),
          frequency: `${frequency.toFixed(2)} MHz`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGuestbookFeedback(data.error || 'Could not record entry.');
      } else {
        if (Array.isArray(data.entries)) {
          setEntries(data.entries);
        }
        setNote('');
        setGuestbookFeedback('Entry stamped onto the station log.');
      }
    } catch {
      setGuestbookFeedback('Station offline — logbook writes require an active connection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#120f0b] text-[#f4ece2] flex flex-col">
      {/* 60,000-Particle Morphing WebGL Sculptures + Twinkling Grain Shader */}
      <ParticleField3D
        clarity={clarity}
        isLocked={isLocked}
        isSecretChannel={isSecretChannel}
        reduceMotion={reduceMotion}
        pulseSignal={particlePulse}
        shapeOverride={shapeOverride}
      />

      {/* 16px Difference-Blend Cursor Dot (Desktop fine pointer) */}
      <DifferenceCursor enabled={!reduceMotion} />

      {/* Solid Charcoal Top Escape & Utility Bar */}
      <header className="relative z-30 border-b border-[#2b231b] bg-[#0c0a07]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Radio className="w-4 h-4 text-[#c47a52] shrink-0" aria-hidden="true" />
            <a
              href="/"
              data-cursor="220"
              className="font-display text-base sm:text-lg font-semibold uppercase tracking-wide text-[#f4ece2] whitespace-nowrap"
            >
              {t.stationName}
            </a>
            <span aria-hidden="true" className="text-[#594b3e] hidden sm:inline">
              ·
            </span>
            <span className="font-mono text-xs text-[#c47a52] whitespace-nowrap hidden sm:inline tabular-nums">
              {t.statusTag}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Language selection"
              className="flex items-center rounded-md border border-[#30271e] bg-[#120f0b] p-0.5"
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
                  className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                    lang === code
                      ? 'bg-[#f4ece2] text-[#120f0b]'
                      : 'text-[#b9a993] hover:text-[#f4ece2]'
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
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                audioOn
                  ? 'border-[#d9b892] bg-[#241d15] text-[#f4ece2]'
                  : 'border-[#30271e] bg-[#120f0b] text-[#b9a993] hover:text-[#f4ece2]'
              }`}
            >
              {audioOn ? (
                <Volume2 className="w-3.5 h-3.5 shrink-0 text-[#d9b892]" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{audioOn ? t.audioActive : t.audioMuted}</span>
            </button>

            <button
              type="button"
              data-cursor="80"
              onClick={() => setReduceMotion((r) => !r)}
              aria-pressed={reduceMotion}
              className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                reduceMotion
                  ? 'border-[#d9b892] bg-[#241d15] text-[#f4ece2]'
                  : 'border-[#30271e] bg-[#120f0b] text-[#b9a993] hover:text-[#f4ece2]'
              }`}
            >
              {reduceMotion ? t.calmOn : t.calmOff}
            </button>

            <a
              href="/"
              data-cursor="110"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md bg-[#f4ece2] text-[#120f0b] hover:bg-[#d9b892] transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.returnHome}</span>
            </a>
          </div>
        </div>
      </header>

      {!isOnline && (
        <div
          role="status"
          className="relative z-20 border-b border-[#3f2c22] bg-[#211712] px-4 py-2 text-center text-xs font-mono text-[#e09876]"
        >
          {t.offlineBanner}
        </div>
      )}

      <main className="relative z-10 flex-1">
        {/* CHAPTER 1: Open Upper Stage for 3D Beacon Sculpture + Grounded Hero Lockup Below */}
        <section
          aria-labelledby="lost-route-heading"
          className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 pb-16 min-h-[88vh] flex flex-col justify-between"
        >
          {/* Top Coordinate Strip + 3D Form Control */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-xs text-[#d9b892] tabular-nums">
              {t.statusTag} · {profile.trunkCode} · {profile.sectorName}
            </p>

            <div
              role="group"
              aria-label="3D Particle Sculpture Mode"
              className="flex items-center gap-1 rounded-md border border-[#2f261d] bg-[#18130e] p-1 text-[11px] font-mono"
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
                    className={`px-2.5 py-1 rounded transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#d9b892] text-[#120f0b] font-semibold'
                        : 'text-[#b9a993] hover:text-[#f4ece2]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unobstructed Open Viewport Stage for the 3D Pavilion Beacon */}
          <div className="h-[26vh] sm:h-[36vh] pointer-events-none" aria-hidden="true" />

          {/* Grounded Lower Hero Block (Never collides with 3D sculpture above) */}
          <div className="space-y-7 pt-6 border-t border-[#2b231b]">
            <div className="space-y-3">
              <div
                aria-hidden="true"
                className="font-display font-bold uppercase leading-[0.88] tracking-tight text-[clamp(2.75rem,9.5vw,6.75rem)] text-[#f4ece2] select-none"
              >
                SIGNAL <span className="text-outline-accent">404</span> LOST
              </div>

              <h1
                id="lost-route-heading"
                className="font-display text-2xl sm:text-3xl font-semibold uppercase tracking-wide text-[#f4ece2]"
              >
                {t.headlinePrefix}{' '}
                <code className="font-mono text-[0.82em] normal-case text-[#d9b892] break-all">
                  {profile.path}
                </code>{' '}
                {t.headlineSuffix}
              </h1>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left: Human Explanation, Escape Actions, and Visit Memory */}
              <div className="lg:col-span-6 space-y-5">
                <p className="text-sm sm:text-base text-[#d9ccb9] leading-relaxed max-w-xl">
                  {t.explanation}
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="/"
                    data-cursor="110"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#f4ece2] text-[#120f0b] hover:bg-[#d9b892] transition-colors duration-150 whitespace-nowrap"
                  >
                    <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.returnHome}</span>
                  </a>
                  <button
                    type="button"
                    data-cursor="100"
                    onClick={handleGoBack}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md border border-[#3a2f24] bg-[#18130e] text-[#f4ece2] hover:border-[#d9b892] transition-colors duration-150 whitespace-nowrap cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.goBack}</span>
                  </button>
                  <a
                    href="#receiver-deck"
                    data-cursor="80"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-mono rounded-md border border-[#3a2f24] bg-[#18130e] text-[#d9b892] hover:border-[#f4ece2] hover:text-[#f4ece2] transition-colors whitespace-nowrap"
                  >
                    <span>Tune Receiver</span>
                    <ArrowDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </div>

                {visitHistory && (
                  <div className="pt-3 border-t border-[#272019] space-y-1.5">
                    <p className="text-xs font-mono text-[#b9a993]">
                      {visitHistory.count <= 1
                        ? t.visitMemoryFirst
                        : `${t.visitMemoryRepeat} ${visitHistory.count}`}
                    </p>
                    {visitHistory.recentPaths.length > 1 && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono">
                        <span className="text-[#8e7f6d]">{t.priorDetoursLabel}:</span>
                        {visitHistory.recentPaths.slice(0, 4).map((item) => (
                          <button
                            key={item.path}
                            type="button"
                            onClick={() => {
                              setSweepActive(false);
                              setFrequency(item.freq);
                              audioEngine.playRelayClick();
                            }}
                            className="text-[#d9b892] hover:text-[#f4ece2] underline underline-offset-4 cursor-pointer tabular-nums"
                          >
                            {item.path} ({item.freq.toFixed(2)} MHz)
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right: Solid Matte Smart Route Guesser Card */}
              <div className="lg:col-span-6 rounded-lg border border-[#2f261d] bg-[#18130e] p-5 sm:p-6 space-y-4">
                <div className="space-y-1">
                  <h2 className="font-display text-lg uppercase tracking-wide font-medium text-[#f4ece2]">
                    {t.suggestedPatchTitle}
                  </h2>
                  {suggestions.length === 0 && (
                    <p className="text-xs text-[#b9a993]">{t.noExactGuess}</p>
                  )}
                </div>

                {suggestions.length > 0 && (
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {suggestions.map(({ route, reason }) => (
                      <li key={route.path}>
                        <a
                          href={route.path}
                          data-cursor="90"
                          className="group flex items-center justify-between gap-3 rounded-md border border-[#352b21] bg-[#120f0b] px-3.5 py-2.5 hover:border-[#d9b892] transition-colors duration-150"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-semibold text-[#d9b892]">
                                {route.path}
                              </span>
                              <span className="text-xs text-[#f4ece2] truncate">{route.title}</span>
                            </div>
                            <p className="text-xs text-[#b9a993] truncate">{reason}</p>
                          </div>
                          <ArrowUpRight
                            className="w-4 h-4 text-[#b9a993] group-hover:text-[#d9b892] shrink-0"
                            aria-hidden="true"
                          />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="pt-3 border-t border-[#292119] space-y-2.5">
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-[#8e7f6d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="route-search"
                      type="search"
                      value={routeSearch}
                      onChange={(e) => setRouteSearch(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      aria-label={t.searchPlaceholder}
                      className="w-full rounded-md border border-[#30271e] bg-[#120f0b] pl-9 pr-3 py-2 text-sm text-[#f4ece2] placeholder:text-[#7e7060]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {filteredRoutes.map((route) => (
                      <a
                        key={route.path}
                        href={route.path}
                        data-cursor="70"
                        className="wipe-item rounded border border-[#2d241c] bg-[#120f0b] px-3 py-2 text-xs block"
                      >
                        <div className="wipe-item-inner flex flex-col">
                          <span className="font-mono font-semibold text-[#f4ece2] truncate">
                            {route.path}
                          </span>
                          <span className="text-[#b9a993] truncate">{route.title}</span>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Infinite Alternating Outline/Solid Marquee Band */}
        <div className="border-y border-[#2b231b] bg-[#120f0b] py-5">
          <SlowMarquee
            duration={30}
            reduceMotion={reduceMotion}
            className="text-4xl sm:text-6xl lg:text-7xl leading-none"
            items={[
              { text: 'HTTP 404', outlined: true },
              { text: 'CARRIER LOST', outlined: false },
              { text: 'SWEEP THE RECEIVER', outlined: true },
              { text: '40.40 MHz', outlined: false },
            ]}
          />
        </div>

        {/* CHAPTER 2: Open Breather for Ribbed Dome + Solid Matte Sub-Band Receiver Deck */}
        <section
          id="receiver-deck"
          aria-labelledby="receiver-heading"
          className="mx-auto max-w-6xl px-4 sm:px-6 pt-16 sm:pt-28 pb-16"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Sub-Band Receiver */}
            <div className="lg:col-span-7 rounded-lg border border-[#2f261d] bg-[#18130e] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-[#8e7f6d]">
                    {profile.sectorName} · {profile.tapeTimestamp}
                  </p>
                  <h2
                    id="receiver-heading"
                    className="font-display text-2xl sm:text-3xl font-semibold uppercase tracking-wide text-[#f4ece2]"
                  >
                    {t.receiverTitle}
                  </h2>
                </div>

                <div className="text-right">
                  <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#f4ece2]">
                    {frequency.toFixed(2)}{' '}
                    <span className="text-xs font-normal text-[#b9a993]">MHz</span>
                  </div>
                  <div
                    role="status"
                    aria-live="polite"
                    className={`font-mono text-xs tabular-nums ${
                      isSecretChannel
                        ? 'text-[#e07a52]'
                        : isLocked
                          ? 'text-[#d9b892]'
                          : 'text-[#b9a993]'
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

              <div className="space-y-3">
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8e7f6d]">
                  <span>38.00 MHz</span>
                  <button
                    type="button"
                    data-cursor="60"
                    onClick={() => {
                      setSweepActive(false);
                      setFrequency(SECRET_FREQ);
                      audioEngine.playRelayClick();
                    }}
                    className="hover:text-[#e07a52] transition-colors cursor-pointer"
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

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-cursor="60"
                      onClick={() => handleStepFreq(-0.05)}
                      className="px-3 py-2 text-xs font-mono tabular-nums rounded border border-[#352b21] bg-[#120f0b] text-[#f4ece2] hover:border-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.stepDown}
                    </button>
                    <button
                      type="button"
                      data-cursor="60"
                      onClick={() => handleStepFreq(0.05)}
                      className="px-3 py-2 text-xs font-mono tabular-nums rounded border border-[#352b21] bg-[#120f0b] text-[#f4ece2] hover:border-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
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
                      className="px-3.5 py-2 text-xs font-semibold rounded bg-[#d9b892] text-[#120f0b] hover:bg-[#f4ece2] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.autoSweep}
                    </button>
                  </div>

                  <button
                    type="button"
                    data-cursor="80"
                    onClick={handleMorseTap}
                    className="px-3.5 py-2 text-xs font-mono rounded border border-[#3c2d23] bg-[#120f0b] text-[#f4ece2] hover:border-[#c47a52] hover:text-[#e07a52] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t.morseKeyLabel} {morseTaps > 0 && !vaultUnlocked ? `(${morseTaps}/3)` : ''}
                  </button>
                </div>
              </div>

              {vaultUnlocked && (
                <div className="rounded-md border border-[#c47a52]/50 bg-[#201610] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-mono text-[#e07a52]">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.secretChannelUnlocked}</span>
                    </div>
                    <p className="text-sm text-[#f4ece2]">"{profile.operatorQuote}"</p>
                  </div>
                  <button
                    type="button"
                    data-cursor="80"
                    onClick={() => downloadSignalReceiptSVG(profile, visitHistory?.count || 1)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded border border-[#d9b892]/50 bg-[#120f0b] text-[#f4ece2] hover:border-[#f4ece2] transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.downloadKeepsake}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Right: Recovered Operator Dispatch & Wipe Diagnostics */}
            <div className="lg:col-span-5 rounded-lg border border-[#2f261d] bg-[#18130e] p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-2xl font-semibold uppercase tracking-wide text-[#f4ece2]">
                  {t.transcriptTitle}
                </h3>
                <span
                  className={`font-mono text-xs ${
                    transcriptDecoded ? 'text-[#d9b892]' : 'text-[#8e7f6d]'
                  }`}
                >
                  {transcriptDecoded ? 'DECODED' : 'SCRAMBLED'}
                </span>
              </div>

              {transcriptDecoded ? (
                <div className="space-y-3 font-mono text-xs sm:text-sm leading-relaxed text-[#e6dacb] bg-[#120f0b] border border-[#2a221a] rounded-md p-4">
                  {profile.fragments.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
              ) : (
                <div className="space-y-4 bg-[#120f0b] border border-[#2a221a] rounded-md p-4">
                  <p className="text-sm text-[#b9a993]">{t.transcriptLockedHint}</p>
                  <div className="font-mono text-xs text-[#695a4c] select-none" aria-hidden="true">
                    ..-. --- .-. / -.-. .- -... .-.. . / {profile.trunkCode} / ... --- ...
                  </div>
                  <button
                    type="button"
                    data-cursor="80"
                    onClick={() => setForceDecoded(true)}
                    className="px-3.5 py-2 text-xs font-medium rounded border border-[#3a2f24] text-[#f4ece2] hover:border-[#d9b892] hover:text-[#d9b892] transition-colors cursor-pointer"
                  >
                    {t.revealTranscript}
                  </button>
                </div>
              )}

              <div className="pt-3 border-t border-[#292119] space-y-2.5">
                <p className="font-mono text-[11px] text-[#8e7f6d]">Switchboard Diagnostics</p>
                <ul className="space-y-2 text-sm">
                  <li className="wipe-item rounded border border-[#2d241c] bg-[#120f0b] px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => setParticlePulse((p) => p + 1)}
                      className="wipe-item-inner w-full flex items-center justify-between text-left cursor-pointer text-[#d9ccb9]"
                    >
                      <span>Emit Sonar Particle Pulse</span>
                      <span className="font-mono text-xs">Click</span>
                    </button>
                  </li>
                  <li className="wipe-item rounded border border-[#2d241c] bg-[#120f0b] px-3.5 py-2.5">
                    <a
                      href="/archive"
                      className="wipe-item-inner w-full flex items-center justify-between text-[#d9ccb9]"
                    >
                      <span>Verify HTTP 404 Curl Bench</span>
                      <span className="font-mono text-xs">/archive ↗</span>
                    </a>
                  </li>
                  <li className="wipe-item rounded border border-[#2d241c] bg-[#120f0b] px-3.5 py-2.5">
                    <a
                      href="/about"
                      className="wipe-item-inner w-full flex items-center justify-between text-[#d9ccb9]"
                    >
                      <span>Open-Source & AI Disclosure</span>
                      <span className="font-mono text-xs">/about ↗</span>
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* CHAPTER 3: Guestbook of the Lost (Left) + Open Window for 3D Ionic Column (Right) */}
        <section
          aria-labelledby="guestbook-heading"
          className="mx-auto max-w-6xl px-4 sm:px-6 pt-12 pb-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 rounded-lg border border-[#2f261d] bg-[#18130e] p-6 space-y-5">
              <div className="space-y-1">
                <h2
                  id="guestbook-heading"
                  className="font-display text-2xl sm:text-3xl font-semibold uppercase tracking-wide text-[#f4ece2]"
                >
                  {t.guestbookTitle}
                </h2>
                <p className="text-xs sm:text-sm text-[#b9a993]">{t.guestbookSubtitle}</p>
              </div>

              <form onSubmit={handleGuestbookSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="guestbook-callsign" className="block text-xs text-[#b9a993] mb-1">
                      {t.callsignLabel}
                    </label>
                    <input
                      id="guestbook-callsign"
                      type="text"
                      maxLength={36}
                      value={callsign}
                      onChange={(e) => setCallsign(e.target.value)}
                      placeholder="K. Vance"
                      className="w-full rounded-md border border-[#30271e] bg-[#120f0b] px-3 py-2 text-sm text-[#f4ece2] placeholder:text-[#6f6253]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="guestbook-note" className="block text-xs text-[#b9a993] mb-1">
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
                        className="flex-1 min-w-0 rounded-md border border-[#30271e] bg-[#120f0b] px-3 py-2 text-sm text-[#f4ece2] placeholder:text-[#6f6253]"
                      />
                      <button
                        type="submit"
                        data-cursor="80"
                        disabled={submitting || !note.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md bg-[#f4ece2] text-[#120f0b] hover:bg-[#d9b892] disabled:opacity-50 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{submitting ? t.submittingNote : t.submitNote}</span>
                      </button>
                    </div>
                  </div>
                </div>
                {guestbookFeedback && (
                  <p role="status" className="text-xs font-mono text-[#d9b892]">
                    {guestbookFeedback}
                  </p>
                )}
              </form>

              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {loadingGuestbook ? (
                  <p className="text-xs font-mono text-[#8e7f6d]">Loading paper log...</p>
                ) : entries.length === 0 ? (
                  <p className="text-xs font-mono text-[#8e7f6d]">No entries logged yet.</p>
                ) : (
                  entries.slice(0, 8).map((entry) => (
                    <article
                      key={entry.id}
                      className="rounded-md border border-[#2a221a] bg-[#120f0b] px-3.5 py-2.5 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#8e7f6d]">
                        <span className="text-[#f4ece2] font-medium">{entry.callsign}</span>
                        <span className="tabular-nums">
                          {entry.brokenPath} · {entry.frequency}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-[#d9ccb9] leading-snug">{entry.note}</p>
                    </article>
                  ))
                )}
              </div>
            </div>

            {/* Right Column stays open for the 3D Ionic Column, with compact bottom return bar */}
            <div className="lg:col-span-5 flex flex-col justify-end min-h-[180px] lg:min-h-[420px]">
              <div className="rounded-lg border border-[#2f261d] bg-[#18130e] p-5 space-y-3 mt-auto">
                <p className="font-mono text-xs text-[#d9b892]">End of Line · Surface Return</p>
                <p className="text-sm text-[#d9ccb9] leading-relaxed">
                  Every lost visitor leaves a trace in the chamber dust. Ready to step back to the
                  working station lobby?
                </p>
                <a
                  href="/"
                  data-cursor="110"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#f4ece2] text-[#120f0b] hover:bg-[#d9b892] transition-colors whitespace-nowrap"
                >
                  <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.returnHome}</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Reverse Marquee Footer Band */}
        <div className="border-t border-[#2b231b] bg-[#0c0a07] py-5">
          <SlowMarquee
            duration={34}
            reverse
            reduceMotion={reduceMotion}
            className="text-2xl sm:text-4xl leading-none"
            items={[
              { text: 'RECOVERED TRUNKS', outlined: false },
              { text: '40.40 MHz', outlined: true },
              { text: 'NORTH ATLANTIC RELAY', outlined: false },
              { text: 'TRUE HTTP 404', outlined: true },
            ]}
          />
        </div>
      </main>
    </div>
  );
};
