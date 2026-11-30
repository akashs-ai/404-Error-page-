import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Valid surface routes that return HTTP 200 OK.
// Everything else (non-static, non-API) returns true HTTP 404.
const KNOWN_ROUTES = new Set(['/', '/archive', '/map', '/about']);

const DATA_DIR = path.resolve(__dirname, 'data');
const GUESTBOOK_FILE = path.join(DATA_DIR, 'guestbook.json');

interface GuestbookEntry {
  id: string;
  callsign: string;
  brokenPath: string;
  note: string;
  frequency: string;
  createdAt: string;
  echoes?: number;
}

interface PhantomTrace {
  path: string;
  frequency: number;
  seenAt: string;
}

type ArcadeGameKey = 'frequency' | 'runner' | 'snake' | 'memory';

interface ArcadeRecord {
  score: number;
  callsign: string;
  updatedAt: string;
}

interface StoreState {
  interceptedCount: number;
  entries: GuestbookEntry[];
  recentLostPaths: PhantomTrace[];
  arcadeRecords: Record<ArcadeGameKey, ArcadeRecord>;
}

const VALID_GAMES = new Set<ArcadeGameKey>(['frequency', 'runner', 'snake', 'memory']);

const DEFAULT_ARCADE_RECORDS: Record<ArcadeGameKey, ArcadeRecord> = {
  frequency: { score: 340, callsign: 'K. Nair', updatedAt: '2026-11-29T02:00:00.000Z' },
  runner: { score: 185, callsign: 'M. Sato', updatedAt: '2026-11-29T02:20:00.000Z' },
  snake: { score: 90, callsign: 'T. Vance', updatedAt: '2026-11-29T03:10:00.000Z' },
  memory: { score: 5, callsign: 'Nightwatch', updatedAt: '2026-11-29T03:30:00.000Z' },
};

const DEFAULT_STORE: StoreState = {
  interceptedCount: 14,
  entries: [
    {
      id: 'seed-1',
      callsign: 'K. Nair (Station Nightwatch)',
      brokenPath: '/harbor/foghorn',
      note: 'Sweep slowly past 42 MHz if the needle drifts. Coffee is still warm in the lobby.',
      frequency: '42.85 MHz',
      createdAt: '2026-11-29T01:40:00.000Z',
      echoes: 4,
    },
    {
      id: 'seed-2',
      callsign: 'M. Sato',
      brokenPath: '/abotu',
      note: 'Mistyped the credits route at 2 AM and ended up listening to the relay static.',
      frequency: '41.30 MHz',
      createdAt: '2026-11-29T02:15:00.000Z',
      echoes: 2,
    },
    {
      id: 'seed-3',
      callsign: 'T. Vance',
      brokenPath: '/deep/lost/page',
      note: 'Tested channel 40.40 on a hunch. Keep poking the Morse key.',
      frequency: '40.40 MHz',
      createdAt: '2026-11-29T03:05:00.000Z',
      echoes: 5,
    },
  ],
  recentLostPaths: [
    { path: '/harbor/foghorn', frequency: 42.85, seenAt: '2026-11-29T01:40:00.000Z' },
    { path: '/weather/moon', frequency: 44.15, seenAt: '2026-11-29T02:02:00.000Z' },
    { path: '/deep/lost/page', frequency: 43.6, seenAt: '2026-11-29T03:05:00.000Z' },
  ],
  arcadeRecords: structuredClone(DEFAULT_ARCADE_RECORDS),
};

function computeFrequencyForPath(rawPath: string): number {
  const normalized = rawPath.split('?')[0] || '/unknown';
  let h = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const unsigned = h >>> 0;
  let freq = 38.2 + (unsigned % 940) / 100;
  if (Math.abs(freq - 40.4) < 0.25) {
    freq = 41.75;
  }
  return Math.round(freq * 20) / 20;
}

function hydrateStore(parsed: Partial<StoreState>): StoreState {
  const records: Record<ArcadeGameKey, ArcadeRecord> = structuredClone(DEFAULT_ARCADE_RECORDS);
  if (parsed.arcadeRecords && typeof parsed.arcadeRecords === 'object') {
    for (const key of VALID_GAMES) {
      const incoming = parsed.arcadeRecords[key];
      if (incoming && typeof incoming.score === 'number' && Number.isFinite(incoming.score)) {
        records[key] = {
          score: Math.max(0, Math.floor(incoming.score)),
          callsign: sanitizeText(incoming.callsign, 36) || 'Station Visitor',
          updatedAt: typeof incoming.updatedAt === 'string' ? incoming.updatedAt : new Date().toISOString(),
        };
      }
    }
  }

  const rawEntries = Array.isArray(parsed.entries)
    ? parsed.entries
    : structuredClone(DEFAULT_STORE.entries);
  const hydratedEntries: GuestbookEntry[] = rawEntries.map((entry) => ({
    ...entry,
    echoes:
      typeof entry.echoes === 'number' && Number.isFinite(entry.echoes) && entry.echoes >= 0
        ? Math.floor(entry.echoes)
        : 0,
  }));

  return {
    interceptedCount:
      typeof parsed.interceptedCount === 'number' && Number.isFinite(parsed.interceptedCount)
        ? parsed.interceptedCount
        : DEFAULT_STORE.interceptedCount,
    entries: hydratedEntries,
    recentLostPaths: Array.isArray(parsed.recentLostPaths)
      ? parsed.recentLostPaths.slice(0, 16)
      : structuredClone(DEFAULT_STORE.recentLostPaths),
    arcadeRecords: records,
  };
}

let memoryStore: StoreState | null = null;
let storageWritable = true;

function loadStore(): StoreState {
  if (memoryStore) return memoryStore;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(GUESTBOOK_FILE)) {
      memoryStore = structuredClone(DEFAULT_STORE);
      saveStore(memoryStore);
      return memoryStore;
    }
    const raw = fs.readFileSync(GUESTBOOK_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreState>;
    memoryStore = hydrateStore(parsed);
    return memoryStore;
  } catch {
    storageWritable = false;
    memoryStore = structuredClone(DEFAULT_STORE);
    return memoryStore;
  }
}

function saveStore(state: StoreState): boolean {
  memoryStore = state;
  const tmpFile = `${GUESTBOOK_FILE}.${process.pid}.${Date.now()}.${Math.random()
    .toString(36)
    .slice(2, 6)}.tmp`;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const serialized = JSON.stringify(state, null, 2);
    fs.writeFileSync(tmpFile, serialized, 'utf8');
    fs.renameSync(tmpFile, GUESTBOOK_FILE);
    storageWritable = true;
    return true;
  } catch {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // Ignore temp cleanup failure
    }
    try {
      fs.writeFileSync(GUESTBOOK_FILE, JSON.stringify(state, null, 2), 'utf8');
      storageWritable = true;
      return true;
    } catch {
      storageWritable = false;
      return false;
    }
  }
}

function recordPhantomTrace(store: StoreState, rawPath: string): void {
  const clean = sanitizeText(rawPath, 96);
  if (!clean || !clean.startsWith('/') || clean.startsWith('/api')) return;
  const trace: PhantomTrace = {
    path: clean,
    frequency: computeFrequencyForPath(clean),
    seenAt: new Date().toISOString(),
  };
  store.recentLostPaths = [
    trace,
    ...store.recentLostPaths.filter((item) => item.path !== clean),
  ].slice(0, 14);
}

function normalizePath(rawPath: string): string {
  if (!rawPath || rawPath === '/') return '/';
  const cleaned = rawPath.replace(/\/+$/, '');
  return cleaned || '/';
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

async function startServer() {
  // Initialize and verify backend store on boot
  const bootStore = loadStore();
  saveStore(bootStore);

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Serve public assets (favicon, manifest, icons, service worker)
  app.use(express.static(path.resolve(__dirname, 'public'), { index: false }));

  // Health & Database Verification Endpoint
  app.get('/api/health', (_req, res) => {
    const store = loadStore();
    const totalEchoes = store.entries.reduce((sum, e) => sum + (e.echoes ?? 0), 0);
    res.json({
      status: 'ok',
      database: storageWritable ? 'json-file-writable' : 'memory-fallback',
      interceptedCount: store.interceptedCount,
      guestbookCount: store.entries.length,
      phantomTraceCount: store.recentLostPaths.length,
      totalEchoes,
    });
  });

  // Live Route Probe API for the Lobby URL Finder & Dispatcher
  app.get('/api/probe', (req, res) => {
    const rawInput = sanitizeText(req.query.path, 120) || '/';
    const stripped = rawInput
      .replace(/^https?:\/\/[^/]+/i, '')
      .split('?')[0]
      .split('#')[0];
    const withSlash = stripped.startsWith('/') ? stripped : `/${stripped}`;
    const normalized = normalizePath(withSlash);
    const isKnown = KNOWN_ROUTES.has(normalized);
    const frequency = computeFrequencyForPath(normalized);

    res.json({
      normalizedPath: normalized,
      isKnown,
      expectedStatus: isKnown ? 200 : 404,
      frequency,
    });
  });

  // Guestbook + Recent Phantom Traces API
  app.get('/api/guestbook', (_req, res) => {
    const store = loadStore();
    res.json({
      interceptedCount: store.interceptedCount,
      entries: store.entries.slice(0, 30),
      recentLostPaths: store.recentLostPaths.slice(0, 10),
    });
  });

  app.post('/api/guestbook', (req, res) => {
    const callsign = sanitizeText(req.body?.callsign, 36) || 'Anonymous Listener';
    const brokenPath = sanitizeText(req.body?.brokenPath, 120) || '/unknown';
    const note = sanitizeText(req.body?.note, 160);
    const frequency = sanitizeText(req.body?.frequency, 16) || '40.40 MHz';

    if (!note || note.length < 2) {
      res.status(400).json({ error: 'Please write a short note (at least 2 characters).' });
      return;
    }

    const store = loadStore();
    const entry: GuestbookEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      callsign,
      brokenPath: brokenPath.startsWith('/') ? brokenPath : `/${brokenPath}`,
      note,
      frequency,
      createdAt: new Date().toISOString(),
      echoes: 0,
    };

    store.entries = [entry, ...store.entries].slice(0, 50);
    const persisted = saveStore(store);
    res.status(201).json({ entry, entries: store.entries.slice(0, 30), persisted });
  });

  // Haunted Lantern Echo Reaction on Guestbook Entries
  app.post('/api/guestbook/:id/echo', (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const store = loadStore();
    const target = store.entries.find((e) => e.id === id);
    if (!target) {
      res.status(404).json({ error: 'Guestbook entry not found.' });
      return;
    }
    target.echoes = Math.min(9999, (target.echoes ?? 0) + 1);
    const persisted = saveStore(store);
    res.json({ entry: target, entries: store.entries.slice(0, 30), persisted });
  });

  // Arcade Station High Scores API (with offline localStorage fallback on client)
  app.get('/api/arcade/scores', (_req, res) => {
    const store = loadStore();
    res.json({ records: store.arcadeRecords });
  });

  app.post('/api/arcade/scores', (req, res) => {
    const game = req.body?.game as ArcadeGameKey;
    const rawScore = Number(req.body?.score);
    const callsign = sanitizeText(req.body?.callsign, 32) || 'Night Listener';

    if (!VALID_GAMES.has(game) || !Number.isFinite(rawScore) || rawScore < 0 || rawScore > 100000) {
      res.status(400).json({ error: 'Invalid game or score value.' });
      return;
    }

    const score = Math.floor(rawScore);
    const store = loadStore();
    const current = store.arcadeRecords[game];
    let isNewRecord = false;

    if (!current || score > current.score) {
      store.arcadeRecords[game] = {
        score,
        callsign,
        updatedAt: new Date().toISOString(),
      };
      isNewRecord = true;
      saveStore(store);
    }

    res.status(isNewRecord ? 201 : 200).json({
      isNewRecord,
      records: store.arcadeRecords,
    });
  });

  app.get('/api/stats', (_req, res) => {
    const store = loadStore();
    res.json({
      interceptedCount: store.interceptedCount,
      guestbookCount: store.entries.length,
      phantomTraceCount: store.recentLostPaths.length,
    });
  });

  app.post('/api/intercept', (req, res) => {
    const store = loadStore();
    store.interceptedCount += 1;
    if (typeof req.body?.path === 'string') {
      recordPhantomTrace(store, req.body.path);
    }
    saveStore(store);
    res.json({ interceptedCount: store.interceptedCount });
  });

  app.all('/api/{*splat}', (_req, res) => {
    res.status(404).json({ error: 'API signal route not found', status: 404 });
  });

  let vite: Awaited<ReturnType<typeof createViteServer>> | null = null;

  if (!IS_PROD) {
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
  }

  // Catch-all document handler: returns HTTP 200 for KNOWN_ROUTES, true HTTP 404 for all missing routes
  app.use(async (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }

    const reqPath = normalizePath(req.path);

    // Do not serve HTML fallback for missing static file extensions (.js, .css, .png, .map, etc.)
    const isStaticAssetExt =
      /\.(js|mjs|ts|tsx|css|map|png|jpg|jpeg|webp|gif|svg|ico|woff|woff2|ttf|json|txt|xml|webmanifest)$/i.test(
        reqPath
      );
    if (isStaticAssetExt) {
      res.status(404).type('text/plain').send('404 Not Found');
      return;
    }

    const isKnown = KNOWN_ROUTES.has(reqPath);
    const statusCode = isKnown ? 200 : 404;

    if (!isKnown && req.method === 'GET') {
      const store = loadStore();
      store.interceptedCount += 1;
      recordPhantomTrace(store, reqPath);
      saveStore(store);
    }

    try {
      let template: string;
      if (!IS_PROD && vite) {
        const rawHtml = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
        template = await vite.transformIndexHtml(req.originalUrl, rawHtml);
      } else {
        template = fs.readFileSync(path.resolve(__dirname, 'dist', 'index.html'), 'utf8');
      }

      const bootstrapScript = `<script>window.__MERIDIAN_STATUS__=${statusCode};window.__MERIDIAN_PATH__=${JSON.stringify(
        req.originalUrl
      )};</script>`;
      const html = template.replace('</head>', `  ${bootstrapScript}\n  </head>`);

      res
        .status(statusCode)
        .set({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': isKnown ? 'no-cache' : 'no-store',
        })
        .end(req.method === 'HEAD' ? undefined : html);
    } catch (err) {
      if (!IS_PROD && vite) {
        vite.ssrFixStacktrace(err as Error);
      }
      next(err);
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian 404 relay listening on http://localhost:${PORT}`);
  });
}

startServer();
