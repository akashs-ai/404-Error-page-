# Meridian 404 — The Dead-Letter Switchboard

Built for the **haX.baby 404 Hackathon** under **World: Haunted (*The Last Transmission*)**.

When a visitor requests any missing URL — shallow (`/ghost`) or deeply nested (`/deep/lost/page`) — the Express server returns a genuine **`HTTP/1.1 404 Not Found`** document (`Cache-Control: no-store`) and routes the visitor into **Station Meridian-404**, a haunted 1974 sub-Atlantic shortwave & undersea cable switchboard suspended beneath a quiet interactive night flower valley.

---

## Hackathon Containment Gates & Judging Alignment

### Mandatory Containment Gates
- **Gate 01 (Shallow & Nested 404s)**: Both `/ghost` and `/deep/lost/page` render the custom Meridian-404 switchboard. Missing asset files (`.js`, `.css`, `.png`, etc.) return plain `404 Not Found` text without masquerading as HTML.
- **Gate 02 (True HTTP 404 Status)**: Express serves `/`, `/archive`, `/map`, and `/about` with `HTTP 200 OK`, and intercepts every unknown document route with a genuine `HTTP 404 Not Found` header before React mounts.
- **Gate 03 (24h Sprint Build)**: Original single-repo full-stack build (`server.ts` + React 19 + Three.js + Canvas).
- **Gate 04 (AI & Asset Disclosure)**: Full open-source stack and AI assistance disclosure documented below and on `/about`.

### World: Haunted & Experience Highlights
1. **Escalating 1st / 2nd / 3rd Visit Surprises (Anomaly 404.1)**
   - **Crossing #1 (First Crossing)**: Opens a fresh deterministic magnetic tape reel hashed uniquely to the visitor's broken path (`38.20`–`47.80 MHz`), with a 60,000-particle morphing Three.js sculpture (`Beacon` → `Dome` → `Ionic Column`) and live oscilloscope.
   - **Crossing #2 (Second Crossing)**: The Night Operator remembers the exact previous broken route the visitor wandered into and hints at **Vault Channel 40.40 MHz**.
   - **Crossing #3+ (Vault Awakened)**: Automatically unseals **Channel 40.40 (The Vault Tape)** and unlocks both a downloadable archival **Signal Receipt SVG** keepsake and a one-click **Copy Signal Card** slip stamped with the visitor's route and crossing count (also unlockable early by tuning `40.40 MHz` or tapping the Morse key `S` 3 times).
   - **Ghost Lantern Mode (`L`)**: Toggleable atmospheric spectral spotlight that reveals hidden 1974 operator margin whispers pointing toward Vault Channel `40.40 MHz` and the Morse key (accessible in Calm Mode as well).
   - **Live Server-Wide Phantom Traces & Guestbook Echoes**: Displays recent broken URLs intercepted from other visitors on the server (click any trace to tune the dial), and lets visitors leave persistent **Echo** lantern reactions on fellow travelers' Guestbook notes.

2. **Helpfulness While Lost (Anomaly 404.2)**
   - **Flagship Lobby URL Finder (`/` shortcut)**: Full-width browser-style address bar on `/` with live HTTP `200` / `404` status preview (`/api/probe`), instant working-page search, random haunted route generator, and one-click hackathon 404 test links.
   - Always-visible **Return Home (`/`)** and **Go Back** buttons (safe even inside fresh tabs with zero history).
   - Levenshtein typo-recovery engine (e.g. `/abotu` suggests `/about`), live route search directory, and plain-language explanations in **English (`EN`)**, **Hindi (`हिन्दी`)**, and **Japanese (`日本語`)**.

3. **Offline 404 Arcade & PWA Resilience (Anomaly 404.4)**
   - Four playable offline switchboard games built directly into the 404 page:
     1. **Guess the Frequency** — 5-round analog dial challenge using the `.meridian-slider` tuner and live waveform clarity meter.
     2. **Signal Runner** — 60fps Canvas endless runner over static pylons and interference drones.
     3. **Trunk Snake** — Switchboard matrix routing game with keyboard, swipe, and touch D-pad controls.
     4. **Relay Memory** — 4-channel frequency sequence recall with visual + optional tone cues.
   - Service Worker (`/sw.js`) + Web App Manifest (`/manifest.webmanifest`) keep the 404 switchboard and all 4 games playable with no internet connection, while preserving genuine online HTTP 404 responses.
   - Offline Guestbook Outbox automatically saves notes locally when offline and syncs them to the server logbook upon reconnection.

4. **Strict Audio Policy Compliance**
   - **Zero auto-playing audio anywhere.** The Night Valley ambient drone, the 404 shortwave static/carrier synthesizer, and the Offline Arcade sound effects all initialize strictly **muted (`false`)** until explicitly toggled on by the visitor.

5. **Accessibility & Performance (Anomaly 404.5)**
   - Keyboard-accessible **Skip to main content** links, full `Tab` navigation, visible focus rings, `aria-live="polite"` receiver status updates, responsive layout tested from `360px` mobile to desktop, and automatic `prefers-reduced-motion` detection paired with an explicit **Calm Mode** toggle.

---

## Backend Database & API Verification

The Express backend persists data atomically (unique temp file → atomic rename to `data/guestbook.json`) with an in-memory cache and safe hydration for:
- `interceptedCount` — total missing URLs intercepted across the server
- `entries` — persistent **Guestbook of the Lost** with live `echoes` counts
- `recentLostPaths` — live **Phantom Traces** of recent missing URLs + deterministic frequencies
- `arcadeRecords` — server-wide **Offline Arcade Station Records** across all 4 games

### Local Setup
```bash
npm install
npm run dev      # Express + Vite middleware on http://localhost:3000
npm run build    # Production client bundle into dist/
npm start        # Production Express server on port 3000
```

### Verify HTTP 404 Gates & Backend Database
```bash
# Containment Gate 01 & 02 (True HTTP 200 vs HTTP 404)
curl -I http://localhost:3000/
curl -I http://localhost:3000/ghost
curl -I http://localhost:3000/deep/lost/page
curl -I http://localhost:3000/missing.js

# Backend Database Health, Route Probe & Data APIs
curl http://localhost:3000/api/health
curl "http://localhost:3000/api/probe?path=/deep/lost/page"
curl http://localhost:3000/api/stats
curl http://localhost:3000/api/guestbook
curl http://localhost:3000/api/arcade/scores
```

---

## Gate 04: Open-Source Stack & AI Assistance Disclosure

- **Core Libraries**: React 19, TypeScript, Three.js (`UnrealBloomPass`, custom botanical & 60k-particle morphing GLSL shaders, film-grain & split-RGB post-processing), Framer Motion, GSAP, Express, Vite, Tailwind CSS.
- **Icons & Typography**: `lucide-react`; Google Fonts (`Antonio`, `Manrope`, `Oswald`, `Plus Jakarta Sans`, `IBM Plex Mono`).
- **Audio**: 100% procedural Web Audio API synthesis (zero external audio files; strictly silent until user toggle).
- **AI Assistance Disclosure**: Built with AI engineering assistance for Express HTTP 404 server routing, atomic JSON persistence, WebGL shaders, HTML5 Canvas oscilloscope & offline arcade games, tri-lingual translations (`EN`/`HI`/`JA`), and station photographs/PWA icon assets generated during the hackathon sprint.
