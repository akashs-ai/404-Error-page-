import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useScrollCameraProgress } from '../hooks/useScrollCameraProgress';
import { NightValley3D, NightValleyHandle } from './NightValley3D';
import { SurfaceHeader } from './SurfaceHeader';

interface FernhollowValleyLobbyProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onTest404: () => void;
  reduceMotion: boolean;
  children: React.ReactNode;
}

export const FernhollowValleyLobby: React.FC<FernhollowValleyLobbyProps> = ({
  currentPath,
  onNavigate,
  onTest404,
  reduceMotion,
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
        className={`fixed inset-0 z-40 pointer-events-none bg-black flex items-center justify-center transition-opacity duration-1000 ease-out ${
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
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_48%_at_50%_48%,rgba(6,6,7,0.48)_0%,rgba(6,6,7,0)_100%)]"
          />

          <div
            style={{ opacity: heroOpacity }}
            className={heroOpacity <= 0.02 ? 'pointer-events-none' : undefined}
          >
            <SurfaceHeader
              currentPath={currentPath}
              onNavigate={onNavigate}
              onTest404={onTest404}
              overlay
              revealed={introShown}
            />
          </div>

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
              <h1 className="font-valley font-normal text-[#f5efe2] text-[clamp(64px,19vw,96px)] min-[821px]:text-[calc(158*var(--u))] leading-[0.92] tracking-[-0.012em] whitespace-normal min-[821px]:whitespace-nowrap">
                Lost, not gone.
              </h1>

              <p className="mt-[28px] min-[821px]:mt-[calc(48*var(--u))] font-manrope font-normal text-[17px] min-[821px]:text-[calc(20*var(--u))] leading-[1.3] text-[#f5efe2]">
                Rooted in shortwave.
                <br />
                Built for the unrouted.
              </p>

              <button
                id="go"
                type="button"
                onClick={scrollToTester}
                onPointerEnter={() => valleyRef.current?.startHoverTransition()}
                onPointerLeave={() => valleyRef.current?.stopHoverTransition()}
                onFocus={() => valleyRef.current?.startHoverTransition()}
                onBlur={() => valleyRef.current?.stopHoverTransition()}
                aria-label="Explore the 404 Switchboard bench tester"
                className={`mt-[26px] min-[821px]:mt-[calc(34*var(--u))] w-[54px] h-[54px] min-[821px]:w-[calc(58*var(--u))] min-[821px]:h-[calc(58*var(--u))] rounded-full border-[1.5px] border-[#f5efe2] text-[#f5efe2] hover:bg-[#f5efe2] hover:text-[#151510] transition-colors duration-300 grid place-items-center cursor-pointer ${
                  heroOpacity > 0.15 ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-[20px] h-[20px] min-[821px]:w-[calc(22*var(--u))] min-[821px]:h-[calc(22*var(--u))] fill-none stroke-current"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 12h16M14 6l6 6-6 6" />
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
