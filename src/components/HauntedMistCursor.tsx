import React, { useEffect, useRef } from 'react';

interface HauntedMistCursorProps {
  enabled: boolean;
  variant?: 'surface' | 'error';
}

interface MistPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  age: number;
  life: number;
  alpha: number;
  tint: 'bone' | 'crimson' | 'brass';
}

const INTERACTIVE_SELECTOR =
  'a, button, input, textarea, select, [role="button"], [data-cursor]';

export const HauntedMistCursor: React.FC<HauntedMistCursorProps> = ({
  enabled,
  variant = 'surface',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coreRef = useRef<HTMLDivElement | null>(null);
  const haloRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!isFinePointer) return;

    const canvas = canvasRef.current;
    const core = coreRef.current;
    const halo = haloRef.current;
    if (!canvas || !core || !halo) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const puffs: MistPuff[] = [];
    const MAX_PUFFS = 72;

    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let lastEmitX = -100;
    let lastEmitY = -100;
    let visible = false;
    let isInteractive = false;
    let targetHaloScale = 1;
    let currentHaloScale = 1;
    let animId = 0;
    let running = false;
    let lastTime = performance.now();

    const spawnPuff = (
      x: number,
      y: number,
      driftX: number,
      driftY: number,
      boost = 1
    ) => {
      if (puffs.length >= MAX_PUFFS) {
        puffs.shift();
      }
      const rand = Math.random();
      const crimsonChance = isInteractive ? 0.42 : variant === 'error' ? 0.24 : 0.14;
      const tint: MistPuff['tint'] =
        rand < crimsonChance ? 'crimson' : rand < crimsonChance + 0.22 ? 'brass' : 'bone';

      const baseRadius = (10 + Math.random() * 10) * boost;
      puffs.push({
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 4,
        vx: driftX * 0.18 + (Math.random() - 0.5) * 14,
        vy: driftY * 0.14 - (10 + Math.random() * 14),
        radius: baseRadius,
        maxRadius: baseRadius + 24 + Math.random() * 20 * boost,
        age: 0,
        life: 0.65 + Math.random() * 0.45,
        alpha: (variant === 'error' ? 0.16 : 0.13) * Math.min(1.35, boost),
        tint,
      });
    };

    const startLoop = () => {
      if (running) return;
      running = true;
      lastTime = performance.now();
      animId = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      const nextX = e.clientX;
      const nextY = e.clientY;

      if (!visible) {
        visible = true;
        currentX = nextX;
        currentY = nextY;
        lastEmitX = nextX;
        lastEmitY = nextY;
        core.style.opacity = '1';
        halo.style.opacity = '1';
      }

      targetX = nextX;
      targetY = nextY;

      const dx = nextX - lastEmitX;
      const dy = nextY - lastEmitY;
      const dist = Math.hypot(dx, dy);

      // Interpolate faint mist wisps along movement path for silky continuity
      if (dist >= 7) {
        const steps = Math.min(5, Math.floor(dist / 12) + 1);
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const px = lastEmitX + dx * t;
          const py = lastEmitY + dy * t;
          spawnPuff(px, py, dx * 0.35, dy * 0.35, 1);
        }
        lastEmitX = nextX;
        lastEmitY = nextY;
      }

      startLoop();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!visible) return;
      for (let i = 0; i < 4; i++) {
        const angle = (Math.PI * 2 * i) / 4 + Math.random() * 0.6;
        spawnPuff(
          e.clientX,
          e.clientY,
          Math.cos(angle) * 28,
          Math.sin(angle) * 28,
          1.22
        );
      }
      startLoop();
    };

    const onPointerOver = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.(
        INTERACTIVE_SELECTOR
      ) as HTMLElement | null;

      if (el) {
        isInteractive = true;
        const customSize = Number(el.getAttribute('data-cursor'));
        if (Number.isFinite(customSize) && customSize > 0) {
          targetHaloScale = Math.max(1.25, Math.min(2.35, customSize / 48));
        } else {
          targetHaloScale = 1.55;
        }
        halo.style.borderColor = 'rgba(255, 92, 97, 0.55)';
        core.style.backgroundColor = '#ff5c61';
      } else {
        isInteractive = false;
        targetHaloScale = 1;
        halo.style.borderColor =
          variant === 'error'
            ? 'rgba(250, 245, 236, 0.34)'
            : 'rgba(230, 199, 156, 0.32)';
        core.style.backgroundColor = '#faf5ec';
      }
      startLoop();
    };

    const onLeave = () => {
      visible = false;
      core.style.opacity = '0';
      halo.style.opacity = '0';
    };

    const drawMistPuff = (p: MistPuff) => {
      const progress = p.age / p.life;
      // Gentle rise-in then long ghostly fade-out
      const fadeIn = Math.min(1, progress * 4.5);
      const fadeOut = Math.pow(Math.max(0, 1 - progress), 1.85);
      const alpha = p.alpha * fadeIn * fadeOut;
      if (alpha <= 0.002) return;

      const radius = p.radius + (p.maxRadius - p.radius) * Math.pow(progress, 0.72);
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);

      if (p.tint === 'crimson') {
        grad.addColorStop(0, `rgba(255, 92, 97, ${(alpha * 0.85).toFixed(4)})`);
        grad.addColorStop(0.45, `rgba(220, 72, 84, ${(alpha * 0.32).toFixed(4)})`);
        grad.addColorStop(1, 'rgba(255, 92, 97, 0)');
      } else if (p.tint === 'brass') {
        grad.addColorStop(0, `rgba(230, 199, 156, ${(alpha * 0.8).toFixed(4)})`);
        grad.addColorStop(0.5, `rgba(230, 199, 156, ${(alpha * 0.25).toFixed(4)})`);
        grad.addColorStop(1, 'rgba(230, 199, 156, 0)');
      } else {
        grad.addColorStop(0, `rgba(250, 245, 236, ${(alpha * 0.9).toFixed(4)})`);
        grad.addColorStop(0.48, `rgba(218, 208, 196, ${(alpha * 0.3).toFixed(4)})`);
        grad.addColorStop(1, 'rgba(250, 245, 236, 0)');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const posLerp = 1 - Math.exp(-16 * dt);
      const scaleLerp = 1 - Math.exp(-11 * dt);

      currentX += (targetX - currentX) * posLerp;
      currentY += (targetY - currentY) * posLerp;
      currentHaloScale += (targetHaloScale - currentHaloScale) * scaleLerp;

      if (visible) {
        core.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
        halo.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%) scale(${currentHaloScale.toFixed(
          3
        )})`;
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.age += dt;
        if (p.age >= p.life) {
          puffs.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        // Soft atmospheric drag so mist hangs briefly before dissolving
        const drag = Math.exp(-2.4 * dt);
        p.vx *= drag;
        p.vy *= drag;
        drawMistPuff(p);
      }

      const settled =
        puffs.length === 0 &&
        Math.abs(targetX - currentX) < 0.35 &&
        Math.abs(targetY - currentY) < 0.35 &&
        Math.abs(targetHaloScale - currentHaloScale) < 0.01;

      if (settled) {
        running = false;
        animId = 0;
        return;
      }

      animId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('mouseover', onPointerOver, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    window.addEventListener('blur', onLeave);

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('mouseover', onPointerOver);
      document.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('blur', onLeave);
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, [enabled, variant]);

  if (!enabled) return null;

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[95] hidden md:block"
      />
      <div
        ref={haloRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[96] hidden md:block w-8 h-8 rounded-full border border-[#faf5ec]/35 bg-[#faf5ec]/[0.02] will-change-transform transition-[opacity,border-color] duration-200"
        style={{
          opacity: 0,
          transform: 'translate3d(-100px, -100px, 0) translate(-50%, -50%) scale(1)',
        }}
      />
      <div
        ref={coreRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[97] hidden md:block w-1.5 h-1.5 rounded-full bg-[#faf5ec] shadow-[0_0_10px_rgba(255,92,97,0.45)] will-change-transform transition-[opacity,background-color] duration-150"
        style={{
          opacity: 0,
          transform: 'translate3d(-100px, -100px, 0) translate(-50%, -50%)',
        }}
      />
    </>
  );
};
