import { getCachedTheme, setCachedTheme } from './storage';
import type { ThemeVars } from './types';

const THEME_BASE =
  'https://raw.githubusercontent.com/monkeytypegame/monkeytype/master/frontend/static/themes';

// ── Schema type ───────────────────────────────────────────────────────────────

// Monkeytype theme files are JSON with camelCase color keys.
// Only the fields we actually use are required here.
interface MonkeytypeThemeJson {
  bgColor:    string;
  mainColor:  string;
  subColor:   string;
  textColor:  string;
  errorColor: string;
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Fetch a Monkeytype theme JSON and return its colors as a kebab-case map.
 *
 * Source:  /themes/{name}.json  (camelCase keys, e.g. bgColor, mainColor)
 * Returns: { '--bg-color': '#...', '--main-color': '#...', ... }
 *
 * Cached in chrome.storage.local after the first successful fetch.
 */
export async function fetchTheme(name: string): Promise<Record<string, string>> {
  const cached = await getCachedTheme(name);
  if (cached) return cached;

  const res = await fetch(`${THEME_BASE}/${name}.json`);
  if (!res.ok) throw new Error(`Theme "${name}" not found (HTTP ${res.status})`);

  const json = await res.json() as MonkeytypeThemeJson;

  // Translate camelCase JSON keys → kebab-case intermediate names.
  // toThemeVars() reads these names to build the ThemeVars struct,
  // which applyTheme() then writes as --tm-* custom properties in the Shadow DOM.
  const vars: Record<string, string> = {
    '--bg-color':    json.bgColor,
    '--main-color':  json.mainColor,
    '--sub-color':   json.subColor,
    '--text-color':  json.textColor,
    '--error-color': json.errorColor,
  };

  await setCachedTheme(name, vars);
  return vars;
}

/**
 * Map the intermediate kebab-case color map to the ThemeVars interface
 * consumed by applyTheme().
 */
export function toThemeVars(vars: Record<string, string>): ThemeVars {
  return {
    bg:      vars['--bg-color']    ?? '#1a1a2e',
    text:    vars['--text-color']  ?? '#ffffff',
    sub:     vars['--sub-color']   ?? '#888888',
    primary: vars['--main-color']  ?? '#e94560',
    error:   vars['--error-color'] ?? '#ff3030',
  };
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
