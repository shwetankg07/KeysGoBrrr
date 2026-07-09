# keys go brrr — Treadmill Typer

> the browser is your gym. every webpage is a treadmill. your keyboard is the belt.

A Chrome extension that slaps a **live, always-on typing test** onto the bottom of every page you visit. Reading docs, doomscrolling, waiting for a build — doesn't matter. There's a strip of ghost-text scrolling at the bottom of your screen and it is judging your WPM.

```
░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
   the  quick  brown  ▌fox▐  jumps  over  the  lazy  dog  the  quick  brown  fox
░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
                                                          72 wpm   97% acc
```

> **🚧 This project is unfinished and actively being worked on.** Don't expect stability or polish — expect a diagnostic HUD in the corner that isn't supposed to be there yet. See [Status](#status-read-this-before-you-judge-me) before filing an issue about the giant green debug text.

---

## What even is this

**Treadmill Typer** injects a Shadow-DOM overlay bar into every page you load (Manifest V3, content script, `<all_urls>`). Words scroll by like a typing-test treadmill — you type the highlighted character, the track slides left, the next word streams in. Get it wrong, the letter turns red and stays red. It never stops, never asks permission. It's just there, at the bottom of your browser, waiting for your fingers.

- **Word lists & quotes** streamed from Monkeytype's open-source GitHub repo (English 1k/5k/10k + quotes) and cached locally after the first load.
- **10 themes** — Dracula, Catppuccin, Tokyo Night, Nord, Monokai, Serika Dark, Carbon, Matrix, Botanical, 8008 — swap instantly from the popup, no reload.
- **Live stats** — WPM and accuracy computed in real time, auto-saved to session history every 25 words.
- **Shadow DOM isolation** — the overlay's CSS can't leak into the host page, and the host page's CSS can't touch the overlay.
- **Popup dashboard** — Settings tab (word list + theme) and Stats tab (avg/top WPM, accuracy, last 50 sessions).
- **Physics-based scroll** — fixed-timestep, exponential-decay easing so the treadmill glides instead of janking, even when frame timing doesn't cooperate.

## Tech stack

React 18 + TypeScript + Vite + [`@crxjs/vite-plugin`](https://crxjs.dev/) (Manifest V3 build tooling) + Tailwind for the popup UI + Playwright for e2e tests against the built extension.

## Status (read this before you judge me)

This repo is **very much a work in progress**. Known-messy bits, on purpose, out loud:

- **Active jitter investigation.** The typing track has occasionally exhibited sub-pixel stutter, and the fix isn't confirmed yet. To chase it down, `useTreadmill.ts` and `Treadmill.tsx` currently ship a temporary diagnostic telemetry HUD — a green-on-black debug overlay in the top-right corner showing frame time, cursor position, devicePixelRatio, and an oscillation trap that lights up red if the physics engine ever overshoots its target. It's intentional instrumentation, not a stray bug, and will be ripped out once the root cause is confirmed.
- Playwright e2e tests exist but the suite is young — treat green as "didn't catch it," not "definitely fine."
- Theme colors were hand-scraped from Monkeytype's source and may drift out of sync if upstream changes them.
- No auto-updates, no options page beyond the popup, no sync across devices — everything lives in `chrome.storage.local`.
- Expect breaking changes to storage schema, CSS, and physics constants while the jitter bug is being chased down.

**tl;dr**: it works, it's fun, it's also mid-repair. Contribute at your own risk.

## Setup

```bash
git clone <this-repo>
cd KeysGoBrrr
npm install
npm run dev   # builds the extension, watches for changes
```

Then load it into Chrome:

1. Go to `chrome://extensions`
2. Toggle **Developer mode** (top right)
3. Click **Load unpacked**
4. Select the `dist/` folder
5. Open any webpage — the treadmill is running.

```bash
npm run build      # one-shot production build
npm run preview    # preview the popup in isolation
npm run test:e2e   # build + run the Playwright suite
```

## Project shape

```
src/
├── background/     service worker — pre-warms word-list cache
├── content/        the overlay itself: Shadow DOM, render loop, physics engine
├── popup/          Settings + Stats tabs (the little window when you click the icon)
└── shared/         storage helpers, word/theme fetchers, shared types
```

## Why does this exist

Because passively scrolling is for cowards. If you're going to stare at a screen, your fingers might as well be doing intervals.

## Contributing

It's early, it's rough, it's got a debug HUD living where it shouldn't. PRs, issues, and "this jitters on my machine too" reports are all welcome — especially if you can help nail down the Wayland/DPR snapping theory referenced in `useTreadmill.ts`.

---

<sub>Powered by Monkeytype's word lists & themes. Not affiliated with Monkeytype. Just grateful.</sub>
