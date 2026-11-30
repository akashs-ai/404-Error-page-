import React, { useEffect, useRef, useState } from 'react';

interface OscilloscopeCanvasProps {
  frequency: number;
  targetFrequency: number;
  clarity: number; // 0 to 1
  isLocked: boolean;
  isSecretChannel: boolean;
  reduceMotion: boolean;
  morsePulse: number;
}

export const OscilloscopeCanvas: React.FC<OscilloscopeCanvasProps> = ({
  frequency,
  targetFrequency,
  clarity,
  isLocked,
  isSecretChannel,
  reduceMotion,
  morsePulse,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [probe, setProbe] = useState<{ xFreq: number; dbm: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let phase = 0;

    const drawFrame = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(260, Math.floor(rect.width));
      const height = Math.max(176, Math.floor(rect.height));

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Haunted 1974 blackout-cabinet CRT backdrop (#0d0709)
      ctx.fillStyle = '#0d0709';
      ctx.fillRect(0, 0, width, height);

      // Etched spectral hairline graticule
      ctx.strokeStyle = 'rgba(255, 92, 97, 0.08)';
      ctx.lineWidth = 1;
      const cols = 8;
      const rows = 4;
      for (let c = 1; c < cols; c++) {
        const x = (width / cols) * c;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let r = 1; r < rows; r++) {
        const y = (height / rows) * r;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Center axes
      ctx.strokeStyle = 'rgba(250, 245, 236, 0.14)';
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, height);
      ctx.stroke();

      // Target marker line relative to sweep window
      const delta = targetFrequency - frequency;
      const clampedOffset = Math.max(-0.5, Math.min(0.5, delta / 4));
      const targetX = width / 2 + clampedOffset * width;
      ctx.strokeStyle = isSecretChannel
        ? 'rgba(255, 92, 97, 0.6)'
        : isLocked
          ? 'rgba(157, 255, 122, 0.52)'
          : 'rgba(230, 199, 156, 0.36)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(targetX, 12);
      ctx.lineTo(targetX, height - 12);
      ctx.stroke();
      ctx.setLineDash([]);

      // Waveform trace: Tuning Phosphor (#9dff7a) when locked, Recording Crimson (#ff5c61) on Vault 40.40, Aged Brass (#e6c79c) while drifting
      const midY = height / 2;
      const amp = height * (0.14 + clarity * 0.21 + (morsePulse > 0 ? 0.05 : 0));
      const noiseScale = (1 - clarity) * (height * 0.16);
      const waveFreq = 0.02 + (frequency - 38) * 0.0028;

      const traceColor = isSecretChannel ? '#ff5c61' : isLocked ? '#9dff7a' : '#e6c79c';
      ctx.strokeStyle = traceColor;
      ctx.lineWidth = isLocked || isSecretChannel ? 2.4 : 1.75;
      ctx.shadowColor = traceColor;
      ctx.shadowBlur = isLocked || isSecretChannel ? 14 : 6;

      ctx.beginPath();
      for (let x = 0; x <= width; x += 2) {
        const harmonic =
          Math.sin(x * waveFreq + phase) * 0.72 +
          Math.sin(x * waveFreq * 2.5 - phase * 1.4) * 0.28 * clarity;
        const deterministicJitter =
          Math.sin(x * 0.37 + phase * 3.1) * Math.cos(x * 0.19 - phase * 2.3) * noiseScale;
        const envelope = isLocked ? 0.85 + 0.15 * Math.sin(x * 0.015) : 1;
        const y = midY + harmonic * amp * envelope + deterministicJitter;

        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Secondary ghost trace when close to lock
      if (clarity > 0.35) {
        ctx.strokeStyle = isSecretChannel
          ? 'rgba(255, 92, 97, 0.32)'
          : isLocked
            ? 'rgba(157, 255, 122, 0.28)'
            : 'rgba(230, 199, 156, 0.26)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 4) {
          const y = midY + Math.cos(x * waveFreq * 1.5 - phase * 0.8) * (amp * 0.45);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      ctx.restore();
    };

    if (reduceMotion) {
      drawFrame();
      return;
    }

    const tick = () => {
      phase += 0.055 + (1 - clarity) * 0.06;
      drawFrame();
      animId = window.requestAnimationFrame(tick);
    };

    animId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(animId);
  }, [frequency, targetFrequency, clarity, isLocked, isSecretChannel, reduceMotion, morsePulse]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const xFreq = frequency - 1.5 + relX * 3.0;
    const dbm = -96 + (1 - relY) * 64 + clarity * 14;
    setProbe({ xFreq, dbm });
  };

  return (
    <div className="relative rounded-xl border border-[#ff5c61]/18 bg-[#0d0709] overflow-hidden ring-1 ring-inset ring-white/[0.04]">
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setProbe(null)}
        aria-label={`Signal oscilloscope centered at ${frequency.toFixed(2)} megahertz`}
        className="block w-full h-44 sm:h-52 cursor-crosshair"
      />
      <div className="pointer-events-none absolute top-3 left-3.5 right-3.5 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#b8afa2]">
        <span className="truncate">
          {isSecretChannel ? 'Channel 40.40 · Vault' : `Span 3.00 MHz · Clarity ${Math.round(clarity * 100)}%`}
        </span>
        {probe ? (
          <span className="text-[#faf5ec] shrink-0">
            {probe.xFreq.toFixed(2)} MHz · {probe.dbm.toFixed(1)} dBm
          </span>
        ) : (
          <span className="shrink-0 text-[#8e8679]">Hover to probe</span>
        )}
      </div>
    </div>
  );
};
