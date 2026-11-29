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
}

interface StoreState {
  interceptedCount: number;
  entries: GuestbookEntry[];
}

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
    },
    {
      id: 'seed-2',
      callsign: 'M. Sato',
      brokenPath: '/abotu',
      note: 'Mistyped the credits route at 2 AM and ended up listening to the relay static.',
      frequency: '41.30 MHz',
      createdAt: '2026-11-29T02:15:00.000Z',
    },
    {
      id: 'seed-3',
      callsign: 'T. Vance',
      brokenPath: '/deep/lost/page',
      note: 'Tested channel 40.40 on a hunch. Keep poking the Morse key.',
      frequency: '40.40 MHz',
      createdAt: '2026-11-29T03:05:00.000Z',
    },
  ],
};

function ensureStore(): StoreState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(GUESTBOOK_FILE)) {
      fs.writeFileSync(GUESTBOOK_FILE, JSON.stringify(DEFAULT_STORE, null, 2), 'utf8');
      return structuredClone(DEFAULT_STORE);
    }
    const raw = fs.readFileSync(GUESTBOOK_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreState>;
    return {
      interceptedCount:
        typeof parsed.interceptedCount === 'number' ? parsed.interceptedCount : DEFAULT_STORE.interceptedCount,
      entries: Array.isArray(parsed.entries) ? parsed.entries : DEFAULT_STORE.entries,
    };
  } catch {
    return structuredClone(DEFAULT_STORE);
  }
}

function saveStore(state: StoreState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(GUESTBOOK_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch {
    // Non-fatal in read-only environments; keep running cleanly
  }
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
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Serve public assets (favicon, service worker)
  app.use(express.static(path.resolve(__dirname, 'public'), { index: false }));

  // API Routes
  app.get('/api/guestbook', (_req, res) => {
    const store = ensureStore();
    res.json({
      interceptedCount: store.interceptedCount,
      entries: store.entries.slice(0, 30),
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

    const store = ensureStore();
    const entry: GuestbookEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      callsign,
      brokenPath: brokenPath.startsWith('/') ? brokenPath : `/${brokenPath}`,
      note,
      frequency,
      createdAt: new Date().toISOString(),
    };

    store.entries = [entry, ...store.entries].slice(0, 50);
    saveStore(store);
    res.status(201).json({ entry, entries: store.entries.slice(0, 30) });
  });

  app.get('/api/stats', (_req, res) => {
    const store = ensureStore();
    res.json({
      interceptedCount: store.interceptedCount,
      guestbookCount: store.entries.length,
    });
  });

  app.post('/api/intercept', (_req, res) => {
    const store = ensureStore();
    store.interceptedCount += 1;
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
      const store = ensureStore();
      store.interceptedCount += 1;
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
