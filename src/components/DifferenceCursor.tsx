import React, { useEffect, useRef } from 'react';

interface DifferenceCursorProps {
  enabled: boolean;
}

export const DifferenceCursor: React.FC<DifferenceCursorProps> = ({ enabled }) => {
  const dotRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const isFinePointer = window.matchMedia('(pointer: fine) and (min-width: 1024px)').matches;
    if (!isFinePointer) return;

    const el = dotRef.current;
    if (!el) return;

    let targetX = -40;
    let targetY = -40;
    let currentX = -40;
    let currentY = -40;
    let targetSize = 16;
    let currentSize = 16;
    let animId = 0;
    let lastTime = performance.now();

    const onMouseMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
    };

    const onPointerOver = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest?.('[data-cursor]') as HTMLElement | null;
      if (target) {
        const val = Number(target.getAttribute('data-cursor'));
        targetSize = Number.isFinite(val) && val > 0 ? val : 64;
      } else {
        targetSize = 16;
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const lerpPos = 1 - Math.exp(-16 * dt);
      const lerpSize = 1 - Math.exp(-10 * dt);

      currentX += (targetX - currentX) * lerpPos;
      currentY += (targetY - currentY) * lerpPos;
      currentSize += (targetSize - currentSize) * lerpSize;

      el.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`;
      el.style.width = `${currentSize}px`;
      el.style.height = `${currentSize}px`;

      animId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('mouseover', onPointerOver, { passive: true });
    animId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseover', onPointerOver);
      window.cancelAnimationFrame(animId);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={dotRef}
      aria-hidden="true"
      className="hidden lg:block fixed top-0 left-0 z-[100] pointer-events-none rounded-full bg-[#f4ece2] mix-blend-difference will-change-transform"
      style={{
        width: '16px',
        height: '16px',
        transform: 'translate3d(-40px, -40px, 0) translate(-50%, -50%)',
      }}
    />
  );
};
