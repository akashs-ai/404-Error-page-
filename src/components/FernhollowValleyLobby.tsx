import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useScrollCameraProgress } from '../hooks/useScrollCameraProgress';
import { NightValley3D, NightValleyHandle } from './NightValley3D';

interface FernhollowValleyLobbyProps {
  reduceMotion: boolean;
  onIntroRevealed?: () => void;
  children: React.ReactNode;
}

export const FernhollowValleyLobby: React.FC<FernhollowValleyLobbyProps> = ({
  reduceMotion,
  onIntroRevealed,
  children,
}) => {
  const valleyRef = useRef<NightValleyHandle | null>(null);
  const [valleyLoaded, setValleyLoaded] = useState(false);
  const [introShown, setIntroShown] = useState(false);
  const [valleyAudioOn, setValleyAudioOn] = useState(false);

  const { scrollStateRef, heroScrollRatio } = useScrollCameraProgress({
    enabled: true,
    heroSpanVh: 0.85,
  });

  useEffect(() => {
    const loadFallback = window.setTimeout(() => setValleyLoaded(true), 900);
    const introFallback = window.setTimeout(() => setIntroShown(true), 1200);
    return () => {
      window.clearTimeout(loadFallback);
      window.clearTimeout(introFallback);
    };
  }, []);

  useEffect(() => {
    if (introShown) {
      onIntroRevealed?.();
    }
  }, [introShown, onIntroRevealed]);

  const handleValleyLoaded = useCallback(() => {
    setValleyLoaded(true);
  }, []);

  const handleIntroDone = useCallback(() => {
    setIntroShown(true);
  }, []);

  const scrollToTester = () => {
    valleyRef.current?.stopHoverTransition();
    const el = document.getElementById('bench-tester');
    if (el) {
      el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  };

  const heroOpacity = reduceMotion ? 1 : Math.max(0, 1 - heroScrollRatio * 1.25);
  const heroLiftPx = reduceMotion ? 0 : heroScrollRatio * 68;
  const heroScale = reduceMotion ? 1 : 1 - heroScrollRatio * 0.045;

  return (
    <>
      <NightValley3D
        ref={valleyRef}
        scrollStateRef={scrollStateRef}
        audioEnabled={valleyAudioOn}
        reduceMotion={reduceMotion}
        onLoaded={handleValleyLoaded}
        onIntroDone={handleIntroDone}
      />

      <div
        aria-hidden="true"
        className={`fixed inset-0 z-50 pointer-events-none bg-black flex items-center justify-center transition-opacity duration-1000 ease-out ${
          valleyLoaded ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <span className="w-[calc(9*var(--u))] h-[calc(9*var(--u))] min-w-[6px] min-h-[6px] rounded-full bg-[#f5efe2]" />
      </div>

      {/* Full-Screen Strictly Scroll-Based Night Flower Valley Stage */}
      <section
        aria-label="Meridian 404 Night Valley"
        className="relative z-10 h-[155svh] w-full"
      >
        <div className="sticky top-0 h-[100svh] min-h-[600px] w-full overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_48%_at_50%_48%,rgba(14,6,9,0.56)_0%,rgba(8,4,6,0.18)_72%,rgba(6,3,5,0.45)_100%)]"
          />

          <div
            className={`pointer-events-none absolute inset-0 transition-opacity duration-[1600ms] ease-out ${
              introShown ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div
              style={{
                opacity: heroOpacity,
                transform: `translateY(calc(-46% - ${heroLiftPx}px)) scale(${heroScale})`,
              }}
              className="pointer-events-none absolute left-[20px] right-[20px] min-[821px]:left-0 min-[821px]:right-0 top-1/2 flex flex-col items-center text-center will-change-transform"
            >
              <p className="mb-3 font-mono text-[11px] sm:text-xs uppercase tracking-[0.26em] text-[#ff5c61]/90">
                Station Meridian · 1974 Dead-Letter Relay
              </p>
              <h1 className="font-valley font-normal text-[#f5efe2] text-[clamp(64px,19vw,96px)] min-[821px]:text-[calc(158*var(--u))] leading-[0.92] tracking-[-0.012em] whitespace-normal min-[821px]:whitespace-nowrap drop-shadow-[0_14px_42px_rgba(0,0,0,0.65)]">
                Lost, not gone.
              </h1>

              <p className="mt-[24px] min-[821px]:mt-[calc(42*var(--u))] font-manrope font-normal text-[16px] min-[821px]:text-[calc(20*var(--u))] leading-[1.4] text-[#e9dfd0] max-w-xl">
                An abandoned North Atlantic switchboard beneath the valley.
                <br />
                Every broken link still hums on shortwave tape below.
              </p>

              <button
                id="go"
                type="button"
                onClick={scrollToTester}
                onPointerEnter={() => valleyRef.current?.startHoverTransition()}
                onPointerLeave={() => valleyRef.current?.stopHoverTransition()}
                onFocus={() => valleyRef.current?.startHoverTransition()}
                onBlur={() => valleyRef.current?.stopHoverTransition()}
                aria-label="Open URL Finder and 404 Switchboard"
                className={`mt-[26px] min-[821px]:mt-[calc(34*var(--u))] inline-flex items-center gap-3 px-6 h-[50px] min-[821px]:h-[calc(54*var(--u))] rounded-full border-[1.5px] border-[#f5efe2]/85 bg-[#060706]/38 backdrop-blur-md text-[#f5efe2] hover:bg-[#f5efe2] hover:text-[#151510] transition-colors duration-300 cursor-pointer whitespace-nowrap ${
                  heroOpacity > 0.15 ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
              >
                <span className="font-manrope text-xs sm:text-sm font-medium tracking-[0.06em] uppercase">
                  Search URL or Test 404
                </span>
                <svg
                  viewBox="0 0 24 24"
                  className="w-[18px] h-[18px] fill-none stroke-current shrink-0"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 5v14M6 13l6 6 6-6" />
                </svg>
              </button>
            </div>
          </div>

          <div
            className={`pointer-events-none absolute inset-0 transition-opacity duration-[1600ms] ease-out ${
              introShown ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div
              style={{ opacity: Math.max(0.15, heroOpacity) }}
              className="pointer-events-auto absolute left-[20px] right-[20px] bottom-[30px] justify-center min-[821px]:left-auto min-[821px]:right-[calc(44*var(--u))] min-[821px]:bottom-[calc(44*var(--u))] min-[821px]:justify-end flex items-center gap-[14px] min-[821px]:gap-[calc(18*var(--u))] font-manrope font-medium text-[11px] min-[821px]:text-[calc(12.5*var(--u))] uppercase tracking-[0.16em] text-[#f5efe2]"
            >
              <span className="whitespace-nowrap">Scroll to wander</span>
              <i
                className="w-px h-[22px] min-[821px]:h-[calc(26*var(--u))] bg-[#f5efe2]/45 block shrink-0"
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={() => setValleyAudioOn((prev) => !prev)}
                aria-pressed={valleyAudioOn}
                aria-label="Ambient sound"
                title={valleyAudioOn ? 'Mute ambient sound' : 'Play ambient sound'}
                className="grid place-items-center w-[26px] h-[26px] min-[821px]:w-[calc(28*var(--u))] min-[821px]:h-[calc(28*var(--u))] cursor-pointer"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-full h-full fill-none stroke-current"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5Z" />
                  <path
                    className={`transition-opacity duration-300 ${
                      valleyAudioOn ? 'opacity-100' : 'opacity-0'
                    }`}
                    d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"
                  />
                  <path
                    className={`transition-opacity duration-300 ${
                      valleyAudioOn ? 'opacity-0' : 'opacity-100'
                    }`}
                    d="m16 10 4 4m0-4-4 4"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Transparent Scroll-Entry Lower Deck over live 3D Night Valley */}
      <main
        id="bench-tester"
        className="relative z-20 -mt-[22svh] pt-[24svh] bg-gradient-to-b from-transparent via-[#040604]/28 via-35% to-[#040604]/48 w-full"
      >
        {children}
      </main>
    </>
  );
};
