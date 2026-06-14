import { getCachedTheme, setCachedTheme } from './storage';
import type { ThemeVars } from './types';

const RAW_BASE =
  'https://raw.githubusercontent.com/monkeytypecom/monkeytype/master/frontend/static/themes';

/** Parse CSS variable declarations from a Monkeytype theme file. */
function parseCSSVars(css: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const re  = /--([\w-]+)\s*:\s*([^;]+);/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css)) !== null) {
    vars[`--${m[1]}`] = m[2].trim();
  }
  return vars;
}

/**
 * Fetch a Monkeytype CSS theme and return its CSS variables as a plain object.
 * Cached in chrome.storage.local after first fetch.
 */
export async function fetchTheme(name: string): Promise<Record<string, string>> {
  const cached = await getCachedTheme(name);
  if (cached) return cached;

  const res = await fetch(`${RAW_BASE}/${name}.css`);
  if (!res.ok) throw new Error(`Theme "${name}" not found (HTTP ${res.status})`);

  const css  = await res.text();
  const vars = parseCSSVars(css);
  await setCachedTheme(name, vars);
  return vars;
}

/**
 * Map Monkeytype's CSS variable names to our simplified ThemeVars interface.
 * Falls back gracefully if the theme doesn't define every variable.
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

/** Inject ThemeVars as CSS custom properties on a target element. */
export function applyTheme(el: HTMLElement, vars: ThemeVars): void {
  el.style.setProperty('--tm-bg',      vars.bg);
  el.style.setProperty('--tm-text',    vars.text);
  el.style.setProperty('--tm-sub',     vars.sub);
  el.style.setProperty('--tm-primary', vars.primary);
  el.style.setProperty('--tm-error',   vars.error);
}
