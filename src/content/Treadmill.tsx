import { useEffect, useRef, useState } from 'react';
import { getSettings }               from '../shared/storage';
import { fetchWordList }              from '../shared/fetchWords';
import { fetchTheme, applyTheme } from '../shared/fetchTheme';
import { useTreadmill }               from './useTreadmill';

const FALLBACK_WORDS: string[] = [
  'the','be','to','of','and','a','in','that','have','it',
  'for','not','on','with','he','as','you','do','at','this',
  'but','his','by','from','they','we','say','her','she','or',
  'an','will','my','one','all','would','there','their','what','so',
  'up','out','if','about','who','get','which','go','me','when',
];

interface TreadmillRefs {
  barEl:      HTMLDivElement;
  trackEl:    HTMLDivElement;
  statsEl:    HTMLDivElement;
  shadowRoot: ShadowRoot;
}

export function Treadmill() {
  const [refs, setRefs] = useState<TreadmillRefs | null>(null);

  // Ref to the wrapper div inside the Shadow root that holds all CSS custom
  // properties. Both #tm-bar and #tm-stats are children, so vars cascade to
  // every character span and the stats display from a single write point.
  const themeHostRef = useRef<HTMLDivElement | null>(null);

  const { resetEngine } = useTreadmill(refs);

  // Stable ref so the async storage listener always calls the *current*
  // resetEngine without having to tear down and re-register the listener
  // each time refs change (which would create a registration gap).
  const resetEngineRef = useRef(resetEngine);
  useEffect(() => { resetEngineRef.current = resetEngine; }, [resetEngine]);

  // ── Shadow DOM bootstrap — runs exactly once ───────────────────────────────
  useEffect(() => {
    const host = document.createElement('div');
    document.body.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });
    const style  = document.createElement('style');
    style.textContent = TREADMILL_CSS;
    shadow.appendChild(style);

    // themeHost is a zero-footprint div (children are position:fixed so they
    // escape its layout box). Its only job is to hold CSS custom properties so
    // bar, track, and stats all inherit them from one place — rather than
    // applying vars to each element separately.
    const themeHost = document.createElement('div');
    const bar       = document.createElement('div'); bar.id   = 'tm-bar';
    const track     = document.createElement('div'); track.id = 'tm-track';
    const stats     = document.createElement('div'); stats.id = 'tm-stats';

    bar.appendChild(track);
    themeHost.appendChild(bar);
    themeHost.appendChild(stats);
    shadow.appendChild(themeHost);

    themeHostRef.current = themeHost;
    setRefs({ barEl: bar, trackEl: track, statsEl: stats, shadowRoot: shadow });

    return () => { host.remove(); };
  }, []);

  // ── Settings load + live storage sync ─────────────────────────────────────
  //
  // This effect runs once when the Shadow DOM refs become available, then
  // registers a storage listener that stays alive for the component's lifetime.
  //
  // THEME changes   → fetch CSS vars → write to themeHostRef (direct DOM, no React state)
  // WORDLIST changes → fetch words  → call resetEngineRef  (direct engine reset, no React state)
  //
  // The two paths are independent: changing the theme will never trigger
  // an engine reset, and changing the word list will never re-apply the theme.
  useEffect(() => {
    if (!refs) return; // wait until Shadow DOM is ready

    // ── Helpers ──────────────────────────────────────────────────────────────

    function applyThemeToShadow(themeName: string) {
      if (themeHostRef.current) {
        applyTheme(themeHostRef.current, fetchTheme(themeName));
      }
    }

    function applyWords(words: string[], wordListKey: string) {
      resetEngineRef.current(words, wordListKey);
    }

    // ── Initial load ─────────────────────────────────────────────────────────

    async function loadInitialSettings() {
      const settings = await getSettings();
      // Theme is now a local lookup — apply synchronously before the word
      // fetch completes so the overlay is never briefly un-themed.
      applyThemeToShadow(settings.theme);
      const words = await fetchWordList(settings.wordList).catch(() => FALLBACK_WORDS);
      applyWords(words, settings.wordList);
    }
    void loadInitialSettings();

    // ── Live sync listener ────────────────────────────────────────────────────

    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (area !== 'local') return;

      // Theme changed: local lookup, instant — never touches the engine.
      if (changes.theme?.newValue) {
        applyThemeToShadow(changes.theme.newValue as string);
      }

      // Word list changed: async fetch then engine reset — never re-applies theme.
      if (changes.wordList?.newValue) {
        const newListKey = changes.wordList.newValue as string;
        void fetchWordList(newListKey)
          .catch(() => FALLBACK_WORDS)
          .then(words => applyWords(words, newListKey));
      }
    };

    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);

  }, [refs]); // Re-runs once: null → TreadmillRefs. Never runs again.

  // All DOM work happens inside the Shadow DOM.
  // This component contributes nothing to the React tree.
  return null;
}

// ── Inlined CSS ───────────────────────────────────────────────────────────────
// Inlined rather than fetched so it's available synchronously when the
// Shadow root is created, with no dependency on web_accessible_resources URLs.

const TREADMILL_CSS = `
:host { all: initial; display: block; }

#tm-bar {
  position: fixed; bottom: 0; left: 0;
  width: 100%; height: 48px;
  background-color: transparent !important;
  overflow: hidden;
  z-index: 2147483647; pointer-events: none;
  display: flex; align-items: center;
}

#tm-track {
  position: relative; white-space: nowrap; will-change: transform;
  font-family: 'Courier New', Courier, monospace;
  font-size: 26px; line-height: 1;
  background-color: transparent !important;
}

/* All spans: base color + typed (dimmed) state. */
.c {
  display: inline-block;
  color: var(--tm-text, #fff) !important;
  -webkit-text-fill-color: var(--tm-text, #fff) !important;
  background-color: transparent !important;
  opacity: .22 !important;
}

/* Upcoming — not yet reached. */
.c[data-s="u"] { opacity: .65 !important; }

/* Active cursor. */
.c[data-s="a"] {
  opacity: 1 !important;
  border-bottom: 2px solid var(--tm-text, #fff) !important;
}

/* Permanent error — wrong key was pressed. */
.c[data-s="e"] {
  color: var(--tm-error, #f33) !important;
  -webkit-text-fill-color: var(--tm-error, #f33) !important;
  opacity: 1 !important;
}

#tm-stats {
  position: fixed; bottom: 52px; right: 16px;
  font-family: 'Courier New', Courier, monospace; font-size: 12px;
  color: var(--tm-sub, #888) !important;
  -webkit-text-fill-color: var(--tm-sub, #888) !important;
  background-color: transparent !important;
  pointer-events: none;
  z-index: 2147483647; opacity: .7 !important; display: flex; gap: 12px;
}
#tm-stats span { white-space: nowrap; }
`;
