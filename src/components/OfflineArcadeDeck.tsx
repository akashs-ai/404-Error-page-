import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Download,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { audioEngine } from '../lib/audioEngine';
import { GuessFrequencyGame } from './GuessFrequencyGame';

type GameId = 'frequency' | 'runner' | 'snake' | 'memory';
type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface HighScores {
  frequency: number;
  runner: number;
  snake: number;
  memory: number;
}

interface StationRecord {
  score: number;
  callsign: string;
  updatedAt: string;
}

type StationRecords = Record<GameId, StationRecord>;

interface OfflineArcadeDeckProps {
  isOnline: boolean;
  reduceMotion: boolean;
  onActivePlayChange?: (playing: boolean) => void;
}

const SCORE_STORAGE_KEY = 'meridian404_arcade_scores_v1';
const STATION_RECORDS_CACHE_KEY = 'meridian404_station_records_v1';

function loadHighScores(): HighScores {
  try {
    const raw = window.localStorage.getItem(SCORE_STORAGE_KEY);
    if (!raw) return { frequency: 0, runner: 0, snake: 0, memory: 0 };
    const parsed = JSON.parse(raw) as Partial<HighScores>;
    return {
      frequency: typeof parsed.frequency === 'number' ? parsed.frequency : 0,
      runner: typeof parsed.runner === 'number' ? parsed.runner : 0,
      snake: typeof parsed.snake === 'number' ? parsed.snake : 0,
      memory: typeof parsed.memory === 'number' ? parsed.memory : 0,
    };
  } catch {
    return { frequency: 0, runner: 0, snake: 0, memory: 0 };
  }
}

function saveHighScores(scores: HighScores): void {
  try {
    window.localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(scores));
  } catch {
    // Ignore storage errors in private browsing modes
  }
}

/* ============================================================================
 * GAME 1: SIGNAL RUNNER (60fps Offline Canvas Endless Runner)
 * ========================================================================== */

interface RunnerObstacle {
  x: number;
  w: number;
  h: number;
  kind: 'pylon' | 'double' | 'drone';
  yOffset: number;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface SubGameProps {
  bestScore: number;
  onBestScore: (score: number) => void;
  sfxEnabled: boolean;
  reduceMotion: boolean;
  onPlayingChange: (playing: boolean) => void;
}

const RUNNER_W = 760;
const RUNNER_H = 240;
const GROUND_Y = 198;
const PLAYER_X = 82;
const STAND_W = 24;
const STAND_H = 34;
const DUCK_W = 34;
const DUCK_H = 18;

const SignalRunnerGame: React.FC<SubGameProps> = ({
  bestScore,
  onBestScore,
  sfxEnabled,
  reduceMotion,
  onPlayingChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);

  const stateRef = useRef<GameState>('TITLE_MENU');
  const sfxRef = useRef(sfxEnabled);
  sfxRef.current = sfxEnabled;
  const bestRef = useRef(bestScore);
  bestRef.current = bestScore;

  const simRef = useRef({
    playerY: GROUND_Y - STAND_H,
    vy: 0,
    ducking: false,
    speed: 320,
    distance: 0,
    lastMilestone: 0,
    spawnTimer: 1.0,
    obstacles: [] as RunnerObstacle[],
    particles: [] as DustParticle[],
    trail: [] as number[],
    gridOffset: 0,
  });

  useEffect(() => {
    stateRef.current = gameState;
    onPlayingChange(gameState === 'PLAYING');
    return () => onPlayingChange(false);
  }, [gameState, onPlayingChange]);

  const resetSim = useCallback(() => {
    simRef.current = {
      playerY: GROUND_Y - STAND_H,
      vy: 0,
      ducking: false,
      speed: 320,
      distance: 0,
      lastMilestone: 0,
      spawnTimer: 0.9,
      obstacles: [],
      particles: [],
      trail: [],
      gridOffset: 0,
    };
    setScore(0);
  }, []);

  const startGame = useCallback(() => {
    resetSim();
    setGameState('PLAYING');
    if (sfxRef.current) audioEngine.playGameJump();
  }, [resetSim]);

  const triggerJump = useCallback(() => {
    if (stateRef.current === 'TITLE_MENU' || stateRef.current === 'GAME_OVER') {
      startGame();
      return;
    }
    if (stateRef.current === 'PAUSED') {
      setGameState('PLAYING');
      return;
    }
    const sim = simRef.current;
    const targetGround = GROUND_Y - (sim.ducking ? DUCK_H : STAND_H);
    if (sim.playerY >= targetGround - 2) {
      sim.ducking = false;
      sim.playerY = GROUND_Y - STAND_H;
      sim.vy = -560;
      if (sfxRef.current) audioEngine.playGameJump();
      if (!reduceMotion) {
        for (let i = 0; i < 6; i++) {
          sim.particles.push({
            x: PLAYER_X + 6 + Math.random() * 12,
            y: GROUND_Y - 2,
            vx: -40 - Math.random() * 90,
            vy: -20 - Math.random() * 70,
            life: 1,
          });
        }
      }
    }
  }, [startGame, reduceMotion]);

  const setDuck = useCallback((active: boolean) => {
    if (stateRef.current !== 'PLAYING') return;
    const sim = simRef.current;
    sim.ducking = active;
    if (active && sim.playerY < GROUND_Y - DUCK_H) {
      sim.vy = Math.max(sim.vy, 360);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (stateRef.current === 'PLAYING' || stateRef.current === 'PAUSED' || stateRef.current === 'GAME_OVER') {
          e.preventDefault();
          triggerJump();
        }
      } else if (e.code === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        if (stateRef.current === 'PLAYING') {
          e.preventDefault();
          setDuck(true);
        }
      } else if (e.key === 'p' || e.key === 'P') {
        if (stateRef.current === 'PLAYING') {
          e.preventDefault();
          setGameState('PAUSED');
        } else if (stateRef.current === 'PAUSED') {
          e.preventDefault();
          setGameState('PLAYING');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        setDuck(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [triggerJump, setDuck]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = RUNNER_W * dpr;
    canvas.height = RUNNER_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let lastTime = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const sim = simRef.current;

      if (stateRef.current === 'PLAYING') {
        sim.speed = Math.min(620, sim.speed + dt * 11);
        sim.distance += sim.speed * dt * 0.045;
        const currentScore = Math.floor(sim.distance);
        setScore(currentScore);

        if (currentScore > 0 && Math.floor(currentScore / 100) > sim.lastMilestone) {
          sim.lastMilestone = Math.floor(currentScore / 100);
          if (sfxRef.current) audioEngine.playGameScore();
        }

        sim.gridOffset = (sim.gridOffset + sim.speed * dt) % 44;

        // Player gravity
        const pH = sim.ducking ? DUCK_H : STAND_H;
        const groundTop = GROUND_Y - pH;
        sim.vy += 1680 * dt;
        sim.playerY += sim.vy * dt;
        if (sim.playerY >= groundTop) {
          sim.playerY = groundTop;
          sim.vy = 0;
        }

        // Record subtle oscilloscope trail
        sim.trail.unshift(sim.playerY + pH * 0.5);
        if (sim.trail.length > 26) sim.trail.pop();

        // Spawn obstacles
        sim.spawnTimer -= dt;
        if (sim.spawnTimer <= 0) {
          const roll = Math.random();
          if (roll < 0.48) {
            sim.obstacles.push({
              x: RUNNER_W + 20,
              w: 16,
              h: 28 + Math.random() * 20,
              kind: 'pylon',
              yOffset: 0,
            });
          } else if (roll < 0.78) {
            sim.obstacles.push({
              x: RUNNER_W + 20,
              w: 32,
              h: 26 + Math.random() * 14,
              kind: 'double',
              yOffset: 0,
            });
          } else {
            // Mid-air interference bar — player can duck underneath or jump over
            sim.obstacles.push({
              x: RUNNER_W + 20,
              w: 38,
              h: 16,
              kind: 'drone',
              yOffset: 24,
            });
          }
          const minGap = Math.max(0.68, 1.38 - (sim.speed - 320) / 560);
          sim.spawnTimer = minGap + Math.random() * 0.62;
        }

        // Update obstacles + collision check
        const pW = sim.ducking ? DUCK_W : STAND_W;
        const pBox = {
          x: PLAYER_X + 4,
          y: sim.playerY + 4,
          w: pW - 8,
          h: pH - 6,
        };

        for (let i = sim.obstacles.length - 1; i >= 0; i--) {
          const obs = sim.obstacles[i];
          obs.x -= sim.speed * dt;
          if (obs.x + obs.w < -20) {
            sim.obstacles.splice(i, 1);
            continue;
          }
          const obsTop = GROUND_Y - obs.h - obs.yOffset;
          const hit =
            pBox.x < obs.x + obs.w - 3 &&
            pBox.x + pBox.w > obs.x + 3 &&
            pBox.y < obsTop + obs.h - 2 &&
            pBox.y + pBox.h > obsTop + 2;

          if (hit) {
            if (sfxRef.current) audioEngine.playGameCrash();
            if (currentScore > bestRef.current) {
              onBestScore(currentScore);
            }
            setGameState('GAME_OVER');
            break;
          }
        }

        // Update dust particles
        for (let i = sim.particles.length - 1; i >= 0; i--) {
          const pt = sim.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt * 2.6;
          if (pt.life <= 0) sim.particles.splice(i, 1);
        }
      }

      // Render CRT obsidian frame
      ctx.fillStyle = '#0c0a07';
      ctx.fillRect(0, 0, RUNNER_W, RUNNER_H);

      // Subtle calibration grid lines
      ctx.strokeStyle = 'rgba(217, 184, 146, 0.06)';
      ctx.lineWidth = 1;
      for (let y = 40; y < GROUND_Y; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(RUNNER_W, y);
        ctx.stroke();
      }
      for (let x = -sim.gridOffset; x < RUNNER_W; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, GROUND_Y);
        ctx.stroke();
      }

      // Ground baseline + moving frequency ticks
      ctx.strokeStyle = '#5c4b3a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(RUNNER_W, GROUND_Y);
      ctx.stroke();

      ctx.fillStyle = '#47392b';
      for (let x = -sim.gridOffset; x < RUNNER_W; x += 22) {
        const tall = Math.floor((x + sim.gridOffset) / 22) % 2 === 0;
        ctx.fillRect(x, GROUND_Y + 4, 1.5, tall ? 8 : 4);
      }

      // Signal trace wake behind player
      if (sim.trail.length > 1) {
        ctx.strokeStyle = 'rgba(217, 184, 146, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        sim.trail.forEach((ty, idx) => {
          const tx = PLAYER_X - idx * 3.5;
          if (idx === 0) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        });
        ctx.stroke();
      }

      // Dust particles
      sim.particles.forEach((pt) => {
        ctx.fillStyle = `rgba(217, 184, 146, ${Math.max(0, pt.life * 0.65)})`;
        ctx.fillRect(pt.x, pt.y, 3, 3);
      });

      // Obstacles
      sim.obstacles.forEach((obs) => {
        const top = GROUND_Y - obs.h - obs.yOffset;
        if (obs.kind === 'drone') {
          ctx.fillStyle = '#c47a52';
          ctx.fillRect(obs.x, top, obs.w, obs.h);
          ctx.fillStyle = '#f4ece2';
          ctx.fillRect(obs.x + 5, top + 5, obs.w - 10, 2);
          ctx.fillRect(obs.x + 9, top + 10, obs.w - 18, 2);
        } else if (obs.kind === 'double') {
          ctx.fillStyle = '#c47a52';
          ctx.fillRect(obs.x, top, 13, obs.h);
          ctx.fillRect(obs.x + 19, top + 5, 13, obs.h - 5);
          ctx.fillStyle = '#f4ece2';
          ctx.fillRect(obs.x + 3, top + 3, 7, 2);
          ctx.fillRect(obs.x + 22, top + 8, 7, 2);
        } else {
          ctx.fillStyle = '#c47a52';
          ctx.fillRect(obs.x, top, obs.w, obs.h);
          ctx.fillStyle = '#f4ece2';
          ctx.fillRect(obs.x + 3, top + 3, obs.w - 6, 3);
        }
      });

      // Player beacon silhouette
      const pW = sim.ducking ? DUCK_W : STAND_W;
      const pH = sim.ducking ? DUCK_H : STAND_H;
      ctx.fillStyle = '#f4ece2';
      ctx.fillRect(PLAYER_X, sim.playerY, pW, pH);
      ctx.fillStyle = '#120f0b';
      ctx.fillRect(PLAYER_X + pW - 9, sim.playerY + 5, 5, 4);
      ctx.fillStyle = '#d9b892';
      ctx.fillRect(PLAYER_X + 3, sim.playerY + pH - 5, pW - 6, 2.5);

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [onBestScore]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums text-[#b9a993]">
        <div className="flex items-center gap-2">
          <span className="text-[#f4ece2] font-semibold">Score {score}</span>
          <span aria-hidden="true">·</span>
          <span>Best {Math.max(bestScore, score)}</span>
          <span aria-hidden="true">·</span>
          <span>
            {gameState === 'PLAYING'
              ? 'Active'
              : gameState === 'PAUSED'
                ? 'Paused'
                : gameState === 'GAME_OVER'
                  ? 'Carrier Hit'
                  : 'Ready'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {gameState === 'PLAYING' && (
            <button
              type="button"
              onClick={() => setGameState('PAUSED')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#352b21] bg-[#120f0b] text-[#f4ece2] hover:border-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pause</span>
            </button>
          )}
          {gameState === 'PAUSED' && (
            <button
              type="button"
              onClick={() => setGameState('PLAYING')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#d9b892] text-[#120f0b] font-semibold hover:bg-[#f4ece2] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Resume</span>
            </button>
          )}
          {(gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'GAME_OVER') && (
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#352b21] bg-[#120f0b] text-[#f4ece2] hover:border-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restart</span>
            </button>
          )}
        </div>
      </div>

      <div className="relative rounded-md border border-[#2f261d] bg-[#0c0a07] overflow-hidden select-none">
        <canvas
          ref={canvasRef}
          onClick={triggerJump}
          aria-label="Signal Runner game canvas"
          className="block w-full h-[200px] sm:h-[240px] cursor-pointer touch-manipulation"
        />

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#0c0a07]/80 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <h3 className="font-display text-2xl uppercase tracking-wide text-[#f4ece2]">
              Signal Runner
            </h3>
            <p className="text-xs sm:text-sm text-[#cbbda8] max-w-md">
              Jump over copper static pylons and duck beneath low-band drones. Press Space or Up to
              jump, Down to duck.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#f4ece2] text-[#120f0b] hover:bg-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Start Game</span>
            </button>
          </div>
        )}

        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 bg-[#0c0a07]/75 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <p className="font-display text-2xl uppercase tracking-wide text-[#f4ece2]">Paused</p>
            <button
              type="button"
              onClick={() => setGameState('PLAYING')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#f4ece2] text-[#120f0b] hover:bg-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Resume</span>
            </button>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#0c0a07]/84 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <p className="font-mono text-xs text-[#e07a52] uppercase">Signal Interrupted</p>
            <h3 className="font-display text-2xl uppercase tracking-wide text-[#f4ece2] tabular-nums">
              Final Score: {score}
            </h3>
            <p className="font-mono text-xs text-[#b9a993] tabular-nums">
              Best Record: {Math.max(bestScore, score)}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#f4ece2] text-[#120f0b] hover:bg-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Play Again</span>
            </button>
          </div>
        )}
      </div>

      {/* Touch & Mouse Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => triggerJump()}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold rounded-md bg-[#d9b892] text-[#120f0b] hover:bg-[#f4ece2] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap touch-manipulation"
          >
            <ArrowUp className="w-4 h-4" aria-hidden="true" />
            <span>Jump</span>
          </button>
          <button
            type="button"
            onPointerDown={() => setDuck(true)}
            onPointerUp={() => setDuck(false)}
            onPointerLeave={() => setDuck(false)}
            onPointerCancel={() => setDuck(false)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-medium rounded-md border border-[#352b21] bg-[#120f0b] text-[#f4ece2] hover:border-[#d9b892] active:bg-[#241d15] transition-colors cursor-pointer whitespace-nowrap touch-manipulation"
          >
            <ArrowDown className="w-4 h-4" aria-hidden="true" />
            <span>Duck</span>
          </button>
        </div>
        <p className="text-xs font-mono text-[#8e7f6d]">
          Space / Up to jump · Down to duck · P to pause
        </p>
      </div>
    </div>
  );
};

/* ============================================================================
 * GAME 2: TRUNK SNAKE (Offline Switchboard Grid Snake)
 * ========================================================================== */

interface GridPoint {
  x: number;
  y: number;
}

const SNAKE_COLS = 20;
const SNAKE_ROWS = 12;
const SNAKE_CELL = 28;
const SNAKE_W = SNAKE_COLS * SNAKE_CELL;
const SNAKE_H = SNAKE_ROWS * SNAKE_CELL;

function spawnFood(occupied: GridPoint[]): GridPoint {
  const taken = new Set(occupied.map((p) => `${p.x},${p.y}`));
  const open: GridPoint[] = [];
  for (let y = 0; y < SNAKE_ROWS; y++) {
    for (let x = 0; x < SNAKE_COLS; x++) {
      if (!taken.has(`${x},${y}`)) open.push({ x, y });
    }
  }
  if (open.length === 0) return { x: 0, y: 0 };
  return open[Math.floor(Math.random() * open.length)];
}

const TrunkSnakeGame: React.FC<SubGameProps> = ({
  bestScore,
  onBestScore,
  sfxEnabled,
  onPlayingChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);

  const stateRef = useRef<GameState>('TITLE_MENU');
  const sfxRef = useRef(sfxEnabled);
  sfxRef.current = sfxEnabled;
  const bestRef = useRef(bestScore);
  bestRef.current = bestScore;

  const snakeRef = useRef({
    body: [
      { x: 6, y: 6 },
      { x: 5, y: 6 },
      { x: 4, y: 6 },
    ] as GridPoint[],
    dir: { x: 1, y: 0 },
    queue: [] as GridPoint[],
    food: { x: 14, y: 6 } as GridPoint,
    score: 0,
    tickAccum: 0,
  });

  useEffect(() => {
    stateRef.current = gameState;
    onPlayingChange(gameState === 'PLAYING');
    return () => onPlayingChange(false);
  }, [gameState, onPlayingChange]);

  const startGame = useCallback(() => {
    const initialBody = [
      { x: 6, y: 6 },
      { x: 5, y: 6 },
      { x: 4, y: 6 },
    ];
    snakeRef.current = {
      body: initialBody,
      dir: { x: 1, y: 0 },
      queue: [],
      food: spawnFood(initialBody),
      score: 0,
      tickAccum: 0,
    };
    setScore(0);
    setGameState('PLAYING');
    if (sfxRef.current) audioEngine.playGameJump();
  }, []);

  const queueDirection = useCallback((dx: number, dy: number) => {
    if (stateRef.current === 'TITLE_MENU') {
      startGame();
    }
    if (stateRef.current !== 'PLAYING') return;
    const s = snakeRef.current;
    const last = s.queue.length > 0 ? s.queue[s.queue.length - 1] : s.dir;
    if (last.x === -dx && last.y === -dy) return;
    if (last.x === dx && last.y === dy) return;
    if (s.queue.length < 2) {
      s.queue.push({ x: dx, y: dy });
    }
  }, [startGame]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;

      if (stateRef.current !== 'PLAYING' && stateRef.current !== 'PAUSED') return;

      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        queueDirection(0, -1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        queueDirection(0, 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        queueDirection(-1, 0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        queueDirection(1, 0);
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queueDirection]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SNAKE_W * dpr;
    canvas.height = SNAKE_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let lastTime = performance.now();

    const stepLoop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = snakeRef.current;

      if (stateRef.current === 'PLAYING') {
        const stepSec = Math.max(0.075, 0.145 - s.score * 0.0022);
        s.tickAccum += dt;
        while (s.tickAccum >= stepSec) {
          s.tickAccum -= stepSec;
          if (s.queue.length > 0) {
            s.dir = s.queue.shift()!;
          }
          const head = s.body[0];
          const next = { x: head.x + s.dir.x, y: head.y + s.dir.y };

          const hitWall =
            next.x < 0 || next.x >= SNAKE_COLS || next.y < 0 || next.y >= SNAKE_ROWS;
          const willEat = next.x === s.food.x && next.y === s.food.y;
          const bodyToCheck = willEat ? s.body : s.body.slice(0, -1);
          const hitSelf = bodyToCheck.some((seg) => seg.x === next.x && seg.y === next.y);

          if (hitWall || hitSelf) {
            if (sfxRef.current) audioEngine.playGameCrash();
            if (s.score > bestRef.current) {
              onBestScore(s.score);
            }
            setGameState('GAME_OVER');
            break;
          }

          s.body.unshift(next);
          if (willEat) {
            s.score += 10;
            setScore(s.score);
            if (s.score > bestRef.current) {
              onBestScore(s.score);
            }
            if (sfxRef.current) audioEngine.playGameScore();
            s.food = spawnFood(s.body);
          } else {
            s.body.pop();
          }
        }
      }

      // Render switchboard matrix
      ctx.fillStyle = '#0c0a07';
      ctx.fillRect(0, 0, SNAKE_W, SNAKE_H);

      ctx.strokeStyle = 'rgba(217, 184, 146, 0.07)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= SNAKE_COLS; x++) {
        ctx.beginPath();
        ctx.moveTo(x * SNAKE_CELL, 0);
        ctx.lineTo(x * SNAKE_CELL, SNAKE_H);
        ctx.stroke();
      }
      for (let y = 0; y <= SNAKE_ROWS; y++) {
        ctx.beginPath();
        ctx.moveTo(0, y * SNAKE_CELL);
        ctx.lineTo(SNAKE_W, y * SNAKE_CELL);
        ctx.stroke();
      }

      // Pulsing copper 404 packet node
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
      const fx = s.food.x * SNAKE_CELL + SNAKE_CELL / 2;
      const fy = s.food.y * SNAKE_CELL + SNAKE_CELL / 2;
      ctx.fillStyle = `rgba(196, 122, 82, ${0.22 + pulse * 0.18})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 11 + pulse * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e07a52';
      ctx.fillRect(s.food.x * SNAKE_CELL + 6, s.food.y * SNAKE_CELL + 6, SNAKE_CELL - 12, SNAKE_CELL - 12);

      // Draw cable body
      s.body.forEach((seg, idx) => {
        const pad = idx === 0 ? 2 : 3.5;
        ctx.fillStyle = idx === 0 ? '#f4ece2' : idx % 2 === 0 ? '#d9b892' : '#b8946e';
        ctx.fillRect(
          seg.x * SNAKE_CELL + pad,
          seg.y * SNAKE_CELL + pad,
          SNAKE_CELL - pad * 2,
          SNAKE_CELL - pad * 2
        );
      });

      rafId = window.requestAnimationFrame(stepLoop);
    };

    rafId = window.requestAnimationFrame(stepLoop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onBestScore]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums text-[#b9a993]">
        <div className="flex items-center gap-2">
          <span className="text-[#f4ece2] font-semibold">Score {score}</span>
          <span aria-hidden="true">·</span>
          <span>Best {Math.max(bestScore, score)}</span>
          <span aria-hidden="true">·</span>
          <span>
            {gameState === 'PLAYING'
              ? 'Active'
              : gameState === 'PAUSED'
                ? 'Paused'
                : gameState === 'GAME_OVER'
                  ? 'Line Shorted'
                  : 'Ready'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {gameState === 'PLAYING' && (
            <button
              type="button"
              onClick={() => setGameState('PAUSED')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#352b21] bg-[#120f0b] text-[#f4ece2] hover:border-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pause</span>
            </button>
          )}
          {gameState === 'PAUSED' && (
            <button
              type="button"
              onClick={() => setGameState('PLAYING')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#d9b892] text-[#120f0b] font-semibold hover:bg-[#f4ece2] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Resume</span>
            </button>
          )}
          {(gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'GAME_OVER') && (
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#352b21] bg-[#120f0b] text-[#f4ece2] hover:border-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restart</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        <div className="md:col-span-8 relative rounded-md border border-[#2f261d] bg-[#0c0a07] overflow-hidden select-none">
          <canvas
            ref={canvasRef}
            onTouchStart={(e) => {
              const t = e.touches[0];
              touchStartRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              if (!touchStartRef.current) return;
              const t = e.changedTouches[0];
              const dx = t.clientX - touchStartRef.current.x;
              const dy = t.clientY - touchStartRef.current.y;
              touchStartRef.current = null;
              if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return;
              if (Math.abs(dx) > Math.abs(dy)) {
                queueDirection(dx > 0 ? 1 : -1, 0);
              } else {
                queueDirection(0, dy > 0 ? 1 : -1);
              }
            }}
            aria-label="Trunk Snake game canvas"
            className="block w-full aspect-[20/12] touch-none"
          />

          {gameState === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-[#0c0a07]/82 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <h3 className="font-display text-2xl uppercase tracking-wide text-[#f4ece2]">
                Trunk Snake
              </h3>
              <p className="text-xs sm:text-sm text-[#cbbda8] max-w-sm">
                Route the glowing patch line across the switchboard to recover copper packets
                without hitting walls or crossing your own cable.
              </p>
              <button
                type="button"
                onClick={startGame}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#f4ece2] text-[#120f0b] hover:bg-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>Start Game</span>
              </button>
            </div>
          )}

          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 bg-[#0c0a07]/75 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <p className="font-display text-2xl uppercase tracking-wide text-[#f4ece2]">Paused</p>
              <button
                type="button"
                onClick={() => setGameState('PLAYING')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#f4ece2] text-[#120f0b] hover:bg-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>Resume</span>
              </button>
            </div>
          )}

          {gameState === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-[#0c0a07]/85 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <p className="font-mono text-xs text-[#e07a52] uppercase">Circuit Shorted</p>
              <h3 className="font-display text-2xl uppercase tracking-wide text-[#f4ece2] tabular-nums">
                Final Score: {score}
              </h3>
              <p className="font-mono text-xs text-[#b9a993] tabular-nums">
                Best Record: {Math.max(bestScore, score)}
              </p>
              <button
                type="button"
                onClick={startGame}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#f4ece2] text-[#120f0b] hover:bg-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Play Again</span>
              </button>
            </div>
          )}
        </div>

        {/* Ergonomic Touch / Click D-Pad */}
        <div className="md:col-span-4 flex flex-col items-center justify-center gap-3">
          <p className="text-xs font-mono text-[#8e7f6d] text-center">
            Arrow keys, WASD, swipe, or D-pad
          </p>
          <div className="grid grid-cols-3 gap-2 w-[156px]">
            <div />
            <button
              type="button"
              aria-label="Move up"
              onClick={() => queueDirection(0, -1)}
              className="h-12 w-12 rounded-md border border-[#352b21] bg-[#120f0b] text-[#f4ece2] hover:border-[#d9b892] active:bg-[#241d15] grid place-items-center cursor-pointer touch-manipulation"
            >
              <ArrowUp className="w-5 h-5" aria-hidden="true" />
            </button>
            <div />
            <button
              type="button"
              aria-label="Move left"
              onClick={() => queueDirection(-1, 0)}
              className="h-12 w-12 rounded-md border border-[#352b21] bg-[#120f0b] text-[#f4ece2] hover:border-[#d9b892] active:bg-[#241d15] grid place-items-center cursor-pointer touch-manipulation"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Move down"
              onClick={() => queueDirection(0, 1)}
              className="h-12 w-12 rounded-md border border-[#352b21] bg-[#120f0b] text-[#f4ece2] hover:border-[#d9b892] active:bg-[#241d15] grid place-items-center cursor-pointer touch-manipulation"
            >
              <ArrowDown className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Move right"
              onClick={() => queueDirection(1, 0)}
              className="h-12 w-12 rounded-md border border-[#352b21] bg-[#120f0b] text-[#f4ece2] hover:border-[#d9b892] active:bg-[#241d15] grid place-items-center cursor-pointer touch-manipulation"
            >
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * GAME 3: RELAY MEMORY (4-Channel Frequency Sequence Recall)
 * ========================================================================== */

const RELAY_PADS = [
  { id: 0, key: '1', label: '38.4 MHz', name: 'Alpha', freq: 329.63, accent: '#d9b892' },
  { id: 1, key: '2', label: '40.4 MHz', name: 'Vault', freq: 392.0, accent: '#e07a52' },
  { id: 2, key: '3', label: '42.8 MHz', name: 'Relay', freq: 493.88, accent: '#b8cca9' },
  { id: 3, key: '4', label: '46.2 MHz', name: 'North', freq: 587.33, accent: '#f4ece2' },
] as const;

function PadGlyph({ id }: { id: number }) {
  if (id === 0) {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-none stroke-current" strokeWidth="1.8" aria-hidden="true">
        <circle cx="12" cy="12" r="7" />
      </svg>
    );
  }
  if (id === 1) {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-none stroke-current" strokeWidth="1.8" aria-hidden="true">
        <polygon points="12,5 19,18 5,18" />
      </svg>
    );
  }
  if (id === 2) {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-none stroke-current" strokeWidth="1.8" aria-hidden="true">
        <polygon points="12,4 20,12 12,20 4,12" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6 fill-none stroke-current" strokeWidth="1.8" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" />
    </svg>
  );
}

const RelayMemoryGame: React.FC<SubGameProps> = ({
  bestScore,
  onBestScore,
  sfxEnabled,
  onPlayingChange,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [sequence, setSequence] = useState<number[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [phase, setPhase] = useState<'WATCH' | 'INPUT' | 'SUCCESS'>('WATCH');
  const [litPad, setLitPad] = useState<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const sfxRef = useRef(sfxEnabled);
  sfxRef.current = sfxEnabled;

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    onPlayingChange(gameState === 'PLAYING');
    return () => {
      onPlayingChange(false);
    };
  }, [gameState, onPlayingChange]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const playSequence = useCallback(
    (seq: number[]) => {
      clearTimers();
      setPhase('WATCH');
      setStepIndex(0);
      const pace = Math.max(320, 560 - seq.length * 22);
      const litDuration = Math.floor(pace * 0.65);

      seq.forEach((padId, idx) => {
        const startMs = 360 + idx * pace;
        const t1 = window.setTimeout(() => {
          setLitPad(padId);
          if (sfxRef.current) {
            audioEngine.playPadTone(RELAY_PADS[padId].freq, litDuration);
          }
        }, startMs);
        const t2 = window.setTimeout(() => {
          setLitPad(null);
        }, startMs + litDuration);
        timersRef.current.push(t1, t2);
      });

      const doneId = window.setTimeout(() => {
        setLitPad(null);
        setPhase('INPUT');
      }, 360 + seq.length * pace + 80);
      timersRef.current.push(doneId);
    },
    [clearTimers]
  );

  const startGame = useCallback(() => {
    const first = Math.floor(Math.random() * 4);
    const nextSeq = [first];
    setSequence(nextSeq);
    setGameState('PLAYING');
    playSequence(nextSeq);
  }, [playSequence]);

  const handlePadPress = useCallback(
    (padId: number) => {
      if (gameState !== 'PLAYING' || phase !== 'INPUT') return;

      setLitPad(padId);
      if (sfxRef.current) {
        audioEngine.playPadTone(RELAY_PADS[padId].freq, 170);
      }
      const unlit = window.setTimeout(() => setLitPad(null), 170);
      timersRef.current.push(unlit);

      if (sequence[stepIndex] !== padId) {
        if (sfxRef.current) audioEngine.playGameCrash();
        const completedRounds = Math.max(0, sequence.length - 1);
        if (completedRounds > bestScore) {
          onBestScore(completedRounds);
        }
        clearTimers();
        setLitPad(null);
        setGameState('GAME_OVER');
        return;
      }

      const nextIndex = stepIndex + 1;
      if (nextIndex >= sequence.length) {
        const cleared = sequence.length;
        if (cleared > bestScore) {
          onBestScore(cleared);
        }
        setPhase('SUCCESS');
        const nextRoundTimer = window.setTimeout(() => {
          if (sfxRef.current) audioEngine.playGameScore();
          const extended = [...sequence, Math.floor(Math.random() * 4)];
          setSequence(extended);
          playSequence(extended);
        }, 420);
        timersRef.current.push(nextRoundTimer);
      } else {
        setStepIndex(nextIndex);
      }
    },
    [gameState, phase, sequence, stepIndex, bestScore, onBestScore, clearTimers, playSequence]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
      if (gameState !== 'PLAYING' || phase !== 'INPUT') return;
      if (e.key >= '1' && e.key <= '4') {
        e.preventDefault();
        handlePadPress(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, phase, handlePadPress]);

  const completedRounds = gameState === 'PLAYING' ? Math.max(0, sequence.length - 1) : Math.max(0, sequence.length - 1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums text-[#b9a993]">
        <div className="flex items-center gap-2">
          <span className="text-[#f4ece2] font-semibold">
            Round {gameState === 'TITLE_MENU' ? 0 : sequence.length}
          </span>
          <span aria-hidden="true">·</span>
          <span>Best {Math.max(bestScore, completedRounds)}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#d9b892]">
            {gameState === 'TITLE_MENU'
              ? 'Ready'
              : gameState === 'GAME_OVER'
                ? 'Sequence Missed'
                : phase === 'WATCH'
                  ? 'Watch Sequence'
                  : phase === 'SUCCESS'
                    ? 'Round Cleared'
                    : `Your Turn (${stepIndex}/${sequence.length})`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {gameState === 'TITLE_MENU' ? (
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#f4ece2] text-[#120f0b] font-semibold hover:bg-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Start Game</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#352b21] bg-[#120f0b] text-[#f4ece2] hover:border-[#d9b892] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{gameState === 'GAME_OVER' ? 'Play Again' : 'Restart'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {RELAY_PADS.map((pad) => {
          const isLit = litPad === pad.id;
          const canClick = gameState === 'PLAYING' && phase === 'INPUT';
          return (
            <button
              key={pad.id}
              type="button"
              disabled={!canClick}
              onClick={() => handlePadPress(pad.id)}
              style={{
                borderColor: isLit ? pad.accent : undefined,
                boxShadow: isLit ? `0 0 24px ${pad.accent}44` : undefined,
              }}
              className={`min-h-[124px] rounded-lg border p-4 flex flex-col items-center justify-between text-center transition-all duration-150 touch-manipulation ${
                isLit
                  ? 'bg-[#2c2319] text-[#fbf7ee] scale-[0.98]'
                  : canClick
                    ? 'border-[#352b21] bg-[#120f0b] text-[#d9ccb9] hover:border-[#d9b892] hover:bg-[#1b150f] cursor-pointer'
                    : 'border-[#282018] bg-[#100d0a] text-[#8e7f6d] cursor-default'
              }`}
            >
              <span className="font-mono text-[11px] text-[#8e7f6d] tabular-nums">
                Key {pad.key}
              </span>
              <span style={{ color: isLit ? pad.accent : undefined }}>
                <PadGlyph id={pad.id} />
              </span>
              <div>
                <p className="font-mono text-xs font-semibold tabular-nums">{pad.label}</p>
                <p className="text-[11px] text-[#8e7f6d]">{pad.name}</p>
              </div>
            </button>
          );
        })}
      </div>

      <p className="text-xs font-mono text-[#8e7f6d]">
        Watch the glowing channels, then tap the pads or press keys 1–4 in matching order.
      </p>
    </div>
  );
};

/* ============================================================================
 * MAIN OFFLINE ARCADE DECK CONTAINER
 * ========================================================================== */

export const OfflineArcadeDeck: React.FC<OfflineArcadeDeckProps> = ({
  isOnline,
  reduceMotion,
  onActivePlayChange,
}) => {
  const [activeGame, setActiveGame] = useState<GameId>('frequency');
  // Strict Audio Policy: all sound starts muted until explicitly enabled by the visitor.
  const [sfxEnabled, setSfxEnabled] = useState(false);
  const [scores, setScores] = useState<HighScores>(() => loadHighScores());
  const [stationRecords, setStationRecords] = useState<StationRecords | null>(() => {
    try {
      const cached = window.localStorage.getItem(STATION_RECORDS_CACHE_KEY);
      return cached ? (JSON.parse(cached) as StationRecords) : null;
    } catch {
      return null;
    }
  });
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, offlineReady, install } = usePWAInstall();

  useEffect(() => {
    let mounted = true;
    fetch('/api/arcade/scores')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed'))))
      .then((data) => {
        if (mounted && data?.records) {
          setStationRecords(data.records as StationRecords);
          try {
            window.localStorage.setItem(STATION_RECORDS_CACHE_KEY, JSON.stringify(data.records));
          } catch {
            // Ignore storage write errors
          }
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [isOnline]);

  const updateBest = useCallback(
    (game: GameId, nextScore: number) => {
      setScores((prev) => {
        if (nextScore <= prev[game]) return prev;
        const updated = { ...prev, [game]: nextScore };
        saveHighScores(updated);
        return updated;
      });

      const currentServerBest = stationRecords?.[game]?.score ?? 0;
      if (isOnline && nextScore > currentServerBest) {
        fetch('/api/arcade/scores', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            game,
            score: nextScore,
            callsign: 'Night Listener',
          }),
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.records) {
              setStationRecords(data.records as StationRecords);
              try {
                window.localStorage.setItem(
                  STATION_RECORDS_CACHE_KEY,
                  JSON.stringify(data.records)
                );
              } catch {
                // Ignore storage write errors
              }
            }
          })
          .catch(() => undefined);
      }
    },
    [isOnline, stationRecords]
  );

  const handlePlayingChange = useCallback(
    (playing: boolean) => {
      onActivePlayChange?.(playing);
    },
    [onActivePlayChange]
  );

  const activeStationRecord = stationRecords?.[activeGame] ?? null;

  return (
    <section
      id="offline-arcade"
      aria-labelledby="offline-arcade-heading"
      className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 pb-12"
    >
      <div className="relative overflow-hidden rounded-2xl border border-[#faf5ec]/12 bg-[#12090c]/82 backdrop-blur-xl shadow-[0_24px_64px_rgba(0,0,0,0.68)] ring-1 ring-inset ring-white/[0.04] p-6 sm:p-8 space-y-6 transition-colors duration-300 hover:border-[#ff5c61]/30">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#ff5c61]/48 to-transparent"
        />

        {/* Header & Game Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#faf5ec]/10">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#e6c79c] tabular-nums">
              <Gamepad2 className="w-3.5 h-3.5 shrink-0 text-[#ff5c61]" aria-hidden="true" />
              <span>Offline 404 Arcade</span>
              <span aria-hidden="true" className="text-[#faf5ec]/20">
                ·
              </span>
              {!isOnline ? (
                <span className="inline-flex items-center gap-1 text-[#ff5c61]">
                  <WifiOff className="w-3 h-3" aria-hidden="true" />
                  <span>Playing Offline</span>
                </span>
              ) : (
                <span className="text-[#9dff7a]">
                  {offlineReady ? 'Cached for Offline Play' : '100% Local & Offline Ready'}
                </span>
              )}
              {activeStationRecord && (
                <>
                  <span aria-hidden="true" className="text-[#faf5ec]/20">
                    ·
                  </span>
                  <span className="text-[#c8bfb0]">
                    Station Record {activeStationRecord.score} ({activeStationRecord.callsign})
                  </span>
                </>
              )}
            </div>
            <h2
              id="offline-arcade-heading"
              className="font-valley text-3xl sm:text-[36px] font-normal tracking-[-0.012em] text-[#faf5ec] leading-tight"
            >
              Play While Off-Band
            </h2>
            <p className="text-xs sm:text-sm text-[#c8bfb0] max-w-xl leading-relaxed">
              Four local switchboard games built directly into the 404 page. High scores stay saved
              on your device, sync new station records online, and keep working with no internet.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Game Selector Tabs */}
            <div
              role="tablist"
              aria-label="Choose an offline 404 game"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#faf5ec]/12 bg-[#0b0a0e]/85 p-1"
            >
              {(
                [
                  { id: 'frequency', label: 'Guess the Frequency' },
                  { id: 'runner', label: 'Signal Runner' },
                  { id: 'snake', label: 'Trunk Snake' },
                  { id: 'memory', label: 'Relay Memory' },
                ] as { id: GameId; label: string }[]
              ).map((tab) => {
                const selected = activeGame === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => {
                      setActiveGame(tab.id);
                      onActivePlayChange?.(false);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      selected
                        ? 'bg-[#faf5ec] text-[#0c0b0e]'
                        : 'text-[#b8afa2] hover:text-[#faf5ec]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSfxEnabled((s) => !s)}
              aria-pressed={sfxEnabled}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#faf5ec]/14 bg-[#0b0a0e]/85 text-[#faf5ec] hover:border-[#e6c79c]/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {sfxEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#e6c79c]" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-[#9b9284]" aria-hidden="true" />
              )}
              <span>{sfxEnabled ? 'Game Sound On' : 'Game Sound Off'}</span>
            </button>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={() => void install()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-full border border-[#e6c79c]/45 bg-[#0b0a0e]/85 text-[#e6c79c] hover:border-[#faf5ec] hover:text-[#faf5ec] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Install App</span>
              </button>
            )}

            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSGuide((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-full border border-[#faf5ec]/14 bg-[#0b0a0e]/85 text-[#e6c79c] hover:border-[#faf5ec] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save Offline</span>
              </button>
            )}
          </div>
        </div>

        {showIOSGuide && (
          <div className="rounded-xl border border-[#faf5ec]/12 bg-[#0b0a0e]/85 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#d4cbbd]">
            <span>
              On iPhone or iPad Safari, tap <strong>Share</strong> and choose{' '}
              <strong>Add to Home Screen</strong> to launch these games offline anytime.
            </span>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="font-mono text-[#e6c79c] hover:text-[#faf5ec] cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

        {/* Active Game Arena */}
        <div role="tabpanel">
          {activeGame === 'frequency' && (
            <GuessFrequencyGame
              bestScore={scores.frequency}
              onBestScore={(val) => updateBest('frequency', val)}
              sfxEnabled={sfxEnabled}
              reduceMotion={reduceMotion}
              onPlayingChange={handlePlayingChange}
            />
          )}
          {activeGame === 'runner' && (
            <SignalRunnerGame
              bestScore={scores.runner}
              onBestScore={(val) => updateBest('runner', val)}
              sfxEnabled={sfxEnabled}
              reduceMotion={reduceMotion}
              onPlayingChange={handlePlayingChange}
            />
          )}
          {activeGame === 'snake' && (
            <TrunkSnakeGame
              bestScore={scores.snake}
              onBestScore={(val) => updateBest('snake', val)}
              sfxEnabled={sfxEnabled}
              reduceMotion={reduceMotion}
              onPlayingChange={handlePlayingChange}
            />
          )}
          {activeGame === 'memory' && (
            <RelayMemoryGame
              bestScore={scores.memory}
              onBestScore={(val) => updateBest('memory', val)}
              sfxEnabled={sfxEnabled}
              reduceMotion={reduceMotion}
              onPlayingChange={handlePlayingChange}
            />
          )}
        </div>
      </div>
    </section>
  );
};
