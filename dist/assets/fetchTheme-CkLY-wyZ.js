import { c as getCachedWords, d as setCachedWords, e as getCachedTheme, f as setCachedTheme } from './storage-D-rnLahJ.js';

const LANG_BASE = "https://raw.githubusercontent.com/monkeytypegame/monkeytype/master/frontend/static/languages";
const QUOTE_BASE = "https://raw.githubusercontent.com/monkeytypegame/monkeytype/master/frontend/static/quotes";
const QUOTE_KEYS = /* @__PURE__ */ new Set(["quotes"]);
const QUOTE_FILE = {
  quotes: "english"
};
async function fetchWordList(name) {
  const cached = await getCachedWords(name);
  if (cached) return cached;
  let words;
  if (QUOTE_KEYS.has(name)) {
    const file = QUOTE_FILE[name] ?? name;
    const res = await fetch(`${QUOTE_BASE}/${file}.json`);
    if (!res.ok) throw new Error(`Quote list "${name}" not found (HTTP ${res.status})`);
    const data = await res.json();
    words = data.quotes.map((q) => q.text);
  } else {
    const res = await fetch(`${LANG_BASE}/${name}.json`);
    if (!res.ok) throw new Error(`Word list "${name}" not found (HTTP ${res.status})`);
    const data = await res.json();
    words = data.words;
  }
  await setCachedWords(name, words);
  return words;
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

const THEME_BASE = "https://raw.githubusercontent.com/monkeytypegame/monkeytype/master/frontend/static/themes";
async function fetchTheme(name) {
  const cached = await getCachedTheme(name);
  if (cached) return cached;
  const res = await fetch(`${THEME_BASE}/${name}.json`);
  if (!res.ok) throw new Error(`Theme "${name}" not found (HTTP ${res.status})`);
  const json = await res.json();
  const vars = {
    "--bg-color": json.bgColor,
    "--main-color": json.mainColor,
    "--sub-color": json.subColor,
    "--text-color": json.textColor,
    "--error-color": json.errorColor
  };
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
