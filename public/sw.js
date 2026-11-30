const CACHE_NAME = 'meridian-404-v4';
const FONT_CACHE = 'meridian-404-fonts-v1';
const SHELL_KEY = '/__meridian_shell__';
const KNOWN_ROUTES = new Set(['/', '/archive', '/map', '/about']);

const PRECACHE_ASSETS = [
  '/',
  '/icon.svg',
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

function normalizePath(pathname) {
  if (!pathname || pathname === '/') return '/';
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned || '/';
}

function stripBootstrapScript(html) {
  return html.replace(
    /<script>window\.__MERIDIAN_STATUS__=[\s\S]*?<\/script>\s*/i,
    ''
  );
}

function injectBootstrapScript(html, statusCode, reqPath) {
  const clean = stripBootstrapScript(html);
  const script = `<script>window.__MERIDIAN_STATUS__=${statusCode};window.__MERIDIAN_PATH__=${JSON.stringify(
    reqPath
  )};</script>`;
  if (clean.includes('</head>')) {
    return clean.replace('</head>', `  ${script}\n  </head>`);
  }
  return `${script}${clean}`;
}

async function cacheShellFromResponse(response, pathname) {
  try {
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) return;
    const html = await response.clone().text();
    if (!html || !html.includes('id="root"')) return;
    const cleanShell = stripBootstrapScript(html);
    const cache = await caches.open(CACHE_NAME);
    const shellResp = new Response(cleanShell, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
    await cache.put(SHELL_KEY, shellResp.clone());
    if (pathname === '/') {
      await cache.put('/', shellResp);
    }
  } catch {
    // Ignore cache write errors in restricted storage modes
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_ASSETS.map(async (asset) => {
            const res = await fetch(asset, { cache: 'no-cache' });
            if (res.ok) {
              await cache.put(asset, res.clone());
              if (asset === '/') {
                await cacheShellFromResponse(res, '/');
              }
            }
          })
        )
      )
      .catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== FONT_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Cache Google Fonts so typography renders cleanly offline
  if (
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const fresh = await fetch(request);
          if (fresh.ok || fresh.type === 'opaque') {
            cache.put(request, fresh.clone()).catch(() => undefined);
          }
          return fresh;
        } catch {
          return cached || new Response('', { status: 503 });
        }
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Navigation requests: network-first (preserves real HTTP 404/200 when online),
  // caches the HTML shell even from 404 responses so offline reload works everywhere.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          void cacheShellFromResponse(response, normalizePath(url.pathname));
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const cachedShell =
            (await cache.match(SHELL_KEY)) || (await cache.match('/'));
          const reqPath = normalizePath(url.pathname);
          const isKnown = KNOWN_ROUTES.has(reqPath);
          const status = isKnown ? 200 : 404;

          if (cachedShell) {
            const rawHtml = await cachedShell.text();
            const hydrated = injectBootstrapScript(
              rawHtml,
              status,
              url.pathname + url.search
            );
            return new Response(hydrated, {
              status,
              statusText: isKnown ? 'OK (Offline Cache)' : 'Offline Carrier Lost',
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            });
          }

          return new Response(
            `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Meridian 404 — Offline</title><style>body{margin:0;background:#120f0b;color:#f4ece2;font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box}main{max-width:520px;width:100%;border:1px solid #2f261d;background:#18130e;border-radius:10px;padding:24px}h1{margin:0 0 8px;font-size:24px}p{color:#cbbda8;line-height:1.5;font-size:14px}canvas{width:100%;height:150px;background:#0c0a07;border:1px solid #2f261d;border-radius:6px;display:block;margin:16px 0}button,a{display:inline-block;padding:10px 16px;border-radius:6px;background:#f4ece2;color:#120f0b;text-decoration:none;font-weight:600;font-size:13px;border:none;cursor:pointer;margin-right:8px}</style></head><body><main><h1>HTTP 404 · Offline Relay</h1><p>You are offline. Tap Jump or press Space to play the emergency Signal Runner while waiting for reconnection.</p><canvas id="c" width="460" height="150"></canvas><button id="j">Jump (Space)</button><a href="/">Retry Home</a></main><script>const c=document.getElementById('c'),x=c.getContext('2d');let y=110,vy=0,obs=[],sc=0,dead=false;function jump(){if(dead){y=110;vy=0;obs=[];sc=0;dead=false;return;}if(y>=109)vy=-9.5;}document.getElementById('j').onclick=jump;addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='ArrowUp'){e.preventDefault();jump();}});setInterval(()=>{x.fillStyle='#0c0a07';x.fillRect(0,0,460,150);x.strokeStyle='#3a2f24';x.beginPath();x.moveTo(0,126);x.lineTo(460,126);x.stroke();if(!dead){vy+=0.55;y=Math.min(110,y+vy);sc++;if(Math.random()<0.03&&(obs.length===0||obs[obs.length-1].x<320))obs.push({x:460,h:18+Math.random()*18});obs.forEach(o=>o.x-=4.8);obs=obs.filter(o=>o.x>-20);obs.forEach(o=>{if(o.x<68&&o.x+14>52&&y+16>126-o.h)dead=true;});}x.fillStyle='#d9b892';x.fillRect(52,y,16,16);x.fillStyle='#c47a52';obs.forEach(o=>x.fillRect(o.x,126-o.h,14,o.h));x.fillStyle='#f4ece2';x.font='12px monospace';x.fillText('SCORE '+Math.floor(sc/5)+(dead?' · TAP TO RESTART':''),12,22);},20);</script></body></html>`,
            { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        })
    );
    return;
  }

  // All same-origin scripts, styles, icons, and assets: network-first with cache fallback
  // Ensures fresh modules online and complete offline boot in both production and dev preview.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, copy))
            .catch(() => undefined);
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        return new Response('', { status: 503, statusText: 'Offline' });
      })
  );
});
