import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export interface HauntedTransitionState {
  mode: 'to-404' | 'to-surface';
  targetPath: string;
  frequencyLabel?: string;
  trunkCode?: string;
}

const HANDOFF_STORAGE_KEY = 'meridian_404_transition_handoff_v1';

export function writeTransitionHandoff(state: HauntedTransitionState): void {
  try {
    window.sessionStorage.setItem(
      HANDOFF_STORAGE_KEY,
      JSON.stringify({ ...state, at: Date.now() })
    );
  } catch {
    // Ignore restricted sessionStorage environments
  }
}

export function consumeTransitionHandoff(): HauntedTransitionState | null {
  try {
    const raw = window.sessionStorage.getItem(HANDOFF_STORAGE_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(HANDOFF_STORAGE_KEY);
    const parsed = JSON.parse(raw) as HauntedTransitionState & { at?: number };
    if (typeof parsed.at === 'number' && Date.now() - parsed.at < 8000) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

interface HauntedExitCurtainProps {
  transition: HauntedTransitionState | null;
  reduceMotion?: boolean;
}

/**
 * Plays a crisp, eerie shortwave carrier-drop veil before real HTTP 404 / 200
 * full-page navigation, preserving genuine HTTP status codes while making the
 * crossing between Lobby and 404 feel continuous and haunted.
 */
export const HauntedExitCurtain: React.FC<HauntedExitCurtainProps> = ({
  transition,
  reduceMotion = false,
}) => {
  return (
    <AnimatePresence>
      {transition && (
        <motion.div
          role="status"
          aria-live="assertive"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0.08 : 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[90] bg-[#0a0507] flex flex-col items-center justify-center px-6 text-center overflow-hidden"
        >
          {/* Haunted CRT scanlines & horizontal phosphor tear */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 haunted-scanlines opacity-35"
          />
          {!reduceMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ y: '-40vh', opacity: 0 }}
              animate={{ y: '45vh', opacity: [0, 0.9, 0] }}
              transition={{ duration: 0.56, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-x-0 h-[2px]"
              style={{
                background:
                  transition.mode === 'to-404'
                    ? 'linear-gradient(90deg, transparent 0%, rgba(255,92,97,0.9) 50%, transparent 100%)'
                    : 'linear-gradient(90deg, transparent 0%, rgba(157,255,122,0.85) 50%, transparent 100%)',
                boxShadow:
                  transition.mode === 'to-404'
                    ? '0 0 22px rgba(255,92,97,0.75)'
                    : '0 0 22px rgba(157,255,122,0.65)',
              }}
            />
          )}

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 space-y-3 max-w-md"
          >
            <p
              className={`font-mono text-xs uppercase tracking-[0.22em] ${
                transition.mode === 'to-404' ? 'text-[#ff5c61]' : 'text-[#9dff7a]'
              }`}
            >
              {transition.mode === 'to-404'
                ? 'Carrier Lost · Switching to HTTP 404'
                : 'Signal Restored · Ascending to Surface'}
            </p>
            <p className="font-valley text-4xl sm:text-5xl text-[#faf5ec] tracking-[-0.01em] break-all">
              {transition.targetPath}
            </p>
            <p className="font-mono text-xs text-[#cbbda8] tabular-nums">
              {transition.mode === 'to-404'
                ? `Tuning dead-letter relay${
                    transition.frequencyLabel ? ` · ${transition.frequencyLabel}` : ''
                  }${transition.trunkCode ? ` · ${transition.trunkCode}` : ''}`
                : 'Re-establishing HTTP 200 surface line'}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface HauntedEntryRevealProps {
  mode: '404' | 'surface';
  reduceMotion?: boolean;
}

/**
 * Paired arrival reveal curtain that smoothly parts after full-page handoff
 * from the Lobby -> 404 or 404 -> Lobby so there is no jarring white/black jump.
 */
export const HauntedEntryReveal: React.FC<HauntedEntryRevealProps> = ({
  mode,
  reduceMotion = false,
}) => {
  const [handoff, setHandoff] = useState<HauntedTransitionState | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const incoming = consumeTransitionHandoff();
    const shouldReveal =
      (mode === '404' && (incoming?.mode === 'to-404' || !reduceMotion)) ||
      (mode === 'surface' && incoming?.mode === 'to-surface');

    if (!shouldReveal || reduceMotion) return;

    setHandoff(incoming);
    setVisible(true);
    const holdMs = incoming ? 220 : 120;
    const timer = window.setTimeout(() => setVisible(false), holdMs);
    return () => window.clearTimeout(timer);
  }, [mode, reduceMotion]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, filter: 'blur(4px)' }}
          transition={{ duration: 0.58, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none fixed inset-0 z-[85] bg-[#0a0507] flex flex-col items-center justify-center px-6 text-center"
        >
          <div className="pointer-events-none absolute inset-0 haunted-scanlines opacity-30" />
          <div className="relative z-10 space-y-2">
            <p
              className={`font-mono text-xs uppercase tracking-[0.22em] ${
                mode === '404' ? 'text-[#ff5c61]' : 'text-[#9dff7a]'
              }`}
            >
              {mode === '404' ? 'Meridian 404 · Dead-Letter Switchboard' : 'Surface Lobby · HTTP 200'}
            </p>
            {handoff?.targetPath && (
              <p className="font-mono text-xs text-[#cbbda8] tabular-nums">
                {handoff.targetPath}
                {handoff.frequencyLabel ? ` · ${handoff.frequencyLabel}` : ''}
              </p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
