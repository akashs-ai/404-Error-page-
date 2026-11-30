export interface KnownRoute {
  path: string;
  title: string;
  summary: string;
  keywords: string[];
}

export const KNOWN_ROUTES: KnownRoute[] = [
  {
    path: '/',
    title: 'Surface Lobby',
    summary: 'Main station landing desk, live 404 bench tester, and relay overview.',
    keywords: ['home', 'index', 'main', 'start', 'lobby', 'station', 'meridian', 'surface'],
  },
  {
    path: '/archive',
    title: 'Relay Archive',
    summary: 'Recovered magnetic tape logs, technical 404 routing setup, and curl bench guide.',
    keywords: ['archive', 'docs', 'documentation', 'logs', 'tapes', 'guide', 'readme', 'posts', 'blog'],
  },
  {
    path: '/map',
    title: 'Station Directory',
    summary: 'Complete cable map of live routes and sample frequencies to inspect.',
    keywords: ['map', 'directory', 'routes', 'sitemap', 'links', 'explore', 'stations', 'weather'],
  },
  {
    path: '/about',
    title: 'Credits & Disclosure',
    summary: 'Project story, open-source asset credits, and AI assistance disclosure.',
    keywords: ['about', 'credits', 'team', 'story', 'disclosure', 'ai', 'info', 'contact'],
  },
];

export interface RouteSuggestion {
  route: KnownRoute;
  score: number;
  reason: string;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function suggestRoutes(brokenPath: string): RouteSuggestion[] {
  const clean = brokenPath.toLowerCase().split('?')[0].replace(/^\/+|\/+$/g, '');
  if (!clean) return [];

  const tokens = clean.split(/[/\-_.]+/).filter(Boolean);
  const scored: RouteSuggestion[] = [];

  for (const route of KNOWN_ROUTES) {
    const routeName = route.path === '/' ? 'home' : route.path.slice(1);
    let bestScore = 0;
    let reason = 'Directory keyword match';

    for (const token of tokens) {
      const distToPath = levenshtein(token, routeName);
      const maxLen = Math.max(token.length, routeName.length);
      const sim = maxLen > 0 ? 1 - distToPath / maxLen : 0;

      if (sim > bestScore) {
        bestScore = sim;
        reason = distToPath <= 2 ? `Close spelling to "${route.path}"` : `Partial path similarity`;
      }

      for (const kw of route.keywords) {
        const kwDist = levenshtein(token, kw);
        const kwMax = Math.max(token.length, kw.length);
        const kwSim = kwMax > 0 ? (1 - kwDist / kwMax) * 0.92 : 0;
        if (kwSim > bestScore) {
          bestScore = kwSim;
          reason = kwDist <= 2 ? `Matches topic "${kw}"` : `Related to "${kw}"`;
        }
      }
    }

    if (bestScore >= 0.42) {
      scored.push({ route, score: bestScore, reason });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, 2);
}

export interface SignalProfile {
  path: string;
  targetFreq: number; // 38.20 - 47.80 MHz
  trunkCode: string;
  sectorName: string;
  tapeTimestamp: string;
  operatorQuote: string;
  fragments: string[];
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const SECTORS = [
  'North Atlantic Repeater 07',
  'Sub-Shelf Cable Vault B',
  'Dogger Bank Buoy Relay',
  'Hebrides Night Conduit',
  'Reykjanes Deep Trench Pair',
  'Shetland Spare Carrier',
];

const QUOTES = [
  'Someone cut the patch cord before finishing the sentence, yet the carrier hum stayed behind.',
  'Nothing was deleted; the routing ledger simply turned a page in the dark.',
  'Every wrong turn still carries a faint warmth from the last lantern that passed.',
  'The sea-floor copper remembers the keystrokes even when the directory forgets.',
  'Hold steady on the phosphor line. Even lost packets deserve a polite escort home.',
];

export function buildSignalProfile(rawPath: string): SignalProfile {
  const normalized = rawPath.split('?')[0] || '/unknown';
  const h = hashString(normalized);

  // Avoid colliding right onto secret 40.40 MHz unless path explicitly hashes there
  let freq = 38.2 + ((h % 940) / 100);
  if (Math.abs(freq - 40.4) < 0.25) {
    freq = 41.75;
  }
  const targetFreq = Math.round(freq * 20) / 20; // 0.05 MHz steps

  const trunkLetter = String.fromCharCode(65 + (h % 8));
  const trunkNum = 10 + (h % 89);
  const trunkCode = `TRUNK-${trunkNum}${trunkLetter}`;
  const sectorName = SECTORS[h % SECTORS.length];

  const hour = String((h % 5) + 1).padStart(2, '0');
  const min = String((h >> 4) % 60).padStart(2, '0');
  const tapeTimestamp = `0${hour}:${min} UTC · REEL ${(h % 19) + 1}`;

  const segments = normalized
    .replace(/^\/+/, '')
    .split('/')
    .filter(Boolean)
    .slice(0, 3)
    .map((s) => s.replace(/[^a-zA-Z0-9._-]/g, ''));

  const subject = segments.length > 0 ? segments.join(' → ') : 'unlisted origin';

  return {
    path: normalized,
    targetFreq,
    trunkCode,
    sectorName,
    tapeTimestamp,
    operatorQuote: QUOTES[h % QUOTES.length],
    fragments: [
      `${tapeTimestamp} — Carrier drop recorded along "${subject}". The receiver lamp flickered twice and held.`,
      `${sectorName} reports an open sub-Atlantic copper pair on ${trunkCode} resonating at ${targetFreq.toFixed(2)} MHz.`,
      `Night Operator whisper: "Whoever last called ${normalized} hung up before the tide turned. Take the surface stairs home, or leave your name in the damp logbook below."`,
    ],
  };
}

export interface HauntedVisitStage {
  chapter: string;
  headline: string;
  whisper: string;
}

export function getHauntedVisitStage(
  history: VisitHistory,
  currentPath: string
): HauntedVisitStage {
  const prevOther = history.recentPaths.find((item) => item.path !== currentPath);

  if (history.count <= 1) {
    return {
      chapter: 'First Crossing',
      headline: 'A fresh reel has begun turning in the dark.',
      whisper:
        'You are the first set of footsteps on this unrouted line tonight. Tune the dial below to hear what lingered on the copper.',
    };
  }

  if (history.count === 2) {
    return {
      chapter: 'Second Crossing',
      headline: 'The night operator remembers your footsteps.',
      whisper: prevOther
        ? `Only moments ago your line drifted onto ${prevOther.path} (${prevOther.freq.toFixed(2)} MHz). One more crossing tonight will unseal Vault Channel 40.40.`
        : 'You have returned to the same silent trunk twice tonight. One more crossing will unseal Vault Channel 40.40.',
    };
  }

  const trail = history.recentPaths
    .slice(0, 3)
    .map((p) => p.path)
    .join(' · ');

  return {
    chapter: `Crossing #${history.count} · Vault Awakened`,
    headline: 'Channel 40.40 has opened for a familiar ghost.',
    whisper: `The switchboard kept every detour you left behind (${trail}). Your archival Signal Receipt is unsealed inside the Receiver Deck below.`,
  };
}

export interface VisitHistory {
  count: number;
  recentPaths: { path: string; freq: number; at: string }[];
  secretUnlocked: boolean;
}

const STORAGE_KEY = 'meridian_404_history_v1';

export function recordLostVisit(path: string, freq: number): VisitHistory {
  const fallback: VisitHistory = {
    count: 1,
    recentPaths: [{ path, freq, at: new Date().toISOString() }],
    secretUnlocked: false,
  };

  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const prev: VisitHistory = raw ? JSON.parse(raw) : { count: 0, recentPaths: [], secretUnlocked: false };
    const nextCount = (typeof prev.count === 'number' ? prev.count : 0) + 1;

    const deduped = [
      { path, freq, at: new Date().toISOString() },
      ...(Array.isArray(prev.recentPaths) ? prev.recentPaths.filter((p) => p.path !== path) : []),
    ].slice(0, 5);

    const next: VisitHistory = {
      count: nextCount,
      recentPaths: deduped,
      secretUnlocked: Boolean(prev.secretUnlocked) || nextCount >= 3,
    };

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return fallback;
  }
}

export function markSecretUnlocked(): VisitHistory | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const prev: VisitHistory = raw ? JSON.parse(raw) : { count: 1, recentPaths: [], secretUnlocked: true };
    const next: VisitHistory = { ...prev, secretUnlocked: true };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return null;
  }
}

export function downloadSignalReceiptSVG(profile: SignalProfile, visitCount: number): void {
  const escapedPath = profile.path
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="760" height="420" viewBox="0 0 760 420">
  <rect width="760" height="420" fill="#09090c"/>
  <rect x="20" y="20" width="720" height="380" rx="14" fill="#111014" stroke="#e6c79c" stroke-opacity="0.28" stroke-width="1.5"/>
  <line x1="44" y1="92" x2="716" y2="92" stroke="#faf5ec" stroke-opacity="0.14" stroke-width="1"/>
  <line x1="44" y1="305" x2="716" y2="305" stroke="#faf5ec" stroke-opacity="0.14" stroke-width="1"/>
  <text x="44" y="64" fill="#faf5ec" font-family="Georgia, serif" font-size="25" font-weight="600">MERIDIAN RELAY 404 · SIGNAL RECEIPT</text>
  <text x="716" y="64" text-anchor="end" fill="#e58d63" font-family="monospace" font-size="13">HTTP 404 · VAULT 40.40 MHz</text>
  <text x="44" y="132" fill="#9b9284" font-family="monospace" font-size="12">INTERCEPTED ROUTE</text>
  <text x="44" y="162" fill="#faf5ec" font-family="monospace" font-size="22">${escapedPath}</text>
  <text x="44" y="208" fill="#9b9284" font-family="monospace" font-size="12">RESONANT FREQUENCY</text>
  <text x="44" y="236" fill="#e6c79c" font-family="monospace" font-size="22">${profile.targetFreq.toFixed(2)} MHz · ${profile.trunkCode}</text>
  <text x="44" y="276" fill="#d4cbbd" font-family="sans-serif" font-size="14">${profile.sectorName} · Crossing #${visitCount}</text>
  <path d="M44 352 L140 352 L160 326 L180 374 L202 332 L222 364 L240 352 L716 352" fill="none" stroke="#e6c79c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `meridian-404-receipt-${profile.trunkCode.toLowerCase()}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
