import { useEffect, useRef, useState } from 'react';

export interface ScrollCameraState {
  /** Normalized window scroll progress across the document [0, 1]. */
  progress: number;
  /** Normalized progress across the hero sticky stage [0, 1]. */
  heroRatio: number;
  /** Current window.scrollY in pixels. */
  scrollY: number;
  /** Total scrollable pixels in the document. */
  maxScroll: number;
  /** Instantaneous normalized scroll velocity impulse. */
  impulse: number;
}

interface UseScrollCameraProgressOptions {
  enabled?: boolean;
  heroSpanVh?: number;
}

/**
 * Strictly window.scrollY-driven camera progress hook.
 * Reads native scrollY progress without wheel/touch hijacking so both
 * the WebGL animation loop (via ref) and React hero overlay stay in sync.
 */
export function useScrollCameraProgress({
  enabled = true,
  heroSpanVh = 0.85,
}: UseScrollCameraProgressOptions = {}) {
  const scrollStateRef = useRef<ScrollCameraState>({
    progress: 0,
    heroRatio: 0,
    scrollY: 0,
    maxScroll: 1,
    impulse: 0,
  });

  const [heroScrollRatio, setHeroScrollRatio] = useState(0);

  useEffect(() => {
    if (!enabled) {
      scrollStateRef.current = {
        progress: 0,
        heroRatio: 0,
        scrollY: 0,
        maxScroll: 1,
        impulse: 0,
      };
      setHeroScrollRatio(0);
      return;
    }

    let lastProgress = 0;

    const measureScroll = (emitImpulse: boolean) => {
      const vh = Math.max(1, window.innerHeight);
      const docHeight = document.documentElement.scrollHeight;
      const maxScroll = Math.max(1, docHeight - vh);
      const scrollY = Math.max(0, window.scrollY);
      const progress = Math.min(1, Math.max(0, scrollY / maxScroll));
      const heroRatio = Math.min(1, Math.max(0, scrollY / (vh * heroSpanVh)));

      const deltaProgress = emitImpulse ? progress - lastProgress : 0;
      lastProgress = progress;

      const nextImpulse = emitImpulse
        ? Math.min(1.5, Math.max(-1.5, scrollStateRef.current.impulse + deltaProgress * 6.5))
        : 0;

      scrollStateRef.current.progress = progress;
      scrollStateRef.current.heroRatio = heroRatio;
      scrollStateRef.current.scrollY = scrollY;
      scrollStateRef.current.maxScroll = maxScroll;
      scrollStateRef.current.impulse = nextImpulse;

      setHeroScrollRatio(heroRatio);
    };

    measureScroll(false);

    const onScroll = () => measureScroll(true);
    const onResize = () => measureScroll(false);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => measureScroll(false))
        : null;
    if (resizeObserver && document.body) {
      resizeObserver.observe(document.body);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [enabled, heroSpanVh]);

  return {
    scrollStateRef,
    heroScrollRatio,
  };
}
