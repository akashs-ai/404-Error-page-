import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Play, Radio, RotateCcw } from 'lucide-react';
import { audioEngine } from '../lib/audioEngine';

type FrequencyGameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY' | 'GAME_OVER';

interface RoundResult {
  round: number;
  target: number;
  guess: number;
  diff: number;
  points: number;
  rating: string;
}

export interface GuessFrequencyGameProps {
  bestScore: number;
  onBestScore: (score: number) => void;
  sfxEnabled: boolean;
  reduceMotion: boolean;
  onPlayingChange: (playing: boolean) => void;
}

const MIN_FREQ = 38.0;
const MAX_FREQ = 48.0;
const TOTAL_ROUNDS = 5;

function pickRandomTarget(): number {
  const steps = Math.floor((47.8 - 38.2) / 0.05);
  const raw = 38.2 + Math.floor(Math.random() * (steps + 1)) * 0.05;
  return Math.round(raw * 20) / 20;
}

function scoreGuess(diff: number): { points: number; rating: string } {
  if (diff <= 0.055) return { points: 100, rating: 'Exact Lock' };
  const points = Math.max(0, Math.round(100 * Math.exp(-diff * 1.1)));
  if (diff <= 0.2) return { points: Math.max(85, points), rating: 'Sharp Tune' };
  if (diff <= 0.6) return { points, rating: 'Close Match' };
  if (diff <= 1.5) return { points, rating: 'Drifting' };
  return { points, rating: 'Off-Band' };
}

function getSignalCue(diff: number): { label: string; strength: number } {
  const strength = Math.max(0.05, Math.min(1, Math.exp(-diff * 0.85)));
  if (diff <= 0.2) return { label: 'Near Lock', strength };
  if (diff <= 0.55) return { label: 'Strong Signal', strength };
  if (diff <= 1.2) return { label: 'Warming Up', strength };
  if (diff <= 2.4) return { label: 'Faint Carrier', strength };
  return { label: 'Weak Static', strength };
}

function freqToPercent(freq: number): number {
  return ((freq - MIN_FREQ) / (MAX_FREQ - MIN_FREQ)) * 100;
}

export const GuessFrequencyGame: React.FC<GuessFrequencyGameProps> = ({
  bestScore,
  onBestScore,
  sfxEnabled,
  reduceMotion,
  onPlayingChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gameState, setGameState] = useState<FrequencyGameState>('TITLE_MENU');
  const [round, setRound] = useState(1);
  const [targetFreq, setTargetFreq] = useState<number>(() => pickRandomTarget());
  const [guessFreq, setGuessFreq] = useState<number>(43.0);
  const [results, setResults] = useState<RoundResult[]>([]);

  const totalScore = useMemo(
    () => results.reduce((sum, item) => sum + item.points, 0),
    [results]
  );

  const liveDiff = Math.abs(guessFreq - targetFreq);
  const signalCue = useMemo(() => getSignalCue(liveDiff), [liveDiff]);
  const strengthRef = useRef(signalCue.strength);
  strengthRef.current = signalCue.strength;

  const stateRef = useRef(gameState);
  stateRef.current = gameState;
  const sfxRef = useRef(sfxEnabled);
  sfxRef.current = sfxEnabled;

  useEffect(() => {
    onPlayingChange(gameState === 'PLAYING' || gameState === 'ROUND_SUMMARY');
    return () => onPlayingChange(false);
  }, [gameState, onPlayingChange]);

  const startNewGame = useCallback(() => {
    const firstTarget = pickRandomTarget();
    setTargetFreq(firstTarget);
    setGuessFreq(43.0);
    setRound(1);
    setResults([]);
    setGameState('PLAYING');
    if (sfxRef.current) audioEngine.playGameJump();
  }, []);

  const nudgeFreq = useCallback((delta: number) => {
    setGuessFreq((prev) => {
      const next = Math.max(MIN_FREQ, Math.min(MAX_FREQ, Math.round((prev + delta) * 20) / 20));
      return next;
    });
  }, []);

  const lockGuess = useCallback(() => {
    if (stateRef.current !== 'PLAYING') return;
    const diff = Math.round(Math.abs(guessFreq - targetFreq) * 100) / 100;
    const { points, rating } = scoreGuess(diff);
    const entry: RoundResult = {
      round,
      target: targetFreq,
      guess: guessFreq,
      diff,
      points,
      rating,
    };

    const updated = [...results, entry];
    const nextTotal = updated.reduce((sum, r) => sum + r.points, 0);
    setResults(updated);

    if (sfxRef.current) {
      if (points >= 75) audioEngine.playGameScore();
      else if (points >= 35) audioEngine.playPadTone(392, 160);
      else audioEngine.playGameCrash();
    }

    if (round >= TOTAL_ROUNDS) {
      if (nextTotal > bestScore) {
        onBestScore(nextTotal);
      }
      setGameState('GAME_OVER');
    } else {
      setGameState('ROUND_SUMMARY');
    }
  }, [guessFreq, targetFreq, round, results, bestScore, onBestScore]);

  const advanceRound = useCallback(() => {
    const nextTarget = pickRandomTarget();
    setTargetFreq(nextTarget);
    setGuessFreq(43.0);
    setRound((r) => r + 1);
    setGameState('PLAYING');
    if (sfxRef.current) audioEngine.playPadTone(329.63, 120);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'TEXTAREA' || (target?.tagName === 'INPUT' && (target as HTMLInputElement).type !== 'range')) {
        return;
      }

      if (stateRef.current === 'PLAYING') {
        if (e.key === 'ArrowLeft' && target?.tagName !== 'INPUT') {
          e.preventDefault();
          nudgeFreq(-0.05);
        } else if (e.key === 'ArrowRight' && target?.tagName !== 'INPUT') {
          e.preventDefault();
          nudgeFreq(0.05);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          lockGuess();
        }
      } else if (stateRef.current === 'ROUND_SUMMARY' && e.key === 'Enter') {
        e.preventDefault();
        advanceRound();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nudgeFreq, lockGuess, advanceRound]);

  // Live phosphor signal oscilloscope canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 720;
    const H = 128;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;

    const renderWave = (now: number) => {
      const s = stateRef.current === 'TITLE_MENU' ? 0.35 : strengthRef.current;
      const t = reduceMotion ? 0 : now * 0.004;

      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, W, H);

      // Subtle center calibration axis & grid
      ctx.strokeStyle = 'rgba(230, 199, 156, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 60; x < W; x += 60) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, H / 2);
      ctx.lineTo(W, H / 2);
      ctx.stroke();

      // Carrier waveform: noisy jitter when far, pure resonant sine wave when close
      const noiseAmt = (1 - s) * 28;
      const amp = 10 + s * 32;
      const cycles = 3.2 + (1 - s) * 5;

      ctx.strokeStyle = s >= 0.8 ? '#faf5ec' : s >= 0.45 ? '#e6c79c' : '#e58d63';
      ctx.lineWidth = s >= 0.8 ? 2.4 : 1.8;
      ctx.beginPath();

      const steps = 160;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * W;
        const envelope = Math.sin(u * Math.PI);
        const carrier = Math.sin(u * Math.PI * 2 * cycles + t * 2.2) * amp * envelope;
        const hash = Math.sin(i * 19.37 + t * 14.1) * Math.cos(i * 7.13 - t * 9.7);
        const jitter = hash * noiseAmt * envelope;
        const y = H / 2 + carrier + jitter;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(renderWave);
      }
    };

    rafId = window.requestAnimationFrame(renderWave);
    return () => window.cancelAnimationFrame(rafId);
  }, [reduceMotion, guessFreq, targetFreq, gameState]);

  const lastResult = results[results.length - 1] ?? null;
  const avgDiff =
    results.length > 0
      ? results.reduce((sum, r) => sum + r.diff, 0) / results.length
      : 0;

  return (
    <div className="space-y-5">
      {/* Unboxed Tabular HUD Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums text-[#b8afa2]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[#faf5ec] font-semibold">
            Score {totalScore}/{TOTAL_ROUNDS * 100}
          </span>
          <span aria-hidden="true">·</span>
          <span>Best {Math.max(bestScore, totalScore)}</span>
          <span aria-hidden="true">·</span>
          <span>
            Round {gameState === 'TITLE_MENU' ? 0 : round}/{TOTAL_ROUNDS}
          </span>
          {gameState === 'PLAYING' && (
            <>
              <span aria-hidden="true">·</span>
              <span className={signalCue.strength >= 0.8 ? 'text-[#b8cca9]' : 'text-[#e6c79c]'}>
                {signalCue.label} ({Math.round(signalCue.strength * 100)}%)
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {gameState !== 'TITLE_MENU' && (
            <button
              type="button"
              onClick={startNewGame}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#faf5ec]/14 bg-[#0b0a0e]/85 text-[#faf5ec] hover:border-[#e6c79c]/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restart</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Phosphor Oscilloscope Feedback Window */}
      <div className="relative rounded-xl border border-[#faf5ec]/12 bg-[#09090c] overflow-hidden ring-1 ring-inset ring-white/[0.04]">
        <canvas
          ref={canvasRef}
          aria-label="Live signal strength oscilloscope for Guess the Frequency"
          className="block w-full h-[132px]"
        />

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#09090c]/82 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center space-y-3">
            <h3 className="font-valley text-3xl font-normal tracking-[-0.01em] text-[#faf5ec]">
              Guess the Frequency
            </h3>
            <p className="text-xs sm:text-sm text-[#d4cbbd] max-w-lg">
              Sweep the Meridian dial until the static clears into a pure wave, then lock in your
              guess across 5 rounds to score up to 500 points.
            </p>
            <button
              type="button"
              onClick={startNewGame}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-full bg-[#faf5ec] text-[#0c0b0e] hover:bg-[#e6c79c] transition-colors cursor-pointer whitespace-nowrap shadow-[0_6px_18px_rgba(250,245,236,0.14)]"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Start Game</span>
            </button>
          </div>
        )}
      </div>

      {/* Meridian Slider Dial & Signal Strength Bar */}
      {gameState !== 'GAME_OVER' && (
        <div className="rounded-xl border border-[#faf5ec]/10 bg-[#0b0a0e]/85 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#9b9284]">
                Dial Readout
              </p>
              <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#faf5ec]">
                {guessFreq.toFixed(2)}{' '}
                <span className="text-xs font-normal text-[#b8afa2]">MHz</span>
              </p>
            </div>

            <div className="text-right">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#9b9284]">
                Signal Clarity
              </p>
              <p
                className={`font-mono text-sm font-semibold tabular-nums ${
                  gameState === 'TITLE_MENU'
                    ? 'text-[#9b9284]'
                    : signalCue.strength >= 0.8
                      ? 'text-[#b8cca9]'
                      : signalCue.strength >= 0.45
                        ? 'text-[#e6c79c]'
                        : 'text-[#e58d63]'
                }`}
              >
                {gameState === 'TITLE_MENU'
                  ? 'Standby'
                  : `${signalCue.label} · ${Math.round(signalCue.strength * 100)}%`}
              </p>
            </div>
          </div>

          {/* Segmented Signal Strength Bar */}
          <div className="h-2 w-full rounded-full bg-[#1a181e] overflow-hidden" aria-hidden="true">
            <div
              className="h-full rounded-full transition-[width,background-color] duration-150"
              style={{
                width: `${gameState === 'TITLE_MENU' ? 0 : Math.round(signalCue.strength * 100)}%`,
                backgroundColor:
                  signalCue.strength >= 0.8
                    ? '#b8cca9'
                    : signalCue.strength >= 0.45
                      ? '#e6c79c'
                      : '#e58d63',
              }}
            />
          </div>

          {/* Meridian Slider Track + Target/Guess Reveal Markers */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#9b9284]">
              <span>38.00 MHz</span>
              <span>43.00 MHz</span>
              <span>48.00 MHz</span>
            </div>

            <div className="relative py-1">
              <label htmlFor="arcade-frequency-slider" className="sr-only">
                Guess the hidden target frequency in megahertz
              </label>
              <input
                id="arcade-frequency-slider"
                type="range"
                min={MIN_FREQ}
                max={MAX_FREQ}
                step={0.05}
                disabled={gameState !== 'PLAYING'}
                value={guessFreq}
                onChange={(e) => setGuessFreq(parseFloat(e.target.value))}
                className="meridian-slider w-full disabled:opacity-65"
              />

              {gameState === 'ROUND_SUMMARY' && lastResult && (
                <div
                  className="pointer-events-none relative h-4 mt-1"
                  aria-hidden="true"
                >
                  <div
                    style={{ left: `${freqToPercent(lastResult.target)}%` }}
                    className="absolute -translate-x-1/2 flex flex-col items-center"
                  >
                    <span className="h-2.5 w-0.5 bg-[#e58d63]" />
                    <span className="font-mono text-[10px] text-[#e58d63] whitespace-nowrap">
                      Target {lastResult.target.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Action Row */}
          {gameState === 'PLAYING' && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => nudgeFreq(-0.05)}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-[#faf5ec]/14 bg-[#111014] text-[#faf5ec] hover:border-[#e6c79c]/60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  -0.05 MHz
                </button>
                <button
                  type="button"
                  onClick={() => nudgeFreq(0.05)}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-[#faf5ec]/14 bg-[#111014] text-[#faf5ec] hover:border-[#e6c79c]/60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  +0.05 MHz
                </button>
              </div>

              <button
                type="button"
                onClick={lockGuess}
                className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2.5 text-sm font-semibold rounded-full bg-[#faf5ec] text-[#0c0b0e] hover:bg-[#e6c79c] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Lock Frequency</span>
              </button>
            </div>
          )}

          {/* Round Result Reveal */}
          {gameState === 'ROUND_SUMMARY' && lastResult && (
            <div className="pt-4 border-t border-[#faf5ec]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 font-mono text-xs tabular-nums">
                <p className="text-[#e6c79c] font-semibold">
                  Round {lastResult.round} · {lastResult.rating} (+{lastResult.points} pts)
                </p>
                <p className="text-[#d4cbbd]">
                  Target {lastResult.target.toFixed(2)} MHz · Your Guess{' '}
                  {lastResult.guess.toFixed(2)} MHz · Off by ±{lastResult.diff.toFixed(2)} MHz
                </p>
              </div>

              <button
                type="button"
                onClick={advanceRound}
                className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2.5 text-sm font-semibold rounded-full bg-[#e6c79c] text-[#0c0b0e] hover:bg-[#faf5ec] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Radio className="w-4 h-4" aria-hidden="true" />
                <span>Next Round</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Final 5-Round Summary */}
      {gameState === 'GAME_OVER' && (
        <div className="rounded-xl border border-[#faf5ec]/12 bg-[#0b0a0e]/85 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#faf5ec]/10">
            <div className="space-y-1">
              <p className="font-mono text-xs text-[#b8cca9] uppercase tracking-[0.12em]">
                Session Complete
              </p>
              <h3 className="font-valley text-3xl font-normal text-[#faf5ec] tabular-nums">
                Final Score: {totalScore} / {TOTAL_ROUNDS * 100}
              </h3>
              <p className="font-mono text-xs text-[#b8afa2] tabular-nums">
                Best {Math.max(bestScore, totalScore)} · Average Error ±{avgDiff.toFixed(2)} MHz
              </p>
            </div>

            <button
              type="button"
              onClick={startNewGame}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2.5 text-sm font-semibold rounded-full bg-[#faf5ec] text-[#0c0b0e] hover:bg-[#e6c79c] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Play Again</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            {results.map((item) => (
              <div
                key={item.round}
                className="rounded-xl border border-[#faf5ec]/10 bg-[#111014] p-3.5 space-y-1 font-mono text-xs tabular-nums"
              >
                <div className="flex items-center justify-between text-[#9b9284]">
                  <span>R{item.round}</span>
                  <span className="text-[#faf5ec] font-semibold">+{item.points}</span>
                </div>
                <p className="text-[#e6c79c]">{item.rating}</p>
                <p className="text-[11px] text-[#b8afa2]">
                  {item.guess.toFixed(2)} / {item.target.toFixed(2)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
