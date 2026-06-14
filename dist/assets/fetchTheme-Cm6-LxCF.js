import { c as getCachedWords, d as setCachedWords, e as getCachedTheme, f as setCachedTheme } from './storage-D-rnLahJ.js';

const RAW_BASE$1 = "https://raw.githubusercontent.com/monkeytypecom/monkeytype/master/frontend/static/languages";
async function fetchWordList(name) {
  const cached = await getCachedWords(name);
  if (cached) return cached;
  const res = await fetch(`${RAW_BASE$1}/${name}.json`);
  if (!res.ok) throw new Error(`Word list "${name}" not found (HTTP ${res.status})`);
  const data = await res.json();
  await setCachedWords(name, data.words);
  return data.words;
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.random() * (i + 1) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function makeWordStream(pool) {
  let bag = shuffle(pool);
  return function nextWord() {
    if (!bag.length) bag = shuffle(pool);
    return bag.pop();
  };
}

const RAW_BASE = "https://raw.githubusercontent.com/monkeytypecom/monkeytype/master/frontend/static/themes";
function parseCSSVars(css) {
  const vars = {};
  const re = /--([\w-]+)\s*:\s*([^;]+);/g;
  let m;
  while ((m = re.exec(css)) !== null) {
    vars[`--${m[1]}`] = m[2].trim();
  }
  return vars;
}
async function fetchTheme(name) {
  const cached = await getCachedTheme(name);
  if (cached) return cached;
  const res = await fetch(`${RAW_BASE}/${name}.css`);
  if (!res.ok) throw new Error(`Theme "${name}" not found (HTTP ${res.status})`);
  const css = await res.text();
  const vars = parseCSSVars(css);
  await setCachedTheme(name, vars);
  return vars;
}
function toThemeVars(vars) {
  return {
    bg: vars["--bg-color"] ?? "#1a1a2e",
    text: vars["--text-color"] ?? "#ffffff",
    sub: vars["--sub-color"] ?? "#888888",
    primary: vars["--main-color"] ?? "#e94560",
    error: vars["--error-color"] ?? "#ff3030"
  };
}
function applyTheme(el, vars) {
  el.style.setProperty("--tm-bg", vars.bg);
  el.style.setProperty("--tm-text", vars.text);
  el.style.setProperty("--tm-sub", vars.sub);
  el.style.setProperty("--tm-primary", vars.primary);
  el.style.setProperty("--tm-error", vars.error);
}

export { fetchTheme as a, applyTheme as b, fetchWordList as f, makeWordStream as m, toThemeVars as t };
