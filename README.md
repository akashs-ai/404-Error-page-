# Meridian 404 — The Dead-Letter Switchboard

Built for the **haX.baby 404 Hackathon** under **World 04-A: Haunted (*The Last Transmission*)**.

When a visitor requests a non-existent URL—whether shallow (`/ghost`) or deeply nested (`/deep/lost/page`)—the Express server responds with a genuine **HTTP `404 Not Found`** status code (`no-store`) and routes the visitor down into **Station Meridian-404**, a subterranean North Atlantic shortwave & undersea cable relay desk.

## Core Features & Side Quests

1. **True HTTP 404 Routing (`server.ts`)**
   - Known routes (`/`, `/archive`, `/map`, `/about`) return `HTTP 200 OK`.
   - Any missing shallow or nested route (`/this-does-not-exist`, `/a/b/c`, `/weather/moon`) serves the custom 404 HTML shell with `HTTP 404 Not Found`.
   - Missing static asset extensions (`.js`, `.css`, `.png`, etc.) return `404 Not Found` text without masquerading as HTML.

2. **Deterministic Signal Receiver & Oscilloscope**
   - Every mistyped URL hashes deterministically into a target frequency (`38.20`–`47.80 MHz`), trunk identifier, and atmospheric operator transcript referencing the visitor's exact path.
   - Real-time HTML5 Canvas oscilloscope responds smoothly to analog slider drag, mouse wheel, step buttons, or keyboard (`ArrowLeft` / `ArrowRight`), with a one-click **Auto-Sweep** assist.

3. **Smart Route Guesser ("It knows the way back")**
   - Computes Levenshtein distance and token similarity against live routes and common aliases (e.g. `/abotu` suggests `/about`), plus a searchable directory and always-visible **Return Home (`/`)** escape link that works even in a fresh tab with zero history.

4. **3rd-Visit Memory & Secret Channel `40.40 MHz`**
   - Tracks lost visits in `localStorage`, shows a missed-call log of prior lost paths, and unlocks **Channel 40.40 (The Vault Tape)** + downloadable **Signal Receipt SVG** on the 3rd detour, tuning to `40.40 MHz`, or tapping `S` / the Morse key.

5. **Persistent Guestbook of the Lost (`/api/guestbook`)**
   - Visitors can stamp a note on the Night Operator's paper log roll, persisted on the server in `data/guestbook.json`.

6. **Web Audio Synthesizer (Silent Until Clicked)**
   - Optional Web Audio API static, carrier hum, relay clicks, and harmonic lock chime, always starting muted with a prominent mute toggle (`M`).

7. **Three-Language Localization (`EN` / `हिन्दी` / `日本語`) & Offline Service Worker (`public/sw.js`)**
   - Instant translation of navigation, error explanations, dial controls, and escape links.
   - Offline service worker serves the 404 switchboard even when the network drops.

8. **Accessibility & Performance**
   - High-contrast warm obsidian & cream palette (`#0b0a08` / `#f5efe2` / `#d9b892` / `#c47a52`), visible focus rings, `prefers-reduced-motion` + explicit **Calm Mode** toggle, and responsive layout from `360px` to `1440px`.

## Local Setup & Verification

```bash
npm install
npm run dev      # Starts Express + Vite on http://localhost:3000
npm run build    # Builds client bundle into dist/
npm start        # Runs production Express server on port 3000
```

Verify HTTP status codes:

```bash
curl -I http://localhost:3000/
curl -I http://localhost:3000/this-does-not-exist
curl -I http://localhost:3000/a/b/c
```

## AI & Asset Credits

- **UI Framework & Build**: React 19, TypeScript, Three.js (Night Flower Valley WebGL engine with UnrealBloomPass & split-RGB shader, plus 60k particle morphing architectural shaders & film-grain post-processing), GSAP, Vite, Express, Tailwind CSS.
- **Icons & Fonts**: `lucide-react`, Antonio, Manrope, Oswald, Plus Jakarta Sans, IBM Plex Mono (Google Fonts).
- **Audio**: Real-time procedural Web Audio API synthesis (muffled low-pass nocturnal valley drone and switchboard static/carrier, zero external audio files).
- **AI Assistance Disclosure**: Built with AI coding assistance for architecture, WebGL particle & botanical shaders, copywriting, custom photography generation, and accessibility verification.
