import type { ThemeVars } from './types';

// ── Theme colour table ────────────────────────────────────────────────────────
//
// Monkeytype no longer ships theme colours as a fetchable CSS/JSON file.
// The canonical source is:
//   frontend/src/ts/constants/themes.ts  (a TypeScript object, not an API)
//
// The five colours below were scraped from that file.  They change rarely;
// update by re-running the extraction script if a theme looks wrong.
//
// Fields: bg, main (accent/primary), sub (secondary), text, error

const THEME_COLORS: Record<string, ThemeVars> = {
  dracula: {
    bg:      '#282a36',
    primary: '#bd93f9',
    sub:     '#6272a4',
    text:    '#f8f8f2',
    error:   '#ff5555',
  },
  catppuccin: {
    bg:      '#1e1e2e',
    primary: '#cba6f7',
    sub:     '#585b70',
    text:    '#cdd6f4',
    error:   '#f38ba8',
  },
  tokyo_night: {
    bg:      '#1a1b26',
    primary: '#7aa2f7',
    sub:     '#565f89',
    text:    '#a9b1d6',
    error:   '#f7768e',
  },
  nord: {
    bg:      '#2e3440',
    primary: '#88c0d0',
    sub:     '#4c566a',
    text:    '#eceff4',
    error:   '#bf616a',
  },
  monokai: {
    bg:      '#272822',
    primary: '#a6e22e',
    sub:     '#75715e',
    text:    '#f8f8f2',
    error:   '#f92672',
  },
  serika_dark: {
    bg:      '#323437',
    primary: '#e2b714',
    sub:     '#646669',
    text:    '#d1d0c5',
    error:   '#ca4754',
  },
  carbon: {
    bg:      '#313131',
    primary: '#f66e0d',
    sub:     '#616161',
    text:    '#f5e6c8',
    error:   '#f44c7f',
  },
  matrix: {
    bg:      '#000000',
    primary: '#15ff00',
    sub:     '#006500',
    text:    '#d1ffcd',
    error:   '#da3333',
  },
  botanical: {
    bg:      '#7b9c98',
    primary: '#eaf1f3',
    sub:     '#495e5b',
    text:    '#eaf1f3',
    error:   '#f4cf8f',
  },
  '8008': {
    bg:      '#333a45',
    primary: '#f44c7f',
    sub:     '#939ea7',
    text:    '#e9ecf0',
    error:   '#ffb86c',
  },
};

const FALLBACK: ThemeVars = {
  bg:      '#1a1a2e',
  primary: '#e94560',
  sub:     '#888888',
  text:    '#ffffff',
  error:   '#ff3030',
};

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Resolve a theme name to its ThemeVars.  Instant — no network, no storage.
 * Unknown names fall back to FALLBACK so callers never receive undefined.
 */
export function fetchTheme(name: string): ThemeVars {
  return THEME_COLORS[name] ?? FALLBACK;
}

/**
 * Write ThemeVars as CSS custom properties on a target element.
 * Call this on the Shadow DOM's themeHost div so the vars cascade to all
 * character spans and the stats display without touching the host page's styles.
 */
export function applyTheme(el: HTMLElement, vars: ThemeVars): void {
  el.style.setProperty('--tm-bg',      vars.bg);
  el.style.setProperty('--tm-text',    vars.text);
  el.style.setProperty('--tm-sub',     vars.sub);
  el.style.setProperty('--tm-primary', vars.primary);
  el.style.setProperty('--tm-error',   vars.error);
}
